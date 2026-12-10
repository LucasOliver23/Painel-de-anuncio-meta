import { describe, expect, it } from "vitest";
import { custoPorVenda, devePausarCriativo, gastoMaxTeste, lucro, podeEscalar, roas } from "../lib/rules";

describe("Método de Teste Validado", () => {
  it("gasto máximo do teste é R$ 60 (R$ 20/dia x 3 dias)", () => {
    expect(gastoMaxTeste()).toBe(60);
  });
  it("pausa criativo que gastou R$ 25 sem vender", () => {
    expect(devePausarCriativo(25, 0)).toBe(true);
    expect(devePausarCriativo(24, 0)).toBe(false);
    expect(devePausarCriativo(30, 1)).toBe(false);
  });
  it("só escala quem vende com custo menor que a comissão", () => {
    expect(podeEscalar(2, 50, 47)).toBe(true); // R$ 25 por venda < R$ 47
    expect(podeEscalar(1, 50, 47)).toBe(false); // R$ 50 por venda > R$ 47
    expect(podeEscalar(0, 10, 47)).toBe(false);
  });
  it("calcula custo por venda, lucro e ROAS", () => {
    expect(custoPorVenda(50, 2)).toBe(25);
    expect(lucro(94, 50)).toBe(44);
    expect(roas(94, 50)).toBeCloseTo(1.88, 2);
  });
});
