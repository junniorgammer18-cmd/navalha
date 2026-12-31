"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { MeuHorario } from "@/lib/tipos";
import { esquecerEsteAparelho, meusHorarios, mudarSituacao } from "@/lib/dados";
import { dataPorExtenso, estaAtivo, hoje, reais } from "@/lib/regras";

function MeusHorarios() {
  const acabouDeMarcar = useSearchParams().get("marcado") === "1";
  const [lista, setLista] = useState<MeuHorario[] | null>(null);
  const [cancelando, setCancelando] = useState<string | null>(null);
  const [saindo, setSaindo] = useState(false);
  const [msg, setMsg] = useState(acabouDeMarcar ? "Horário marcado! Confirme sua presença perto do dia." : "");
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    try {
      setLista(await meusHorarios());
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar.");
      setLista([]);
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  async function mudar(h: MeuHorario, situacao: "confirmado" | "cancelado", texto: string) {
    setErro("");
    try {
      await mudarSituacao(h.token, situacao);
      setMsg(texto);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível.");
    }
    setCancelando(null);
    carregar();
  }

  const proximos = (lista ?? []).filter((h) => estaAtivo(h.situacao) && h.dia >= hoje());

  return (
    <>
      <h1>Meus horários</h1>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}

      <h2>Próximos</h2>
      {lista === null && <p className="suave">Carregando...</p>}
      {lista && proximos.length === 0 && (
        <p className="suave">Nenhum horário marcado neste aparelho. Os horários aparecem no celular em que foram marcados.</p>
      )}
      {proximos.map((h) => (
        <div key={h.token} className="cartao">
          <div>
            <b>{dataPorExtenso(h.dia)} às {h.hora}</b><br />
            {h.servicoNome} com {h.barbeiroNome}, {reais(h.preco)}<br />
            <small>{h.situacao === "confirmado" ? "✓ Presença confirmada" : "Aguardando sua confirmação"}</small>
          </div>
          <div className="linha">
            {h.situacao === "marcado" && (
              <button className="principal" onClick={() => mudar(h, "confirmado", "Presença confirmada.")}>Confirmar</button>
            )}
            <Link className="botao" href={`/agendar?remarcar=${h.token}`}>Remarcar</Link>
            {cancelando === h.token ? (
              <button onClick={() => mudar(h, "cancelado", "Horário cancelado.")}>Confirmar cancelamento</button>
            ) : (
              <button onClick={() => setCancelando(h.token)}>Cancelar</button>
            )}
          </div>
        </div>
      ))}

      <Link href="/agendar" className="botao principal" style={{ width: "100%", marginTop: 12 }}>Marcar outro horário</Link>

      <h2>Privacidade</h2>
      <p className="suave"><small>Este aparelho guarda seu nome, telefone e as chaves dos seus horários, para você não precisar de senha.</small></p>
      {saindo ? (
        <button style={{ width: "100%" }} onClick={() => { esquecerEsteAparelho(); setSaindo(false); setMsg("Este aparelho esqueceu seus dados."); carregar(); }}>
          Confirmar: esquecer neste aparelho
        </button>
      ) : (
        <button style={{ width: "100%" }} onClick={() => setSaindo(true)}>Esquecer meus dados neste aparelho</button>
      )}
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
