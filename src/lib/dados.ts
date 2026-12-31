// Camada de dados. Por enquanto guarda tudo no próprio aparelho (localStorage).
// Na Parte 2, este é o ÚNICO arquivo que troca para o Supabase:
// as telas continuam chamando as mesmas funções.

import type { Agendamento, Barbeiro, Cliente, Servico } from "./tipos";
import { escolherBarbeiro, limparTelefone } from "./regras";

const CHAVE = "navalha-dados-v1";

type Banco = {
  servicos: Servico[];
  barbeiros: Barbeiro[];
  clientes: Cliente[];
  agendamentos: Agendamento[];
};

// Dados de exemplo para a demonstração
const inicial: Banco = {
  servicos: [
    { id: "corte", nome: "Corte social", preco: 35, duracao: 30 },
    { id: "degrade", nome: "Degradê", preco: 45, duracao: 30 },
    { id: "barba", nome: "Barba", preco: 30, duracao: 30 },
    { id: "combo", nome: "Corte e barba", preco: 70, duracao: 60 },
    { id: "sobrancelha", nome: "Sobrancelha", preco: 15, duracao: 30 },
  ],
  barbeiros: [
    { id: "b1", nome: "Barbeiro 1" },
    { id: "b2", nome: "Barbeiro 2" },
  ],
  clientes: [],
  agendamentos: [],
};

function ler(): Banco {
  try {
    const salvo = localStorage.getItem(CHAVE);
    if (salvo) return JSON.parse(salvo) as Banco;
  } catch {
    // Sem acesso ao armazenamento (ex.: janela privada): usa os dados iniciais
  }
  return structuredClone(inicial);
}

function gravar(banco: Banco) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(banco));
  } catch {
    throw new Error("Não foi possível salvar neste aparelho.");
  }
}

// As funções são "async" de propósito: com o Supabase, elas vão esperar a internet.
export async function listarServicos() {
  return ler().servicos;
}

export async function listarBarbeiros() {
  return ler().barbeiros;
}

export async function listarAgenda() {
  return ler().agendamentos;
}

export async function buscarCliente(telefone: string) {
  return ler().clientes.find((c) => c.telefone === limparTelefone(telefone)) ?? null;
}

export async function agendar(pedido: {
  servicoId: string;
  barbeiroId: string | null; // null = qualquer um
  dia: string;
  hora: string;
  nome: string;
  telefone: string;
  remarcarId?: string;
}): Promise<Agendamento> {
  const banco = ler();
  const servico = banco.servicos.find((s) => s.id === pedido.servicoId);
  if (!servico) throw new Error("Serviço não encontrado.");

  // Confere de novo na hora de gravar: alguém pode ter pegado o horário enquanto o cliente escolhia
  const barbeiro = escolherBarbeiro(
    banco.agendamentos,
    banco.servicos,
    banco.barbeiros,
    pedido.barbeiroId,
    servico,
    pedido.dia,
    pedido.hora,
    new Date(),
    pedido.remarcarId,
  );
  if (!barbeiro) throw new Error("Esse horário acabou de ser ocupado. Escolha outro.");

  const telefone = limparTelefone(pedido.telefone);
  const cliente = banco.clientes.find((c) => c.telefone === telefone);
  if (cliente) cliente.nome = pedido.nome;
  else banco.clientes.push({ telefone, nome: pedido.nome });

  if (pedido.remarcarId) {
    banco.agendamentos = banco.agendamentos.filter((a) => a.id !== pedido.remarcarId);
  }

  const novo: Agendamento = {
    id: crypto.randomUUID(),
    dia: pedido.dia,
    hora: pedido.hora,
    barbeiroId: barbeiro.id,
    servicoId: servico.id,
    telefone,
    preco: servico.preco,
    situacao: "marcado",
  };
  banco.agendamentos.push(novo);
  gravar(banco);
  return novo;
}

export async function meusAgendamentos(telefone: string) {
  const t = limparTelefone(telefone);
  return ler()
    .agendamentos.filter((a) => a.telefone === t)
    .sort((x, y) => (x.dia + x.hora).localeCompare(y.dia + y.hora));
}

export async function mudarSituacao(id: string, situacao: Agendamento["situacao"]) {
  const banco = ler();
  const a = banco.agendamentos.find((x) => x.id === id);
  if (!a) throw new Error("Agendamento não encontrado.");
  a.situacao = situacao;
  gravar(banco);
}

// Lembrar quem é o cliente neste aparelho, para não pedir o telefone toda vez
const CHAVE_EU = "navalha-eu";
export const lembrarTelefone = (t: string) => {
  try {
    localStorage.setItem(CHAVE_EU, limparTelefone(t));
  } catch {}
};
export const telefoneLembrado = () => {
  try {
    return localStorage.getItem(CHAVE_EU) ?? "";
  } catch {
    return "";
  }
};
export const esquecerTelefone = () => {
  try {
    localStorage.removeItem(CHAVE_EU);
  } catch {}
};
