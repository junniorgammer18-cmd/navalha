// Regras do negócio. Aqui não tem tela nem banco de dados:
// só a lógica de "o que pode" e "o que não pode".

import type { Agendamento, Barbeiro, Servico } from "./tipos";

// Funcionamento: 9h às 19h, com almoço das 12h às 13h, de 30 em 30 minutos.
export const ABRE = 9 * 60;
export const FECHA = 19 * 60;
export const ALMOCO_INICIO = 12 * 60;
export const ALMOCO_FIM = 13 * 60;
export const INTERVALO = 30;

// "14:30" -> 870 minutos desde a meia-noite
export const paraMinutos = (hora: string) => {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
};

// 870 -> "14:30"
export const paraHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

// Data de hoje no formato "2026-12-30", pelo relógio do aparelho
export const hoje = () => new Date().toLocaleDateString("sv");

export const somarDias = (dia: string, n: number) => {
  const d = new Date(dia + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("sv");
};

export const ocupaHorario = (a: Agendamento) => a.situacao === "marcado" || a.situacao === "confirmado";

// Dois intervalos se cruzam quando um começa antes de o outro terminar
const cruzam = (inicioA: number, fimA: number, inicioB: number, fimB: number) =>
  inicioA < fimB && inicioB < fimA;

// Todos os horários de início possíveis no dia (sem olhar a agenda)
export function gradeDoDia(): string[] {
  const lista: string[] = [];
  for (let m = ABRE; m < FECHA; m += INTERVALO) {
    if (m >= ALMOCO_INICIO && m < ALMOCO_FIM) continue;
    lista.push(paraHora(m));
  }
  return lista;
}

// O barbeiro pode atender esse serviço nesse dia e hora?
export function barbeiroLivre(
  agenda: Agendamento[],
  servicos: Servico[],
  barbeiroId: string,
  servico: Servico,
  dia: string,
  hora: string,
  agora: Date = new Date(),
  ignorarId?: string, // usado ao remarcar: o horário antigo não conta como ocupado
): boolean {
  const inicio = paraMinutos(hora);
  const fim = inicio + servico.duracao;

  // Não marcar no passado
  const agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const diaAgora = agora.toLocaleDateString("sv");
  if (dia < diaAgora || (dia === diaAgora && inicio <= agoraMin)) return false;

  // Precisa caber antes de fechar e não invadir o almoço
  if (fim > FECHA) return false;
  if (cruzam(inicio, fim, ALMOCO_INICIO, ALMOCO_FIM)) return false;

  // Não pode cruzar com outro atendimento do mesmo barbeiro
  return !agenda.some((a) => {
    if (a.id === ignorarId || a.dia !== dia || a.barbeiroId !== barbeiroId || !ocupaHorario(a)) return false;
    const outro = servicos.find((s) => s.id === a.servicoId);
    const inicioOutro = paraMinutos(a.hora);
    return cruzam(inicio, fim, inicioOutro, inicioOutro + (outro?.duracao ?? INTERVALO));
  });
}

// Escolhe o barbeiro: o pedido, ou o primeiro livre quando o cliente escolheu "qualquer um"
export function escolherBarbeiro(
  agenda: Agendamento[],
  servicos: Servico[],
  barbeiros: Barbeiro[],
  preferido: string | null,
  servico: Servico,
  dia: string,
  hora: string,
  agora?: Date,
  ignorarId?: string,
): Barbeiro | null {
  const candidatos = preferido ? barbeiros.filter((b) => b.id === preferido) : barbeiros;
  return (
    candidatos.find((b) => barbeiroLivre(agenda, servicos, b.id, servico, dia, hora, agora, ignorarId)) ?? null
  );
}

// Telefone brasileiro: 10 ou 11 dígitos com DDD
export const limparTelefone = (t: string) => t.replace(/\D/g, "");
export const telefoneValido = (t: string) => /^\d{10,11}$/.test(limparTelefone(t));

export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const dataPorExtenso = (dia: string) =>
  new Date(dia + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
