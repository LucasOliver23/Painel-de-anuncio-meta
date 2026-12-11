import { describe, expect, it, vi } from "vitest";
import { gastoGoogle, montarRascunhoGoogleAds, normalizarCustomerId, resumoParaCopiar, sanitizarRascunhoGoogleAds, validarGoogleAds, vendasGoogle } from "../lib/google-ads";
import { validarTextoIaGoogle } from "../lib/anuncio-google";
import type { Produto } from "../lib/types";

function fakeFetch(respostas: Record<string, { ok: boolean; status: number; body: unknown }>, verUrl?: (url: string, init?: { headers?: Record<string, string> }) => void) {
  return vi.fn(async (url: string, init?: { headers?: Record<string, string> }) => {
    verUrl?.(url, init);
    const chave = Object.keys(respostas).find((k) => url.includes(k)) || "";
    const r = respostas[chave] || { body: {}, ok: false, status: 404 };
    return { json: async () => r.body, ok: r.ok, status: r.status };
  });
}

const PRODUTO: Produto = {
  comissao: 47,
  id: "p1",
  motivo: "Nicho grande.",
  nicho: "Emagrecimento",
  nome: "Emagrecer Sem Passar Fome (ebook)",
  plataforma: "Próprio",
  preco: 97,
};

describe("Validação do Google Ads (API googleads.googleapis.com)", () => {
  it("sem token de desenvolvedor, diz que falta configurar (não finge que está conectado)", async () => {
    const r = await validarGoogleAds({});
    expect(r.status).toBe("sem_token");
    expect(r.mensagem).toContain("GOOGLE_ADS_DEVELOPER_TOKEN");
  });

  it("com token mas sem conta, diz que falta o ID da conta", async () => {
    const r = await validarGoogleAds({ developerToken: "dev-token" });
    expect(r.status).toBe("sem_conta");
    expect(r.mensagem).toContain("GOOGLE_ADS_CLIENT_CUSTOMER_ID");
  });

  it("com token e conta mas sem OAuth, diz que falta autorizar (token sozinho não basta)", async () => {
    const r = await validarGoogleAds({ customerId: "123-456-7890", developerToken: "dev-token" });
    expect(r.status).toBe("sem_oauth");
    expect(r.customerId).toBe("1234567890");
    expect(r.mensagem).toContain("GOOGLE_ADS_ACCESS_TOKEN");
  });

  it("conta válida + OAuth = conectada, e o ID vai sem traços na URL", async () => {
    let urlChamada = "";
    let headers: Record<string, string> | undefined;
    const fetchFn = fakeFetch(
      { "/customers/1234567890": { body: { descriptiveName: "Conta Lucas", resourceName: "customers/1234567890" }, ok: true, status: 200 } },
      (url, init) => { urlChamada = url; headers = init?.headers; }
    );
    const r = await validarGoogleAds({ accessToken: "oauth-token", customerId: "123-456-7890", developerToken: "dev-token", fetchFn: fetchFn as never });
    expect(r.status).toBe("conectada");
    expect(r.customerNome).toBe("Conta Lucas");
    expect(urlChamada).toContain("/customers/1234567890");
    expect(headers?.["developer-token"]).toBe("dev-token");
    expect(headers?.Authorization).toBe("Bearer oauth-token");
  });

  it("401 do Google = token inválido (não é erro genérico)", async () => {
    const fetchFn = fakeFetch({ "/customers/": { body: { error: { message: "Request is missing required authentication credential", status: "UNAUTHENTICATED" } }, ok: false, status: 401 } });
    const r = await validarGoogleAds({ accessToken: "vencido", customerId: "123", developerToken: "dev-token", fetchFn: fetchFn as never });
    expect(r.status).toBe("token_invalido");
    expect(r.mensagem).toContain("inválido ou vencido");
  });

  it("falha de rede = erro, não conectada", async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error("rede");
    });
    const r = await validarGoogleAds({ accessToken: "tok", customerId: "123", developerToken: "dev", fetchFn: fetchFn as never });
    expect(r.status).toBe("erro");
  });

  it("normalizarCustomerId tira traços e espaços", () => {
    expect(normalizarCustomerId("123-456-7890")).toBe("1234567890");
    expect(normalizarCustomerId(" 123 456 ")).toBe("123456");
  });
});

