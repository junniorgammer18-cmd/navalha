"use client";
// Conversas com os clientes: lista, conversa aberta e respostas rápidas.

import { useCallback, useEffect, useRef, useState } from "react";
import { conversas as listarConversas, linkWhats, mensagensDe, responder, type Conversa } from "@/lib/dono";

const RAPIDAS = ["Olá! Como posso ajudar?", "Seu horário está confirmado.", "Pode agendar pela aba Agendar.", "Obrigado, até breve!"];
const horaDe = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function ChatDono() {
  const [lista, setLista] = useState<Conversa[] | null>(null);
  const [aberta, setAberta] = useState<Conversa | null>(null);
  const [mensagens, setMensagens] = useState<{ de: string; texto: string; criadoEm: string }[]>([]);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const fim = useRef<HTMLDivElement>(null);

  const carregar = useCallback(async () => {
    try {
      setLista(await listarConversas());
      if (aberta) setMensagens(await mensagensDe(aberta.clienteId));
    } catch (e) { setErro(e instanceof Error ? e.message : "Erro ao carregar."); }
  }, [aberta]);

  useEffect(() => {
    carregar();
    const t = setInterval(carregar, 10000);
    return () => clearInterval(t);
  }, [carregar]);

  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [mensagens.length]);

  async function enviar(t: string) {
    if (!aberta || !t.trim()) return;
    setErro("");
    try { await responder(aberta.clienteId, t.trim()); setTexto(""); carregar(); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível enviar."); }
  }

  if (aberta) {
    return (
      <>
        <button onClick={() => { setAberta(null); setMensagens([]); }}>‹ Conversas</button>
        <h2>{aberta.nome}</h2>
        <p className="suave"><small>{aberta.telefone} · <a href={linkWhats(aberta.telefone, `Olá, ${aberta.nome}!`)} target="_blank" rel="noopener noreferrer">abrir no WhatsApp</a></small></p>
        {mensagens.map((m, i) => (
          <div key={i} className={`bolha ${m.de === "barbearia" ? "minha" : ""}`}>
            {m.texto}<span className="meta">{m.de === "barbearia" ? "Você" : aberta.nome} · {horaDe(m.criadoEm)}</span>
          </div>
        ))}
        <div ref={fim} />
        <div className="chips">{RAPIDAS.map((r) => <button key={r} onClick={() => enviar(r)}>{r}</button>)}</div>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <div className="linha">
          <input value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") enviar(texto); }}
            placeholder="Escreva sua resposta" aria-label="Resposta" maxLength={1000} style={{ flex: "1 1 60%" }} />
          <button className="principal" onClick={() => enviar(texto)}>Enviar</button>
        </div>
      </>
    );
  }

  return (
    <>
      <h2>Conversas</h2>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {!lista && <p className="suave">Carregando...</p>}
      {lista?.length === 0 && <p className="suave">Nenhuma conversa ainda. Quando um cliente escrever pelo app, aparece aqui.</p>}
      {lista?.map((c) => (
        <button key={c.clienteId} className="conversa" onClick={() => setAberta(c)}>
          <span className="avatar">{c.nome[0]?.toUpperCase()}</span>
          <span className="meio"><b>{c.nome}</b><small>{c.ultima}</small></span>
          <span>{horaDe(c.ultimaEm)}{c.naoLidas > 0 && <> <span className="contador">{c.naoLidas}</span></>}</span>
        </button>
      ))}
    </>
  );
}
