"use client";
// Menu fixo embaixo. Muda quando a pessoa está na área do dono.

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icone from "./Icone";

const cliente = [
  { href: "/", nome: "Início", icone: "poste" },
  { href: "/agendar", nome: "Agendar", icone: "agenda" },
  { href: "/catalogo", nome: "Catálogo", icone: "tesoura" },
  { href: "/produtos", nome: "Produtos", icone: "sacola" },
  { href: "/promocoes", nome: "Promoções", icone: "navalha" },
  { href: "/ajustes", nome: "Ajustes", icone: "ajuste" },
];

const dono = [
  { href: "/dono", nome: "Painel", icone: "painel" },
  { href: "/dono/clientes", nome: "Clientes", icone: "pessoas" },
  { href: "/dono/catalogo", nome: "Catálogo", icone: "tesoura" },
  { href: "/dono/produtos", nome: "Produtos", icone: "sacola" },
  { href: "/dono/promocoes", nome: "Promoções", icone: "navalha" },
  { href: "/dono/ajustes", nome: "Ajustes", icone: "ajuste" },
];

export default function Menu() {
  const atual = usePathname();
  const itens = atual.startsWith("/dono") ? dono : cliente;
  return (
    <nav className="menu" aria-label="Menu principal">
      {itens.map((i) => (
        <Link key={i.href} href={i.href} aria-current={atual === i.href ? "page" : undefined}>
          <Icone nome={i.icone} />
          {i.nome}
        </Link>
      ))}
    </nav>
  );
}