describe("Rascunho de campanha do Google Ads (só rascunho, nunca publica)", () => {
  it("monta títulos com no máximo 30 caracteres e descrições com no máximo 90", () => {
    const r = montarRascunhoGoogleAds(PRODUTO, { landingUrl: "https://exemplo.com/ebook" });
    expect(r.titulos.length).toBeGreaterThan(0);
    for (const t of r.titulos) expect(t.length).toBeLessThanOrEqual(30);
    for (const d of r.descricoes) expect(d.length).toBeLessThanOrEqual(90);
    expect(r.orcamentoDia).toBe(20);
    expect(r.landingUrl).toBe("https://exemplo.com/ebook");
    expect(r.status).toBe("rascunho");
    expect(r.gasto).toBe(0);
    expect(r.vendas).toBe(0);
  });

  it("palavras-chave são frases de intenção, sem palavra solta nem repetidas", () => {
    const r = montarRascunhoGoogleAds(PRODUTO);
    expect(r.palavrasChave.length).toBeGreaterThan(0);
    for (const k of r.palavrasChave) {
      const ps = k.split(" ");
      expect(ps.length).toBeGreaterThanOrEqual(2);
      expect(ps.length).toBeLessThanOrEqual(5);
      expect(k).not.toMatch(/[/()]/);
    }
    expect(new Set(r.palavrasChave).size).toBe(r.palavrasChave.length);
    expect(r.palavrasNegativas).toContain("grátis");
    expect(r.palavrasNegativas).toContain("torrent");
  });

  it("caso real 350 Cifras: sem truncar, sem duplicar, sem keyword solta", () => {
    const r = montarRascunhoGoogleAds({
      comissao: 120.2, id: "cav", motivo: "Validado na Mineração.",
      nicho: "Música / Instrumentos (Cavaquinho)",
      nome: "350 Cifras simplificadas para cavaquinho - Modelo Victor Cazzoli",
      plataforma: "Hotmart", preco: 297,
    }, { headline: "Cifras simplificadas com vídeos de apoio – material completo para iniciantes", landingUrl: "https://painel-meta-swart.vercel.app/p/350-cifras-cavaquinho" });
    expect(r.titulos.length).toBeGreaterThanOrEqual(10);
    expect(r.titulos.length).toBeLessThanOrEqual(15);
    for (const t of r.titulos) {
      expect(t.length).toBeLessThanOrEqual(30);
      expect(t).not.toContain("…");
      expect(t.toLowerCase()).not.toContain("modelo");
      expect(t.toLowerCase()).not.toMatch(/\bpara$/);
    }
    expect(new Set(r.titulos.map((t) => t.toLowerCase())).size).toBe(r.titulos.length);
    expect(r.descricoes.length).toBeLessThanOrEqual(4);
    for (const d of r.descricoes) {
      expect(d.length).toBeLessThanOrEqual(90);
      expect(d).not.toContain("…");
    }
    const stopwords = ["para", "de", "modelo", "350", "cifras", "cavaquinho"];
    for (const k of r.palavrasChave) {
      const ps = k.split(" ");
      expect(ps.length).toBeGreaterThanOrEqual(2);
      expect(ps.length).toBeLessThanOrEqual(5);
      expect(stopwords).not.toContain(k);
      expect(k).not.toMatch(/[/()]/);
      expect(k).not.toContain("modelo");
    }
    expect(r.palavrasChave.some((k) => k.includes("cavaquinho"))).toBe(true);
    const texto = resumoParaCopiar(r);
    expect(texto).not.toContain("…");
    expect(texto).toContain("correspondência de frase ou exata");
    expect(texto).toContain("negativas sugeridas");
  });

  it("resposta ruim da IA é descartada/corrigida e completada pelo fallback", () => {
    const a = validarTextoIaGoogle([
      "Títulos:",
      "1. 350 Cifras simplificadas para…",
      "2. 350 Cifras simplificadas para…",
      "3. Aprenda cavaquinho em 7 dias garantido com desconto",
      "4. Cifras para Cavaquinho",
      "Descrições:",
      "1. 350 Cifras simplificadas para cavaquinho - Modelo Victor Cazzoli: passo a passo simples p…",
      "Palavras-chave:",
      "- cifras",
      "- para",
      "- música / instrumentos (cavaquinho)",
      "- cifras cavaquinho",
    ].join("\n"), { nicho: "Música / Instrumentos (Cavaquinho)", nome: "350 Cifras simplificadas para cavaquinho - Modelo Victor Cazzoli", preco: 297 });
    expect(a.titulos).toContain("Cifras para Cavaquinho");
    for (const t of a.titulos) { expect(t.length).toBeLessThanOrEqual(30); expect(t).not.toContain("…"); }
    expect(new Set(a.titulos).size).toBe(a.titulos.length);
    for (const d of a.descricoes) { expect(d.length).toBeLessThanOrEqual(90); expect(d).not.toContain("…"); }
    expect(a.palavrasChave).toContain("cifras cavaquinho");
    for (const k of a.palavrasChave) expect(k.split(" ").length).toBeGreaterThanOrEqual(2);
  });

  it("rascunho antigo salvo com defeito é corrigido sem perder gasto/vendas", () => {
    const antigo = montarRascunhoGoogleAds(PRODUTO);
    antigo.titulos = ["350 Cifras simplificadas para…", "350 Cifras simplificadas para…"];
    antigo.descricoes = ["Descrição truncada com reticências no final da frase para…"];
    antigo.palavrasChave = ["350", "para", "cifras cavaquinho"];
    antigo.produtoNome = "350 Cifras simplificadas para cavaquinho - Modelo Victor Cazzoli";
    antigo.gasto = 25; antigo.vendas = 1;
    const r = sanitizarRascunhoGoogleAds(antigo);
    expect(r.gasto).toBe(25);
    expect(r.vendas).toBe(1);
    expect(r.titulos.every((t) => t.length <= 30 && !t.includes("…"))).toBe(true);
    expect(r.palavrasChave.every((k) => k.split(" ").length >= 2)).toBe(true);
  });

  it("o texto para copiar tem títulos, descrições, palavras-chave e a regra de corte", () => {
    const r = montarRascunhoGoogleAds(PRODUTO, { landingUrl: "https://exemplo.com/ebook" });
    const texto = resumoParaCopiar(r);
    expect(texto).toContain("Google Ads");
    expect(texto).toContain("R$ 20/dia");
    expect(texto).toContain("https://exemplo.com/ebook");
    expect(texto).toContain("Nível A R$ 25");
  });

  it("gasto e vendas do Google somam só os rascunhos do Google", () => {
    const a = montarRascunhoGoogleAds(PRODUTO);
    const b = montarRascunhoGoogleAds({ ...PRODUTO, id: "p2", nome: "Receitas Air Fryer" });
    a.gasto = 30; a.vendas = 1;
    b.gasto = 10; b.vendas = 0;
    expect(gastoGoogle([a, b])).toBe(40);
    expect(vendasGoogle([a, b])).toBe(1);
    expect(gastoGoogle([])).toBe(0);
  });
});
