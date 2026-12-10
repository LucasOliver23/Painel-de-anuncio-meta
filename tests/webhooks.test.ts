import { describe, expect, it } from "vitest";
import { conferirSegredo, parseValor, parseVenda } from "../lib/webhooks";

describe("Webhooks — leitura da venda (campos documentados de cada plataforma)", () => {
  it("Kiwify: compra aprovada lê produto, valor e comissão em centavos", () => {
    const r = parseVenda("kiwify", {
      Commissions: { charge_amount: 9700, my_commission: 8800 },
      Customer: { full_name: "Ana Souza" },
      Product: { product_name: "Curso de Marketing" },
      approved_date: "2026-12-09",
      order_id: "a1b2c3",
      order_status: "paid",
      payment_method: "pix",
      webhook_event_type: "order_approved",
    });
    expect(r.tipo).toBe("venda");
    if (r.tipo === "venda") {
      expect(r.venda.valor).toBe(97);
      expect(r.venda.comissao).toBe(88);
      expect(r.venda.produto).toBe("Curso de Marketing");
      expect(r.venda.pedidoId).toBe("a1b2c3");
    }
  });

  it("Kiwify: Pix gerado e reembolso não contam como venda", () => {
    expect(parseVenda("kiwify", { webhook_event_type: "pix_created" }).tipo).toBe("ignorado");
    expect(parseVenda("kiwify", { order_id: "x", webhook_event_type: "order_refunded" }).tipo).toBe("ignorado");
  });

  it("Eduzz: fatura paga (invoice_paid, trans_status 3) lê valor e comissão do afiliado", () => {
    const r = parseVenda("eduzz", {
      aff_value: 47.5,
      event_name: "invoice_paid",
      origin: "segredo-eduzz",
      product_name: "Curso de Afiliados do Zero",
      trans_cod: 12345,
      trans_paid: 97,
      trans_paiddate: "2026-12-09",
      trans_status: 3,
      trans_value: 97,
    });
    expect(r.tipo).toBe("venda");
    if (r.tipo === "venda") {
      expect(r.venda.valor).toBe(97);
      expect(r.venda.comissao).toBe(47.5);
      expect(r.venda.pedidoId).toBe("12345");
    }
  });

  it("Eduzz: ping de teste responde 200 sem registrar venda; boleto aguardando não é venda", () => {
    expect(parseVenda("eduzz", { event_name: "ping" }).tipo).toBe("ignorado");
    expect(parseVenda("eduzz", { event_name: "invoice_waiting_payment", trans_status: 15 }).tipo).toBe("ignorado");
  });

  it("Monetizze: venda aprovada usa valorRecebido como o que entrou", () => {
    const r = parseVenda("monetizze", {
      chave_unica: "abc",
      codigo_produto: 77,
      codigo_venda: 555,
      data: "2026-12-09 10:30:00",
      id: "wh-1",
      venda: { status: "Finalizada", valor: 67, valorRecebido: 60 },
    });
    expect(r.tipo).toBe("venda");
    if (r.tipo === "venda") {
      expect(r.venda.valor).toBe(67);
      expect(r.venda.comissao).toBe(60);
      expect(r.venda.pedidoId).toBe("555");
    }
  });

  it("Kirvano: SALE_APPROVED lê fiscal em reais e o nome do produto", () => {
    const r = parseVenda("kirvano", {
      created_at: "2026-12-09 10:00:00",
      event: "SALE_APPROVED",
      fiscal: { affiliate_commission: 37.9, commission: 10, total_value: 149 },
      payment: { finished_at: "2026-12-09 10:05:00" },
      products: [{ name: "Curso Kirvano" }],
      sale_id: "sale-9",
    });
    expect(r.tipo).toBe("venda");
    if (r.tipo === "venda") {
      expect(r.venda.valor).toBe(149);
      expect(r.venda.comissao).toBe(37.9);
      expect(r.venda.produto).toBe("Curso Kirvano");
      expect(r.venda.data).toBe("2026-12-09 10:05:00");
    }
  });

  it("Kirvano: reembolso e Pix gerado não contam como venda", () => {
    expect(parseVenda("kirvano", { event: "SALE_REFUNDED", sale_id: "s1" }).tipo).toBe("ignorado");
    expect(parseVenda("kirvano", { event: "PIX_GENERATED", sale_id: "s1" }).tipo).toBe("ignorado");
  });

  it("Payload genérico: produto + valor + comissão + data funcionam em qualquer plataforma", () => {
    const r = parseVenda("kiwify", { comissao: 20, data: "2026-12-09", pedido: "ped-1", produto: "Ebook X", valor: 47 });
    expect(r.tipo).toBe("venda");
    if (r.tipo === "venda") expect(r.venda.valor).toBe(47);
  });

  it("Payload vazio ou sem dados = erro 400, não registra venda fantasma", () => {
    expect(parseVenda("kiwify", {}).tipo).toBe("erro");
    expect(parseVenda("eduzz", null).tipo).toBe("erro");
    expect(parseVenda("monetizze", "texto").tipo).toBe("erro");
  });

  it("parseValor entende centavos, número e texto em reais", () => {
    expect(parseValor(9700, true)).toBe(97);
    expect(parseValor("R$ 149,00")).toBe(149);
    expect(parseValor("R$ 1.234,56")).toBe(1234.56);
    expect(parseValor("47.5")).toBe(47.5); // ponto decimal não é milhar
    expect(parseValor(67)).toBe(67);
    expect(parseValor(undefined)).toBe(0);
  });
});

describe("Webhooks — conferência do segredo", () => {
  it("Kirvano: Security-Token diferente = inválido; igual = ok", () => {
    expect(conferirSegredo("kirvano", {}, { "security-token": "certo" }, null, "certo")).toBe("ok");
    expect(conferirSegredo("kirvano", {}, { "security-token": "errado" }, null, "certo")).toBe("invalido");
  });

  it("Eduzz: campo origin é o segredo", () => {
    expect(conferirSegredo("eduzz", { origin: "tok" }, {}, null, "tok")).toBe("ok");
    expect(conferirSegredo("eduzz", { origin: "outro" }, {}, null, "tok")).toBe("invalido");
  });

  it("Monetizze: chave_unica é conferida quando configurada", () => {
    expect(conferirSegredo("monetizze", { chave_unica: "abc" }, {}, null, "abc")).toBe("ok");
    expect(conferirSegredo("monetizze", { chave_unica: "xyz" }, {}, null, "abc")).toBe("invalido");
  });

  it("Sem segredo configurado, não bloqueia (ok); segredo configurado sem campo = ausente", () => {
    expect(conferirSegredo("kiwify", {}, {}, null, undefined)).toBe("ok");
    expect(conferirSegredo("kiwify", {}, {}, null, "segredo")).toBe("ausente");
    expect(conferirSegredo("kiwify", { token: "segredo" }, {}, null, "segredo")).toBe("ok");
  });
});
