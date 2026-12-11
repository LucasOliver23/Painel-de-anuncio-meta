// Módulo 2 — Oferta & Página: gerador de página própria (presell).
import { gerarAnuncioGoogle } from "./anuncio-google";
// Funções puras: slug, URL, número, template honesto, validação do JSON
// da IA e remoção de promessas proibidas. Sem API e sem promessa de venda.

export interface BeneficioPresell { titulo: string; descricao: string }
export interface FaqPresell { pergunta: string; resposta: string }
export interface ConteudoPresell {
  titulo_pagina: string;
  headline: string;
  subheadline: string;
  badge_destaque: string;
  beneficios: BeneficioPresell[];
  o_que_voce_recebe: string[];
  preco_exibido: string;
  condicao_pagamento: string;
  texto_cta: string;
  garantia_dias: number;
  faq: FaqPresell[];
  aviso_legal_rodape: string;
}
export interface PaginaPresell {
  slug: string;
  produto: string;
  nicho: string;
  preco: number;
  urlOriginal: string;
  checkoutUrl: string;
  regrasProdutor: string;
  conteudo: ConteudoPresell;
  fonte: "gemini" | "groq" | "template" | "editado";
  persistencia: "supabase" | "memoria";
  /** Preenchido quando o Supabase recusou salvar: a UI precisa avisar alto. */
  avisoPersistencia?: string;
  criadoEm: string;
  atualizadoEm: string;
}

/** Aceita "0,55", "0.55", "1.234,56", "R$ 297,00". */
export function parseNumero(v: string | number | undefined | null): number | undefined {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (!v) return undefined;
  let t = String(v).trim().replace(/R\$\s*/gi, "").replace(/\s+/g, "").replace(/%$/, "");
  if (!t) return undefined;
  if (t.includes(",") && t.includes(".")) t = t.replace(/\./g, "").replace(",", ".");
  else if (t.includes(",")) t = t.replace(",", ".");
  // só ponto: é decimal ("0.55" = 0,55; "297.00" = 297)
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** Remove markdown [url](url), <url>, aspas e espaços ao redor. */
export function sanitizarUrl(v: string | undefined | null): string {
  let t = String(v || "").trim();
  const md = t.match(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/i);
  if (md) t = md[2];
  t = t.replace(/^<|>$/g, "").replace(/^["']|["']$/g, "").trim();
  const solta = t.match(/https?:\/\/[^\s)\]]+/i);
  if (solta && solta[0] !== t) t = solta[0];
  return t;
}

export function slugify(nome: string): string {
  const s = String(nome || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 80).replace(/-+$/g, "");
  return s || "pagina";
}

export function formatarPreco(preco: number): string {
  return preco.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });
}

const AVISO_PADRAO =
  "Esta página é de divulgação de um Representante Comercial / Afiliado Autorizado. Não somos o produtor nem fazemos parte da equipe do produtor. A compra, o acesso e a garantia são processados pela plataforma de vendas indicada no botão de compra, pelo preço oficial tabelado. Resultados variam de pessoa para pessoa e dependem da sua dedicação.";

