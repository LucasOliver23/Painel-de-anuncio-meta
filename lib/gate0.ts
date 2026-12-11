// Gate 0 — viabilidade de conta, ANTES da Fase 1/Mineração.
// Aprovado pelo Lucas em 2026-12-11: começar pelo Google Ads, sem apagar
// Meta/TikTok da arquitetura (o tutorial continua valendo para futuros
// usuários). Funções puras, sem API nova e sem segredos: o checklist fica
// salvo neste navegador (localStorage, padrão lib/store.ts).

import type { PlataformaTeste } from "./mineracao";

export type CanalGate0 = PlataformaTeste;
export type EstadoCanalGate0 = "utilizavel" | "bloqueado_rascunho" | "nao_verificado";

export interface ChecklistGate0 {
  contaCriada: boolean;
  identidadePagamento: boolean;
  paginaDominio: boolean;
  pixelTracking: boolean;
  politicaNichoLida: boolean;
}

export type ChecklistsGate0 = Record<CanalGate0, ChecklistGate0>;

export interface InfoCanalGate0 {
  canal: CanalGate0;
  estado: EstadoCanalGate0;
  rotulo: string;
  resumo: string;
  detalhe: string;
  /** Dá para publicar de verdade neste canal hoje, para o Lucas? */
  podePublicarHoje: boolean;
}

export const ITENS_CHECKLIST_GATE0: { chave: keyof ChecklistGate0; rotulo: string; ajuda: string }[] = [
  { chave: "contaCriada", rotulo: "Conta de anúncios criada", ajuda: "Sem conta, não existe onde subir a campanha." },
  { chave: "identidadePagamento", rotulo: "Identidade e pagamento conferidos", ajuda: "Conta restrita ou sem forma de pagamento não veicula — confira antes de montar o teste." },
  { chave: "paginaDominio", rotulo: "Página / domínio próprios prontos", ajuda: "O anúncio precisa cair numa página sua, com conteúdo original — link direto de afiliado é reprovado no Google." },
  { chave: "pixelTracking", rotulo: "Pixel / tracking testado", ajuda: "Sem medir clique e venda, você não sabe se o teste vendeu. Teste o evento antes de gastar." },
  { chave: "politicaNichoLida", rotulo: "Política do nicho lida", ajuda: "Emagrecimento, saúde e renda têm revisão dura. Leia a regra do nicho antes de escrever o anúncio." },
];

const checklistVazio = (): ChecklistGate0 => ({
  contaCriada: false,
  identidadePagamento: false,
  paginaDominio: false,
  pixelTracking: false,
  politicaNichoLida: false,
});

/**
 * Estado inicial honesto para o Lucas: a conta do Google Ads
 * (Transformação Ativa) já foi criada — por isso só esse item vem marcado.
 * O resto ele confere e marca na tela. Nada aqui guarda segredo.
 */
export function checklistsGate0Padrao(): ChecklistsGate0 {
  return {
    "Google Ads": { ...checklistVazio(), contaCriada: true },
    "Meta Ads": checklistVazio(),
    "TikTok Ads": checklistVazio(),
  };
}

/** Estado real de cada canal hoje, em português simples. */
export function infoCanalGate0(canal: CanalGate0): InfoCanalGate0 {
  switch (canal) {
    case "Google Ads":
      return {
        canal,
        estado: "utilizavel",
        rotulo: "✅ Canal utilizável hoje — comece por aqui",
        resumo: "É o canal ativo do ciclo: o tutorial e o módulo completo são construídos primeiro no Google Ads.",
        detalhe: "Conta de anúncios já criada. Publicação continua manual (copiar o rascunho e criar em ads.google.com) enquanto a API não estiver aprovada — o painel não publica nem gasta sozinho.",
        podePublicarHoje: true,
      };
    case "Meta Ads":
      return {
        canal,
        estado: "bloqueado_rascunho",
        rotulo: "⛔ Bloqueado para você hoje — só rascunho",
        resumo: "Suas contas da Meta estão permanentemente desabilitadas e o perfil tem restrição ativa para anunciar.",
        detalhe: "Nada da Meta foi apagado: código, telas e tutorial ficam preservados para futuros usuários e para quando houver conta de parceiro/agência. Até lá, escolher Meta aqui é só rascunho/estudo — não promete publicação.",
        podePublicarHoje: false,
      };
    case "TikTok Ads":
      return {
        canal,
        estado: "nao_verificado",
        rotulo: "⏳ Não verificado — ainda não é canal pronto",
        resumo: "Não há conta/estrutura do TikTok Ads confirmada para você neste painel.",
        detalhe: "Trate como não verificado: só vira canal de teste depois de confirmar a conta, o pagamento e a política do nicho. O tutorial continua na arquitetura para futuros usuários.",
        podePublicarHoje: false,
      };
  }
}

