import { NextRequest, NextResponse } from "next/server";
import { listarVendas, registrarVenda } from "../../../../lib/vendas";
import { PLATAFORMAS_WEBHOOK, conferirSegredo, parseVenda, type PlataformaWebhook } from "../../../../lib/webhooks";

// Webhooks das plataformas de venda — um endereço por plataforma:
//   POST /api/webhooks/kiwify
//   POST /api/webhooks/eduzz
//   POST /api/webhooks/monetizze
//   POST /api/webhooks/kirvano
// É esse endereço que o Lucas cola no painel da plataforma (veja o README).
// A plataforma avisa aqui a cada venda aprovada; o painel registra a venda
// (produto, valor, comissão, data) e a tela Resultados calcula o lucro real.
//
// Segurança: cada plataforma tem um segredo opcional em variável de ambiente
// (KIWIFY_WEBHOOK_SECRET, EDUZZ_WEBHOOK_SECRET, MONETIZZE_WEBHOOK_SECRET,
// KIRVANO_WEBHOOK_SECRET). Quando configurado, o painel confere o campo de
// autenticação da plataforma (Kirvano: cabeçalho Security-Token; Eduzz:
// campo origin; Monetizze: chave_unica; Kiwify: token do webhook quando
// enviado). Segredo errado → 401. Sem segredo configurado, aceita e avisa.
// O segredo NUNCA vai para o navegador nem para o código.
//
// Respostas: 200 = venda registrada (ou evento ignorado, ex.: Pix gerado);
// 400 = payload sem dados de venda; 401 = segredo errado; 404 = plataforma
// desconhecida. A Eduzz só salva o webhook se a URL responder 200 — por
// isso o ping de teste dela também responde 200.
//
// GET /api/webhooks/<plataforma> — status real da conexão: "aguardando"
// (nenhuma venda chegou ainda), "recebendo" (já chegou venda) ou "erro".
// É o que a tela Conexões mostra — nada de botão "Conectar (exemplo)".

const SEGREDO_ENV: Record<PlataformaWebhook, string> = {
  eduzz: "EDUZZ_WEBHOOK_SECRET",
  kirvano: "KIRVANO_WEBHOOK_SECRET",
  kiwify: "KIWIFY_WEBHOOK_SECRET",
  monetizze: "MONETIZZE_WEBHOOK_SECRET",
};

const PASSOS: Record<PlataformaWebhook, string> = {
  eduzz:
    "Na Eduzz (Órbita): Configurações → Webhooks → Nova configuração. Tipo: Fatura. Evento: invoice_paid (fatura paga). Formato: JSON. Cole a URL acima. A chave de origem (origin) está no Órbita — cole o mesmo valor em EDUZZ_WEBHOOK_SECRET na Vercel. A Eduzz testa a URL na hora: ela só salva se responder 200.",
  kirvano:
    "Na Kirvano: Integrações → Webhooks → Criar Webhook. Cole a URL acima, escolha os produtos e marque Compra aprovada (e Reembolso/Chargeback para acompanhar). Crie um Token no campo Token e cole o MESMO valor em KIRVANO_WEBHOOK_SECRET na Vercel. A Kirvano confere o token no cabeçalho Security-Token.",
  kiwify:
    "Na Kiwify: Apps → Webhooks → Criar webhook. Cole a URL acima, escolha os produtos e marque Compra aprovada. O token é gerado pela Kiwify na criação do webhook — cole o mesmo valor em KIWIFY_WEBHOOK_SECRET na Vercel. Use o botão Testar Webhook da Kiwify para mandar um teste.",
  monetizze:
    "Na Monetizze: Ferramentas → Postback. Produto: Todos os produtos. Tipo: Webhook (server to server). Formato: JSON. Cole a URL acima e marque só Finalizada / Aprovada. Copie a chave única e cole o mesmo valor em MONETIZZE_WEBHOOK_SECRET na Vercel.",
};

