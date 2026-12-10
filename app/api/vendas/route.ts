import { NextResponse } from "next/server";
import { listarVendas, resumoLucroReal, supabasePersistindo } from "../../../lib/vendas";

// GET /api/vendas — lista as vendas recebidas de verdade pelos webhooks.
// ?gasto=50 (opcional): gasto em anúncios para calcular o lucro real.
// Resposta: { vendas, totais: { totalVendas, valorTotal, comissoes, gasto,
// lucroReal, roasReal }, persistindo: true quando o Supabase guarda as
// vendas; false quando estão só na memória do servidor (somem no redeploy) }.
export async function GET(req: Request) {
  const gasto = Number(new URL(req.url).searchParams.get("gasto") || "0") || 0;
  const vendas = await listarVendas();
  return NextResponse.json({
    persistindo: supabasePersistindo(),
    totais: resumoLucroReal(vendas, gasto),
    vendas,
  });
}
