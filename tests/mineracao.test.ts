import { describe, expect, it } from "vitest";
import { calcularOrcamentoDoisNiveis, calcularViabilidade, podeAvancarMineracao, type EntradaMineracao } from "../lib/mineracao";

const base: EntradaMineracao = {
  nome: "Produto real",
  preco: 97,
  comissaoValor: 50,
  reembolsoPercentual: 10,
  taxas: 0,
  cpcEstimado: 0.3,
  cvrPercentual: 1,
  linkTestadoAbreRapido: true,
  afiliacaoAprovada: true,
  regrasProdutor: "Pode Google Ads, sem link direto",
  podeGoogle: true,
  plataformaTeste: "Google Ads",
  diasNoAr: 35,
  versoesAnunciantes: 3,
};

describe("Módulo 1 — Mineração & Calculadora de Viabilidade", () => {
  it("fecha no papel: CPA máx R$ 45 e CPC máx R$ 0,45 com CVR 1%", () => {
    const r = calcularViabilidade(base);
    expect(r.comissaoLiquida).toBe(45);
    expect(r.cpaMaximo).toBe(45);
    expect(r.cpcMaximo).toBe(0.45);
    expect(r.cliquesAteUmaVenda).toBe(100);
    expect(r.gastoEstimadoAteUmaVenda).toBe(30);
    expect(r.veredito).toBe("Fecha no papel");
    expect(r.estado).toBe("aprovado");
    expect(podeAvancarMineracao(r)).toBe(true);
  });

  it("não fecha quando o CPC estimado passa do teto", () => {
    const r = calcularViabilidade({ ...base, cpcEstimado: 2 });
    expect(r.cpcMaximo).toBe(0.45);
    expect(r.veredito).toBe("Não fecha");
    expect(r.estado).toBe("bloqueado");
    expect(podeAvancarMineracao(r)).toBe(false);
  });

  it("taxas reduzem a comissão líquida e o CPA máximo", () => {
    const semTaxa = calcularViabilidade(base);
    const comTaxa = calcularViabilidade({ ...base, taxas: 5 });
    expect(semTaxa.comissaoLiquida).toBe(45);
    expect(comTaxa.comissaoLiquida).toBe(40);
    expect(comTaxa.cpaMaximo).toBe(40);
    expect(comTaxa.cpcMaximo).toBe(0.4);
  });

  it("reembolso reduz a comissão líquida", () => {
    const r = calcularViabilidade({ ...base, reembolsoPercentual: 20 });
    expect(r.comissaoLiquida).toBe(40);
  });

  it("comissão em % do preço também calcula", () => {
    const r = calcularViabilidade({ ...base, comissaoValor: undefined, comissaoPercentual: 50, preco: 100, reembolsoPercentual: 0 });
    expect(r.comissaoBruta).toBe(50);
    expect(r.comissaoLiquida).toBe(50);
  });

  it("CVR zero ou inválida = falta validar, sem CPC máximo", () => {
    for (const cvrPercentual of [0, -1, 101, undefined]) {
      const r = calcularViabilidade({ ...base, cvrPercentual });
      expect(r.veredito).toBe("Falta validar");
      expect(r.cpcMaximo).toBeNull();
      expect(podeAvancarMineracao(r)).toBe(false);
    }
  });

  it("campos faltando = falta validar (link, afiliação, regras)", () => {
    const r = calcularViabilidade({ ...base, linkTestadoAbreRapido: false, afiliacaoAprovada: false, regrasProdutor: "", podeGoogle: false });
    expect(r.veredito).toBe("Falta validar");
    expect(r.estado).toBe("em_validação");
    expect(r.faltando.join(" ")).toMatch(/link/);
    expect(r.faltando.join(" ")).toMatch(/afiliação/);
    expect(podeAvancarMineracao(r)).toBe(false);
  });

  it("sem números = rascunho/em validação e trava fechada", () => {
    const r = calcularViabilidade({});
    expect(r.veredito).toBe("Falta validar");
    expect(r.estado).toBe("rascunho");
    expect(r.cpaMaximo).toBeNull();
    expect(podeAvancarMineracao(r)).toBe(false);
  });

  it("canal escolhido sem permissão do produtor não libera", () => {
    const r = calcularViabilidade({ ...base, plataformaTeste: "Meta Ads", podeMeta: false });
    expect(r.veredito).toBe("Falta validar");
    expect(r.faltando.join(" ")).toMatch(/Meta Ads/);
  });
});

describe("Orçamento em 2 níveis (2026-12-11)", () => {
  it("comissão líquida R$ 45 → Nível B R$ 45 (1x) e R$ 90 (2x), dias a R$ 20/dia", () => {
    const o = calcularOrcamentoDoisNiveis({ comissaoLiquida: 45, cpcEstimado: 0.3, cpcMaximo: 0.45 });
    expect(o.nivelA).toBe(25);
    expect(o.nivelB1x).toBe(45);
    expect(o.nivelB2x).toBe(90);
    expect(o.diasNivelA).toBe(1.25);
    expect(o.diasNivelB1x).toBe(2.25);
    expect(o.diasNivelB2x).toBe(4.5);
    expect(o.cliquesNivelA).toBe(83);
    expect(o.cliquesNivelB1x).toBe(150);
    expect(o.cliquesNivelB2x).toBe(300);
    expect(o.cpcAcimaDoMaximo).toBe(false);
    expect(o.reprovaNivelA).toBe(false);
    expect(o.explicacao).toMatch(/não prova que o produto não vende/);
  });

  it("CPC acima do CPC máximo reprova já no Nível A", () => {
    const o = calcularOrcamentoDoisNiveis({ comissaoLiquida: 45, cpcEstimado: 2, cpcMaximo: 0.45 });
    expect(o.cpcAcimaDoMaximo).toBe(true);
    expect(o.reprovaNivelA).toBe(true);
    expect(o.motivoNivelA).toMatch(/Nível A/);
    expect(o.motivoNivelA).toMatch(/CPC/);
  });

  it("sem comissão líquida/CPC, Nível B e cliques ficam nulos (sem inventar número)", () => {
    const o = calcularOrcamentoDoisNiveis({});
    expect(o.nivelA).toBe(25);
    expect(o.nivelB1x).toBeNull();
    expect(o.nivelB2x).toBeNull();
    expect(o.diasNivelB1x).toBeNull();
    expect(o.cliquesNivelA).toBeNull();
    expect(o.cpcAcimaDoMaximo).toBeNull();
    expect(o.reprovaNivelA).toBe(false);
  });

  it("calcularViabilidade já devolve o orçamento em 2 níveis sem quebrar o veredito", () => {
    const r = calcularViabilidade(base);
    expect(r.veredito).toBe("Fecha no papel");
    expect(r.orcamento.nivelB1x).toBe(45);
    expect(r.orcamento.nivelB2x).toBe(90);
    expect(r.orcamento.diasNivelB2x).toBe(4.5);
    expect(r.motivos.join(" ")).toMatch(/2 níveis/);
  });

  it("produto que não fecha por CPC também reprova no Nível A", () => {
    const r = calcularViabilidade({ ...base, cpcEstimado: 2 });
    expect(r.veredito).toBe("Não fecha");
    expect(r.orcamento.reprovaNivelA).toBe(true);
  });
});