// Frases de promessa que Google/produtor bloqueiam: prazo, cura, desconto próprio, garantia de resultado.
const PROMESSAS: { re: RegExp; troca: string }[] = [
  { re: /\b(aprenda|domine|toque|emagreça|emagreca|perca|ganhe|fature|lucre)\b[^.!?]{0,40}\b(em|dentro de)\s+\d+\s*(dias?|semanas?|meses?|horas?)\b/gi, troca: "avance no seu ritmo, com material organizado" },
  { re: /\b(resultado|resultados|emagrecimento|aprendizado|sucesso|lucro|renda)\s+(garantido|garantida|garantidos|garantidas|certo|certa)\b/gi, troca: "material completo para você praticar" },
  { re: /\b(cura|cure|curar|elimina|elimine)\b[^.!?]{0,30}\b(doença|doenca|dor|diabetes|ansiedade)\b/gi, troca: "conteúdo educativo" },
  { re: /\b(desconto\s+(exclusivo|especial|só\s+hoje|so\s+hoje)|só\s+hoje|so\s+hoje|últimas\s+vagas|ultimas\s+vagas|promoção\s+relâmpago|promocao\s+relampago)\b/gi, troca: "preço oficial tabelado" },
  { re: /\b(funcionário|funcionario|equipe oficial|suporte oficial do produtor)\b/gi, troca: "Representante Comercial / Afiliado Autorizado" },
  // Garantia de X dias é reembolso após a compra, NUNCA teste gratuito.
  { re: /\b(teste|período de teste|periodo de teste)\s+(gratuito|grátis|gratis)(\s+de\s+\d+\s*dias?)?\b/gi, troca: "garantia com reembolso conforme as regras da plataforma" },
  { re: /\bfree\s+trial\b/gi, troca: "garantia com reembolso conforme as regras da plataforma" },
  { re: /\b(grátis|gratis|gratuito|gratuita)\s+(por|durante)\s+\d+\s*dias?\b/gi, troca: "com garantia de reembolso conforme as regras da plataforma" },
  { re: /\b\d+\s*dias?\s+(grátis|gratis|gratuitos|gratuitas)\b/gi, troca: "garantia de reembolso conforme as regras da plataforma" },
  { re: /\b(testar|experimentar|usar)\s+antes\s+de\s+(comprar|pagar|assinar)\b/gi, troca: "conhecer o material com garantia de reembolso" },
  { re: /\bexperimente\s+(grátis|gratis|gratuitamente)\b/gi, troca: "conheça com garantia de reembolso" },
];

export function limparPromessas(texto: string): string {
  let t = String(texto || "");
  for (const p of PROMESSAS) t = t.replace(p.re, p.troca);
  return t.replace(/\s+/g, " ").trim();
}

const txt = (v: unknown, max = 300): string =>
  limparPromessas(String(typeof v === "string" ? v : "")).slice(0, max).trim();

// --- Trava determinística: garantia NÃO é teste gratuito ---
// A IA já gerou FAQ "Posso testar antes de comprar? / Sim, oferecemos
// teste gratuito de 7 dias" — errado e perigoso (reclamação + Google).
// Instrução no prompt/regras não bastou, então o código reescreve.
const semAcento = (t: string): string =>
  String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TESTE_GRATUITO_RES: RegExp[] = [
  /\bteste\s+(gratuito|gratis|free)\b/,
  /\bfree\s+trial\b/,
  /\btrial\s+(gratuito|gratis)\b/,
  /\bperiodo\s+de\s+teste\b/,
  /\b(gratis|gratuito|gratuita)\s+(por|durante)\s+\d+\s*dias?\b/,
  /\b\d+\s*dias?\s+(gratis|gratuitos|gratuitas|de\s+teste)\b/,
  /\btestar\s+antes\s+de\s+(comprar|pagar|assinar)\b/,
  /\bexperimente\s+(gratis|gratuitamente)\b/,
  /\buse\s+(gratis|gratuitamente)\b/,
  /\bsem\s+pagar\s+(por|durante)\s+\d+\s*dias?\b/,
];

export function contemPromessaTesteGratuito(texto: string): boolean {
  const t = semAcento(texto);
  return TESTE_GRATUITO_RES.some((re) => re.test(t));
}

/** FAQ honesto que substitui qualquer promessa de teste gratuito. */
export function faqGarantiaHonesto(garantiaDias = 7): FaqPresell {
  const dias = garantiaDias > 0 ? Math.round(garantiaDias) : 7;
  return {
    pergunta: "E se eu não gostar?",
    resposta: `Você se inscreve e tem ${dias} dias de garantia. Se não for para você, pode pedir o reembolso dentro do prazo, conforme as regras da plataforma de vendas.`,
  };
}

/**
 * Reescreve qualquer item de FAQ que prometa teste gratuito pelo item
 * honesto de garantia/reembolso, sem duplicar se já houver um item de
 * garantia. Vale para IA, template e edição manual (Editor Rápido).
 */
