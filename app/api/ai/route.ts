import { NextResponse } from "next/server";

// IA dentro do app: Groq (plano grátis primeiro), chave só no servidor (.env.local).
// Regras fixas, iguais às do Thor: nada sobe sem aprovação, teste pequeno primeiro,
// aprender com erros e acertos. Sem GROQ_API_KEY, devolve um modelo de exemplo
// e avisa — nunca inventa que a IA respondeu.
const SYSTEM = `Você é a IA do Painel de Anúncios Meta, ajudando um leigo em vendas.
Regras fixas, nunca quebre:
1. Nada sobe sem aprovação do usuário.
2. Teste pequeno primeiro: R$ 20/dia, até 3 dias, 3 criativos.
3. Corte quem gastar R$ 25 sem vender. Escale só quem vende com custo menor que a comissão.
4. Nunca prometa resultado rápido, cura ou ganho garantido. Nada de "antes e depois".
5. Escreva em português simples, frases curtas, sem jargão.
6. Ao adaptar um anúncio, crie uma versão com suas próprias palavras. Nunca copie o original.`;

export async function POST(req: Request) {
  const { prompt } = (await req.json()) as { prompt?: string };
  if (!prompt) {
    return NextResponse.json({ error: "Escreva o que você quer que a IA faça." }, { status: 400 });
  }
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      modelo: true,
      texto: `Modelo de exemplo (configure GROQ_API_KEY no .env.local para a IA de verdade):\n\nGancho: "Você não precisa passar fome para emagrecer."\nTexto: "Um passo a passo simples, com comida de verdade, para começar hoje."\nChamada: "Clique em Saiba mais e veja como funciona."\n\nAjuste o texto para o seu produto e aprove na tela Aprovar antes de subir.`,
    });
  }
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      body: JSON.stringify({
        messages: [
          { content: SYSTEM, role: "system" },
          { content: prompt, role: "user" },
        ],
        model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
        temperature: 0.7,
      }),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      method: "POST",
    });
    if (!res.ok) {
      return NextResponse.json({ error: "A IA não respondeu. Confira a chave GROQ_API_KEY." }, { status: 502 });
    }
    const data = await res.json();
    const texto = data.choices?.[0]?.message?.content || "A IA não devolveu texto.";
    return NextResponse.json({ modelo: false, texto });
  } catch {
    return NextResponse.json({ error: "Falha ao falar com a IA. Tente de novo." }, { status: 502 });
  }
}
