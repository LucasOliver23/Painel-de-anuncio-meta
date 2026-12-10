import { NextResponse } from "next/server";
import { validarMetaToken } from "../../../../lib/meta";

// GET /api/meta/status — verifica DE VERDADE se a Meta está conectada.
// Lê META_ADS_TOKEN e META_ADS_ACCOUNT_ID só do servidor (variáveis da
// Vercel / .env.local) e chama a Graph API (/me e /act_<id>). O token nunca
// volta na resposta e nunca vai para o navegador.
// Resposta: { status: "conectada" | "token_invalido" | "sem_token" |
// "sem_conta" | "sem_permissao" | "erro", contaNome, contaId, permissoes,
// temAdsManagement, mensagem } — mensagem em português simples.
export async function GET() {
  const resultado = await validarMetaToken({
    accountId: process.env.META_ADS_ACCOUNT_ID,
    token: process.env.META_ADS_TOKEN,
  });
  return NextResponse.json(resultado);
}
