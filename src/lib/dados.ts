// Camada de dados: agora tudo fica no Supabase.
// As telas só chamam estas funções; nenhuma tela fala com o banco direto.

import { BARBEARIA_ID, supabase, supabaseConfigurado } from "./config";
import { limparTelefone } from "./regras";
import type { Barbeiro, MeuHorario, Ocupacao, Servico } from "./tipos";

// Transforma o erro do banco numa mensagem que o cliente entende
function falhou(erro: { message?: string; code?: string } | null): never {
  if (!supabaseConfigurado) throw new Error("O app ainda não foi ligado ao banco de dados.");
  // P0001 = erro que nós mesmos escrevemos no banco ("raise exception"), já em português
  if (erro?.code === "P0001" && erro.message) throw new Error(erro.message);
  throw new Error("Não foi possível falar com o servidor. Confira sua internet e tente de novo.");
}

export async function listarServicos(): Promise<Servico[]> {
  const { data, error } = await supabase.rpc("servicos_ativos", { p_barbearia: BARBEARIA_ID });
  if (error) falhou(error);
  return (data ?? []).map((s: { id: string; nome: string; preco: number; duracao_min: number }) => ({
    id: s.id,
    nome: s.nome,
    preco: Number(s.preco),
    duracao: s.duracao_min,
  }));
}

export async function listarBarbeiros(): Promise<Barbeiro[]> {
  const { data, error } = await supabase.rpc("barbeiros_ativos", { p_barbearia: BARBEARIA_ID });
  if (error) falhou(error);
  return data ?? [];
}

export async function listarOcupacoes(dia: string): Promise<Ocupacao[]> {
  const { data, error } = await supabase.rpc("ocupacoes", { p_barbearia: BARBEARIA_ID, p_dia: dia });
  if (error) falhou(error);
  return (data ?? []).map((o: { barbeiro_id: string; inicio_min: number; fim_min: number }) => ({
    barbeiroId: o.barbeiro_id,
    inicio: o.inicio_min,
    fim: o.fim_min,
  }));
}

export async function agendar(pedido: {
  servicoId: string;
  barbeiroId: string | null; // null = qualquer um
  dia: string;
  hora: string;
  nome: string;
  telefone: string;
  remarcarToken?: string;
}): Promise<{ barbeiroNome: string }> {
  const { data, error } = await supabase.rpc("agendar", {
    p_barbearia: BARBEARIA_ID,
    p_servico: pedido.servicoId,
    p_barbeiro: pedido.barbeiroId,
    p_dia: pedido.dia,
    p_hora: pedido.hora,
    p_nome: pedido.nome,
    p_telefone: limparTelefone(pedido.telefone),
    p_remarcar: pedido.remarcarToken ?? null,
  });
  if (error) falhou(error);
  const [novo] = data as { token: string; barbeiro_nome: string }[];
  guardarChave(novo.token);
  lembrarCliente(pedido.nome, pedido.telefone);
  return { barbeiroNome: novo.barbeiro_nome };
}

export async function meusHorarios(): Promise<MeuHorario[]> {
  const chaves = chavesGuardadas();
  if (!chaves.length) return [];
  const { data, error } = await supabase.rpc("meus_agendamentos", { p_tokens: chaves });
  if (error) falhou(error);
  return (data ?? []).map((a: Record<string, string | number>) => ({
    token: String(a.token),
    dia: String(a.dia).slice(0, 10), // "2026-12-31"
    hora: String(a.hora),
    servicoId: String(a.servico_id),
    servicoNome: String(a.servico_nome),
    duracao: Number(a.duracao_min),
    barbeiroId: String(a.barbeiro_id),
    barbeiroNome: String(a.barbeiro_nome),
    preco: Number(a.preco),
    situacao: a.situacao as MeuHorario["situacao"],
  }));
}

export async function mudarSituacao(token: string, situacao: "confirmado" | "cancelado") {
  const { error } = await supabase.rpc("mudar_situacao", { p_token: token, p_situacao: situacao });
  if (error) falhou(error);
}

// ---------- O que fica guardado neste aparelho ----------
// As chaves dos horários marcados aqui, e o nome e telefone para não digitar de novo.

const CHAVES = "navalha-chaves";
const CLIENTE = "navalha-cliente";

function chavesGuardadas(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVES) ?? "[]");
  } catch {
    return [];
  }
}

function guardarChave(token: string) {
  try {
    const lista = [token, ...chavesGuardadas().filter((t) => t !== token)].slice(0, 50);
    localStorage.setItem(CHAVES, JSON.stringify(lista));
  } catch {}
}

function lembrarCliente(nome: string, telefone: string) {
  try {
    localStorage.setItem(CLIENTE, JSON.stringify({ nome, telefone: limparTelefone(telefone) }));
  } catch {}
}

export function clienteLembrado(): { nome: string; telefone: string } | null {
  try {
    return JSON.parse(localStorage.getItem(CLIENTE) ?? "null");
  } catch {
    return null;
  }
}

export function esquecerEsteAparelho() {
  try {
    localStorage.removeItem(CHAVES);
    localStorage.removeItem(CLIENTE);
  } catch {}
}
