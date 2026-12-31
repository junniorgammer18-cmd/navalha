-- Banco de dados do Navalha (Supabase / Postgres).
-- Rodar uma vez, num projeto novo: SQL Editor > New query > colar este arquivo > Run.
--
-- Segurança: o app NÃO lê nem grava direto nas tabelas.
-- Ele só chama as funções do fim deste arquivo, que conferem cada regra.

-- A extensão fica no esquema "extensions", separada das tabelas do app
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;

-- ===================== TABELAS =====================

create table barbearias (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  fuso text not null default 'America/Sao_Paulo',
  criado_em timestamptz not null default now()
);

create table barbeiros (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  nome text not null,
  ordem int not null default 0,
  ativo boolean not null default true
);

create table servicos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  nome text not null,
  preco numeric(10,2) not null check (preco >= 0),
  duracao_min int not null check (duracao_min between 5 and 480),
  ordem int not null default 0,
  ativo boolean not null default true
);

-- Só nome, telefone e aceite: o mínimo necessário (LGPD)
create table clientes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  nome text not null,
  telefone text not null check (telefone ~ '^[0-9]{10,11}$'),
  aceite_em timestamptz not null default now(),
  unique (barbearia_id, telefone)
);

create type situacao as enum ('marcado', 'confirmado', 'cancelado', 'concluido', 'faltou');

