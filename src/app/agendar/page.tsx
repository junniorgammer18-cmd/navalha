"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Agendamento, Barbeiro, Servico } from "@/lib/tipos";
import { agendar, buscarCliente, listarAgenda, listarBarbeiros, listarServicos, lembrarTelefone, telefoneLembrado } from "@/lib/dados";
import { dataPorExtenso, escolherBarbeiro, gradeDoDia, hoje, reais, somarDias, telefoneValido } from "@/lib/regras";

function Agendar() {
  const router = useRouter();
  const remarcarId = useSearchParams().get("remarcar") ?? undefined;

  // Dados vindos da camada de dados
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([]);
  const [agenda, setAgenda] = useState<Agendamento[]>([]);

  // Escolhas do cliente, passo a passo
  const [servicoId, setServicoId] = useState<string | null>(null);
  const [barbeiroId, setBarbeiroId] = useState<string | null>(null); // null = qualquer um
  const [dia, setDia] = useState(hoje());
  const [hora, setHora] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Carrega tudo quando a tela abre
  useEffect(() => {
    (async () => {
      setServicos(await listarServicos());
      setBarbeiros(await listarBarbeiros());
      const todos = await listarAgenda();
      setAgenda(todos);
      const tel = telefoneLembrado();
      if (tel) {
        setTelefone(tel);
        const c = await buscarCliente(tel);
        if (c) { setNome(c.nome); setAceite(true); }
      }
      // Ao remarcar, já vem com o serviço e o barbeiro do horário antigo
      const antigo = todos.find((a) => a.id === remarcarId);
      if (antigo) { setServicoId(antigo.servicoId); setBarbeiroId(antigo.barbeiroId); }
    })();
  }, [remarcarId]);

  const servico = servicos.find((s) => s.id === servicoId) ?? null;
  const dias = useMemo(() => Array.from({ length: 14 }, (_, i) => somarDias(hoje(), i)), []);

  // Só mostra horários em que algum barbeiro (ou o escolhido) está livre
  const livres = servico
    ? gradeDoDia().filter((h) => escolherBarbeiro(agenda, servicos, barbeiros, barbeiroId, servico, dia, h, new Date(), remarcarId))
    : [];

  async function confirmar() {
    setErro("");
    if (!servico || !hora) return;
    if (nome.trim().length < 2) return setErro("Informe seu nome.");
    if (!telefoneValido(telefone)) return setErro("Informe o telefone com DDD, só números.");
    if (!aceite) return setErro("Marque o aceite para continuar.");
    setEnviando(true);
    try {
      await agendar({ servicoId: servico.id, barbeiroId, dia, hora, nome: nome.trim(), telefone, remarcarId });
      lembrarTelefone(telefone);
      router.push("/meus-horarios?marcado=1");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível agendar.");
      setAgenda(await listarAgenda());
      setHora(null);
      setEnviando(false);
    }
  }

  return (
    <>
      <h1>{remarcarId ? "Remarcar" : "Agendar"}</h1>

      <h2>1. Serviço</h2>
      {servicos.map((s) => (
        <button
          key={s.id}
          className={`cartao ${servicoId === s.id ? "escolhido" : ""}`}
          aria-pressed={servicoId === s.id}
          onClick={() => { setServicoId(s.id); setHora(null); }}
        >
          <span><b>{s.nome}</b><br /><small>{s.duracao} min</small></span>
          <b>{reais(s.preco)}</b>
        </button>
      ))}

      {servico && (
        <>
          <h2>2. Barbeiro</h2>
          <div className="linha">
            {[{ id: null, nome: "Qualquer um" }, ...barbeiros].map((b) => (
              <button
                key={b.id ?? "qualquer"}
                className={barbeiroId === b.id ? "escolhido" : ""}
                aria-pressed={barbeiroId === b.id}
                onClick={() => { setBarbeiroId(b.id); setHora(null); }}
              >
                {b.nome}
              </button>
            ))}
          </div>

          <h2>3. Dia e horário</h2>
          <div className="rolar">
            {dias.map((d) => {
              const data = new Date(d + "T12:00:00");
              return (
                <button key={d} className={`dia ${dia === d ? "escolhido" : ""}`} aria-pressed={dia === d} onClick={() => { setDia(d); setHora(null); }}>
                  <small>{data.toLocaleDateString("pt-BR", { weekday: "short" })}</small>
                  <b>{data.getDate()}</b>
                  <small>{data.toLocaleDateString("pt-BR", { month: "short" })}</small>
                </button>
              );
            })}
          </div>
          <p className="suave">{dataPorExtenso(dia)}</p>
          {livres.length ? (
            <div className="horarios">
              {livres.map((h) => (
                <button key={h} className={hora === h ? "escolhido" : ""} aria-pressed={hora === h} onClick={() => setHora(h)}>
                  {h}
                </button>
              ))}
            </div>
          ) : (
            <p className="aviso">Sem horários livres neste dia. Escolha outro dia.</p>
          )}
        </>
      )}

      {servico && hora && (
        <>
          <h2>4. Seus dados</h2>
          <label className="campo">Nome
            <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" />
          </label>
          <label className="campo">Telefone com DDD
            <input value={telefone} onChange={(e) => setTelefone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="11999998888" />
          </label>
          <label className="aceite">
            <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
            <small>Aceito que a barbearia guarde meu nome, telefone e histórico para o agendamento.</small>
          </label>
          <div className="aviso">
            {servico.nome}, {reais(servico.preco)}<br />
            {dataPorExtenso(dia)} às {hora}
          </div>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button className="principal" style={{ width: "100%", marginTop: 12 }} onClick={confirmar} disabled={enviando}>
            {enviando ? "Agendando..." : remarcarId ? "Confirmar novo horário" : "Confirmar agendamento"}
          </button>
        </>
      )}
    </>
  );
}

// O Next.js pede o Suspense quando a tela lê parâmetros do endereço (?remarcar=...)
export default function Pagina() {
  return (
    <Suspense>
      <Agendar />
    </Suspense>
  );
}
