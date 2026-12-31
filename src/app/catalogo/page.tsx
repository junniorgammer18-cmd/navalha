"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Banner from "@/components/Banner";
import Icone, { iconeDoServico } from "@/components/Icone";
import Preco from "@/components/Preco";
import { listarBarbeiros, listarFotos, listarServicos } from "@/lib/dados";
import type { Barbeiro, FotoCorte, Servico } from "@/lib/tipos";

export default function Catalogo() {
  const [servicos, setServicos] = useState<Servico[] | null>(null);
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([]);
  const [fotos, setFotos] = useState<FotoCorte[]>([]);
  const [erro, setErro] = useState("");

  useEffect(() => {
    listarServicos().then(setServicos).catch((e) => setErro(e.message));
    listarBarbeiros().then(setBarbeiros).catch(() => {});
    listarFotos().then(setFotos).catch(() => {});
  }, []);

  return (
    <>
      <Banner foto="quadros" titulo="Nossos serviços" />
      {erro && <p className="erro" role="alert">{erro}</p>}

      <h2>Cortes, barba e sobrancelha</h2>
      {!servicos && !erro && <p className="suave">Carregando...</p>}
      {servicos?.map((s, i) => (
        <div key={s.id} className="cartao">
          <div className="item">
            <Icone nome={iconeDoServico(i)} className="icone" />
            <div>
              <b>{s.nome}</b><br />
              <small>{s.descricao}{s.descricao ? " · " : ""}{s.duracao} min</small><br />
              <Preco cheio={s.preco} final={s.precoFinal} desconto={s.desconto} />
            </div>
          </div>
          <Link className="botao" href={`/agendar?servico=${s.id}`}>Agendar</Link>
        </div>
      ))}

      <h2>Nossos barbeiros</h2>
      {barbeiros.map((b) => {
        const deles = fotos.filter((f) => f.barbeiroId === b.id);
        return (
          <section key={b.id} aria-label={`Cortes de ${b.nome}`}>
            <h2 style={{ borderBottom: "2px solid var(--ouro)", paddingBottom: 6 }}>{b.nome}</h2>
            {deles.length ? (
              <div className="galeria">
                {deles.map((f) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <figure key={f.id}><img src={f.url} alt={`Corte feito por ${b.nome}`} loading="lazy" /></figure>
                ))}
              </div>
            ) : (
              <p className="suave">Ainda não há fotos dos cortes.</p>
            )}
            <Link className="botao principal largo" style={{ marginTop: 10 }} href={`/agendar?barbeiro=${b.id}`}>
              Agendar com {b.nome}
            </Link>
          </section>
        );
      })}
    </>
  );
}
