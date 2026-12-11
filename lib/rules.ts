// Método de Teste Validado — as regras aprovadas pelo Lucas.
// Nada escala sem uma venda validada no teste. Nada sobe sem aprovação dele.
// Orçamento em 2 níveis (2026-12-11): Nível A R$ 25 é teste de fumaça
// (política/link/clique/CPC) e NÃO prova que o produto não vende;
// Nível B é a perda máxima de validação, 1x a 2x a comissão líquida
// (calculado em lib/mineracao.ts). O histórico R$ 20/dia continua.
export const REGRAS = {
  orcamentoDia: 20,
  diasMaxTeste: 3,
  gastoMaxTeste: 60,
  corteSemVenda: 25, // Nível A (fumaça) — ver orçamento em 2 níveis
  nivelAFumaca: 25,
  nivelBMultiplicadores: [1, 2],
  criativosPorTeste: 3,
  passoEscala: 10,
} as const;

export function gastoMaxTeste(): number {
  return REGRAS.orcamentoDia * REGRAS.diasMaxTeste; // 60
}

/** Um criativo deve ser pausado para revisão no Nível A? Gastou R$ 25
 * sem vender: pausar e conferir política/link/clique/CPC — isso sozinho
 * não declara o produto reprovado por falta de venda (isso é o Nível B). */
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
