"use client";
// Mantém o tema automático em dia: troca para o escuro às 18h e para o claro às 6h.

import { useEffect } from "react";
import { aplicarTema } from "@/lib/tema";

export default function TemaAuto() {
  useEffect(() => {
    aplicarTema();
    const t = setInterval(() => aplicarTema(), 60000);
    const voltar = () => aplicarTema();
    document.addEventListener("visibilitychange", voltar);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", voltar); };
  }, []);
  return null;
}
