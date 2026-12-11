import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obterPagina } from "../../../lib/paginas";
import { sanitizarConteudoPresell } from "../../../lib/presell";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const pagina = await obterPagina(params.slug);
  if (!pagina) return { title: "Página não encontrada" };
  const c = sanitizarConteudoPresell(pagina.conteudo);
  return {
    description: c.subheadline,
    title: c.titulo_pagina,
  };
}

// Página pública própria (presell) — tema claro profissional, mobile-first,
// sem libs pesadas. FAQ com <details> nativo.
//
// Correção do botão branco (2026-12-11): a causa era o tailwind.config.ts,
// onde `green: "#22c55e"` (string) substituía toda a paleta verde e classes
// como bg-green-600/bg-green-100/text-green-700 não geravam CSS — sobrava
// só o text-white, branco sobre branco. A config agora tem a escala verde
// completa com DEFAULT, e aqui os pontos críticos (hero, CTA, preço, selo)
// usam também estilo inline, para nunca dependerem só de classe utilitária.
export default async function PaginaPresell({ params }: { params: { slug: string } }) {
  const pagina = await obterPagina(params.slug);
  if (!pagina) notFound();
  // Defesa em profundidade: mesmo página antiga salva no banco antes da
  // trava nunca exibe "teste gratuito" — a exibição sanitiza sempre.
  const c = sanitizarConteudoPresell(pagina.conteudo);
  const textoCta = (c.texto_cta || "").trim() || "Garantir Acesso Agora";

  const cta = (
    <a
      href={pagina.checkoutUrl}
      rel="nofollow sponsored"
      aria-label={`${textoCta} — ir para o checkout oficial, preço ${c.preco_exibido}`}
      className="block w-full rounded-2xl px-8 py-5 text-center font-extrabold shadow-lg transition hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow-300 sm:w-auto"
      style={{
        backgroundColor: "#16a34a",
        backgroundImage: "linear-gradient(180deg, #22c55e 0%, #15803d 100%)",
        color: "#ffffff",
        fontSize: "1.25rem",
        lineHeight: 1.25,
        minWidth: "min(100%, 20rem)",
        boxShadow: "0 12px 28px rgba(21, 128, 61, 0.45)",
        textDecoration: "none",
      }}
    >
      {textoCta} →
    </a>
  );

  return (
    <main
      className="min-h-screen font-sans"
      style={{ backgroundColor: "#f8fafc", color: "#0f172a", fontSize: "1.125rem", lineHeight: 1.6 }}
    >
      {/* Hero colorido */}
      <section
        style={{
          backgroundColor: "#052e16",
          backgroundImage: "linear-gradient(135deg, #052e16 0%, #14532d 45%, #0c2d4d 100%)",
          color: "#ffffff",
        }}
      >
        <div className="mx-auto max-w-4xl px-5 pb-14 pt-12 text-center sm:pt-16">
          <p
            className="inline-block rounded-full px-5 py-2 font-bold"
            style={{ backgroundColor: "#facc15", color: "#422006", fontSize: "0.95rem" }}
          >
            {c.badge_destaque}
          </p>
          <h1 className="mt-6 font-extrabold" style={{ fontSize: "clamp(2rem, 6vw, 3.4rem)", lineHeight: 1.12 }}>
            {c.headline}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl" style={{ color: "#dbeafe", fontSize: "1.25rem" }}>
            {c.subheadline}
          </p>
          <div className="mt-9 flex justify-center">{cta}</div>
          <p className="mt-4" style={{ color: "#bbf7d0", fontSize: "1rem" }}>
            🔒 Compra processada pela plataforma oficial. Preço oficial tabelado: <b style={{ color: "#ffffff" }}>{c.preco_exibido}</b>
          </p>
        </div>
      </section>

      {/* O que você vai receber */}
      <section className="py-14" style={{ backgroundColor: "#f0fdf4" }}>
        <div className="mx-auto max-w-5xl px-5">
          <h2 className="text-center font-extrabold" style={{ fontSize: "clamp(1.7rem, 4vw, 2.4rem)", color: "#14532d" }}>
            O que você vai receber
          </h2>
          <ul className="mx-auto mt-8 max-w-3xl space-y-3 text-left">
            {c.o_que_voce_recebe.map((item, i) => (
              <li
                key={i}
                className="flex items-start gap-3 rounded-xl bg-white p-4 shadow-sm"
                style={{ border: "1px solid #bbf7d0", color: "#1e293b" }}
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex shrink-0 items-center justify-center rounded-full font-extrabold"
                  style={{ backgroundColor: "#16a34a", color: "#ffffff", width: "1.6rem", height: "1.6rem", fontSize: "0.95rem" }}
                >
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {c.beneficios.map((b, i) => (
              <article
                key={i}
                className="rounded-2xl bg-white p-6 shadow"
                style={{ border: "1px solid #e2e8f0", borderTop: "5px solid #22c55e" }}
              >
                <h3 className="font-extrabold" style={{ fontSize: "1.2rem", color: "#14532d" }}>
                  {b.titulo}
                </h3>
                <p className="mt-2" style={{ color: "#334155", fontSize: "1.05rem" }}>
                  {b.descricao}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Oferta e garantia */}
      <section className="mx-auto max-w-4xl px-5 py-14 text-center">
        <div
          className="rounded-3xl bg-white px-6 py-10 shadow-lg"
          style={{ border: "2px solid #22c55e" }}
        >
          <h2 className="font-extrabold" style={{ fontSize: "clamp(1.7rem, 4vw, 2.4rem)", color: "#0f172a" }}>
            Oferta e garantia
          </h2>
          <p className="mt-5 font-extrabold" style={{ fontSize: "clamp(2.4rem, 7vw, 3.6rem)", lineHeight: 1.1, color: "#15803d" }}>
            {c.preco_exibido}
          </p>
          <p className="mt-2" style={{ color: "#334155" }}>
            {c.condicao_pagamento}
          </p>
          <p
            className="mx-auto mt-6 max-w-xl rounded-2xl p-5"
            style={{ backgroundColor: "#f0fdf4", border: "1px solid #86efac", color: "#14532d" }}
          >
            🛡️ <b>Garantia incondicional de {c.garantia_dias} dias</b> pela plataforma de vendas: se não for para você,
            peça o reembolso dentro do prazo, conforme as regras da plataforma.
          </p>
          <p className="mt-4" style={{ color: "#475569", fontSize: "1rem" }}>
            🔒 Compra segura pela plataforma indicada no botão abaixo.
          </p>
          <div className="mt-7 flex justify-center">{cta}</div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-14" style={{ backgroundColor: "#eff6ff" }}>
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="text-center font-extrabold" style={{ fontSize: "clamp(1.7rem, 4vw, 2.4rem)", color: "#0c2d4d" }}>
            Perguntas frequentes
          </h2>
          <div className="mt-8 space-y-3">
            {c.faq.map((f, i) => (
              <details
                key={i}
                className="rounded-2xl bg-white p-5 shadow-sm"
                style={{ border: "1px solid #bfdbfe" }}
              >
                <summary className="cursor-pointer font-bold" style={{ fontSize: "1.1rem", color: "#0f172a" }}>
                  {f.pergunta}
                </summary>
                <p className="mt-3" style={{ color: "#334155" }}>
                  {f.resposta}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Rodapé de compliance */}
      <footer style={{ backgroundColor: "#0b1220", color: "#cbd5e1" }}>
        <div className="mx-auto max-w-3xl px-5 py-12 text-center" style={{ fontSize: "1rem" }}>
          <p>{c.aviso_legal_rodape}</p>
          <p className="mt-5">
            <Link href="/politica-de-privacidade" className="underline" style={{ color: "#4ade80" }}>
              Política de Privacidade
            </Link>
            {" · "}
            <Link href="/termos-de-uso" className="underline" style={{ color: "#4ade80" }}>
              Termos de Uso
            </Link>
          </p>
          <p className="mt-3" style={{ color: "#94a3b8" }}>
            Suporte da compra e do acesso: pelos canais oficiais da plataforma de vendas e do produtor, indicados no
            checkout e no e-mail de confirmação.
          </p>
        </div>
      </footer>
    </main>
  );
}
