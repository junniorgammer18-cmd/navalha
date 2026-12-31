// Testa a parte 3 do banco (supabase/02_app_completo.sql): cliente, fidelidade,
// produtos, chat, promoções e a área do dono. Rodar com: npm run test:app

import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

const db = new PGlite({ extensions: { btree_gist } });
const ler = (f) => readFileSync(new URL(`../supabase/${f}`, import.meta.url), "utf8");

// Imitação mínima do que o Supabase já traz: login (auth) e arquivos (storage)
await db.exec(`
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
  create function auth.email() returns text language sql stable as $$ select email from auth.users where id = auth.uid() $$;
  grant usage on schema auth to anon, authenticated;
  grant select on auth.users to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
`);
await db.exec(ler("schema.sql"));
await db.exec(ler("02_app_completo.sql"));
await db.exec(`grant usage on schema public to anon, authenticated;
  grant select, insert, update, delete on all tables in schema public to anon, authenticated;`);

const B = "00000000-0000-0000-0000-000000000001";
let passou = 0;
const ok = (n) => { passou++; console.log("✓", n); };
const q = async (sql, p = []) => (await db.query(sql, p)).rows;
const erro = async (sql, p, trecho) =>
  assert.rejects(db.query(sql, p), (e) => { assert.match(e.message, new RegExp(trecho)); return true; });
const visitante = () => db.exec(`reset role; set teste.uid = ''; set role anon;`);
const logado = (uid) => db.exec(`reset role; set teste.uid = '${uid}'; set role authenticated;`);

// ---------- Visitante ----------
await visitante();
const [{ amanha }] = await q(`select ((now() at time zone 'America/Sao_Paulo')::date + 1)::text amanha`);
const servicos = await q(`select * from servicos_ativos_v2($1)`, [B]);
const barba = servicos.find((s) => s.nome === "Barba");
assert.equal(barba.desconto, 20);
assert.equal(Number(barba.preco_final), 24);
assert.ok(barba.descricao.length > 3);
ok("serviços com descrição e preço com a promoção (Barba R$ 30 → R$ 24)");

assert.equal((await q(`select * from promocoes_ativas($1)`, [B])).length, 1);
assert.equal((await q(`select * from produtos_ativos($1)`, [B])).length, 2);
ok("promoções e produtos aparecem para o visitante");

const AG = `select * from agendar_v2($1,$2,null,$3,'10:00','Ana','27999990001',null,null)`;
const [a1] = await q(AG, [B, barba.id, amanha]);
assert.ok(a1.chave);
const [m1] = await q(`select * from meus_agendamentos($1)`, [[a1.token]]);
assert.equal(Number(m1.preco), 24);
ok("agendar cobra o preço com desconto e devolve a chave do cliente novo");

const [a2] = await q(`select * from agendar_v2($1,$2,null,$3,'11:00','Impostor','27999990001',null,null)`, [B, barba.id, amanha]);
assert.equal(a2.chave, null);
const [eu] = await q(`select * from meu_cliente($1)`, [a1.chave]);
assert.equal(eu.nome, "Ana");
ok("outro aparelho com o mesmo telefone não recebe a chave nem troca o nome");

await erro(`select entrar_cliente($1,'Outra','27999990001',null)`, [B], "outro aparelho");
const [{ entrar_cliente: chaveBia }] = await q(`select entrar_cliente($1,'Bia','27999990002',null)`, [B]);
const [{ entrar_cliente: deNovo }] = await q(`select entrar_cliente($1,'Bia Souza','27999990002',$2)`, [B, chaveBia]);
assert.equal(deNovo, chaveBia);
ok("entrar sem agendar: cria cadastro; telefone de outro aparelho é recusado");

const prods = await q(`select * from produtos_ativos($1)`, [B]);
const pomada = prods.find((p) => p.nome === "Pomada modeladora");
await q(`select reservar($1,$2)`, [chaveBia, pomada.id]);
assert.equal((await q(`select * from produtos_ativos($1)`, [B])).find((p) => p.id === pomada.id).estoque, 4);
assert.equal((await q(`select * from minhas_reservas($1)`, [chaveBia])).length, 1);
await erro(`select reservar($1,$2)`, ["11111111-1111-1111-1111-111111111111", pomada.id], "não encontrado");
ok("reservar produto baixa o estoque; chave falsa é recusada");

