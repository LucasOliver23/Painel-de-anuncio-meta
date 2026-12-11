// Google Ads — validação REAL e rascunho de campanha. Só no servidor
// para a parte que usa token; o rascunho é montado no navegador e NÃO
// publica nada sozinho.
//
// Como funciona, em linguagem simples:
// - Para o painel falar com o Google Ads de verdade, ele precisa de 3
//   coisas, todas só no servidor (variáveis da Vercel / .env.local):
//   1. GOOGLE_ADS_DEVELOPER_TOKEN — o "token de desenvolvedor" da API.
//      É pedido em Google Ads → Ferramentas → Central da API. Conta
//      nova começa em modo de teste e só funciona com conta de teste.
//   2. GOOGLE_ADS_CLIENT_CUSTOMER_ID — o ID da conta de anúncios
//      (só os números, sem traços), visto em ads.google.com no canto
//      superior direito.
//   3. GOOGLE_ADS_ACCESS_TOKEN — a autorização OAuth da conta Google
//      que tem acesso a essa conta de anúncios. O token de desenvolvedor
//      SOZINHO não consegue chamar a API: o Google exige também um
//      usuário autorizado. Sem ele, o painel diz "falta autorizar"
//      e não finge que está conectado.
// - O que é validado: GET /v18/customers/{id} na API do Google Ads.
//   Se voltar 200, a conta existe e o acesso funciona.
// - NADA aqui cria campanha nem gasta dinheiro: só lê o estado da
//   conta. A criação automática de campanha pela API NÃO está ligada
//   nesta etapa — o painel monta um RASCUNHO (títulos, descrições,
//   palavras-chave, orçamento) que o Lucas copia e cria em
//   ads.google.com, ou aprova aqui como rascunho aprovado. Mesmo com
//   o Google conectado, nada sobe sem a aprovação dele.
import type { Produto } from "./types";
import { REGRAS } from "./rules";
import { gerarAnuncioGoogle, validarAnuncioGoogle } from "./anuncio-google";

export const GOOGLE_ADS_API_BASE = "https://googleads.googleapis.com/v18";
export const GOOGLE_ADS_API_VERSAO = "v18";

export type GoogleAdsStatus =
  | "conectada"
  | "sem_token"
  | "sem_conta"
  | "sem_oauth"
  | "token_invalido"
  | "erro";

export interface GoogleAdsStatusResult {
  status: GoogleAdsStatus;
  /** ID da conta de anúncios (só números), quando configurado. */
  customerId?: string;
  /** Nome da conta no Google Ads, quando a API devolve. */
  customerNome?: string;
  /** Mensagem em português simples, pronta para mostrar na tela. */
  mensagem: string;
}

