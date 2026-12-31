-- Navalha, parte 3: tudo o que existia nos protótipos, agora no servidor.
-- Rodar depois de schema.sql. Não apaga nenhum dado existente.
--
-- Novidades: descrição dos serviços, promoções, produtos e reservas com Pix,
-- fidelidade (selos, níveis e prêmios), chat entre cliente e barbearia,
-- fotos dos cortes por barbeiro, atendimentos sem agendamento, configurações
-- e a área do dono com login.

set search_path = public, extensions;

-- ===================== TABELAS NOVAS E COLUNAS =====================

alter table barbearias
  add column whatsapp text check (whatsapp ~ '^[0-9]{12,13}$'),
  add column pix text check (char_length(pix) <= 140);

alter table servicos
  add column descricao text not null default '' check (char_length(descricao) <= 200);

update servicos set descricao = case nome
  when 'Corte social' then 'Tesoura e máquina, acabamento clássico'
  when 'Degradê' then 'Low, mid ou high fade'
  when 'Barba' then 'Toalha quente e navalha'
  when 'Corte e barba' then 'Combo completo'
  when 'Sobrancelha' then 'Limpeza e alinhamento'
  else descricao end;

-- A "chave do cliente": fica guardada só no celular dele. Libera fidelidade, chat e reservas.
alter table clientes
  add column chave uuid not null unique default gen_random_uuid(),
  add column selos int not null default 0 check (selos >= 0),
  add column visitas int not null default 0 check (visitas >= 0),
  add column premios_usados int[] not null default '{}';

create table promocoes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 60),
  servico_id uuid not null references servicos(id) on delete cascade,
  desconto int not null check (desconto between 1 and 90),
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

create table produtos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 80),
  descricao text not null default '' check (char_length(descricao) <= 200),
  preco numeric(10,2) not null check (preco >= 0),
  estoque int not null default 0 check (estoque >= 0),
  foto_url text check (char_length(foto_url) <= 500),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table reservas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  produto_id uuid not null references produtos(id),
  cliente_id uuid not null references clientes(id) on delete cascade,
  preco numeric(10,2) not null,
  pago boolean not null default false,
  criado_em timestamptz not null default now()
);

create table mensagens (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  cliente_id uuid not null references clientes(id) on delete cascade,
  de text not null check (de in ('cliente', 'barbearia')),
  texto text not null check (char_length(texto) between 1 and 1000),
  lida boolean not null default false,
  criado_em timestamptz not null default now()
);

create table fotos_cortes (
  id uuid primary key default gen_random_uuid(),
  barbeiro_id uuid not null references barbeiros(id) on delete cascade,
  url text not null check (char_length(url) <= 500),
  caminho text not null check (char_length(caminho) <= 300),
  criado_em timestamptz not null default now()
);

-- Atendimento feito sem agendamento (cliente que chegou na hora)
create table avulsos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references barbearias(id) on delete cascade,
  servico_id uuid not null references servicos(id),
  preco numeric(10,2) not null,
  dia date not null,
  criado_em timestamptz not null default now()
);

-- Quem é dono de qual barbearia (contas do login do Supabase)
create table donos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  barbearia_id uuid not null references barbearias(id) on delete cascade
);

-- E-mail autorizado a virar dono. A conta é criada e confirmada pelo e-mail, como qualquer conta
-- do Supabase; no primeiro login, ativar_dono() liga a conta à barbearia e apaga o convite.
create table donos_convites (
  email text primary key,
  barbearia_id uuid not null references barbearias(id) on delete cascade
);

create index on promocoes (barbearia_id);
create index on produtos (barbearia_id);
create index on reservas (cliente_id);
create index on mensagens (cliente_id, criado_em);
create index on fotos_cortes (barbeiro_id);
create index on avulsos (barbearia_id, dia);

alter table promocoes enable row level security;
alter table produtos enable row level security;
alter table reservas enable row level security;
alter table mensagens enable row level security;
alter table fotos_cortes enable row level security;
alter table avulsos enable row level security;
alter table donos enable row level security;
alter table donos_convites enable row level security;

-- ===================== DADOS DE EXEMPLO =====================

insert into donos_convites (email, barbearia_id)
values ('junniorgammer18@gmail.com', '00000000-0000-0000-0000-000000000001');

