// Camada de dados do CLIENTE: tudo o que o app pede ao Supabase.
// As telas só chamam estas funções; nenhuma tela fala com o banco direto.

import { BARBEARIA_ID, supabase, supabaseConfigurado } from "./config";
import { limparTelefone } from "./regras";
import type {
  Barbeiro, Config, EuCliente, FotoCorte, MeuHorario, Mensagem, Ocupacao, Produto, Promocao, Reserva, Servico,
} from "./tipos";

type Linha = Record<string, unknown>;

// Transforma o erro do banco numa mensagem que a pessoa entende
export function falhou(erro: { message?: string; code?: string } | null): never {
  if (!supabaseConfigurado) throw new Error("O app ainda não foi ligado ao banco de dados.");
  // P0001 = erro que nós mesmos escrevemos no banco ("raise exception"), já em português
  if (erro?.code === "P0001" && erro.message) throw new Error(erro.message);
  if (erro?.code === "42501") throw new Error("Você não tem permissão para isso. Entre como dono.");
  throw new Error("Não foi possível falar com o servidor. Confira sua internet e tente de novo.");
}

// Chama uma função do banco e devolve o resultado
export async function chamar<T = Linha[]>(funcao: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(funcao, args);
  if (error) falhou(error);
  return data as T;
}

const B = { p_barbearia: BARBEARIA_ID };

// ---------- O que qualquer pessoa vê ----------

export async function listarServicos(): Promise<Servico[]> {
  const linhas = await chamar("servicos_ativos_v2", B);
  return (linhas ?? []).map((s) => ({
    id: String(s.id),
    nome: String(s.nome),
    descricao: String(s.descricao ?? ""),
    preco: Number(s.preco),
    precoFinal: Number(s.preco_final ?? s.preco),
    desconto: Number(s.desconto ?? 0),
    duracao: Number(s.duracao_min),
  }));
}

export async function listarBarbeiros(): Promise<Barbeiro[]> {
  return ((await chamar("barbeiros_ativos", B)) ?? []).map((b) => ({ id: String(b.id), nome: String(b.nome) }));
}

export async function listarFotos(): Promise<FotoCorte[]> {
  return ((await chamar("fotos_dos_cortes", B)) ?? []).map((f) => ({
    id: String(f.id), barbeiroId: String(f.barbeiro_id), url: String(f.url),
  }));
}

export async function listarPromocoes(): Promise<Promocao[]> {
  return ((await chamar("promocoes_ativas", B)) ?? []).map((p) => ({
    id: String(p.id), nome: String(p.nome), servicoId: String(p.servico_id), servicoNome: String(p.servico_nome),
    desconto: Number(p.desconto),
  }));
}

export async function listarProdutos(): Promise<Produto[]> {
  return ((await chamar("produtos_ativos", B)) ?? []).map((p) => ({
    id: String(p.id), nome: String(p.nome), descricao: String(p.descricao ?? ""), preco: Number(p.preco),
    estoque: Number(p.estoque), fotoUrl: p.foto_url ? String(p.foto_url) : null,
  }));
}

export async function lerConfig(): Promise<Config> {
  const [c] = (await chamar("config_publica", B)) ?? [];
  return { nome: String(c?.nome ?? "Navalha"), whatsapp: (c?.whatsapp as string) ?? null, pix: (c?.pix as string) ?? null };
}

export async function listarOcupacoes(dia: string): Promise<Ocupacao[]> {
  return ((await chamar("ocupacoes", { ...B, p_dia: dia })) ?? []).map((o) => ({
    barbeiroId: String(o.barbeiro_id), inicio: Number(o.inicio_min), fim: Number(o.fim_min),
  }));
}

// ---------- Agendamento ----------