export function sanitizarFaqPresell(faq: FaqPresell[], garantiaDias = 7): FaqPresell[] {
  const honesto = faqGarantiaHonesto(garantiaDias);
  const ehGarantia = (f: FaqPresell) =>
    /nao gostar|garantia|reembolso|devolu/.test(semAcento(f.pergunta));
  const out: FaqPresell[] = [];
  for (const item of faq || []) {
    if (contemPromessaTesteGratuito(`${item.pergunta} ${item.resposta}`)) {
      if (!out.some(ehGarantia)) out.push(honesto);
      continue;
    }
    if (ehGarantia(item) && out.some(ehGarantia)) continue; // sem duplicar garantia
    out.push(item);
  }
  return out;
}

/** Editor Rápido: FAQ como texto, um item por linha "Pergunta | Resposta". */
export function faqParaTexto(faq: FaqPresell[]): string {
  return (faq || []).map((f) => `${f.pergunta} | ${f.resposta}`).join("\n");
}

export function textoParaFaq(texto: string): FaqPresell[] {
  return String(texto || "")
    .split("\n")
    .map((l) => {
      const [pergunta, ...resto] = l.split("|");
      return { pergunta: (pergunta || "").trim(), resposta: resto.join("|").trim() };
    })
    .filter((f) => f.pergunta && f.resposta);
}

/**
 * Defesa em profundidade (correção 2026-12-11, 2ª rodada): sanitiza um
 * conteúdo JÁ EXISTENTE — página antiga salva no Supabase antes da trava,
 * edição manual, qualquer caminho. A página pública nunca exibe promessa
 * de teste gratuito, mesmo que o banco ainda tenha o texto velho e mesmo
 * que a regeneração falhe. Preserva o conteúdo legítimo (não troca por
 * template): só reescreve promessas proibidas e o FAQ de teste gratuito.
 */
export function sanitizarConteudoPresell(c: ConteudoPresell): ConteudoPresell {
  const base = (c || {}) as ConteudoPresell;
  const garantia = base.garantia_dias > 0 && base.garantia_dias <= 90 ? Math.round(base.garantia_dias) : 7;
  const faq = sanitizarFaqPresell(
    (Array.isArray(base.faq) ? base.faq : []).filter((f) => f && f.pergunta && f.resposta),
    garantia,
  ).map((f) => ({ pergunta: limparPromessas(f.pergunta), resposta: limparPromessas(f.resposta) }));
  const aviso = limparPromessas(base.aviso_legal_rodape || "");
  return {
    titulo_pagina: limparPromessas(base.titulo_pagina || ""),
    headline: limparPromessas(base.headline || ""),
    subheadline: limparPromessas(base.subheadline || ""),
    badge_destaque: limparPromessas(base.badge_destaque || ""),
    beneficios: (Array.isArray(base.beneficios) ? base.beneficios : []).map((b) => ({
      titulo: limparPromessas(b?.titulo || ""), descricao: limparPromessas(b?.descricao || ""),
    })).filter((b) => b.titulo && b.descricao),
    o_que_voce_recebe: (Array.isArray(base.o_que_voce_recebe) ? base.o_que_voce_recebe : [])
      .map((x) => limparPromessas(String(x || ""))).filter(Boolean),
    preco_exibido: limparPromessas(base.preco_exibido || ""),
    condicao_pagamento: limparPromessas(base.condicao_pagamento || ""),
    texto_cta: limparPromessas(base.texto_cta || "") || "Garantir Acesso Agora",
    garantia_dias: garantia,
    faq: faq.length ? faq : [faqGarantiaHonesto(garantia)],
    aviso_legal_rodape: /afiliado autorizado|representante comercial/i.test(aviso) ? aviso : AVISO_PADRAO,
  };
}

/** Sanitiza a página inteira (conteúdo) — usar ao salvar E ao ler/exibir. */
export function sanitizarPaginaPresell(p: PaginaPresell): PaginaPresell {
  return { ...p, conteudo: sanitizarConteudoPresell(p.conteudo) };
}

/**
 * Qual página salva abrir no Editor Rápido ao entrar na aba: a do slug do
 * formulário, senão a do produto selecionado, senão nenhuma (a UI decide
 * se abre a mais recente). Sem isso o editor sumia ao reabrir o painel,
 * porque ele dependia só do estado/localStorage da sessão que gerou.
 */