insert into promocoes (barbearia_id, nome, servico_id, desconto)
select barbearia_id, 'Semana da barba', id, 20 from servicos
where nome = 'Barba' and barbearia_id = '00000000-0000-0000-0000-000000000001';

insert into produtos (barbearia_id, nome, descricao, preco, estoque) values
  ('00000000-0000-0000-0000-000000000001', 'Pomada modeladora', 'Fixação forte, efeito seco', 35, 5),
  ('00000000-0000-0000-0000-000000000001', 'Óleo para barba', 'Hidrata e dá brilho', 30, 5);

-- ===================== AJUDANTES =====================

-- Maior desconto ativo de um serviço
create function desconto_de(p_servico uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(max(desconto), 0) from promocoes where servico_id = p_servico and ativa;
$$;

create function preco_final(p_servico uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select round(s.preco * (100 - desconto_de(s.id)) / 100.0, 2) from servicos s where s.id = p_servico;
$$;

-- Barbearia de quem está logado (null se não for dono)
create function meu_dono() returns uuid
language sql stable security definer set search_path = public as $$
  select barbearia_id from donos where user_id = auth.uid();
$$;

create function exige_dono() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v uuid := meu_dono();
begin
  if v is null then raise exception 'Acesso só para o dono da barbearia.'; end if;
  return v;
end;
$$;

-- Cliente dono de uma chave
create function cliente_da_chave(p_chave uuid) returns clientes
language plpgsql stable security definer set search_path = public as $$
declare c clientes%rowtype;
begin
  select * into c from clientes where chave = p_chave;
  if not found then raise exception 'Cadastro não encontrado neste aparelho. Faça um agendamento para entrar.'; end if;
  return c;
end;
$$;


-- ===================== FUNÇÕES PÚBLICAS (qualquer visitante) =====================

drop function servicos_ativos(uuid);
create function servicos_ativos(p_barbearia uuid)
returns table (id uuid, nome text, descricao text, preco numeric, preco_final numeric, desconto int, duracao_min int)
language sql stable security definer set search_path = public as $$
  select s.id, s.nome, s.descricao, s.preco, preco_final(s.id), desconto_de(s.id), s.duracao_min
  from servicos s where s.barbearia_id = p_barbearia and s.ativo order by s.ordem, s.nome;
$$;

create function promocoes_ativas(p_barbearia uuid)
returns table (id uuid, nome text, servico_id uuid, servico_nome text, desconto int)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, s.id, s.nome, p.desconto from promocoes p join servicos s on s.id = p.servico_id
  where p.barbearia_id = p_barbearia and p.ativa and s.ativo order by p.criado_em;
$$;

create function produtos_ativos(p_barbearia uuid)
returns table (id uuid, nome text, descricao text, preco numeric, estoque int, foto_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome, p.descricao, p.preco, p.estoque, p.foto_url from produtos p
  where p.barbearia_id = p_barbearia and p.ativo order by p.criado_em;
$$;

create function fotos_dos_cortes(p_barbearia uuid)
returns table (id uuid, barbeiro_id uuid, url text)
language sql stable security definer set search_path = public as $$
  select f.id, f.barbeiro_id, f.url from fotos_cortes f join barbeiros b on b.id = f.barbeiro_id
  where b.barbearia_id = p_barbearia and b.ativo order by f.criado_em desc;
$$;

create function config_publica(p_barbearia uuid)
returns table (nome text, whatsapp text, pix text)
language sql stable security definer set search_path = public as $$
  select nome, whatsapp, pix from barbearias where id = p_barbearia;
$$;

-- ===================== FUNÇÕES DO CLIENTE (com a chave do aparelho) =====================

-- Entrar sem agendar: cria o cadastro, ou reconhece o aparelho que já tem a chave
create function entrar_cliente(p_barbearia uuid, p_nome text, p_telefone text, p_chave uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_nome text := btrim(coalesce(p_nome, ''));
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  c clientes%rowtype;
begin
  if char_length(v_nome) < 2 or char_length(v_nome) > 80 then raise exception 'Informe seu nome.'; end if;
  if v_tel !~ '^[0-9]{10,11}$' then raise exception 'Informe o telefone com DDD, só números.'; end if;
  select * into c from clientes where barbearia_id = p_barbearia and telefone = v_tel;
  if not found then
    insert into clientes (barbearia_id, nome, telefone) values (p_barbearia, v_nome, v_tel) returning * into c;
    return c.chave;
  end if;
  if c.chave = p_chave then
    update clientes set nome = v_nome where id = c.id;
    return c.chave;
  end if;
  raise exception 'Este telefone já tem cadastro em outro aparelho. Use o celular em que você marcou ou fale com a barbearia.';
end;
$$;

-- Marcar (ou remarcar). Agora aplica a promoção e devolve a chave do cliente.
drop function agendar(uuid, uuid, uuid, date, text, text, text, uuid);
create function agendar(
  p_barbearia uuid,
  p_servico uuid,
  p_barbeiro uuid,        -- null = qualquer um
  p_dia date,
  p_hora text,            -- 'HH:MM'
  p_nome text,
  p_telefone text,
  p_remarcar uuid default null,  -- token do horário antigo, ao remarcar
  p_chave uuid default null      -- chave do cliente guardada no aparelho
)
returns table (token uuid, barbeiro_nome text, chave uuid)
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
  v_cli clientes%rowtype;
  v_novo boolean := false;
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

  -- Cliente: cria; só atualiza o nome de quem tem a chave
  select * into v_cli from clientes where barbearia_id = p_barbearia and telefone = v_tel;
  if not found then
    insert into clientes (barbearia_id, nome, telefone) values (p_barbearia, v_nome, v_tel) returning * into v_cli;
    v_novo := true;
  elsif v_cli.chave = p_chave then
    update clientes set nome = v_nome where id = v_cli.id;
  end if;

  -- Remarcar: libera o horário antigo (se algo der errado depois, tudo é desfeito)
  if p_remarcar is not null then
    select * into v_antigo from agendamentos
    where agendamentos.token = p_remarcar and barbearia_id = p_barbearia
      and situacao in ('marcado', 'confirmado') and inicio > now();
    if not found then raise exception 'Horário para remarcar não encontrado.'; end if;
    update agendamentos set situacao = 'cancelado' where id = v_antigo.id;
  end if;

  -- Contra abuso: no máximo 3 horários futuros ativos por telefone
  if (select count(*) from agendamentos a where a.cliente_id = v_cli.id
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
      values (p_barbearia, v_barb.id, v_serv.id, v_cli.id, v_inicio, v_fim, preco_final(v_serv.id))
      returning agendamentos.token into v_token;
      return query select v_token, v_barb.nome,
        case when v_novo or v_cli.chave = p_chave then v_cli.chave else null end;
      return;
    exception when exclusion_violation then
      null; -- ocupado: tenta o próximo
    end;
  end loop;

  raise exception 'Esse horário acabou de ser ocupado. Escolha outro.';
end;
$$;

create function meu_cliente(p_chave uuid)
returns table (nome text, telefone text, selos int, visitas int, premios_usados int[])
language plpgsql stable security definer set search_path = public as $$
declare c clientes%rowtype := cliente_da_chave(p_chave);
begin
  return query select c.nome, c.telefone, c.selos, c.visitas, c.premios_usados;
end;
$$;

create function reservar(p_chave uuid, p_produto uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  c clientes%rowtype := cliente_da_chave(p_chave);
  p produtos%rowtype;
  v_id uuid;
begin
  if (select count(*) from reservas where cliente_id = c.id and not pago) >= 5 then
    raise exception 'Você já tem 5 reservas aguardando pagamento.';
  end if;
  select * into p from produtos where id = p_produto and barbearia_id = c.barbearia_id and ativo for update;
  if not found then raise exception 'Produto não encontrado.'; end if;
  if p.estoque < 1 then raise exception 'Produto esgotado.'; end if;
  update produtos set estoque = estoque - 1 where id = p.id;
  insert into reservas (barbearia_id, produto_id, cliente_id, preco) values (c.barbearia_id, p.id, c.id, p.preco)
  returning id into v_id;
  return v_id;
end;
$$;

create function minhas_reservas(p_chave uuid)
returns table (id uuid, produto text, preco numeric, pago boolean, criado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare c clientes%rowtype := cliente_da_chave(p_chave);
begin
  return query select r.id, p.nome, r.preco, r.pago, r.criado_em
  from reservas r join produtos p on p.id = r.produto_id where r.cliente_id = c.id order by r.criado_em desc;
end;
$$;

create function minhas_mensagens(p_chave uuid)
returns table (de text, texto text, criado_em timestamptz)
language plpgsql security definer set search_path = public as $$
declare c clientes%rowtype := cliente_da_chave(p_chave);
begin
  update mensagens set lida = true where cliente_id = c.id and mensagens.de = 'barbearia' and not lida;
  return query select m.de, m.texto, m.criado_em from mensagens m where m.cliente_id = c.id order by m.criado_em;
end;
$$;

create function enviar_mensagem(p_chave uuid, p_texto text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  c clientes%rowtype := cliente_da_chave(p_chave);
  v text := btrim(coalesce(p_texto, ''));
begin
  if char_length(v) < 1 or char_length(v) > 1000 then raise exception 'Escreva uma mensagem de até 1000 letras.'; end if;
  if (select count(*) from mensagens where cliente_id = c.id and de = 'cliente'
      and criado_em > now() - interval '1 hour') >= 30 then
    raise exception 'Muitas mensagens seguidas. Aguarde um pouco.';
  end if;
  insert into mensagens (barbearia_id, cliente_id, de, texto) values (c.barbearia_id, c.id, 'cliente', v);
end;
$$;

-- LGPD: o cliente apaga o próprio cadastro, horários, reservas e mensagens
create function excluir_meus_dados(p_chave uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare c clientes%rowtype := cliente_da_chave(p_chave);
begin
  update produtos p set estoque = p.estoque + x.n
  from (select produto_id, count(*)::int n from reservas where cliente_id = c.id and not pago group by produto_id) x
  where p.id = x.produto_id;
  delete from clientes where id = c.id;
end;
$$;

-- ===================== ÁREA DO DONO (precisa de login) =====================

-- Chamada depois do login: transforma o e-mail convidado em dono
create function ativar_dono()
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_conv donos_convites%rowtype;
begin
  if auth.uid() is null then return false; end if;
  if meu_dono() is not null then return true; end if;
  select * into v_conv from donos_convites where lower(email) = lower(auth.email());
  if not found then return false; end if;
  insert into donos (user_id, barbearia_id) values (auth.uid(), v_conv.barbearia_id);
  delete from donos_convites where email = v_conv.email;
  return true;
end;
$$;

create function dono_painel(p_dia date)
returns table (id uuid, tipo text, hora text, cliente text, telefone text, servico text,
  barbeiro text, preco numeric, situacao text)
language plpgsql stable security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_fuso text;
begin
  select fuso into v_fuso from barbearias where barbearias.id = v_b;
  return query
  select a.id, 'agendamento', to_char(a.inicio at time zone v_fuso, 'HH24:MI'), c.nome, c.telefone, s.nome,
    b.nome, a.preco, a.situacao::text
  from agendamentos a join clientes c on c.id = a.cliente_id join servicos s on s.id = a.servico_id
  join barbeiros b on b.id = a.barbeiro_id
  where a.barbearia_id = v_b and (a.inicio at time zone v_fuso)::date = p_dia and a.situacao <> 'cancelado'
  union all
  select v.id, 'avulso', to_char(v.criado_em at time zone v_fuso, 'HH24:MI'), 'Sem agendamento', null, s.nome,
    null, v.preco, 'concluido'
  from avulsos v join servicos s on s.id = v.servico_id where v.barbearia_id = v_b and v.dia = p_dia
  order by 3;
end;
$$;

create function dono_historico()
returns table (dia date, servicos int, cortes int, faturado numeric)
language plpgsql stable security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_fuso text;
begin
  select fuso into v_fuso from barbearias where id = v_b;
  return query
  with feitos as (
    select (a.inicio at time zone v_fuso)::date d, s.nome, a.preco from agendamentos a join servicos s on s.id = a.servico_id
    where a.barbearia_id = v_b and a.situacao = 'concluido'
    union all
    select v.dia, s.nome, v.preco from avulsos v join servicos s on s.id = v.servico_id where v.barbearia_id = v_b
  )
  select d, count(*)::int, count(*) filter (where nome ~* 'corte|degrad')::int, sum(preco)
  from feitos where d > (now() at time zone v_fuso)::date - 120 group by d order by d desc;
end;
$$;

create function dono_concluir(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_cli uuid;
begin
  update agendamentos set situacao = 'concluido'
  where id = p_id and barbearia_id = v_b and situacao in ('marcado', 'confirmado') returning cliente_id into v_cli;
  if v_cli is null then raise exception 'Horário não encontrado ou já concluído.'; end if;
  update clientes set selos = selos + 1, visitas = visitas + 1 where id = v_cli;
end;
$$;

create function dono_mudar(p_id uuid, p_situacao situacao) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  if p_situacao not in ('faltou', 'cancelado') then raise exception 'Ação não permitida.'; end if;
  update agendamentos set situacao = p_situacao
  where id = p_id and barbearia_id = v_b and situacao in ('marcado', 'confirmado');
  if not found then raise exception 'Horário não encontrado ou já encerrado.'; end if;
end;
$$;

create function dono_avulso(p_servico uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_fuso text;
begin
  select fuso into v_fuso from barbearias where id = v_b;
  if not exists (select 1 from servicos where id = p_servico and barbearia_id = v_b and ativo) then
    raise exception 'Serviço não encontrado.';
  end if;
  insert into avulsos (barbearia_id, servico_id, preco, dia)
  values (v_b, p_servico, preco_final(p_servico), (now() at time zone v_fuso)::date);
end;
$$;

create function dono_clientes()
returns table (id uuid, nome text, telefone text, selos int, visitas int, premios_usados int[],
  ultima_visita date, proximo text)
language plpgsql stable security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_fuso text;
begin
  select fuso into v_fuso from barbearias where barbearias.id = v_b;
  return query
  select c.id, c.nome, c.telefone, c.selos, c.visitas, c.premios_usados,
    (select max((a.inicio at time zone v_fuso)::date) from agendamentos a where a.cliente_id = c.id and a.situacao = 'concluido'),
    (select to_char(min(a.inicio) at time zone v_fuso, 'DD/MM "às" HH24:MI') from agendamentos a
      where a.cliente_id = c.id and a.situacao in ('marcado', 'confirmado') and a.inicio > now())
  from clientes c where c.barbearia_id = v_b order by c.nome;
end;
$$;

create function dono_dar_selo(p_cliente uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  update clientes set selos = selos + 1 where id = p_cliente and barbearia_id = v_b;
  if not found then raise exception 'Cliente não encontrado.'; end if;
end;
$$;

-- Prêmios: 4 selos = sobrancelha, 7 = barba, 10 = corte (e o cartão recomeça)
create function dono_entregar_premio(p_cliente uuid, p_marco int) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); c clientes%rowtype;
begin
  if p_marco not in (4, 7, 10) then raise exception 'Prêmio inválido.'; end if;
  select * into c from clientes where id = p_cliente and barbearia_id = v_b for update;
  if not found then raise exception 'Cliente não encontrado.'; end if;
  if c.selos < p_marco or p_marco = any (c.premios_usados) then raise exception 'Esse prêmio não está liberado.'; end if;
  if p_marco = 10 then
    update clientes set selos = selos - 10, premios_usados = '{}' where id = c.id;
  else
    update clientes set premios_usados = premios_usados || p_marco where id = c.id;
  end if;
end;
$$;

create function dono_excluir_cliente(p_cliente uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  update produtos p set estoque = p.estoque + x.n
  from (select produto_id, count(*)::int n from reservas where cliente_id = p_cliente and not pago group by produto_id) x
  where p.id = x.produto_id;
  delete from clientes where id = p_cliente and barbearia_id = v_b;
  if not found then raise exception 'Cliente não encontrado.'; end if;
end;
$$;

create function dono_salvar_servico(p_id uuid, p_nome text, p_descricao text, p_preco numeric, p_duracao int)
returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_nome text := btrim(coalesce(p_nome, ''));
begin
  if char_length(v_nome) < 2 or char_length(v_nome) > 60 then raise exception 'Informe o nome do serviço.'; end if;
  if p_preco is null or p_preco <= 0 then raise exception 'Informe o preço do serviço.'; end if;
  if p_duracao is null or p_duracao not in (30, 60, 90, 120) then raise exception 'A duração deve ser de 30, 60, 90 ou 120 minutos.'; end if;
  if p_id is null then
    insert into servicos (barbearia_id, nome, descricao, preco, duracao_min, ordem)
    values (v_b, v_nome, left(btrim(coalesce(p_descricao, '')), 200), p_preco, p_duracao,
      (select coalesce(max(ordem), 0) + 1 from servicos where barbearia_id = v_b));
  else
    update servicos set nome = v_nome, descricao = left(btrim(coalesce(p_descricao, '')), 200), preco = p_preco, duracao_min = p_duracao
    where id = p_id and barbearia_id = v_b;
    if not found then raise exception 'Serviço não encontrado.'; end if;
  end if;
end;
$$;

create function dono_excluir_servico(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  if (select count(*) from servicos where barbearia_id = v_b and ativo) < 2 then
    raise exception 'Mantenha pelo menos um serviço.';
  end if;
  update servicos set ativo = false where id = p_id and barbearia_id = v_b;
  if not found then raise exception 'Serviço não encontrado.'; end if;
  update promocoes set ativa = false where servico_id = p_id;
end;
$$;

create function dono_salvar_barbeiro(p_id uuid, p_nome text) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_nome text := btrim(coalesce(p_nome, ''));
begin
  if char_length(v_nome) < 2 or char_length(v_nome) > 40 then raise exception 'Informe o nome do barbeiro.'; end if;
  if p_id is null then
    insert into barbeiros (barbearia_id, nome, ordem)
    values (v_b, v_nome, (select coalesce(max(ordem), 0) + 1 from barbeiros where barbearia_id = v_b));
  else
    update barbeiros set nome = v_nome where id = p_id and barbearia_id = v_b;
    if not found then raise exception 'Barbeiro não encontrado.'; end if;
  end if;
end;
$$;

create function dono_excluir_barbeiro(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  if (select count(*) from barbeiros where barbearia_id = v_b and ativo) < 2 then
    raise exception 'Mantenha pelo menos um barbeiro.';
  end if;
  if exists (select 1 from agendamentos where barbeiro_id = p_id and situacao in ('marcado', 'confirmado') and inicio > now()) then
    raise exception 'Esse barbeiro tem horários marcados. Cancele ou conclua antes de excluir.';
  end if;
  update barbeiros set ativo = false where id = p_id and barbearia_id = v_b;
  if not found then raise exception 'Barbeiro não encontrado.'; end if;
end;
$$;

create function dono_adicionar_foto(p_barbeiro uuid, p_url text, p_caminho text) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  if not exists (select 1 from barbeiros where id = p_barbeiro and barbearia_id = v_b) then
    raise exception 'Barbeiro não encontrado.';
  end if;
  insert into fotos_cortes (barbeiro_id, url, caminho) values (p_barbeiro, p_url, p_caminho);
end;
$$;

-- Devolve o caminho do arquivo, para o app apagar a imagem guardada
create function dono_remover_foto(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_caminho text;
begin
  delete from fotos_cortes f using barbeiros b
  where f.id = p_id and b.id = f.barbeiro_id and b.barbearia_id = v_b returning f.caminho into v_caminho;
  if v_caminho is null then raise exception 'Foto não encontrada.'; end if;
  return v_caminho;
end;
$$;

create function dono_salvar_produto(p_id uuid, p_nome text, p_descricao text, p_preco numeric, p_estoque int, p_foto_url text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_nome text := btrim(coalesce(p_nome, ''));
begin
  if char_length(v_nome) < 2 or char_length(v_nome) > 80 then raise exception 'Informe o nome do produto.'; end if;
  if p_preco is null or p_preco <= 0 then raise exception 'Informe o preço do produto.'; end if;
  if p_estoque is null or p_estoque < 0 then raise exception 'Informe o estoque.'; end if;
  if p_id is null then
    insert into produtos (barbearia_id, nome, descricao, preco, estoque, foto_url)
    values (v_b, v_nome, left(btrim(coalesce(p_descricao, '')), 200), p_preco, p_estoque, p_foto_url);
  else
    update produtos set nome = v_nome, descricao = left(btrim(coalesce(p_descricao, '')), 200), preco = p_preco,
      estoque = p_estoque, foto_url = coalesce(p_foto_url, foto_url)
    where id = p_id and barbearia_id = v_b;
    if not found then raise exception 'Produto não encontrado.'; end if;
  end if;
end;
$$;

create function dono_excluir_produto(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  update produtos set ativo = false where id = p_id and barbearia_id = v_b;
  if not found then raise exception 'Produto não encontrado.'; end if;
end;
$$;

create function dono_reservas()
returns table (id uuid, cliente text, telefone text, produto text, preco numeric, pago boolean, criado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  return query select r.id, c.nome, c.telefone, p.nome, r.preco, r.pago, r.criado_em
  from reservas r join clientes c on c.id = r.cliente_id join produtos p on p.id = r.produto_id
  where r.barbearia_id = v_b order by r.pago, r.criado_em desc limit 200;
end;
$$;

create function dono_reserva(p_id uuid, p_acao text) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); r reservas%rowtype;
begin
  select * into r from reservas where id = p_id and barbearia_id = v_b and not pago for update;
  if not found then raise exception 'Reserva não encontrada ou já paga.'; end if;
  if p_acao = 'pago' then
    update reservas set pago = true where id = r.id;
  elsif p_acao = 'cancelar' then
    update produtos set estoque = estoque + 1 where id = r.produto_id;
    delete from reservas where id = r.id;
  else
    raise exception 'Ação não permitida.';
  end if;
end;
$$;

create function dono_promocoes()
returns table (id uuid, nome text, servico_id uuid, servico_nome text, desconto int, ativa boolean)
language plpgsql stable security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  return query select p.id, p.nome, s.id, s.nome, p.desconto, p.ativa
  from promocoes p join servicos s on s.id = p.servico_id where p.barbearia_id = v_b and s.ativo order by p.criado_em;
end;
$$;

create function dono_salvar_promocao(p_id uuid, p_nome text, p_servico uuid, p_desconto int, p_ativa boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_nome text := btrim(coalesce(p_nome, ''));
begin
  if char_length(v_nome) < 2 or char_length(v_nome) > 60 then raise exception 'Informe o nome da promoção.'; end if;
  if p_desconto is null or p_desconto < 1 or p_desconto > 90 then raise exception 'O desconto deve ser de 1 a 90%%.'; end if;
  if not exists (select 1 from servicos where id = p_servico and barbearia_id = v_b and ativo) then
    raise exception 'Serviço não encontrado.';
  end if;
  if p_id is null then
    insert into promocoes (barbearia_id, nome, servico_id, desconto, ativa)
    values (v_b, v_nome, p_servico, p_desconto, coalesce(p_ativa, true));
  else
    update promocoes set nome = v_nome, servico_id = p_servico, desconto = p_desconto, ativa = coalesce(p_ativa, ativa)
    where id = p_id and barbearia_id = v_b;
    if not found then raise exception 'Promoção não encontrada.'; end if;
  end if;
end;
$$;

create function dono_excluir_promocao(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  delete from promocoes where id = p_id and barbearia_id = v_b;
  if not found then raise exception 'Promoção não encontrada.'; end if;
end;
$$;

create function dono_salvar_config(p_nome text, p_whatsapp text, p_pix text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_b uuid := exige_dono();
  v_zap text := nullif(regexp_replace(coalesce(p_whatsapp, ''), '\D', '', 'g'), '');
begin
  if char_length(btrim(coalesce(p_nome, ''))) < 2 then raise exception 'Informe o nome da barbearia.'; end if;
  if v_zap is not null and char_length(v_zap) in (10, 11) then v_zap := '55' || v_zap; end if;
  if v_zap is not null and v_zap !~ '^55[0-9]{10,11}$' then
    raise exception 'Informe o WhatsApp com DDD, só números.';
  end if;
  update barbearias set nome = btrim(p_nome), whatsapp = v_zap, pix = nullif(left(btrim(coalesce(p_pix, '')), 140), '')
  where id = v_b;
end;
$$;

create function dono_conversas()
returns table (cliente_id uuid, nome text, telefone text, ultima text, ultima_em timestamptz, nao_lidas int)
language plpgsql stable security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  return query
  select c.id, c.nome, c.telefone,
    (select m.texto from mensagens m where m.cliente_id = c.id order by m.criado_em desc limit 1),
    max(m.criado_em),
    count(*) filter (where m.de = 'cliente' and not m.lida)::int
  from mensagens m join clientes c on c.id = m.cliente_id
  where m.barbearia_id = v_b group by c.id order by max(m.criado_em) desc;
end;
$$;

create function dono_mensagens(p_cliente uuid)
returns table (de text, texto text, criado_em timestamptz)
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono();
begin
  update mensagens set lida = true where cliente_id = p_cliente and barbearia_id = v_b and mensagens.de = 'cliente' and not lida;
  return query select m.de, m.texto, m.criado_em from mensagens m
  where m.cliente_id = p_cliente and m.barbearia_id = v_b order by m.criado_em;
end;
$$;

create function dono_enviar(p_cliente uuid, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v text := btrim(coalesce(p_texto, ''));
begin
  if char_length(v) < 1 or char_length(v) > 1000 then raise exception 'Escreva uma mensagem de até 1000 letras.'; end if;
  if not exists (select 1 from clientes where id = p_cliente and barbearia_id = v_b) then
    raise exception 'Cliente não encontrado.';
  end if;
  insert into mensagens (barbearia_id, cliente_id, de, texto) values (v_b, p_cliente, 'barbearia', v);
end;
$$;

-- Para o alerta de novo agendamento e de mensagem nova
create function dono_novidades(p_desde timestamptz)
returns table (tipo text, quem text, detalhe text, quando timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare v_b uuid := exige_dono(); v_fuso text;
begin
  select fuso into v_fuso from barbearias where id = v_b;
  return query
  select 'agendamento', c.nome,
    to_char(a.inicio at time zone v_fuso, 'DD/MM "às" HH24:MI') || ', ' || s.nome, a.criado_em
  from agendamentos a join clientes c on c.id = a.cliente_id join servicos s on s.id = a.servico_id
  where a.barbearia_id = v_b and a.criado_em > p_desde and a.situacao in ('marcado', 'confirmado')
  union all
  select 'mensagem', c.nome, left(m.texto, 80), m.criado_em
  from mensagens m join clientes c on c.id = m.cliente_id
  where m.barbearia_id = v_b and m.de = 'cliente' and m.criado_em > p_desde
  order by 4 desc limit 50;
end;
$$;

-- ===================== FOTOS (Supabase Storage) =====================
-- Pasta pública "fotos": qualquer um vê; só o dono envia e apaga.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "navalha: dono envia fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.meu_dono() is not null);
create policy "navalha: dono apaga fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and public.meu_dono() is not null);

-- ===================== PERMISSÕES =====================
-- Ninguém executa nada por padrão; depois liberamos só o necessário.

revoke execute on all functions in schema public from public, anon, authenticated;

-- Visitante (cliente sem login) e dono logado
grant execute on function
  servicos_ativos(uuid), barbeiros_ativos(uuid), ocupacoes(uuid, date), promocoes_ativas(uuid),
  produtos_ativos(uuid), fotos_dos_cortes(uuid), config_publica(uuid),
  agendar(uuid, uuid, uuid, date, text, text, text, uuid, uuid), meus_agendamentos(uuid[]),
  mudar_situacao(uuid, situacao), entrar_cliente(uuid, text, text, uuid), meu_cliente(uuid),
  reservar(uuid, uuid), minhas_reservas(uuid), minhas_mensagens(uuid), enviar_mensagem(uuid, text),
  excluir_meus_dados(uuid)
to anon, authenticated;

-- Só quem fez login (e cada função confere se é o dono)
grant execute on function
  meu_dono(), ativar_dono(), dono_painel(date), dono_historico(), dono_concluir(uuid),
  dono_mudar(uuid, situacao), dono_avulso(uuid), dono_clientes(), dono_dar_selo(uuid),
  dono_entregar_premio(uuid, int), dono_excluir_cliente(uuid),
  dono_salvar_servico(uuid, text, text, numeric, int), dono_excluir_servico(uuid),
  dono_salvar_barbeiro(uuid, text), dono_excluir_barbeiro(uuid),
  dono_adicionar_foto(uuid, text, text), dono_remover_foto(uuid),
  dono_salvar_produto(uuid, text, text, numeric, int, text), dono_excluir_produto(uuid),
  dono_reservas(), dono_reserva(uuid, text), dono_promocoes(),
  dono_salvar_promocao(uuid, text, uuid, int, boolean), dono_excluir_promocao(uuid),
  dono_salvar_config(text, text, text), dono_conversas(), dono_mensagens(uuid), dono_enviar(uuid, text),
  dono_novidades(timestamptz)
to authenticated;
