// Módulo 2 — Oferta & Página: gerador de página própria (presell).
import { gerarAnuncioGoogle } from "./anuncio-google";
// Funções puras: slug, URL, número, template honesto, validação do JSON
// da IA e remoção de promessas proibidas. Sem API e sem promessa de venda.

export interface BeneficioPresell { titulo: string; descricao: string }
export interface FaqPresell { pergunta: string; resposta: string }
export interface ModuloPresell { titulo: string; descricao: string }
export interface PlanoPresell {
  nome: string;
  preco: number;
  preco_exibido: string;
  parcelamento: string;
  descricao: string;
  /** Checkout de afiliado DESTE plano; vazio = sem botão direto (nunca chutar link). */
  checkout_url: string;
  destaque: boolean;
}
export interface ConteudoPresell {
  titulo_pagina: string;
  headline: string;
  subheadline: string;
  badge_destaque: string;
  beneficios: BeneficioPresell[];
  /** Chips do hero com fatos curtos (ex.: "+255 aulas"). Vazio em página antiga. */
  destaques: string[];
  para_quem: string[];
  modulos: ModuloPresell[];
  planos: PlanoPresell[];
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
  return preco.toLocaleString("pt-BR", { currency: "BRL", style: "currency" }).replace(/\u00a0/g, " ");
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
function sanitizarPlanos(bruto: unknown): PlanoPresell[] {
  if (!Array.isArray(bruto)) return [];
  const out: PlanoPresell[] = [];
  for (const item of bruto) {
    const x = (item || {}) as Record<string, unknown>;
    const preco = parseNumero(typeof x.preco === "number" || typeof x.preco === "string" ? x.preco : String(x.preco_exibido ?? ""));
    const nome = limparPromessas(String(x.nome || "")).slice(0, 60).trim();
    if (!nome || !preco || preco <= 0) continue;
    if (out.some((pl) => pl.nome.toLowerCase() === nome.toLowerCase() && Math.abs(pl.preco - preco) < 0.01)) continue;
    const checkout = sanitizarUrl(String(x.checkout_url || ""));
    out.push({
      nome,
      preco,
      preco_exibido: formatarPreco(preco),
      parcelamento: limparPromessas(String(x.parcelamento || "")).slice(0, 80).trim(),
      descricao: limparPromessas(String(x.descricao || "")).slice(0, 240).trim(),
      checkout_url: /^https?:\/\//i.test(checkout) ? checkout : "",
      destaque: Boolean(x.destaque),
    });
    if (out.length >= 4) break;
  }
  return out;
}

function sanitizarModulos(bruto: unknown): ModuloPresell[] {
  if (!Array.isArray(bruto)) return [];
  return bruto
    .map((item) => {
      const x = (item || {}) as Record<string, unknown>;
      return {
        titulo: limparPromessas(String(x.titulo || "")).slice(0, 90).trim(),
        descricao: limparPromessas(String(x.descricao || "")).slice(0, 300).trim(),
      };
    })
    .filter((m) => m.titulo)
    .slice(0, 16);
}

function sanitizarLista(bruto: unknown, maxItens: number, maxChars: number): string[] {
  if (!Array.isArray(bruto)) return [];
  const out: string[] = [];
  for (const item of bruto) {
    const t = limparPromessas(String(item || "")).slice(0, maxChars).trim();
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= maxItens) break;
  }
  return out;
}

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
    // Campos novos (2026-12-12): página antiga salva sem eles abre igual,
    // só sem as seções extras — o visual novo vale para todas.
    destaques: sanitizarLista(base.destaques, 5, 60),
    para_quem: sanitizarLista(base.para_quem, 6, 220),
    modulos: sanitizarModulos(base.modulos),
    planos: sanitizarPlanos(base.planos),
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
  /** Checkout de afiliado do plano principal (preço cadastrado). */
  checkoutUrl?: string;
  /** Checkout de afiliado do 2º plano, quando o produto tem dois planos. */
  checkoutUrl2?: string;
  plano2?: { nome?: string; preco?: number; parcelamento?: string; descricao?: string };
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
    destaques: ["Acesso 100% digital", `Garantia de ${garantia} dias`, "Preço oficial tabelado"],
    para_quem: [
      nicho ? `Quem quer aprender ${nicho} com material organizado, sem depender de conteúdo solto.` : "Quem quer aprender com material organizado, sem depender de conteúdo solto.",
      "Quem prefere estudar no próprio ritmo, revisando quando quiser.",
      "Quem quer ver preço, garantia e conteúdo incluído antes de decidir.",
    ],
    // Módulos e planos NUNCA são inventados pelo template: só entram
    // quando extraídos da página original ou informados no gerador.
    modulos: [],
    planos: [],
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
  const destaques = sanitizarLista(o.destaques, 5, 60);
  const paraQuem = sanitizarLista(o.para_quem, 6, 220);
  const modulos = sanitizarModulos(o.modulos);
  // Plano da IA só vale se um deles bate com o preço oficial cadastrado:
  // senão é preço inventado e a página fica sem planos (oferta única).
  const planosIa = sanitizarPlanos(o.planos);
  const planos = planosIa.some((pl) => Math.abs(pl.preco - d.preco) < 0.01) ? planosIa : [];
  return {
    titulo_pagina: txt(o.titulo_pagina, 120) || base.titulo_pagina,
    headline: txt(o.headline, 140) || base.headline,
    subheadline: txt(o.subheadline, 300) || base.subheadline,
    badge_destaque: txt(o.badge_destaque, 80) || base.badge_destaque,
    beneficios: beneficios.length >= 4 ? beneficios : base.beneficios,
    destaques: destaques.length ? destaques : base.destaques,
    para_quem: paraQuem.length >= 2 ? paraQuem : base.para_quem,
    modulos,
    planos,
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


// --- Extração determinística de fatos da página original (2026-12-12) ---
// A página própria precisa nascer completa (módulos, para quem, planos
// com parcelamento) sem copiar o produtor e sem inventar: fatos vêm do
// texto extraído da URL original ou dos campos do gerador. Sem fato,
// a seção simplesmente não aparece (fallback honesto).
export interface FatosPaginaOriginal {
  destaques: string[];
  para_quem: string[];
  modulos: ModuloPresell[];
  planos: PlanoPresell[];
}

function secaoTexto(linhas: string[], inicio: RegExp, fim: RegExp): string[] {
  const i = linhas.findIndex((l) => inicio.test(semAcento(l)));
  if (i < 0) return [];
  const resto = linhas.slice(i + 1);
  const j = resto.findIndex((l) => fim.test(semAcento(l)));
  return j < 0 ? resto : resto.slice(0, j);
}

export function extrairFatosPagina(texto: string): FatosPaginaOriginal {
  const limpo = String(texto || "");
  const linhas = limpo.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter((l) => l.length > 2);

  const destaques: string[] = [];
  // Maior número de aulas citado (bônus de 23 não pode vencer as 255).
  const aulasNums = [...limpo.matchAll(/(\d{2,4})\s*aulas\b/gi)].map((x) => Number(x[1]));
  if (aulasNums.length) destaques.push(`+${Math.max(...aulasNums)} aulas`);
  const horas = limpo.match(/(\d{2,4})\s*horas\b/i);
  if (horas) destaques.push(`${horas[1]} horas de conteúdo`);
  if (/acesso\s+(vitalicio|ilimitado|para sempre)/i.test(semAcento(limpo))) destaques.push("Acesso vitalício");
  if (/100%\s*digital|curso\s+online/i.test(limpo)) destaques.push("100% online");

  // Para quem é: reescrito com palavras próprias a partir do tema da
  // linha extraída — nunca a frase do produtor copiada.
  const paraQuemBruto = secaoTexto(linhas, /para quem e/, /o que voce (ira|vai) aprender|modulos|conteudo do curso/)
    .filter((l) => l.length >= 40 && l.length <= 220 && !/timer|horas,|minutos,/i.test(l))
    .slice(0, 4);
  const paraQuem = paraQuemBruto.map((l) => {
    const t = semAcento(l);
    if (/idade|anos|crianca/.test(t)) return "Quem está começando e quer uma base organizada, respeitando o próprio ritmo de aprendizado.";
    if (/nivel|iniciante|nocao nenhuma|do zero/.test(t)) return "Quem está começando do zero e ainda não tem noção do material nem das técnicas.";
    if (/comodidade|casa|computador|celular|tablet|qualquer lugar/.test(t)) return "Quem prefere estudar em casa ou de onde estiver, pelo computador, celular ou tablet.";
    if (/material|barato|acessivel|condicoes/.test(t)) return "Quem não quer gastar com material caro: o conteúdo usa materiais básicos e acessíveis.";
    return "Quem quer aprender com material organizado, etapa por etapa, sem depender de conteúdo solto.";
  }).filter((v, i, a) => a.indexOf(v) === i);

  const modulos: ModuloPresell[] = [];
  const secaoModulos = secaoTexto(
    linhas,
    /o que voce (ira|vai) aprender|conteudo programatico|modulos do curso/,
    /bonus|conheca o professor|meus trabalhos|evolucao dos alunos|o que voce vai encontrar|escolha um plano|perguntas frequentes/,
  );
  let atual: ModuloPresell | null = null;
  for (const linha of secaoModulos) {
    const titulo = linha.replace(/^[➤▶►\-•*]\s*/, "").trim();
    const ehTitulo = /^[➤▶►]/.test(linha) || (titulo.length >= 3 && titulo.length <= 60 && titulo === titulo.toUpperCase() && /[A-ZÀ-Þ]/.test(titulo));
    if (ehTitulo && titulo.length <= 90) {
      if (atual) modulos.push(atual);
      atual = { titulo: limparPromessas(titulo), descricao: "" };
    } else if (atual && linha.length >= 15) {
      // Descrição reescrita (não copia a frase do produtor): registra que
      // há conteúdo sobre o tema; o título do módulo é o fato extraído.
      atual.descricao = `Aulas dedicadas a ${atual.titulo.toLowerCase()}, apresentadas em etapas para você praticar junto e revisar quando precisar.`;
    }
    if (modulos.length >= 15) break;
  }
  if (atual && modulos.length < 16) modulos.push(atual);

  const planos: PlanoPresell[] = [];
  const rePlano = /Plano\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ ]{1,30}?)(?=[\n.:]|$)([\s\S]{0,300}?)(?=\nPlano\s|\nPERGUNTAS|\nPerguntas|$)/gi;
  let m: RegExpExecArray | null;
  while ((m = rePlano.exec(limpo)) !== null && planos.length < 4) {
    const nome = `Plano ${m[1].trim()}`;
    // "Escolha um Plano Abaixo" não é plano: ignora nomes genéricos.
    if (/^plano\s+(abaixo|agora|ideal|perfeito|certo)$/i.test(nome)) continue;
    const bloco = m[2] || "";
    const parc = bloco.match(/(\d{1,2})\s*x\s*(?:de\s*)?R\$\s*([\d.]+,\d{2})/i);
    const precos = [...bloco.matchAll(/R\$\s*([\d.]+(?:,\d{2})?)/gi)]
      .map((x) => parseNumero(x[1]))
      .filter((n): n is number => Boolean(n && n > 0));
    // Preço à vista é o maior do bloco (parcelas são menores).
    const preco = precos.length ? Math.max(...precos) : undefined;
    if (!preco) continue;
    if (planos.some((pl) => pl.nome.toLowerCase() === nome.toLowerCase())) continue;
    const descricaoLinha = bloco.split("\n").map((l) => l.trim())
      .find((l) => l.length >= 20 && l.length <= 200 && !/R\$|testar|garantia/i.test(l));
    planos.push({
      nome,
      preco,
      preco_exibido: formatarPreco(preco),
      parcelamento: parc ? `${parc[1]}x de ${formatarPreco(parseNumero(parc[2]) || 0)}` : "",
      descricao: descricaoLinha ? limparPromessas(descricaoLinha) : "",
      checkout_url: "",
      destaque: false,
    });
  }

  return { destaques, para_quem: paraQuem, modulos: modulos.filter((x) => x.titulo), planos };
}

