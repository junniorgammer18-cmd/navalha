"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Banner from "@/components/Banner";
import Icone from "@/components/Icone";
import { lerConfig, listarPromocoes, meusHorarios } from "@/lib/dados";
import { dataPorExtenso, estaAtivo, hoje } from "@/lib/regras";
import type { Config, MeuHorario, Promocao } from "@/lib/tipos";

export default function Inicio() {
  const [promos, setPromos] = useState<Promocao[]>([]);
  const [proximos, setProximos] = useState<MeuHorario[]>([]);
  const [config, setConfig] = useState<Config | null>(null);

  useEffect(() => {
    listarPromocoes().then(setPromos).catch(() => {});
    meusHorarios().then((l) => setProximos(l.filter((h) => estaAtivo(h.situacao) && h.dia >= hoje()))).catch(() => {});
    lerConfig().then(setConfig).catch(() => {});
  }, []);

  const faixa = promos.map((p) => `${p.nome}: ${p.desconto}% em ${p.servicoNome}`).join("  ✦  ");

  return (
    <>
      <Banner foto="salao" titulo="Tradição e estilo" alto>
        <span className="olho">CORTE · BARBA · CUIDADO</span>
        <span className="script">Tradição e estilo</span>
        <span className="grande">Barbearia</span>
      </Banner>

      {faixa && <div className="faixa"><span>{faixa}</span></div>}

      <div className="atalhos">
        <Link className="botao" href="/agendar"><Icone nome="agenda" />Agendar</Link>
        <Link className="botao" href="/catalogo"><Icone nome="tesoura" />Serviços</Link>
        <Link className="botao" href="/promocoes"><Icone nome="sacola" />Ofertas</Link>
      </div>

      <h2>Seus próximos horários</h2>
      {proximos.length === 0 ? (
        <div className="cartao">
          <div>Você não tem horário marcado neste aparelho.</div>
          <Link className="botao principal" href="/agendar">Agendar</Link>
        </div>
      ) : (
        proximos.slice(0, 3).map((h) => (
          <div key={h.token} className="cartao">
            <div>
              <b>{dataPorExtenso(h.dia)} às {h.hora}</b><br />
              {h.servicoNome} com {h.barbeiroNome}<br />
              <small>{h.situacao === "confirmado" ? "✓ Presença confirmada" : "Aguardando sua confirmação"}</small>
            </div>
            <Link className="botao" href="/meus-horarios">Ver</Link>
          </div>
        ))
      )}

      <h2>Clube Navalha</h2>
      <div className="cartao">
        <div><b>Junte selos a cada visita</b><br /><small>4 selos: sobrancelha · 7: barba · 10: corte grátis</small></div>
        <Link className="botao" href="/fidelidade">Meu progresso</Link>
      </div>

      {config?.whatsapp && (
        <>
          <h2>Fale com a gente</h2>
          <a className="botao largo" href={`https://wa.me/${config.whatsapp}`} target="_blank" rel="noopener noreferrer">
            Chamar no WhatsApp
          </a>
        </>
      )}
    </>
  );
}
