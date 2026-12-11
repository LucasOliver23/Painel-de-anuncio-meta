// Módulo 1 — Mineração & Calculadora de Viabilidade.
// Funções puras, sem API e sem promessa de venda: a conta só diz se o
// produto FECHA NO PAPEL antes de gastar. Score é só um guia.

export type PlataformaTeste = "Google Ads" | "Meta Ads" | "TikTok Ads";
export type EstadoMineracao = "rascunho" | "em_validação" | "aprovado" | "bloqueado";
export type VereditoMineracao = "Fecha no papel" | "Não fecha" | "Falta validar";

export interface EntradaMineracao {
  nome?: string;
  preco?: number;
  comissaoValor?: number; // R$ bruto por venda
  comissaoPercentual?: number; // % do preço (usado se o valor R$ não vier)
  reembolsoPercentual?: number; // % estimado
  taxas?: number; // R$ taxa/imposto/repasse por venda (ajuste 1 do Lucas)
  cpcEstimado?: number; // R$ por clique no nicho
  cvrPercentual?: number; // % clique -> venda assumida da página
  linkTestadoAbreRapido?: boolean;
  afiliacaoAprovada?: boolean;
  regrasProdutor?: string;
  podeMeta?: boolean;
  podeGoogle?: boolean;
  podeTikTok?: boolean;
  podeLinkDireto?: boolean;
  podeBrandBidding?: boolean;
  nichoSensivel?: boolean;
  plataformaTeste?: PlataformaTeste | "";
  diasNoAr?: number;
  versoesAnunciantes?: number;
  urlAnuncioBiblioteca?: string;
}

/** Orçamento em 2 níveis (aprovado pelo Lucas em 2026-12-11).
 * Nível A = teste de fumaça de R$ 25: reprova SÓ por política, link
 * quebrado, zero clique qualificado ou CPC acima do CPC máximo.
 * R$ 25 NÃO prova que o produto não vende.
 * Nível B = perda máxima de validação: 1x e 2x a comissão líquida,
 * pré-aprovada, antes de declarar o produto reprovado por falta de venda. */
export interface OrcamentoDoisNiveis {
  orcamentoDia: number;
  nivelA: number;
  nivelB1x: number | null;
  nivelB2x: number | null;
  diasNivelA: number | null;
  diasNivelB1x: number | null;
  diasNivelB2x: number | null;
  cliquesNivelA: number | null;
  cliquesNivelB1x: number | null;
  cliquesNivelB2x: number | null;
  cpcAcimaDoMaximo: boolean | null;
  reprovaNivelA: boolean;
  motivoNivelA: string;
  explicacao: string;
}

export const ORCAMENTO_DIA_PADRAO = 20;
export const NIVEL_A_FUMACA = 25;

export function calcularOrcamentoDoisNiveis(entrada: {
  comissaoLiquida?: number | null;
  cpcEstimado?: number | null;
  cpcMaximo?: number | null;
  orcamentoDia?: number;
}): OrcamentoDoisNiveis {
  const orcamentoDia = entrada.orcamentoDia && entrada.orcamentoDia > 0 ? entrada.orcamentoDia : ORCAMENTO_DIA_PADRAO;
  const liquida = typeof entrada.comissaoLiquida === "number" && Number.isFinite(entrada.comissaoLiquida) && entrada.comissaoLiquida > 0 ? round2(entrada.comissaoLiquida) : null;
  const cpcEstimado = typeof entrada.cpcEstimado === "number" && Number.isFinite(entrada.cpcEstimado) && entrada.cpcEstimado > 0 ? entrada.cpcEstimado : null;
  const cpcMaximo = typeof entrada.cpcMaximo === "number" && Number.isFinite(entrada.cpcMaximo) && entrada.cpcMaximo > 0 ? entrada.cpcMaximo : null;
  const nivelB1x = liquida;
  const nivelB2x = liquida !== null ? round2(liquida * 2) : null;
  const dias = (valor: number | null) => valor === null ? null : round2(valor / orcamentoDia);
  const cliques = (valor: number | null) => valor === null || cpcEstimado === null ? null : Math.floor(valor / cpcEstimado);
  const cpcAcimaDoMaximo = cpcEstimado === null || cpcMaximo === null ? null : cpcEstimado > cpcMaximo;
  const reprovaNivelA = cpcAcimaDoMaximo === true;
  return {
    orcamentoDia,
    nivelA: NIVEL_A_FUMACA,
    nivelB1x,
    nivelB2x,
    diasNivelA: dias(NIVEL_A_FUMACA),
    diasNivelB1x: dias(nivelB1x),
    diasNivelB2x: dias(nivelB2x),
    cliquesNivelA: cliques(NIVEL_A_FUMACA),
    cliquesNivelB1x: cliques(nivelB1x),
    cliquesNivelB2x: cliques(nivelB2x),
    cpcAcimaDoMaximo,
    reprovaNivelA,
    motivoNivelA: reprovaNivelA
      ? "Reprova já no Nível A: o CPC estimado está acima do CPC máximo — cada clique custa mais do que a comissão consegue pagar."
      : "Nível A (R$ 25) só reprova por política, link quebrado, zero clique qualificado ou CPC acima do CPC máximo.",
    explicacao: "R$ 25 é teste de fumaça (política + cliques + página abre), não prova que o produto não vende. A validação de venda é o Nível B: perda máxima pré-aprovada de 1x a 2x a comissão líquida.",
  };
}