function plataformaDaUrl(req: NextRequest): PlataformaWebhook | null {
  const partes = req.nextUrl.pathname.split("/").filter(Boolean);
  const nome = partes[partes.length - 1] as PlataformaWebhook;
  return (PLATAFORMAS_WEBHOOK as string[]).includes(nome) ? nome : null;
}

function webhookUrl(req: NextRequest, plataforma: PlataformaWebhook): string {
  return `${req.nextUrl.origin}/api/webhooks/${plataforma}`;
}

async function lerCorpo(req: NextRequest): Promise<Record<string, unknown>> {
  const tipo = req.headers.get("content-type") || "";
  if (tipo.includes("application/x-www-form-urlencoded")) {
    const form = await req.formData();
    const obj: Record<string, unknown> = {};
    form.forEach((v, k) => {
      obj[k] = v;
    });
    // A Monetizze pode mandar o objeto "venda" como JSON dentro do form.
    if (typeof obj.venda === "string") {
      try {
        obj.venda = JSON.parse(obj.venda) as Record<string, unknown>;
      } catch {
        // fica como texto mesmo; o parser ignora
      }
    }
    return obj;
  }
  try {
    return (await req.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function GET(req: NextRequest) {
  const plataforma = plataformaDaUrl(req);
  if (!plataforma) return NextResponse.json({ error: "Plataforma desconhecida. Use kiwify, eduzz, monetizze ou kirvano." }, { status: 404 });
  const vendas = (await listarVendas()).filter((v) => v.plataforma === plataforma);
  const ultima = vendas[0];
  return NextResponse.json({
    configurado: Boolean(process.env[SEGREDO_ENV[plataforma]]),
    passoAPasso: PASSOS[plataforma],
    plataforma,
    status: vendas.length > 0 ? "recebendo" : "aguardando",
    totalVendas: vendas.length,
    ultimaVenda: ultima ? { comissao: ultima.comissao, data: ultima.data, produto: ultima.produto, valor: ultima.valor } : null,
    webhookUrl: webhookUrl(req, plataforma),
  });
}

export async function POST(req: NextRequest) {
  const plataforma = plataformaDaUrl(req);
  if (!plataforma) return NextResponse.json({ error: "Plataforma desconhecida. Use kiwify, eduzz, monetizze ou kirvano." }, { status: 404 });

  const corpo = await lerCorpo(req);
  const segredo = process.env[SEGREDO_ENV[plataforma]];
  const headers: Record<string, string | null> = { "security-token": req.headers.get("security-token") };
  const conferido = conferirSegredo(plataforma, corpo, headers, req.nextUrl.searchParams.get("token"), segredo);
  if (conferido === "invalido") {
    return NextResponse.json(
      { error: "Segredo do webhook errado. Confira o valor em " + SEGREDO_ENV[plataforma] + " na Vercel — ele tem que ser igual ao que está no painel da plataforma." },
      { status: 401 }
    );
  }

  const resultado = parseVenda(plataforma, corpo);
  if (resultado.tipo === "erro") return NextResponse.json({ error: resultado.motivo }, { status: 400 });
  if (resultado.tipo === "ignorado") {
    // 200 de propósito: a plataforma precisa saber que a URL está viva
    // (a Eduzz, por exemplo, só salva o webhook se responder 200).
    return NextResponse.json({ ok: true, registrado: false, motivo: resultado.motivo });
  }
  const { duplicada, venda } = await registrarVenda(resultado.venda);
  return NextResponse.json({
    ok: true,
    registrado: !duplicada,
    venda: { comissao: venda.comissao, data: venda.data, plataforma: venda.plataforma, produto: venda.produto, valor: venda.valor },
    ...(conferido === "ausente"
      ? { aviso: "Venda registrada, mas a plataforma não enviou o campo de autenticação e o segredo não pôde ser conferido. Se a sua plataforma mostra um token/chave, confira se ele está igual em " + SEGREDO_ENV[plataforma] + "." }
      : {}),
    ...(duplicada ? { motivo: "Essa venda já tinha sido registrada — não contou duas vezes." } : {}),
  });
}
