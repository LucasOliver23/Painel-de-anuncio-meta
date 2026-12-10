// Leitura dos webhooks das plataformas de venda.
// Fontes verificadas em 10/12/2026 (documentação oficial de cada plataforma):
// - Kiwify: docs.kiwify.com.br + guia de payload — POST JSON com
//   webhook_event_type ("order_approved", "order_refunded", "chargeback"...),
//   order_id, order_status, payment_method, approved_date,
//   Product.product_name, Customer.full_name,
//   Commissions.charge_amount e Commissions.my_commission EM CENTAVOS.
//   Webhook em Apps → Webhooks, evento "Compra aprovada".
// - Eduzz: eduzz.github.io/webhook-v2 (oficial) — POST JSON ou form-urlencoded
//   com event_name ("invoice_paid", "invoice_refunded"...), type, origin /
//   origin_secret (chave de segurança), trans_cod, trans_orderid,
//   trans_status (3 = paga), trans_paid, trans_value, trans_paiddate,
//   aff_value (comissão do afiliado), pro_value (comissão do produtor),
//   product_cod, product_name. Só salva se retornar 200.
// - Monetizze: apidoc.monetizze.com.br/webhook (oficial) — POST JSON ou
//   form-urlencoded com id (único por disparo, para não contar duas vezes),
//   chave_unica (identificador da conta), codigo_venda, codigo_produto,
//   venda.valor, venda.valorRecebido, venda.status, data.
//   O painel só conta o que chega porque, na Monetizze, o usuário marca
//   apenas o evento "Finalizada / Aprovada" (Ferramentas → Postback).
//   A Monetizze NÃO envia a comissão separada: usa-se venda.valorRecebido
//   como "o que entrou para você" — veja o README.
// - Kirvano: help.kirvano.com (oficial) — POST JSON com event
//   ("SALE_APPROVED", "SALE_REFUNDED", "SALE_CHARGEBACK", "SALE_MED",
//   "SUBSCRIPTION_RENEWED"...), event_description, sale_id,
//   products[].name, fiscal.total_value, fiscal.affiliate_commission,
//   fiscal.commission (em REAIS), payment.finished_at, created_at.
//   Autenticação pelo cabeçalho Security-Token (sem HMAC, sem Bearer).
//
// Para qualquer plataforma, também aceitamos um payload GENÉRICO de venda
// (produto, valor, comissão, data, pedido) — documentado no README — para o
// caso de a plataforma mudar um campo ou o usuário testar com outro sistema.
// Nunca inventamos que uma plataforma está conectada: só conta venda depois
// que o webhook chega de verdade.

export type PlataformaWebhook = "kiwify" | "eduzz" | "monetizze" | "kirvano";

export const PLATAFORMAS_WEBHOOK: PlataformaWebhook[] = ["kiwify", "eduzz", "monetizze", "kirvano"];

export interface Venda {
  /** Chave única para não contar a mesma venda duas vezes: plataforma:pedido:evento. */
  id: string;
  plataforma: PlataformaWebhook;
  pedidoId: string;
  produto: string;
  /** Valor pago pelo cliente, em reais. */
  valor: number;
  /** Comissão / o que entrou para você, em reais. */
  comissao: number;
  /** Data da venda (texto original da plataforma, ou hoje). */
  data: string;
  evento: string;
  recebidoEm: string;
}

export type ParseResultado =
  | { tipo: "venda"; venda: Venda }
  | { tipo: "ignorado"; motivo: string }
  | { tipo: "erro"; motivo: string };

type Corpo = Record<string, unknown>;

function texto(v: unknown): string {
  return typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
}

