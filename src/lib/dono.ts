// Camada de dados da ÁREA DO DONO. Precisa de login; cada função do banco confere se é o dono.

import { supabase } from "./config";
import { chamar, falhou } from "./dados";
import type { Promocao } from "./tipos";

// ---------- Login ----------

export async function sessaoAtual() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

// Entra e liga a conta à barbearia (no primeiro acesso do e-mail convidado)
export async function entrarDono(email: string, senha: string): Promise<boolean> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
  if (error) {
    if (/confirm/i.test(error.message)) throw new Error("Confirme seu e-mail pelo link que enviamos e tente de novo.");
    throw new Error("E-mail ou senha incorretos.");
  }
  return souDono();
}

export async function criarAcessoDono(email: string, senha: string) {
  if (senha.length < 8) throw new Error("Use uma senha com pelo menos 8 caracteres.");
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password: senha,
    options: { emailRedirectTo: `${window.location.origin}/dono` },
  });
  if (error) {
    if (/registered|already/i.test(error.message)) throw new Error("Esse e-mail já tem conta. Use Entrar.");
    throw new Error("Não foi possível criar a conta. Tente de novo em alguns minutos.");
  }
  return { precisaConfirmar: !data.session };
}

export async function souDono(): Promise<boolean> {
  if (!(await sessaoAtual())) return false;
  return Boolean(await chamar<boolean>("ativar_dono"));
}

export async function sairDono() {
  await supabase.auth.signOut();
}

// ---------- Painel do dia e histórico ----------

export type ItemPainel = {
  id: string; tipo: "agendamento" | "avulso"; hora: string; cliente: string; telefone: string | null;
  servico: string; barbeiro: string | null; preco: number; situacao: string;
};

export async function painel(dia: string): Promise<ItemPainel[]> {
  return ((await chamar("dono_painel", { p_dia: dia })) ?? []).map((i) => ({
    id: String(i.id), tipo: i.tipo as ItemPainel["tipo"], hora: String(i.hora), cliente: String(i.cliente),
    telefone: (i.telefone as string) ?? null, servico: String(i.servico), barbeiro: (i.barbeiro as string) ?? null,
    preco: Number(i.preco), situacao: String(i.situacao),
  }));
}

export async function historico() {
  return ((await chamar("dono_historico")) ?? []).map((h) => ({
    dia: String(h.dia).slice(0, 10), servicos: Number(h.servicos), cortes: Number(h.cortes), faturado: Number(h.faturado),
  }));
}

export const concluir = (id: string) => chamar("dono_concluir", { p_id: id });
export const marcarFalta = (id: string) => chamar("dono_mudar", { p_id: id, p_situacao: "faltou" });
export const cancelarHorario = (id: string) => chamar("dono_mudar", { p_id: id, p_situacao: "cancelado" });
export const registrarAvulso = (servicoId: string) => chamar("dono_avulso", { p_servico: servicoId });

// ---------- Clientes e fidelidade ----------

export type ClienteDono = {
  id: string; nome: string; telefone: string; selos: number; visitas: number; premiosUsados: number[];
  ultimaVisita: string | null; proximo: string | null;
};

export async function clientes(): Promise<ClienteDono[]> {
  return ((await chamar("dono_clientes")) ?? []).map((c) => ({
    id: String(c.id), nome: String(c.nome), telefone: String(c.telefone), selos: Number(c.selos),
    visitas: Number(c.visitas), premiosUsados: (c.premios_usados as number[]) ?? [],
    ultimaVisita: c.ultima_visita ? String(c.ultima_visita).slice(0, 10) : null, proximo: (c.proximo as string) ?? null,
  }));
}

export const darSelo = (id: string) => chamar("dono_dar_selo", { p_cliente: id });
export const entregarPremio = (id: string, marco: number) => chamar("dono_entregar_premio", { p_cliente: id, p_marco: marco });
export const excluirCliente = (id: string) => chamar("dono_excluir_cliente", { p_cliente: id });

// ---------- Catálogo: serviços, barbeiros e fotos ----------

export const salvarServico = (s: { id: string | null; nome: string; descricao: string; preco: number; duracao: number }) =>
  chamar("dono_salvar_servico", { p_id: s.id, p_nome: s.nome, p_descricao: s.descricao, p_preco: s.preco, p_duracao: s.duracao });
export const excluirServico = (id: string) => chamar("dono_excluir_servico", { p_id: id });
export const salvarBarbeiro = (id: string | null, nome: string) => chamar("dono_salvar_barbeiro", { p_id: id, p_nome: nome });
export const excluirBarbeiro = (id: string) => chamar("dono_excluir_barbeiro", { p_id: id });

