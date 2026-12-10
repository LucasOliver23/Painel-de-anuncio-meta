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
create table if not exists conexoes (
  id text primary key, user_id uuid references auth.users,
  nome text not null, conectada boolean default false, conta text
);
alter table produtos enable row level security;
alter table campanhas enable row level security;
alter table aprendizados enable row level security;
alter table conexoes enable row level security;
-- Políticas simples: cada usuário só vê os próprios registros.
create policy "dono ve produtos" on produtos for all using (auth.uid() = user_id);
create policy "dono ve campanhas" on campanhas for all using (auth.uid() = user_id);
create policy "dono ve aprendizados" on aprendizados for all using (auth.uid() = user_id);
create policy "dono ve conexoes" on conexoes for all using (auth.uid() = user_id);
