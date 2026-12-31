"use client";
// Catálogo do dono: serviços (criar, editar, excluir) e barbeiros com as fotos dos cortes.

import { useCallback, useEffect, useState } from "react";
import Icone, { iconeDoServico } from "@/components/Icone";
import Preco from "@/components/Preco";
import { useAcao } from "@/components/useAcao";
import { listarBarbeiros, listarFotos, listarServicos } from "@/lib/dados";
import {
  adicionarFotoCorte, excluirBarbeiro, excluirServico, removerFotoCorte, salvarBarbeiro, salvarServico,
} from "@/lib/dono";
import { reduzirFoto } from "@/lib/imagem";
import type { Barbeiro, FotoCorte, Servico } from "@/lib/tipos";

type Rascunho = { id: string | null; nome: string; descricao: string; preco: string; duracao: string };
const vazio: Rascunho = { id: null, nome: "", descricao: "", preco: "", duracao: "30" };

export default function CatalogoDono() {
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([]);
  const [fotos, setFotos] = useState<FotoCorte[]>([]);
  const [editando, setEditando] = useState<Rascunho | null>(null);
  const [novo, setNovo] = useState<Rascunho>(vazio);
  const [apagar, setApagar] = useState<string | null>(null);
  const [nomes, setNomes] = useState<Record<string, string>>({});
  const [novoBarbeiro, setNovoBarbeiro] = useState("");
  const [enviando, setEnviando] = useState("");

  const carregar = useCallback(async () => {
    const [s, b, f] = await Promise.all([listarServicos(), listarBarbeiros(), listarFotos()]);
    setServicos(s); setBarbeiros(b); setFotos(f);
    setNomes(Object.fromEntries(b.map((x) => [x.id, x.nome])));
  }, []);
  const { fazer, avisos, ocupado, setErro } = useAcao(carregar);
  useEffect(() => { carregar().catch((e) => setErro(e.message)); }, [carregar, setErro]);

  const salvar = (r: Rascunho, depois: () => void) =>
    fazer(() => salvarServico({ id: r.id, nome: r.nome, descricao: r.descricao, preco: Number(r.preco.replace(",", ".")), duracao: Number(r.duracao) }),
      r.id ? "Serviço atualizado." : "Serviço adicionado.").then((ok) => ok && depois());

  async function enviarFotos(barbeiro: Barbeiro, arquivos: FileList | null) {
    if (!arquivos?.length) return;
    setEnviando(barbeiro.id);
    await fazer(async () => {
      for (const a of Array.from(arquivos)) await adicionarFotoCorte(barbeiro.id, await reduzirFoto(a));
    }, `${arquivos.length} foto(s) adicionada(s) para ${barbeiro.nome}.`);
    setEnviando("");
  }

  const formulario = (r: Rascunho, mudar: (r: Rascunho) => void) => (
    <div className="form">
      <input value={r.nome} onChange={(e) => mudar({ ...r, nome: e.target.value })} placeholder="Nome do serviço" aria-label="Nome do serviço" maxLength={60} />
      <input value={r.descricao} onChange={(e) => mudar({ ...r, descricao: e.target.value })} placeholder="Descrição" aria-label="Descrição" maxLength={200} />
      <div className="linha">
        <input value={r.preco} onChange={(e) => mudar({ ...r, preco: e.target.value })} inputMode="decimal" placeholder="Preço (R$)" aria-label="Preço" />
        <select value={r.duracao} onChange={(e) => mudar({ ...r, duracao: e.target.value })} aria-label="Duração">
          {[30, 60, 90, 120].map((d) => <option key={d} value={d}>{d} min</option>)}
        </select>
      </div>
    </div>
  );

  return (
    <>
      <h2>Serviços</h2>
      {avisos}
      {servicos.map((s, i) => (
        editando?.id === s.id ? (
          <div key={s.id} className="cartao" style={{ display: "block" }}>
            {formulario(editando, setEditando)}
            <div className="linha" style={{ marginTop: 8 }}>
              <button className="principal" disabled={ocupado} onClick={() => salvar(editando, () => setEditando(null))}>Salvar</button>
              <button onClick={() => setEditando(null)}>Cancelar</button>
            </div>
          </div>
        ) : (
          <div key={s.id} className="cartao">
            <div className="item">
              <Icone nome={iconeDoServico(i)} className="icone" />
              <div>
                <b>{s.nome}</b><br /><small>{s.descricao}{s.descricao ? " · " : ""}{s.duracao} min</small><br />
                <Preco cheio={s.preco} final={s.precoFinal} desconto={s.desconto} />
              </div>
            </div>
            <div className="linha">
              {apagar === s.id ? (
                <>
                  <button disabled={ocupado} onClick={() => { setApagar(null); fazer(() => excluirServico(s.id), "Serviço excluído."); }}>Confirmar exclusão</button>
                  <button onClick={() => setApagar(null)}>Cancelar</button>
                </>
              ) : (
                <>
                  <button onClick={() => setEditando({ id: s.id, nome: s.nome, descricao: s.descricao, preco: String(s.preco), duracao: String(s.duracao) })}>Editar</button>
                  <button onClick={() => setApagar(s.id)}>Excluir</button>
                </>
              )}
            </div>
          </div>
        )
      ))}

      <h2>Adicionar serviço</h2>
      {formulario(novo, setNovo)}
      <button className="principal largo" style={{ marginTop: 8 }} disabled={ocupado} onClick={() => salvar(novo, () => setNovo(vazio))}>Adicionar serviço</button>

      <h2>Barbeiros e fotos dos cortes</h2>
      {barbeiros.map((b) => {
        const deles = fotos.filter((f) => f.barbeiroId === b.id);
        return (
          <section key={b.id} className="cartao" style={{ display: "block" }} aria-label={`Barbeiro ${b.nome}`}>
            <div className="linha">
              <input value={nomes[b.id] ?? ""} onChange={(e) => setNomes({ ...nomes, [b.id]: e.target.value })} aria-label="Nome do barbeiro" maxLength={40} style={{ flex: "1 1 50%" }} />
              <button disabled={ocupado} onClick={() => fazer(() => salvarBarbeiro(b.id, nomes[b.id] ?? ""), "Nome salvo.")}>Salvar nome</button>
            </div>
            {deles.length > 0 && (
              <div className="galeria" style={{ marginTop: 10 }}>
                {deles.map((f) => (
                  <figure key={f.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.url} alt={`Corte de ${b.nome}`} loading="lazy" />
                    {apagar === f.id ? (
                      <button disabled={ocupado} onClick={() => { setApagar(null); fazer(() => removerFotoCorte(f.id), "Foto removida."); }}>Confirmar</button>
                    ) : (
                      <button onClick={() => setApagar(f.id)}>Remover</button>
                    )}
                  </figure>
                ))}
              </div>
            )}
            <label className="enviar">
              {enviando === b.id ? "Enviando fotos..." : `Adicionar fotos de cortes de ${b.nome}`}
              <input type="file" accept="image/*" multiple disabled={Boolean(enviando)}
                onChange={(e) => { enviarFotos(b, e.target.files); e.target.value = ""; }} />
            </label>
            {apagar === b.id ? (
              <div className="linha">
                <button disabled={ocupado} onClick={() => { setApagar(null); fazer(() => excluirBarbeiro(b.id), "Barbeiro excluído."); }}>Confirmar exclusão de {b.nome}</button>
                <button onClick={() => setApagar(null)}>Cancelar</button>
              </div>
            ) : (
              <button className="largo" onClick={() => setApagar(b.id)}>Excluir barbeiro</button>
            )}
          </section>
        );
      })}

      <h2>Novo barbeiro</h2>
      <div className="linha">
        <input value={novoBarbeiro} onChange={(e) => setNovoBarbeiro(e.target.value)} placeholder="Nome do barbeiro" aria-label="Nome do novo barbeiro" maxLength={40} style={{ flex: "1 1 50%" }} />
        <button className="principal" disabled={ocupado} onClick={() => fazer(() => salvarBarbeiro(null, novoBarbeiro), "Barbeiro adicionado.").then((ok) => ok && setNovoBarbeiro(""))}>Adicionar</button>
      </div>
    </>
  );
}
