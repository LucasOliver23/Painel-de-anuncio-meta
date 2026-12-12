// Módulo 2 — Gerar Página Própria (presell) para Google Ads.
// POST: scraping leve (com fallback) + IA estruturada (Gemini se houver
// GEMINI_API_KEY, senão Groq existente, senão template honesto) +
// persistência Supabase/memória. A resposta sempre diz a fonte usada.
// GET ?slug=... obtém uma página; GET sem slug lista. PUT/PATCH edita.
// Nada aqui publica campanha nem gasta dinheiro.
import { NextRequest, NextResponse } from "next/server";
import {
  anunciosDaPagina, aplicarFatosPresell, extrairFatosPagina, extrairTextoHtml,
  parseNumero, sanitizarUrl, slugify, templatePresell, validarConteudoPresell,
  type ConteudoPresell, type DadosProdutoPresell, type PaginaPresell,
} from "../../../lib/presell";
import { excluirPagina, listarPaginas, obterPagina, persistenciaPaginas, salvarPagina } from "../../../lib/paginas";

export const dynamic = "force-dynamic";

async function textoPaginaOriginal(url: string): Promise<{ texto: string; aviso?: string }> {
  if (!url) return { texto: "", aviso: "Sem URL original: página gerada só com os dados cadastrados." };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; PainelAnuncios/1.0; leitura da pagina do produto cadastrada pelo afiliado)" },
      redirect: "follow",
      signal: ctrl.signal,
    }).finally(() => clearTimeout(timer));
    if (!r.ok) return { texto: "", aviso: `A página original respondeu ${r.status}. Gerando a partir do nome, nicho e regras cadastradas.` };
    const html = (await r.text()).slice(0, 600_000);
    const texto = extrairTextoHtml(html, 24000);
    if (texto.length < 120) return { texto: "", aviso: "A página original quase não devolveu texto (pode bloquear leitura). Gerando a partir dos dados cadastrados." };
    return { texto };
  } catch {
    return { texto: "", aviso: "Não consegui ler a página original (timeout ou bloqueio). Gerando a partir do nome, nicho e regras cadastradas — confira a página antes de anunciar." };
  }
}

function promptIA(d: DadosProdutoPresell & { checkoutUrl: string }, textoBase: string): string {
  return [
    "Você cria o conteúdo de uma página de pré-venda (presell) de afiliado, em português do Brasil, honesta e conforme o Google Ads.",
    "Responda SOMENTE com JSON válido, sem markdown, com as chaves: titulo_pagina, headline, subheadline, badge_destaque, beneficios (array de 4 a 6 objetos {titulo, descricao}), destaques (array de até 5 strings curtas com fatos, ex.: '+255 aulas'), para_quem (array de 3 a 4 strings), modulos (array de objetos {titulo, descricao} SOMENTE com módulos que aparecem no texto extraído, reescritos com palavras próprias; vazio se não houver), planos (array de objetos {nome, preco número, parcelamento, descricao} SOMENTE com planos/preços que aparecem no texto extraído; vazio se não houver; nunca inclua link de checkout), o_que_voce_recebe (array de strings), preco_exibido, condicao_pagamento, texto_cta, garantia_dias (número), faq (array de 4 objetos {pergunta, resposta}), aviso_legal_rodape.",
    `Produto: ${d.produto}`,
    `Nicho: ${d.nicho || "não informado"}`,
    `Preço oficial tabelado: R$ ${d.preco} — não invente desconto, não mude o preço.`,
    `Regras do produtor (obrigatórias): ${d.regrasProdutor || "sem promessas exageradas ou de prazo; identificar-se como Representante Comercial / Afiliado Autorizado; preço tabelado oficial."}`,
    "Proibido: promessa de resultado ou prazo (ex.: aprenda em X dias), cura, desconto por conta própria, se passar por funcionário/equipe do produtor, antes/depois, urgência falsa.",
    "Garantia de 7 dias (ou outro prazo) é REEMBOLSO após a compra, nunca teste gratuito: proibido escrever 'teste gratuito', 'grátis por X dias', 'free trial', 'testar antes de comprar' ou equivalente em qualquer parte da página, inclusive no FAQ. No FAQ, trate a garantia como reembolso dentro do prazo, conforme as regras da plataforma.",
    "O aviso_legal_rodape deve identificar claramente: Representante Comercial / Afiliado Autorizado, não é o produtor.",
    textoBase
      ? `Texto extraído da página original (use só fatos de entregáveis/bônus/garantia/público; reescreva com palavras próprias, não copie):\n${textoBase.slice(0, 6000)}`
      : "Sem texto da página original: use apenas produto, nicho, preço e regras acima. Não invente entregáveis específicos que não foram informados.",
  ].join("\n");
}

