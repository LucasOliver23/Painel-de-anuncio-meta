import { describe, expect, it } from "vitest";
import {
  anunciosDaPagina, extrairTextoHtml, limparPromessas, parseNumero,
  sanitizarUrl, slugify, templatePresell, validarConteudoPresell,
} from "../lib/presell";

const dados = {
  garantiaDias: 7,
  nicho: "Música / cavaquinho",
  preco: 297,
  produto: "350 Cifras simplificadas para cavaquinho - Modelo Victor Cazzoli",
  regrasProdutor: "Representante Comercial / Afiliado Autorizado; sem promessas de prazo; sem desconto próprio; preço tabelado.",
};

describe("parseNumero (vírgula e ponto)", () => {
  it("aceita 0,55 e 0.55 iguais", () => {
    expect(parseNumero("0,55")).toBe(0.55);
    expect(parseNumero("0.55")).toBe(0.55);
  });
  it("aceita milhar e R$", () => {
    expect(parseNumero("1.234,56")).toBe(1234.56);
    expect(parseNumero("R$ 297,00")).toBe(297);
    expect(parseNumero("297.00")).toBe(297);
    expect(parseNumero("")).toBeUndefined();
    expect(parseNumero("abc")).toBeUndefined();
  });
});

describe("sanitizarUrl e slugify", () => {
  it("remove markdown [url](url)", () => {
    expect(sanitizarUrl("[https://mon.net.br/2jjs71](https://mon.net.br/2jjs71)")).toBe("https://mon.net.br/2jjs71");
    expect(sanitizarUrl("  https://go.hotmart.com/X108906960B?ap=7100 ")).toBe("https://go.hotmart.com/X108906960B?ap=7100");
  });
  it("slug do cavaquinho", () => {
    expect(slugify("350 Cifras simplificadas para cavaquinho")).toBe("350-cifras-simplificadas-para-cavaquinho");
    expect(slugify("Música & Ação!")).toBe("musica-acao");
  });
});

describe("template e validação", () => {
  it("template honesto com aviso de afiliado e preço oficial", () => {
    const c = templatePresell(dados);
    expect(c.preco_exibido).toContain("297");
    expect(c.aviso_legal_rodape).toMatch(/Afiliado Autorizado/);
    expect(c.beneficios.length).toBeGreaterThanOrEqual(4);
    expect(c.faq.length).toBe(4);
    expect(c.garantia_dias).toBe(7);
  });
  it("JSON da IA: preço nunca muda e promessa de prazo sai", () => {
    const c = validarConteudoPresell({
      headline: "Aprenda a tocar em 7 dias",
      preco_exibido: "R$ 10,00 desconto exclusivo só hoje",
      beneficios: [{ titulo: "A", descricao: "B" }],
      faq: [],
      aviso_legal_rodape: "Somos a equipe oficial",
    }, dados);
    expect(c.headline.toLowerCase()).not.toContain("em 7 dias");
    expect(c.preco_exibido).toContain("297");
    expect(c.beneficios.length).toBeGreaterThanOrEqual(4); // fallback do template
    expect(c.aviso_legal_rodape).toMatch(/Afiliado Autorizado/);
  });
  it("limparPromessas remove cura e resultado garantido", () => {
    expect(limparPromessas("resultado garantido").toLowerCase()).not.toContain("garantido");
  });
});

describe("extrairTextoHtml e anúncios", () => {
  it("remove script/style e tags", () => {
    const t = extrairTextoHtml("<style>.x{}</style><script>alert(1)</script><h1>Título</h1><p>350 cifras &amp; bônus</p>");
    expect(t).toContain("Título");
    expect(t).toContain("350 cifras & bônus");
    expect(t).not.toContain("alert");
  });
  it("títulos ≤30 e descrições ≤90", () => {
    const a = anunciosDaPagina(templatePresell(dados), dados.produto);
    expect(a.titulos.every((t) => t.length <= 30)).toBe(true);
    expect(a.descricoes.every((t) => t.length <= 90)).toBe(true);
    expect(a.titulos.length).toBeGreaterThan(0);
  });
});

describe("visual da presell (regressão do botão branco)", () => {
  it("tailwind green é escala com DEFAULT, não string que apaga bg-green-600", async () => {
    const { readFileSync } = await import("fs");
    const cfg = readFileSync(new URL("../tailwind.config.ts", import.meta.url), "utf8");
    expect(cfg).toContain('DEFAULT: "#22c55e"');
    expect(cfg).toContain('600: "#16a34a"');
    expect(cfg).not.toMatch(/green:\s*"#22c55e"/);
  });
  it("CTA da /p/[slug] tem fundo verde e texto branco inline + rel sponsored", async () => {
    const { readFileSync } = await import("fs");
    const page = readFileSync(new URL("../app/p/[slug]/page.tsx", import.meta.url), "utf8");
    expect(page).toContain('backgroundColor: "#16a34a"');
    expect(page).toContain('color: "#ffffff"');
    expect(page).toContain('rel="nofollow sponsored"');
    expect(page).toContain("Garantir Acesso Agora");
  });
});
