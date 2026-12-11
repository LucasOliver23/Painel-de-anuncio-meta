// Persistência das páginas próprias (presell) do Módulo 2.
// - Com Supabase (SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL):
//   tabela `paginas_presell` — persiste entre deploys, sem redeploy por página.
// - Sem Supabase: memória do servidor (igual lib/vendas.ts). A página some
//   quando o servidor reinicia/redeploy — a UI e a API avisam isso.
//
// Correção 2026-12-11 (2ª rodada) — causa raiz do "regenerou e não mudou":
// 1) A leitura (obter/listar) devolvia o conteúdo do banco SEM sanitizar:
//    página antiga com "teste gratuito" continuava no ar até uma
//    regeneração perfeita sobrescrever o banco. Agora sanitiza ao salvar
//    E ao ler, e regrava a versão limpa no banco (auto-cura): abrir a
//    página pública já corrige o texto, sem depender de regenerar.
// 2) Se o upsert no Supabase falhava, salvarPagina devolvia a página nova
//    como se estivesse tudo bem (só trocava persistencia p/ "memoria") e
//    a página pública — que lê o banco — mostrava a versão velha. Agora a
//    falha volta em `avisoPersistencia` para a UI gritar, e o upsert é
//    conferido com .select() (o que o banco devolveu é o que vale).
import { supabaseServer } from "./supabase-server";
import { sanitizarPaginaPresell, type PaginaPresell } from "./presell";

const memoria = new Map<string, PaginaPresell>();

export function persistenciaPaginas(): "supabase" | "memoria" {
  return supabaseServer() ? "supabase" : "memoria";
}

function daLinha(r: Record<string, unknown>): PaginaPresell {
  return sanitizarPaginaPresell({
    slug: String(r.slug),
    produto: String(r.produto || ""),
    nicho: String(r.nicho || ""),
    preco: Number(r.preco) || 0,
    urlOriginal: String(r.url_original || ""),
    checkoutUrl: String(r.checkout_url || ""),
    regrasProdutor: String(r.regras_produtor || ""),
    conteudo: r.conteudo as PaginaPresell["conteudo"],
    fonte: (r.fonte as PaginaPresell["fonte"]) || "template",
    persistencia: "supabase",
    criadoEm: String(r.criado_em || ""),
    atualizadoEm: String(r.atualizado_em || ""),
  });
}

function paraLinha(p: PaginaPresell): Record<string, unknown> {
  return {
    slug: p.slug, produto: p.produto, nicho: p.nicho, preco: p.preco,
    url_original: p.urlOriginal, checkout_url: p.checkoutUrl,
    regras_produtor: p.regrasProdutor, conteudo: p.conteudo, fonte: p.fonte,
    criado_em: p.criadoEm, atualizado_em: p.atualizadoEm,
  };
}

export async function salvarPagina(p: PaginaPresell): Promise<PaginaPresell> {
  const persistencia = persistenciaPaginas();
  // Sanitiza ANTES de gravar: banco e memória nunca guardam promessa proibida.
  const pagina: PaginaPresell = { ...sanitizarPaginaPresell(p), persistencia };
  delete pagina.avisoPersistencia;
  memoria.set(pagina.slug, pagina);
  const sb = supabaseServer();
  if (sb) {
    const { data, error } = await sb
      .from("paginas_presell")
      .upsert(paraLinha(pagina), { onConflict: "slug" })
      .select()
      .maybeSingle();
    if (error || !data) {
      const motivo = error?.message || "o banco não devolveu a linha salva";
      console.error("[paginas] Falha ao salvar no Supabase:", motivo);
      // Não finge sucesso: a página pública lê o banco, então ela continua
      // com a versão anterior até o Supabase aceitar. A UI mostra este aviso.
      const emMemoria: PaginaPresell = {
        ...pagina,
        persistencia: "memoria",
        avisoPersistencia: `ATENÇÃO: não consegui salvar no Supabase (${motivo}). A página pública pode continuar mostrando a versão anterior. Confira a tabela paginas_presell e a SUPABASE_SERVICE_ROLE_KEY na Vercel, depois gere de novo.`,
      };
      memoria.set(emMemoria.slug, emMemoria);
      return emMemoria;
    }
    // O que o banco devolveu é a verdade (já sanitizado na leitura).
    const gravada = daLinha(data as Record<string, unknown>);
    memoria.set(gravada.slug, gravada);
    return gravada;
  }
  return pagina;
}

