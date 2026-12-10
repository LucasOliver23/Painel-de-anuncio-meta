// Método de Teste Validado — as regras aprovadas pelo Lucas.
// Nada escala sem uma venda validada no teste. Nada sobe sem aprovação dele.
export const REGRAS = {
  orcamentoDia: 20,
  diasMaxTeste: 3,
  gastoMaxTeste: 60,
  corteSemVenda: 25,
  criativosPorTeste: 3,
  passoEscala: 10,
} as const;

export function gastoMaxTeste(): number {
  return REGRAS.orcamentoDia * REGRAS.diasMaxTeste; // 60
}

/** Um criativo deve ser pausado? Gastou o valor de corte sem vender nenhuma. */
export function devePausarCriativo(gasto: number, vendas: number): boolean {
  return vendas === 0 && gasto >= REGRAS.corteSemVenda;
}

/** Uma campanha pode escalar? Precisa de ao menos 1 venda e custo por venda menor que a comissão. */
export function podeEscalar(vendas: number, gasto: number, comissao: number): boolean {
  if (vendas <= 0) return false;
  const custoPorVenda = gasto / vendas;
  return custoPorVenda < comissao;
}

export function custoPorVenda(gasto: number, vendas: number): number {
  return vendas > 0 ? gasto / vendas : 0;
}

export function lucro(receita: number, gasto: number): number {
  return receita - gasto;
}

export function roas(receita: number, gasto: number): number {
  return gasto > 0 ? receita / gasto : 0;
}
