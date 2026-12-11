// Módulo 2 — Oferta & Página: gerador de página própria (presell).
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
];

export function limparPromessas(texto: string): string {
  let t = String(texto || "");
  for (const p of PROMESSAS) t = t.replace(p.re, p.troca);
  return t.replace(/\s+/g, " ").trim();
}

const txt = (v: unknown, max = 300): string =>
  limparPromessas(String(typeof v === "string" ? v : "")).slice(0, max).trim();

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
    faq: [
      { pergunta: "Como recebo o acesso?", resposta: "Depois da confirmação do pagamento, a plataforma de vendas envia as instruções de acesso para o seu e-mail." },
      { pergunta: "Qual é o formato do material?", resposta: "É um produto digital. Os detalhes de formato estão na página oficial e no checkout da plataforma." },
      { pergunta: "E se eu não gostar?", resposta: `Você tem ${garantia} dias de garantia incondicional pela plataforma para pedir reembolso, conforme as regras dela.` },
      { pergunta: "Quem vende este produto?", resposta: "Esta página é de um Representante Comercial / Afiliado Autorizado. A venda e a entrega são do produtor, processadas pela plataforma indicada no botão de compra." },
    ],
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
  const faqRaw = Array.isArray(o.faq) ? o.faq : [];
  const faq = faqRaw
    .map((f) => {
      const x = (f || {}) as Record<string, unknown>;
      return { pergunta: txt(x.pergunta, 160), resposta: txt(x.resposta, 400) };
    })
    .filter((f) => f.pergunta && f.resposta)
    .slice(0, 6);
  const garantiaRaw = typeof o.garantia_dias === "number" ? o.garantia_dias : parseNumero(String(o.garantia_dias ?? ""));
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
    garantia_dias: garantiaRaw && garantiaRaw > 0 && garantiaRaw <= 90 ? Math.round(garantiaRaw) : base.garantia_dias,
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

/** Títulos/descrições Google alinhados à headline (≤30 / ≤90). */
export function anunciosDaPagina(c: ConteudoPresell, produto: string): { titulos: string[]; descricoes: string[] } {
  const cortar = (t: string, max: number) => {
    const l = limparPromessas(t).replace(/\s+/g, " ").trim();
    return l.length > max ? l.slice(0, max - 1).trimEnd() + "…" : l;
  };
  const titulos = [...new Set([
    cortar(c.headline, 30),
    cortar(produto, 30),
    cortar(`Veja Como Funciona`, 30),
    cortar(`${c.preco_exibido} — Acesso Digital`, 30),
    cortar("Material Completo Online", 30),
  ].filter(Boolean))];
  const descricoes = [...new Set([
    cortar(c.subheadline, 90),
    cortar(`${produto}: ${c.preco_exibido}, garantia de ${c.garantia_dias} dias. Veja o que está incluído.`, 90),
  ].filter(Boolean))];
  return { titulos, descricoes };
}
