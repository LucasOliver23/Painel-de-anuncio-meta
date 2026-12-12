"use client";

import { useEffect, useMemo, useState } from "react";
import { gastoGoogle, montarRascunhoGoogleAds, resumoParaCopiar, sanitizarRascunhoGoogleAds, vendasGoogle } from "../lib/google-ads";
import { formatarAnuncioGoogle, validarTextoIaGoogle } from "../lib/anuncio-google";
import { REGRAS, custoPorVenda, devePausarCriativo, gastoMaxTeste, lucro, podeEscalar, roas } from "../lib/rules";
import { APRENDIZADOS_EXEMPLO, CONEXOES_INICIAIS, PRODUTOS_EXEMPLO } from "../lib/seed";
import { calcularViabilidade, podeAvancarMineracao } from "../lib/mineracao";
import { contemPromessaTesteGratuito, faqParaTexto, parseNumero, sanitizarPaginaPresell, sanitizarUrl, selecionarPaginaSalva, slugify, textoParaFaq, type PaginaPresell } from "../lib/presell";
import { ITENS_CHECKLIST_GATE0, avisoGate0, checklistsGate0Padrao, infoCanalGate0, normalizarChecklistsGate0, progressoGate0, type CanalGate0, type ChecklistsGate0 } from "../lib/gate0";
import { load, save } from "../lib/store";
import { formularioTemConteudo, removerPorId, removerPorSlug, selecaoAposExcluir } from "../lib/exclusao";
import { supabase, supabaseConfigured } from "../lib/supabase";
import type { AnuncioBiblioteca, AnuncioEncontrado, Aprendizado, Campanha, Conexao, GoogleAdsDraft, GoogleAdsStatusApi, MetaStatusApi, Produto, ProdutoCandidato, VendaReal, WebhookStatusApi } from "../lib/types";

type Aba = "inicio" | "mineracao" | "radar" | "pagina" | "achar" | "aprovar" | "resultados" | "metodo" | "conexoes" | "google-ads" | "primeiro-teste";
const ABAS: { id: Aba; nome: string }[] = [
  { id: "inicio", nome: "Início" },
  { id: "mineracao", nome: "Mineração" },
  { id: "radar", nome: "Radar" },
  { id: "pagina", nome: "Página própria" },
  { id: "achar", nome: "Achar anúncio" },
  { id: "aprovar", nome: "Aprovar" },
  { id: "resultados", nome: "Resultados" },
  { id: "metodo", nome: "Método" },
  { id: "conexoes", nome: "Conexões" },
  { id: "google-ads", nome: "Google Ads" },
  { id: "primeiro-teste", nome: "Primeiro teste" },
];

const BRL = (v: number) => v.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });

const numeroBR = (v: string): number | undefined => parseNumero(v);

const CANDIDATO_VAZIO: ProdutoCandidato = {
  id: "", nome: "", nicho: "", marketplace: "Kiwify", urlPaginaVendas: "", produtor: "",
  preco: "", comissaoValor: "", comissaoPercentual: "", bumpUpsell: "", reembolsoPercentual: "10",
  taxas: "", cpcEstimado: "", cvrPercentual: "1", urlAnuncioBiblioteca: "", diasNoAr: "",
  versoesAnunciantes: "", regrasProdutor: "", podeMeta: false, podeGoogle: false, podeTikTok: false,
  podeLinkDireto: false, podeBrandBidding: false, nichoSensivel: false, linkTestadoAbreRapido: false,
  afiliacaoAprovada: false, plataformaTeste: "Google Ads", estado: "rascunho", veredito: "Falta validar", atualizadoEm: "",
};

function Campo(props: { label: string; ajuda?: string; value: string; onChange: (v: string) => void; placeholder?: string; inputMode?: "decimal" | "numeric" | "text" }) {
  return (
    <div>
      <label className="mt-3 block text-sm text-slate-300">{props.label}</label>
      {props.ajuda && <p className="text-xs text-slate-400">{props.ajuda}</p>}
      <input value={props.value} onChange={(e) => props.onChange(e.target.value)} placeholder={props.placeholder} inputMode={props.inputMode || "text"} className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" />
    </div>
  );
}
function Check(props: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="mt-2 flex items-start gap-2 text-sm text-slate-200">
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} className="mt-1" />
      <span>{props.label}</span>
    </label>
  );
}

