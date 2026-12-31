"use client";
// "use client" = este pedaço roda no celular do cliente, porque precisa saber a página atual.

import Link from "next/link";
import { usePathname } from "next/navigation";

const itens = [
  { href: "/", nome: "Início", icone: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" },
  { href: "/agendar", nome: "Agendar", icone: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5" },
  { href: "/meus-horarios", nome: "Meus horários", icone: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" },
];

export default function Menu() {
  const atual = usePathname();
  return (
    <nav aria-label="Menu principal">
      {itens.map((i) => (
        <Link key={i.href} href={i.href} aria-current={atual === i.href ? "page" : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={i.icone} />
          </svg>
          {i.nome}
        </Link>
      ))}
    </nav>
  );
}