function numero(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    let limpo = v.replace(/R\$\s*/i, "").trim();
    if (limpo.includes(",")) {
      // Formato brasileiro: "1.234,56" → ponto é milhar, vírgula é decimal.
      limpo = limpo.replace(/\./g, "").replace(",", ".");
    }
    // Sem vírgula, o ponto já é decimal ("47.5", "149.00") — não mexer.
    const n = Number(limpo);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

/** "R$ 149,00" → 149. "9700" (centavos) → 97 quando centavos=true. */
export function parseValor(v: unknown, centavos = false): number {
  const n = numero(v);
  if (n === undefined) return 0;
  return centavos ? n / 100 : n;
}

function campo(obj: Corpo, ...nomes: string[]): unknown {
  for (const n of nomes) if (obj[n] !== undefined && obj[n] !== null && obj[n] !== "") return obj[n];
  return undefined;
}

function hojeBR(): string {
  return new Date().toLocaleDateString("pt-BR");
}

function montarVenda(plataforma: PlataformaWebhook, pedidoId: string, evento: string, produto: string, valor: number, comissao: number, data: string): Venda {
  const id = `${plataforma}:${pedidoId || "sem-pedido"}:${evento}`;
  return {
    comissao: Math.max(0, comissao),
    data: data || hojeBR(),
    evento,
    id,
    pedidoId: pedidoId || "sem-pedido",
    plataforma,
    produto: produto || "Produto não informado",
    recebidoEm: new Date().toISOString(),
    valor: Math.max(0, valor),
  };
}

function parseKiwify(b: Corpo): ParseResultado {
  const evento = texto(b.webhook_event_type);
  if (evento === "order_refunded" || evento === "chargeback") {
    return { motivo: `Kiwify: ${evento === "chargeback" ? "chargeback" : "reembolso"} — não conta como venda nova.`, tipo: "ignorado" };
  }
  if (evento && evento !== "order_approved" && evento !== "subscription_renewed") {
    return { motivo: `Kiwify: evento "${evento}" não é venda aprovada — ignorado (ex.: Pix gerado não é venda).`, tipo: "ignorado" };
  }
  const pedidoId = texto(b.order_id);
  const comissoes = (b.Commissions || b.commissions || {}) as Corpo;
  const produto = (b.Product || b.product || {}) as Corpo;
  const valor = parseValor(comissoes.charge_amount, true);
  // my_commission = sua parte (afiliado). Sem ela (produtor), usa o valor cobrado.
  const comissao = parseValor(comissoes.my_commission, true) || valor;
  if (!pedidoId && valor <= 0) return { motivo: "Kiwify: payload sem order_id e sem valor — não dá para registrar a venda.", tipo: "erro" };
  return {
    tipo: "venda",
    venda: montarVenda("kiwify", pedidoId, evento || "order_approved", texto(produto.product_name), valor, comissao, texto(b.approved_date)),
  };
}

function parseEduzz(b: Corpo): ParseResultado {
  const evento = texto(b.event_name);
  if (evento === "ping") return { motivo: "Eduzz: evento ping (teste de ativação) — só confirma que a URL responde.", tipo: "ignorado" };
  if (evento === "invoice_refunded" || evento === "invoice_chargeback") {
    return { motivo: `Eduzz: ${evento} — reembolso/chargeback, não conta como venda nova.`, tipo: "ignorado" };
  }
  const pago = evento === "invoice_paid" || evento === "contract_up_to_date" || Number(b.trans_status) === 3;
  if (evento && !pago) {
    return { motivo: `Eduzz: evento "${evento}" não é fatura paga — ignorado (ex.: boleto gerado não é venda).`, tipo: "ignorado" };
  }
  const pedidoId = texto(b.trans_cod) || texto(b.trans_orderid);
  const valor = parseValor(campo(b, "trans_paid", "trans_value"));
  const comissao = parseValor(campo(b, "aff_value", "pro_value")) || valor;
  if (!pedidoId && valor <= 0) return { motivo: "Eduzz: payload sem trans_cod e sem valor — não dá para registrar a venda.", tipo: "erro" };
  const data = texto(b.trans_paiddate) || texto(b.trans_createdate);
  return {
    tipo: "venda",
    venda: montarVenda("eduzz", pedidoId, evento || "invoice_paid", texto(b.product_name), valor, comissao, data),
  };
}

function parseMonetizze(b: Corpo): ParseResultado {
  const venda = (b.venda || {}) as Corpo;
  const status = texto(venda.status).toLowerCase();
  if (status && !/aprovad|finalizad|conclu/.test(status)) {
    return { motivo: `Monetizze: status "${venda.status}" não é venda aprovada — ignorado.`, tipo: "ignorado" };
  }
  const pedidoId = texto(campo(b, "codigo_venda", "codigoVenda")) || texto(venda.codigo);
  const valor = parseValor(campo(venda, "valor", "valorRecebido", "valor_recebido"));
  // A Monetizze não envia a comissão separada: valorRecebido é o que entrou.
  const comissao = parseValor(venda.valorRecebido) || valor;
  if (!pedidoId && valor <= 0) return { motivo: "Monetizze: payload sem codigo_venda e sem valor — não dá para registrar a venda.", tipo: "erro" };
  const produto = texto(b.codigo_produto) ? `Produto Monetizze ${texto(b.codigo_produto)}` : "Produto Monetizze";
  return {
    tipo: "venda",
    venda: montarVenda("monetizze", pedidoId, "venda_aprovada", produto, valor, comissao, texto(b.data)),
  };
}

function parseKirvano(b: Corpo): ParseResultado {
  const evento = texto(b.event);
  if (evento === "SALE_REFUNDED" || evento === "SALE_CHARGEBACK" || evento === "SALE_MED") {
    return { motivo: `Kirvano: ${evento} — reembolso/chargeback/devolução, não conta como venda nova.`, tipo: "ignorado" };
  }
  if (evento && evento !== "SALE_APPROVED" && evento !== "SUBSCRIPTION_RENEWED") {
    return { motivo: `Kirvano: evento "${evento}" não é venda aprovada — ignorado (ex.: Pix gerado não é venda).`, tipo: "ignorado" };
  }
  const pedidoId = texto(b.sale_id);
  const fiscal = (b.fiscal || {}) as Corpo;
  const pagamento = (b.payment || {}) as Corpo;
  const produtos = Array.isArray(b.products) ? (b.products as Corpo[]) : [];
  const plano = (b.plan || {}) as Corpo;
  const numeroCobranca = texto(plano.charge_number);
  const valor = parseValor(campo(fiscal, "total_value")) || parseValor(b.total_price);
  const comissao =
    parseValor(campo(fiscal, "affiliate_commission", "affiliateCommission")) ||
    parseValor(campo(fiscal, "commission")) ||
    valor;
  if (!pedidoId && valor <= 0) return { motivo: "Kirvano: payload sem sale_id e sem valor — não dá para registrar a venda.", tipo: "erro" };
  // Assinatura: cada cobrança é uma venda — o número da cobrança entra na chave.
  const chavePedido = numeroCobranca ? `${pedidoId}#${numeroCobranca}` : pedidoId;
  const data = texto(pagamento.finished_at) || texto(b.created_at);
  return {
    tipo: "venda",
    venda: montarVenda("kirvano", chavePedido, evento || "SALE_APPROVED", texto(produtos[0]?.name), valor, comissao, data),
  };
}

/** Payload genérico (produto, valor, comissão, data, pedido) — documentado no README. */
function parseGenerico(plataforma: PlataformaWebhook, b: Corpo): ParseResultado {
  const produto = texto(campo(b, "produto", "product_name", "nome_produto", "product"));
  const valor = parseValor(campo(b, "valor", "value", "amount", "price", "total"));
  const comissao = parseValor(campo(b, "comissao", "commission", "my_commission")) || valor;
  const pedidoId = texto(campo(b, "pedido", "pedido_id", "order_id", "orderId", "id"));
  if (!produto && valor <= 0) {
    return { motivo: "Payload sem produto e sem valor — não dá para registrar a venda. Envie ao menos produto e valor (veja o README).", tipo: "erro" };
  }
  return {
    tipo: "venda",
    venda: montarVenda(plataforma, pedidoId, "venda", produto, valor, comissao, texto(campo(b, "data", "date", "created_at"))),
  };
}

export function parseVenda(plataforma: PlataformaWebhook, corpo: unknown): ParseResultado {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) {
    return { motivo: "Corpo vazio ou inválido — o webhook precisa enviar um JSON com os dados da venda.", tipo: "erro" };
  }
  const b = corpo as Corpo;
  switch (plataforma) {
    case "kiwify":
      // Sem nenhum campo conhecido da Kiwify, tenta o genérico.
      if (b.webhook_event_type !== undefined || b.order_id !== undefined || b.Commissions !== undefined) return parseKiwify(b);
      return parseGenerico(plataforma, b);
    case "eduzz":
      if (b.event_name !== undefined || b.trans_cod !== undefined || b.trans_status !== undefined) return parseEduzz(b);
      return parseGenerico(plataforma, b);
    case "monetizze":
      if (b.venda !== undefined || b.codigo_venda !== undefined || b.chave_unica !== undefined) return parseMonetizze(b);
      return parseGenerico(plataforma, b);
    case "kirvano":
      if (b.event !== undefined || b.sale_id !== undefined || b.fiscal !== undefined) return parseKirvano(b);
      return parseGenerico(plataforma, b);
  }
}

/** Confere o segredo do webhook, quando a plataforma envia um.
 * Retorna "ok" | "invalido" | "ausente" (ausente = a plataforma não mandou
 * nenhum campo de autenticação; nesse caso o painel aceita mas avisa, porque
 * algumas plataformas não documentam o envio do token no corpo). */
export function conferirSegredo(
  plataforma: PlataformaWebhook,
  corpo: Corpo,
  headers: Record<string, string | null>,
  queryToken: string | null,
  segredo?: string
): "ok" | "invalido" | "ausente" {
  if (!segredo) return "ok"; // Sem segredo configurado, não há o que conferir.
  let candidato: string | null = null;
  if (plataforma === "kirvano") {
    candidato = headers["security-token"] ?? null;
  } else if (plataforma === "eduzz") {
    candidato = texto(campo(corpo, "origin", "origin_secret")) || null;
  } else if (plataforma === "monetizze") {
    candidato = texto(corpo.chave_unica) || null;
  } else {
    candidato = texto(campo(corpo, "token", "webhook_token")) || headers["x-kiwify-token"] || queryToken;
  }
  if (!candidato) return "ausente";
  return candidato === segredo ? "ok" : "invalido";
}