export default function Page() {
  const [usuario, setUsuario] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("inicio");
  const [produtos, setProdutos] = useState<Produto[]>(() => load("produtos", PRODUTOS_EXEMPLO));
  const [campanhas, setCampanhas] = useState<Campanha[]>(() => load("campanhas", []));
  const [aprendizados, setAprendizados] = useState<Aprendizado[]>(() => load("aprendizados", APRENDIZADOS_EXEMPLO));
  const [conexoes] = useState<Conexao[]>(() => load("conexoes", CONEXOES_INICIAIS));
  const [produtoSel, setProdutoSel] = useState<Produto | null>(null);
  const [novoNome, setNovoNome] = useState("");
  const [novoPreco, setNovoPreco] = useState("");
  const [novaComissao, setNovaComissao] = useState("");
  const [novoLink, setNovoLink] = useState("");
  const [novoNicho, setNovoNicho] = useState("Emagrecimento");
  const [orcamento, setOrcamento] = useState<number>(REGRAS.orcamentoDia);
  const [mensagem, setMensagem] = useState("");
  const [iaTexto, setIaTexto] = useState("");
  const [carregandoIa, setCarregandoIa] = useState(false);
  const [anuncioTexto, setAnuncioTexto] = useState("");
  const [anuncioPagina, setAnuncioPagina] = useState("");
  const [anuncioDias, setAnuncioDias] = useState(30);
  const [anunciosSalvos, setAnunciosSalvos] = useState<AnuncioEncontrado[]>(() => load("anuncios", []));
  const [produtoBuscaId, setProdutoBuscaId] = useState<string>("");
  const [termoBusca, setTermoBusca] = useState("");
  const [anunciosBib, setAnunciosBib] = useState<AnuncioBiblioteca[]>([]);
  const [buscandoBib, setBuscandoBib] = useState(false);
  const [erroBib, setErroBib] = useState("");
  const [avisoBib, setAvisoBib] = useState("");
  // Status REAL, vindo do servidor — nada aqui é "exemplo": a Meta é
  // validada na Graph API e cada plataforma só conta como conectada depois
  // que uma venda chega de verdade pelo webhook.
  const [metaStatus, setMetaStatus] = useState<MetaStatusApi | null>(null);
  const [webhookStatus, setWebhookStatus] = useState<Record<string, WebhookStatusApi>>({});
  const [vendasReais, setVendasReais] = useState<VendaReal[]>([]);
  const [vendasPersistindo, setVendasPersistindo] = useState(false);
  const [carregandoStatus, setCarregandoStatus] = useState(false);
  // Google Ads — seção nova, separada da Meta. A Meta continua guardada
  // para depois: nada dela foi mudado.
  const [googleStatus, setGoogleStatus] = useState<GoogleAdsStatusApi | null>(null);
  const [rascunhosGoogle, setRascunhosGoogle] = useState<GoogleAdsDraft[]>(() => load<GoogleAdsDraft[]>("rascunhosGoogle", []).map(sanitizarRascunhoGoogleAds));
  const [googleProdutoId, setGoogleProdutoId] = useState<string>("");
  const [googleLandingUrl, setGoogleLandingUrl] = useState("");
  const [googleOrcamento, setGoogleOrcamento] = useState<number>(REGRAS.orcamentoDia);
  // Módulo 1 — Mineração: candidato em edição + lista salva no navegador.
  const [candidato, setCandidato] = useState<ProdutoCandidato>(() => load("mineracaoRascunho", CANDIDATO_VAZIO));
  const [candidatos, setCandidatos] = useState<ProdutoCandidato[]>(() => load("mineracaoCandidatos", []));
  // Gate 0 — viabilidade de conta antes da Mineração (checklist salvo neste navegador).
  // Módulo 2 — Página própria (presell) para Google Ads.
  // Formulário do gerador PERSISTE no navegador: antes ele voltava vazio ao
  // reabrir o painel, o checkout sumia, "Gerar" falhava no servidor e a
  // página velha continuava no ar sem o Lucas perceber o erro.
  const [presellFormSalvo] = useState(() => load("presellForm", { produtoId: "", nome: "", nicho: "", preco: "", urlOriginal: "", checkout: "", checkout2: "", plano2Nome: "", plano2Preco: "", plano2Parcelamento: "", slug: "", regras: "" }));
  const [presellProdutoId, setPresellProdutoId] = useState(presellFormSalvo.produtoId || "");
  const [presellNome, setPresellNome] = useState(presellFormSalvo.nome || "");
  const [presellNicho, setPresellNicho] = useState(presellFormSalvo.nicho || "");
  const [presellPreco, setPresellPreco] = useState(presellFormSalvo.preco || "");
  const [presellUrlOriginal, setPresellUrlOriginal] = useState(presellFormSalvo.urlOriginal || "");
  const [presellCheckout, setPresellCheckout] = useState(presellFormSalvo.checkout || "");
  const [presellCheckout2, setPresellCheckout2] = useState(presellFormSalvo.checkout2 || "");
  const [presellPlano2Nome, setPresellPlano2Nome] = useState(presellFormSalvo.plano2Nome || "");
  const [presellPlano2Preco, setPresellPlano2Preco] = useState(presellFormSalvo.plano2Preco || "");
  const [presellPlano2Parcelamento, setPresellPlano2Parcelamento] = useState(presellFormSalvo.plano2Parcelamento || "");
  const [presellSlug, setPresellSlug] = useState(presellFormSalvo.slug || "");
  const [presellRegras, setPresellRegras] = useState(presellFormSalvo.regras || "");
  const [paginaGerada, setPaginaGerada] = useState<PaginaPresell | null>(() => {
    const salva = load<PaginaPresell | null>("paginaGerada", null);
    return salva ? sanitizarPaginaPresell(salva) : null;
  });
  const [presellAviso, setPresellAviso] = useState("");
  const [gerandoPagina, setGerandoPagina] = useState(false);
  const [editHeadline, setEditHeadline] = useState(() => paginaGerada?.conteudo?.headline || "");
  const [editSubheadline, setEditSubheadline] = useState(() => paginaGerada?.conteudo?.subheadline || "");
  const [editBeneficios, setEditBeneficios] = useState(() => (paginaGerada?.conteudo?.beneficios || []).map((b) => `${b.titulo} | ${b.descricao}`).join("\n"));
  const [editFaq, setEditFaq] = useState(() => faqParaTexto(paginaGerada?.conteudo?.faq || []));
  const [editPreco, setEditPreco] = useState(() => (paginaGerada ? String(paginaGerada.preco).replace(".", ",") : ""));
  const [editCheckout, setEditCheckout] = useState(() => paginaGerada?.checkoutUrl || "");
  const [paginasSalvas, setPaginasSalvas] = useState<PaginaPresell[]>([]);
  const [gate0, setGate0] = useState<ChecklistsGate0>(() => normalizarChecklistsGate0(load("gate0Checklists", checklistsGate0Padrao())));

  useEffect(() => { save("produtos", produtos); }, [produtos]);
  useEffect(() => { save("campanhas", campanhas); }, [campanhas]);
  useEffect(() => { save("aprendizados", aprendizados); }, [aprendizados]);
  useEffect(() => { save("conexoes", conexoes); }, [conexoes]);
  useEffect(() => { save("anuncios", anunciosSalvos); }, [anunciosSalvos]);
  useEffect(() => { save("rascunhosGoogle", rascunhosGoogle); }, [rascunhosGoogle]);
  useEffect(() => { save("mineracaoRascunho", candidato); }, [candidato]);
  useEffect(() => { save("mineracaoCandidatos", candidatos); }, [candidatos]);
  useEffect(() => { save("gate0Checklists", gate0); }, [gate0]);
  useEffect(() => { save("paginaGerada", paginaGerada); }, [paginaGerada]);
  useEffect(() => {
    save("presellForm", { produtoId: presellProdutoId, nome: presellNome, nicho: presellNicho, preco: presellPreco, urlOriginal: presellUrlOriginal, checkout: presellCheckout, checkout2: presellCheckout2, plano2Nome: presellPlano2Nome, plano2Preco: presellPlano2Preco, plano2Parcelamento: presellPlano2Parcelamento, slug: presellSlug, regras: presellRegras });
  }, [presellProdutoId, presellNome, presellNicho, presellPreco, presellUrlOriginal, presellCheckout, presellCheckout2, presellPlano2Nome, presellPlano2Preco, presellPlano2Parcelamento, presellSlug, presellRegras]);
  useEffect(() => {
    setUsuario(load("usuario", null));
    if (supabase) supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setUsuario(data.user.email);
    });
  }, []);

  async function verificarConexoes() {
    setCarregandoStatus(true);
    try {
      const m = await fetch("/api/meta/status").then((r) => r.json()).catch(() => null);
      if (m) setMetaStatus(m as MetaStatusApi);
      const g = await fetch("/api/google-ads/status").then((r) => r.json()).catch(() => null);
      if (g) setGoogleStatus(g as GoogleAdsStatusApi);
      const plats = ["kiwify", "eduzz", "monetizze", "kirvano"];
      const novo: Record<string, WebhookStatusApi> = {};
      for (const p of plats) {
        const d = await fetch(`/api/webhooks/${p}`).then((r) => r.json()).catch(() => null);
        if (d && d.plataforma) novo[p] = d as WebhookStatusApi;
      }
      setWebhookStatus(novo);
      const v = await fetch(`/api/vendas?gasto=${totais.gasto}`).then((r) => r.json()).catch(() => null);
      if (v) { setVendasReais(v.vendas || []); setVendasPersistindo(Boolean(v.persistindo)); }
    } catch { /* mantém o último status conhecido */ }
    setCarregandoStatus(false);
  }

  // Lista de páginas próprias salvas no servidor (Supabase/memória).
  useEffect(() => {
    if (aba === "pagina") void carregarPaginasSalvas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aba]);

  // Verifica de verdade sempre que abre Conexões, Resultados, Google Ads ou Primeiro teste.
  useEffect(() => {
    if (aba === "conexoes" || aba === "resultados" || aba === "primeiro-teste" || aba === "aprovar" || aba === "google-ads") void verificarConexoes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aba]);

  const totais = useMemo(() => {
    let gasto = 0, receita = 0, vendas = 0;
    for (const c of campanhas) for (const cr of c.criativos) {
      gasto += cr.gasto; vendas += cr.vendas;
      receita += cr.vendas * (produtos.find((p) => p.id === c.produtoId)?.comissao ?? 0);
    }
    // Google Ads: o gasto e as vendas anotados nos rascunhos do Google
    // entram no mesmo total — o lucro real é comissões − (gasto Meta + gasto Google).
    gasto += gastoGoogle(rascunhosGoogle);
    vendas += vendasGoogle(rascunhosGoogle);
    receita += rascunhosGoogle.reduce((s, r) => s + r.vendas * (produtos.find((p) => p.id === r.produtoId)?.comissao ?? 0), 0);
    return { gasto, lucro: lucro(receita, gasto), receita, roas: roas(receita, gasto), vendas };
  }, [campanhas, produtos, rascunhosGoogle]);

  const entrarLocal = (nome: string) => { setUsuario(nome || "Lucas"); save("usuario", nome || "Lucas"); };
  const sair = () => { setUsuario(null); save("usuario", null); };

  // --- Excluir rascunhos/produtos salvos (sempre com confirmação) ---
  // Excluir aqui tira o item deste painel (navegador/Supabase das páginas).
  // NÃO apaga campanha criada em ads.google.com, produto no marketplace,
  // venda de webhook, configurações, Gate 0, conexões nem chaves.
  const confirmarExcluir = (texto: string) => window.confirm(texto);
  function confirmarExcluirTodos(quantidade: number, oQue: string): boolean {
    if (!window.confirm(`Excluir TODOS os ${quantidade} ${oQue}?\n\nIsso apaga a lista inteira deste painel e não tem desfazer. Configurações, Gate 0, conexões e páginas publicadas NÃO são apagados por este botão.`)) return false;
    return window.confirm(`Tem certeza mesmo? São ${quantidade} ${oQue} de uma vez.`);
  }
  function excluirProduto(prod: Produto) {
    if (!confirmarExcluir(`Excluir o produto "${prod.nome}" do Radar?\n\nEle sai da lista deste painel (inclusive se for produto de exemplo) e não volta ao recarregar. Rascunhos já montados com ele continuam salvos até você excluir cada um.`)) return;
    const lista = removerPorId(produtos, prod.id); setProdutos(lista); save("produtos", lista);
    if (produtoSel?.id === prod.id) setProdutoSel(null);
    setGoogleProdutoId((id) => selecaoAposExcluir(id, prod.id));
    setPresellProdutoId((id) => selecaoAposExcluir(id, prod.id));
    setProdutoBuscaId((id) => selecaoAposExcluir(id, prod.id));
    setMensagem(`Produto excluído do Radar: ${prod.nome}.`);
  }
  function excluirTodosProdutos() {
    if (produtos.length === 0 || !confirmarExcluirTodos(produtos.length, "produtos do Radar")) return;
    setProdutos([]); save("produtos", []);
    setProdutoSel(null); setGoogleProdutoId(""); setPresellProdutoId(""); setProdutoBuscaId("");
    setMensagem("Todos os produtos do Radar foram excluídos deste painel. Você pode minerar/adicionar produtos de novo quando quiser.");
  }
  function excluirCandidato(c: ProdutoCandidato) {
    if (!confirmarExcluir(`Excluir o candidato "${c.nome || "(sem nome)"}" da Mineração?\n\nEle sai da lista salva neste navegador e não volta ao recarregar.`)) return;
    const lista = removerPorId(candidatos, c.id); setCandidatos(lista); save("mineracaoCandidatos", lista);
    setMensagem(`Candidato excluído da Mineração: ${c.nome || "(sem nome)"}.`);
  }
  function excluirTodosCandidatos() {
    if (candidatos.length === 0 || !confirmarExcluirTodos(candidatos.length, "candidatos da Mineração")) return;
    setCandidatos([]); save("mineracaoCandidatos", []);
    setMensagem("Todos os candidatos da Mineração foram excluídos. O formulário atual e o Gate 0 continuam como estavam.");
  }
  function limparFormularioMineracao() {
    const temConteudo = formularioTemConteudo([candidato.nome, candidato.nicho, candidato.urlPaginaVendas, candidato.produtor, candidato.preco, candidato.comissaoValor, candidato.comissaoPercentual, candidato.cpcEstimado, candidato.regrasProdutor]);
    if (temConteudo && !confirmarExcluir("Limpar o formulário da Mineração?\n\nOs campos preenchidos (rascunho atual) serão apagados. Os candidatos já salvos na lista abaixo continuam.")) return;
    setCandidato(CANDIDATO_VAZIO); save("mineracaoRascunho", CANDIDATO_VAZIO);
    setMensagem("Formulário da Mineração limpo. Pronto para minerar outro produto.");
  }
  function excluirCampanha(c: Campanha) {
    if (!confirmarExcluir(`Excluir a campanha/teste "${c.produtoNome}" (${c.criadaEm})?\n\nEla sai do painel e os gasto/vendas anotados nela saem dos totais. Isso NÃO pausa nem apaga campanha criada no Gerenciador de Anúncios.`)) return;
    const lista = removerPorId(campanhas, c.id); setCampanhas(lista); save("campanhas", lista);
    setMensagem(`Campanha/teste excluída do painel: ${c.produtoNome}.`);
  }
  function excluirTodasCampanhas() {
    if (campanhas.length === 0 || !confirmarExcluirTodos(campanhas.length, "campanhas/testes salvos")) return;
    setCampanhas([]); save("campanhas", []);
    setMensagem("Todas as campanhas/testes salvos foram excluídos do painel. Nada foi mexido no Gerenciador de Anúncios.");
  }
  function excluirRascunhoGoogle(r: GoogleAdsDraft) {
    if (!confirmarExcluir(`Excluir o rascunho do Google Ads de "${r.produtoNome}" (${r.criadaEm})?\n\nEle sai do painel e o gasto/vendas anotados nele saem dos totais. Isso NÃO apaga campanha criada em ads.google.com.`)) return;
    const lista = removerPorId(rascunhosGoogle, r.id); setRascunhosGoogle(lista); save("rascunhosGoogle", lista);
    setMensagem(`Rascunho do Google Ads excluído: ${r.produtoNome}.`);
  }
  function excluirTodosRascunhosGoogle() {
    if (rascunhosGoogle.length === 0 || !confirmarExcluirTodos(rascunhosGoogle.length, "rascunhos do Google Ads")) return;
    setRascunhosGoogle([]); save("rascunhosGoogle", []);
    setMensagem("Todos os rascunhos do Google Ads foram excluídos do painel. Nada foi mexido em ads.google.com.");
  }
  function excluirAprendizado(a: Aprendizado) {
    if (!confirmarExcluir("Excluir esta anotação do diário de aprendizado?\n\nEla sai do painel e não volta ao recarregar.")) return;
    const lista = removerPorId(aprendizados, a.id); setAprendizados(lista); save("aprendizados", lista);
    setMensagem("Anotação do diário excluída.");
  }
  function excluirTodosAprendizados() {
    if (aprendizados.length === 0 || !confirmarExcluirTodos(aprendizados.length, "anotações do diário")) return;
    setAprendizados([]); save("aprendizados", []);
    setMensagem("Diário de aprendizado limpo.");
  }
  function excluirAnuncioSalvo(a: AnuncioEncontrado) {
    if (!confirmarExcluir(`Excluir o anúncio analisado "${a.titulo}" (${a.data})?\n\nEle sai da lista salva neste navegador.`)) return;
    const lista = removerPorId(anunciosSalvos, a.id); setAnunciosSalvos(lista); save("anuncios", lista);
    setMensagem("Anúncio analisado excluído.");
  }
  function excluirTodosAnunciosSalvos() {
    if (anunciosSalvos.length === 0 || !confirmarExcluirTodos(anunciosSalvos.length, "anúncios analisados")) return;
    setAnunciosSalvos([]); save("anuncios", []);
    setMensagem("Todos os anúncios analisados foram excluídos.");
  }
  async function carregarPaginasSalvas() {
    try {
      const d = await fetch("/api/gerar-pagina").then((r) => r.json()).catch(() => null);
      if (d && Array.isArray(d.paginas)) {
        const lista = (d.paginas as PaginaPresell[]).map(sanitizarPaginaPresell);
        setPaginasSalvas(lista);
        // Editor Rápido sempre acessível: ao abrir a aba, carrega do servidor
        // a página do produto/slug do formulário (ou a mais recente) — não
        // depende mais de gerar na sessão nem do localStorage deste navegador.
        if (!paginaGerada && lista.length > 0) {
          const escolhida = selecionarPaginaSalva(lista, presellSlug, presellNome) || lista[0];
          abrirPaginaSalva(escolhida, false);
        }
      }
    } catch { /* mantém a lista atual */ }
  }
  // Abre uma página já salva no Editor Rápido e preenche o formulário
  // (inclusive o checkout, que antes sumia e fazia o "Gerar" falhar).
  function abrirPaginaSalva(pg: PaginaPresell, avisar = true) {
    const pagina = sanitizarPaginaPresell(pg);
    setPresellNome(pagina.produto); setPresellNicho(pagina.nicho);
    setPresellPreco(String(pagina.preco).replace(".", ","));
    setPresellUrlOriginal(pagina.urlOriginal || "");
    setPresellCheckout(pagina.checkoutUrl || "");
    const plano2Salvo = (pagina.conteudo.planos || []).find((pl) => !pl.destaque);
    if (plano2Salvo) {
      setPresellCheckout2(plano2Salvo.checkout_url || "");
      setPresellPlano2Nome(plano2Salvo.nome);
      setPresellPlano2Preco(String(plano2Salvo.preco).replace(".", ","));
      setPresellPlano2Parcelamento(plano2Salvo.parcelamento || "");
    }
    setPresellSlug(pagina.slug);
    if (pagina.regrasProdutor) setPresellRegras(pagina.regrasProdutor);
    aplicarPaginaGerada(pagina);
    if (avisar) setMensagem(`Página /p/${pagina.slug} aberta no Editor Rápido abaixo. Ajuste e salve, ou clique em Gerar para a IA recriar a página já corrigida.`);
  }
  async function excluirPaginaPropria(slug: string, nomeProduto: string) {
    if (!window.confirm(`Excluir a página publicada /p/${slug} (${nomeProduto})?\n\nATENÇÃO: a página sai do ar de verdade (Supabase/memória). Se algum anúncio no Google Ads aponta para essa URL, ele vai cair em página não encontrada — pause o anúncio ou troque a URL final antes.\n\nNão tem desfazer.`)) return;
    if (!window.confirm(`Tem certeza mesmo? A URL /p/${slug} vai parar de abrir.`)) return;
    try {
      const r = await fetch(`/api/gerar-pagina?slug=${encodeURIComponent(slug)}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setPresellAviso(d.error || "Não consegui excluir a página. Nada foi excluído."); return; }
      setPaginasSalvas((lista) => removerPorSlug(lista, slug));
      if (paginaGerada?.slug === slug) {
        setPaginaGerada(null); save("paginaGerada", null);
        setEditHeadline(""); setEditSubheadline(""); setEditBeneficios(""); setEditPreco(""); setEditCheckout("");
      }
      setGoogleLandingUrl((url) => (url.endsWith(`/p/${slug}`) ? "" : url));
      setPresellAviso("");
      setMensagem(d.aviso || `Página /p/${slug} excluída e fora do ar.`);
    } catch { setPresellAviso("Falha ao falar com o servidor para excluir a página. Nada foi excluído."); }
  }

  async function chamarIa(prompt: string, transformar?: (texto: string) => string) {
    setCarregandoIa(true); setIaTexto("");
    try {
      const r = await fetch("/api/ai", { body: JSON.stringify({ prompt }), headers: { "Content-Type": "application/json" }, method: "POST" });
      const d = await r.json();
      const texto = d.texto || d.error || "Sem resposta.";
      setIaTexto(transformar && d.texto ? transformar(texto) : texto);
    } catch { setIaTexto("Falha ao falar com a IA. Tente de novo."); }
    setCarregandoIa(false);
  }

  function montarCampanha(p: Produto) {
    setProdutoSel(p); setOrcamento(REGRAS.orcamentoDia); setAba("aprovar");
    setMensagem("Campanha montada como TESTE. Nada sobe sem você aprovar abaixo.");
  }
  function adicionarProduto() {
    const preco = parseNumero(novoPreco) || 0;
    const comissao = parseNumero(novaComissao) || 0;
    if (!novoNome.trim() || !preco || !comissao) { setMensagem("Preencha nome, preço e comissão do produto."); return; }
    const novo: Produto = { id: `p-${Date.now()}`, nome: novoNome.trim(), plataforma: "Kiwify", nicho: novoNicho.trim() || "Emagrecimento", preco, comissao, motivo: "Produto real que você escolheu na Kiwify.", exemplo: false, link: sanitizarUrl(novoLink) || undefined };
    const lista = [...produtos, novo]; setProdutos(lista); save("produtos", lista);
    setNovoNome(""); setNovoPreco(""); setNovaComissao(""); setNovoLink("");
    setMensagem("Produto adicionado ao Radar. Agora clique em Montar campanha com este produto.");
  }
  async function aprovarCampanha() {
    if (!produtoSel) return;
    // Verifica a Meta DE VERDADE antes de aprovar: nada sobe sem validação.
    let meta: MetaStatusApi | null = metaStatus;
    try {
      meta = (await fetch("/api/meta/status").then((r) => r.json())) as MetaStatusApi;
      setMetaStatus(meta);
    } catch { /* usa o último status conhecido */ }
    const metaOk = meta?.status === "conectada";
    if (!metaOk) {
      setMensagem(`Atenção: a Meta NÃO está conectada de verdade (${meta?.mensagem || "verifique na tela Conexões"}). A campanha fica salva como TESTE e não sobe — nenhum dinheiro é gasto. Conecte a Meta de verdade para publicar.`);
    } else {
      setMensagem(`Campanha aprovada e Meta conectada (${meta?.contaNome || meta?.contaId}). O teste começa: R$ 20/dia, até 3 dias, 3 criativos. Atenção: a publicação automática pela API da Meta ainda não está ligada — crie esta campanha no Gerenciador de Anúncios com os mesmos dados (produto, público e criativos) ou aguarde a próxima etapa. Nenhum valor é cobrado pelo painel.`);
    }
    const nova: Campanha = {
      aprovada: true, criadaEm: new Date().toLocaleDateString("pt-BR"), criativos: ["A", "B", "C"].map((n) => ({ cliques: 0, gasto: 0, id: `${Date.now()}-${n}`, nome: n, texto: `Criativo ${n} — ${produtoSel.nome}`, vendas: 0 })),
      id: `c-${Date.now()}`, orcamentoDia: orcamento, produtoId: produtoSel.id, produtoNome: produtoSel.nome, status: "teste",
    };
    setCampanhas([nova, ...campanhas]);
  }

  // --- Google Ads (só rascunho — nunca publica nem gasta sozinho) ---
  function montarRascunhoGoogle() {
    const p = produtos.find((x) => x.id === googleProdutoId) || produtoSel || produtos[0];
    if (!p) { setMensagem("Escolha um produto no Radar primeiro."); return; }
    if (!googleLandingUrl.trim()) { setMensagem("Cole o link da página de vendas (onde o cliente cai depois de clicar no anúncio)."); return; }
    const rascunho = montarRascunhoGoogleAds(p, { landingUrl: sanitizarUrl(googleLandingUrl), orcamentoDia: googleOrcamento });
    setRascunhosGoogle([rascunho, ...rascunhosGoogle]);
    setMensagem(`Rascunho do Google Ads montado para ${p.nome}. É só um rascunho — nada foi criado no Google e nenhum dinheiro foi gasto. Confira abaixo, aprove se gostar e copie para criar em ads.google.com.`);
  }

  function aprovarRascunhoGoogle(id: string) {
    setRascunhosGoogle(rascunhosGoogle.map((r) => r.id === id ? { ...r, status: "aprovado" } : r));
    setMensagem("Rascunho do Google Ads aprovado por você — mas atenção: aprovar aqui NÃO cria a campanha no Google Ads sozinho. A criação automática pela API ainda não está ligada. Copie os dados do rascunho (botão abaixo) e crie a campanha em ads.google.com com os mesmos dados. Nenhum valor é cobrado pelo painel.");
  }

  function registrarResultadoGoogle(rascunhoId: string, gasto: number, vendas: number) {
    setRascunhosGoogle(rascunhosGoogle.map((r) => r.id === rascunhoId ? { ...r, gasto: r.gasto + gasto, vendas: r.vendas + vendas } : r));
  }

  function copiarRascunhoGoogle(r: GoogleAdsDraft) {
    const texto = resumoParaCopiar(r);
    void navigator.clipboard?.writeText(texto).then(() => {
      setMensagem("Rascunho do Google Ads copiado. Cole em ads.google.com ao criar a campanha de Pesquisa.");
    }).catch(() => {
      setMensagem("Não consegui copiar sozinho. Selecione o texto do rascunho abaixo e copie com Ctrl+C.");
    });
  }

  // --- Módulo 1 — Mineração & Calculadora de Viabilidade ---
  const resultadoMineracao = useMemo(() => calcularViabilidade({
    nome: candidato.nome, preco: numeroBR(candidato.preco),
    comissaoValor: numeroBR(candidato.comissaoValor), comissaoPercentual: numeroBR(candidato.comissaoPercentual),
    reembolsoPercentual: numeroBR(candidato.reembolsoPercentual), taxas: numeroBR(candidato.taxas),
    cpcEstimado: numeroBR(candidato.cpcEstimado), cvrPercentual: numeroBR(candidato.cvrPercentual),
    linkTestadoAbreRapido: candidato.linkTestadoAbreRapido, afiliacaoAprovada: candidato.afiliacaoAprovada,
    regrasProdutor: candidato.regrasProdutor, podeMeta: candidato.podeMeta, podeGoogle: candidato.podeGoogle,
    podeTikTok: candidato.podeTikTok, podeLinkDireto: candidato.podeLinkDireto, podeBrandBidding: candidato.podeBrandBidding,
    nichoSensivel: candidato.nichoSensivel, plataformaTeste: candidato.plataformaTeste,
    diasNoAr: numeroBR(candidato.diasNoAr), versoesAnunciantes: numeroBR(candidato.versoesAnunciantes),
    urlAnuncioBiblioteca: candidato.urlAnuncioBiblioteca,
  }), [candidato]);
  const setCand = (patch: Partial<ProdutoCandidato>) => setCandidato((c) => ({ ...c, ...patch }));
  function salvarCandidato(estadoOverride?: ProdutoCandidato["estado"]) {
    const salvo: ProdutoCandidato = { ...candidato, id: candidato.id || `cand-${Date.now()}`, estado: estadoOverride || resultadoMineracao.estado, veredito: resultadoMineracao.veredito, atualizadoEm: new Date().toLocaleDateString("pt-BR") };
    const lista = [salvo, ...candidatos.filter((x) => x.id !== salvo.id)];
    setCandidatos(lista); save("mineracaoCandidatos", lista); setCandidato(salvo);
    return salvo;
  }
  function aprovarEnviarRadar() {
    if (!podeAvancarMineracao(resultadoMineracao)) { setMensagem("Trava do Módulo 1: sem CPA máximo, CPC máximo e veredito \u201cFecha no papel\u201d, o produto não avança. Corrija os itens que faltam."); return; }
    const preco = numeroBR(candidato.preco) || 0;
    // No Radar a comissão guardada é a LÍQUIDA (depois de reembolso e taxas):
    // assim lucro/ROAS do painel não superestimam o que realmente entra.
    const comissaoLiquida = resultadoMineracao.comissaoLiquida || 0;
    const plats = ["Kiwify", "Eduzz", "Monetizze", "Kirvano", "Hotmart"] as const;
    const plataforma = (plats as readonly string[]).includes(candidato.marketplace) ? (candidato.marketplace as Produto["plataforma"]) : "Próprio";
    const jaExiste = produtos.some((p) => p.nome.toLowerCase() === candidato.nome.trim().toLowerCase() && (p.link || "") === sanitizarUrl(candidato.urlPaginaVendas));
    if (!jaExiste) {
      const novo: Produto = { id: `p-${Date.now()}`, nome: candidato.nome.trim(), plataforma, nicho: candidato.nicho.trim() || "Sem nicho", preco, comissao: comissaoLiquida, motivo: `Aprovado na Mineração (${candidato.marketplace}${candidato.marketplace === "outro" ? "" : ""}): CPA máximo ${BRL(resultadoMineracao.cpaMaximo || 0)}, CPC máximo ${BRL(resultadoMineracao.cpcMaximo || 0)}, canal do ciclo: ${candidato.plataformaTeste}. Comissão no Radar = líquida (bruta ${BRL(resultadoMineracao.comissaoBruta || 0)}).`, exemplo: false, link: sanitizarUrl(candidato.urlPaginaVendas) || undefined };
      const lista = [...produtos, novo]; setProdutos(lista); save("produtos", lista);
    }
    salvarCandidato("aprovado");
    setMensagem(jaExiste ? "Este produto já estava no Radar. Candidato marcado como aprovado na Mineração." : `Produto aprovado e enviado ao Radar: ${candidato.nome.trim()} (comissão líquida ${BRL(comissaoLiquida)}). Próximo módulo é Oferta/Página — ainda não suba campanha direto.`);
    setAba("radar");
  }


  // --- Módulo 2 — Página própria (presell) ---
  function preencherPresell(p: Produto) {
    setPresellProdutoId(p.id); setPresellNome(p.nome); setPresellNicho(p.nicho);
    setPresellPreco(String(p.preco).replace(".", ","));
    setPresellUrlOriginal(sanitizarUrl(p.link || ""));
    setPresellSlug(slugify(p.nome));
    const cand = candidatos.find((c) => c.nome.trim().toLowerCase() === p.nome.trim().toLowerCase());
    if (cand?.regrasProdutor) setPresellRegras(cand.regrasProdutor);
    // Se este produto já tem página salva, traz checkout + Editor Rápido
    // prontos: regenerar vira um clique, sem recarregar link na mão.
    const salva = selecionarPaginaSalva(paginasSalvas, slugify(p.nome), p.nome);
    if (salva) {
      abrirPaginaSalva(salva, false);
      setMensagem(`Produto ${p.nome} carregado com a página já salva (/p/${salva.slug}) e o checkout preenchido. Clique em Gerar e Publicar para a IA recriar a página já corrigida, ou ajuste no Editor Rápido abaixo.`);
      return;
    }
    void fetch(`/api/gerar-pagina?slug=${encodeURIComponent(slugify(p.nome))}`)
      .then((r) => r.json()).then((d) => { if (d?.pagina) abrirPaginaSalva(d.pagina as PaginaPresell, false); })
      .catch(() => { /* sem página salva: formulário manual */ });
    setMensagem(`Produto ${p.nome} carregado no Módulo 2. Confira o link de checkout de afiliado e clique em Gerar e Publicar Página Própria.`);
  }
  function aplicarPaginaGerada(paginaBruta: PaginaPresell, anuncios?: { titulos: string[]; descricoes: string[]; palavrasChave?: string[]; palavrasNegativas?: string[] }) {
    const pagina = sanitizarPaginaPresell(paginaBruta);
    setPaginaGerada(pagina);
    setEditHeadline(pagina.conteudo.headline); setEditSubheadline(pagina.conteudo.subheadline);
    setEditBeneficios(pagina.conteudo.beneficios.map((b) => `${b.titulo} | ${b.descricao}`).join("\n"));
    setEditFaq(faqParaTexto(pagina.conteudo.faq || []));
    setEditPreco(String(pagina.preco).replace(".", ",")); setEditCheckout(pagina.checkoutUrl);
    const urlAbs = `${window.location.origin}/p/${pagina.slug}`;
    // Sincronização com o rascunho Google Ads: URL própria vira a URL final
    // e títulos/descrições dos rascunhos deste produto alinham à headline.
    setGoogleLandingUrl(urlAbs);
    if (presellProdutoId) setGoogleProdutoId(presellProdutoId);
    if (anuncios) {
      setRascunhosGoogle((rs) => rs.map((r) => r.produtoNome === pagina.produto
        ? sanitizarRascunhoGoogleAds({ ...r, landingUrl: urlAbs, titulos: [...anuncios.titulos, ...r.titulos], descricoes: [...anuncios.descricoes, ...r.descricoes], palavrasChave: [...(anuncios.palavrasChave || []), ...r.palavrasChave], palavrasNegativas: anuncios.palavrasNegativas || r.palavrasNegativas })
        : r));
    }
    return urlAbs;
  }
  async function gerarPaginaPropria() {
    // Valida ANTES de chamar o servidor e avisa alto: antes, formulário
    // vazio (checkout sumia ao reabrir) fazia o Gerar falhar em silêncio
    // prático e a página velha continuava no ar.
    if (!presellNome.trim() || !(parseNumero(presellPreco) || 0) || !/^https?:\/\//i.test(sanitizarUrl(presellCheckout))) {
      const erro = "NÃO gerou: falta preencher nome do produto, preço oficial ou link de checkout de afiliado (https://). A página atual continua como estava — complete os campos acima e clique de novo.";
      setPresellAviso(erro); setMensagem(erro);
      return;
    }
    setGerandoPagina(true); setPresellAviso("");
    try {
      const r = await fetch("/api/gerar-pagina", {
        body: JSON.stringify({
          produto: presellNome, nicho: presellNicho, preco: presellPreco,
          urlOriginal: sanitizarUrl(presellUrlOriginal), checkoutUrl: sanitizarUrl(presellCheckout),
          checkoutUrl2: sanitizarUrl(presellCheckout2), plano2Nome: presellPlano2Nome,
          plano2Preco: presellPlano2Preco, plano2Parcelamento: presellPlano2Parcelamento,
          slug: slugify(presellSlug || presellNome), regrasProdutor: presellRegras, garantiaDias: 7,
        }),
        headers: { "Content-Type": "application/json" }, method: "POST",
      });
      const d = await r.json();
      if (!r.ok) {
        const erro = `NÃO gerou: ${d.error || "o servidor recusou"}. A página atual continua como estava.`;
        setPresellAviso(erro); setMensagem(erro);
        return;
      }
      const urlAbs = aplicarPaginaGerada(d.pagina as PaginaPresell, d.anuncios);
      const limpa = !contemPromessaTesteGratuito(JSON.stringify((d.pagina as PaginaPresell).conteudo));
      setPresellAviso([d.aviso, `Fonte do texto: ${d.fonte}. Persistência: ${d.persistencia === "supabase" ? "Supabase (fica depois do redeploy)" : "só memória do servidor — sem Supabase configurado, a página some no redeploy"}. ${limpa ? "Conferido automaticamente: a página nasceu sem promessa de teste gratuito (garantia = reembolso)." : "ATENÇÃO: ainda há promessa de teste gratuito no texto — não anuncie e me avise."} Confira a página no celular antes de anunciar.`].filter(Boolean).join(" "));
      void carregarPaginasSalvas();
      setMensagem(`Página própria publicada: ${urlAbs} — já coloquei essa URL como link da campanha na aba Google Ads. Nada foi publicado no Google nem gasto.`);
    } catch {
      const erro = "NÃO gerou: falha ao falar com o servidor. A página atual continua como estava. Tente de novo.";
      setPresellAviso(erro); setMensagem(erro);
    }
    setGerandoPagina(false);
  }
  async function salvarEdicaoPagina() {
    if (!paginaGerada) return;
    const beneficios = editBeneficios.split("\n").map((l) => {
      const [titulo, ...resto] = l.split("|");
      return { titulo: (titulo || "").trim(), descricao: resto.join("|").trim() };
    }).filter((b) => b.titulo && b.descricao);
    const faq = textoParaFaq(editFaq);
    try {
      const r = await fetch("/api/gerar-pagina", {
        body: JSON.stringify({
          slug: paginaGerada.slug, preco: editPreco, checkoutUrl: sanitizarUrl(editCheckout),
          conteudo: { ...paginaGerada.conteudo, headline: editHeadline, subheadline: editSubheadline, beneficios, faq },
        }),
        headers: { "Content-Type": "application/json" }, method: "PUT",
      });
      const d = await r.json();
      if (!r.ok) { setPresellAviso(d.error || "Não consegui salvar a edição."); return; }
      aplicarPaginaGerada(d.pagina as PaginaPresell, d.anuncios);
      void carregarPaginasSalvas();
      setMensagem("Página própria atualizada. Abra Visualizar Página e confira no celular antes de anunciar.");
    } catch { setPresellAviso("Falha ao salvar a edição. Tente de novo."); }
  }

  function registrarResultado(campanhaId: string, criativoId: string, gasto: number, vendas: number) {
    setCampanhas(campanhas.map((c) => c.id === campanhaId ? {
      ...c, criativos: c.criativos.map((cr) => cr.id === criativoId ? { ...cr, gasto: cr.gasto + gasto, vendas: cr.vendas + vendas } : cr),
    } : c));
    const c = campanhas.find((x) => x.id === campanhaId);
    if (!c) return;
    const cr = c.criativos.find((x) => x.id === criativoId);
    const p = produtos.find((x) => x.id === c?.produtoId);
    if (cr && p) {
      const novoGasto = cr.gasto + gasto, novasVendas = cr.vendas + vendas;
      if (devePausarCriativo(novoGasto, novasVendas)) {
        setAprendizados([{ data: new Date().toLocaleDateString("pt-BR"), id: `a-${Date.now()}`, texto: `Erro: criativo ${cr.nome} de ${c.produtoNome} gastou ${BRL(novoGasto)} sem vender (Nível A). Pausado para conferir política/link/clique/CPC — não repetir esse gancho sem conferir; isso sozinho não reprova o produto.`, tipo: "erro" }, ...aprendizados]);
      } else if (podeEscalar(novasVendas, novoGasto, p.comissao)) {
        setAprendizados([{ data: new Date().toLocaleDateString("pt-BR"), id: `a-${Date.now()}`, texto: `Acerto: criativo ${cr.nome} de ${c.produtoNome} vendeu ${novasVendas}x com custo de ${BRL(custoPorVenda(novoGasto, novasVendas))} por venda, menor que a comissão de ${BRL(p.comissao)}. Pode escalar devagar.`, tipo: "acerto" }, ...aprendizados]);
      }
    }
  }

  async function analisarAnuncio(override?: { diasNoAr: number; pagina: string; textoOriginal: string }) {
    const dados = override || { diasNoAr: anuncioDias, pagina: anuncioPagina, textoOriginal: anuncioTexto };
    setCarregandoIa(true);
    try {
      const r = await fetch("/api/analisar-anuncio", { body: JSON.stringify(dados), headers: { "Content-Type": "application/json" }, method: "POST" });
      const d = await r.json();
      if (!r.ok) { setIaTexto(d.error || "Não consegui analisar."); return; }
      setIaTexto(d.texto);
      setAnunciosSalvos([{ data: new Date().toLocaleDateString("pt-BR"), diasNoAr: dados.diasNoAr, id: `ad-${Date.now()}`, pagina: dados.pagina || "Biblioteca de Anúncios", textoOriginal: dados.textoOriginal, titulo: `Anúncio de ${dados.pagina || "concorrente"}`, versaoMelhorada: d.texto }, ...anunciosSalvos]);
    } catch { setIaTexto("Falha ao falar com a IA. Tente de novo."); }
    setCarregandoIa(false);
  }

  function termoDaBusca(): string {
    if (termoBusca.trim()) return termoBusca.trim();
    const p = produtos.find((x) => x.id === produtoBuscaId) || produtoSel || produtos[0];
    return p ? `${p.nome} ${p.nicho}` : "";
  }

  async function buscarNaBiblioteca() {
    const termo = termoDaBusca();
    if (termo.length < 2) { setErroBib("Escolha um produto no Radar ou digite o nicho para buscar."); return; }
    setBuscandoBib(true); setErroBib(""); setAvisoBib(""); setAnunciosBib([]);
    try {
      const r = await fetch(`/api/biblioteca?termo=${encodeURIComponent(termo)}`);
      const d = await r.json();
      if (d.avisoCobertura) setAvisoBib(d.avisoCobertura);
      if (!r.ok) { setErroBib(d.error || "Não consegui buscar na Biblioteca."); return; }
      setAnunciosBib(d.anuncios || []);
      if ((d.anuncios || []).length === 0) setErroBib("A API não devolveu nenhum anúncio para esse termo. Isso pode ser a cobertura da API — use o fluxo manual abaixo: busque no site da Biblioteca e cole o texto.");
    } catch { setErroBib("Falha ao falar com a Biblioteca. Tente de novo."); }
    setBuscandoBib(false);
  }

  function usarAnuncioDaBiblioteca(a: AnuncioBiblioteca) {
    setAnuncioPagina(a.pagina); setAnuncioDias(a.diasNoAr); setAnuncioTexto(a.texto);
    setMensagem(`Anúncio de ${a.pagina} escolhido (${a.diasNoAr} dias no ar). A IA vai criar a versão melhorada — aprove antes de usar.`);
    void analisarAnuncio({ diasNoAr: a.diasNoAr, pagina: a.pagina, textoOriginal: a.texto });
  }

  if (!usuario) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <h1 className="text-3xl font-bold">Painel de Anúncios Meta</h1>
        <p className="mt-2 text-slate-300">Ache produtos bons, teste campanhas pequenas e aprove antes de subir no Facebook. Nada sobe sem você aprovar.</p>
        {!supabaseConfigured && <p className="mt-4 rounded bg-yellow-900/50 p-3 text-sm text-yellow-200">Modo local: Supabase não configurado. Os dados ficam só neste navegador. Para login com Google de verdade, configure o Supabase (veja o README).</p>}
        {supabaseConfigured && supabase && (
          <button className="mt-6 w-full rounded bg-white py-3 font-bold text-slate-900" onClick={() => void supabase?.auth.signInWithOAuth({ options: { redirectTo: window.location.origin }, provider: "google" })}>Entrar com Google</button>
        )}
        <form className="mt-6" onSubmit={(e) => { e.preventDefault(); entrarLocal((e.target as HTMLFormElement).nome.value); }}>
          <label className="text-sm text-slate-300">Ou entrar em modo local com seu nome</label>
          <input name="nome" placeholder="Seu nome" className="mt-1 w-full rounded bg-card p-3 text-white" />
          <button className="mt-3 w-full rounded bg-green py-3 font-bold text-slate-900">Entrar</button>
        </form>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24">
      <header className="flex items-center justify-between py-6">
        <div><h1 className="text-2xl font-bold">Painel de Anúncios Meta</h1><p className="text-sm text-slate-400">Olá, {usuario} — nada sobe sem você aprovar.</p></div>
        <button onClick={sair} className="rounded border border-slate-600 px-3 py-2 text-sm">Sair</button>
      </header>

      <nav className="flex flex-wrap gap-2">
        {ABAS.map((a) => <button key={a.id} onClick={() => setAba(a.id)} className={`rounded-full px-4 py-2 text-sm font-bold ${aba === a.id ? "bg-green text-slate-900" : "bg-card text-slate-200"}`}>{a.nome}</button>)}
      </nav>

      {mensagem && <p className="mt-4 rounded bg-green/20 p-3 text-sm text-green-200">{mensagem}</p>}

      {aba === "inicio" && (
        <section className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded bg-card p-4"><p className="text-sm text-slate-400">Gasto total</p><p className="text-2xl font-bold">{BRL(totais.gasto)}</p></div>
          <div className="rounded bg-card p-4"><p className="text-sm text-slate-400">Vendas</p><p className="text-2xl font-bold">{totais.vendas}</p></div>
          <div className="rounded bg-card p-4"><p className="text-sm text-slate-400">Lucro</p><p className={`text-2xl font-bold ${totais.lucro >= 0 ? "text-green" : "text-red-400"}`}>{BRL(totais.lucro)}</p><p className="text-sm text-slate-400">ROAS: {totais.roas.toFixed(2)}x</p></div>
          <div className="rounded bg-card p-4 md:col-span-3"><h2 className="font-bold">Como funciona, em 3 passos</h2><p className="mt-1 text-slate-300">Gate 0 primeiro: confira qual canal dá para usar hoje (Google Ads é o ativo; Meta bloqueado, TikTok não verificado). 1. Minere e valide 1 produto na aba Mineração (conta fecha?). 2. Aprovado, ele vai ao Radar e a IA ajuda na campanha — você aprova. 3. Teste em 2 níveis — só escala depois da primeira venda validada.</p></div>
        </section>
      )}

      
      {aba === "mineracao" && (
        <section className="mt-6">
          <div className="rounded bg-card p-4">
            <h2 className="text-xl font-bold">Gate 0 — Dá para anunciar neste canal hoje?</h2>
            <p className="mt-1 text-sm text-slate-300">Antes de minerar produto, confira a conta: não adianta achar produto bom num canal bloqueado. <b>Comece pelo Google Ads</b> — é o canal utilizável hoje. Meta e TikTok continuam no painel como tutorial para futuros usuários, sem promessa de publicação para você agora. Marque o checklist de cada canal (fica salvo neste navegador, sem nenhum segredo).</p>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {(["Google Ads", "Meta Ads", "TikTok Ads"] as CanalGate0[]).map((canal) => {
                const info = infoCanalGate0(canal);
                const prog = progressoGate0(gate0[canal]);
                return (
                  <article key={canal} className={`rounded p-3 ${info.estado === "utilizavel" ? "bg-green/10" : info.estado === "bloqueado_rascunho" ? "bg-red-900/30" : "bg-yellow-900/30"}`}>
                    <h3 className="font-bold">{canal}</h3>
                    <p className="mt-1 text-sm font-bold">{info.rotulo}</p>
                    <p className="mt-1 text-sm text-slate-200">{info.resumo}</p>
                    <p className="mt-1 text-xs text-slate-300">{info.detalhe}</p>
                    <p className="mt-2 text-sm">Checklist: <b>{prog.feitos}/{prog.total}</b>{prog.completo ? " ✅ completo" : ""}</p>
                    {ITENS_CHECKLIST_GATE0.map((item) => (
                      <Check key={item.chave} label={`${item.rotulo} — ${item.ajuda}`} checked={gate0[canal][item.chave]} onChange={(v) => setGate0((g) => ({ ...g, [canal]: { ...g[canal], [item.chave]: v } }))} />
                    ))}
                  </article>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-slate-400">Gate 0 não bloqueia o cadastro na Mineração (o tutorial continua), mas avisa com honestidade: Meta hoje é só rascunho e TikTok é não verificado. Para publicar de verdade neste ciclo, use o Google Ads.</p>
          </div>

          <div className="mt-4 rounded bg-card p-4">
            <h2 className="text-xl font-bold">Módulo 1 — Mineração &amp; Calculadora de Viabilidade</h2>
            <p className="mt-1 text-sm text-slate-300">Primeira etapa do método depois do Gate 0, antes do Radar e antes de campanha. Aqui você cadastra <b>1 produto real</b>, faz a conta e só avança se fechar no papel. A calculadora <b>não garante venda</b> — ela mata produto ruim antes de gastar. Teste depois em <b>2 níveis</b>: Nível A R$ 25 de fumaça e Nível B de 1x a 2x a comissão líquida, a R$ 20/dia, <b>1 canal por vez</b>.</p>
            <p className="mt-2 text-sm">Estado: <b>{resultadoMineracao.estado}</b> · Veredito: <b className={resultadoMineracao.veredito === "Fecha no papel" ? "text-green" : resultadoMineracao.veredito === "Não fecha" ? "text-red-400" : "text-yellow-300"}>{resultadoMineracao.veredito}</b> · Score-guia: <b>{resultadoMineracao.score}/100</b> <span className="text-slate-400">(demanda {resultadoMineracao.scoreDetalhe.demanda}/25 · economia {resultadoMineracao.scoreDetalhe.economia}/25 · página {resultadoMineracao.scoreDetalhe.pagina}/25 · política {resultadoMineracao.scoreDetalhe.politica}/25 — só guia, não promete venda)</span></p>

            <h3 className="mt-5 font-bold">1. O produto</h3>
            <div className="grid gap-2 md:grid-cols-2">
              <Campo label="Nome do produto *" value={candidato.nome} onChange={(v) => setCand({ nome: v })} placeholder="Nome igual ao marketplace" />
              <Campo label="Nicho" ajuda="Ex.: culinária, Excel, idiomas, concursos. Evite começar por emagrecimento/renda." value={candidato.nicho} onChange={(v) => setCand({ nicho: v })} />
              <div>
                <label className="mt-3 block text-sm text-slate-300">Marketplace / plataforma</label>
                <select value={candidato.marketplace} onChange={(e) => setCand({ marketplace: e.target.value })} className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2">
                  {["Kiwify", "Eduzz", "Monetizze", "Kirvano", "Hotmart", "outro"].map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </div>
              <Campo label="Produtor" value={candidato.produtor} onChange={(v) => setCand({ produtor: v })} />
            </div>
            <Campo label="URL da página de vendas (seu link de afiliado, página — não checkout, não webhook)" ajuda="Clique e teste: tem que abrir rápido no celular e no PC. Se demorar ou der erro, descarte o produto." value={candidato.urlPaginaVendas} onChange={(v) => setCand({ urlPaginaVendas: sanitizarUrl(v) })} placeholder="https://..." />
            <Campo label="Order bump / upsell / recorrência (opcional)" ajuda="Anote se existe e quanto soma. Não conte com isso na conta até vender de verdade." value={candidato.bumpUpsell} onChange={(v) => setCand({ bumpUpsell: v })} placeholder="Ex.: bump R$ 19,90" />

            <h3 className="mt-5 font-bold">2. A conta (é aqui que o produto morre ou passa)</h3>
            <div className="grid gap-2 md:grid-cols-2">
              <Campo label="Preço do produto (R$) *" value={candidato.preco} onChange={(v) => setCand({ preco: v })} placeholder="97" inputMode="decimal" />
              <Campo label="Comissão bruta por venda (R$)" ajuda="Preencha R$ ou % — um dos dois basta." value={candidato.comissaoValor} onChange={(v) => setCand({ comissaoValor: v })} placeholder="53,35" inputMode="decimal" />
              <Campo label="…ou comissão em % do preço" value={candidato.comissaoPercentual} onChange={(v) => setCand({ comissaoPercentual: v })} placeholder="55" inputMode="decimal" />
              <Campo label="Reembolso estimado (%)" ajuda="Se não souber, use 10. Reembolso devolve a comissão." value={candidato.reembolsoPercentual} onChange={(v) => setCand({ reembolsoPercentual: v })} inputMode="decimal" />
              <Campo label="Taxas / imposto / repasse por venda (R$, opcional)" ajuda="Sai da comissão líquida, para a conta bater com o caixa real." value={candidato.taxas} onChange={(v) => setCand({ taxas: v })} placeholder="0" inputMode="decimal" />
              <Campo label="CPC estimado do nicho (R$ por clique) *" ajuda="Quanto custa 1 clique no anúncio. Sem isso não dá para saber se fecha." value={candidato.cpcEstimado} onChange={(v) => setCand({ cpcEstimado: v })} placeholder="0,30" inputMode="decimal" />
              <Campo label="CVR assumida da página (% clique → venda) *" ajuda="De cada 100 cliques, quantos compram? Sem dado real, use 1 (conservador)." value={candidato.cvrPercentual} onChange={(v) => setCand({ cvrPercentual: v })} inputMode="decimal" />
            </div>

            <div className="mt-4 rounded bg-navy p-4 text-sm">
              <p className="font-bold">Calculadora</p>
              <p className="mt-1">Comissão bruta: {resultadoMineracao.comissaoBruta !== null ? BRL(resultadoMineracao.comissaoBruta) : "—"} · <b>Comissão líquida: {resultadoMineracao.comissaoLiquida !== null ? BRL(resultadoMineracao.comissaoLiquida) : "—"}</b> <span className="text-slate-400">(bruta × (1 − reembolso) − taxas)</span></p>
              <p><b>CPA máximo: {resultadoMineracao.cpaMaximo !== null ? BRL(resultadoMineracao.cpaMaximo) : "—"}</b> <span className="text-slate-400">= o máximo que você pode pagar por 1 venda sem perder</span></p>
              <p><b>CPC máximo: {resultadoMineracao.cpcMaximo !== null ? BRL(resultadoMineracao.cpcMaximo) : "—"}</b> <span className="text-slate-400">= CPA máximo × CVR — o teto do clique</span></p>
              <p>Cliques até 1 venda (na CVR assumida): {resultadoMineracao.cliquesAteUmaVenda ?? "—"} · Gasto estimado até 1 venda: {resultadoMineracao.gastoEstimadoAteUmaVenda !== null ? BRL(resultadoMineracao.gastoEstimadoAteUmaVenda) : "—"}</p>
              <div className="mt-3 rounded bg-card p-3">
                <p className="font-bold">Orçamento do teste em 2 níveis (a {BRL(resultadoMineracao.orcamento.orcamentoDia)}/dia)</p>
                <p className="mt-1"><b>Nível A — fumaça: {BRL(resultadoMineracao.orcamento.nivelA)}</b> · {resultadoMineracao.orcamento.diasNivelA ?? "—"} dia(s) · {resultadoMineracao.orcamento.cliquesNivelA ?? "—"} clique(s) no CPC estimado. Só reprova por política, link quebrado, zero clique qualificado ou CPC acima do CPC máximo. <b>R$ 25 não prova que o produto não vende.</b></p>
                <p className="mt-1"><b>Nível B — validação: {resultadoMineracao.orcamento.nivelB1x !== null ? BRL(resultadoMineracao.orcamento.nivelB1x) : "—"} (1x a comissão líquida) até {resultadoMineracao.orcamento.nivelB2x !== null ? BRL(resultadoMineracao.orcamento.nivelB2x) : "—"} (2x)</b> · {resultadoMineracao.orcamento.diasNivelB1x ?? "—"} a {resultadoMineracao.orcamento.diasNivelB2x ?? "—"} dia(s) · {resultadoMineracao.orcamento.cliquesNivelB1x ?? "—"} a {resultadoMineracao.orcamento.cliquesNivelB2x ?? "—"} clique(s). É a perda máxima pré-aprovada antes de declarar o produto reprovado por falta de venda — você escolhe 1x ou 2x antes de ligar, e registra.</p>
                <p className={`mt-1 ${resultadoMineracao.orcamento.reprovaNivelA ? "font-bold text-red-400" : "text-slate-300"}`}>{resultadoMineracao.orcamento.motivoNivelA}</p>
                <p className="mt-1 text-slate-300">{resultadoMineracao.orcamento.explicacao}</p>
              </div>
              {resultadoMineracao.motivos.map((m, i) => <p key={i} className="mt-1 text-slate-200">{m}</p>)}
              {resultadoMineracao.faltando.length > 0 && <><p className="mt-2 font-bold text-yellow-300">Falta validar:</p>{resultadoMineracao.faltando.map((f, i) => <p key={i} className="text-yellow-200">• {f}</p>)}</>}
            </div>

            <h3 className="mt-5 font-bold">3. Evidência de demanda (Biblioteca de Anúncios)</h3>
            <p className="text-sm text-slate-400">Anúncio no ar há muitos dias e vários anunciantes na mesma ideia é sinal forte — mas não é prova de venda.</p>
            <div className="grid gap-2 md:grid-cols-2">
              <Campo label="URL do anúncio na Biblioteca" value={candidato.urlAnuncioBiblioteca} onChange={(v) => setCand({ urlAnuncioBiblioteca: sanitizarUrl(v) })} placeholder="https://www.facebook.com/ads/library/..." />
              <Campo label="Dias no ar" value={candidato.diasNoAr} onChange={(v) => setCand({ diasNoAr: v })} inputMode="numeric" />
              <Campo label="Nº de versões / anunciantes parecidos" value={candidato.versoesAnunciantes} onChange={(v) => setCand({ versoesAnunciantes: v })} inputMode="numeric" />
            </div>

            <h3 className="mt-5 font-bold">4. Regras do produtor e conferências</h3>
            <Campo label="Regras de tráfego do produtor (cole o resumo)" ajuda="Sem regra escrita do produtor, não anuncie." value={candidato.regrasProdutor} onChange={(v) => setCand({ regrasProdutor: v })} />
            <Check label="Produtor permite Meta Ads" checked={candidato.podeMeta} onChange={(v) => setCand({ podeMeta: v })} />
            <Check label="Produtor permite Google Ads" checked={candidato.podeGoogle} onChange={(v) => setCand({ podeGoogle: v })} />
            <Check label="Produtor permite TikTok Ads" checked={candidato.podeTikTok} onChange={(v) => setCand({ podeTikTok: v })} />
            <Check label="Produtor permite link direto" checked={candidato.podeLinkDireto} onChange={(v) => setCand({ podeLinkDireto: v })} />
            <Check label="Produtor permite brand bidding (anunciar no nome do produto)" checked={candidato.podeBrandBidding} onChange={(v) => setCand({ podeBrandBidding: v })} />
            <Check label="Nicho sensível (emagrecimento, saúde, renda, finanças)" checked={candidato.nichoSensivel} onChange={(v) => setCand({ nichoSensivel: v })} />
            <Check label="Testei o link e a página abre rápido *" checked={candidato.linkTestadoAbreRapido} onChange={(v) => setCand({ linkTestadoAbreRapido: v })} />
            <Check label="Afiliação aprovada *" checked={candidato.afiliacaoAprovada} onChange={(v) => setCand({ afiliacaoAprovada: v })} />

            <h3 className="mt-5 font-bold">5. Um canal por ciclo de teste *</h3>
            <p className="text-sm text-slate-300">Escolha só 1 plataforma para este teste. Um canal por vez não pulveriza atenção nem verba — você aprende onde o clique converte antes de abrir outro.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["Google Ads", "Meta Ads", "TikTok Ads"] as const).map((x) => (
                <button key={x} onClick={() => setCand({ plataformaTeste: x })} className={`rounded-full px-4 py-2 text-sm font-bold ${candidato.plataformaTeste === x ? "bg-green text-slate-900" : "bg-navy text-slate-200"}`}>{x}</button>
              ))}
            </div>
            {(() => { const aviso = avisoGate0(candidato.plataformaTeste); return aviso ? (
              <p className={`mt-3 rounded p-3 text-sm ${aviso.nivel === "ok" ? "bg-green/20 text-green-200" : aviso.nivel === "bloqueado" ? "bg-red-900/40 text-red-200" : "bg-yellow-900/50 text-yellow-200"}`}><b>{aviso.titulo}</b><br />{aviso.texto}</p>
            ) : null; })()}

            <div className="mt-6 flex flex-wrap gap-2">
              <button onClick={() => { salvarCandidato(); setMensagem("Candidato salvo na Mineração (fica neste navegador)."); }} className="rounded border border-green px-4 py-2 text-green">Salvar candidato</button>
              <button onClick={limparFormularioMineracao} className="rounded border border-slate-500 px-4 py-2 text-slate-200">Limpar formulário</button>
              <button onClick={aprovarEnviarRadar} disabled={!podeAvancarMineracao(resultadoMineracao)} className={`rounded px-4 py-2 font-bold ${podeAvancarMineracao(resultadoMineracao) ? "bg-green text-slate-900" : "cursor-not-allowed bg-slate-700 text-slate-400"}`}>Aprovar produto e enviar ao Radar</button>
            </div>
            {!podeAvancarMineracao(resultadoMineracao) && <p className="mt-2 text-sm text-yellow-300">Trava: o botão só libera com CPA máximo e CPC máximo calculados e veredito “Fecha no papel”.</p>}
            <p className="mt-2 text-xs text-slate-400">Aprovar aqui só manda o produto para o Radar (comissão líquida). Não publica campanha, não gasta dinheiro. Publicação continua manual, sem API aprovada — Módulos 2 (Oferta/Página), 3 (Criativos) e 4 (Campanha guiada) vêm depois, um por vez.</p>
          </div>

          {candidatos.length > 0 && (
            <div className="mt-4 rounded bg-card p-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">Produtos minerados ({candidatos.length})</h3><button onClick={excluirTodosCandidatos} className="rounded border border-red-500 px-2 py-1 text-sm text-red-300">Excluir todos</button></div>
              {candidatos.map((c) => (
                <div key={c.id} className="mt-2 flex flex-wrap items-center gap-2 rounded bg-navy p-3 text-sm">
                  <span className="font-bold">{c.nome || "(sem nome)"}</span>
                  <span className="text-slate-400">{c.marketplace} · {c.plataformaTeste || "sem canal"} · {c.estado} · {c.veredito} · {c.atualizadoEm}</span>
                  <button onClick={() => setCandidato(c)} className="rounded border border-green px-2 py-1 text-green">Carregar</button>
                  <button onClick={() => excluirCandidato(c)} className="rounded border border-red-500 px-2 py-1 text-red-300">Excluir</button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {aba === "radar" && (
        <>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <h2 className="font-bold">Produtos no Radar ({produtos.length})</h2>
          {produtos.length > 0 && <button onClick={excluirTodosProdutos} className="rounded border border-red-500 px-3 py-1 text-sm text-red-300">Excluir todos</button>}
          <span className="text-sm text-slate-400">Excluir tira o produto só deste painel — não apaga nada no marketplace.</span>
        </div>
        {produtos.length === 0 && <p className="mt-4 text-slate-300">Nenhum produto no Radar. Minere um produto na aba Mineração ou adicione abaixo.</p>}
        <section className="mt-4 grid gap-4 md:grid-cols-2">
          {produtos.map((p) => (
            <article key={p.id} className="rounded bg-card p-4">
              <h2 className="font-bold">{p.nome}</h2>
              <p className="text-sm text-slate-400">{p.plataforma} · {p.nicho} · Preço {BRL(p.preco)} · Comissão {BRL(p.comissao)}</p>
              <p className="mt-2 text-sm text-slate-300">Por que a IA escolheu: {p.motivo}</p>
              {p.exemplo && <p className="text-xs text-yellow-300">Produto de exemplo — troque pelos seus.</p>}
              {p.link && <p className="mt-1 break-all text-xs text-slate-400">Link: {p.link}</p>}
              <button onClick={() => montarCampanha(p)} className="mt-3 rounded bg-green px-4 py-2 font-bold text-slate-900">Montar campanha com este produto</button>
              <button onClick={() => { preencherPresell(p); setAba("pagina"); }} className="ml-2 mt-3 rounded border border-green px-3 py-2 text-sm text-green">Gerar página própria</button>
              <button onClick={() => excluirProduto(p)} className="ml-2 mt-3 rounded border border-red-500 px-3 py-2 text-sm text-red-300">Excluir</button>
            </article>
          ))}
        </section>
        <section className="mt-6 rounded bg-card p-4">
          <h2 className="text-xl font-bold">Adicionar produto real da Kiwify</h2>
          <p className="mt-1 text-sm text-slate-300">Cole os dados do produto que você escolheu. O link é o seu link de afiliado (com afid=), não o link do webhook.</p>
          <label className="mt-3 block text-sm text-slate-300">Nome do produto</label>
          <input value={novoNome} onChange={(e) => setNovoNome(e.target.value)} placeholder="Método Secar em 20 Dias" className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" />
          <label className="mt-3 block text-sm text-slate-300">Nicho</label>
          <input value={novoNicho} onChange={(e) => setNovoNicho(e.target.value)} className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" />
          <div className="grid grid-cols-2 gap-4">
            <div><label className="mt-3 block text-sm text-slate-300">Preço (R$)</label>
            <input value={novoPreco} onChange={(e) => setNovoPreco(e.target.value)} placeholder="97" inputMode="decimal" className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" /></div>
            <div><label className="mt-3 block text-sm text-slate-300">Comissão (R$)</label>
            <input value={novaComissao} onChange={(e) => setNovaComissao(e.target.value)} placeholder="72,75" inputMode="decimal" className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" /></div>
          </div>
          <label className="mt-3 block text-sm text-slate-300">Link de afiliado (página de vendas)</label>
          <input value={novoLink} onChange={(e) => setNovoLink(sanitizarUrl(e.target.value))} placeholder="https://kiwify.app/..." className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" />
          <button onClick={adicionarProduto} className="mt-4 rounded bg-green px-4 py-2 font-bold text-slate-900">Adicionar ao Radar</button>
        </section>
        </>
      )}


      {aba === "pagina" && (
        <section className="mt-6 rounded bg-card p-4">
          <h2 className="text-xl font-bold">Módulo 2 — Oferta &amp; Página</h2>
          <h3 className="mt-3 font-bold">Gerar Página Própria para Google Ads</h3>
          <p className="mt-1 text-sm text-slate-300">Cria uma página sua neste domínio (<b>/p/&lt;slug&gt;</b>) a partir do produto aprovado no Radar, para anunciar no Google Ads sem link direto de afiliado nem domínio compartilhado. Os botões da página levam ao seu checkout de afiliado. Gerar a página não publica campanha nem gasta dinheiro — confira o texto antes de anunciar.</p>

          <label className="mt-4 block text-sm text-slate-300">Produto aprovado do Radar</label>
          <select value={presellProdutoId} onChange={(e) => { const prod = produtos.find((x) => x.id === e.target.value); if (prod) preencherPresell(prod); else setPresellProdutoId(""); }} className="mt-1 w-full rounded bg-navy p-3">
            <option value="">Preencher manualmente (ex.: produto novo ainda fora do Radar)</option>
            {produtos.map((prod) => <option key={prod.id} value={prod.id}>{prod.nome} — {prod.nicho} — {BRL(prod.preco)}</option>)}
          </select>

          <div className="grid gap-2 md:grid-cols-2">
            <Campo label="Nome do produto *" value={presellNome} onChange={(v) => { setPresellNome(v); if (!presellSlug) setPresellSlug(slugify(v)); }} placeholder="350 Cifras simplificadas para cavaquinho" />
            <Campo label="Nicho" value={presellNicho} onChange={setPresellNicho} placeholder="Música / cavaquinho" />
            <Campo label="Preço oficial tabelado (R$) *" ajuda="Sem desconto por conta própria. Aceita 297,00 ou 297.00." value={presellPreco} onChange={setPresellPreco} placeholder="297,00" inputMode="decimal" />
            <Campo label="Slug da página (endereço final)" ajuda="Gerado do nome do produto; pode editar. Só letras minúsculas, números e hífen." value={presellSlug} onChange={(v) => setPresellSlug(slugify(v))} placeholder="350-cifras-cavaquinho" />
          </div>
          <Campo label="URL da Página Original (Base)" ajuda="Página oficial do produto. O painel lê o texto dela para montar a sua; se bloquear, gera com os dados cadastrados." value={presellUrlOriginal} onChange={(v) => setPresellUrlOriginal(sanitizarUrl(v))} placeholder="https://..." />
          <Campo label="Link de Checkout de Afiliado (Destino dos Botões CTA) *" ajuda="É para onde o botão da sua página leva. Ex.: link go.hotmart.com do seu afiliado." value={presellCheckout} onChange={(v) => setPresellCheckout(sanitizarUrl(v))} placeholder="https://go.hotmart.com/..." />
          <div className="mt-3 rounded border border-slate-700 p-3">
            <p className="text-sm font-bold text-slate-200">Produto com dois planos? (opcional)</p>
            <p className="text-xs text-slate-400">Ex.: Vitalício + Bienal. A página mostra os dois planos com parcelamento (extraídos da página original quando possível) e cada botão vai direto ao checkout do seu plano. Produto de plano único: deixe vazio.</p>
            <Campo label="Checkout de Afiliado do 2º Plano" ajuda="Link go.hotmart.com do outro plano (ex.: Bienal). Sem ele, o 2º plano aparece sem botão direto." value={presellCheckout2} onChange={(v) => setPresellCheckout2(sanitizarUrl(v))} placeholder="https://go.hotmart.com/..." />
            <div className="grid gap-2 md:grid-cols-3">
              <Campo label="Nome do 2º plano" value={presellPlano2Nome} onChange={setPresellPlano2Nome} placeholder="Plano Bienal" />
              <Campo label="Preço do 2º plano (R$)" value={presellPlano2Preco} onChange={setPresellPlano2Preco} placeholder="180,00" inputMode="decimal" />
              <Campo label="Parcelamento do 2º plano" value={presellPlano2Parcelamento} onChange={setPresellPlano2Parcelamento} placeholder="12x de R$ 18,62" />
            </div>
          </div>
          <label className="mt-3 block text-sm text-slate-300">Regras do Produtor</label>
          <p className="text-xs text-slate-400">Puxadas da Mineração quando o produto veio de lá. A IA e o modelo honesto obedecem a estas regras.</p>
          <textarea value={presellRegras} onChange={(e) => setPresellRegras(e.target.value)} rows={4} placeholder="Ex.: apresentar-se como Representante Comercial / Afiliado Autorizado; sem promessas de prazo; sem desconto próprio; preço tabelado oficial." className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" />

          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => void gerarPaginaPropria()} disabled={gerandoPagina} className="rounded bg-green px-5 py-3 font-bold text-slate-900">{gerandoPagina ? "Gerando página…" : "Gerar e Publicar Página Própria"}</button>
            <button onClick={() => { if (formularioTemConteudo([presellNome, presellUrlOriginal, presellCheckout, presellRegras]) && !confirmarExcluir("Limpar os campos do gerador de página?\n\nIsso só limpa o formulário — a página já publicada continua no ar até você excluir na lista abaixo.")) return; setPresellProdutoId(""); setPresellNome(""); setPresellNicho(""); setPresellPreco(""); setPresellUrlOriginal(""); setPresellCheckout(""); setPresellCheckout2(""); setPresellPlano2Nome(""); setPresellPlano2Preco(""); setPresellPlano2Parcelamento(""); setPresellSlug(""); setPresellRegras(""); setMensagem("Campos do gerador limpos. A página publicada, se houver, continua no ar."); }} className="rounded border border-slate-500 px-4 py-3 text-slate-200">Limpar campos</button>
          </div>
          {presellAviso && <p className="mt-3 rounded bg-yellow-900/50 p-3 text-sm text-yellow-200">{presellAviso}</p>}

          {paginaGerada && (
            <div className="mt-6 rounded bg-navy p-4">
              <h3 className="font-bold">URL Final Publicada (pronta para Google Ads)</h3>
              <p className="mt-1 break-all text-green">{typeof window !== "undefined" ? `${window.location.origin}/p/${paginaGerada.slug}` : `/p/${paginaGerada.slug}`}</p>
              <p className="mt-1 text-sm text-slate-300">Fonte do texto: {paginaGerada.fonte} · Persistência: {paginaGerada.persistencia === "supabase" ? "Supabase — fica depois do redeploy" : "só memória do servidor — sem Supabase, some no redeploy"}</p>
              <p className="mt-1 text-sm text-slate-300">Já coloquei essa URL como link da campanha na aba Google Ads e alinhei os títulos/descrições dos rascunhos deste produto com a headline (até 30/90 caracteres).</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => void navigator.clipboard?.writeText(`${window.location.origin}/p/${paginaGerada.slug}`).then(() => setMensagem("URL da página própria copiada. Cole como URL final no Google Ads.")).catch(() => setMensagem("Não consegui copiar sozinho. Selecione a URL acima e copie com Ctrl+C."))} className="rounded bg-green px-4 py-2 font-bold text-slate-900">Copiar URL</button>
                <a href={`/p/${paginaGerada.slug}`} target="_blank" rel="noreferrer" className="rounded border border-green px-4 py-2 text-green">Visualizar Página</a>
                <button onClick={() => setAba("google-ads")} className="rounded border border-slate-500 px-4 py-2 text-slate-200">Ir para Google Ads</button>
                <button onClick={() => void excluirPaginaPropria(paginaGerada.slug, paginaGerada.produto)} className="rounded border border-red-500 px-4 py-2 text-red-300">Excluir esta página</button>
              </div>
              <p className="mt-2 text-xs text-red-300">Excluir tira a URL do ar. Se um anúncio aponta para ela, pause o anúncio ou troque a URL final antes.</p>

              <h3 className="mt-6 font-bold">Editor Rápido</h3>
              <p className="text-sm text-slate-400">Ajuste e salve — a página pública atualiza sem redeploy (com Supabase; sem ele, vale enquanto o servidor não reiniciar).</p>
              <Campo label="Headline" value={editHeadline} onChange={setEditHeadline} />
              <Campo label="Subheadline" value={editSubheadline} onChange={setEditSubheadline} />
              <label className="mt-3 block text-sm text-slate-300">Benefícios (um por linha: Título | Descrição)</label>
              <textarea value={editBeneficios} onChange={(e) => setEditBeneficios(e.target.value)} rows={5} className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" />
              <label className="mt-3 block text-sm text-slate-300">FAQ (um por linha: Pergunta | Resposta)</label>
              <p className="text-xs text-slate-400">Garantia de 7 dias é reembolso após a compra, não teste gratuito — o painel reescreve esse tipo de promessa ao salvar.</p>
              <textarea value={editFaq} onChange={(e) => setEditFaq(e.target.value)} rows={5} className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" />
              <div className="grid gap-2 md:grid-cols-2">
                <Campo label="Preço exibido (R$)" value={editPreco} onChange={setEditPreco} inputMode="decimal" />
                <Campo label="Link de checkout de afiliado" value={editCheckout} onChange={(v) => setEditCheckout(sanitizarUrl(v))} />
              </div>
              <button onClick={() => void salvarEdicaoPagina()} className="mt-4 rounded border border-green px-4 py-2 text-green">Salvar edição da página</button>
            </div>
          )}

          <div className="mt-6 rounded bg-navy p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold">Páginas próprias salvas ({paginasSalvas.length})</h3>
              <button onClick={() => void carregarPaginasSalvas()} className="rounded border border-slate-500 px-2 py-1 text-sm text-slate-200">Atualizar lista</button>
            </div>
            <p className="mt-1 text-sm text-slate-400">Páginas guardadas no servidor (Supabase, ou memória se o Supabase não estiver configurado). Excluir é uma por uma, com confirmação forte, porque a URL sai do ar — por isso aqui não tem “Excluir todos”.</p>
            {paginasSalvas.length === 0 && <p className="mt-2 text-sm text-slate-300">Nenhuma página salva encontrada no servidor agora. Gere uma acima.</p>}
            {paginasSalvas.map((pg) => (
              <div key={pg.slug} className="mt-2 flex flex-wrap items-center gap-2 rounded bg-card p-3 text-sm">
                <span className="font-bold">{pg.produto}</span>
                <span className="break-all text-slate-400">/p/{pg.slug} · {BRL(pg.preco)} · {pg.persistencia === "supabase" ? "Supabase" : "memória do servidor"}</span>
                <a href={`/p/${pg.slug}`} target="_blank" rel="noreferrer" className="rounded border border-green px-2 py-1 text-green">Visualizar</a>
                <button onClick={() => abrirPaginaSalva(pg)} className="rounded border border-green px-2 py-1 font-bold text-green">Editar</button>
                <button onClick={() => void excluirPaginaPropria(pg.slug, pg.produto)} className="rounded border border-red-500 px-2 py-1 text-red-300">Excluir</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {aba === "achar" && (
        <section className="mt-6 rounded bg-card p-4">
          <h2 className="text-xl font-bold">Achar anúncio que vende</h2>
          <p className="mt-1 text-sm text-slate-300">Anúncio que está no ar há muitos dias provavelmente está vendendo — é ele que vale analisar. A IA cria uma versão melhorada, com palavras próprias, e você aprova antes de usar. Nunca copie o original.</p>

          <h3 className="mt-4 font-bold">1. Buscar automaticamente na Biblioteca</h3>
          <p className="text-sm text-slate-300">Escolha o produto do Radar — o painel busca sozinho na API oficial da Biblioteca de Anúncios, só anúncios ativos no Brasil, os mais antigos primeiro. Precisa do token da Meta configurado (veja o README). Sem token, use o fluxo manual abaixo.</p>
          <label className="mt-2 block text-sm text-slate-300">Produto do Radar</label>
          <select value={produtoBuscaId} onChange={(e) => setProdutoBuscaId(e.target.value)} className="mt-1 w-full rounded bg-navy p-3">
            <option value="">Usar o produto da campanha atual / primeiro do Radar</option>
            {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome} — {p.nicho}</option>)}
          </select>
          <label className="mt-2 block text-sm text-slate-300">Ou digite o nicho / palavra-chave (opcional)</label>
          <input value={termoBusca} onChange={(e) => setTermoBusca(e.target.value)} placeholder="Ex.: emagrecimento" className="mt-1 w-full rounded bg-navy p-3" />
          <button onClick={buscarNaBiblioteca} disabled={buscandoBib} className="mt-3 rounded bg-green px-4 py-2 font-bold text-slate-900">{buscandoBib ? "Buscando…" : "Buscar automaticamente na Biblioteca"}</button>
          {erroBib && <p className="mt-3 rounded bg-yellow-900/50 p-3 text-sm text-yellow-200">{erroBib}</p>}
          {avisoBib && <p className="mt-3 text-sm text-slate-400">{avisoBib}</p>}
          {anunciosBib.length > 0 && (
            <div className="mt-4">
              <h3 className="font-bold">Anúncios encontrados ({anunciosBib.length}) — os mais antigos primeiro</h3>
              {anunciosBib.map((a) => (
                <article key={a.id} className="mt-2 rounded bg-navy p-3">
                  <p className="font-bold">{a.pagina} · {a.diasNoAr} dias no ar {a.plataformas.length > 0 && `· ${a.plataformas.join(", ")}`}</p>
                  <p className="mt-1 text-sm text-slate-300">{a.texto ? a.texto.slice(0, 300) : "Sem texto — veja o anúncio original."}{a.texto && a.texto.length > 300 ? "…" : ""}</p>
                  {a.snapshotUrl && <a className="text-green underline text-sm" href={a.snapshotUrl} target="_blank" rel="noreferrer">Ver anúncio original na Biblioteca</a>}
                  <div><button onClick={() => usarAnuncioDaBiblioteca(a)} disabled={carregandoIa} className="mt-2 rounded bg-green px-4 py-2 font-bold text-slate-900">Usar este anúncio — IA cria versão melhorada</button></div>
                </article>
              ))}
            </div>
          )}

          <h3 className="mt-6 font-bold">2. Ou cole manualmente (sempre funciona)</h3>
          <p className="text-sm text-slate-300">Abra a <a className="text-green underline" href="https://www.facebook.com/ads/library" target="_blank" rel="noreferrer">Biblioteca de Anúncios da Meta</a>, busque o nicho e cole o texto do anúncio aqui.</p>
          <input value={anuncioPagina} onChange={(e) => setAnuncioPagina(e.target.value)} placeholder="Página / anunciante" className="mt-4 w-full rounded bg-navy p-3" />
          <input type="number" value={anuncioDias} onChange={(e) => setAnuncioDias(Number(e.target.value))} placeholder="Dias no ar" className="mt-2 w-full rounded bg-navy p-3" />
          <textarea value={anuncioTexto} onChange={(e) => setAnuncioTexto(e.target.value)} placeholder="Cole aqui o texto do anúncio encontrado" rows={5} className="mt-2 w-full rounded bg-navy p-3" />
          <button onClick={() => analisarAnuncio()} disabled={carregandoIa} className="mt-3 rounded bg-green px-4 py-2 font-bold text-slate-900">{carregandoIa ? "Analisando…" : "Analisar e criar versão melhorada"}</button>
          {iaTexto && <pre className="mt-4 whitespace-pre-wrap rounded bg-navy p-3 text-sm">{iaTexto}</pre>}
          {anunciosSalvos.length > 0 && (
            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">Anúncios analisados ({anunciosSalvos.length})</h3><button onClick={excluirTodosAnunciosSalvos} className="rounded border border-red-500 px-2 py-1 text-sm text-red-300">Excluir todos</button></div>
              {anunciosSalvos.map((a) => (
                <div key={a.id} className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-300">
                  <span>{a.titulo} · {a.diasNoAr} dias no ar · {a.data}</span>
                  <button onClick={() => excluirAnuncioSalvo(a)} className="rounded border border-red-500 px-2 py-1 text-red-300">Excluir</button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {aba === "aprovar" && (
        <section className="mt-6 rounded bg-card p-4">
          <h2 className="text-xl font-bold">Aprovar campanha</h2>
          {metaStatus && (
            <p className={`mt-2 rounded p-3 text-sm ${metaStatus.status === "conectada" ? "bg-green/20 text-green-200" : "bg-yellow-900/50 text-yellow-200"}`}>
              Meta: {metaStatus.status === "conectada" ? `conectada de verdade — ${metaStatus.contaNome || metaStatus.contaId}` : metaStatus.mensagem}
            </p>
          )}
          {!produtoSel ? <p className="mt-2 text-slate-300">Escolha um produto no Radar primeiro, ou analise um anúncio na aba Achar anúncio.</p> : (
            <>
              <p className="mt-2">Produto: <b>{produtoSel.nome}</b> · Comissão {BRL(produtoSel.comissao)} por venda</p>
              <p className="mt-1 text-sm text-yellow-200">Começa como TESTE: R$ {orcamento}/dia, até 3 dias, 3 criativos A/B/C. Nível A: com R$ 25 sem vender, pausa para conferir política/link/clique/CPC (isso não prova que o produto não vende; validação é o Nível B).</p>
              <p className="mt-1 text-sm text-slate-300">Nada é publicado e nenhum dinheiro é gasto sem a sua aprovação aqui — e a publicação real só acontece com a Meta validada na tela Conexões.</p>
              <label className="mt-4 block text-sm">Orçamento por dia: R$ {orcamento}</label>
              <input type="range" min={10} max={100} step={5} value={orcamento} onChange={(e) => setOrcamento(Number(e.target.value))} className="w-full" />
              <div className="mt-2 flex gap-2"><button onClick={() => chamarIa(`Crie 3 criativos (A, B e C) para vender ${produtoSel.nome}, nicho ${produtoSel.nicho}, preço ${BRL(produtoSel.preco)}. Português simples, sem promessa de resultado rápido.`)} className="rounded border border-green px-4 py-2 text-green">Pedir 3 criativos à IA</button>
              <button onClick={() => void aprovarCampanha()} className="rounded bg-green px-4 py-2 font-bold text-slate-900">{metaStatus?.status === "conectada" ? "Aprovar campanha" : "Aprovar e salvar como teste"}</button></div>
              {carregandoIa && <p className="mt-3 text-sm">A IA está escrevendo…</p>}
              {iaTexto && <pre className="mt-3 whitespace-pre-wrap rounded bg-navy p-3 text-sm">{iaTexto}</pre>}
            </>
          )}
          {campanhas.length > 0 && (
            <div className="mt-6 rounded bg-navy p-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">Campanhas/testes salvos ({campanhas.length})</h3><button onClick={excluirTodasCampanhas} className="rounded border border-red-500 px-2 py-1 text-sm text-red-300">Excluir todos</button></div>
              <p className="mt-1 text-sm text-slate-400">Excluir tira a campanha só deste painel — não pausa nem apaga nada no Gerenciador de Anúncios.</p>
              {campanhas.map((c) => (
                <div key={c.id} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span><b>{c.produtoNome}</b> · {c.status} · R$ {c.orcamentoDia}/dia · {c.criadaEm}</span>
                  <button onClick={() => excluirCampanha(c)} className="rounded border border-red-500 px-2 py-1 text-red-300">Excluir</button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {aba === "resultados" && (
        <section className="mt-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded bg-card p-4"><p className="text-sm text-slate-400">Gasto</p><p className="text-xl font-bold">{BRL(totais.gasto)}</p></div>
            <div className="rounded bg-card p-4"><p className="text-sm text-slate-400">Receita (comissões)</p><p className="text-xl font-bold">{BRL(totais.receita)}</p></div>
            <div className="rounded bg-card p-4"><p className="text-sm text-slate-400">Lucro</p><p className="text-xl font-bold">{BRL(totais.lucro)}</p></div>
          </div>
          {campanhas.length === 0 && <p className="mt-4 text-slate-300">Nenhuma campanha ainda. Monte uma no Radar.</p>}
          {campanhas.length > 0 && <div className="mt-4 flex flex-wrap items-center gap-2"><h3 className="font-bold">Campanhas/testes ({campanhas.length})</h3><button onClick={excluirTodasCampanhas} className="rounded border border-red-500 px-2 py-1 text-sm text-red-300">Excluir todos</button></div>}
          {campanhas.map((c) => (
            <article key={c.id} className="mt-4 rounded bg-card p-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{c.produtoNome} · {c.status} · R$ {c.orcamentoDia}/dia · {c.criadaEm}</h3><button onClick={() => excluirCampanha(c)} className="rounded border border-red-500 px-2 py-1 text-sm text-red-300">Excluir</button></div>
              {c.criativos.map((cr) => (
                <div key={cr.id} className="mt-2 rounded bg-navy p-3 text-sm">
                  <p>Criativo {cr.nome}: gasto {BRL(cr.gasto)} · vendas {cr.vendas} · custo/venda {BRL(custoPorVenda(cr.gasto, cr.vendas))} {devePausarCriativo(cr.gasto, cr.vendas) && <span className="text-red-400 font-bold">— PAUSAR E CONFERIR (Nível A): gastou R$ 25 sem vender — cheque política/link/clique/CPC; isso não prova que o produto não vende</span>}</p>
                  <div className="mt-2 flex gap-2"><button onClick={() => registrarResultado(c.id, cr.id, 10, 0)} className="rounded border border-slate-500 px-2 py-1">+ R$ 10 gasto</button><button onClick={() => registrarResultado(c.id, cr.id, 0, 1)} className="rounded border border-green px-2 py-1 text-green">+ 1 venda</button></div>
                </div>
              ))}
            </article>
          ))}
          {rascunhosGoogle.length > 0 && (
            <div className="mt-6 rounded bg-card p-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">Google Ads — gasto e vendas (anote como o Google Ads mostra)</h3><button onClick={excluirTodosRascunhosGoogle} className="rounded border border-red-500 px-2 py-1 text-sm text-red-300">Excluir todos os rascunhos</button></div>
              <p className="mt-1 text-sm text-slate-300">O gasto do Google entra no mesmo total acima: o lucro real é comissões recebidas − (gasto Meta + gasto Google). Anote aqui o que o Google Ads mostrar — o painel não lê o gasto sozinho.</p>
              {rascunhosGoogle.map((r) => (
                <div key={r.id} className="mt-2 rounded bg-navy p-3 text-sm">
                  <p>{r.produtoNome} ({r.status === "aprovado" ? "aprovado" : "rascunho"}): gasto {BRL(r.gasto)} · vendas {r.vendas} · custo/venda {BRL(custoPorVenda(r.gasto, r.vendas))} {devePausarCriativo(r.gasto, r.vendas) && <span className="text-red-400 font-bold">— PAUSAR E CONFERIR (Nível A): gastou R$ 25 sem vender — cheque política/link/clique/CPC; isso não prova que o produto não vende</span>}</p>
                  <div className="mt-2 flex flex-wrap gap-2"><button onClick={() => registrarResultadoGoogle(r.id, 10, 0)} className="rounded border border-slate-500 px-2 py-1">+ R$ 10 gasto</button><button onClick={() => registrarResultadoGoogle(r.id, 0, 1)} className="rounded border border-green px-2 py-1 text-green">+ 1 venda</button><button onClick={() => excluirRascunhoGoogle(r)} className="rounded border border-red-500 px-2 py-1 text-red-300">Excluir rascunho</button></div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-6 rounded bg-card p-4">
            <h3 className="font-bold">Vendas de verdade (chegaram por webhook)</h3>
            {!vendasPersistindo && <p className="mt-1 text-sm text-yellow-200">Atenção: as vendas estão guardadas só na memória do servidor — se o site reiniciar, elas somem. Para guardar de verdade, configure o Supabase com SUPABASE_SERVICE_ROLE_KEY (veja o README).</p>}
            {vendasReais.length === 0 ? (
              <p className="mt-2 text-sm text-slate-300">Nenhuma venda chegou ainda. Quando uma venda for aprovada na plataforma, ela aparece aqui sozinha — sem você digitar nada. O lucro real é: comissões recebidas − gasto em anúncios.</p>
            ) : (
              <>
                <p className="mt-2 text-sm">Comissões recebidas: <b>{BRL(vendasReais.reduce((s, v) => s + v.comissao, 0))}</b> · Gasto em anúncios (Meta + Google): {BRL(totais.gasto)} · <b>Lucro real: {BRL(vendasReais.reduce((s, v) => s + v.comissao, 0) - totais.gasto)}</b></p>
                {vendasReais.map((v) => (
                  <p key={v.id} className="mt-2 text-sm text-slate-300">✅ {v.produto} · {v.plataforma} · {BRL(v.valor)} (comissão {BRL(v.comissao)}) · {v.data} · pedido {v.pedidoId}</p>
                ))}
              </>
            )}
          </div>
          <div className="mt-6 rounded bg-card p-4">
            <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">Diário de aprendizado da IA ({aprendizados.length})</h3>{aprendizados.length > 0 && <button onClick={excluirTodosAprendizados} className="rounded border border-red-500 px-2 py-1 text-sm text-red-300">Excluir todos</button>}</div>
            <p className="text-sm text-slate-400">Cada erro e acerto registrado aqui influencia a próxima campanha.</p>
            {aprendizados.length === 0 && <p className="mt-2 text-sm text-slate-300">Diário vazio.</p>}
            {aprendizados.map((a) => (
              <div key={a.id} className="mt-2 flex flex-wrap items-start gap-2 text-sm">
                <span className="flex-1">{a.tipo === "erro" ? "❌" : "✅"} {a.texto} <span className="text-slate-500">({a.data})</span></span>
                <button onClick={() => excluirAprendizado(a)} className="rounded border border-red-500 px-2 py-1 text-red-300">Excluir</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {aba === "metodo" && (
        <section className="mt-6 rounded bg-card p-4">
          <h2 className="text-xl font-bold">Método de Teste Validado</h2>
          <p className="mt-1 font-bold text-green">Regra de ouro: nada escala sem uma venda validada no teste.</p>
          <ol className="mt-3 list-decimal pl-5 text-slate-200">
            <li><b>Gate 0 primeiro:</b> confira o canal antes do produto. Google Ads é o utilizável hoje; Meta está bloqueado para você (só rascunho, código preservado) e TikTok está não verificado.</li>
            <li>Teste pequeno: R$ {REGRAS.orcamentoDia}/dia (histórico do método: até {REGRAS.diasMaxTeste} dias, {BRL(gastoMaxTeste())} de referência inicial), 1 canal por vez.</li>
            <li>3 criativos ao mesmo tempo: A, B e C.</li>
            <li><b>Nível A — fumaça (R$ {REGRAS.nivelAFumaca}):</b> pausa para conferir quem gastar isso sem vender. Só reprova por política, link quebrado, zero clique qualificado ou CPC acima do CPC máximo. <b>R$ 25 não prova que o produto não vende.</b></li>
            <li><b>Nível B — validação (1x a 2x a comissão líquida):</b> perda máxima pré-aprovada, calculada na Mineração para cada produto, antes de declarar o produto reprovado por falta de venda. Escolha 1x ou 2x antes de ligar e registre.</li>
            <li>Mantenha quem vende com custo menor que a comissão.</li>
            <li>Escale devagar, de R$ {REGRAS.passoEscala} em R$ {REGRAS.passoEscala} por dia, sempre com sua aprovação.</li>
          </ol>
          <p className="mt-3 text-slate-300">Ciclo da IA: testa → mede → corta ou mantém → anota no diário → a próxima campanha já nasce melhor.</p>
        </section>
      )}

      {aba === "conexoes" && (
        <section className="mt-6">
          <p className="rounded bg-yellow-900/50 p-3 text-sm text-yellow-200">Aqui nada é &quot;exemplo&quot;: a Meta só aparece como conectada depois que o token e a conta de anúncios são validados de verdade na API da Meta, e cada plataforma só aparece como recebendo depois que uma venda chega de verdade pelo webhook. Nunca digite sua senha do Facebook aqui — a autorização é na página oficial da Meta. Tokens e segredos ficam só no servidor (variáveis da Vercel), nunca neste navegador.</p>
          <button onClick={() => void verificarConexoes()} disabled={carregandoStatus} className="mt-4 rounded bg-green px-4 py-2 font-bold text-slate-900">{carregandoStatus ? "Verificando…" : "Verificar conexões de novo"}</button>

          <article className="mt-4 rounded bg-card p-4">
            <h3 className="font-bold">Meta / Facebook Ads {metaStatus ? (metaStatus.status === "conectada" ? "✅ Conectada de verdade" : "— não conectada") : "— toque em verificar"}</h3>
            <p className="mt-1 text-sm text-slate-300">Criar campanhas e ler resultados. Precisa do Gerenciador de Negócios e de uma conta de anúncios.</p>
            {metaStatus && <p className="mt-2 text-sm text-slate-200">{metaStatus.mensagem}</p>}
            {metaStatus?.contaNome && <p className="mt-1 text-sm text-slate-400">Conta: {metaStatus.contaNome} ({metaStatus.contaId}) · {metaStatus.contaStatus} · Permissões: {metaStatus.permissoes.join(", ") || "nenhuma listada"}</p>}
            <p className="mt-2 text-sm text-slate-400">Passo a passo (detalhes no README): 1. Crie o Gerenciador de Negócios em business.facebook.com e adicione sua conta de anúncios e sua Página. 2. No Meta for Developers, crie um app e peça ads_read e ads_management. 3. Gere o token de longa duração. 4. Na Vercel, em Settings → Environment Variables, crie META_ADS_TOKEN (Secret) com o token e META_ADS_ACCOUNT_ID (só o número, sem &quot;act_&quot;) com o ID da conta. 5. Faça Redeploy e toque em &quot;Verificar conexões de novo&quot;.</p>
          </article>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {conexoes.filter((c) => c.id !== "meta").map((c) => {
              const st = webhookStatus[c.id];
              const recebendo = st?.status === "recebendo";
              return (
                <article key={c.id} className="rounded bg-card p-4">
                  <h3 className="font-bold">{c.nome} {st ? (recebendo ? "✅ Recebendo vendas" : "⏳ Aguardando a primeira venda") : "— toque em verificar"}</h3>
                  <p className="mt-1 text-sm text-slate-300">{c.descricao}</p>
                  {st && (
                    <>
                      <p className="mt-2 text-sm text-slate-400">Endereço do webhook (cole no painel da {c.nome}):</p>
                      <p className="mt-1 break-all rounded bg-navy p-2 text-sm text-green">{st.webhookUrl}</p>
                      <button onClick={() => { void navigator.clipboard?.writeText(st.webhookUrl); setMensagem(`Endereço do webhook da ${c.nome} copiado. Cole no painel da plataforma.`); }} className="mt-2 rounded border border-green px-3 py-1 text-sm text-green">Copiar endereço do webhook</button>
                      <p className="mt-2 text-sm text-slate-300">{recebendo ? `Vendas recebidas: ${st.totalVendas}${st.ultimaVenda ? ` · última: ${st.ultimaVenda.produto} — ${BRL(st.ultimaVenda.valor)} (comissão ${BRL(st.ultimaVenda.comissao)}) em ${st.ultimaVenda.data}` : ""}` : "Nenhuma venda chegou ainda. Depois de colar o endereço na plataforma, faça uma venda de teste (ou use o botão de teste da plataforma) — a primeira venda muda este cartão para “Recebendo vendas”."}</p>
                      <p className="mt-1 text-sm text-slate-400">{st.configurado ? "Segredo do webhook configurado no servidor ✅" : "Segredo do webhook ainda não configurado no servidor — as vendas chegam, mas sem conferência de autenticidade. Veja o README."}</p>
                      <p className="mt-2 text-sm text-slate-400">{st.passoAPasso}</p>
                    </>
                  )}
                </article>
              );
            })}
          </div>
          <p className="mt-4 text-sm text-slate-400">O passo a passo completo de cada plataforma, com os nomes das variáveis, está no README. Sem token da Meta e sem webhook, as campanhas ficam salvas como teste.</p>
        </section>
      )}

      {aba === "google-ads" && (
        <section className="mt-6">
          <div className="rounded bg-card p-4">
            <h2 className="text-xl font-bold">Google Ads — comece por aqui</h2>
            <p className="mt-1 text-sm text-slate-300">Suas contas da Meta estão desativadas e a Meta fica guardada para depois — nada dela foi apagado. No Google Ads você começa do zero: o anúncio aparece para quem pesquisa no Google. Para anunciar de verdade você precisa de 3 coisas: <b>1. uma conta no Google Ads</b> (crie em ads.google.com), <b>2. uma campanha</b> (o painel monta o rascunho abaixo) e <b>3. um token de desenvolvedor da API</b> só se quiser que o painel valide a conta sozinho. Sem o token, o rascunho continua funcionando — você cria a campanha copiando os dados.</p>
            <p className="mt-2 text-sm text-yellow-200">Como na Meta: nada é publicado e nenhum dinheiro é gasto sem a sua aprovação. A criação automática da campanha pela API do Google Ads ainda NÃO está ligada — aprovar aqui só marca o rascunho como aprovado; a campanha é criada por você em ads.google.com com os dados copiados.</p>
            <button onClick={() => void verificarConexoes()} disabled={carregandoStatus} className="mt-4 rounded bg-green px-4 py-2 font-bold text-slate-900">{carregandoStatus ? "Verificando…" : "Verificar Google Ads de novo"}</button>
            {googleStatus && (
              <p className={`mt-3 rounded p-3 text-sm ${googleStatus.status === "conectada" ? "bg-green/20 text-green-200" : "bg-yellow-900/50 text-yellow-200"}`}>
                Google Ads: {googleStatus.status === "conectada" ? `conectado de verdade — ${googleStatus.customerNome || googleStatus.customerId}` : googleStatus.mensagem}
              </p>
            )}
            {!googleStatus && <p className="mt-3 text-sm text-slate-400">Toque em verificar para checar a conexão com o Google Ads.</p>}
            <p className="mt-2 text-sm text-slate-400">Passo a passo (detalhes no README): 1. Crie a conta em ads.google.com. 2. Em Ferramentas → Central da API, peça o acesso à API e anote o token de desenvolvedor. 3. Autorize a conta Google (OAuth) para gerar o token de acesso. 4. Na Vercel, em Settings → Environment Variables, crie GOOGLE_ADS_DEVELOPER_TOKEN, GOOGLE_ADS_CLIENT_CUSTOMER_ID e GOOGLE_ADS_ACCESS_TOKEN (todos Secret). 5. Faça Redeploy e toque em &quot;Verificar Google Ads de novo&quot;.</p>
          </div>

          <div className="mt-4 rounded bg-card p-4">
            <h3 className="font-bold">Montar o rascunho da campanha (Pesquisa no Google)</h3>
            <p className="mt-1 text-sm text-slate-300">Escolha o produto do Radar, cole o link da página de vendas e o painel monta títulos (até 30 letras), descrições (até 90 letras), palavras-chave e o orçamento do teste: R$ {googleOrcamento}/dia, até 3 dias, Nível A de R$ 25 (fumaça) e Nível B de 1x a 2x a comissão líquida — o Método em 2 níveis, começando pelo Google Ads.</p>
            <label className="mt-3 block text-sm text-slate-300">Produto do Radar</label>
            <select value={googleProdutoId} onChange={(e) => setGoogleProdutoId(e.target.value)} className="mt-1 w-full rounded bg-navy p-3">
              <option value="">Usar o produto da campanha atual / primeiro do Radar</option>
              {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome} — {p.nicho}</option>)}
            </select>
            <label className="mt-2 block text-sm text-slate-300">Link da página de vendas (onde o cliente cai depois do clique)</label>
            <input value={googleLandingUrl} onChange={(e) => setGoogleLandingUrl(sanitizarUrl(e.target.value))} placeholder="https://exemplo.com/pagina-do-produto" className="mt-1 w-full rounded bg-navy p-3" />
            <label className="mt-3 block text-sm">Orçamento por dia: R$ {googleOrcamento}</label>
            <input type="range" min={10} max={100} step={5} value={googleOrcamento} onChange={(e) => setGoogleOrcamento(Number(e.target.value))} className="w-full" />
            <div className="mt-2 flex flex-wrap gap-2">
              <button onClick={() => { const p = produtos.find((x) => x.id === googleProdutoId) || produtoSel || produtos[0]; if (p) void chamarIa(`Crie um anúncio de Pesquisa do Google Ads para ${p.nome}, nicho ${p.nicho}, preço oficial R$ ${p.preco}. Responda SOMENTE nestas seções, uma linha por item, numerada: "Títulos:" com até 15 títulos, cada um com NO MÁXIMO 30 caracteres, frase completa, sem reticências, sem duplicados; "Descrições:" com até 4 descrições, cada uma com NO MÁXIMO 90 caracteres, frase completa; "Palavras-chave:" com 10 frases de 2 a 5 palavras de intenção de busca (nunca palavra solta, nunca nicho com barra/parênteses); "Negativas:" com grátis, pdf grátis, download, torrent, emprego, vaga. Português simples, sem promessa de prazo/desconto/resultado, sem se passar pelo produtor (afiliado autorizado).`, (texto) => formatarAnuncioGoogle(validarTextoIaGoogle(texto, { nicho: p.nicho, nome: p.nome, preco: p.preco })) + "\n\n(Texto da IA validado pelo painel: título acima de 30, duplicado ou com reticências foi descartado/corrigido e completado com o modelo do painel.)"); }} className="rounded border border-green px-4 py-2 text-green">Pedir títulos e palavras-chave à IA</button>
              <button onClick={montarRascunhoGoogle} className="rounded bg-green px-4 py-2 font-bold text-slate-900">Montar rascunho Google Ads</button>
            </div>
            {carregandoIa && <p className="mt-3 text-sm">A IA está escrevendo…</p>}
            {iaTexto && <pre className="mt-3 whitespace-pre-wrap rounded bg-navy p-3 text-sm">{iaTexto}</pre>}
          </div>

          {rascunhosGoogle.length > 0 && (
            <div className="mt-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">Rascunhos do Google Ads ({rascunhosGoogle.length}) — nenhum foi criado no Google ainda</h3><button onClick={excluirTodosRascunhosGoogle} className="rounded border border-red-500 px-2 py-1 text-sm text-red-300">Excluir todos</button></div>
              <p className="mt-1 text-sm text-slate-400">Excluir tira o rascunho só deste painel — não apaga campanha criada em ads.google.com.</p>
              {rascunhosGoogle.map((r) => (
                <article key={r.id} className="mt-3 rounded bg-card p-4">
                  <p className="font-bold">{r.produtoNome} · {r.status === "aprovado" ? "✅ Aprovado (rascunho — crie em ads.google.com)" : "Rascunho"} · R$ {r.orcamentoDia}/dia · {r.criadaEm}</p>
                  <p className="mt-1 text-sm text-slate-300">Página: {r.landingUrl}</p>
                  <p className="mt-2 text-sm font-bold">Títulos:</p>
                  {r.titulos.map((t, i) => <p key={i} className="text-sm text-slate-300">• {t}</p>)}
                  <p className="mt-2 text-sm font-bold">Descrições:</p>
                  {r.descricoes.map((t, i) => <p key={i} className="text-sm text-slate-300">• {t}</p>)}
                  <p className="mt-2 text-sm font-bold">Palavras-chave (frase ou exata):</p>
                  <p className="text-sm text-slate-300">{r.palavrasChave.map((k) => `"${k}"`).join(" · ")}</p>
                  {(r.palavrasNegativas?.length ?? 0) > 0 && (<><p className="mt-2 text-sm font-bold">Negativas sugeridas:</p><p className="text-sm text-slate-300">{r.palavrasNegativas?.join(" · ")}</p></>)}
                  <p className="mt-2 text-sm text-slate-300">Gasto anotado: {BRL(r.gasto)} · Vendas: {r.vendas}</p>
                  <pre className="mt-3 whitespace-pre-wrap rounded bg-navy p-3 text-sm">{resumoParaCopiar(r)}</pre>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => copiarRascunhoGoogle(r)} className="rounded bg-green px-4 py-2 font-bold text-slate-900">Copiar rascunho</button>
                    {r.status !== "aprovado" && <button onClick={() => aprovarRascunhoGoogle(r.id)} className="rounded border border-green px-4 py-2 text-green">Aprovar rascunho</button>}
                    <button onClick={() => excluirRascunhoGoogle(r)} className="rounded border border-red-500 px-4 py-2 text-red-300">Excluir rascunho</button>
                  </div>
                  <p className="mt-2 text-xs text-slate-400">Aprovar aqui não cria a campanha no Google sozinho. Depois de aprovar, copie o rascunho e crie a campanha de Pesquisa em ads.google.com — depois anote o gasto e as vendas na tela Resultados.</p>
                </article>
              ))}
            </div>
          )}
          {rascunhosGoogle.length === 0 && <p className="mt-4 text-sm text-slate-300">Nenhum rascunho ainda. Monte o primeiro acima — é de graça e não gasta nada.</p>}
        </section>
      )}

      {aba === "primeiro-teste" && (
        <section className="mt-6 rounded bg-card p-4">
          <h2 className="text-xl font-bold">Seu primeiro teste — passo a passo</h2>
          <p className="mt-1 text-sm text-slate-300">Gate 0 primeiro (Google Ads ativo; Meta bloqueado/rascunho; TikTok não verificado). Método em 2 níveis: R$ 20/dia, 3 criativos A/B/C, Nível A R$ 25 de fumaça (não prova que não vende) e Nível B de 1x a 2x a comissão líquida para validar venda. Só escala depois da primeira venda validada. Nada é publicado e nenhum dinheiro é gasto sem a sua aprovação na tela Aprovar.</p>
          {(() => {
            const kiwifyOk = webhookStatus.kiwify?.status === "recebendo";
            const passos = [
              { feito: metaStatus?.status === "conectada", texto: "1. Conectar a Meta de verdade — token + conta de anúncios validados na tela Conexões.", botao: "Ir para Conexões", ir: "conexoes" as Aba },
              { feito: kiwifyOk, texto: "2. Conectar o webhook da Kiwify — cole o endereço do webhook no painel da Kiwify e aguarde a primeira venda (ou o teste da Kiwify).", botao: "Ir para Conexões", ir: "conexoes" as Aba },
              { feito: Boolean(produtoSel), texto: "3. Escolher um produto no Radar — é ele que a campanha vai vender.", botao: "Ir para o Radar", ir: "radar" as Aba },
              { feito: Boolean(produtoSel && iaTexto), texto: "4. A IA monta a campanha — na tela Aprovar, peça os 3 criativos (A, B e C).", botao: "Ir para Aprovar", ir: "aprovar" as Aba },
              { feito: campanhas.length > 0, texto: "5. Você aprova — só depois da sua aprovação a campanha vale. Sem Meta validada, ela fica salva como teste e não sobe.", botao: "Ir para Aprovar", ir: "aprovar" as Aba },
              { feito: campanhas.length > 0, texto: "6. Teste salvo — acompanhe gasto e vendas na tela Resultados. O lucro real aparece quando a primeira venda chegar pelo webhook.", botao: "Ir para Resultados", ir: "resultados" as Aba },
            ];
            return (
              <ol className="mt-4 space-y-3">
                {passos.map((p, i) => (
                  <li key={i} className="rounded bg-navy p-3">
                    <p className="text-sm">{p.feito ? "✅" : "⬜"} {p.texto}</p>
                    {!p.feito && <button onClick={() => setAba(p.ir)} className="mt-2 rounded border border-green px-3 py-1 text-sm text-green">{p.botao}</button>}
                  </li>
                ))}
              </ol>
            );
          })()}
          <button onClick={() => void verificarConexoes()} disabled={carregandoStatus} className="mt-4 rounded bg-green px-4 py-2 font-bold text-slate-900">{carregandoStatus ? "Verificando…" : "Atualizar o passo a passo"}</button>
        </section>
      )}
    </main>
  );
}
