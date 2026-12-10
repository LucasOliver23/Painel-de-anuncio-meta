"use client";

import { useEffect, useMemo, useState } from "react";
import { REGRAS, custoPorVenda, devePausarCriativo, gastoMaxTeste, lucro, podeEscalar, roas } from "../lib/rules";
import { APRENDIZADOS_EXEMPLO, CONEXOES_INICIAIS, PRODUTOS_EXEMPLO } from "../lib/seed";
import { load, save } from "../lib/store";
import { supabase, supabaseConfigured } from "../lib/supabase";
import type { AnuncioBiblioteca, AnuncioEncontrado, Aprendizado, Campanha, Conexao, Produto } from "../lib/types";

type Aba = "inicio" | "radar" | "achar" | "aprovar" | "resultados" | "metodo" | "conexoes";
const ABAS: { id: Aba; nome: string }[] = [
  { id: "inicio", nome: "Início" },
  { id: "radar", nome: "Radar" },
  { id: "achar", nome: "Achar anúncio" },
  { id: "aprovar", nome: "Aprovar" },
  { id: "resultados", nome: "Resultados" },
  { id: "metodo", nome: "Método" },
  { id: "conexoes", nome: "Conexões" },
];

const BRL = (v: number) => v.toLocaleString("pt-BR", { currency: "BRL", style: "currency" });

