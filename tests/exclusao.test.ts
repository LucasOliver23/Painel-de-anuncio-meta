import { describe, expect, it } from "vitest";
import { formularioTemConteudo, removerPorId, removerPorSlug, selecaoAposExcluir } from "../lib/exclusao";
import { templatePresell } from "../lib/presell";

describe("exclusão de listas salvas", () => {
  it("remove só o item com o id pedido, sem alterar a lista original", () => {
    const lista = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(removerPorId(lista, "b")).toEqual([{ id: "a" }, { id: "c" }]);
    expect(lista).toHaveLength(3);
    expect(removerPorId(lista, "x")).toHaveLength(3);
    expect(removerPorId([], "a")).toEqual([]);
  });

  it("remove página pelo slug", () => {
    const lista = [{ slug: "350-cifras-cavaquinho" }, { slug: "outra" }];
    expect(removerPorSlug(lista, "350-cifras-cavaquinho")).toEqual([{ slug: "outra" }]);
  });

  it("limpa a seleção só quando o item selecionado é o excluído", () => {
    expect(selecaoAposExcluir("p1", "p1")).toBe("");
    expect(selecaoAposExcluir("p1", "p2")).toBe("p1");
    expect(selecaoAposExcluir("", "p1")).toBe("");
  });

  it("detecta formulário com conteúdo para confirmar antes de limpar", () => {
    expect(formularioTemConteudo(["", "  "])).toBe(false);
    expect(formularioTemConteudo(["", "350 Cifras"])).toBe(true);
  });
});

describe("excluir página própria (memória do servidor)", () => {
  it("salva, exclui e não encontra mais; excluir de novo devolve false", async () => {
    // Sem SUPABASE_SERVICE_ROLE_KEY no ambiente de teste: persistência em memória.
    const { salvarPagina, obterPagina, excluirPagina } = await import("../lib/paginas");
    const slug = `teste-excluir-${Date.now()}`;
    const dados = { produto: "Produto Teste Excluir", nicho: "Música", preco: 297, regrasProdutor: "", garantiaDias: 7 };
    await salvarPagina({
      slug, produto: dados.produto, nicho: dados.nicho, preco: dados.preco,
      urlOriginal: "", checkoutUrl: "https://go.hotmart.com/TESTE?ap=1",
      regrasProdutor: "", conteudo: templatePresell(dados), fonte: "template",
      persistencia: "memoria", criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(),
    });
    expect((await obterPagina(slug))?.slug).toBe(slug);
    const resultado = await excluirPagina(slug);
    expect(resultado.excluida).toBe(true);
    expect(await obterPagina(slug)).toBeNull();
    expect((await excluirPagina(slug)).excluida).toBe(false);
  });
});
