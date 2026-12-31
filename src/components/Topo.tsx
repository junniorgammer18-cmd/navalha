"use client";
// O topo de todas as telas: foto do salão, ferramentas em neon azul e o letreiro "Navalha"
// com uma navalha no lugar do L.

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icone from "./Icone";

export default function Topo() {
  const dono = usePathname().startsWith("/dono");
  return (
    <header className="topo">
      <div className="arte" aria-hidden="true">
        <Icone nome="poste" />
        <Icone nome="tesoura" className="grande" />
        <Icone nome="maquina" />
        <Icone nome="navalha" />
        <Icone nome="pente" />
      </div>
      <h1 aria-label="Navalha">
        <Link href={dono ? "/dono" : "/"}>
          <span aria-hidden="true">
            Nava
            <svg className="lamina" viewBox="0 0 22 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 40V8q0-6 6-6h5v32l-5 6z" />
              <path d="M10 40v5" />
              <circle cx="10" cy="47" r="2.5" />
              <path d="M10 50q-2 8 3 11t7-1" />
            </svg>
            ha
          </span>
        </Link>
      </h1>
      <small>Barbearia e tradição</small>
      {dono && <div><span className="selo-dono">Área do dono</span></div>}
      <div className="acoes">
        {dono ? (
          <Link className="botao" href="/">Ver como cliente</Link>
        ) : (
          <>
            <Link className="botao" href="/fidelidade">★ Fidelidade</Link>
            <Link className="botao" href="/meus-horarios">Meus horários</Link>
          </>
        )}
      </div>
    </header>
  );
}
