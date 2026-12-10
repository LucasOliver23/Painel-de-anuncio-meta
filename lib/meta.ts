// Validação REAL do token da Meta (Graph API) — só no servidor.
// O token (META_ADS_TOKEN) nunca vai para o navegador, o código ou o GitHub.
// A rota /api/meta/status é quem chama esta função; o navegador só recebe o
// resultado (conectada / inválida / faltando), nunca o token.
//
// O que é validado:
// 1. GET /me — o token é válido e pertence a quem? (nome do usuário/app)
// 2. GET /me/permissions — quais permissões foram concedidas (ads_read,
//    ads_management). Sem ads_management não dá para criar campanha.
// 3. Se META_ADS_ACCOUNT_ID estiver configurado: GET /act_<id> — a conta de
//    anúncios existe, qual o nome e o status dela.
//
// Nada aqui cria campanha nem gasta dinheiro: só lê o estado da conta.
export const VERSAO_GRAPH = "v21.0";
export const GRAPH_BASE = `https://graph.facebook.com/${VERSAO_GRAPH}`;

export type MetaStatus = "conectada" | "token_invalido" | "sem_token" | "sem_conta" | "sem_permissao" | "erro";

export interface MetaStatusResult {
  status: MetaStatus;
  /** Nome de quem o token pertence (usuário ou app), quando a Meta devolve. */
  usuarioNome?: string;
  contaId?: string;
  contaNome?: string;
  contaStatus?: string;
  permissoes: string[];
  temAdsRead: boolean;
  temAdsManagement: boolean;
  /** Mensagem em português simples, pronta para mostrar na tela. */
  mensagem: string;
}

type FetchFn = (url: string, init?: { headers?: Record<string, string> }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

function graphFetch(fetchFn: FetchFn, token: string, caminho: string) {
  return fetchFn(`${GRAPH_BASE}${caminho}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function validarMetaToken(opcoes: {
  token?: string;
  accountId?: string;
  fetchFn?: FetchFn;
}): Promise<MetaStatusResult> {
  const { accountId, token } = opcoes;
  const fetchFn: FetchFn = opcoes.fetchFn ?? ((url, init) => fetch(url, init) as never);

  if (!token) {
    return {
      mensagem:
        "Meta não configurada: falta o token (META_ADS_TOKEN). Veja o README: crie o app no Meta for Developers, gere o token e cole só nas variáveis da Vercel, depois faça Redeploy. Enquanto isso, as campanhas ficam salvas como teste e não sobem.",
      permissoes: [],
      status: "sem_token",
      temAdsManagement: false,
      temAdsRead: false,
    };
  }

  let eu: Response | Awaited<ReturnType<FetchFn>>;
  try {
    eu = await graphFetch(fetchFn, token, "/me?fields=id,name");
  } catch {
    return {
      mensagem: "Falha ao falar com a Meta. Confira a internet e toque em verificar de novo.",
      permissoes: [],
      status: "erro",
      temAdsManagement: false,
      temAdsRead: false,
    };
  }
  const euData = (await eu.json().catch(() => ({}))) as { error?: { code?: number; message?: string }; name?: string };
  if (!eu.ok) {
    const invalido = eu.status === 401 || eu.status === 403 || euData.error?.code === 190;
    return {
      mensagem: invalido
        ? "Token da Meta inválido ou vencido. Gere um token novo no Meta for Developers, troque o META_ADS_TOKEN na Vercel e faça Redeploy. Tokens curtos duram horas; o de longa duração dura cerca de 60 dias."
        : `A Meta devolveu um erro (${euData.error?.message || `HTTP ${eu.status}`}). Tente de novo mais tarde.`,
      permissoes: [],
      status: invalido ? "token_invalido" : "erro",
      temAdsManagement: false,
      temAdsRead: false,
    };
  }

  // Permissões concedidas (não é erro se falhar: só fica sem a lista).
  let permissoes: string[] = [];
  try {
    const p = await graphFetch(fetchFn, token, "/me/permissions");
    const pData = (await p.json().catch(() => ({}))) as { data?: { permission?: string; status?: string }[] };
    if (p.ok && Array.isArray(pData.data)) {
      permissoes = pData.data.filter((x) => x.status === "granted" && x.permission).map((x) => x.permission as string);
    }
  } catch {
    permissoes = [];
  }
  const temAdsRead = permissoes.includes("ads_read");
  const temAdsManagement = permissoes.includes("ads_management");

  if (!accountId) {
    return {
      mensagem: `Token válido (${euData.name || "usuário da Meta"}), mas falta a conta de anúncios (META_ADS_ACCOUNT_ID). Sem ela, o painel sabe que o token funciona, mas não sabe de qual conta subir a campanha. Configure a variável na Vercel e faça Redeploy.`,
      permissoes,
      status: "sem_conta",
      temAdsManagement,
      temAdsRead,
      usuarioNome: euData.name,
    };
  }

  const contaId = accountId.replace(/^act_/, "");
  let conta: Awaited<ReturnType<FetchFn>>;
  try {
    conta = await graphFetch(fetchFn, token, `/act_${contaId}?fields=id,name,account_status`);
  } catch {
    return {
      mensagem: "Token válido, mas falhou ao falar com a Meta para ler a conta de anúncios. Tente de novo.",
      permissoes,
      status: "erro",
      temAdsManagement,
      temAdsRead,
      usuarioNome: euData.name,
    };
  }
  const contaData = (await conta.json().catch(() => ({}))) as {
    account_status?: number;
    error?: { message?: string };
    id?: string;
    name?: string;
  };
  if (!conta.ok) {
    return {
      mensagem: `Token válido, mas a conta de anúncios act_${contaId} não foi encontrada ou o token não tem acesso a ela (${contaData.error?.message || `HTTP ${conta.status}`}). Confira o ID em business.facebook.com → Configurações do negócio → Contas de anúncios, e veja se o usuário do token tem acesso a essa conta.`,
      permissoes,
      status: "sem_conta",
      temAdsManagement,
      temAdsRead,
      usuarioNome: euData.name,
    };
  }

  const contaAtiva = contaData.account_status === 1;
  return {
    contaId: contaData.id || `act_${contaId}`,
    contaNome: contaData.name,
    contaStatus: contaAtiva ? "ativa" : `status ${contaData.account_status ?? "desconhecido"} (1 = ativa)`,
    mensagem: contaAtiva
      ? temAdsManagement
        ? `Meta conectada de verdade: conta "${contaData.name || contaId}" ativa, token válido e com permissão para criar campanhas (ads_management).`
        : `Token válido e conta "${contaData.name || contaId}" ativa, mas falta a permissão ads_management — sem ela, o painel só lê dados e não consegue criar campanha. Gere um token novo com ads_read e ads_management.`
      : `A conta de anúncios "${contaData.name || contaId}" foi encontrada, mas não está ativa (status ${contaData.account_status}). Resolva a conta no Gerenciador de Negócios antes de subir campanha.`,
    permissoes,
    status: contaAtiva && temAdsManagement ? "conectada" : contaAtiva ? "sem_permissao" : "sem_conta",
    temAdsManagement,
    temAdsRead,
    usuarioNome: euData.name,
  };
}
