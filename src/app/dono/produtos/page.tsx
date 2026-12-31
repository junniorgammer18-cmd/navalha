"use client";
// Produtos do dono: cadastro com foto, estoque e as reservas dos clientes.

import { useCallback, useEffect, useState } from "react";
import { useAcao } from "@/components/useAcao";
import { listarProdutos } from "@/lib/dados";
import {
  cancelarReserva, enviarFoto, excluirProduto, linkWhats, reservaPaga, reservas as listarReservas, salvarProduto, type ReservaDono,
} from "@/lib/dono";
import { reduzirFoto } from "@/lib/imagem";
import { reais } from "@/lib/regras";
import type { Produto } from "@/lib/tipos";

type Rascunho = { id: string | null; nome: string; descricao: string; preco: string; estoque: string; foto: File | null };
const vazio: Rascunho = { id: null, nome: "", descricao: "", preco: "", estoque: "1", foto: null };

export default function ProdutosDono() {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [reservas, setReservas] = useState<ReservaDono[]>([]);
  const [r, setR] = useState<Rascunho>(vazio);
  const [apagar, setApagar] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setProdutos(await listarProdutos());
    setReservas(await listarReservas());
  }, []);
  const { fazer, avisos, ocupado, setErro } = useAcao(carregar);
  useEffect(() => { carregar().catch((e) => setErro(e.message)); }, [carregar, setErro]);

  const salvar = () =>
    fazer(async () => {
      const fotoUrl = r.foto ? (await enviarFoto("produtos", await reduzirFoto(r.foto, 800))).url : null;
      await salvarProduto({
        id: r.id, nome: r.nome, descricao: r.descricao, preco: Number(r.preco.replace(",", ".")),
        estoque: Math.max(0, Math.floor(Number(r.estoque))), fotoUrl,
      });
    }, r.id ? "Produto atualizado." : "Produto adicionado.").then((ok) => ok && setR(vazio));

  const maisUm = (p: Produto) =>
    fazer(() => salvarProduto({ id: p.id, nome: p.nome, descricao: p.descricao, preco: p.preco, estoque: p.estoque + 1, fotoUrl: null }), `+1 no estoque de ${p.nome}.`);

  return (
    <>
      <h2>Produtos</h2>
      {avisos}
      {produtos.length === 0 && <p className="suave">Nenhum produto cadastrado.</p>}
      {produtos.map((p) => (
        <div key={p.id} className="cartao">
          <div className="item">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.fotoUrl && <img src={p.fotoUrl} alt="" loading="lazy" />}
            <div><b>{p.nome}</b><br /><small>{p.descricao}</small><br />{reais(p.preco)}<br /><small>{p.estoque} em estoque</small></div>
          </div>
          <div className="linha">
            <button disabled={ocupado} onClick={() => maisUm(p)}>+1 estoque</button>
            <button onClick={() => { setR({ id: p.id, nome: p.nome, descricao: p.descricao, preco: String(p.preco), estoque: String(p.estoque), foto: null }); window.scrollTo(0, document.body.scrollHeight); }}>Editar</button>
            {apagar === p.id ? (
              <button disabled={ocupado} onClick={() => { setApagar(null); fazer(() => excluirProduto(p.id), "Produto removido."); }}>Confirmar</button>
            ) : (
              <button onClick={() => setApagar(p.id)}>Remover</button>
            )}
          </div>
        </div>
      ))}

      <h2>Reservas</h2>
      {reservas.length === 0 && <p className="suave">Nenhuma reserva.</p>}
      {reservas.map((x) => (
        <div key={x.id} className="cartao">
          <div><b>{x.cliente}</b><br />{x.produto}, {reais(x.preco)}<br /><small>{x.pago ? "✓ Pago" : "Aguardando pagamento"}</small></div>
          {!x.pago && (
            <div className="linha">
              <button className="principal" disabled={ocupado} onClick={() => fazer(() => reservaPaga(x.id), "Pagamento confirmado.")}>Confirmar pagamento</button>
              <a className="botao" target="_blank" rel="noopener noreferrer" href={linkWhats(x.telefone, `Olá, ${x.cliente}! Sua reserva de ${x.produto} está separada na Navalha.`)}>WhatsApp</a>
              <button disabled={ocupado} onClick={() => fazer(() => cancelarReserva(x.id), "Reserva cancelada e estoque devolvido.")}>Cancelar</button>
            </div>
          )}
        </div>
      ))}

      <h2>{r.id ? "Editar produto" : "Novo produto"}</h2>
      <div className="form">
        <input value={r.nome} onChange={(e) => setR({ ...r, nome: e.target.value })} placeholder="Nome do produto" aria-label="Nome do produto" maxLength={80} />
        <input value={r.descricao} onChange={(e) => setR({ ...r, descricao: e.target.value })} placeholder="Descrição" aria-label="Descrição" maxLength={200} />
        <div className="linha">
          <input value={r.preco} onChange={(e) => setR({ ...r, preco: e.target.value })} inputMode="decimal" placeholder="Preço (R$)" aria-label="Preço" />
          <input value={r.estoque} onChange={(e) => setR({ ...r, estoque: e.target.value })} inputMode="numeric" placeholder="Estoque" aria-label="Estoque" />
        </div>
        <label className="campo">Foto (opcional)
          <input type="file" accept="image/*" onChange={(e) => setR({ ...r, foto: e.target.files?.[0] ?? null })} />
        </label>
        <button className="principal largo" disabled={ocupado} onClick={salvar}>{r.id ? "Salvar produto" : "Adicionar produto"}</button>
        {r.id && <button className="largo" onClick={() => setR(vazio)}>Cancelar edição</button>}
      </div>
      <p className="suave"><small>A chave Pix que aparece para o cliente fica em Ajustes.</small></p>
    </>
  );
}
