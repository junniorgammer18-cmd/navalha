"use client";
// Promoções: criar, pausar, editar e excluir. O desconto já entra no preço do agendamento.

import { useCallback, useEffect, useState } from "react";
import { useAcao } from "@/components/useAcao";
import { listarServicos } from "@/lib/dados";
import { excluirPromocao, promocoes as listar, salvarPromocao } from "@/lib/dono";
import type { Promocao, Servico } from "@/lib/tipos";

type Rascunho = { id: string | null; nome: string; servicoId: string; desconto: string; ativa: boolean };

export default function PromocoesDono() {
  const [lista, setLista] = useState<Promocao[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [r, setR] = useState<Rascunho>({ id: null, nome: "", servicoId: "", desconto: "", ativa: true });
  const [apagar, setApagar] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const s = await listarServicos();
    setServicos(s);
    setR((x) => (x.servicoId ? x : { ...x, servicoId: s[0]?.id ?? "" }));
    setLista(await listar());
  }, []);
  const { fazer, avisos, ocupado, setErro } = useAcao(carregar);
  useEffect(() => { carregar().catch((e) => setErro(e.message)); }, [carregar, setErro]);

  const limpar = () => setR({ id: null, nome: "", servicoId: servicos[0]?.id ?? "", desconto: "", ativa: true });
  const guardar = (p: Rascunho, texto: string) =>
    fazer(() => salvarPromocao({ id: p.id, nome: p.nome, servicoId: p.servicoId, desconto: Number(p.desconto), ativa: p.ativa }), texto);

  return (
    <>
      <h2>Promoções</h2>
      {avisos}
      {lista.length === 0 && <p className="suave">Nenhuma promoção.</p>}
      {lista.map((p) => (
        <div key={p.id} className="cartao">
          <div><b>{p.nome}</b><br />{p.desconto}% em {p.servicoNome}<br /><small>{p.ativa ? "Ativa: aparece para os clientes" : "Pausada"}</small></div>
          <div className="linha">
            <button className={p.ativa ? "on" : ""} disabled={ocupado}
              onClick={() => guardar({ id: p.id, nome: p.nome, servicoId: p.servicoId, desconto: String(p.desconto), ativa: !p.ativa }, p.ativa ? "Promoção pausada." : "Promoção ativada.")}>
              {p.ativa ? "Ativa" : "Pausada"}
            </button>
            <button onClick={() => setR({ id: p.id, nome: p.nome, servicoId: p.servicoId, desconto: String(p.desconto), ativa: Boolean(p.ativa) })}>Editar</button>
            {apagar === p.id ? (
              <button disabled={ocupado} onClick={() => { setApagar(null); fazer(() => excluirPromocao(p.id), "Promoção excluída."); }}>Confirmar exclusão</button>
            ) : (
              <button onClick={() => setApagar(p.id)}>Excluir</button>
            )}
          </div>
        </div>
      ))}

      <h2>{r.id ? "Editar promoção" : "Criar promoção"}</h2>
      <div className="form">
        <input value={r.nome} onChange={(e) => setR({ ...r, nome: e.target.value })} placeholder="Nome da promoção" aria-label="Nome da promoção" maxLength={60} />
        <div className="linha">
          <select value={r.servicoId} onChange={(e) => setR({ ...r, servicoId: e.target.value })} aria-label="Serviço">
            {servicos.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select>
          <input value={r.desconto} onChange={(e) => setR({ ...r, desconto: e.target.value })} inputMode="numeric" placeholder="Desconto %" aria-label="Desconto em porcentagem" />
        </div>
        <button className="principal largo" disabled={ocupado} onClick={() => guardar(r, r.id ? "Promoção atualizada." : "Promoção criada.").then((ok) => ok && limpar())}>
          {r.id ? "Salvar" : "Criar"}
        </button>
        {r.id && <button className="largo" onClick={limpar}>Cancelar edição</button>}
      </div>
    </>
  );
}
