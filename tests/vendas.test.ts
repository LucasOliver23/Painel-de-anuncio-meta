import { describe, expect, it } from "vitest";
import { registrarVenda, resumoLucroReal } from "../lib/vendas";
import type { Venda } from "../lib/webhooks";

function venda(parcial: Partial<Venda> & { id: string }): Venda {
  return {
    comissao: 47,
    data: "09/12/2026",
    evento: "order_approved",
    pedidoId: "p1",
    plataforma: "kiwify",
    produto: "Produto X",
    recebidoEm: new Date().toISOString(),
    valor: 97,
    ...parcial,
  };
}

describe("Vendas reais — lucro a partir do webhook", () => {
  it("lucro real = comissões recebidas − gasto em anúncios", () => {
    const vendas = [venda({ comissao: 47, id: "kiwify:p1:order_approved" }), venda({ comissao: 38, id: "kiwify:p2:order_approved", plataforma: "eduzz" })];
    const r = resumoLucroReal(vendas, 50);
    expect(r.totalVendas).toBe(2);
    expect(r.comissoes).toBe(85);
    expect(r.lucroReal).toBe(35);
    expect(r.roasReal).toBeCloseTo(1.7, 2);
  });

  it("sem vendas, lucro real é o gasto negativo e ROAS é zero", () => {
    const r = resumoLucroReal([], 60);
    expect(r.lucroReal).toBe(-60);
    expect(r.roasReal).toBe(0);
  });

  it("a mesma venda não conta duas vezes (mesma chave plataforma:pedido:evento)", async () => {
    const v = venda({ id: "kirvano:sale-9:SALE_APPROVED" });
    const primeira = await registrarVenda(v);
    const segunda = await registrarVenda(v);
    expect(primeira.duplicada).toBe(false);
    expect(segunda.duplicada).toBe(true);
  });
});
