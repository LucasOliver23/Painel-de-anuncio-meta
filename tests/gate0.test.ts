import { describe, expect, it } from "vitest";
import {
  avisoGate0,
  checklistsGate0Padrao,
  infoCanalGate0,
  normalizarChecklistsGate0,
  progressoGate0,
  rotuloGate0,
} from "../lib/gate0";

describe("Gate 0 — viabilidade de conta", () => {
  it("Google Ads é o canal utilizável hoje e pode publicar (manual, com aprovação)", () => {
    const info = infoCanalGate0("Google Ads");
    expect(info.estado).toBe("utilizavel");
    expect(info.podePublicarHoje).toBe(true);
    const aviso = avisoGate0("Google Ads");
    expect(aviso?.nivel).toBe("ok");
    expect(aviso?.podePublicarHoje).toBe(true);
  });

  it("Meta Ads está bloqueado para o Lucas: só rascunho, sem promessa de publicação", () => {
    const info = infoCanalGate0("Meta Ads");
    expect(info.estado).toBe("bloqueado_rascunho");
    expect(info.podePublicarHoje).toBe(false);
    const aviso = avisoGate0("Meta Ads");
    expect(aviso?.nivel).toBe("bloqueado");
    expect(aviso?.podePublicarHoje).toBe(false);
    expect(aviso?.texto).toMatch(/rascunho/);
    expect(aviso?.texto).toMatch(/Google Ads/);
  });

  it("TikTok Ads é não verificado, não canal pronto", () => {
    const info = infoCanalGate0("TikTok Ads");
    expect(info.estado).toBe("nao_verificado");
    expect(info.podePublicarHoje).toBe(false);
    const aviso = avisoGate0("TikTok Ads");
    expect(aviso?.nivel).toBe("aviso");
    expect(aviso?.texto).toMatch(/não.*verificado|falta confirmar/i);
  });

  it("sem canal escolhido não há aviso", () => {
    expect(avisoGate0("")).toBeNull();
    expect(avisoGate0(undefined)).toBeNull();
  });

  it("padrão honesto: só a conta do Google vem marcada como criada", () => {
    const padrao = checklistsGate0Padrao();
    expect(padrao["Google Ads"].contaCriada).toBe(true);
    expect(padrao["Google Ads"].identidadePagamento).toBe(false);
    expect(progressoGate0(padrao["Meta Ads"])).toEqual({ feitos: 0, total: 5, completo: false });
    expect(progressoGate0(padrao["TikTok Ads"]).feitos).toBe(0);
  });

  it("progresso e rótulo do checklist", () => {
    const completo = {
      contaCriada: true, identidadePagamento: true, paginaDominio: true,
      pixelTracking: true, politicaNichoLida: true,
    };
    expect(progressoGate0(completo)).toEqual({ feitos: 5, total: 5, completo: true });
    expect(rotuloGate0("Google Ads", completo)).toMatch(/checklist 5\/5 \(completo\)/);
  });

  it("normaliza localStorage antigo/inválido sem quebrar", () => {
    expect(normalizarChecklistsGate0(null)["Google Ads"].contaCriada).toBe(true);
    expect(normalizarChecklistsGate0("lixo")["Meta Ads"].contaCriada).toBe(false);
    const parcial = normalizarChecklistsGate0({ "Meta Ads": { contaCriada: true } });
    expect(parcial["Meta Ads"].contaCriada).toBe(true);
    expect(parcial["Google Ads"].contaCriada).toBe(true);
    expect(parcial["TikTok Ads"].pixelTracking).toBe(false);
  });
});
