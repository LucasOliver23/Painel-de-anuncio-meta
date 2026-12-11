import { describe, expect, it } from "vitest";
import { listarPaginas, obterPagina, salvarPagina } from "../lib/paginas";
import { templatePresell, type PaginaPresell } from "../lib/presell";

// Sem SUPABASE_SERVICE_ROLE_KEY no ambiente de teste: persistência em
// memória. O que se prova aqui é o comportamento que falhou em produção:
// salvar já sanitiza, ler já sanitiza e regenerar sobrescreve o slug.
function pagina(slug: string, faqResposta: string, atualizadoEm: string): PaginaPresell {
  const conteudo = templatePresell({ produto: "Desenhando sem Dom", nicho: "Ensino / Desenho", preco: 330, garantiaDias: 7 });
  conteudo.faq = [
    { pergunta: "Posso testar antes de comprar?", resposta: faqResposta },
    { pergunta: "Quais dispositivos posso usar?", resposta: "Computador, celular ou tablet." },
    { pergunta: "Quanto tempo terei acesso?", resposta: "Acesso vitalício." },
  ];
  return {
    slug, produto: "Desenhando sem Dom", nicho: "Ensino / Desenho", preco: 330,
    urlOriginal: "https://go.hotmart.com/U108908800C",
    checkoutUrl: "https://go.hotmart.com/U108908800C?ap=80a0",
    regrasProdutor: "", conteudo, fonte: "groq", persistencia: "memoria",
    criadoEm: atualizadoEm, atualizadoEm,
  };
}

describe("paginas: salvar/ler sanitiza e regenerar sobrescreve", () => {
  it("salvar página com teste gratuito já grava limpa", async () => {
    const salva = await salvarPagina(pagina(
      "desenhando-sem-dom-teste-salvar",
      "Sim, oferecemos teste gratuito de 7 dias para que você experimente o conteúdo.",
      "2026-12-11T16:00:00.000Z",
    ));
    expect(JSON.stringify(salva.conteudo).toLowerCase()).not.toContain("teste gratuito");
    const lida = await obterPagina("desenhando-sem-dom-teste-salvar");
    expect(lida).toBeTruthy();
    expect(JSON.stringify(lida!.conteudo).toLowerCase()).not.toContain("teste gratuito");
    expect(lida!.conteudo.faq.some((f) => /reembolso/.test(f.resposta))).toBe(true);
  });

  it("regeneração sobrescreve o mesmo slug (não fica a versão velha)", async () => {
    await salvarPagina(pagina("desenhando-sem-dom-teste-regen", "Sim, teste gratuito de 7 dias.", "2026-12-11T16:00:00.000Z"));
    const nova = pagina("desenhando-sem-dom-teste-regen", "Você tem 7 dias de garantia para pedir reembolso.", "2026-12-11T17:00:00.000Z");
    nova.conteudo.headline = "Headline nova da regeneração";
    await salvarPagina(nova);
    const lida = await obterPagina("desenhando-sem-dom-teste-regen");
    expect(lida!.conteudo.headline).toBe("Headline nova da regeneração");
    expect(lida!.atualizadoEm).toBe("2026-12-11T17:00:00.000Z");
    const lista = await listarPaginas();
    const doSlug = lista.filter((p) => p.slug === "desenhando-sem-dom-teste-regen");
    expect(doSlug.length).toBe(1); // um slug, uma página
    expect(JSON.stringify(doSlug[0].conteudo).toLowerCase()).not.toContain("teste gratuito");
  });
});
