"use client";
// Toda a área do dono passa por aqui: sem login de dono, mostra a tela de entrar.

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/config";
import { criarAcessoDono, entrarDono, novidades, souDono } from "@/lib/dono";

export default function AreaDoDono({ children }: { children: React.ReactNode }) {
  const [estado, setEstado] = useState<"verificando" | "fora" | "sem-permissao" | "dentro">("verificando");

  const verificar = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return setEstado("fora");
    try { setEstado((await souDono()) ? "dentro" : "sem-permissao"); } catch { setEstado("fora"); }
  }, []);

  useEffect(() => {
    verificar();
    const { data } = supabase.auth.onAuthStateChange(() => { verificar(); });
    return () => data.subscription.unsubscribe();
  }, [verificar]);

  if (estado === "verificando") return <p className="suave">Verificando acesso...</p>;
  if (estado === "fora") return <Entrar aoEntrar={verificar} />;
  if (estado === "sem-permissao") {
    return (
      <>
        <h2>Sem permissão</h2>
        <p>Esta conta não é de dono da barbearia.</p>
        <button className="largo" onClick={() => supabase.auth.signOut()}>Sair</button>
      </>
    );
  }
  return (
    <>
      <Novidades />
      {children}
    </>
  );
}

function Entrar({ aoEntrar }: { aoEntrar: () => void }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function entrar() {
    setErro(""); setMsg(""); setOcupado(true);
    try { await entrarDono(email, senha); aoEntrar(); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível entrar."); }
    setOcupado(false);
  }

  async function criar() {
    setErro(""); setMsg(""); setOcupado(true);
    try {
      const { precisaConfirmar } = await criarAcessoDono(email, senha);
      if (precisaConfirmar) setMsg("Conta criada. Abra o link de confirmação que chegou no seu e-mail e depois toque em Entrar aqui.");
      else aoEntrar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível criar a conta."); }
    setOcupado(false);
  }

  return (
    <>
      <h2>Área do dono</h2>
      <p className="suave">Entre com o e-mail e a senha do dono da barbearia.</p>
      <label className="campo">E-mail
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </label>
      <label className="campo">Senha
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
      </label>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="principal largo" onClick={entrar} disabled={ocupado}>Entrar</button>
      <h2>Primeiro acesso</h2>
      <p className="suave"><small>Só o e-mail autorizado da barbearia vira dono. Crie a senha (mínimo 8 caracteres) e confirme pelo e-mail.</small></p>
      <button className="largo" onClick={criar} disabled={ocupado}>Criar acesso de dono</button>
    </>
  );
}

// Alerta de novo agendamento ou mensagem: confere a cada 20 segundos e toca um aviso
const VISTO = "navalha-dono-visto";

function bip() {
  try {
    const c = new AudioContext();
    [0, 0.25].forEach((t) => {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(c.destination);
      o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.18);
    });
  } catch {}
}

function Novidades() {
  const [lista, setLista] = useState<{ tipo: string; quem: string; detalhe: string }[]>([]);
  const antes = useRef(0);

  const conferir = useCallback(async () => {
    let desde: string | null = null;
    try { desde = localStorage.getItem(VISTO); } catch {}
    if (!desde) {
      // Primeiro acesso: mostra o que chegou nas últimas 24 horas
      desde = new Date(Date.now() - 864e5).toISOString();
      try { localStorage.setItem(VISTO, desde); } catch {}
    }
    try {
      const n = await novidades(desde);
      if (n.length > antes.current) bip();
      antes.current = n.length;
      setLista(n);
    } catch {}
  }, []);

  useEffect(() => {
    conferir();
    const t = setInterval(conferir, 20000);
    return () => clearInterval(t);
  }, [conferir]);

  if (!lista.length) return null;
  const ags = lista.filter((n) => n.tipo === "agendamento").length;
  const msgs = lista.length - ags;
  return (
    <div className="novidades" role="alert">
      <b>🔔 {ags ? `${ags} novo(s) agendamento(s)` : ""}{ags && msgs ? " e " : ""}{msgs ? `${msgs} mensagem(ns)` : ""}</b>
      {lista.slice(0, 6).map((n, i) => <div key={i}>{n.quem}: {n.detalhe}</div>)}
      <button onClick={() => {
        try { localStorage.setItem(VISTO, new Date().toISOString()); } catch {}
        antes.current = 0; setLista([]);
      }}>OK, já vi</button>
    </div>
  );
}
