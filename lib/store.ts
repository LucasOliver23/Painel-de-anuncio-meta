// Guarda os dados no navegador (localStorage) quando o Supabase não está configurado.
// Quando o Supabase estiver configurado, os dados passam a ir para as tabelas
// de supabase/schema.sql — o formato é o mesmo.
export function load<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(`painel-meta:${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`painel-meta:${key}`, JSON.stringify(value));
  } catch {
    // Navegador sem espaço ou modo privado: segue sem salvar.
  }
}