await q(`select enviar_mensagem($1,'Tem horário amanhã?')`, [chaveBia]);
assert.equal((await q(`select * from minhas_mensagens($1)`, [chaveBia])).length, 1);
await erro(`select enviar_mensagem($1,'')`, [chaveBia], "mensagem");
ok("cliente manda mensagem no chat");

for (const t of ["clientes", "mensagens", "reservas", "donos", "donos_convites", "produtos", "promocoes"]) {
  assert.equal((await q(`select * from ${t}`)).length, 0, t);
}
await erro(`select * from dono_clientes()`, [], "permission denied|Acesso só");
await erro(`select ativar_dono()`, [], "permission denied");
ok("visitante não lê tabelas nem chama funções do dono");

// ---------- Dono ----------
const DONO = "aaaaaaaa-0000-0000-0000-000000000001";
const INTRUSO = "bbbbbbbb-0000-0000-0000-000000000002";
await db.exec(`reset role;`);
await q(`insert into auth.users (id, email) values ($1, 'JunniorGammer18@gmail.com'), ($2, 'outro@exemplo.com')`, [DONO, INTRUSO]);

await logado(INTRUSO);
assert.equal((await q(`select ativar_dono() v`))[0].v, false);
await erro(`select * from dono_clientes()`, [], "Acesso só");
ok("outra conta logada não vira dono");

await logado(DONO);
assert.equal((await q(`select ativar_dono() v`))[0].v, true);
await db.exec(`reset role;`);
assert.equal((await q(`select * from donos_convites`)).length, 0);
await logado(DONO);
ok("dono ativado; o convite é apagado depois de usado");

const painel = await q(`select * from dono_painel($1)`, [amanha]);
assert.equal(painel.length, 2);
assert.ok(painel[0].telefone);
await q(`select dono_concluir($1)`, [painel[0].id]);
await erro(`select dono_concluir($1)`, [painel[0].id], "já concluído");
let clientes = await q(`select * from dono_clientes()`);
let ana = clientes.find((c) => c.nome === "Ana");
assert.equal(ana.selos, 1);
assert.equal(ana.visitas, 1);
await q(`select dono_mudar($1,'faltou')`, [painel[1].id]);
ok("painel do dia com nome e telefone; concluir dá selo e visita; falta registrada");

await q(`select dono_avulso($1)`, [barba.id]);
const [{ hoje }] = await q(`select ((now() at time zone 'America/Sao_Paulo')::date)::text hoje`);
assert.equal((await q(`select * from dono_painel($1)`, [hoje])).filter((x) => x.tipo === "avulso").length, 1);
const hist = await q(`select * from dono_historico()`);
assert.ok(hist.some((h) => String(h.dia).length && Number(h.faturado) > 0));
ok("atendimento sem agendamento e histórico por dia");

for (let i = 0; i < 3; i++) await q(`select dono_dar_selo($1)`, [ana.id]);
await q(`select dono_entregar_premio($1,4)`, [ana.id]);
await erro(`select dono_entregar_premio($1,4)`, [ana.id], "não está liberado");
await erro(`select dono_entregar_premio($1,7)`, [ana.id], "não está liberado");
ana = (await q(`select * from dono_clientes()`)).find((c) => c.nome === "Ana");
assert.deepEqual(ana.premios_usados, [4]);
await visitante();
assert.equal((await q(`select * from meu_cliente($1)`, [a1.chave]))[0].selos, 4);
await logado(DONO);
ok("fidelidade: dar selo, entregar prêmio de 4 selos uma vez só; cliente vê o progresso");

await q(`select dono_salvar_servico(null,'Pigmentação','Barba com pigmento',50,60)`);
await erro(`select dono_salvar_servico(null,'X','',50,60)`, [], "nome");
await erro(`select dono_salvar_servico(null,'Luzes','',50,45)`, [], "duração");
const pig = (await q(`select * from servicos_ativos_v2($1)`, [B])).find((s) => s.nome === "Pigmentação");
await q(`select dono_salvar_servico($1,'Pigmentação de barba','Com pigmento',55,60)`, [pig.id]);
await q(`select dono_excluir_servico($1)`, [pig.id]);
assert.ok(!(await q(`select * from servicos_ativos_v2($1)`, [B])).some((s) => s.id === pig.id));
ok("dono cria, edita e exclui serviço");