/** Regrava a versão sanitizada se o banco ainda tinha texto proibido. */
async function autoCurar(paginaLimpa: PaginaPresell, conteudoBruto: unknown): Promise<void> {
  if (JSON.stringify(conteudoBruto) === JSON.stringify(paginaLimpa.conteudo)) return;
  const sb = supabaseServer();
  if (!sb) return;
  const { error } = await sb
    .from("paginas_presell")
    .upsert(paraLinha(paginaLimpa), { onConflict: "slug" });
  if (error) console.error("[paginas] Auto-cura não gravou no Supabase:", error.message);
}

export async function obterPagina(slug: string): Promise<PaginaPresell | null> {
  const sb = supabaseServer();
  if (sb) {
    const { data, error } = await sb.from("paginas_presell").select("*").eq("slug", slug).maybeSingle();
    if (!error && data) {
      const linha = data as Record<string, unknown>;
      const doBanco = daLinha(linha); // já sanitizada
      const daMemoria = memoria.get(slug);
      // Se esta instância acabou de gerar/editar e o banco ainda mostra a
      // versão anterior (upsert falhou ou atrasou), vale a mais nova.
      if (daMemoria && daMemoria.atualizadoEm > doBanco.atualizadoEm) {
        const limpa = sanitizarPaginaPresell(daMemoria);
        await autoCurar(limpa, linha.conteudo);
        return limpa;
      }
      memoria.set(doBanco.slug, doBanco);
      await autoCurar(doBanco, linha.conteudo);
      return doBanco;
    }
    if (error) console.error("[paginas] Falha ao ler do Supabase:", error.message);
  }
  const daMemoria = memoria.get(slug);
  return daMemoria ? sanitizarPaginaPresell(daMemoria) : null;
}

/**
 * Exclui a página de verdade: tira do Supabase (se configurado) e da
 * memória. Depois disso /p/<slug> devolve 404 — anúncio apontando para
 * ela quebra, por isso a UI confirma forte antes de chamar.
 * `excluida: false` = a página não existia (ou o Supabase recusou; nesse
 * caso nada é fingido e a página continua onde estava).
 */
export async function excluirPagina(slug: string): Promise<{ excluida: boolean; persistencia: "supabase" | "memoria" }> {
  const persistencia = persistenciaPaginas();
  const existente = await obterPagina(slug);
  if (!existente) return { excluida: false, persistencia };
  const sb = supabaseServer();
  if (sb) {
    const { error } = await sb.from("paginas_presell").delete().eq("slug", slug);
    if (error) {
      console.error("[paginas] Falha ao excluir no Supabase:", error.message);
      return { excluida: false, persistencia };
    }
  }
  memoria.delete(slug);
  return { excluida: true, persistencia };
}

export async function listarPaginas(): Promise<PaginaPresell[]> {
  const sb = supabaseServer();
  if (sb) {
    const { data, error } = await sb.from("paginas_presell").select("*").order("atualizado_em", { ascending: false }).limit(100);
    if (!error && data) {
      const paginas = (data as Record<string, unknown>[]).map(daLinha);
      for (const p of paginas) memoria.set(p.slug, p);
      return paginas;
    }
    if (error) console.error("[paginas] Falha ao listar do Supabase:", error.message);
  }
  return [...memoria.values()]
    .map(sanitizarPaginaPresell)
    .sort((a, b) => (a.atualizadoEm < b.atualizadoEm ? 1 : -1));
}
