import { NextResponse } from "next/server";
import { validarGoogleAds } from "../../../../lib/google-ads";

// GET /api/google-ads/status — verifica DE VERDADE se o Google Ads está
// conectado. Lê GOOGLE_ADS_DEVELOPER_TOKEN, GOOGLE_ADS_CLIENT_CUSTOMER_ID
// e GOOGLE_ADS_ACCESS_TOKEN só do servidor (variáveis da Vercel /
// .env.local) e chama a API do Google Ads (GET /v18/customers/{id}).
// Nenhum token volta na resposta e nenhum vai para o navegador.
// Resposta: { status: "conectada" | "sem_token" | "sem_conta" |
// "sem_oauth" | "token_invalido" | "erro", customerId, customerNome,
// mensagem } — mensagem em português simples.
// Sem as variáveis, devolve "sem_token" / "sem_conta" / "sem_oauth"
// honestamente — nunca finge que está conectado.
export async function GET() {
  const resultado = await validarGoogleAds({
    accessToken: process.env.GOOGLE_ADS_ACCESS_TOKEN,
    customerId: process.env.GOOGLE_ADS_CLIENT_CUSTOMER_ID,
    developerToken: process.env.GOOGLE_ADS_DEVELOPER_TOKEN,
  });
  return NextResponse.json(resultado);
}
