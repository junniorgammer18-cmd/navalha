"use client";
// Clientes, fidelidade e lembretes pelo WhatsApp

import { useCallback, useEffect, useState } from "react";
import { useAcao } from "@/components/useAcao";
import { clientes as listar, darSelo, entregarPremio, excluirCliente, linkWhats, type ClienteDono } from "@/lib/dono";
import { hoje } from "@/lib/regras";
import { nivel, PREMIOS } from "@/lib/tipos";

const diasDesde = (d: string | null) => (d ? Math.round((Date.parse(hoje()) - Date.parse(d)) / 864e5) : null);

export default function Clientes() {
  const [lista, setLista] = useState<ClienteDono[] | null>(null);
  const [busca, setBusca] = useState("");
  const [apagando, setApagando] = useState<string | null>(null);
  const carregar = useCallback(async () => setLista(await listar()), []);
  const { fazer, avisos, ocupado, setErro } = useAcao(carregar);

  useEffect(() => { carregar().catch((e) => setErro(e.message)); }, [carregar, setErro]);

  const filtrados = (lista ?? []).filter((c) =>
    `${c.nome} ${c.telefone}`.toLowerCase().includes(busca.toLowerCase().trim()));
  const sumidos = (lista ?? []).filter((c) => (diasDesde(c.ultimaVisita) ?? 0) >= 30 && !c.proximo);

  return (
    <>
      <h2>Alertas</h2>
      {sumidos.length === 0 ? <p className="suave">Nenhum cliente sumido há mais de 30 dias.</p> : sumidos.map((c) => (
        <div key={c.id} className="cartao">
          <div><span className="destaque">{c.nome} não volta há {diasDesde(c.ultimaVisita)} dias</span></div>
          <a className="botao" target="_blank" rel="noopener noreferrer"
            href={linkWhats(c.telefone, `Oi, ${c.nome}! Faz ${diasDesde(c.ultimaVisita)} dias. Vamos dar um trato no visual? Agende pelo app da Navalha.`)}>
            Enviar lembrete
          </a>
        </div>
      ))}

      <h2>Clientes</h2>
      {avisos}
      <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou telefone" aria-label="Buscar cliente" />
      {!lista && <p className="suave">Carregando...</p>}
      {lista && filtrados.length === 0 && <p className="suave">Nenhum cliente encontrado.</p>}
      {filtrados.map((c) => (
        <div key={c.id} className="cartao">
          <div>
            <b>{c.nome}</b> · nível {nivel(c.visitas)}<br />
            <small>{c.telefone}</small><br />
            <span className="selos" aria-label={`${Math.min(c.selos, 10)} de 10 selos`}>
              {"✂".repeat(Math.min(c.selos, 10))}{"○".repeat(Math.max(0, 10 - c.selos))}
            </span><br />
            <small>
              {c.visitas} visita(s){c.ultimaVisita ? ` · última há ${diasDesde(c.ultimaVisita)} dia(s)` : ""}
              {c.proximo ? ` · próximo: ${c.proximo}` : ""}
            </small>
            {PREMIOS.filter(([m]) => c.selos >= m && !c.premiosUsados.includes(m)).map(([m, n]) => (
              <div key={m} style={{ marginTop: 6 }}>
                <button className="principal" disabled={ocupado} onClick={() => fazer(() => entregarPremio(c.id, m), `${n} entregue para ${c.nome}.`)}>
                  Entregar: {n}
                </button>
              </div>
            ))}
          </div>
          <div className="linha">
            <button disabled={ocupado} onClick={() => fazer(() => darSelo(c.id), `Selo adicionado para ${c.nome}.`)}>Dar selo</button>
            <a className="botao" target="_blank" rel="noopener noreferrer" href={linkWhats(c.telefone, `Olá, ${c.nome}!`)}>WhatsApp</a>
            {apagando === c.id ? (
              <>
                <button disabled={ocupado} onClick={() => { setApagando(null); fazer(() => excluirCliente(c.id), "Cliente excluído."); }}>Confirmar exclusão</button>
                <button onClick={() => setApagando(null)}>Cancelar</button>
              </>
            ) : (
              <button onClick={() => setApagando(c.id)}>Excluir</button>
            )}
          </div>
        </div>
      ))}
      <p className="suave"><small>1 atendimento concluído = 1 selo. Indicação de amigo: use Dar selo. Níveis: Prata com 10 visitas, Ouro com 25.</small></p>
    </>
  );
}
