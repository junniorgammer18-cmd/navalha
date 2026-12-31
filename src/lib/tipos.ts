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

export type Situacao = "marcado" | "confirmado" | "cancelado" | "concluido" | "faltou";

// Um período ocupado na agenda de um barbeiro, em minutos desde a meia-noite.
// Não diz quem é o cliente: só que o horário não está livre.
export type Ocupacao = {
  barbeiroId: string;
  inicio: number;
  fim: number;
};

// Um horário do próprio cliente
export type MeuHorario = {
  token: string; // a "chave" do horário, guardada só neste aparelho
  dia: string; // "2026-12-31"
  hora: string; // "14:30"
  servicoId: string;
  servicoNome: string;
  duracao: number;
  barbeiroId: string;
  barbeiroNome: string;
  preco: number;
  situacao: Situacao;
};
