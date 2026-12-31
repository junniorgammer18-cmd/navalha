"use client";
// Ajudante das telas: executa uma ação no banco, mostra a mensagem de sucesso ou de erro
// e recarrega a tela.

import { useCallback, useState } from "react";

export function useAcao(recarregar: () => unknown) {
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const fazer = useCallback(
    async (acao: () => Promise<unknown>, sucesso: string) => {
      setMsg(""); setErro(""); setOcupado(true);
      try {
        await acao();
        setMsg(sucesso);
        await recarregar();
        return true;
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Não foi possível.");
        return false;
      } finally {
        setOcupado(false);
        // Leva a pessoa até a mensagem, que fica no alto da tela
        setTimeout(() => document.querySelector("main [role=status], main [role=alert]")?.scrollIntoView({ block: "center", behavior: "smooth" }), 50);
      }
    },
    [recarregar],
  );

  const avisos = (
    <>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </>
  );

  return { fazer, avisos, ocupado, setErro };
}