// Envia a foto para a pasta pública "fotos" e registra no barbeiro
export async function enviarFoto(pasta: string, arquivo: Blob): Promise<{ url: string; caminho: string }> {
  const caminho = `${pasta}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from("fotos").upload(caminho, arquivo, { contentType: "image/jpeg" });
  if (error) throw new Error("Não foi possível enviar a foto. Tente de novo.");
  return { url: supabase.storage.from("fotos").getPublicUrl(caminho).data.publicUrl, caminho };
}

export async function adicionarFotoCorte(barbeiroId: string, arquivo: Blob) {
  const { url, caminho } = await enviarFoto(`cortes/${barbeiroId}`, arquivo);
  await chamar("dono_adicionar_foto", { p_barbeiro: barbeiroId, p_url: url, p_caminho: caminho });
}

export async function removerFotoCorte(id: string) {
  const caminho = await chamar<string>("dono_remover_foto", { p_id: id });
  const { error } = await supabase.storage.from("fotos").remove([caminho]);
  if (error) falhou(null);
}

// ---------- Produtos e reservas ----------

export const salvarProduto = (p: {
  id: string | null; nome: string; descricao: string; preco: number; estoque: number; fotoUrl: string | null;
}) => chamar("dono_salvar_produto", {
  p_id: p.id, p_nome: p.nome, p_descricao: p.descricao, p_preco: p.preco, p_estoque: p.estoque, p_foto_url: p.fotoUrl,
});
export const excluirProduto = (id: string) => chamar("dono_excluir_produto", { p_id: id });

export type ReservaDono = { id: string; cliente: string; telefone: string; produto: string; preco: number; pago: boolean };

export async function reservas(): Promise<ReservaDono[]> {
  return ((await chamar("dono_reservas")) ?? []).map((r) => ({
    id: String(r.id), cliente: String(r.cliente), telefone: String(r.telefone), produto: String(r.produto),
    preco: Number(r.preco), pago: Boolean(r.pago),
  }));
}
export const reservaPaga = (id: string) => chamar("dono_reserva", { p_id: id, p_acao: "pago" });
export const cancelarReserva = (id: string) => chamar("dono_reserva", { p_id: id, p_acao: "cancelar" });

// ---------- Promoções ----------

export async function promocoes(): Promise<Promocao[]> {
  return ((await chamar("dono_promocoes")) ?? []).map((p) => ({
    id: String(p.id), nome: String(p.nome), servicoId: String(p.servico_id), servicoNome: String(p.servico_nome),
    desconto: Number(p.desconto), ativa: Boolean(p.ativa),
  }));
}
export const salvarPromocao = (p: { id: string | null; nome: string; servicoId: string; desconto: number; ativa: boolean }) =>
  chamar("dono_salvar_promocao", { p_id: p.id, p_nome: p.nome, p_servico: p.servicoId, p_desconto: p.desconto, p_ativa: p.ativa });
export const excluirPromocao = (id: string) => chamar("dono_excluir_promocao", { p_id: id });

// ---------- Configurações ----------

export const salvarConfig = (nome: string, whatsapp: string, pix: string) =>
  chamar("dono_salvar_config", { p_nome: nome, p_whatsapp: whatsapp, p_pix: pix });

// ---------- Chat ----------

export type Conversa = { clienteId: string; nome: string; telefone: string; ultima: string; ultimaEm: string; naoLidas: number };

export async function conversas(): Promise<Conversa[]> {
  return ((await chamar("dono_conversas")) ?? []).map((c) => ({
    clienteId: String(c.cliente_id), nome: String(c.nome), telefone: String(c.telefone), ultima: String(c.ultima ?? ""),
    ultimaEm: String(c.ultima_em), naoLidas: Number(c.nao_lidas),
  }));
}

export async function mensagensDe(clienteId: string) {
  return ((await chamar("dono_mensagens", { p_cliente: clienteId })) ?? []).map((m) => ({
    de: m.de as "cliente" | "barbearia", texto: String(m.texto), criadoEm: String(m.criado_em),
  }));
}
export const responder = (clienteId: string, texto: string) => chamar("dono_enviar", { p_cliente: clienteId, p_texto: texto });

// ---------- Novidades (alerta) ----------

export async function novidades(desde: string) {
  return ((await chamar("dono_novidades", { p_desde: desde })) ?? []).map((n) => ({
    tipo: String(n.tipo), quem: String(n.quem), detalhe: String(n.detalhe), quando: String(n.quando),
  }));
}

// Link do WhatsApp para falar com um cliente (abre o app do WhatsApp com a mensagem pronta)
export const linkWhats = (telefone: string, texto: string) =>
  `https://wa.me/55${telefone.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