export function selecionarPaginaSalva(
  paginas: PaginaPresell[], slug?: string, produto?: string,
): PaginaPresell | null {
  const lista = paginas || [];
  const s = slugify(slug || "");
  if (slug && s) {
    const porSlug = lista.find((p) => p.slug === s);
    if (porSlug) return porSlug;
  }
  const nome = (produto || "").trim().toLowerCase();
  if (nome) {
    const porProduto = lista.find((p) => p.produto.trim().toLowerCase() === nome);
    if (porProduto) return porProduto;
  }
  return null;
}

export interface DadosProdutoPresell {
  produto: string;
  nicho?: string;
  preco: number;
  regrasProdutor?: string;
  garantiaDias?: number;
}

/** Template determinístico honesto, sem IA: usa só os dados cadastrados. */
export function templatePresell(d: DadosProdutoPresell): ConteudoPresell {
  const produto = txt(d.produto, 120) || "Produto digital";
  const nicho = txt(d.nicho || "", 80);
  const preco = formatarPreco(d.preco > 0 ? d.preco : 0);
  const garantia = d.garantiaDias && d.garantiaDias > 0 ? Math.round(d.garantiaDias) : 7;
  return {
    titulo_pagina: `${produto} — veja como funciona`,
    headline: produto,
    subheadline: nicho
      ? `Material digital de ${nicho}, organizado para você estudar e praticar no seu ritmo. Veja o que está incluído antes de comprar.`
      : "Material digital organizado para você estudar e praticar no seu ritmo. Veja o que está incluído antes de comprar.",
    badge_destaque: "Acesso Digital • Material Completo",
    beneficios: [
      { titulo: "Material organizado", descricao: "Conteúdo reunido em um só lugar, para você não perder tempo procurando." },
      { titulo: "Estude no seu ritmo", descricao: "Acesso digital para revisar quando quiser, sem promessa de prazo: o avanço depende da sua prática." },
      { titulo: "Preço oficial tabelado", descricao: `Preço oficial de ${preco}, sem desconto por conta do afiliado.` },
      { titulo: `Garantia de ${garantia} dias`, descricao: "Compra pela plataforma oficial, com o prazo de garantia informado nesta página." },
    ],
    o_que_voce_recebe: [
      `Acesso ao material digital: ${produto}`,
      "Instruções de acesso enviadas pela plataforma após a confirmação do pagamento",
      `Garantia incondicional de ${garantia} dias pela plataforma de vendas`,
    ],
    preco_exibido: preco,
    condicao_pagamento: `${preco} à vista ou parcelado no cartão, conforme as condições da plataforma no checkout.`,
    texto_cta: "Garantir Acesso Agora",
    garantia_dias: garantia,
    faq: sanitizarFaqPresell([
      { pergunta: "Como recebo o acesso?", resposta: "Depois da confirmação do pagamento, a plataforma de vendas envia as instruções de acesso para o seu e-mail." },
      { pergunta: "Qual é o formato do material?", resposta: "É um produto digital. Os detalhes de formato estão na página oficial e no checkout da plataforma." },
      { pergunta: "E se eu não gostar?", resposta: `Você tem ${garantia} dias de garantia incondicional pela plataforma para pedir reembolso, conforme as regras dela.` },
      { pergunta: "Quem vende este produto?", resposta: "Esta página é de um Representante Comercial / Afiliado Autorizado. A venda e a entrega são do produtor, processadas pela plataforma indicada no botão de compra." },
    ], garantia),
    aviso_legal_rodape: AVISO_PADRAO,
  };
}