export interface ResultadoMineracao {
  comissaoBruta: number | null;
  comissaoLiquida: number | null;
  cpaMaximo: number | null;
  cpcMaximo: number | null;
  cliquesAteUmaVenda: number | null;
  gastoEstimadoAteUmaVenda: number | null;
  veredito: VereditoMineracao;
  estado: EstadoMineracao;
  score: number; // 0-100, só guia
  scoreDetalhe: { demanda: number; economia: number; pagina: number; politica: number };
  faltando: string[];
  motivos: string[];
  orcamento: OrcamentoDoisNiveis;
}

const num = (v: number | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const round2 = (v: number) => Math.round(v * 100) / 100;

export function comissaoBrutaDe(e: EntradaMineracao): number | null {
  const valor = num(e.comissaoValor);
  if (valor !== null && valor > 0) return round2(valor);
  const preco = num(e.preco);
  const pct = num(e.comissaoPercentual);
  if (preco !== null && preco > 0 && pct !== null && pct > 0) return round2((preco * pct) / 100);
  return null;
}

export function calcularViabilidade(e: EntradaMineracao): ResultadoMineracao {
  const faltando: string[] = [];
  const motivos: string[] = [];

  const preco = num(e.preco);
  const bruta = comissaoBrutaDe(e);
  const reembolso = num(e.reembolsoPercentual) ?? 0;
  const taxas = num(e.taxas) ?? 0;
  const cpcEstimado = num(e.cpcEstimado);
  const cvr = num(e.cvrPercentual);

  if (!e.nome?.trim()) faltando.push("nome do produto");
  if (preco === null || preco <= 0) faltando.push("preço maior que zero");
  if (bruta === null) faltando.push("comissão em R$ ou em % do preço");
  if (reembolso < 0 || reembolso >= 100) faltando.push("reembolso % entre 0 e menos de 100");
  if (taxas < 0) faltando.push("taxas em R$ (não pode ser negativo)");
  if (cpcEstimado === null || cpcEstimado <= 0) faltando.push("CPC estimado do nicho");
  if (cvr === null || cvr <= 0 || cvr > 100) faltando.push("CVR da página % (maior que zero)");
  if (!e.plataformaTeste) faltando.push("1 plataforma de teste neste ciclo (Google, Meta ou TikTok)");

  const numericosOk =
    preco !== null && preco > 0 && bruta !== null && cpcEstimado !== null && cpcEstimado > 0 &&
    cvr !== null && cvr > 0 && cvr <= 100 && reembolso >= 0 && reembolso < 100 && taxas >= 0;

  let liquida: number | null = null;
  let cpaMaximo: number | null = null;
  let cpcMaximo: number | null = null;
  let cliques: number | null = null;
  let gastoAteVenda: number | null = null;

  if (bruta !== null && reembolso >= 0 && reembolso < 100 && taxas >= 0) {
    liquida = round2(bruta * (1 - reembolso / 100) - taxas);
    cpaMaximo = liquida;
  }
  if (cpaMaximo !== null && cvr !== null && cvr > 0 && cvr <= 100) {
    cpcMaximo = round2(cpaMaximo * (cvr / 100));
    cliques = Math.ceil(100 / cvr);
    if (cpcEstimado !== null && cpcEstimado > 0) gastoAteVenda = round2(cpcEstimado * cliques);
  }

  // Validações de campo (não são conta, são conferência real)
  const regrasPreenchidas = Boolean(
    e.regrasProdutor?.trim() || e.podeMeta || e.podeGoogle || e.podeTikTok || e.podeLinkDireto || e.podeBrandBidding,
  );
  if (!e.linkTestadoAbreRapido) faltando.push("testar o link da página de vendas (abrir rápido no celular e no PC)");
  if (!e.afiliacaoAprovada) faltando.push("afiliação aprovada");
  if (!regrasPreenchidas) faltando.push("regras de tráfego do produtor");
  if (e.plataformaTeste === "Google Ads" && !e.podeGoogle) faltando.push("produtor permite Google Ads (marque nas regras)");
  if (e.plataformaTeste === "Meta Ads" && !e.podeMeta) faltando.push("produtor permite Meta Ads (marque nas regras)");
  if (e.plataformaTeste === "TikTok Ads" && !e.podeTikTok) faltando.push("produtor permite TikTok Ads (marque nas regras)");

  // Score-guia (máx. 100). Não promete venda.
  const dias = num(e.diasNoAr) ?? 0;
  const versoes = num(e.versoesAnunciantes) ?? 0;
  const demanda = (dias >= 30 ? 15 : dias >= 14 ? 10 : dias > 0 ? 5 : 0) + (versoes >= 3 ? 10 : versoes >= 1 ? 5 : 0);
  let economia = 0;
  if (cpcEstimado !== null && cpcMaximo !== null && cpcMaximo > 0) {
    economia = cpcEstimado <= cpcMaximo / 2 ? 25 : cpcEstimado <= cpcMaximo ? 18 : cpcEstimado <= cpcMaximo * 1.5 ? 8 : 0;
  }
  const pagina = (e.linkTestadoAbreRapido ? 15 : 0) + (e.afiliacaoAprovada ? 10 : 0);
  const politica = (e.nichoSensivel ? 5 : 15) + (regrasPreenchidas ? 10 : 0);
  const score = Math.min(100, demanda + economia + pagina + politica);

  let veredito: VereditoMineracao;
  let estado: EstadoMineracao;
  const soNomeVazio = !e.nome?.trim() && bruta === null && preco === null;

  if (!numericosOk || cpaMaximo === null || cpcMaximo === null) {
    veredito = "Falta validar";
    estado = soNomeVazio ? "rascunho" : "em_validação";
    motivos.push("Faltam números para calcular CPA máximo e CPC máximo. Sem esses dois, não avança.");
  } else if (liquida !== null && liquida <= 0) {
    veredito = "Não fecha";
    estado = "bloqueado";
    motivos.push("A comissão líquida ficou zero ou negativa depois de reembolso e taxas. Não sobra nada para pagar anúncio.");
  } else if (cpcEstimado !== null && cpcEstimado > cpcMaximo) {
    veredito = "Não fecha";
    estado = "bloqueado";
    motivos.push(`O clique estimado custa mais que o teto que a comissão paga. Troque de produto, preço ou página — não adianta trocar o público.`);
  } else if (faltando.length > 0) {
    veredito = "Falta validar";
    estado = "em_validação";
    motivos.push("A conta fecha, mas ainda falta conferir os itens da lista antes de aprovar.");
  } else {
    veredito = "Fecha no papel";
    estado = "aprovado";
    motivos.push("Conta fecha e validações conferidas. Isso não garante venda — só autoriza o teste em 2 níveis: Nível A R$ 25 (fumaça: política/link/clique/CPC) e Nível B de 1x a 2x a comissão líquida para validar venda, a R$ 20/dia.");
  }
  if (e.nichoSensivel) motivos.push("Nicho sensível: revisão dura nas plataformas. Sem promessa de resultado, prazo ou antes/depois.");

  return {
    comissaoBruta: bruta,
    comissaoLiquida: liquida,
    cpaMaximo,
    cpcMaximo,
    cliquesAteUmaVenda: cliques,
    gastoEstimadoAteUmaVenda: gastoAteVenda,
    veredito,
    estado,
    score,
    scoreDetalhe: { demanda, economia, pagina, politica },
    faltando,
    motivos,
    orcamento: calcularOrcamentoDoisNiveis({ comissaoLiquida: liquida, cpcEstimado, cpcMaximo }),
  };
}

/** Trava real do Módulo 1: só libera com CPA/CPC calculados e veredito aprovado. */
export function podeAvancarMineracao(r: ResultadoMineracao): boolean {
  return r.veredito === "Fecha no papel" && r.estado === "aprovado" && r.cpaMaximo !== null && r.cpcMaximo !== null;
}
