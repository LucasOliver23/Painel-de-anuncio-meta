"use client";

import { useEffect, useMemo, useState } from "react";
import { gastoGoogle, montarRascunhoGoogleAds, resumoParaCopiar, vendasGoogle } from "../lib/google-ads";
import { REGRAS, custoPorVenda, devePausarCriativo, gastoMaxTeste, lucro, podeEscalar, roas } from "../lib/rules";
import { APRENDIZADOS_EXEMPLO, CONEXOES_INICIAIS, PRODUTOS_EXEMPLO } from "../lib/seed";
import { load, save } from "../lib/store";
import { supabase, supabaseConfigured } from "../lib/supabase";
import type { AnuncioBiblioteca, AnuncioEncontrado, Aprendizado, Campanha, Conexao, GoogleAdsDraft, GoogleAdsStatusApi, MetaStatusApi, Produto, VendaReal, WebhookStatusApi } from "../lib/types";

type Aba = "inicio" | "radar" | "achar" | "aprovar" | "resultados" | "metodo" | "conexoes" | "google-ads" | "primeiro-teste";
const ABAS: { id: Aba; nome: string }[] = [
  { id: "inicio", nome: "Início" },
  { id: "radar", nome: "Radar" },
  { id: "achar", nome: "Achar anúncio" },
  { id: "aprovar", nome: "Aprovar" },
  { id: "resultados", nome: "Resultados" },
  { id: "metodo", nome: "Método" },
  { id: "conexoes", nome: "Conexões" },
  { id: "google-ads", nome: "Google Ads" },
  { id: "primeiro-teste", nome: "Primeiro teste" },
];

