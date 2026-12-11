-- Rodar no SQL Editor do Supabase, só depois de criar o projeto.
-- Sem Supabase, o site usa o modo local (navegador) e estas tabelas não são usadas.
create table if not exists produtos (
  id text primary key, user_id uuid references auth.users,
  nome text not null, plataforma text not null, preco numeric not null,
  comissao numeric not null, nicho text not null, motivo text not null,
  exemplo boolean default false
);
create table if not exists campanhas (
  id text primary key, user_id uuid references auth.users,
  produto_id text not null, produto_nome text not null,
  orcamento_dia numeric not null, status text not null,
  aprovada boolean default false, criada_em text not null,
  criativos jsonb not null default '[]'
);
create table if not exists aprendizados (
  id text primary key, user_id uuid references auth.users,
  tipo text not null, texto text not null, data text not null
);
create table if not exists vendas (
  id text primary key,
  plataforma text not null, pedido_id text not null, produto text not null,
  valor numeric not null, comissao numeric not null, data text not null,
  evento text not null, recebido_em text not null
);
create table if not exists conexoes (
  id text primary key, user_id uuid references auth.users,
  nome text not null, conectada boolean default false, conta text
);
alter table vendas enable row level security;
-- Sem política para o usuário comum: só o servidor escreve e lê (a chave
-- service role passa por cima do RLS). Ninguém pelo navegador vê as vendas.
alter table produtos enable row level security;
alter table campanhas enable row level security;
alter table aprendizados enable row level security;
alter table conexoes enable row level security;
-- Políticas simples: cada usuário só vê os próprios registros.
create policy "dono ve produtos" on produtos for all using (auth.uid() = user_id);
create policy "dono ve campanhas" on campanhas for all using (auth.uid() = user_id);
create policy "dono ve aprendizados" on aprendizados for all using (auth.uid() = user_id);
create policy "dono ve conexoes" on conexoes for all using (auth.uid() = user_id);

-- Módulo 2 — páginas próprias (presell) geradas no painel, sem redeploy.
-- Só o servidor (service role) lê/escreve; a rota pública /p/[slug] lê no
-- servidor. Sem política anon: ninguém pelo navegador lista as páginas.
create table if not exists paginas_presell (
  slug text primary key,
  produto text not null, nicho text default '', preco numeric not null,
  url_original text default '', checkout_url text not null,
  regras_produtor text default '', conteudo jsonb not null,
  fonte text default 'template',
  criado_em text not null, atualizado_em text not null
);
alter table paginas_presell enable row level security;