create table agendamentos (
  id uuid primary key default gen_random_uuid(),
  -- A "chave" do horário: fica guardada só no celular de quem marcou.
  -- Sem ela, ninguém vê, confirma ou cancela o horário de outra pessoa.
  token uuid not null unique default gen_random_uuid(),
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
create index on bloqueios (barbeiro_id, inicio);

alter table barbearias enable row level security;
alter table barbeiros enable row level security;
alter table servicos enable row level security;
alter table clientes enable row level security;
alter table agendamentos enable row level security;
alter table bloqueios enable row level security;

-- ===================== DADOS INICIAIS =====================
-- O id fixo da barbearia é o mesmo que está em src/lib/config.ts

insert into barbearias (id, nome) values ('00000000-0000-0000-0000-000000000001', 'Navalha');

insert into barbeiros (barbearia_id, nome, ordem) values
  ('00000000-0000-0000-0000-000000000001', 'Barbeiro 1', 1),
  ('00000000-0000-0000-0000-000000000001', 'Barbeiro 2', 2);

insert into servicos (barbearia_id, nome, preco, duracao_min, ordem) values
  ('00000000-0000-0000-0000-000000000001', 'Corte social', 35, 30, 1),
  ('00000000-0000-0000-0000-000000000001', 'Degradê', 45, 30, 2),
  ('00000000-0000-0000-0000-000000000001', 'Barba', 30, 30, 3),
  ('00000000-0000-0000-0000-000000000001', 'Corte e barba', 70, 60, 4),
  ('00000000-0000-0000-0000-000000000001', 'Sobrancelha', 15, 30, 5);

-- ===================== FUNÇÕES QUE O APP CHAMA =====================
-- "security definer": a função roda com permissão do banco, mas só faz o que está escrito nela.

-- Serviços à venda
create function servicos_ativos(p_barbearia uuid)
returns table (id uuid, nome text, preco numeric, duracao_min int)
language sql stable security definer set search_path = public as $$
  select s.id, s.nome, s.preco, s.duracao_min from servicos s
  where s.barbearia_id = p_barbearia and s.ativo order by s.ordem, s.nome;
$$;

-- Barbeiros que atendem
create function barbeiros_ativos(p_barbearia uuid)
returns table (id uuid, nome text)
language sql stable security definer set search_path = public as $$
  select b.id, b.nome from barbeiros b
  where b.barbearia_id = p_barbearia and b.ativo order by b.ordem, b.nome;
$$;

-- Períodos ocupados de um dia, em minutos desde a meia-noite.
-- Não mostra quem é o cliente: só que o horário está ocupado.
create function ocupacoes(p_barbearia uuid, p_dia date)
returns table (barbeiro_id uuid, inicio_min int, fim_min int)
language sql stable security definer set search_path = public as $$
  with b as (select fuso from barbearias where id = p_barbearia),
  periodos as (
    select a.barbeiro_id, a.inicio, a.fim from agendamentos a
    where a.barbearia_id = p_barbearia and a.situacao in ('marcado', 'confirmado')
    union all
    select x.barbeiro_id, x.inicio, x.fim from bloqueios x
    join barbeiros br on br.id = x.barbeiro_id where br.barbearia_id = p_barbearia
  )
  select p.barbeiro_id,
    greatest(0, (extract(epoch from (p.inicio at time zone b.fuso) - p_dia::timestamp) / 60)::int),
    least(1440, (extract(epoch from (p.fim at time zone b.fuso) - p_dia::timestamp) / 60)::int)
  from periodos p, b
  where (p.inicio at time zone b.fuso) < (p_dia + 1)::timestamp
    and (p.fim at time zone b.fuso) > p_dia::timestamp;
$$;

-- Marcar (ou remarcar) um horário. Confere todas as regras de novo, no servidor.
create function agendar(
  p_barbearia uuid,
  p_servico uuid,
  p_barbeiro uuid,        -- null = qualquer um
  p_dia date,
  p_hora text,            -- 'HH:MM'
  p_nome text,
  p_telefone text,
  p_remarcar uuid default null  -- token do horário antigo, ao remarcar
)
returns table (token uuid, barbeiro_nome text)
language plpgsql security definer set search_path = public as $$
declare
  -- Funcionamento: 9h às 19h, almoço das 12h às 13h, horários de 30 em 30 minutos
  c_abre constant int := 9 * 60;
  c_fecha constant int := 19 * 60;
  c_almoco_ini constant int := 12 * 60;
  c_almoco_fim constant int := 13 * 60;
  c_passo constant int := 30;
  c_max_ativos constant int := 3;

  v_fuso text;
  v_serv servicos%rowtype;
  v_ini_min int;
  v_fim_min int;
  v_inicio timestamptz;
  v_fim timestamptz;
  v_nome text := btrim(coalesce(p_nome, ''));
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_cliente uuid;
  v_antigo agendamentos%rowtype;
  v_barb record;
  v_token uuid;
begin
  select fuso into v_fuso from barbearias where id = p_barbearia;
  if v_fuso is null then raise exception 'Barbearia não encontrada.'; end if;

  if char_length(v_nome) < 2 or char_length(v_nome) > 80 then
    raise exception 'Informe seu nome.';
  end if;
  if v_tel !~ '^[0-9]{10,11}$' then
    raise exception 'Informe o telefone com DDD, só números.';
  end if;

  select * into v_serv from servicos where id = p_servico and barbearia_id = p_barbearia and ativo;
  if not found then raise exception 'Serviço não encontrado.'; end if;

  if p_hora !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Horário inválido.'; end if;
  v_ini_min := split_part(p_hora, ':', 1)::int * 60 + split_part(p_hora, ':', 2)::int;
  v_fim_min := v_ini_min + v_serv.duracao_min;

  if v_ini_min < c_abre or v_fim_min > c_fecha or (v_ini_min - c_abre) % c_passo <> 0
     or (v_ini_min < c_almoco_fim and c_almoco_ini < v_fim_min) then
    raise exception 'Esse horário não está disponível.';
  end if;

  v_inicio := (p_dia + make_interval(mins => v_ini_min)) at time zone v_fuso;
  v_fim := v_inicio + make_interval(mins => v_serv.duracao_min);
  if v_inicio <= now() then raise exception 'Esse horário já passou.'; end if;
  if p_dia > (now() at time zone v_fuso)::date + 60 then
    raise exception 'Só é possível marcar até 60 dias à frente.';
  end if;

  -- Cliente: cria ou atualiza o nome
  insert into clientes (barbearia_id, nome, telefone) values (p_barbearia, v_nome, v_tel)
  on conflict (barbearia_id, telefone) do update set nome = excluded.nome
  returning id into v_cliente;

  -- Remarcar: libera o horário antigo (se algo der errado depois, tudo é desfeito)
  if p_remarcar is not null then
    select * into v_antigo from agendamentos
    where agendamentos.token = p_remarcar and barbearia_id = p_barbearia
      and situacao in ('marcado', 'confirmado') and inicio > now();
    if not found then raise exception 'Horário para remarcar não encontrado.'; end if;
    update agendamentos set situacao = 'cancelado' where id = v_antigo.id;
  end if;

  -- Contra abuso: no máximo 3 horários futuros ativos por telefone
  if (select count(*) from agendamentos a where a.cliente_id = v_cliente
      and a.situacao in ('marcado', 'confirmado') and a.inicio > now()) >= c_max_ativos then
    raise exception 'Você já tem % horários marcados. Cancele um para marcar outro.', c_max_ativos;
  end if;

  -- Tenta cada barbeiro (o escolhido, ou todos na ordem). A trava do banco decide.
  for v_barb in
    select b.id, b.nome from barbeiros b
    where b.barbearia_id = p_barbearia and b.ativo and (p_barbeiro is null or b.id = p_barbeiro)
    order by b.ordem, b.nome
  loop
    continue when exists (
      select 1 from bloqueios x where x.barbeiro_id = v_barb.id and x.inicio < v_fim and v_inicio < x.fim
    );
    begin
      insert into agendamentos (barbearia_id, barbeiro_id, servico_id, cliente_id, inicio, fim, preco)
      values (p_barbearia, v_barb.id, v_serv.id, v_cliente, v_inicio, v_fim, v_serv.preco)
      returning agendamentos.token into v_token;
      return query select v_token, v_barb.nome;
      return;
    exception when exclusion_violation then
      null; -- ocupado: tenta o próximo
    end;
  end loop;

  raise exception 'Esse horário acabou de ser ocupado. Escolha outro.';
end;
$$;

-- Horários deste aparelho (pelas chaves guardadas nele)
create function meus_agendamentos(p_tokens uuid[])
returns table (
  token uuid, dia date, hora text, servico_id uuid, servico_nome text, duracao_min int,
  barbeiro_id uuid, barbeiro_nome text, preco numeric, situacao situacao
)
language sql stable security definer set search_path = public as $$
  select a.token,
    (a.inicio at time zone br.fuso)::date,
    to_char(a.inicio at time zone br.fuso, 'HH24:MI'),
    s.id, s.nome, s.duracao_min, b.id, b.nome, a.preco, a.situacao
  from agendamentos a
  join barbearias br on br.id = a.barbearia_id
  join servicos s on s.id = a.servico_id
  join barbeiros b on b.id = a.barbeiro_id
  where a.token = any (coalesce(p_tokens[1:50], '{}'))
  order by a.inicio;
$$;

-- O cliente só pode confirmar ou cancelar um horário futuro dele
create function mudar_situacao(p_token uuid, p_situacao situacao)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_situacao not in ('confirmado', 'cancelado') then raise exception 'Ação não permitida.'; end if;
  update agendamentos set situacao = p_situacao
  where token = p_token and situacao in ('marcado', 'confirmado') and inicio > now();
  if not found then raise exception 'Horário não encontrado ou já passou.'; end if;
end;
$$;

-- Só essas funções ficam liberadas para o app
revoke all on function servicos_ativos(uuid), barbeiros_ativos(uuid), ocupacoes(uuid, date),
  agendar(uuid, uuid, uuid, date, text, text, text, uuid), meus_agendamentos(uuid[]),
  mudar_situacao(uuid, situacao) from public;
grant execute on function servicos_ativos(uuid), barbeiros_ativos(uuid), ocupacoes(uuid, date),
  agendar(uuid, uuid, uuid, date, text, text, text, uuid), meus_agendamentos(uuid[]),
  mudar_situacao(uuid, situacao) to anon, authenticated;