const BRL = (v: number) => v.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });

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
  const [rascunhosGoogle, setRascunhosGoogle] = useState<GoogleAdsDraft[]>(() => load("rascunhosGoogle", []));
  const [googleProdutoId, setGoogleProdutoId] = useState<string>("");
  const [googleLandingUrl, setGoogleLandingUrl] = useState("");
  const [googleOrcamento, setGoogleOrcamento] = useState<number>(REGRAS.orcamentoDia);

  useEffect(() => { save("produtos", produtos); }, [produtos]);
  useEffect(() => { save("campanhas", campanhas); }, [campanhas]);
  useEffect(() => { save("aprendizados", aprendizados); }, [aprendizados]);
  useEffect(() => { save("conexoes", conexoes); }, [conexoes]);
  useEffect(() => { save("anuncios", anunciosSalvos); }, [anunciosSalvos]);
  useEffect(() => { save("rascunhosGoogle", rascunhosGoogle); }, [rascunhosGoogle]);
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

  async function chamarIa(prompt: string) {
    setCarregandoIa(true); setIaTexto("");
    try {
      const r = await fetch("/api/ai", { body: JSON.stringify({ prompt }), headers: { "Content-Type": "application/json" }, method: "POST" });
      const d = await r.json();
      setIaTexto(d.texto || d.error || "Sem resposta.");
    } catch { setIaTexto("Falha ao falar com a IA. Tente de novo."); }
    setCarregandoIa(false);
  }

  function montarCampanha(p: Produto) {
    setProdutoSel(p); setOrcamento(REGRAS.orcamentoDia); setAba("aprovar");
    setMensagem("Campanha montada como TESTE. Nada sobe sem você aprovar abaixo.");
  }
  function adicionarProduto() {
    const preco = Number(String(novoPreco).replace(",", "."));
    const comissao = Number(String(novaComissao).replace(",", "."));
    if (!novoNome.trim() || !preco || !comissao) { setMensagem("Preencha nome, preço e comissão do produto."); return; }
    const novo: Produto = { id: `p-${Date.now()}`, nome: novoNome.trim(), plataforma: "Kiwify", nicho: novoNicho.trim() || "Emagrecimento", preco, comissao, motivo: "Produto real que você escolheu na Kiwify.", exemplo: false, link: novoLink.trim() || undefined };
    const lista = [...produtos, novo]; setProdutos(lista); save("produtos", lista);
    setNovoNome(""); setNovoPreco(""); setNovaComissao(""); setNovoLink("");
    setMensagem("Produto adicionado ao Radar. Agora clique em Montar campanha com este produto.");
  }
  function removerProduto(id: string) {
    const lista = produtos.filter((x) => x.id !== id); setProdutos(lista); save("produtos", lista);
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
    const rascunho = montarRascunhoGoogleAds(p, { landingUrl: googleLandingUrl.trim(), orcamentoDia: googleOrcamento });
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
        setAprendizados([{ data: new Date().toLocaleDateString("pt-BR"), id: `a-${Date.now()}`, texto: `Erro: criativo ${cr.nome} de ${c.produtoNome} gastou ${BRL(novoGasto)} sem vender. Pausado — não repetir esse gancho.`, tipo: "erro" }, ...aprendizados]);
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
          <div className="rounded bg-card p-4 md:col-span-3"><h2 className="font-bold">Como funciona, em 3 passos</h2><p className="mt-1 text-slate-300">1. Ache um produto no Radar ou um anúncio que vende na Biblioteca de Anúncios. 2. A IA monta a campanha e você aprova. 3. Teste pequeno primeiro — só escala depois da primeira venda validada.</p></div>
        </section>
      )}

      {aba === "radar" && (
        <>
        <section className="mt-6 grid gap-4 md:grid-cols-2">
          {produtos.map((p) => (
            <article key={p.id} className="rounded bg-card p-4">
              <h2 className="font-bold">{p.nome}</h2>
              <p className="text-sm text-slate-400">{p.plataforma} · {p.nicho} · Preço {BRL(p.preco)} · Comissão {BRL(p.comissao)}</p>
              <p className="mt-2 text-sm text-slate-300">Por que a IA escolheu: {p.motivo}</p>
              {p.exemplo && <p className="text-xs text-yellow-300">Produto de exemplo — troque pelos seus.</p>}
              {p.link && <p className="mt-1 break-all text-xs text-slate-400">Link: {p.link}</p>}
              <button onClick={() => montarCampanha(p)} className="mt-3 rounded bg-green px-4 py-2 font-bold text-slate-900">Montar campanha com este produto</button>
              <button onClick={() => removerProduto(p.id)} className="ml-2 mt-3 rounded border border-slate-600 px-3 py-2 text-sm text-slate-300">Remover</button>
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
          <input value={novoLink} onChange={(e) => setNovoLink(e.target.value)} placeholder="https://kiwify.app/..." className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2" />
          <button onClick={adicionarProduto} className="mt-4 rounded bg-green px-4 py-2 font-bold text-slate-900">Adicionar ao Radar</button>
        </section>
        </>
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
          {anunciosSalvos.length > 0 && <div className="mt-4"><h3 className="font-bold">Anúncios analisados</h3>{anunciosSalvos.map((a) => <p key={a.id} className="text-sm text-slate-300">{a.titulo} · {a.diasNoAr} dias no ar · {a.data}</p>)}</div>}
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
              <p className="mt-1 text-sm text-yellow-200">Começa como TESTE: R$ {orcamento}/dia, até 3 dias, 3 criativos A/B/C. Corte: pausa quem gastar R$ 25 sem vender.</p>
              <p className="mt-1 text-sm text-slate-300">Nada é publicado e nenhum dinheiro é gasto sem a sua aprovação aqui — e a publicação real só acontece com a Meta validada na tela Conexões.</p>
              <label className="mt-4 block text-sm">Orçamento por dia: R$ {orcamento}</label>
              <input type="range" min={10} max={100} step={5} value={orcamento} onChange={(e) => setOrcamento(Number(e.target.value))} className="w-full" />
              <div className="mt-2 flex gap-2"><button onClick={() => chamarIa(`Crie 3 criativos (A, B e C) para vender ${produtoSel.nome}, nicho ${produtoSel.nicho}, preço ${BRL(produtoSel.preco)}. Português simples, sem promessa de resultado rápido.`)} className="rounded border border-green px-4 py-2 text-green">Pedir 3 criativos à IA</button>
              <button onClick={() => void aprovarCampanha()} className="rounded bg-green px-4 py-2 font-bold text-slate-900">{metaStatus?.status === "conectada" ? "Aprovar campanha" : "Aprovar e salvar como teste"}</button></div>
              {carregandoIa && <p className="mt-3 text-sm">A IA está escrevendo…</p>}
              {iaTexto && <pre className="mt-3 whitespace-pre-wrap rounded bg-navy p-3 text-sm">{iaTexto}</pre>}
            </>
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
          {campanhas.map((c) => (
            <article key={c.id} className="mt-4 rounded bg-card p-4">
              <h3 className="font-bold">{c.produtoNome} · {c.status} · R$ {c.orcamentoDia}/dia · {c.criadaEm}</h3>
              {c.criativos.map((cr) => (
                <div key={cr.id} className="mt-2 rounded bg-navy p-3 text-sm">
                  <p>Criativo {cr.nome}: gasto {BRL(cr.gasto)} · vendas {cr.vendas} · custo/venda {BRL(custoPorVenda(cr.gasto, cr.vendas))} {devePausarCriativo(cr.gasto, cr.vendas) && <span className="text-red-400 font-bold">— PAUSAR: gastou R$ 25 sem vender</span>}</p>
                  <div className="mt-2 flex gap-2"><button onClick={() => registrarResultado(c.id, cr.id, 10, 0)} className="rounded border border-slate-500 px-2 py-1">+ R$ 10 gasto</button><button onClick={() => registrarResultado(c.id, cr.id, 0, 1)} className="rounded border border-green px-2 py-1 text-green">+ 1 venda</button></div>
                </div>
              ))}
            </article>
          ))}
          {rascunhosGoogle.length > 0 && (
            <div className="mt-6 rounded bg-card p-4">
              <h3 className="font-bold">Google Ads — gasto e vendas (anote como o Google Ads mostra)</h3>
              <p className="mt-1 text-sm text-slate-300">O gasto do Google entra no mesmo total acima: o lucro real é comissões recebidas − (gasto Meta + gasto Google). Anote aqui o que o Google Ads mostrar — o painel não lê o gasto sozinho.</p>
              {rascunhosGoogle.map((r) => (
                <div key={r.id} className="mt-2 rounded bg-navy p-3 text-sm">
                  <p>{r.produtoNome} ({r.status === "aprovado" ? "aprovado" : "rascunho"}): gasto {BRL(r.gasto)} · vendas {r.vendas} · custo/venda {BRL(custoPorVenda(r.gasto, r.vendas))} {devePausarCriativo(r.gasto, r.vendas) && <span className="text-red-400 font-bold">— PAUSAR: gastou R$ 25 sem vender</span>}</p>
                  <div className="mt-2 flex gap-2"><button onClick={() => registrarResultadoGoogle(r.id, 10, 0)} className="rounded border border-slate-500 px-2 py-1">+ R$ 10 gasto</button><button onClick={() => registrarResultadoGoogle(r.id, 0, 1)} className="rounded border border-green px-2 py-1 text-green">+ 1 venda</button></div>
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
          <div className="mt-6 rounded bg-card p-4"><h3 className="font-bold">Diário de aprendizado da IA</h3><p className="text-sm text-slate-400">Cada erro e acerto registrado aqui influencia a próxima campanha.</p>{aprendizados.map((a) => <p key={a.id} className="mt-2 text-sm">{a.tipo === "erro" ? "❌" : "✅"} {a.texto} <span className="text-slate-500">({a.data})</span></p>)}</div>
        </section>
      )}

      {aba === "metodo" && (
        <section className="mt-6 rounded bg-card p-4">
          <h2 className="text-xl font-bold">Método de Teste Validado</h2>
          <p className="mt-1 font-bold text-green">Regra de ouro: nada escala sem uma venda validada no teste.</p>
          <ol className="mt-3 list-decimal pl-5 text-slate-200">
            <li>Teste pequeno: R$ {REGRAS.orcamentoDia}/dia, até {REGRAS.diasMaxTeste} dias, no máximo {BRL(gastoMaxTeste())}.</li>
            <li>3 criativos ao mesmo tempo: A, B e C.</li>
            <li>Corte: pausa quem gastar R$ {REGRAS.corteSemVenda} sem vender.</li>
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
            <p className="mt-1 text-sm text-slate-300">Escolha o produto do Radar, cole o link da página de vendas e o painel monta títulos (até 30 letras), descrições (até 90 letras), palavras-chave e o orçamento do teste: R$ {googleOrcamento}/dia, até 3 dias, corte em R$ 25 sem venda — o mesmo Método de Teste Validado da Meta.</p>
            <label className="mt-3 block text-sm text-slate-300">Produto do Radar</label>
            <select value={googleProdutoId} onChange={(e) => setGoogleProdutoId(e.target.value)} className="mt-1 w-full rounded bg-navy p-3">
              <option value="">Usar o produto da campanha atual / primeiro do Radar</option>
              {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome} — {p.nicho}</option>)}
            </select>
            <label className="mt-2 block text-sm text-slate-300">Link da página de vendas (onde o cliente cai depois do clique)</label>
            <input value={googleLandingUrl} onChange={(e) => setGoogleLandingUrl(e.target.value)} placeholder="https://exemplo.com/pagina-do-produto" className="mt-1 w-full rounded bg-navy p-3" />
            <label className="mt-3 block text-sm">Orçamento por dia: R$ {googleOrcamento}</label>
            <input type="range" min={10} max={100} step={5} value={googleOrcamento} onChange={(e) => setGoogleOrcamento(Number(e.target.value))} className="w-full" />
            <div className="mt-2 flex flex-wrap gap-2">
              <button onClick={() => { const p = produtos.find((x) => x.id === googleProdutoId) || produtoSel || produtos[0]; if (p) void chamarIa(`Crie títulos curtos (até 30 letras), 2 descrições (até 90 letras) e 10 palavras-chave para uma campanha de Pesquisa do Google Ads vendendo ${p.nome}, nicho ${p.nicho}, preço R$ ${p.preco}. Português simples, sem promessa de resultado rápido.`); }} className="rounded border border-green px-4 py-2 text-green">Pedir títulos e palavras-chave à IA</button>
              <button onClick={montarRascunhoGoogle} className="rounded bg-green px-4 py-2 font-bold text-slate-900">Montar rascunho Google Ads</button>
            </div>
            {carregandoIa && <p className="mt-3 text-sm">A IA está escrevendo…</p>}
            {iaTexto && <pre className="mt-3 whitespace-pre-wrap rounded bg-navy p-3 text-sm">{iaTexto}</pre>}
          </div>

          {rascunhosGoogle.length > 0 && (
            <div className="mt-4">
              <h3 className="font-bold">Rascunhos do Google Ads ({rascunhosGoogle.length}) — nenhum foi criado no Google ainda</h3>
              {rascunhosGoogle.map((r) => (
                <article key={r.id} className="mt-3 rounded bg-card p-4">
                  <p className="font-bold">{r.produtoNome} · {r.status === "aprovado" ? "✅ Aprovado (rascunho — crie em ads.google.com)" : "Rascunho"} · R$ {r.orcamentoDia}/dia · {r.criadaEm}</p>
                  <p className="mt-1 text-sm text-slate-300">Página: {r.landingUrl}</p>
                  <p className="mt-2 text-sm font-bold">Títulos:</p>
                  {r.titulos.map((t, i) => <p key={i} className="text-sm text-slate-300">• {t}</p>)}
                  <p className="mt-2 text-sm font-bold">Descrições:</p>
                  {r.descricoes.map((t, i) => <p key={i} className="text-sm text-slate-300">• {t}</p>)}
                  <p className="mt-2 text-sm font-bold">Palavras-chave:</p>
                  <p className="text-sm text-slate-300">{r.palavrasChave.join(" · ")}</p>
                  <p className="mt-2 text-sm text-slate-300">Gasto anotado: {BRL(r.gasto)} · Vendas: {r.vendas}</p>
                  <pre className="mt-3 whitespace-pre-wrap rounded bg-navy p-3 text-sm">{resumoParaCopiar(r)}</pre>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => copiarRascunhoGoogle(r)} className="rounded bg-green px-4 py-2 font-bold text-slate-900">Copiar rascunho</button>
                    {r.status !== "aprovado" && <button onClick={() => aprovarRascunhoGoogle(r.id)} className="rounded border border-green px-4 py-2 text-green">Aprovar rascunho</button>}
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
          <p className="mt-1 text-sm text-slate-300">Método de Teste Validado: R$ 20/dia, até 3 dias, no máximo R$ 60, 3 criativos A/B/C, corte em R$ 25 sem venda. Só escala depois da primeira venda validada. Nada é publicado e nenhum dinheiro é gasto sem a sua aprovação na tela Aprovar.</p>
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
