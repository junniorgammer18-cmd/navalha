// Os "tipos" descrevem o formato de cada informação do app.
// O TypeScript usa isso para avisar quando algo está faltando ou errado.

export type Servico = {
  id: string;
  nome: string;
  preco: number; // em reais
  duracao: number; // em minutos
};

export type Barbeiro = {
  id: string;
  nome: string;
};

export type Cliente = {
  telefone: string; // só números, com DDD; é o que identifica o cliente
  nome: string;
};

export type Situacao = "marcado" | "confirmado" | "cancelado" | "concluido" | "faltou";

export type Agendamento = {
  id: string;
  dia: string; // "2026-12-30"
  hora: string; // "14:30"
  barbeiroId: string;
  servicoId: string;
  telefone: string;
  preco: number; // guardado na hora de marcar, para não mudar se o preço mudar depois
  situacao: Situacao;
};
