"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Banner from "@/components/Banner";
import { listarPromocoes, listarServicos } from "@/lib/dados";
import { reais } from "@/lib/regras";
import type { Promocao, Servico } from "@/lib/tipos";

export default function Promocoes() {
  const [promos, setPromos] = useState<Promocao[] | null>(null);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [erro, setErro] = useState("");

  useEffect(() => {
    listarPromocoes().then(setPromos).catch((e) => setErro(e.message));
    listarServicos().then(setServicos).catch(() => {});
  }, []);

  return (
    <>
      <Banner foto="navalha" titulo="Ofertas da semana" alto />
      {erro && <p className="erro" role="alert">{erro}</p>}
      <h2>Promoções</h2>
      {!promos && !erro && <p className="suave">Carregando...</p>}
      {promos?.length === 0 && <p className="suave">Sem promoções no momento.</p>}
      {promos?.map((p) => {
        const s = servicos.find((x) => x.id === p.servicoId);
        return (
          <div key={p.id} className="cartao">
            <div>
              <b>{p.nome}</b><br />
              {p.desconto}% em {p.servicoNome}
              {s && <><br /><span className="riscado">{reais(s.preco)}</span> <b className="destaque">{reais(s.precoFinal)}</b></>}
            </div>
            <Link className="botao principal" href={`/agendar?servico=${p.servicoId}`}>Agendar</Link>
          </div>
        );
      })}
    </>
  );
}
