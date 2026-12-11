export type Plataforma = "Kiwify" | "Eduzz" | "Monetizze" | "Kirvano" | "Hotmart" | "Próprio";

export interface Produto {
  id: string;
  nome: string;
  plataforma: Plataforma;
  preco: number;
  comissao: number;
  nicho: string;
  motivo: string;
  exemplo?: boolean;
  link?: string;
}

export type StatusCampanha = "teste" | "lucrando" | "pausada" | "prejuizo";

export interface Criativo {
  id: string;
  nome: string; // A, B ou C
  texto: string;
  gasto: number;
  cliques: number;
  vendas: number;
}

export interface Campanha {
  id: string;
  produtoId: string;
  produtoNome: string;
  orcamentoDia: number;
  status: StatusCampanha;
  aprovada: boolean;
  criadaEm: string;
  criativos: Criativo[];
}

export interface Aprendizado {
  id: string;
  tipo: "acerto" | "erro";
  texto: string;
  data: string;
}

export interface Conexao {
  id: string;
  nome: string;
  descricao: string;
  conectada: boolean;
  conta?: string;
}

export interface AnuncioBiblioteca {
  id: string;
  pagina: string;
  titulo: string;
  texto: string;
  diasNoAr: number;
  plataformas: string[];
  snapshotUrl?: string;
}

export interface AnuncioEncontrado {
  id: string;
  titulo: string;
  pagina: string;
  diasNoAr: number;
  textoOriginal: string;
  versaoMelhorada: string;
  data: string;
}

/** Status REAL da Meta, vindo de /api/meta/status (Graph API, servidor). */
export interface MetaStatusApi {
  status: "conectada" | "token_invalido" | "sem_token" | "sem_conta" | "sem_permissao" | "erro";
  usuarioNome?: string;
  contaId?: string;
  contaNome?: string;
  contaStatus?: string;
  permissoes: string[];
  temAdsRead: boolean;
  temAdsManagement: boolean;
  mensagem: string;
}

/** Status REAL de um webhook, vindo de GET /api/webhooks/<plataforma>. */
export interface WebhookStatusApi {
  plataforma: string;
  status: "aguardando" | "recebendo" | "erro";
  configurado: boolean;
  passoAPasso: string;
  totalVendas: number;
  ultimaVenda: { comissao: number; data: string; produto: string; valor: number } | null;
  webhookUrl: string;
}

/** Venda registrada de verdade por um webhook. */
export interface VendaReal {
  id: string;
  plataforma: string;
  pedidoId: string;
  produto: string;
  valor: number;
  comissao: number;
  data: string;
  evento: string;
  recebidoEm: string;
}

/** Status REAL do Google Ads, vindo de /api/google-ads/status (API do Google Ads, servidor). */
export interface GoogleAdsStatusApi {
  status: "conectada" | "sem_token" | "sem_conta" | "sem_oauth" | "token_invalido" | "erro";
  customerId?: string;
  customerNome?: string;
  mensagem: string;
}

/** Rascunho de campanha do Google Ads (Pesquisa) — DRAFT ONLY.
 * Nunca cria a campanha na API nem gasta dinheiro: fica salvo para
 * copiar e criar em ads.google.com, depois da aprovação do Lucas. */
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

/** Módulo 1 — produto candidato na Mineração (antes de entrar no Radar). */
export interface ProdutoCandidato {
  id: string;
  nome: string;
  nicho: string;
  marketplace: string; // Kiwify/Eduzz/Monetizze/Kirvano/outro
  urlPaginaVendas: string;
  produtor: string;
  preco: string;
  comissaoValor: string;
  comissaoPercentual: string;
  bumpUpsell: string;
  reembolsoPercentual: string;
  taxas: string;
  cpcEstimado: string;
  cvrPercentual: string;
  urlAnuncioBiblioteca: string;
  diasNoAr: string;
  versoesAnunciantes: string;
  regrasProdutor: string;
  podeMeta: boolean;
  podeGoogle: boolean;
  podeTikTok: boolean;
  podeLinkDireto: boolean;
  podeBrandBidding: boolean;
  nichoSensivel: boolean;
  linkTestadoAbreRapido: boolean;
  afiliacaoAprovada: boolean;
  plataformaTeste: "" | "Google Ads" | "Meta Ads" | "TikTok Ads";
  estado: "rascunho" | "em_validação" | "aprovado" | "bloqueado";
  veredito: string;
  atualizadoEm: string;
}
