// Persistência das páginas próprias (presell) do Módulo 2.
// - Com Supabase (SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL):
//   tabela `paginas_presell` — persiste entre deploys, sem redeploy por página.
// - Sem Supabase: memória do servidor (igual lib/vendas.ts). A página some
//   quando o servidor reinicia/redeploy — a UI e a API avisam isso.
import { supabaseServer } from "./supabase-server";
import type { PaginaPresell } from "./presell";

const memoria = new Map<string, PaginaPresell>();

export function persistenciaPaginas(): "supabase" | "memoria" {
  return supabaseServer() ? "supabase" : "memoria";
}

function daLinha(r: Record<string, unknown>): PaginaPresell {
  return {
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
  };
}

export async function salvarPagina(p: PaginaPresell): Promise<PaginaPresell> {
  const persistencia = persistenciaPaginas();
  const pagina: PaginaPresell = { ...p, persistencia };
  memoria.set(pagina.slug, pagina);
  const sb = supabaseServer();
  if (sb) {
    const { error } = await sb.from("paginas_presell").upsert(
      {
        slug: pagina.slug, produto: pagina.produto, nicho: pagina.nicho, preco: pagina.preco,
        url_original: pagina.urlOriginal, checkout_url: pagina.checkoutUrl,
        regras_produtor: pagina.regrasProdutor, conteudo: pagina.conteudo, fonte: pagina.fonte,
        criado_em: pagina.criadoEm, atualizado_em: pagina.atualizadoEm,
      },
      { onConflict: "slug" },
    );
    if (error) {
      console.error("[paginas] Falha ao salvar no Supabase:", error.message);
      // Não finge persistência: devolve como memória para a UI avisar.
      const emMemoria: PaginaPresell = { ...pagina, persistencia: "memoria" };
      memoria.set(emMemoria.slug, emMemoria);
      return emMemoria;
    }
  }
  return pagina;
}

export async function obterPagina(slug: string): Promise<PaginaPresell | null> {
  const sb = supabaseServer();
  if (sb) {
    const { data, error } = await sb.from("paginas_presell").select("*").eq("slug", slug).maybeSingle();
    if (!error && data) {
      const p = daLinha(data as Record<string, unknown>);
      memoria.set(p.slug, p);
      return p;
    }
    if (error) console.error("[paginas] Falha ao ler do Supabase:", error.message);
  }
  return memoria.get(slug) || null;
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
    if (!error && data) return (data as Record<string, unknown>[]).map(daLinha);
  }
  return [...memoria.values()].sort((a, b) => (a.atualizadoEm < b.atualizadoEm ? 1 : -1));
}
