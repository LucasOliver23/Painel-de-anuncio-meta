// Funções puras de exclusão das listas salvas no painel (localStorage).
// Excluir aqui só tira o item da lista do painel — não apaga campanha
// criada em ads.google.com, produto no marketplace nem venda de webhook.

/** Devolve a lista sem o item com este id (lista original não é alterada). */
export function removerPorId<T extends { id: string }>(lista: T[], id: string): T[] {
  return lista.filter((item) => item.id !== id);
}

/** Devolve a lista sem o item com este slug (páginas próprias). */
export function removerPorSlug<T extends { slug: string }>(lista: T[], slug: string): T[] {
  return lista.filter((item) => item.slug !== slug);
}

/**
 * Se a seleção atual aponta para um item excluído, limpa a seleção.
 * Devolve o id que deve ficar selecionado ("" = nenhum).
 */
export function selecaoAposExcluir(selecionadoId: string, excluidoId: string): string {
  return selecionadoId === excluidoId ? "" : selecionadoId;
}

/** True se algum campo de texto do formulário tem conteúdo (vale confirmar antes de limpar). */
export function formularioTemConteudo(valores: string[]): boolean {
  return valores.some((v) => v.trim().length > 0);
}