/**
 * Junta fatos extraídos + campos do gerador ao conteúdo (IA ou template)
 * e liga cada plano ao checkout de afiliado certo: plano do preço
 * cadastrado -> checkout principal; outro plano -> checkout do 2º plano.
 * Plano sem checkout fica sem botão direto (a página mostra o caminho
 * oficial), nunca aponta para o checkout do plano errado.
 */
export function aplicarFatosPresell(
  conteudo: ConteudoPresell,
  fatos: FatosPaginaOriginal,
  d: DadosProdutoPresell,
): ConteudoPresell {
  const c = sanitizarConteudoPresell(conteudo);
  if (fatos.modulos.length >= 3) c.modulos = sanitizarModulos(fatos.modulos);
  if (fatos.para_quem.length >= 2) c.para_quem = sanitizarLista(fatos.para_quem, 6, 220);
  if (fatos.destaques.length) {
    c.destaques = sanitizarLista([...fatos.destaques, ...c.destaques], 5, 60);
  }

  let planos = fatos.planos.length ? sanitizarPlanos(fatos.planos) : c.planos;
  // Preço de plano só é exibido se um plano bate com o preço oficial
  // cadastrado; senão pode ser preço velho/errado da extração.
  if (planos.length && !planos.some((pl) => Math.abs(pl.preco - d.preco) < 0.01)) planos = [];

  const checkout2 = sanitizarUrl(d.checkoutUrl2 || "");
  const plano2Preco = d.plano2?.preco && d.plano2.preco > 0 ? d.plano2.preco : undefined;
  if (plano2Preco && Math.abs(plano2Preco - d.preco) >= 0.01
      && !planos.some((pl) => Math.abs(pl.preco - plano2Preco) < 0.01)) {
    planos = [...planos, {
      nome: limparPromessas(d.plano2?.nome || "Plano alternativo").slice(0, 60) || "Plano alternativo",
      preco: plano2Preco,
      preco_exibido: formatarPreco(plano2Preco),
      parcelamento: limparPromessas(d.plano2?.parcelamento || "").slice(0, 80),
      descricao: limparPromessas(d.plano2?.descricao || "").slice(0, 240),
      checkout_url: "",
      destaque: false,
    }];
  }
  if (plano2Preco && !planos.some((pl) => Math.abs(pl.preco - d.preco) < 0.01)) {
    planos = [{
      nome: "Plano principal", preco: d.preco, preco_exibido: formatarPreco(d.preco),
      parcelamento: "", descricao: "", checkout_url: "", destaque: true,
    }, ...planos];
  }

  const nomePlano2 = semAcento(d.plano2?.nome || "");
  c.planos = planos.map((pl) => {
    const ehPrincipal = Math.abs(pl.preco - d.preco) < 0.01;
    const ehPlano2 = !ehPrincipal
      && (plano2Preco ? Math.abs(pl.preco - plano2Preco) < 0.01
        : Boolean(nomePlano2) && semAcento(pl.nome).includes(nomePlano2.replace(/^plano\s+/, "")));
    return {
      ...pl,
      destaque: ehPrincipal,
      checkout_url: ehPrincipal
        ? sanitizarUrl(d.checkoutUrl || pl.checkout_url || "")
        : ehPlano2 && /^https?:\/\//i.test(checkout2)
          ? checkout2
          : /^https?:\/\//i.test(pl.checkout_url) && pl.checkout_url !== sanitizarUrl(d.checkoutUrl || "")
            ? pl.checkout_url
            : "",
    };
  }).sort((a, b) => Number(b.destaque) - Number(a.destaque));

  const principal = c.planos.find((pl) => pl.destaque);
  if (principal?.parcelamento) {
    c.condicao_pagamento = `${principal.preco_exibido} à vista ou ${principal.parcelamento} no cartão, conforme as condições da plataforma no checkout.`;
  }
  return sanitizarConteudoPresell(c);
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
