import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { obterPagina } from "../../../lib/paginas";
import { sanitizarConteudoPresell, type PlanoPresell } from "../../../lib/presell";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const pagina = await obterPagina(params.slug);
  if (!pagina) return { title: "Página não encontrada" };
  const c = sanitizarConteudoPresell(pagina.conteudo);
  return { description: c.subheadline, title: c.titulo_pagina };
}

// Página pública própria completa (2026-12-12): estrutura de página de
// vendas (hero visual próprio em CSS/SVG, para quem é, módulos, o que
// recebe, planos com parcelamento, garantia, FAQ, CTA fixo no mobile),
// mas PRÓPRIA: sem copiar textos/imagens do produtor, sem se passar por
// ele, sem cronômetro/urgência falsa. Botões vão direto ao checkout de
// afiliado de cada plano — uma página só, sem segunda página de venda.
// Página antiga salva ganha o visual novo sem regenerar; módulos/planos
// entram ao regenerar (extração da página original) ou pelos campos do
// gerador. Sanitização na exibição continua (teste gratuito nunca sai).
export default async function PaginaPresell({ params }: { params: { slug: string } }) {
  const pagina = await obterPagina(params.slug);
  if (!pagina) notFound();
  const c = sanitizarConteudoPresell(pagina.conteudo);
  const textoCta = (c.texto_cta || "").trim() || "Garantir Acesso Agora";
  const planos = c.planos || [];
  const temPlanos = planos.length > 0;
  const destaques = (c.destaques && c.destaques.length ? c.destaques : ["Acesso digital", `Garantia de ${c.garantia_dias} dias`]).slice(0, 5);

  const botao = (href: string, rotulo: string, aria: string) => (
    <a
      href={href}
      rel="nofollow sponsored"
      aria-label={aria}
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
      {rotulo} →
    </a>
  );
  const ctaPrincipal = botao(
    pagina.checkoutUrl,
    textoCta,
    `${textoCta} — ir para o checkout oficial, preço ${c.preco_exibido}`,
  );

  const cardPlano = (plano: PlanoPresell, i: number) => (
    <article
      key={i}
      className="flex flex-col rounded-3xl bg-white px-6 py-8 shadow-lg"
      style={{
        border: plano.destaque ? "3px solid #16a34a" : "1px solid #e2e8f0",
        transform: plano.destaque ? "scale(1.02)" : undefined,
      }}
    >
      {plano.destaque && (
        <p className="mx-auto rounded-full px-4 py-1 font-bold" style={{ backgroundColor: "#facc15", color: "#422006", fontSize: "0.9rem" }}>
          Plano em destaque
        </p>
      )}
      <h3 className="mt-3 font-extrabold" style={{ fontSize: "1.4rem", color: "#0f172a" }}>{plano.nome}</h3>
      {plano.descricao && <p className="mt-2" style={{ color: "#334155" }}>{plano.descricao}</p>}
      {plano.parcelamento && (
        <p className="mt-5 font-extrabold" style={{ fontSize: "clamp(1.8rem, 5vw, 2.4rem)", lineHeight: 1.1, color: "#15803d" }}>
          {plano.parcelamento}
        </p>
      )}
      <p className="mt-2" style={{ color: "#334155" }}>
        ou <b>{plano.preco_exibido}</b> à vista
      </p>
      <div className="mt-6 flex justify-center" style={{ marginTop: "auto", paddingTop: "1.5rem" }}>
        {plano.checkout_url
          ? botao(plano.checkout_url, textoCta, `${textoCta} — ${plano.nome}, ${plano.preco_exibido}, ir para o checkout oficial`)
          : pagina.urlOriginal
            ? (
              <a
                href={pagina.urlOriginal}
                rel="nofollow sponsored"
                className="block w-full rounded-2xl px-8 py-5 text-center font-extrabold sm:w-auto"
                style={{ backgroundColor: "#0c2d4d", color: "#ffffff", fontSize: "1.1rem", textDecoration: "none" }}
              >
                Ver este plano na página oficial →
              </a>
            )
            : null}
      </div>
    </article>
  );

  return (
    <main
      className="min-h-screen font-sans"
      style={{ backgroundColor: "#f8fafc", color: "#0f172a", fontSize: "1.125rem", lineHeight: 1.6, paddingBottom: "6.5rem" }}
    >
      {/* Hero visual próprio (gradiente + SVG, sem imagem do produtor) */}
      <section
        style={{
          backgroundColor: "#052e16",
          backgroundImage: "radial-gradient(ellipse at 85% 10%, rgba(250,204,21,0.35), transparent 55%), linear-gradient(135deg, #052e16 0%, #14532d 45%, #0c2d4d 100%)",
          color: "#ffffff",
          overflow: "hidden",
        }}
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-12 sm:pt-16 lg:grid-cols-2">
          <div className="text-center lg:text-left">
            <p
              className="inline-block rounded-full px-5 py-2 font-bold"
              style={{ backgroundColor: "#facc15", color: "#422006", fontSize: "0.95rem" }}
            >
              {c.badge_destaque}
            </p>
            <h1 className="mt-6 font-extrabold" style={{ fontSize: "clamp(2rem, 6vw, 3.4rem)", lineHeight: 1.12 }}>
              {c.headline}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl lg:mx-0" style={{ color: "#dbeafe", fontSize: "1.25rem" }}>
              {c.subheadline}
            </p>
            <ul className="mt-6 flex flex-wrap justify-center gap-2 lg:justify-start" aria-label="Destaques do material">
              {destaques.map((d, i) => (
                <li
                  key={i}
                  className="rounded-full px-4 py-1 font-bold"
                  style={{ backgroundColor: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.45)", color: "#ffffff", fontSize: "0.95rem" }}
                >
                  ✓ {d}
                </li>
              ))}
            </ul>
            <div className="mt-9 flex justify-center lg:justify-start">{ctaPrincipal}</div>
            <p className="mt-4" style={{ color: "#bbf7d0", fontSize: "1rem" }}>
              🔒 Compra processada pela plataforma oficial. Preço oficial tabelado: <b style={{ color: "#ffffff" }}>{c.preco_exibido}</b>
              {planos.find((pl) => pl.destaque)?.parcelamento
                ? <> ou <b style={{ color: "#ffffff" }}>{planos.find((pl) => pl.destaque)?.parcelamento}</b></>
                : null}
            </p>
          </div>
          <div aria-hidden="true" className="mx-auto w-full max-w-md">
            <svg viewBox="0 0 420 340" role="img" aria-label="Ilustração decorativa" style={{ width: "100%", height: "auto", filter: "drop-shadow(0 24px 40px rgba(0,0,0,0.45))" }}>
              <defs>
                <linearGradient id="cartao" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="100%" stopColor="#dcfce7" />
                </linearGradient>
                <linearGradient id="sol" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#facc15" />
                  <stop offset="100%" stopColor="#f97316" />
                </linearGradient>
              </defs>
              <rect x="30" y="25" width="360" height="290" rx="28" fill="url(#cartao)" />
              <circle cx="320" cy="95" r="42" fill="url(#sol)" />
              <path d="M55 265 L150 150 L215 220 L270 160 L365 265 Z" fill="#14532d" opacity="0.9" />
              <path d="M55 265 L150 150 L190 195 L120 265 Z" fill="#22c55e" opacity="0.75" />
              <rect x="55" y="55" width="170" height="18" rx="9" fill="#0c2d4d" />
              <rect x="55" y="86" width="120" height="13" rx="6.5" fill="#94a3b8" />
              <rect x="55" y="108" width="145" height="13" rx="6.5" fill="#cbd5e1" />
              <g transform="rotate(35 300 240)">
                <rect x="288" y="165" width="24" height="120" rx="6" fill="#facc15" />
                <path d="M288 285 L300 315 L312 285 Z" fill="#fde68a" />
                <path d="M296 304 L300 315 L304 304 Z" fill="#0f172a" />
                <rect x="288" y="165" width="24" height="16" rx="6" fill="#f472b6" />
              </g>
              <circle cx="95" cy="300" r="7" fill="#16a34a" />
              <circle cx="125" cy="300" r="7" fill="#facc15" />
              <circle cx="155" cy="300" r="7" fill="#0c2d4d" />
            </svg>
            <p className="mt-3 text-center" style={{ color: "#bbf7d0", fontSize: "0.95rem" }}>
              Material digital completo, para estudar no computador, celular ou tablet.
            </p>
          </div>
        </div>
      </section>

      {/* Para quem é */}
      {c.para_quem && c.para_quem.length > 0 && (
        <section className="py-14" style={{ backgroundColor: "#ffffff" }}>
          <div className="mx-auto max-w-5xl px-5">
            <h2 className="text-center font-extrabold" style={{ fontSize: "clamp(1.7rem, 4vw, 2.4rem)", color: "#0c2d4d" }}>
              Para quem é este material
            </h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {c.para_quem.map((item, i) => (
                <article key={i} className="flex items-start gap-3 rounded-2xl p-5" style={{ backgroundColor: "#eff6ff", border: "1px solid #bfdbfe" }}>
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex shrink-0 items-center justify-center rounded-full font-extrabold"
                    style={{ backgroundColor: "#0c2d4d", color: "#ffffff", width: "1.8rem", height: "1.8rem" }}
                  >
                    {i + 1}
                  </span>
                  <p style={{ color: "#1e293b" }}>{item}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* O que você vai aprender / módulos */}
      {c.modulos && c.modulos.length > 0 && (
        <section className="py-14" style={{ backgroundColor: "#052e16", color: "#ffffff" }}>
          <div className="mx-auto max-w-6xl px-5">
            <h2 className="text-center font-extrabold" style={{ fontSize: "clamp(1.7rem, 4vw, 2.4rem)" }}>
              O que você vai aprender
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-center" style={{ color: "#bbf7d0" }}>
              Conteúdo organizado em etapas, do básico ao avançado, para você avançar no seu ritmo.
            </p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {c.modulos.map((modulo, i) => (
                <article
                  key={i}
                  className="rounded-2xl p-6"
                  style={{ backgroundColor: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.22)" }}
                >
                  <p className="font-extrabold" style={{ color: "#facc15", fontSize: "0.95rem" }}>
                    ETAPA {i + 1}
                  </p>
                  <h3 className="mt-1 font-extrabold" style={{ fontSize: "1.2rem" }}>{modulo.titulo}</h3>
                  {modulo.descricao && <p className="mt-2" style={{ color: "#dbeafe", fontSize: "1.02rem" }}>{modulo.descricao}</p>}
                </article>
              ))}
            </div>
            <div className="mt-10 flex justify-center">{ctaPrincipal}</div>
          </div>
        </section>
      )}

      {/* O que você vai receber + benefícios */}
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
                <h3 className="font-extrabold" style={{ fontSize: "1.2rem", color: "#14532d" }}>{b.titulo}</h3>
                <p className="mt-2" style={{ color: "#334155", fontSize: "1.05rem" }}>{b.descricao}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Planos / oferta e garantia */}
      <section className="mx-auto max-w-5xl px-5 py-14 text-center">
        <h2 className="font-extrabold" style={{ fontSize: "clamp(1.7rem, 4vw, 2.4rem)", color: "#0f172a" }}>
          {temPlanos ? "Escolha o seu plano" : "Oferta e garantia"}
        </h2>
        {temPlanos ? (
          <div className={`mx-auto mt-10 grid max-w-4xl gap-6 ${planos.length > 1 ? "md:grid-cols-2" : "max-w-xl"}`}>
            {planos.map(cardPlano)}
          </div>
        ) : (
          <div className="mx-auto mt-10 max-w-3xl rounded-3xl bg-white px-6 py-10 shadow-lg" style={{ border: "2px solid #22c55e" }}>
            <p className="font-extrabold" style={{ fontSize: "clamp(2.4rem, 7vw, 3.6rem)", lineHeight: 1.1, color: "#15803d" }}>
              {c.preco_exibido}
            </p>
            <p className="mt-2" style={{ color: "#334155" }}>{c.condicao_pagamento}</p>
            <div className="mt-7 flex justify-center">{ctaPrincipal}</div>
          </div>
        )}
        <p
          className="mx-auto mt-8 max-w-xl rounded-2xl p-5"
          style={{ backgroundColor: "#f0fdf4", border: "1px solid #86efac", color: "#14532d" }}
        >
          🛡️ <b>Garantia incondicional de {c.garantia_dias} dias</b> pela plataforma de vendas: se não for para você,
          peça o reembolso dentro do prazo, conforme as regras da plataforma.
        </p>
        <p className="mt-4" style={{ color: "#475569", fontSize: "1rem" }}>
          🔒 Compra segura pela plataforma indicada no botão. Preço oficial tabelado, sem desconto por conta do afiliado.
        </p>
      </section>

      {/* FAQ */}
      <section className="py-14" style={{ backgroundColor: "#eff6ff" }}>
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="text-center font-extrabold" style={{ fontSize: "clamp(1.7rem, 4vw, 2.4rem)", color: "#0c2d4d" }}>
            Perguntas frequentes
          </h2>
          <div className="mt-8 space-y-3">
            {c.faq.map((f, i) => (
              <details key={i} className="rounded-2xl bg-white p-5 shadow-sm" style={{ border: "1px solid #bfdbfe" }}>
                <summary className="cursor-pointer font-bold" style={{ fontSize: "1.1rem", color: "#0f172a" }}>
                  {f.pergunta}
                </summary>
                <p className="mt-3" style={{ color: "#334155" }}>{f.resposta}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 flex justify-center">{ctaPrincipal}</div>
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

      {/* CTA fixo (sticky) — principalmente no celular */}
      <div
        className="fixed inset-x-0 bottom-0 z-50"
        style={{
          backgroundColor: "rgba(5,46,22,0.96)",
          borderTop: "1px solid rgba(255,255,255,0.25)",
          padding: "0.7rem 1rem calc(0.7rem + env(safe-area-inset-bottom))",
        }}
      >
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <p className="hidden font-bold sm:block" style={{ color: "#ffffff", lineHeight: 1.25 }}>
            {c.preco_exibido}
            {planos.find((pl) => pl.destaque)?.parcelamento
              ? <span style={{ display: "block", color: "#bbf7d0", fontSize: "0.9rem" }}>ou {planos.find((pl) => pl.destaque)?.parcelamento}</span>
              : <span style={{ display: "block", color: "#bbf7d0", fontSize: "0.9rem" }}>garantia de {c.garantia_dias} dias</span>}
          </p>
          <a
            href={pagina.checkoutUrl}
            rel="nofollow sponsored"
            aria-label={`${textoCta} — ir para o checkout oficial, preço ${c.preco_exibido}`}
            className="block flex-1 rounded-2xl px-6 py-4 text-center font-extrabold focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow-300"
            style={{
              backgroundColor: "#16a34a",
              backgroundImage: "linear-gradient(180deg, #22c55e 0%, #15803d 100%)",
              color: "#ffffff",
              fontSize: "1.15rem",
              textDecoration: "none",
            }}
          >
            {textoCta} →
          </a>
        </div>
      </div>
    </main>
  );
}
