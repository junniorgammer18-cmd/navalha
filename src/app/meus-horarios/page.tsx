"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Agendamento, Barbeiro, Servico } from "@/lib/tipos";
import { esquecerTelefone, lembrarTelefone, listarBarbeiros, listarServicos, meusAgendamentos, mudarSituacao, telefoneLembrado } from "@/lib/dados";
import { dataPorExtenso, hoje, ocupaHorario, reais, telefoneValido } from "@/lib/regras";

function MeusHorarios() {
  const acabouDeMarcar = useSearchParams().get("marcado") === "1";
  const [telefone, setTelefone] = useState("");
  const [digitado, setDigitado] = useState("");
  const [lista, setLista] = useState<Agendamento[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([]);
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [msg, setMsg] = useState(acabouDeMarcar ? "Horário marcado! Confirme sua presença perto do dia." : "");

  const carregar = useCallback(async (t: string) => setLista(await meusAgendamentos(t)), []);

  useEffect(() => {
    (async () => {
      setServicos(await listarServicos());
      setBarbeiros(await listarBarbeiros());
      const t = telefoneLembrado();
      if (t) { setTelefone(t); carregar(t); }
    })();
  }, [carregar]);

  async function mudar(a: Agendamento, situacao: Agendamento["situacao"], texto: string) {
    await mudarSituacao(a.id, situacao);
    setCancelando(null);
    setMsg(texto);
    carregar(telefone);
  }

  if (!telefone) {
    return (
      <>
        <h1>Meus horários</h1>
        <label className="campo">Seu telefone com DDD
          <input value={digitado} onChange={(e) => setDigitado(e.target.value)} inputMode="tel" placeholder="11999998888" />
        </label>
        {msg && <p className="erro" role="alert">{msg}</p>}
        <button className="principal" style={{ width: "100%" }} onClick={() => {
          if (!telefoneValido(digitado)) return setMsg("Informe o telefone com DDD, só números.");
          lembrarTelefone(digitado); setMsg(""); setTelefone(telefoneLembrado()); carregar(digitado);
        }}>Ver meus horários</button>
      </>
    );
  }

  const nomeServico = (id: string) => servicos.find((s) => s.id === id)?.nome ?? "Serviço";
  const nomeBarbeiro = (id: string) => barbeiros.find((b) => b.id === id)?.nome ?? "Barbeiro";
  const proximos = lista.filter((a) => ocupaHorario(a) && a.dia >= hoje());

  return (
    <>
      <h1>Meus horários</h1>
      {msg && <p className="aviso" role="status">{msg}</p>}

      <h2>Próximos</h2>
      {proximos.length === 0 && <p className="suave">Nenhum horário marcado.</p>}
      {proximos.map((a) => (
        <div key={a.id} className="cartao">
          <div>
            <b>{dataPorExtenso(a.dia)} às {a.hora}</b><br />
            {nomeServico(a.servicoId)} com {nomeBarbeiro(a.barbeiroId)}, {reais(a.preco)}<br />
            <small>{a.situacao === "confirmado" ? "✓ Presença confirmada" : "Aguardando sua confirmação"}</small>
          </div>
          <div className="linha">
            {a.situacao === "marcado" && (
              <button className="principal" onClick={() => mudar(a, "confirmado", "Presença confirmada.")}>Confirmar</button>
            )}
            <Link className="botao" href={`/agendar?remarcar=${a.id}`}>Remarcar</Link>
            {cancelando === a.id ? (
              <button onClick={() => mudar(a, "cancelado", "Horário cancelado.")}>Confirmar cancelamento</button>
            ) : (
              <button onClick={() => setCancelando(a.id)}>Cancelar</button>
            )}
          </div>
        </div>
      ))}

      <Link href="/agendar" className="botao principal" style={{ width: "100%", marginTop: 12 }}>Marcar outro horário</Link>
      <button style={{ width: "100%", marginTop: 8 }} onClick={() => { esquecerTelefone(); setTelefone(""); setLista([]); setMsg(""); }}>
        Sair deste aparelho
      </button>
    </>
  );
}

export default function Pagina() {
  return (
    <Suspense>
      <MeusHorarios />
    </Suspense>
  );
}
