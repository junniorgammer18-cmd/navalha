// Os "tipos" descrevem o formato de cada informação do app.
// O TypeScript usa isso para avisar quando algo está faltando ou errado.

export type Servico = {
  id: string;
  nome: string;
  descricao: string;
  preco: number; // preço cheio, em reais
  precoFinal: number; // com a promoção, se houver
  desconto: number; // em %
  duracao: number; // em minutos
};

export type Barbeiro = { id: string; nome: string };

export type FotoCorte = { id: string; barbeiroId: string; url: string };

export type Promocao = { id: string; nome: string; servicoId: string; servicoNome: string; desconto: number; ativa?: boolean };

export type Produto = { id: string; nome: string; descricao: string; preco: number; estoque: number; fotoUrl: string | null };

export type Reserva = { id: string; produto: string; preco: number; pago: boolean; criadoEm: string };

export type Config = { nome: string; whatsapp: string | null; pix: string | null };

export type Mensagem = { de: "cliente" | "barbearia"; texto: string; criadoEm: string };

export type EuCliente = { nome: string; telefone: string; selos: number; visitas: number; premiosUsados: number[] };

export type Situacao = "marcado" | "confirmado" | "cancelado" | "concluido" | "faltou";

// Um período ocupado na agenda de um barbeiro, em minutos desde a meia-noite.
// Não diz quem é o cliente: só que o horário não está livre.
export type Ocupacao = { barbeiroId: string; inicio: number; fim: number };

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

// Fidelidade: prêmios por quantidade de selos, e níveis por visitas
export const PREMIOS: [number, string][] = [
  [4, "Sobrancelha grátis"],
  [7, "Barba grátis"],
  [10, "Corte grátis"],
];
export const nivel = (visitas: number) => (visitas >= 25 ? "Ouro" : visitas >= 10 ? "Prata" : "Bronze");