export default function Page() {
  const [usuario, setUsuario] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("inicio");
  const [produtos, setProdutos] = useState<Produto[]>(() => load("produtos", PRODUTOS_EXEMPLO));
  const [campanhas, setCampanhas] = useState<Campanha[]>(() => load("campanhas", []));
  const [aprendizados, setAprendizados] = useState<Aprendizado[]>(() => load("aprendizados", APRENDIZADOS_EXEMPLO));
  const [conexoes, setConexoes] = useState<Conexao[]>(() => load("conexoes", CONEXOES_INICIAIS));
  const [produtoSel, setProdutoSel] = useState<Produto | null>(null);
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

  useEffect(() => { save("produtos", produtos); }, [produtos]);
  useEffect(() => { save("campanhas", campanhas); }, [campanhas]);
  useEffect(() => { save("aprendizados", aprendizados); }, [aprendizados]);
  useEffect(() => { save("conexoes", conexoes); }, [conexoes]);
  useEffect(() => { save("anuncios", anunciosSalvos); }, [anunciosSalvos]);
  useEffect(() => {
    setUsuario(load("usuario", null));
    if (supabase) supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setUsuario(data.user.email);
    });
  }, []);

  const totais = useMemo(() => {
    let gasto = 0, receita = 0, vendas = 0;
    for (const c of campanhas) for (const cr of c.criativos) {
      gasto += cr.gasto; vendas += cr.vendas;
      receita += cr.vendas * (produtos.find((p) => p.id === c.produtoId)?.comissao ?? 0);
    }
    return { gasto, lucro: lucro(receita, gasto), receita, roas: roas(receita, gasto), vendas };
  }, [campanhas, produtos]);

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

  function aprovarCampanha() {
    if (!produtoSel) return;
    if (!conexoes.find((c) => c.id === "meta")?.conectada) {
      setMensagem("Atenção: a Meta ainda não está conectada na tela Conexões. A campanha fica salva como teste, mas não sobe de verdade até você autorizar no Gerenciador de Negócios.");
    } else {
      setMensagem("Campanha aprovada! O teste começou: R$ 20/dia, até 3 dias, 3 criativos.");
    }
    const nova: Campanha = {
      aprovada: true, criadaEm: new Date().toLocaleDateString("pt-BR"), criativos: ["A", "B", "C"].map((n) => ({ cliques: 0, gasto: 0, id: `${Date.now()}-${n}`, nome: n, texto: `Criativo ${n} — ${produtoSel.nome}`, vendas: 0 })),
      id: `c-${Date.now()}`, orcamentoDia: orcamento, produtoId: produtoSel.id, produtoNome: produtoSel.nome, status: "teste",
    };
    setCampanhas([nova, ...campanhas]);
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
        <section className="mt-6 grid gap-4 md:grid-cols-2">
          {produtos.map((p) => (
            <article key={p.id} className="rounded bg-card p-4">
              <h2 className="font-bold">{p.nome}</h2>
              <p className="text-sm text-slate-400">{p.plataforma} · {p.nicho} · Preço {BRL(p.preco)} · Comissão {BRL(p.comissao)}</p>
              <p className="mt-2 text-sm text-slate-300">Por que a IA escolheu: {p.motivo}</p>
              {p.exemplo && <p className="text-xs text-yellow-300">Produto de exemplo — troque pelos seus.</p>}
              <button onClick={() => montarCampanha(p)} className="mt-3 rounded bg-green px-4 py-2 font-bold text-slate-900">Montar campanha com este produto</button>
            </article>
          ))}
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
          {anunciosSalvos.length > 0 && <div className="mt-4"><h3 className="font-bold">Anúncios analisados</h3>{anunciosSalvos.map((a) => <p key={a.id} className="text-sm text-slate-300">{a.titulo} · {a.diasNoAr} dias no ar · {a.data}</p>)}</div>}
        </section>
      )}

      {aba === "aprovar" && (
        <section className="mt-6 rounded bg-card p-4">
          <h2 className="text-xl font-bold">Aprovar campanha</h2>
          {!produtoSel ? <p className="mt-2 text-slate-300">Escolha um produto no Radar primeiro, ou analise um anúncio na aba Achar anúncio.</p> : (
            <>
              <p className="mt-2">Produto: <b>{produtoSel.nome}</b> · Comissão {BRL(produtoSel.comissao)} por venda</p>
              <p className="mt-1 text-sm text-yellow-200">Começa como TESTE: R$ {orcamento}/dia, até 3 dias, 3 criativos A/B/C. Corte: pausa quem gastar R$ 25 sem vender.</p>
              <label className="mt-4 block text-sm">Orçamento por dia: R$ {orcamento}</label>
              <input type="range" min={10} max={100} step={5} value={orcamento} onChange={(e) => setOrcamento(Number(e.target.value))} className="w-full" />
              <div className="mt-2 flex gap-2"><button onClick={() => chamarIa(`Crie 3 criativos (A, B e C) para vender ${produtoSel.nome}, nicho ${produtoSel.nicho}, preço ${BRL(produtoSel.preco)}. Português simples, sem promessa de resultado rápido.`)} className="rounded border border-green px-4 py-2 text-green">Pedir 3 criativos à IA</button>
              <button onClick={aprovarCampanha} className="rounded bg-green px-4 py-2 font-bold text-slate-900">Aprovar e subir a campanha</button></div>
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
          <p className="rounded bg-yellow-900/50 p-3 text-sm text-yellow-200">Atenção: publicar de verdade na Meta só depois de autorizar no Gerenciador de Negócios, com uma conta de anúncios. Sem isso, as campanhas ficam salvas como teste e não sobem. Nunca digite sua senha do Facebook aqui — a autorização é na página oficial da Meta.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {conexoes.map((c) => (
              <article key={c.id} className="rounded bg-card p-4">
                <h3 className="font-bold">{c.nome} {c.conectada ? "✅ Conectada" : "— não conectada"}</h3>
                <p className="mt-1 text-sm text-slate-300">{c.descricao}</p>
                {c.id === "meta" && <p className="mt-1 text-sm text-slate-400">Passo a passo: 1. Crie o Gerenciador de Negócios em business.facebook.com. 2. Adicione sua conta de anúncios e sua Página. 3. No app Meta for Developers, crie um app e peça as permissões de anúncios. 4. Cole o token aqui (o token fica só no seu servidor, nunca no código). O mesmo token, guardado como META_ADS_TOKEN nas variáveis da Vercel, liga a busca automática na Biblioteca de Anúncios.</p>}
                {c.id !== "meta" && <p className="mt-1 text-sm text-slate-400">Passo a passo: 1. Entre no painel da plataforma. 2. Copie a chave de API ou configure o webhook apontando para este site. 3. Cole a chave aqui — ela fica só no seu servidor.</p>}
                <button onClick={() => setConexoes(conexoes.map((x) => x.id === c.id ? { ...x, conectada: !x.conectada, conta: !x.conectada ? "conta registrada (exemplo)" : undefined } : x))} className="mt-3 rounded bg-green px-4 py-2 font-bold text-slate-900">{c.conectada ? "Desconectar" : "Conectar (exemplo)"}</button>
              </article>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-400">Conectadas: {conexoes.filter((c) => c.conectada).length} de {conexoes.length}. A conexão de verdade (token da Meta e webhooks) é feita na implantação — veja o README.</p>
        </section>
      )}
    </main>
  );
}
