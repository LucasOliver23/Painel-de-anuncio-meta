import { NextRequest, NextResponse } from "next/server";
import { mapearAnuncio, montarUrlBiblioteca, ordenarPorTempoNoAr } from "../../../lib/biblioteca";

// Busca automática na Biblioteca de Anúncios da Meta — API oficial (Graph API).
// GET /api/biblioteca?termo=emagrecimento
// O token META_ADS_TOKEN fica SÓ no servidor (.env.local / variáveis da Vercel).
// Nunca vai para o navegador, nunca vai para o código nem para o GitHub.
// Sem token, a rota responde com erro claro em português e o site mantém o fluxo
// manual (buscar no site da Biblioteca e colar o texto) como alternativa.
//
// Limite honesto: a API da Meta devolve anúncios entregues no Reino Unido / União
// Europeia no último ano, mais anúncios políticos e de causas sociais de qualquer
// lugar. Um anúncio comercial comum do Brasil pode não aparecer pela API, mesmo
// aparecendo no site da Biblioteca. Se vier vazio, não é erro do painel — é a
// cobertura da API. Nesse caso, use o fluxo manual abaixo da lista.
const AVISO_COBERTURA =
  "A API da Biblioteca só devolve certos anúncios (principalmente os entregues no Reino Unido / União Europeia e os de causas sociais). Um anúncio comercial do Brasil pode não aparecer aqui, mesmo estando no site da Biblioteca — nesse caso, use o fluxo manual abaixo.";

export async function GET(req: NextRequest) {
  const termo = (req.nextUrl.searchParams.get("termo") || "").trim();
  if (termo.length < 2) {
    return NextResponse.json({ error: "Escolha um produto no Radar ou digite o nicho para buscar." }, { status: 400 });
  }
  const token = process.env.META_ADS_TOKEN;
  if (!token) {
    return NextResponse.json(
      {
        avisoCobertura: AVISO_COBERTURA,
        error:
          "Busca automática não configurada: falta o token da Meta (META_ADS_TOKEN). Veja o README: crie um app no Meta for Developers, confirme sua identidade, gere o token e cole só nas variáveis da Vercel — nunca no código. Enquanto isso, use o fluxo manual: busque no site da Biblioteca e cole o texto aqui.",
        precisaConfigurar: true,
      },
      { status: 400 }
    );
  }

  let res: Response;
  try {
    res = await fetch(montarUrlBiblioteca(termo), {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return NextResponse.json({ error: "Falha ao falar com a Meta. Confira a internet e tente de novo." }, { status: 502 });
  }

  const data = (await res.json().catch(() => ({}))) as {
    data?: Record<string, unknown>[];
    error?: { code?: number; message?: string };
  };

  if (!res.ok) {
    const codigo = data.error?.code;
    const msg = data.error?.message || "A Meta não respondeu.";
    if (res.status === 429 || codigo === 80004) {
      return NextResponse.json(
        { error: "A Meta pediu para esperar: limite de buscas atingido. Espere alguns minutos e tente de novo — não fique clicando sem parar." },
        { status: 429 }
      );
    }
    if (res.status === 401 || res.status === 403 || codigo === 190) {
      return NextResponse.json(
        { error: `Token da Meta inválido ou vencido (${msg}). Gere um token novo no Meta for Developers, troque o META_ADS_TOKEN na Vercel e faça Redeploy. Tokens curtos duram horas; o de longa duração dura cerca de 60 dias.` },
        { status: 401 }
      );
    }
    return NextResponse.json({ error: `A Meta devolveu um erro: ${msg}` }, { status: 502 });
  }

  const anuncios = ordenarPorTempoNoAr((data.data || []).map((a) => mapearAnuncio(a)));
  return NextResponse.json({
    anuncios,
    avisoCobertura: AVISO_COBERTURA,
    termo,
    total: anuncios.length,
  });
}
