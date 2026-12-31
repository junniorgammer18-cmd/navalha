"use client";

import { useCallback, useEffect, useState } from "react";
import Banner from "@/components/Banner";
import EntrarCliente from "@/components/EntrarCliente";
import { chaveCliente, lerConfig, listarProdutos, minhasReservas, reservar } from "@/lib/dados";
import { reais } from "@/lib/regras";
import type { Config, Produto, Reserva } from "@/lib/tipos";

export default function Produtos() {
  const [produtos, setProdutos] = useState<Produto[] | null>(null);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [temChave, setTemChave] = useState(false);
  const [pedindo, setPedindo] = useState<string | null>(null); // produto que pediu cadastro
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    setTemChave(Boolean(chaveCliente()));
    try {
      setProdutos(await listarProdutos());
      setReservas(await minhasReservas());
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar.");
    }
  }, []);

  useEffect(() => {
    carregar();
    lerConfig().then(setConfig).catch(() => {});
  }, [carregar]);

  async function fazerReserva(p: Produto) {
    setErro(""); setMsg("");
    if (!chaveCliente()) return setPedindo(p.id);
    try {
      await reservar(p.id);
      setMsg(`${p.nome} reservado. Veja como pagar em Minhas reservas.`);
      carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível reservar.");
    }
  }

  async function copiarPix() {
    if (!config?.pix) return;
    try { await navigator.clipboard.writeText(config.pix); setMsg("Chave Pix copiada."); }
    catch { setMsg("Copie a chave manualmente: " + config.pix); }
  }

  if (pedindo) {
    return (
      <EntrarCliente
        motivo="Para reservar, informe seus dados."
        aoEntrar={() => { const id = pedindo; setPedindo(null); const p = produtos?.find((x) => x.id === id); if (p) fazerReserva(p); }}
      />
    );
  }

  return (
    <>
      <Banner foto="produtos" titulo="Produtos da casa" alto />
      {msg && <p className="aviso" role="status">{msg}</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}

      <h2>Produtos</h2>
      {!produtos && !erro && <p className="suave">Carregando...</p>}
      {produtos?.length === 0 && <p className="suave">Nenhum produto à venda no momento.</p>}
      {produtos?.map((p) => (
        <div key={p.id} className="cartao">
          <div className="item">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.fotoUrl && <img src={p.fotoUrl} alt="" loading="lazy" />}
            <div>
              <b>{p.nome}</b><br />
              {p.descricao && <><small>{p.descricao}</small><br /></>}
              <b>{reais(p.preco)}</b><br />
              <small>{p.estoque > 0 ? `${p.estoque} em estoque` : "Esgotado"}</small>
            </div>
          </div>
          <button className={p.estoque ? "principal" : ""} disabled={!p.estoque} onClick={() => fazerReserva(p)}>
            {p.estoque ? "Reservar" : "Esgotado"}
          </button>
        </div>
      ))}

      {temChave && (
        <>
          <h2>Minhas reservas</h2>
          {reservas.length === 0 && <p className="suave">Nenhuma reserva.</p>}
          {reservas.map((r) => (
            <div key={r.id} className="cartao">
              <div>
                <b>{r.produto}</b>, {reais(r.preco)}<br />
                <small>{r.pago ? "✓ Pago" : "Aguardando pagamento. Retire na barbearia."}</small>
                {!r.pago && <><br /><small>{config?.pix ? `Chave Pix: ${config.pix}` : "Pague na barbearia."}</small></>}
              </div>
              {!r.pago && config?.pix && <button onClick={copiarPix}>Copiar chave</button>}
            </div>
          ))}
        </>
      )}
    </>
  );
}
