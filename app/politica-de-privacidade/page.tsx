import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Política de Privacidade" };
export default function PoliticaPrivacidade() {
  return (
    <main className="min-h-screen bg-white font-sans text-slate-900">
      <div className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="text-3xl font-extrabold">Política de Privacidade</h1>
        <p className="mt-4 text-slate-700">Esta é uma página de divulgação de um Representante Comercial / Afiliado Autorizado. Não vendemos diretamente aqui e não pedimos dados de pagamento nesta página.</p>
        <h2 className="mt-6 text-xl font-bold">O que coletamos aqui</h2>
        <p className="mt-2 text-slate-700">Esta página não tem formulário de cadastro. O servidor pode registrar dados técnicos básicos de acesso (como endereço IP e navegador) para segurança e funcionamento, conforme o provedor de hospedagem.</p>
        <h2 className="mt-6 text-xl font-bold">Compra e dados de pagamento</h2>
        <p className="mt-2 text-slate-700">Ao clicar no botão de compra, você vai para a plataforma de vendas indicada (por exemplo, Hotmart, Kiwify ou similar). É lá que dados pessoais e de pagamento são tratados, segundo a política de privacidade dessa plataforma e do produtor.</p>
        <h2 className="mt-6 text-xl font-bold">Links de afiliado</h2>
        <p className="mt-2 text-slate-700">Os botões desta página usam link de afiliado: se você comprar por ele, o afiliado pode receber comissão, sem custo extra para você e pelo preço oficial tabelado.</p>
        <h2 className="mt-6 text-xl font-bold">Seus direitos</h2>
        <p className="mt-2 text-slate-700">Para pedidos sobre dados da compra, acesso ou reembolso, use os canais oficiais da plataforma de vendas e do produtor, indicados no checkout e no e-mail de confirmação.</p>
        <p className="mt-8"><Link href="/termos-de-uso" className="underline">Termos de Uso</Link></p>
      </div>
    </main>
  );
}
