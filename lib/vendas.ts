// Vendas recebidas de verdade pelos webhooks.
// Onde ficam guardadas:
// - Com Supabase configurado (SUPABASE_SERVICE_ROLE_KEY no servidor): na
//   tabela `vendas` (supabase/schema.sql) — persiste entre deploys.
// - Sem ele: só na memória do servidor. No plano grátis da Vercel o servidor
//   reinicia e as vendas somem — por isso o painel avisa na tela Resultados
//   quando está só em memória. Configure o Supabase para guardar de verdade.
//
// Nunca conta a mesma venda duas vezes: a chave é plataforma:pedido:evento.
import { lucro, roas } from "./rules";
import { supabaseServer } from "./supabase-server";
import type { Venda } from "./webhooks";

const memoria = new Map<string, Venda>();

export function chaveVenda(v: Venda): string {
  return v.id;
}

export async function registrarVenda(venda: Venda): Promise<{ duplicada: boolean; venda: Venda }> {
  if (memoria.has(venda.id)) return { duplicada: true, venda: memoria.get(venda.id) as Venda };
  memoria.set(venda.id, venda);
  const sb = supabaseServer();
  if (sb) {
    const { error } = await sb.from("vendas").upsert(
      {
        comissao: venda.comissao,
        data: venda.data,
        evento: venda.evento,
        id: venda.id,
        pedido_id: venda.pedidoId,
        plataforma: venda.plataforma,
        produto: venda.produto,
        recebido_em: venda.recebidoEm,
        valor: venda.valor,
      },
      { onConflict: "id" }
    );
    if (error) {
      // Não bloqueia a venda: ela já está na memória e aparece na tela.
      // O aviso vai no log do servidor para o Lucas conferir o Supabase.
      console.error("[vendas] Falha ao salvar no Supabase:", error.message);
    }
  }
  return { duplicada: false, venda };
}

export async function listarVendas(): Promise<Venda[]> {
  const sb = supabaseServer();
  if (sb) {
    const { data, error } = await sb.from("vendas").select("*").order("recebido_em", { ascending: false }).limit(200);
    if (!error && data) {
      return data.map((r) => ({
        comissao: Number(r.comissao) || 0,
        data: String(r.data || ""),
        evento: String(r.evento || ""),
        id: String(r.id),
        pedidoId: String(r.pedido_id || ""),
        plataforma: r.plataforma as Venda["plataforma"],
        produto: String(r.produto || ""),
        recebidoEm: String(r.recebido_em || ""),
        valor: Number(r.valor) || 0,
      }));
    }
  }
  return [...memoria.values()].sort((a, b) => (a.recebidoEm < b.recebidoEm ? 1 : -1));
}

/** Lucro REAL: comissões recebidas por webhook menos o gasto em anúncios.
 * O gasto vem das campanhas (o que o Lucas anotou na tela Resultados). */
export function resumoLucroReal(vendas: Venda[], gastoAnuncios: number): {
  comissoes: number;
  gasto: number;
  lucroReal: number;
  roasReal: number;
  totalVendas: number;
  valorTotal: number;
} {
  const comissoes = vendas.reduce((s, v) => s + v.comissao, 0);
  const valorTotal = vendas.reduce((s, v) => s + v.valor, 0);
  return {
    comissoes,
    gasto: gastoAnuncios,
    lucroReal: lucro(comissoes, gastoAnuncios),
    roasReal: roas(comissoes, gastoAnuncios),
    totalVendas: vendas.length,
    valorTotal,
  };
}

export function supabasePersistindo(): boolean {
  return supabaseServer() !== null;
}
