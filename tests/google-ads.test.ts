import { describe, expect, it, vi } from "vitest";
import { gastoGoogle, montarRascunhoGoogleAds, normalizarCustomerId, resumoParaCopiar, validarGoogleAds, vendasGoogle } from "../lib/google-ads";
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

  it("palavras-chave vêm do nicho e do nome do produto, sem repetidas", () => {
    const r = montarRascunhoGoogleAds(PRODUTO);
    expect(r.palavrasChave).toContain("emagrecimento");
    expect(new Set(r.palavrasChave).size).toBe(r.palavrasChave.length);
  });

  it("o texto para copiar tem títulos, descrições, palavras-chave e a regra de corte", () => {
    const r = montarRascunhoGoogleAds(PRODUTO, { landingUrl: "https://exemplo.com/ebook" });
    const texto = resumoParaCopiar(r);
    expect(texto).toContain("Google Ads");
    expect(texto).toContain("R$ 20/dia");
    expect(texto).toContain("https://exemplo.com/ebook");
    expect(texto).toContain("R$ 25 sem vender");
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
