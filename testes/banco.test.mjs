// Testa as regras do banco (supabase/schema.sql) num Postgres que roda dentro do Node.
// Rodar com: npm run test:banco

import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

const db = new PGlite({ extensions: { btree_gist } });

// O Supabase já vem com os papéis "anon" (visitante) e "authenticated" (logado)
await db.exec(`create role anon; create role authenticated;`);
await db.exec(readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
// O Supabase dá acesso às tabelas a esses papéis; quem barra é a segurança por linha (RLS)
await db.exec(`grant usage on schema public to anon; grant select, insert, update, delete on all tables in schema public to anon;`);
// A partir daqui, tudo roda como um visitante do app
await db.exec(`set role anon;`);

const B = "00000000-0000-0000-0000-000000000001";
const um = async (sql, params = []) => (await db.query(sql, params)).rows;
const erro = async (sql, params, trecho) => {
  await assert.rejects(db.query(sql, params), (e) => {
    assert.match(e.message, new RegExp(trecho));
    return true;
  });
};
let passou = 0;
const ok = (nome) => { passou++; console.log("✓", nome); };

const [{ amanha }] = await um(`select ((now() at time zone 'America/Sao_Paulo')::date + 1)::text as amanha`);
const servicos = await um(`select * from servicos_ativos($1)`, [B]);
const barbeiros = await um(`select * from barbeiros_ativos($1)`, [B]);
assert.equal(servicos.length, 5);
assert.equal(barbeiros.length, 2);
ok("lista 5 serviços e 2 barbeiros");

const combo = servicos.find((s) => s.nome === "Corte e barba").id;
const corte = servicos.find((s) => s.nome === "Corte social").id;
const [b1, b2] = barbeiros.map((b) => b.id);
const AG = `select * from agendar($1,$2,$3,$4,$5,$6,$7,$8)`;

const [a1] = await um(AG, [B, combo, b1, amanha, "10:00", "Ana", "27999990001", null]);
assert.equal(a1.barbeiro_nome, "Barbeiro 1");
ok("marca Corte e barba às 10:00 com o Barbeiro 1");

await erro(AG, [B, corte, b1, amanha, "10:30", "Bia", "27999990002", null], "ocupado");
ok("recusa 10:30 com o Barbeiro 1 (cruza com o de 60 min)");

const [a2] = await um(AG, [B, corte, null, amanha, "10:00", "Bia", "27999990002", null]);
assert.equal(a2.barbeiro_nome, "Barbeiro 2");
ok('"Qualquer um" às 10:00 vai para o Barbeiro 2');

await erro(AG, [B, corte, null, amanha, "10:00", "Caio", "27999990003", null], "ocupado");
ok('"Qualquer um" às 10:00 é recusado quando os dois estão ocupados');

await erro(AG, [B, combo, null, amanha, "11:30", "Caio", "27999990003", null], "não está disponível");
await erro(AG, [B, combo, null, amanha, "18:30", "Caio", "27999990003", null], "não está disponível");
await erro(AG, [B, corte, null, amanha, "10:15", "Caio", "27999990003", null], "não está disponível");
ok("respeita almoço, fechamento e horários de 30 em 30 minutos");

await erro(AG, [B, corte, null, "2020-01-01", "10:00", "Caio", "27999990003", null], "já passou");
await erro(AG, [B, corte, null, amanha, "14:00", "C", "27999990003", null], "nome");
await erro(AG, [B, corte, null, amanha, "14:00", "Caio", "123", null], "telefone");
ok("recusa data passada, nome curto e telefone inválido");

let oc = await um(`select * from ocupacoes($1,$2) order by barbeiro_id = $3 desc`, [B, amanha, b1]);
assert.deepEqual(oc.map((o) => [o.inicio_min, o.fim_min]), [[600, 660], [600, 630]]);
assert.ok(!Object.keys(oc[0]).some((k) => /cliente|nome|telefone|token/.test(k)));
ok("ocupações do dia mostram só os períodos, sem dados do cliente");

const [m1] = await um(`select * from meus_agendamentos($1)`, [[a1.token]]);
assert.equal(m1.hora, "10:00");
assert.equal(m1.servico_nome, "Corte e barba");
assert.equal((await um(`select * from meus_agendamentos($1)`, [[]])).length, 0);
ok("meus horários só aparecem com a chave do horário");

const [a1b] = await um(AG, [B, combo, b1, amanha, "15:00", "Ana", "27999990001", a1.token]);
oc = await um(`select * from ocupacoes($1,$2) where barbeiro_id = $3`, [B, amanha, b1]);
assert.deepEqual(oc.map((o) => o.inicio_min), [900]);
const [velho] = await um(`select * from meus_agendamentos($1)`, [[a1.token]]);
assert.equal(velho.situacao, "cancelado");
ok("remarcar para as 15:00 libera as 10:00");

await erro(AG, [B, corte, b1, amanha, "17:00", "Ana", "27999990001", a1.token], "não encontrado");
oc = await um(`select * from ocupacoes($1,$2) where barbeiro_id = $3`, [B, amanha, b1]);
assert.deepEqual(oc.map((o) => o.inicio_min), [900]);
ok("remarcar com chave já usada é recusado e não muda nada");

await um(AG, [B, corte, null, amanha, "16:00", "Ana", "27999990001", null]);
await um(AG, [B, corte, null, amanha, "16:30", "Ana", "27999990001", null]);
await erro(AG, [B, corte, null, amanha, "17:00", "Ana", "27999990001", null], "já tem 3");
ok("no máximo 3 horários futuros por telefone");

await um(`select mudar_situacao($1, 'confirmado')`, [a1b.token]);
await erro(`select mudar_situacao($1, 'concluido')`, [a1b.token], "não permitida");
await erro(`select mudar_situacao($1, 'cancelado')`, ["11111111-1111-1111-1111-111111111111"], "não encontrado");
await um(`select mudar_situacao($1, 'cancelado')`, [a2.token]);
const [livre] = await um(AG, [B, corte, b2, amanha, "10:00", "Caio", "27999990003", null]);
assert.ok(livre.token);
ok("confirmar e cancelar funcionam; cancelar libera o horário");

for (const t of ["clientes", "agendamentos", "barbeiros", "servicos"]) {
  assert.equal((await um(`select * from ${t}`)).length, 0, t);
}
const alterados = await db.query(`update agendamentos set situacao = 'cancelado'`);
assert.equal(alterados.affectedRows ?? 0, 0);
const [{ n }] = await um(`select count(*)::int n from meus_agendamentos($1) where situacao <> 'cancelado'`, [[a1b.token]]);
assert.equal(n, 1);
ok("visitante não lê nem altera as tabelas diretamente");

console.log(`\n${passou} testes passaram`);
