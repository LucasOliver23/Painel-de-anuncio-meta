// Cliente Supabase SÓ para o servidor (rotas /api/*).
// Usa a SERVICE ROLE KEY — ela tem acesso total ao banco, por isso NUNCA
// pode ir para o navegador nem para o código. Só em variável de ambiente
// no servidor (.env.local / Vercel, tipo Secret).
// Sem ela, o site usa o modo local / memória (veja lib/vendas.ts).
import { createClient, SupabaseClient } from "@supabase/supabase-js";

let cliente: SupabaseClient | null | undefined;

export function supabaseServer(): SupabaseClient | null {
  if (cliente !== undefined) return cliente;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  cliente = url && serviceKey ? createClient(url, serviceKey) : null;
  return cliente;
}
