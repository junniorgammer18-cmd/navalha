"use client";
// Painel do dia: o que falta atender, o que já foi feito, faturamento e histórico.

import { useCallback, useEffect, useState } from "react";
import { useAcao } from "@/components/useAcao";
import { listarServicos } from "@/lib/dados";
import { cancelarHorario, concluir, historico, linkWhats, marcarFalta, painel, registrarAvulso, type ItemPainel } from "@/lib/dono";
import { dataPorExtenso, hoje, reais } from "@/lib/regras";
import type { Servico } from "@/lib/tipos";

const dataCurta = (d: string) => d.split("-").reverse().join("/");

export default function Painel() {
  const [dia, setDia] = useState(hoje());
  const [itens, setItens] = useState<ItemPainel[] | null>(null);
  const [hist, setHist] = useState<{ dia: string; servicos: number; cortes: number; faturado: number }[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [avulso, setAvulso] = useState("");
  const [cancelando, setCancelando] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setItens(await painel(dia));
    setHist(await historico());
  }, [dia]);
  const { fazer, avisos, ocupado, setErro } = useAcao(carregar);

  useEffect(() => { carregar().catch((e) => setErro(e.message)); }, [carregar, setErro]);
  useEffect(() => {
    listarServicos().then((l) => { setServicos(l); setAvulso(l[0]?.id ?? ""); }).catch(() => {});
  }, []);

  const pendentes = (itens ?? []).filter((i) => i.situacao === "marcado" || i.situacao === "confirmado");
  const feitos = (itens ?? []).filter((i) => i.situacao === "concluido");
  const faltas = (itens ?? []).filter((i) => i.situacao === "faltou");
  const porServico = feitos.reduce<Record<string, number>>((t, f) => ({ ...t, [f.servico]: (t[f.servico] ?? 0) + 1 }), {});
  const ehHoje = dia === hoje();

  return (
    <>
      <h2>Painel do dia</h2>
      <label className="campo">Dia
        <input type="date" value={dia} onChange={(e) => setDia(e.target.value || hoje())} />
      </label>
      <p className="suave">{dataPorExtenso(dia)}</p>
      {avisos}

      <div className="kpis">
        <div className="kpi"><b>{feitos.length}</b><span>Serviços feitos</span></div>
        <div className="kpi"><b>{pendentes.length}</b><span>A atender</span></div>
        <div className="kpi"><b>{reais(feitos.reduce((t, f) => t + f.preco, 0))}</b><span>Faturado</span></div>
      </div>

      <h2>A atender</h2>
      {!itens && <p className="suave">Carregando...</p>}
      {itens && pendentes.length === 0 && <p className="suave">Nenhum horário a atender neste dia.</p>}
      {pendentes.map((i) => (
        <div key={i.id} className="cartao">
          <div className="item">
            <b className="hora">{i.hora}</b>
            <div>
              <b>{i.cliente}</b><br />
              <small>{i.servico} · {i.barbeiro} · {reais(i.preco)}</small><br />
              <small>{i.situacao === "confirmado" ? "✓ Presença confirmada" : "Ainda não confirmou"}</small>
            </div>
          </div>
          <div className="linha">
            <button className="principal" disabled={ocupado} onClick={() => fazer(() => concluir(i.id), `${i.cliente}: atendimento concluído e selo adicionado.`)}>Concluir</button>
            {i.telefone && (
              <a className="botao" target="_blank" rel="noopener noreferrer"
                href={linkWhats(i.telefone, `Olá, ${i.cliente}! Lembrete do seu horário na Navalha: ${dataCurta(dia)} às ${i.hora} (${i.servico}).`)}>
                Lembrete
              </a>
            )}
            <button disabled={ocupado} onClick={() => fazer(() => marcarFalta(i.id), `Falta registrada para ${i.cliente}.`)}>Faltou</button>
            {cancelando === i.id ? (
              <button disabled={ocupado} onClick={() => { setCancelando(null); fazer(() => cancelarHorario(i.id), "Horário cancelado."); }}>Confirmar cancelamento</button>
            ) : (
              <button onClick={() => setCancelando(i.id)}>Cancelar</button>
            )}
          </div>
        </div>
      ))}

      <h2>Concluídos</h2>
      {feitos.length === 0 && <p className="suave">Nenhum serviço concluído neste dia.</p>}
      {feitos.map((f) => (
        <div key={f.id} className="lin">
          <b className="hora">✓</b>
          <div><b>{f.cliente}</b><small>{f.servico}{f.barbeiro ? ` · ${f.barbeiro}` : ""}</small></div>
          <b>{reais(f.preco)}</b>
        </div>
      ))}

      {faltas.length > 0 && (
        <>
          <h2>Faltas</h2>
          {faltas.map((f) => (
            <div key={f.id} className="lin"><b className="hora">{f.hora}</b><div><b>{f.cliente}</b><small>{f.servico}</small></div></div>
          ))}
        </>
      )}

      {Object.keys(porServico).length > 0 && (
        <>
          <h2>Por serviço</h2>
          {Object.entries(porServico).map(([n, q]) => (
            <div key={n} className="lin"><div><b>{n}</b></div><b>{q}</b></div>
          ))}
        </>
      )}

      {ehHoje && (
        <>
          <h2>Sem agendamento</h2>
          <p className="suave"><small>Cliente que chegou na hora: registre para entrar no faturamento.</small></p>
          <div className="linha">
            <select value={avulso} onChange={(e) => setAvulso(e.target.value)} aria-label="Serviço" style={{ flex: "1 1 55%" }}>
              {servicos.map((s) => <option key={s.id} value={s.id}>{s.nome}, {reais(s.precoFinal)}</option>)}
            </select>
            <button disabled={ocupado || !avulso} onClick={() => fazer(() => registrarAvulso(avulso), "Atendimento registrado.")}>Registrar</button>
          </div>
        </>
      )}

      <h2>Histórico</h2>
      {hist.filter((h) => h.dia !== dia).length === 0 && <p className="suave">Ainda não há outros dias com serviços concluídos.</p>}
      {hist.filter((h) => h.dia !== dia).slice(0, 30).map((h) => (
        <div key={h.dia} className="lin">
          <div><b>{dataCurta(h.dia)}</b><small>{h.cortes} corte(s), {h.servicos} serviço(s)</small></div>
          <b>{reais(h.faturado)}</b>
          <button onClick={() => { setDia(h.dia); window.scrollTo(0, 0); }}>Ver</button>
        </div>
      ))}
      {!ehHoje && <button className="largo" onClick={() => setDia(hoje())}>Voltar para hoje</button>}
    </>
  );
}
