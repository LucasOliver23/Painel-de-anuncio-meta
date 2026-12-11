// Qualidade do anúncio de Pesquisa do Google Ads (RSA).
// Regras duras: título ≤30, descrição ≤90, sem "…", sem duplicado,
// sem promessa de prazo/desconto e palavra-chave sempre em frase de
// intenção (2–5 palavras). O que a IA gerar fora disso é descartado
// ou corrigido por palavra inteira e completado com o fallback abaixo.

export interface DadosAnuncioGoogle {
  nome: string;
  nicho?: string;
  preco?: number;
  headline?: string;
  subheadline?: string;
  garantiaDias?: number;
}

export interface AnuncioGoogle {
  titulos: string[];
  descricoes: string[];
  palavrasChave: string[];
  palavrasNegativas: string[];
}

const STOPWORDS = new Set([
  "a", "ao", "aos", "as", "com", "da", "das", "de", "do", "dos", "e", "em",
  "modelo", "na", "nas", "no", "nos", "o", "os", "para", "pelo", "pela",
  "por", "que", "sem", "seu", "sua", "um", "uma", "uns", "umas", "voce",
  "você", "mais", "muito", "como", "sobre", "entre", "ate", "até",
]);

const CONECTORES_FINAIS = new Set([
  "a", "ao", "as", "com", "da", "das", "de", "do", "dos", "e", "em", "na",
  "nas", "no", "nos", "o", "os", "para", "pelo", "pela", "por", "que", "sem",
]);

