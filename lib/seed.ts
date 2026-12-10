import { Aprendizado, Conexao, Produto } from "./types";

// Produtos de exemplo, só para visualizar. Troque pelos seus na tela Radar.
export const PRODUTOS_EXEMPLO: Produto[] = [
  { comissao: 47, exemplo: true, id: "p1", motivo: "Nicho grande, comissão alta e página de vendas clara.", nicho: "Emagrecimento", nome: "Emagrecer Sem Passar Fome (ebook)", plataforma: "Próprio", preco: 97 },
  { comissao: 38, exemplo: true, id: "p2", motivo: "Produto em alta, preço baixo facilita a primeira venda.", nicho: "Culinária", nome: "Receitas Air Fryer", plataforma: "Kiwify", preco: 47 },
  { comissao: 52, exemplo: true, id: "p3", motivo: "Comissão alta e público que paga por resultado.", nicho: "Renda extra", nome: "Curso de Afiliados do Zero", plataforma: "Eduzz", preco: 197 },
  { comissao: 29, exemplo: true, id: "p4", motivo: "Preço de entrada baixo, bom para testar criativo.", nicho: "Inglês", nome: "Inglês para Viagem", plataforma: "Monetizze", preco: 67 },
];

export const CONEXOES_INICIAIS: Conexao[] = [
  { conectada: false, descricao: "Criar campanhas e ler resultados. Precisa do Gerenciador de Negócios e de uma conta de anúncios.", id: "meta", nome: "Meta / Facebook Ads" },
  { conectada: false, descricao: "Receber a venda por webhook e calcular o lucro de verdade.", id: "kiwify", nome: "Kiwify" },
  { conectada: false, descricao: "Receber a venda por webhook e calcular o lucro de verdade.", id: "eduzz", nome: "Eduzz" },
  { conectada: false, descricao: "Receber a venda por webhook e calcular o lucro de verdade.", id: "monetizze", nome: "Monetizze" },
  { conectada: false, descricao: "Receber a venda por webhook e calcular o lucro de verdade.", id: "kirvano", nome: "Kirvano" },
];

export const APRENDIZADOS_EXEMPLO: Aprendizado[] = [
  { data: "09/12/2026", id: "a1", texto: "Erro: criativo com promessa de resultado rápido foi rejeitado pela Meta. Não usar mais.", tipo: "erro" },
  { data: "09/12/2026", id: "a2", texto: "Acerto: vídeo curto mostrando o prato pronto vendeu 2 vezes com R$ 27 gastos.", tipo: "acerto" },
];
