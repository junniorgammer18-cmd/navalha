"use client";
// Cadastro rápido do cliente, sem senha: nome e telefone.
// Aparece na fidelidade, no chat e nos produtos para quem ainda não marcou horário neste aparelho.

import { useState } from "react";
import { clienteLembrado, entrarCliente } from "@/lib/dados";
import { telefoneValido } from "@/lib/regras";

export default function EntrarCliente({ motivo, aoEntrar }: { motivo: string; aoEntrar: () => void }) {
  const lembrado = clienteLembrado();
  const [nome, setNome] = useState(lembrado?.nome ?? "");
  const [telefone, setTelefone] = useState(lembrado?.telefone ?? "");
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar() {
    setErro("");
    if (nome.trim().length < 2) return setErro("Informe seu nome.");
    if (!telefoneValido(telefone)) return setErro("Informe o telefone com DDD, só números.");
    if (!aceite) return setErro("Marque o aceite para continuar.");
    setEnviando(true);
    try {
      await entrarCliente(nome.trim(), telefone);
      aoEntrar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível entrar.");
      setEnviando(false);
    }
  }

  return (
    <>
      <h2>Entrar</h2>
      <p className="suave">{motivo} Sem senha: só nome e telefone.</p>
      <label className="campo">Nome
        <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={80} />
      </label>
      <label className="campo">Telefone com DDD
        <input value={telefone} onChange={(e) => setTelefone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="11999998888" />
      </label>
      <label className="aceite">
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
        <small>Aceito que a barbearia guarde meu nome, telefone e histórico para o atendimento.</small>
      </label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="principal largo" onClick={entrar} disabled={enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
    </>
  );
}
