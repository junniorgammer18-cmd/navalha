"use client";
// Ajustes do dono: nome da barbearia, WhatsApp, chave Pix, tema e sair.

import { useCallback, useEffect, useState } from "react";
import { useAcao } from "@/components/useAcao";
import { lerConfig } from "@/lib/dados";
import { sairDono, salvarConfig } from "@/lib/dono";
import { escolherTema, temaEscolhido, type Tema } from "@/lib/tema";

export default function AjustesDono() {
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [pix, setPix] = useState("");
  const [tema, setTema] = useState<Tema>("auto");

  const carregar = useCallback(async () => {
    const c = await lerConfig();
    setNome(c.nome);
    setWhatsapp(c.whatsapp ? c.whatsapp.replace(/^55/, "") : "");
    setPix(c.pix ?? "");
  }, []);
  const { fazer, avisos, ocupado, setErro } = useAcao(carregar);
  useEffect(() => { setTema(temaEscolhido()); carregar().catch((e) => setErro(e.message)); }, [carregar, setErro]);

  return (
    <>
      <h2>Barbearia</h2>
      {avisos}
      <label className="campo">Nome<input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} /></label>
      <label className="campo">WhatsApp da barbearia (com DDD)
        <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} inputMode="tel" placeholder="27999990000" />
      </label>
      <label className="campo">Chave Pix (para reservas de produtos)
        <input value={pix} onChange={(e) => setPix(e.target.value)} maxLength={140} />
      </label>
      <button className="principal largo" disabled={ocupado} onClick={() => fazer(() => salvarConfig(nome, whatsapp, pix), "Configurações salvas.")}>Salvar</button>

      <h2>Tema</h2>
      <select value={tema} onChange={(e) => { const t = e.target.value as Tema; setTema(t); escolherTema(t); }} aria-label="Tema">
        <option value="auto">Automático (escuro à noite)</option>
        <option value="light">Claro</option>
        <option value="dark">Escuro</option>
      </select>

      <h2>Conta</h2>
      <button className="largo" onClick={() => sairDono()}>Sair da área do dono</button>
    </>
  );
}
