"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Banner from "@/components/Banner";
import EntrarCliente from "@/components/EntrarCliente";
import { chaveCliente, eu } from "@/lib/dados";
import { nivel, PREMIOS, type EuCliente } from "@/lib/tipos";

export default function Fidelidade() {
  const [cliente, setCliente] = useState<EuCliente | null>(null);
  const [semCadastro, setSemCadastro] = useState(false);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    if (!chaveCliente()) return setSemCadastro(true);
    setSemCadastro(false);
    try { setCliente(await eu()); } catch (e) { setErro(e instanceof Error ? e.message : "Erro ao carregar."); }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  return (
    <>
      <Banner foto="quadros" titulo="Clube Navalha" />
      {semCadastro && <EntrarCliente motivo="Para ver seus selos, informe seus dados." aoEntrar={carregar} />}
      {erro && <p className="erro" role="alert">{erro}</p>}

      {cliente && (
        <>
          <h2>Meu progresso</h2>
          <div className="cartao">
            <div>
              <b>{cliente.nome}</b>, nível {nivel(cliente.visitas)}<br />
              <span className="selos" aria-label={`${Math.min(cliente.selos, 10)} de 10 selos`}>
                {"✂".repeat(Math.min(cliente.selos, 10))}{"○".repeat(Math.max(0, 10 - cliente.selos))}
              </span><br />
              <small>{cliente.visitas} visita(s) no total</small>
            </div>
          </div>

          <h2>Meus benefícios</h2>
          {PREMIOS.map(([marco, nome]) => (
            <div key={marco} className="lin">
              <b className="hora">{marco}</b>
              <div>
                <b>{nome}</b>
                <small>
                  {cliente.premiosUsados.includes(marco)
                    ? "✓ Já usado"
                    : cliente.selos >= marco
                      ? "Liberado! Peça na barbearia."
                      : `Faltam ${marco - cliente.selos} selo(s)`}
                </small>
              </div>
              {cliente.selos >= marco && !cliente.premiosUsados.includes(marco) && <span className="destaque">✓</span>}
            </div>
          ))}
        </>
      )}

      <h2>Como funciona</h2>
      <p className="suave">
        Cada atendimento concluído vale 1 selo. Indicar um amigo pode valer 1 selo extra, a critério da barbearia.
        Com 10 selos você ganha um corte e o cartão recomeça. Níveis: Prata com 10 visitas, Ouro com 25.
      </p>
      <Link className="botao principal largo" href="/agendar">Agendar e ganhar selo</Link>
    </>
  );
}