export async function agendar(pedido: {
  servicoId: string;
  barbeiroId: string | null; // null = qualquer um
  dia: string;
  hora: string;
  nome: string;
  telefone: string;
  remarcarToken?: string;
}): Promise<{ barbeiroNome: string }> {
  const [novo] = await chamar("agendar_v2", {
    ...B,
    p_servico: pedido.servicoId,
    p_barbeiro: pedido.barbeiroId,
    p_dia: pedido.dia,
    p_hora: pedido.hora,
    p_nome: pedido.nome,
    p_telefone: limparTelefone(pedido.telefone),
    p_remarcar: pedido.remarcarToken ?? null,
    p_chave: chaveCliente(),
  });
  guardarToken(String(novo.token));
  if (novo.chave) guardarChave(String(novo.chave));
  lembrarCliente(pedido.nome, pedido.telefone);
  return { barbeiroNome: String(novo.barbeiro_nome) };
}

export async function meusHorarios(): Promise<MeuHorario[]> {
  const tokens = tokensGuardados();
  if (!tokens.length) return [];
  return ((await chamar("meus_agendamentos", { p_tokens: tokens })) ?? []).map((a) => ({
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
  await chamar("mudar_situacao", { p_token: token, p_situacao: situacao });
}

// ---------- Cadastro do cliente (fidelidade, chat, reservas) ----------

export async function entrarCliente(nome: string, telefone: string) {
  const chave = await chamar<string>("entrar_cliente", {
    ...B, p_nome: nome, p_telefone: limparTelefone(telefone), p_chave: chaveCliente(),
  });
  guardarChave(chave);
  lembrarCliente(nome, telefone);
}

export async function eu(): Promise<EuCliente | null> {
  const chave = chaveCliente();
  if (!chave) return null;
  const [c] = (await chamar("meu_cliente", { p_chave: chave })) ?? [];
  if (!c) return null;
  return {
    nome: String(c.nome), telefone: String(c.telefone), selos: Number(c.selos), visitas: Number(c.visitas),
    premiosUsados: (c.premios_usados as number[]) ?? [],
  };
}

export async function reservar(produtoId: string) {
  await chamar("reservar", { p_chave: chaveCliente(), p_produto: produtoId });
}

export async function minhasReservas(): Promise<Reserva[]> {
  if (!chaveCliente()) return [];
  return ((await chamar("minhas_reservas", { p_chave: chaveCliente() })) ?? []).map((r) => ({
    id: String(r.id), produto: String(r.produto), preco: Number(r.preco), pago: Boolean(r.pago), criadoEm: String(r.criado_em),
  }));
}

export async function minhasMensagens(): Promise<Mensagem[]> {
  if (!chaveCliente()) return [];
  return ((await chamar("minhas_mensagens", { p_chave: chaveCliente() })) ?? []).map((m) => ({
    de: m.de as Mensagem["de"], texto: String(m.texto), criadoEm: String(m.criado_em),
  }));
}

export async function enviarMensagem(texto: string) {
  await chamar("enviar_mensagem", { p_chave: chaveCliente(), p_texto: texto });
}

export async function excluirMeusDados() {
  if (chaveCliente()) await chamar("excluir_meus_dados", { p_chave: chaveCliente() });
  esquecerEsteAparelho();
}

// ---------- O que fica guardado neste aparelho ----------
// A chave do cliente, as chaves dos horários marcados aqui, e o nome e telefone.

const TOKENS = "navalha-chaves";
const CHAVE = "navalha-chave-cliente";
const CLIENTE = "navalha-cliente";

const ler = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const gravar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };

export const chaveCliente = () => ler(CHAVE);
const guardarChave = (c: string) => gravar(CHAVE, c);

function tokensGuardados(): string[] {
  try { return JSON.parse(ler(TOKENS) ?? "[]"); } catch { return []; }
}
function guardarToken(token: string) {
  gravar(TOKENS, JSON.stringify([token, ...tokensGuardados().filter((t) => t !== token)].slice(0, 50)));
}
function lembrarCliente(nome: string, telefone: string) {
  gravar(CLIENTE, JSON.stringify({ nome, telefone: limparTelefone(telefone) }));
}
export function clienteLembrado(): { nome: string; telefone: string } | null {
  try { return JSON.parse(ler(CLIENTE) ?? "null"); } catch { return null; }
}
export function esquecerEsteAparelho() {
  try { [TOKENS, CHAVE, CLIENTE].forEach((k) => localStorage.removeItem(k)); } catch {}
}
