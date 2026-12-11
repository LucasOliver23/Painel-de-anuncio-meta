import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obterPagina } from "../../../lib/paginas";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const pagina = await obterPagina(params.slug);
  if (!pagina) return { title: "Página não encontrada" };
  return {
    description: pagina.conteudo.subheadline,
    title: pagina.conteudo.titulo_pagina,
  };
}

// Página pública própria (presell) — tema claro, mobile-first, sem libs
// pesadas. FAQ com <details> nativo. Velocidade real depende de rede/host.
export default async function PaginaPresell({ params }: { params: { slug: string } }) {
  const pagina = await obterPagina(params.slug);
  if (!pagina) notFound();
  const c = pagina.conteudo;
  const cta = (
    <a
      href={pagina.checkoutUrl}
      rel="nofollow sponsored"
      className="block w-full rounded-xl bg-green-600 px-6 py-4 text-center text-lg font-extrabold text-white shadow hover:bg-green-700 sm:w-auto sm:min-w-72"
    >
      {c.texto_cta}
    </a>
  );
  return (
    <main className="min-h-screen bg-white font-sans text-slate-900">
      <section className="mx-auto max-w-3xl px-5 pb-10 pt-10 text-center sm:pt-14">
        <p className="inline-block rounded-full bg-green-100 px-4 py-1 text-sm font-bold text-green-800">{c.badge_destaque}</p>
        <h1 className="mt-5 text-3xl font-extrabold leading-tight sm:text-5xl">{c.headline}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">{c.subheadline}</p>
        <div className="mt-8 flex justify-center">{cta}</div>
        <p className="mt-3 text-sm text-slate-500">Compra processada pela plataforma oficial. Preço oficial tabelado: <b>{c.preco_exibido}</b>.</p>
      </section>

      <section className="bg-slate-50 py-10">
        <div className="mx-auto max-w-5xl px-5">
          <h2 className="text-center text-2xl font-extrabold sm:text-3xl">O que você vai receber</h2>
          <ul className="mx-auto mt-6 max-w-2xl space-y-2 text-left text-slate-700">
            {c.o_que_voce_recebe.map((item, i) => (
              <li key={i} className="rounded-lg bg-white p-3 shadow-sm">✅ {item}</li>
            ))}
          </ul>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.beneficios.map((b, i) => (
              <article key={i} className="rounded-xl bg-white p-5 shadow-sm">
                <h3 className="font-bold">{b.titulo}</h3>
                <p className="mt-1 text-sm text-slate-600">{b.descricao}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-10 text-center">
        <h2 className="text-2xl font-extrabold sm:text-3xl">Oferta e garantia</h2>
        <p className="mt-4 text-4xl font-extrabold text-green-700">{c.preco_exibido}</p>
        <p className="mt-2 text-slate-600">{c.condicao_pagamento}</p>
        <p className="mx-auto mt-4 max-w-xl rounded-xl bg-green-50 p-4 text-slate-700">
          🛡️ <b>Garantia incondicional de {c.garantia_dias} dias</b> pela plataforma de vendas: se não for para você, peça o reembolso dentro do prazo, conforme as regras da plataforma.
        </p>
        <p className="mt-3 text-sm text-slate-500">🔒 Compra segura pela plataforma indicada no botão abaixo.</p>
        <div className="mt-6 flex justify-center">{cta}</div>
      </section>

      <section className="bg-slate-50 py-10">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="text-center text-2xl font-extrabold">Perguntas frequentes</h2>
          <div className="mt-6 space-y-3">
            {c.faq.map((f, i) => (
              <details key={i} className="rounded-xl bg-white p-4 shadow-sm">
                <summary className="cursor-pointer font-bold">{f.pergunta}</summary>
                <p className="mt-2 text-slate-600">{f.resposta}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-3xl px-5 py-10 text-center text-sm text-slate-500">
        <p>{c.aviso_legal_rodape}</p>
        <p className="mt-4">
          <Link href="/politica-de-privacidade" className="underline">Política de Privacidade</Link>
          {" · "}
          <Link href="/termos-de-uso" className="underline">Termos de Uso</Link>
        </p>
        <p className="mt-2">Suporte da compra e do acesso: pelos canais oficiais da plataforma de vendas e do produtor, indicados no checkout e no e-mail de confirmação.</p>
      </footer>
    </main>
  );
}
