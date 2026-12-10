import type { AnuncioBiblioteca } from "./types";

// Busca automática na Biblioteca de Anúncios da Meta (API oficial, Graph API).
// Endpoint: GET https://graph.facebook.com/v21.0/ads_archive
// O token (META_ADS_TOKEN) fica SÓ no servidor, em .env.local / Vercel — nunca no
// código, nunca no GitHub, nunca no navegador. A rota /api/biblioteca é quem chama
// a Meta; o navegador só fala com a nossa rota, nunca recebe o token.
//
// Limite honesto da API (documentação da Meta): ela devolve anúncios entregues no
// Reino Unido / União Europeia no último ano, mais anúncios políticos e de causas
// sociais de qualquer lugar. Anúncio comercial comum do Brasil pode NÃO aparecer
// pela API, mesmo aparecendo no site da Biblioteca — por isso o fluxo manual
// (buscar no site e colar o texto) continua existindo como alternativa.
export const VERSAO_GRAPH = "v21.0";
export const CAMPOS_BIBLIOTECA =
  "id,page_id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_creative_link_descriptions,ad_delivery_start_time,ad_delivery_stop_time,ad_snapshot_url,publisher_platforms";

export function diasNoAr(inicio: string | undefined, fim?: string | null, agora = new Date()): number {
  if (!inicio) return 0;
  const comeco = new Date(inicio);
  if (Number.isNaN(comeco.getTime())) return 0;
  const fimData = fim ? new Date(fim) : agora;
  const fimValido = Number.isNaN(fimData.getTime()) ? agora : fimData;
  return Math.max(0, Math.floor((fimValido.getTime() - comeco.getTime()) / 86_400_000));
}

export function mapearAnuncio(a: Record<string, unknown>, agora = new Date()): AnuncioBiblioteca {
  const corpos = Array.isArray(a.ad_creative_bodies) ? (a.ad_creative_bodies as string[]) : [];
  const titulos = Array.isArray(a.ad_creative_link_titles) ? (a.ad_creative_link_titles as string[]) : [];
  const plataformas = Array.isArray(a.publisher_platforms) ? (a.publisher_platforms as string[]) : [];
  const inicio = typeof a.ad_delivery_start_time === "string" ? a.ad_delivery_start_time : undefined;
  const fim = typeof a.ad_delivery_stop_time === "string" ? a.ad_delivery_stop_time : null;
  return {
    diasNoAr: diasNoAr(inicio, fim, agora),
    id: String(a.id ?? ""),
    pagina: typeof a.page_name === "string" ? a.page_name : "Página não informada",
    plataformas,
    snapshotUrl: typeof a.ad_snapshot_url === "string" ? a.ad_snapshot_url : undefined,
    texto: corpos[0] || titulos[0] || "",
    titulo: titulos[0] || corpos[0] || "Anúncio da Biblioteca",
  };
}

export function ordenarPorTempoNoAr(anuncios: AnuncioBiblioteca[]): AnuncioBiblioteca[] {
  return [...anuncios].sort((a, b) => b.diasNoAr - a.diasNoAr);
}

export function montarUrlBiblioteca(termo: string): string {
  const params = new URLSearchParams({
    ad_active_status: "ACTIVE",
    ad_reached_countries: "['BR']",
    ad_type: "ALL",
    fields: CAMPOS_BIBLIOTECA,
    limit: "10",
    search_terms: termo.slice(0, 100),
  });
  return `https://graph.facebook.com/${VERSAO_GRAPH}/ads_archive?${params.toString()}`;
}