export function normalizarTextoAnuncio(t: string): string {
  return String(t || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function palavras(t: string): string[] {
  return String(t || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
}

function ehStopword(p: string): boolean {
  return STOPWORDS.has(normalizarTextoAnuncio(p)) || STOPWORDS.has(p.toLowerCase());
}

/** Remove "Modelo X", sufixo com hífen, parênteses e ruído do nome longo. */
export function limparNomeProduto(nome: string): string {
  let t = String(nome || "").replace(/\s+/g, " ").trim();
  t = t.replace(/\s*[-–—]\s*modelo\b.*$/i, "");
  t = t.replace(/\s+\bmodelo\b\s+.*$/i, "");
  t = t.replace(/\s*\([^)]*\)\s*/g, " ");
  t = t.replace(/\s*[-–—]\s*$/, "").replace(/\s+/g, " ").trim();
  return t || "Material Digital";
}

/** Encurta por palavra inteira, nunca com "…" e nunca terminando em conector. */
export function encurtarPorPalavra(texto: string, max: number): string {
  const limpo = String(texto || "").replace(/…|\.\.\./g, " ").replace(/\s+/g, " ").trim()
    .replace(/[\s,;:–—-]+$/g, "");
  if (limpo.length <= max) return tirarConectorFinal(limpo);
  const out: string[] = [];
  for (const p of palavras(limpo)) {
    const candidato = [...out, p].join(" ");
    if (candidato.length > max) break;
    out.push(p);
  }
  return tirarConectorFinal(out.join(" "));
}

function tirarConectorFinal(t: string): string {
  const ps = palavras(t.replace(/[\s,;:–—-]+$/g, ""));
  while (ps.length > 1 && CONECTORES_FINAIS.has(normalizarTextoAnuncio(ps[ps.length - 1]))) ps.pop();
  return ps.join(" ");
}

const PROMESSA_RE = [
  /\b(em|dentro de)\s+\d+\s*(dias?|semanas?|meses?|horas?)\b/i,
  /\b(hoje mesmo|so hoje|só hoje|ultimas vagas|últimas vagas|por tempo limitado)\b/i,
  /\b(desconto|promocao|promoção|gratis|grátis|gratuito)\b/i,
  /\b(resultado|sucesso|lucro|renda|emagrecimento)\s+(garantid\w*|certo|certa)\b/i,
  /\b(cura|cure|curar|elimina|elimine)\b/i,
  /\b(funcionario|funcionário|equipe oficial|suporte oficial|pagina oficial|página oficial)\b/i,
  /\b(aprenda|domine|toque|emagreca|emagreça|perca|ganhe|fature)\b[^.!?]{0,30}\b(rapido|rápido|facil|fácil)\b/i,
];

export function temPromessaProibida(t: string): boolean {
  return PROMESSA_RE.some((re) => re.test(t));
}

function limparItem(bruto: unknown): string {
  return String(typeof bruto === "string" ? bruto : "")
    .replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "")
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .replace(/\s+/g, " ").trim();
}

function dedupe(itens: string[]): string[] {
  const vistos = new Set<string>();
  return itens.filter((i) => {
    const k = normalizarTextoAnuncio(i);
    if (!k || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

export function validarTitulos(candidatos: unknown[], fallback: string[] = [], max = 15): string[] {
  const aceitos: string[] = [];
  for (const bruto of candidatos) {
    const original = limparItem(bruto);
    if (!original || /…|\.\.\./.test(original) || temPromessaProibida(original)) continue;
    let t = original.replace(/[.!?]+$/g, "").trim();
    if (t.length > 30) t = encurtarPorPalavra(t, 30);
    t = tirarConectorFinal(t);
    // Frase completa e útil: pelo menos 2 palavras e tamanho mínimo.
    if (t.length < 8 || t.length > 30 || palavras(t).length < 2) continue;
    if (temPromessaProibida(t)) continue;
    aceitos.push(t);
  }
  const reserva = fallback
    .map((f) => encurtarPorPalavra(limparItem(f), 30))
    .filter((t) => t.length >= 8 && palavras(t).length >= 2 && !temPromessaProibida(t));
  return dedupe([...aceitos, ...reserva]).slice(0, max);
}

export function validarDescricoes(candidatos: unknown[], fallback: string[] = [], max = 4): string[] {
  const aceitas: string[] = [];
  for (const bruto of candidatos) {
    const original = limparItem(bruto);
    if (!original || /…|\.\.\./.test(original) || temPromessaProibida(original)) continue;
    let d = original;
    if (d.length > 90) {
      // Só aproveita se a primeira frase completa couber; senão descarta.
      const primeira = d.split(/(?<=[.!?])\s+/)[0]?.trim() || "";
      if (primeira.length < 25 || primeira.length > 90) continue;
      d = primeira;
    }
    d = tirarConectorFinal(d.replace(/[\s,;:–—-]+$/g, ""));
    if (d.length < 20 || d.length > 90 || palavras(d).length < 4) continue;
    if (!/[.!?]$/.test(d) && d.length < 90) d += ".";
    aceitas.push(d);
  }
  const reserva = fallback
    .map((f) => limparItem(f))
    .filter((d) => d.length >= 20 && d.length <= 90 && !/…|\.\.\./.test(d) && !temPromessaProibida(d));
  return dedupe([...aceitas, ...reserva]).slice(0, max);
}

export function validarPalavrasChave(candidatos: unknown[], fallback: string[] = [], max = 12): string[] {
  const aceitas: string[] = [];
  for (const bruto of candidatos) {
    const original = limparItem(bruto).toLowerCase();
    // Nicho cru ("música / instrumentos (cavaquinho)") nunca vira keyword.
    if (!original || /[/()[\]{}|]/.test(original) || /…|\.\.\./.test(original)) continue;
    const limpa = original.replace(/["'“”]/g, "").replace(/\s+/g, " ").trim();
    const ps = palavras(limpa);
    if (ps.length < 2 || ps.length > 5) continue;
    if (ehStopword(ps[0]) || ehStopword(ps[ps.length - 1])) continue;
    const significativas = ps.filter((p) => !ehStopword(p));
    if (significativas.length < 2) continue;
    if (temPromessaProibida(limpa)) continue;
    aceitas.push(limpa);
  }
  const reserva = fallback.map((f) => f.toLowerCase());
  // Reserva passa pela mesma régua.
  const reservaValidas = reserva.filter((k) => {
    const ps = palavras(k);
    return ps.length >= 2 && ps.length <= 5 && !/[/()]/.test(k)
      && !ehStopword(ps[0]) && !ehStopword(ps[ps.length - 1])
      && ps.filter((p) => !ehStopword(p)).length >= 2;
  });
  return dedupe([...aceitas, ...reservaValidas]).slice(0, max);
}

function tituloCase(t: string): string {
  return palavras(t).map((p, i) => {
    if (/^\d+$/.test(p)) return p;
    if (i > 0 && ehStopword(p)) return p.toLowerCase();
    return p.charAt(0).toUpperCase() + p.slice(1);
  }).join(" ");
}

function tokensSignificativos(t: string): string[] {
  return palavras(limparNomeProduto(t))
    .map((p) => p.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter((p) => p && !ehStopword(p));
}

/** Assunto principal: parênteses do nicho > última palavra forte do nome > nicho limpo. */
function assuntoPrincipal(d: DadosAnuncioGoogle): string {
  const nicho = String(d.nicho || "");
  const parenteses = nicho.match(/\(([^)]+)\)/)?.[1]?.trim();
  if (parenteses && tokensSignificativos(parenteses).length > 0) {
    return tituloCase(encurtarPorPalavra(parenteses, 22));
  }
  const doNome = tokensSignificativos(d.nome).filter((p) => !/^\d+$/.test(p));
  if (doNome.length > 0) return tituloCase(doNome[doNome.length - 1]);
  const doNicho = tokensSignificativos(nicho.replace(/[/()]/g, " "));
  return doNicho.length ? tituloCase(doNicho[doNicho.length - 1]) : "Material Digital";
}

function precoCurto(preco?: number): string {
  if (!preco || preco <= 0) return "";
  return Number.isInteger(preco)
    ? `R$ ${preco.toLocaleString("pt-BR")}`
    : `R$ ${preco.toFixed(2).replace(".", ",")}`;
}

function segmentos(texto?: string): string[] {
  return String(texto || "").split(/\s*[–—-]\s*|:\s*/).map((s) => s.trim()).filter(Boolean);
}

/** Fallback determinístico decente, sem IA e sem inventar benefício. */
export function gerarAnuncioGoogle(d: DadosAnuncioGoogle): AnuncioGoogle {
  const nomeLimpo = limparNomeProduto(d.nome);
  const assunto = assuntoPrincipal(d);
  const assuntoMin = assunto.toLowerCase();
  const garantia = d.garantiaDias && d.garantiaDias > 0 ? Math.round(d.garantiaDias) : 7;
  const preco = precoCurto(d.preco);
  const textoBase = normalizarTextoAnuncio(`${d.nome} ${d.nicho || ""} ${d.headline || ""} ${d.subheadline || ""}`);
  const paraIniciantes = /iniciante/.test(textoBase);
  const temVideo = /video/.test(textoBase);

  const titulosBrutos = [
    encurtarPorPalavra(nomeLimpo, 30),
    ...segmentos(d.headline).map((s) => encurtarPorPalavra(s, 30)),
    paraIniciantes ? `${assunto} para Iniciantes` : `Guia de ${assunto}`,
    `Material de ${assunto}`,
    `Aprenda ${assunto} Online`,
    temVideo ? "Vídeos de Apoio Online" : "Material Completo Online",
    "Veja Como Funciona",
    "Confira o Conteúdo",
    "Acesso Digital Online",
    preco ? `Preço Oficial ${preco}` : "Preço Oficial Tabelado",
    `Garantia de ${garantia} Dias`,
    "Afiliado Autorizado",
    "Detalhes do Material",
    "Estude no Seu Ritmo",
    "Compra Segura Online",
    "Saiba Mais e Confira",
  ].map(tituloCase);
  const titulos = validarTitulos(titulosBrutos, [], 15);

  const nomeDesc = encurtarPorPalavra(nomeLimpo, 36);
  const descricoesBrutas = [
    `${nomeDesc}: material digital organizado para praticar no seu ritmo.`,
    preco
      ? `Preço oficial ${preco}, acesso digital e garantia de ${garantia} dias. Confira.`
      : `Acesso digital com garantia de ${garantia} dias pela plataforma. Confira.`,
    "Página de afiliado autorizado com os detalhes do material. Veja como funciona.",
    paraIniciantes
      ? `Conteúdo pensado para iniciantes em ${assuntoMin}, sem promessa de prazo.`
      : `Conteúdo de ${assuntoMin} reunido em um só lugar para você revisar quando quiser.`,
  ];
  const descricoes = validarDescricoes(
    [...segmentos(d.subheadline), ...descricoesBrutas], descricoesBrutas, 4,
  );

  // Palavras-chave: frases de intenção a partir dos termos fortes.
  const fortes = tokensSignificativos(nomeLimpo).map((p) => p.toLowerCase());
  const fortesHeadline = tokensSignificativos(d.headline || "").map((p) => p.toLowerCase());
  const fraseNucleo = fortes.slice(0, 5).join(" ");
  // Par de intenção sem adjetivo no meio: "cifras cavaquinho", não
  // "simplificadas cavaquinho".
  const ADJETIVOS = new Set(["simplificada", "simplificadas", "simplificado", "simplificados", "completo", "completa", "completos", "completas", "pratico", "prática", "pratica", "facil", "fácil", "novo", "nova", "melhor", "exclusivo", "exclusiva"]);
  const fortesSemAdjetivo = fortes.filter((f) => !ADJETIVOS.has(f));
  const parAssunto = fortesSemAdjetivo.length >= 2
    ? `${fortesSemAdjetivo[fortesSemAdjetivo.length - 2]} ${fortesSemAdjetivo[fortesSemAdjetivo.length - 1]}`
    : assuntoMin;
  const fraseSemNumero = fortes.filter((f) => !/^\d+$/.test(f)).slice(0, 5).join(" ");
  const ngramas: string[] = [];
  for (const seq of [fortes, fortesHeadline.filter((f) => f === assuntoMin || fortes.includes(f))]) {
    for (let n = 3; n >= 2; n--) {
      for (let i = 0; i + n <= seq.length; i++) ngramas.push(seq.slice(i, i + n).join(" "));
    }
  }
  const palavrasChave = validarPalavrasChave([
    fraseNucleo,
    fraseSemNumero,
    parAssunto,
    `comprar ${parAssunto}`,
    `aprender ${assuntoMin}`,
    paraIniciantes ? `${assuntoMin} iniciante` : `${assuntoMin} online`,
    `${parAssunto} online`,
    `material ${assuntoMin}`,
    ...ngramas,
    `curso ${assuntoMin} online`,
  ], [], 12);

  const negativasBase = ["grátis", "pdf grátis", "download", "torrent", "emprego", "vaga"];
  const palavrasNegativas = negativasBase.filter(
    (n) => !textoBase.includes(normalizarTextoAnuncio(n)),
  );

  return { descricoes, palavrasChave, palavrasNegativas, titulos };
}

/** Valida a resposta da IA (listas já separadas) e completa com o fallback. */
export function validarAnuncioGoogle(
  bruto: { titulos?: unknown[]; descricoes?: unknown[]; palavrasChave?: unknown[]; palavrasNegativas?: unknown[] },
  dados: DadosAnuncioGoogle,
): AnuncioGoogle {
  const fb = gerarAnuncioGoogle(dados);
  return {
    descricoes: validarDescricoes(bruto.descricoes || [], fb.descricoes, 4),
    palavrasChave: validarPalavrasChave(bruto.palavrasChave || [], fb.palavrasChave, 12),
    palavrasNegativas: dedupe(
      (bruto.palavrasNegativas || []).map((n) => limparItem(n).toLowerCase()).filter(Boolean),
    ).length
      ? dedupe((bruto.palavrasNegativas || []).map((n) => limparItem(n).toLowerCase()).filter(Boolean))
      : fb.palavrasNegativas,
    titulos: validarTitulos(bruto.titulos || [], fb.titulos, 15),
  };
}

/** Extrai títulos/descrições/keywords do texto livre da IA e valida tudo. */
export function validarTextoIaGoogle(texto: string, dados: DadosAnuncioGoogle): AnuncioGoogle {
  const secoes: Record<string, string[]> = { descricoes: [], negativas: [], palavras: [], titulos: [] };
  let atual: string | null = null;
  for (const linhaBruta of String(texto || "").split("\n")) {
    const linha = linhaBruta.trim();
    if (!linha) continue;
    const cab = normalizarTextoAnuncio(linha.replace(/[:#*]/g, ""));
    if (/^(titulos?|headlines?)\b/.test(cab) && linha.length < 40) { atual = "titulos"; continue; }
    if (/^(descricoes?|descriptions?)\b/.test(cab) && linha.length < 40) { atual = "descricoes"; continue; }
    if (/^(palavras chave|keywords?|palavras)\b/.test(cab) && linha.length < 50) { atual = "palavras"; continue; }
    if (/^(negativas?|palavras negativas)\b/.test(cab) && linha.length < 50) { atual = "negativas"; continue; }
    if (atual) secoes[atual].push(linha);
  }
  return validarAnuncioGoogle(
    {
      descricoes: secoes.descricoes,
      palavrasChave: secoes.palavras,
      palavrasNegativas: secoes.negativas,
      titulos: secoes.titulos,
    },
    dados,
  );
}

export function formatarAnuncioGoogle(a: AnuncioGoogle): string {
  return [
    "Títulos (até 30 caracteres cada):",
    ...a.titulos.map((t, i) => `${i + 1}. ${t}`),
    "",
    "Descrições (até 90 caracteres cada):",
    ...a.descricoes.map((t, i) => `${i + 1}. ${t}`),
    "",
    "Palavras-chave (use correspondência de frase ou exata; evite ampla no teste):",
    ...a.palavrasChave.map((k) => `- "${k}"`),
    "",
    "Palavras-chave negativas sugeridas:",
    ...a.palavrasNegativas.map((k) => `- ${k}`),
  ].join("\n");
}
