"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { chaveCliente, eu, excluirMeusDados } from "@/lib/dados";
import { escolherTema, temaEscolhido, type Tema } from "@/lib/tema";
import type { EuCliente } from "@/lib/tipos";

export default function Ajustes() {
  const [tema, setTema] = useState<Tema>("auto");
  const [cliente, setCliente] = useState<EuCliente | null>(null);
  const [apagando, setApagando] = useState(false);
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    setTema(temaEscolhido());
    if (chaveCliente()) eu().then(setCliente).catch(() => {});
  }, []);

  async function apagar() {
    setErro("");
    try {
      await excluirMeusDados();
      setCliente(null);
      setApagando(false);
      setMsg("Seus dados foram apagados da barbearia e deste aparelho.");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível apagar.");
    }
  }

  return (
    <>
      <h2>Configurações</h2>
      <label className="campo">Tema
        <select value={tema} onChange={(e) => { const t = e.target.value as Tema; setTema(t); escolherTema(t); }}>
          <option value="auto">Automático (escuro à noite)</option>
          <option value="light">Claro</option>
          <option value="dark">Escuro</option>
        </select>
      </label>

      <h2>Meus dados</h2>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {cliente ? (
        <div className="cartao"><div><b>{cliente.nome}</b><br /><small>{cliente.telefone}</small></div></div>
      ) : (
        <p className="suave">Você ainda não tem cadastro neste aparelho. Ele é criado no primeiro agendamento.</p>
      )}
      <p className="suave"><small>
        A barbearia guarda só seu nome, telefone e histórico de atendimentos, para o agendamento e a fidelidade.
        Este aparelho guarda as chaves dos seus horários, por isso não há senha.
      </small></p>
      {cliente && (apagando ? (
        <div className="linha">
          <button className="principal" onClick={apagar}>Confirmar: apagar tudo</button>
          <button onClick={() => setApagando(false)}>Cancelar</button>
        </div>
      ) : (
        <button className="largo" onClick={() => setApagando(true)}>Apagar meus dados</button>
      ))}

      <h2>Meus horários</h2>
      <Link className="botao largo" href="/meus-horarios">Ver, confirmar ou remarcar</Link>

      <h2>Para a barbearia</h2>
      <Link className="botao largo" href="/dono">Área do dono</Link>
    </>
  );
}
