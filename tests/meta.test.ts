import { describe, expect, it, vi } from "vitest";
import { validarMetaToken } from "../lib/meta";

function fakeFetch(respostas: Record<string, { ok: boolean; status: number; body: unknown }>) {
  return vi.fn(async (url: string) => {
    const chave = Object.keys(respostas).find((k) => url.includes(k)) || "";
    const r = respostas[chave] || { body: {}, ok: false, status: 404 };
    return { json: async () => r.body, ok: r.ok, status: r.status };
  });
}

describe("Validação do token da Meta (Graph API)", () => {
  it("sem token, diz que falta configurar (não finge que está conectada)", async () => {
    const r = await validarMetaToken({});
    expect(r.status).toBe("sem_token");
    expect(r.mensagem).toContain("META_ADS_TOKEN");
  });

  it("token válido + conta ativa + ads_management = conectada", async () => {
    const fetchFn = fakeFetch({
      "/me?": { body: { id: "1", name: "Lucas" }, ok: true, status: 200 },
      "/me/permissions": { body: { data: [{ permission: "ads_read", status: "granted" }, { permission: "ads_management", status: "granted" }] }, ok: true, status: 200 },
      "/act_123": { body: { account_status: 1, id: "act_123", name: "Conta Lucas" }, ok: true, status: 200 },
    });
    const r = await validarMetaToken({ accountId: "123", fetchFn: fetchFn as never, token: "tok" });
    expect(r.status).toBe("conectada");
    expect(r.contaNome).toBe("Conta Lucas");
    expect(r.temAdsManagement).toBe(true);
  });

  it("token 401 = token inválido (não é erro genérico)", async () => {
    const fetchFn = fakeFetch({ "/me?": { body: { error: { code: 190, message: "token expirado" } }, ok: false, status: 401 } });
    const r = await validarMetaToken({ fetchFn: fetchFn as never, token: "velho" });
    expect(r.status).toBe("token_invalido");
    expect(r.mensagem).toContain("inválido ou vencido");
  });

  it("token válido sem conta de anúncios = sem_conta", async () => {
    const fetchFn = fakeFetch({
      "/me?": { body: { id: "1", name: "Lucas" }, ok: true, status: 200 },
      "/me/permissions": { body: { data: [] }, ok: true, status: 200 },
    });
    const r = await validarMetaToken({ fetchFn: fetchFn as never, token: "tok" });
    expect(r.status).toBe("sem_conta");
    expect(r.mensagem).toContain("META_ADS_ACCOUNT_ID");
  });

  it("conta ativa sem ads_management = sem_permissão (não diz que está conectada)", async () => {
    const fetchFn = fakeFetch({
      "/me?": { body: { id: "1", name: "Lucas" }, ok: true, status: 200 },
      "/me/permissions": { body: { data: [{ permission: "ads_read", status: "granted" }] }, ok: true, status: 200 },
      "/act_123": { body: { account_status: 1, id: "act_123", name: "Conta Lucas" }, ok: true, status: 200 },
    });
    const r = await validarMetaToken({ accountId: "act_123", fetchFn: fetchFn as never, token: "tok" });
    expect(r.status).toBe("sem_permissao");
    expect(r.temAdsManagement).toBe(false);
  });

  it("conta inexistente = sem_conta", async () => {
    const fetchFn = fakeFetch({
      "/me?": { body: { id: "1", name: "Lucas" }, ok: true, status: 200 },
      "/me/permissions": { body: { data: [] }, ok: true, status: 200 },
      "/act_999": { body: { error: { message: "conta não encontrada" } }, ok: false, status: 404 },
    });
    const r = await validarMetaToken({ accountId: "999", fetchFn: fetchFn as never, token: "tok" });
    expect(r.status).toBe("sem_conta");
  });

  it("falha de rede = erro, não conectada", async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error("rede");
    });
    const r = await validarMetaToken({ fetchFn: fetchFn as never, token: "tok" });
    expect(r.status).toBe("erro");
  });
});