type FetchFn = (url: string, init?: { headers?: Record<string, string> }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

/** Deixa só os números do ID da conta ("123-456-7890" vira "1234567890"). */
export function normalizarCustomerId(customerId: string): string {
  return customerId.replace(/[^0-9]/g, "");
}

export async function validarGoogleAds(opcoes: {
  developerToken?: string;
  customerId?: string;
  accessToken?: string;
  fetchFn?: FetchFn;
}): Promise<GoogleAdsStatusResult> {
  const { accessToken, customerId, developerToken } = opcoes;
  const fetchFn: FetchFn = opcoes.fetchFn ?? ((url, init) => fetch(url, init) as never);

  if (!developerToken) {
    return {
      mensagem:
        "Google Ads não configurado: falta o token de desenvolvedor (GOOGLE_ADS_DEVELOPER_TOKEN). Veja o README: peça o acesso à API em ads.google.com → Ferramentas → Central da API, copie o token e cole só nas variáveis da Vercel, depois faça Redeploy. Enquanto isso, o rascunho da campanha continua funcionando — só não dá para validar a conta de verdade.",
      status: "sem_token",
    };
  }

  if (!customerId) {
    return {
      customerId: undefined,
      mensagem:
        "Token de desenvolvedor configurado, mas falta o ID da conta de anúncios (GOOGLE_ADS_CLIENT_CUSTOMER_ID). É o número que aparece em ads.google.com no canto superior direito (só os números, sem traços). Configure a variável na Vercel e faça Redeploy.",
      status: "sem_conta",
    };
  }

  const idNumeros = normalizarCustomerId(customerId);
  if (!idNumeros) {
    return {
      customerId,
      mensagem:
        "O ID da conta de anúncios (GOOGLE_ADS_CLIENT_CUSTOMER_ID) não tem números válidos. Confira em ads.google.com — é o número do canto superior direito, com ou sem traços.",
      status: "sem_conta",
    };
  }

  if (!accessToken) {
    return {
      customerId: idNumeros,
      mensagem:
        "Falta autorizar a conta Google (GOOGLE_ADS_ACCESS_TOKEN). O token de desenvolvedor sozinho não consegue falar com a API do Google Ads — o Google exige também a autorização de um usuário com acesso a essa conta de anúncios (OAuth). Veja o passo a passo no README. Sem isso, o painel não finge que está conectado — mas o rascunho da campanha continua funcionando.",
      status: "sem_oauth",
    };
  }

  let resposta: Awaited<ReturnType<FetchFn>>;
  try {
    resposta = await fetchFn(`${GOOGLE_ADS_API_BASE}/customers/${idNumeros}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "developer-token": developerToken,
        "login-customer-id": idNumeros,
      },
    });
  } catch {
    return {
      customerId: idNumeros,
      mensagem: "Falha ao falar com o Google Ads. Confira a internet e toque em verificar de novo.",
      status: "erro",
    };
  }

  const dados = (await resposta.json().catch(() => ({}))) as {
    descriptiveName?: string;
    error?: { message?: string; status?: string };
    resourceName?: string;
  };
  if (!resposta.ok) {
    const statusErro = dados.error?.status || "";
    const invalido =
      resposta.status === 401 ||
      resposta.status === 403 ||
      statusErro === "UNAUTHENTICATED" ||
      statusErro === "PERMISSION_DENIED";
    if (invalido) {
      return {
        customerId: idNumeros,
        mensagem:
          "Acesso ao Google Ads inválido ou vencido (o Google devolveu 401/403). Pode ser o token de acesso OAuth vencido ou o token de desenvolvedor sem permissão para essa conta. Gere um token de acesso novo (OAuth) e confira se o usuário autorizado tem acesso à conta em ads.google.com. Tokens de acesso duram pouco — veja o README.",
        status: "token_invalido",
      };
    }
    if (resposta.status === 400 && (dados.error?.message || "").toLowerCase().includes("customer")) {
      return {
        customerId: idNumeros,
        mensagem: `O Google Ads não reconheceu a conta ${idNumeros}. Confira o ID em ads.google.com (canto superior direito) e veja se a conta existe e está ativa.`,
        status: "sem_conta",
      };
    }
    return {
      customerId: idNumeros,
      mensagem: `O Google Ads devolveu um erro (${dados.error?.message || `HTTP ${resposta.status}`}). Tente de novo mais tarde.`,
      status: "erro",
    };
  }

  return {
    customerId: idNumeros,
    customerNome: dados.descriptiveName,
    mensagem: `Google Ads conectado de verdade: conta "${dados.descriptiveName || idNumeros}" validada na API, com token de desenvolvedor e autorização OAuth funcionando. Mesmo assim, nada é criado nem gasto sem a sua aprovação — a campanha só existe como rascunho até você aprovar e criar em ads.google.com.`,
    status: "conectada",
  };
}

// ---------------------------------------------------------------------------
// Rascunho de campanha do Google Ads (Pesquisa) — DRAFT ONLY.
// Monta títulos, descrições, palavras-chave e orçamento a partir do produto
// do Radar. NÃO cria a campanha na API e NÃO gasta dinheiro: o rascunho
// fica salvo para o Lucas copiar e criar em ads.google.com, depois de
// aprovar. Limites do Google Ads: título até 30 caracteres, descrição
// até 90 caracteres.
// ---------------------------------------------------------------------------

export interface GoogleAdsDraft {
  id: string;
  produtoId: string;
  produtoNome: string;
  orcamentoDia: number;
  landingUrl: string;
  titulos: string[];
  descricoes: string[];
  palavrasChave: string[];
  palavrasNegativas?: string[];
  status: "rascunho" | "aprovado";
  gasto: number;
  vendas: number;
  criadaEm: string;
}

/** Monta o rascunho a partir de um produto do Radar. Orçamento padrão: R$ 20/dia (Método de Teste Validado). */
export function montarRascunhoGoogleAds(
  produto: Produto,
  opcoes?: { landingUrl?: string; orcamentoDia?: number; headline?: string; subheadline?: string }
): GoogleAdsDraft {
  const orcamentoDia = opcoes?.orcamentoDia ?? REGRAS.orcamentoDia;
  const anuncio = gerarAnuncioGoogle({
    headline: opcoes?.headline,
    nicho: produto.nicho,
    nome: produto.nome,
    preco: produto.preco,
    subheadline: opcoes?.subheadline,
  });
  return {
    criadaEm: new Date().toLocaleDateString("pt-BR"),
    descricoes: anuncio.descricoes,
    gasto: 0,
    id: `g-${Date.now()}`,
    landingUrl: opcoes?.landingUrl || "",
    orcamentoDia,
    palavrasChave: anuncio.palavrasChave,
    palavrasNegativas: anuncio.palavrasNegativas,
    produtoId: produto.id,
    produtoNome: produto.nome,
    status: "rascunho",
    titulos: anuncio.titulos,
    vendas: 0,
  };
}

/**
 * Corrige rascunho salvo antigo (título com "…", duplicado, keyword solta)
 * sem apagar gasto/vendas/status. Usado ao carregar e ao copiar.
 */
export function sanitizarRascunhoGoogleAds(r: GoogleAdsDraft): GoogleAdsDraft {
  const anuncio = validarAnuncioGoogle(
    {
      descricoes: r.descricoes || [],
      palavrasChave: r.palavrasChave || [],
      palavrasNegativas: r.palavrasNegativas || [],
      titulos: r.titulos || [],
    },
    { nome: r.produtoNome },
  );
  return {
    ...r,
    descricoes: anuncio.descricoes,
    palavrasChave: anuncio.palavrasChave,
    palavrasNegativas: anuncio.palavrasNegativas,
    titulos: anuncio.titulos,
  };
}

/** Texto pronto para copiar e colar na criação da campanha em ads.google.com. */
export function resumoParaCopiar(rascunho: GoogleAdsDraft): string {
  const r = sanitizarRascunhoGoogleAds(rascunho);
  const linhas = [
    `Campanha Google Ads (Pesquisa) — ${r.produtoNome}`,
    `Orçamento: R$ ${r.orcamentoDia}/dia (teste: até 3 dias, no máximo R$ ${r.orcamentoDia * REGRAS.diasMaxTeste})`,
    `Página de destino: ${r.landingUrl || "(colar o link da página de vendas)"}`,
    "",
    "Títulos (até 30 caracteres cada):",
    ...r.titulos.map((t, i) => `${i + 1}. ${t}`),
    "",
    "Descrições (até 90 caracteres cada):",
    ...r.descricoes.map((t, i) => `${i + 1}. ${t}`),
    "",
    "Palavras-chave (correspondência de frase ou exata; evite ampla no teste):",
    ...r.palavrasChave.map((k) => `- "${k}"`),
    "",
    "Palavras-chave negativas sugeridas:",
    ...(r.palavrasNegativas || []).map((k) => `- ${k}`),
    "",
    "Regra: Nível A R$ 25 de fumaça — pausar e conferir política/link/clique/CPC, sem concluir que não vende. Escale só depois da primeira venda validada.",
  ];
  return linhas.join("\n");
}

/** Gasto total anotado nos rascunhos do Google Ads (o que o Lucas digitou na tela Resultados). */
export function gastoGoogle(rascunhos: GoogleAdsDraft[]): number {
  return rascunhos.reduce((s, r) => s + r.gasto, 0);
}

/** Vendas anotadas nos rascunhos do Google Ads. */
export function vendasGoogle(rascunhos: GoogleAdsDraft[]): number {
  return rascunhos.reduce((s, r) => s + r.vendas, 0);
}
