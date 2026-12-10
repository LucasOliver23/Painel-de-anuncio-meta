import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Supabase é opcional. Sem as variáveis, o site roda em modo local
// (dados salvos só no navegador) e avisa isso na tela de login.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url, anonKey)
  : null;
