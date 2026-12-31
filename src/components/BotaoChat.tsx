"use client";
// Botão redondo do chat, no canto de baixo. No dono, leva às conversas.

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icone from "./Icone";

export default function BotaoChat() {
  const atual = usePathname();
  const dono = atual.startsWith("/dono");
  const destino = dono ? "/dono/chat" : "/chat";
  if (atual === destino) return null;
  return (
    <Link href={destino} className="botao botao-chat" aria-label={dono ? "Conversas com clientes" : "Falar com a barbearia"}>
      <Icone nome="chat" />
    </Link>
  );
}
