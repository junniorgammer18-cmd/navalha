// Regras do negócio, usadas para MOSTRAR só os horários livres.
// O servidor confere tudo de novo na hora de gravar (supabase/schema.sql, função agendar):
// se mudar algum valor aqui, mude lá também.

import type { Barbeiro, Ocupacao } from "./tipos";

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

// Data e hora em Brasília, qualquer que seja o fuso do aparelho
const FUSO = "America/Sao_Paulo";
export const hoje = (agora = new Date()) => agora.toLocaleDateString("sv", { timeZone: FUSO });
const minutosAgora = (agora = new Date()) =>
  paraMinutos(agora.toLocaleTimeString("sv", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }));

export const somarDias = (dia: string, n: number) => {
  const d = new Date(dia + "T12:00:00");
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("sv");
};

export const estaAtivo = (situacao: string) => situacao === "marcado" || situacao === "confirmado";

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

// O barbeiro pode atender um serviço com essa duração nesse dia e hora?
export function barbeiroLivre(
  ocupacoes: Ocupacao[],
  barbeiroId: string,
  duracao: number,
  dia: string,
  hora: string,
  agora: Date = new Date(),
  ignorar?: Ocupacao, // ao remarcar: o horário antigo não conta como ocupado
): boolean {
  const inicio = paraMinutos(hora);
  const fim = inicio + duracao;

  // Não marcar no passado
  const diaAgora = hoje(agora);
  if (dia < diaAgora || (dia === diaAgora && inicio <= minutosAgora(agora))) return false;

  // Precisa caber antes de fechar e não invadir o almoço
  if (fim > FECHA) return false;
  if (cruzam(inicio, fim, ALMOCO_INICIO, ALMOCO_FIM)) return false;

  return !ocupacoes.some(
    (o) =>
      o.barbeiroId === barbeiroId &&
      !(ignorar && o.barbeiroId === ignorar.barbeiroId && o.inicio === ignorar.inicio && o.fim === ignorar.fim) &&
      cruzam(inicio, fim, o.inicio, o.fim),
  );
}

// Há algum barbeiro (o escolhido, ou qualquer um) livre nesse horário?
export function algumLivre(
  ocupacoes: Ocupacao[],
  barbeiros: Barbeiro[],
  preferido: string | null,
  duracao: number,
  dia: string,
  hora: string,
  agora?: Date,
  ignorar?: Ocupacao,
): boolean {
  const candidatos = preferido ? barbeiros.filter((b) => b.id === preferido) : barbeiros;
  return candidatos.some((b) => barbeiroLivre(ocupacoes, b.id, duracao, dia, hora, agora, ignorar));
}

// Telefone brasileiro: 10 ou 11 dígitos com DDD
export const limparTelefone = (t: string) => t.replace(/\D/g, "");
export const telefoneValido = (t: string) => /^\d{10,11}$/.test(limparTelefone(t));

export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const dataPorExtenso = (dia: string) =>
  new Date(dia + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
