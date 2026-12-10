import { NextRequest, NextResponse } from "next/server";

// "Achar anúncio que vende": o texto pode chegar de dois jeitos —
// 1. Automático: a rota /api/biblioteca busca na API oficial da Biblioteca de
//    Anúncios da Meta usando o produto escolhido no Radar (precisa do token
//    META_ADS_TOKEN no servidor). 2. Manual (alternativa): o usuário busca no
//    site da Biblioteca e cola aqui o texto de um anúncio que está no ar há
//    muitos dias (anúncio antigo = provavelmente vende).
// Depois, a IA analisa o que funciona e cria uma versão melhorada, com palavras
// próprias. Nunca copiar o original: pode dar bloqueio e problema de direito autoral.
export async function POST(req: NextRequest) {
  const { diasNoAr, pagina, textoOriginal } = (await req.json()) as {
    diasNoAr?: number;
    pagina?: string;
    textoOriginal?: string;
  };
  if (!textoOriginal || textoOriginal.trim().length < 10) {
    return NextResponse.json({ error: "Cole o texto do anúncio que você encontrou." }, { status: 400 });
  }
  const prompt = `Analise este anúncio da Biblioteca de Anúncios da Meta e crie uma versão melhorada, com suas próprias palavras, sem copiar frases do original.\n\nPágina: ${pagina || "não informada"}\nDias no ar: ${diasNoAr ?? "não informado"} (quanto mais dias no ar, maior a chance de estar vendendo)\nTexto original:\n${textoOriginal}\n\nResponda em português simples com: 1) O que funciona neste anúncio (gancho, promessa, prova). 2) O que pode melhorar. 3) Versão melhorada pronta para aprovar, sem promessa de resultado rápido.`;
  const base = req.nextUrl.origin;
  const res = await fetch(`${base}/api/ai`, {
    body: JSON.stringify({ prompt }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  const data = await res.json();
  if (!res.ok) return NextResponse.json(data, { status: res.status });
  return NextResponse.json(data);
}
