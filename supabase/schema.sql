-- Banco de dados do Navalha, para rodar no Supabase (Parte 2).
-- No Supabase: SQL Editor > New query > colar este arquivo > Run.

-- Necessário para a trava contra horários sobrepostos
create extension if not exists btree_gist;

create table barbearias (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  criado_em timestamptz not null default now()
);

create table barbeiros (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  nome text not null,
  ativo boolean not null default true
);

create table servicos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  nome text not null,
  preco numeric(10,2) not null check (preco >= 0),
  duracao_min int not null check (duracao_min between 5 and 480),
  ativo boolean not null default true
);

-- Só nome, telefone e aceite: o mínimo necessário (LGPD)
create table clientes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  nome text not null,
  telefone text not null check (telefone ~ '^[0-9]{10,11}$'),
  aceite_em timestamptz not null default now(),
  aceita_promocoes boolean not null default false,
  unique (barbearia_id, telefone)
);

create type situacao as enum ('marcado', 'confirmado', 'cancelado', 'concluido', 'faltou');

create table agendamentos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  barbeiro_id uuid not null references barbeiros(id),
  servico_id uuid not null references servicos(id),
  cliente_id uuid not null references clientes(id) on delete cascade,
  inicio timestamptz not null,
  fim timestamptz not null,
  preco numeric(10,2) not null,
  situacao situacao not null default 'marcado',
  criado_em timestamptz not null default now(),
  check (fim > inicio),

  -- A TRAVA: o banco recusa dois horários ativos do mesmo barbeiro que se cruzem,
  -- mesmo que duas pessoas cliquem no mesmo segundo.
  exclude using gist (
    barbeiro_id with =,
    tstzrange(inicio, fim) with &&
  ) where (situacao in ('marcado', 'confirmado'))
);

-- Folgas e horários bloqueados pelo dono
create table bloqueios (
  id uuid primary key default gen_random_uuid(),
  barbeiro_id uuid not null references barbeiros(id) on delete cascade,
  inicio timestamptz not null,
  fim timestamptz not null,
  motivo text,
  check (fim > inicio)
);

create index on agendamentos (barbeiro_id, inicio);
create index on agendamentos (cliente_id);

-- Segurança: ninguém lê nem grava direto nas tabelas.
-- Na Parte 2, o acesso será liberado só por funções seguras.
alter table barbearias enable row level security;
alter table barbeiros enable row level security;
alter table servicos enable row level security;
alter table clientes enable row level security;
alter table agendamentos enable row level security;
alter table bloqueios enable row level security;
