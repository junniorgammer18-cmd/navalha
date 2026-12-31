"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import EntrarCliente from "@/components/EntrarCliente";
import {
  chaveCliente, enviarMensagem, lerConfig, listarBarbeiros, listarOcupacoes, listarPromocoes, listarServicos, minhasMensagens,
} from "@/lib/dados";
import { algumLivre, gradeDoDia, hoje, reais } from "@/lib/regras";
import type { Config, Mensagem } from "@/lib/tipos";

// Informações rápidas: respondidas na hora pelo próprio app, sem passar pela barbearia
const ATALHOS = ["Horários de hoje", "Valores", "Promoções", "Catálogo"] as const;

async function informacao(q: (typeof ATALHOS)[number]): Promise<string> {
  if (q === "Horários de hoje") {
    const [servicos, barbeiros, ocupacoes] = await Promise.all([listarServicos(), listarBarbeiros(), listarOcupacoes(hoje())]);
    const curto = Math.min(...servicos.map((s) => s.duracao));
    const livres = gradeDoDia().filter((h) => algumLivre(ocupacoes, barbeiros, null, curto, hoje(), h));
    return livres.length ? `Livres hoje: ${livres.join(", ")}.\nPara marcar, abra Agendar.` : "Hoje não há mais horários livres.";
  }
  if (q === "Valores" || q === "Catálogo") {
    const servicos = await listarServicos();
    return servicos.map((s) => (q === "Valores" ? `${s.nome}: ${reais(s.precoFinal)}` : `${s.nome}: ${s.descricao || `${s.duracao} min`}`)).join("\n");
  }
  const promos = await listarPromocoes();
  return promos.map((p) => `${p.nome}: ${p.desconto}% em ${p.servicoNome}`).join("\n") || "Sem promoções no momento.";
}

const horaDe = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function Chat() {
  const [temChave, setTemChave] = useState<boolean | null>(null);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [infos, setInfos] = useState<{ q: string; r: string }[]>([]);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [config, setConfig] = useState<Config | null>(null);
  const fim = useRef<HTMLDivElement>(null);

  const carregar = useCallback(async () => {
    const tem = Boolean(chaveCliente());
    setTemChave(tem);
    if (tem) { try { setMensagens(await minhasMensagens()); } catch (e) { setErro(e instanceof Error ? e.message : "Erro."); } }
  }, []);

  // Busca mensagens novas a cada 10 segundos
  useEffect(() => {
    carregar();
    lerConfig().then(setConfig).catch(() => {});
    const t = setInterval(carregar, 10000);
    return () => clearInterval(t);
  }, [carregar]);

  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [mensagens.length, infos.length]);

  async function enviar() {
    const t = texto.trim();
    if (!t) return;
    setErro("");
    try { await enviarMensagem(t); setTexto(""); carregar(); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível enviar."); }
  }

  if (temChave === false) return <EntrarCliente motivo="Para conversar com a barbearia, informe seus dados." aoEntrar={carregar} />;

  return (
    <>
      <h2>Fale com a barbearia</h2>
      <div className="bolha">Olá! Mande sua mensagem. A barbearia responde por aqui.</div>
      {mensagens.map((m, i) => (
        <div key={i} className={`bolha ${m.de === "cliente" ? "minha" : ""}`}>
          {m.texto}<span className="meta">{m.de === "cliente" ? "Você" : "Barbearia"} · {horaDe(m.criadoEm)}</span>
        </div>
      ))}
      {infos.map((x, i) => (
        <div key={`i${i}`} className="bolha info">
          <b>{x.q}</b>{"\n"}{x.r}<span className="meta">Informação do app</span>
        </div>
      ))}
      <div ref={fim} />

      <div className="chips" aria-label="Informações rápidas">
        {ATALHOS.map((q) => (
          <button key={q} onClick={async () => {
            try { const r = await informacao(q); setInfos((l) => [...l, { q, r }].slice(-4)); }
            catch (e) { setErro(e instanceof Error ? e.message : "Erro."); }
          }}>{q}</button>
        ))}
      </div>

      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="linha">
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") enviar(); }}
          placeholder="Escreva sua mensagem"
          aria-label="Mensagem"
          maxLength={1000}
          style={{ flex: "1 1 60%" }}
        />
        <button className="principal" onClick={enviar}>Enviar</button>
      </div>
      {config?.whatsapp && (
        <p><a href={`https://wa.me/${config.whatsapp}`} target="_blank" rel="noopener noreferrer">Prefere o WhatsApp? Chamar no WhatsApp</a></p>
      )}
    </>
  );
}
