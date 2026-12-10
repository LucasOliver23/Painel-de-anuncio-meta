export type Plataforma = "Kiwify" | "Eduzz" | "Monetizze" | "Kirvano" | "Próprio";

export interface Produto {
  id: string;
  nome: string;
  plataforma: Plataforma;
  preco: number;
  comissao: number;
  nicho: string;
  motivo: string;
  exemplo?: boolean;
}

export type StatusCampanha = "teste" | "lucrando" | "pausada" | "prejuizo";

export interface Criativo {
  id: string;
  nome: string; // A, B ou C
  texto: string;
  gasto: number;
  cliques: number;
  vendas: number;
}

export interface Campanha {
  id: string;
  produtoId: string;
  produtoNome: string;
  orcamentoDia: number;
  status: StatusCampanha;
  aprovada: boolean;
  criadaEm: string;
  criativos: Criativo[];
}

export interface Aprendizado {
  id: string;
  tipo: "acerto" | "erro";
  texto: string;
  data: string;
}

export interface Conexao {
  id: string;
  nome: string;
  descricao: string;
  conectada: boolean;
  conta?: string;
}

export interface AnuncioBiblioteca {
  id: string;
  pagina: string;
  titulo: string;
  texto: string;
  diasNoAr: number;
  plataformas: string[];
  snapshotUrl?: string;
}

export interface AnuncioEncontrado {
  id: string;
  titulo: string;
  pagina: string;
  diasNoAr: number;
  textoOriginal: string;
  versaoMelhorada: string;
  data: string;
}
