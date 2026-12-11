import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Termos de Uso" };
export default function TermosDeUso() {
  return (
    <main className="min-h-screen bg-white font-sans text-slate-900">
      <div className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="text-3xl font-extrabold">Termos de Uso</h1>
        <p className="mt-4 text-slate-700">Esta página divulga um produto digital de terceiro, como Representante Comercial / Afiliado Autorizado. Não somos o produtor nem fazemos parte da equipe do produtor.</p>
        <h2 className="mt-6 text-xl font-bold">Preço e compra</h2>
        <p className="mt-2 text-slate-700">O preço exibido é o oficial tabelado informado no cadastro do produto. A compra, o pagamento, a entrega do acesso e a garantia são processados pela plataforma de vendas indicada no botão de compra. Confira preço e condições no checkout antes de pagar.</p>
        <h2 className="mt-6 text-xl font-bold">Sem promessa de resultado</h2>
        <p className="mt-2 text-slate-700">Nenhum resultado é garantido. O aproveitamento depende da sua dedicação, prática e circunstâncias pessoais.</p>
        <h2 className="mt-6 text-xl font-bold">Garantia</h2>
        <p className="mt-2 text-slate-700">A garantia informada na página de divulgação é a da plataforma/produtor. O pedido de reembolso deve ser feito pelos canais oficiais dentro do prazo.</p>
        <h2 className="mt-6 text-xl font-bold">Suporte</h2>
        <p className="mt-2 text-slate-700">Suporte da compra e do acesso: canais oficiais da plataforma de vendas e do produtor, indicados no checkout e no e-mail de confirmação.</p>
        <p className="mt-8"><Link href="/politica-de-privacidade" className="underline">Política de Privacidade</Link></p>
      </div>
    </main>
  );
}