/** Valida/sanitiza o JSON da IA; o que faltar vem do template. Preço sempre o cadastrado. */
export function validarConteudoPresell(bruto: unknown, d: DadosProdutoPresell): ConteudoPresell {
  const base = templatePresell(d);
  if (!bruto || typeof bruto !== "object") return base;
  const o = bruto as Record<string, unknown>;
  const beneficiosRaw = Array.isArray(o.beneficios) ? o.beneficios : [];
  const beneficios = beneficiosRaw
    .map((b) => {
      const x = (b || {}) as Record<string, unknown>;
      return { titulo: txt(x.titulo, 80), descricao: txt(x.descricao, 240) };
    })
    .filter((b) => b.titulo && b.descricao)
    .slice(0, 6);
  const recebeRaw = Array.isArray(o.o_que_voce_recebe) ? o.o_que_voce_recebe : [];
  const recebe = recebeRaw.map((x) => txt(x, 200)).filter(Boolean).slice(0, 10);
  const garantiaRaw = typeof o.garantia_dias === "number" ? o.garantia_dias : parseNumero(String(o.garantia_dias ?? ""));
  const garantiaDias = garantiaRaw && garantiaRaw > 0 && garantiaRaw <= 90 ? Math.round(garantiaRaw) : base.garantia_dias;
  const faqRaw = Array.isArray(o.faq) ? o.faq : [];
  // Sanitiza no texto BRUTO (antes do txt) para a trava enxergar o
  // "teste gratuito" como a IA escreveu e trocar o item inteiro.
  const faq = sanitizarFaqPresell(
    faqRaw
      .map((f) => {
        const x = (f || {}) as Record<string, unknown>;
        return {
          pergunta: String(typeof x.pergunta === "string" ? x.pergunta : ""),
          resposta: String(typeof x.resposta === "string" ? x.resposta : ""),
        };
      })
      .filter((f) => f.pergunta.trim() && f.resposta.trim()),
    garantiaDias,
  )
    .map((f) => ({ pergunta: txt(f.pergunta, 160), resposta: txt(f.resposta, 400) }))
    .filter((f) => f.pergunta && f.resposta)
    .slice(0, 6);
  return {
    titulo_pagina: txt(o.titulo_pagina, 120) || base.titulo_pagina,
    headline: txt(o.headline, 140) || base.headline,
    subheadline: txt(o.subheadline, 300) || base.subheadline,
    badge_destaque: txt(o.badge_destaque, 80) || base.badge_destaque,
    beneficios: beneficios.length >= 4 ? beneficios : base.beneficios,
    o_que_voce_recebe: recebe.length >= 2 ? recebe : base.o_que_voce_recebe,
    // Preço NUNCA vem da IA: é o oficial cadastrado (regra do produtor).
    preco_exibido: base.preco_exibido,
    condicao_pagamento: txt(o.condicao_pagamento, 200) || base.condicao_pagamento,
    texto_cta: txt(o.texto_cta, 40) || base.texto_cta,
    garantia_dias: garantiaDias,
    faq: faq.length >= 3 ? faq : base.faq,
    aviso_legal_rodape: (() => {
      const a = txt(o.aviso_legal_rodape, 600);
      return a && /afiliado autorizado|representante comercial/i.test(a) ? a : AVISO_PADRAO;
    })(),
  };
}

/** Extrai texto limpo de HTML (sem scripts/styles), limitado. */
export function extrairTextoHtml(html: string, limite = 8000): string {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|section|article|li|h1|h2|h3|h4|br)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l.length > 2)
    .join("\n")
    .slice(0, limite);
}

/** Títulos/descrições Google alinhados à headline (≤30 / ≤90, sem "…"). */
export function anunciosDaPagina(
  c: ConteudoPresell,
  produto: string,
  extras?: { nicho?: string; preco?: number },
): { titulos: string[]; descricoes: string[]; palavrasChave: string[]; palavrasNegativas: string[] } {
  const anuncio = gerarAnuncioGoogle({
    garantiaDias: c.garantia_dias,
    headline: limparPromessas(c.headline),
    nicho: extras?.nicho,
    nome: produto,
    preco: extras?.preco ?? parseNumero(c.preco_exibido),
    subheadline: limparPromessas(c.subheadline),
  });
  return {
    descricoes: anuncio.descricoes,
    palavrasChave: anuncio.palavrasChave,
    palavrasNegativas: anuncio.palavrasNegativas,
    titulos: anuncio.titulos,
  };
}