export interface AvisoGate0 {
  nivel: "ok" | "aviso" | "bloqueado";
  titulo: string;
  texto: string;
  podePublicarHoje: boolean;
}

/**
 * Aviso honesto ao escolher o canal do ciclo na Mineração.
 * Não bloqueia o cadastro (tutorial continua), mas não promete publicação
 * em canal bloqueado/não verificado.
 */
export function avisoGate0(canal: CanalGate0 | "" | undefined): AvisoGate0 | null {
  if (!canal) return null;
  const info = infoCanalGate0(canal);
  if (info.estado === "utilizavel") {
    return {
      nivel: "ok",
      titulo: "Gate 0: Google Ads é o canal ativo deste ciclo ✅",
      texto: "Canal utilizável hoje. Confira o checklist do Gate 0 acima e siga para a Mineração — publicação continua manual, com sua aprovação.",
      podePublicarHoje: true,
    };
  }
  if (info.estado === "bloqueado_rascunho") {
    return {
      nivel: "bloqueado",
      titulo: "Gate 0: Meta Ads está bloqueado para você hoje ⛔",
      texto: "Você pode cadastrar e estudar o produto (o tutorial continua), mas isto fica só como rascunho: suas contas da Meta estão permanentemente desabilitadas. Para publicar de verdade neste ciclo, escolha Google Ads — ou aguarde uma conta de parceiro/agência.",
      podePublicarHoje: false,
    };
  }
  return {
    nivel: "aviso",
    titulo: "Gate 0: TikTok Ads ainda não foi verificado ⏳",
    texto: "Você pode cadastrar e estudar o produto, mas não trate o TikTok como canal pronto: falta confirmar conta, pagamento e política do nicho. Para publicar de verdade neste ciclo, escolha Google Ads.",
    podePublicarHoje: false,
  };
}

export function progressoGate0(checklist: ChecklistGate0): { feitos: number; total: number; completo: boolean } {
  const total = ITENS_CHECKLIST_GATE0.length;
  const feitos = ITENS_CHECKLIST_GATE0.filter((i) => checklist[i.chave]).length;
  return { feitos, total, completo: feitos === total };
}

/** Rótulo curto do canal no Gate 0, juntando estado real + checklist. */
export function rotuloGate0(canal: CanalGate0, checklist: ChecklistGate0): string {
  const info = infoCanalGate0(canal);
  const p = progressoGate0(checklist);
  return `${info.rotulo} · checklist ${p.feitos}/${p.total}${p.completo ? " (completo)" : ""}`;
}

/** Normaliza o que vier do localStorage (versões antigas podem não ter tudo). */
export function normalizarChecklistsGate0(bruto: unknown): ChecklistsGate0 {
  const padrao = checklistsGate0Padrao();
  if (!bruto || typeof bruto !== "object") return padrao;
  const fonte = bruto as Partial<Record<CanalGate0, Partial<ChecklistGate0>>>;
  const canais: CanalGate0[] = ["Google Ads", "Meta Ads", "TikTok Ads"];
  for (const canal of canais) {
    const salvo = fonte[canal];
    if (salvo && typeof salvo === "object") {
      for (const item of ITENS_CHECKLIST_GATE0) {
        if (typeof salvo[item.chave] === "boolean") padrao[canal][item.chave] = salvo[item.chave] as boolean;
      }
    }
  }
  return padrao;
}