async function viaGemini(prompt: string): Promise<unknown | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const modelo = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, {
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
    }),
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    method: "POST",
  });
  if (!r.ok) throw new Error(`Gemini ${r.status}`);
  const data = await r.json();
  const texto = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
  return JSON.parse(texto);
}

async function viaGroq(prompt: string): Promise<unknown | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  const modelo = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    body: JSON.stringify({
      messages: [{ content: prompt, role: "user" }],
      model: modelo,
      response_format: { type: "json_object" },
      temperature: 0.4,
    }),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    method: "POST",
  });
  if (!r.ok) throw new Error(`Groq ${r.status}`);
  const data = await r.json();
  return JSON.parse(data?.choices?.[0]?.message?.content || "{}");
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const produto = String(body.produto || "").trim();
  const preco = parseNumero(body.preco);
  const checkoutUrl = sanitizarUrl(body.checkoutUrl || body.checkout_url || "");
  const urlOriginal = sanitizarUrl(body.urlOriginal || body.url_original || "");
  if (!produto) return NextResponse.json({ error: "Informe o nome do produto." }, { status: 400 });
  if (!preco || preco <= 0) return NextResponse.json({ error: "Informe o preço oficial do produto (maior que zero)." }, { status: 400 });
  if (!/^https?:\/\//i.test(checkoutUrl)) return NextResponse.json({ error: "Cole o link de checkout de afiliado (destino dos botões), começando com https://." }, { status: 400 });
  if (urlOriginal && !/^https?:\/\//i.test(urlOriginal)) return NextResponse.json({ error: "A URL da página original precisa começar com https://." }, { status: 400 });

  const slug = slugify(String(body.slug || produto));
  const checkoutUrl2 = sanitizarUrl(body.checkoutUrl2 || body.checkout_url_2 || "");
  if (checkoutUrl2 && !/^https?:\/\//i.test(checkoutUrl2)) return NextResponse.json({ error: "O checkout do 2º plano precisa começar com https:// (ou deixe vazio)." }, { status: 400 });
  const dados: DadosProdutoPresell = {
    checkoutUrl,
    checkoutUrl2: checkoutUrl2 || undefined,
    garantiaDias: parseNumero(body.garantiaDias) || 7,
    nicho: String(body.nicho || "").trim(),
    plano2: {
      nome: String(body.plano2Nome || "").trim() || undefined,
      parcelamento: String(body.plano2Parcelamento || "").trim() || undefined,
      preco: parseNumero(body.plano2Preco),
    },
    preco,
    produto,
    regrasProdutor: String(body.regrasProdutor || "").trim(),
  };

  const { aviso: avisoScraping, texto: textoBase } = await textoPaginaOriginal(urlOriginal);
  const prompt = promptIA({ ...dados, checkoutUrl }, textoBase);

  let conteudo: ConteudoPresell;
  let fonte: PaginaPresell["fonte"] = "template";
  let avisoIa: string | undefined;
  try {
    const gemini = await viaGemini(prompt);
    if (gemini) { conteudo = validarConteudoPresell(gemini, dados); fonte = "gemini"; }
    else {
      const groq = await viaGroq(prompt);
      if (groq) { conteudo = validarConteudoPresell(groq, dados); fonte = "groq"; }
      else conteudo = templatePresell(dados);
    }
  } catch (e) {
    conteudo = templatePresell(dados);
    fonte = "template";
    avisoIa = `A IA não respondeu (${e instanceof Error ? e.message : "erro"}). Página gerada com o modelo honesto a partir dos dados cadastrados — revise antes de anunciar.`;
  }
  if (fonte === "template" && !avisoIa) {
    avisoIa = "Sem GEMINI_API_KEY nem GROQ_API_KEY configuradas: página gerada com o modelo honesto a partir dos dados cadastrados (não é IA). Revise e edite no painel.";
  }

  // Fatos determinísticos da página original (módulos/planos/para quem)
  // entram por cima da IA/template: página nasce completa sem inventar.
  const fatos = extrairFatosPagina(textoBase);
  conteudo = aplicarFatosPresell(conteudo, fatos, dados);
  const planoSemCheckout = conteudo.planos.find((pl) => !pl.destaque && !pl.checkout_url);
  if (planoSemCheckout) {
    avisoIa = [avisoIa, `A página mostra o ${planoSemCheckout.nome} (${planoSemCheckout.preco_exibido}), mas sem botão direto: cole o checkout de afiliado desse plano no campo "Checkout do 2º plano" do gerador e gere de novo para o botão ir direto ao pagamento.`].filter(Boolean).join(" ");
  }

  const existente = await obterPagina(slug);
  const agora = new Date().toISOString();
  const pagina = await salvarPagina({
    checkoutUrl, conteudo, criadoEm: existente?.criadoEm || agora, fonte,
    nicho: dados.nicho || "", persistencia: persistenciaPaginas(), preco, produto,
    regrasProdutor: dados.regrasProdutor || "", slug, atualizadoEm: agora, urlOriginal,
  });

  return NextResponse.json({
    anuncios: anunciosDaPagina(pagina.conteudo, produto, { nicho: pagina.nicho, preco: pagina.preco }),
    aviso: [pagina.avisoPersistencia, avisoScraping, avisoIa].filter(Boolean).join(" ") || undefined,
    fonte: pagina.fonte,
    pagina,
    persistencia: pagina.persistencia,
    url: `/p/${pagina.slug}`,
  });
}

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  if (slug) {
    const pagina = await obterPagina(slugify(slug));
    if (!pagina) return NextResponse.json({ error: "Página não encontrada." }, { status: 404 });
    return NextResponse.json({ anuncios: anunciosDaPagina(pagina.conteudo, pagina.produto, { nicho: pagina.nicho, preco: pagina.preco }), pagina, persistencia: pagina.persistencia, url: `/p/${pagina.slug}` });
  }
  const paginas = await listarPaginas();
  return NextResponse.json({ paginas, persistencia: persistenciaPaginas() });
}

async function editar(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const slug = slugify(String(body.slug || ""));
  const atual = await obterPagina(slug);
  if (!atual) return NextResponse.json({ error: "Página não encontrada para editar." }, { status: 404 });
  const preco = parseNumero(body.preco) || atual.preco;
  const checkoutEditado = sanitizarUrl(body.checkoutUrl || atual.checkoutUrl);
  const dados: DadosProdutoPresell = {
    checkoutUrl: checkoutEditado,
    checkoutUrl2: sanitizarUrl(body.checkoutUrl2 || "") || undefined,
    garantiaDias: atual.conteudo.garantia_dias, nicho: atual.nicho, preco,
    produto: atual.produto, regrasProdutor: atual.regrasProdutor,
  };
  const conteudoBruto = { ...atual.conteudo, ...(body.conteudo || {}) };
  const pagina = await salvarPagina({
    ...atual,
    checkoutUrl: checkoutEditado,
    conteudo: aplicarFatosPresell(
      validarConteudoPresell(conteudoBruto, dados),
      { destaques: [], modulos: [], para_quem: [], planos: [] },
      dados,
    ),
    fonte: "editado",
    preco,
    atualizadoEm: new Date().toISOString(),
  });
  return NextResponse.json({ anuncios: anunciosDaPagina(pagina.conteudo, pagina.produto, { nicho: pagina.nicho, preco: pagina.preco }), aviso: pagina.avisoPersistencia, fonte: pagina.fonte, pagina, persistencia: pagina.persistencia, url: `/p/${pagina.slug}` });
}

export const PUT = editar;
export const PATCH = editar;

// DELETE ?slug=... — tira a página do ar (Supabase/memória).
// Depois disso /p/<slug> devolve 404: anúncio apontando para ela quebra.
export async function DELETE(req: NextRequest) {
  const slugBruto = req.nextUrl.searchParams.get("slug") || "";
  const slug = slugify(slugBruto);
  if (!slugBruto || !slug) return NextResponse.json({ error: "Informe o slug da página para excluir: DELETE /api/gerar-pagina?slug=..." }, { status: 400 });
  const resultado = await excluirPagina(slug);
  if (!resultado.excluida) return NextResponse.json({ error: "Página não encontrada (ou o banco recusou a exclusão). Nada foi excluído.", persistencia: resultado.persistencia, slug }, { status: 404 });
  return NextResponse.json({ excluida: true, persistencia: resultado.persistencia, slug, aviso: `Página /p/${slug} excluída e fora do ar. Se algum anúncio apontava para ela, pause ou troque a URL final.` });
}