await q(`select dono_salvar_barbeiro(null,'Rafa')`);
const rafa = (await q(`select * from barbeiros_ativos($1)`, [B])).find((b) => b.nome === "Rafa");
await q(`select dono_adicionar_foto($1,'https://x/f.jpg','barbeiros/f.jpg')`, [rafa.id]);
await visitante();
assert.equal((await q(`select * from fotos_dos_cortes($1)`, [B])).length, 1);
await logado(DONO);
const [foto] = await q(`select * from fotos_dos_cortes($1)`, [B]);
assert.equal((await q(`select dono_remover_foto($1) c`, [foto.id]))[0].c, "barbeiros/f.jpg");
await q(`select dono_excluir_barbeiro($1)`, [rafa.id]);
ok("dono cria barbeiro, adiciona e remove foto de corte, exclui barbeiro");

await q(`select dono_salvar_produto(null,'Shampoo','Para barba',25,3,null)`);
const [res] = await q(`select * from dono_reservas()`);
assert.equal(res.cliente, "Bia Souza");
await q(`select dono_reserva($1,'pago')`, [res.id]);
await erro(`select dono_reserva($1,'cancelar')`, [res.id], "já paga");
ok("dono cadastra produto e confirma pagamento de reserva");

const promos = await q(`select * from dono_promocoes()`);
await q(`select dono_salvar_promocao($1,$2,$3,30,false)`, [promos[0].id, promos[0].nome, promos[0].servico_id]);
await visitante();
assert.equal((await q(`select * from promocoes_ativas($1)`, [B])).length, 0);
await logado(DONO);
await erro(`select dono_salvar_promocao(null,'Mega',$1,95,true)`, [barba.id], "1 a 90");
await q(`select dono_excluir_promocao($1)`, [promos[0].id]);
ok("dono pausa, valida e exclui promoção");

await q(`select dono_salvar_config('Navalha','27 99999-0000','pix@navalha.com')`);
await erro(`select dono_salvar_config('Navalha','123','')`, [], "WhatsApp");
await visitante();
const [cfg] = await q(`select * from config_publica($1)`, [B]);
assert.equal(cfg.whatsapp, "5527999990000");
await logado(DONO);
ok("dono salva WhatsApp e Pix; cliente vê");

const [conv] = await q(`select * from dono_conversas()`);
assert.equal(conv.nao_lidas, 1);
await q(`select * from dono_mensagens($1)`, [conv.cliente_id]);
await q(`select dono_enviar($1,'Tem sim! Às 14h.')`, [conv.cliente_id]);
assert.equal((await q(`select * from dono_conversas()`))[0].nao_lidas, 0);
await visitante();
const conversa = await q(`select * from minhas_mensagens($1)`, [chaveBia]);
assert.deepEqual(conversa.map((m) => m.de), ["cliente", "barbearia"]);
await logado(DONO);
ok("chat: dono vê a conversa, responde e o cliente recebe");

await visitante();
await q(`select * from agendar_v2($1,$2,null,$3,'16:00','Caio','27999990003',null,null)`, [B, barba.id, amanha]);
await logado(DONO);
const nov = await q(`select * from dono_novidades(now() - interval '1 hour')`);
assert.ok(nov.some((n) => n.tipo === "agendamento") && nov.some((n) => n.tipo === "mensagem"));
ok("novidades para o alerta do dono");

await visitante();
await q(`select excluir_meus_dados($1)`, [chaveBia]);
await erro(`select * from meu_cliente($1)`, [chaveBia], "não encontrado");
ok("cliente apaga os próprios dados (LGPD)");

await logado(DONO);
clientes = await q(`select * from dono_clientes()`);
await q(`select dono_excluir_cliente($1)`, [clientes[0].id]);
assert.equal((await q(`select * from dono_clientes()`)).length, clientes.length - 1);
ok("dono exclui cliente");

console.log(`\n${passou} testes passaram`);
