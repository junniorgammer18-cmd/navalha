"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Barbeiro, MeuHorario, Ocupacao, Servico } from "@/lib/tipos";
import Preco from "@/components/Preco";
import Banner from "@/components/Banner";
import { agendar, clienteLembrado, listarBarbeiros, listarOcupacoes, listarServicos, meusHorarios } from "@/lib/dados";
import { algumLivre, dataPorExtenso, gradeDoDia, hoje, paraMinutos, reais, somarDias, telefoneValido } from "@/lib/regras";
import { iconeDoServico } from "@/components/Icone";
import Icone from "@/components/Icone";

function Agendar() {
  const router = useRouter();
  const parametros = useSearchParams();
  const remarcarToken = parametros.get("remarcar") ?? undefined;
  // Vindo do catálogo ou das promoções, o serviço ou o barbeiro já chegam escolhidos
  const servicoPedido = parametros.get("servico");
  const barbeiroPedido = parametros.get("barbeiro");

  // Dados vindos do servidor
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([]);
  // Guarda junto o dia a que as ocupações se referem, para nunca misturar dias
  const [agenda, setAgenda] = useState<{ dia: string; lista: Ocupacao[] } | null>(null);
  const [antigo, setAntigo] = useState<MeuHorario | null>(null);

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

  // Carrega serviços e barbeiros quando a tela abre
  useEffect(() => {
    (async () => {
      try {
        const lista = await listarServicos();
        setServicos(lista);
        setBarbeiros(await listarBarbeiros());
        if (servicoPedido && lista.some((s) => s.id === servicoPedido)) setServicoId(servicoPedido);
        if (barbeiroPedido) setBarbeiroId(barbeiroPedido);
        const eu = clienteLembrado();
        if (eu) { setNome(eu.nome); setTelefone(eu.telefone); setAceite(true); }
        // Ao remarcar, já vem com o serviço e o barbeiro do horário antigo
        if (remarcarToken) {
          const velho = (await meusHorarios()).find((h) => h.token === remarcarToken) ?? null;
          setAntigo(velho);
          if (velho) { setServicoId(velho.servicoId); setBarbeiroId(velho.barbeiroId); setDia(velho.dia < hoje() ? hoje() : velho.dia); }
        }
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Erro ao carregar.");
      }
    })();
  }, [remarcarToken, servicoPedido, barbeiroPedido]);

  // Busca os horários ocupados sempre que o dia muda
  useEffect(() => {
    let atual = true;
    listarOcupacoes(dia)
      .then((lista) => atual && setAgenda({ dia, lista }))
      .catch((e) => atual && setErro(e.message));
    return () => { atual = false; };
  }, [dia]);

  const ocupacoes = agenda?.dia === dia ? agenda.lista : null;
  const servico = servicos.find((s) => s.id === servicoId) ?? null;
  const dias = useMemo(() => Array.from({ length: 14 }, (_, i) => somarDias(hoje(), i)), []);

  // O horário antigo não conta como ocupado na hora de remarcar
  const ignorar =
    antigo && antigo.dia === dia
      ? { barbeiroId: antigo.barbeiroId, inicio: paraMinutos(antigo.hora), fim: paraMinutos(antigo.hora) + antigo.duracao }
      : undefined;

  const livres =
    servico && ocupacoes
      ? gradeDoDia().filter((h) => algumLivre(ocupacoes, barbeiros, barbeiroId, servico.duracao, dia, h, new Date(), ignorar))
      : [];

  async function confirmar() {
    setErro("");
    if (!servico || !hora) return;
    if (nome.trim().length < 2) return setErro("Informe seu nome.");
    if (!telefoneValido(telefone)) return setErro("Informe o telefone com DDD, só números.");
    if (!aceite) return setErro("Marque o aceite para continuar.");
    setEnviando(true);
    try {
      await agendar({ servicoId: servico.id, barbeiroId, dia, hora, nome: nome.trim(), telefone, remarcarToken });
      router.push("/meus-horarios?marcado=1");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível agendar.");
      const lista = await listarOcupacoes(dia).catch(() => null);
      if (lista) setAgenda({ dia, lista });
      setHora(null);
      setEnviando(false);
    }
  }

  return (
    <>
      <Banner foto="quadros" titulo={remarcarToken ? "Remarcar horário" : "Marque seu horário"} />
      <p className="suave" style={{ textAlign: "center" }}>4 passos, sem senha.</p>
      {antigo && (
        <p className="aviso">Horário atual: {dataPorExtenso(antigo.dia)} às {antigo.hora}. Escolha o novo.</p>
      )}

      <h2>1. Serviço</h2>
      {!servicos.length && !erro && <p className="suave">Carregando...</p>}
      {servicos.map((s) => (
        <button
          key={s.id}
          className={`cartao ${servicoId === s.id ? "escolhido" : ""}`}
          aria-pressed={servicoId === s.id}
          onClick={() => { setServicoId(s.id); setHora(null); }}
        >
          <span className="item">
            <Icone nome={iconeDoServico(servicos.indexOf(s))} className="icone" />
            <span><b>{s.nome}</b><br /><small>{s.descricao ? `${s.descricao} · ` : ""}{s.duracao} min</small></span>
          </span>
          <Preco cheio={s.preco} final={s.precoFinal} desconto={s.desconto} />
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
          {!ocupacoes ? (
            <p className="suave">Buscando horários...</p>
          ) : livres.length ? (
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
            <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={80} />
          </label>
          <label className="campo">Telefone com DDD
            <input value={telefone} onChange={(e) => setTelefone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="11999998888" />
          </label>
          <label className="aceite">
            <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
            <small>Aceito que a barbearia guarde meu nome, telefone e histórico para o agendamento.</small>
          </label>
          <div className="aviso">
            {servico.nome}, {reais(servico.precoFinal)}<br />
            {dataPorExtenso(dia)} às {hora}
          </div>
        </>
      )}

      {erro && <p className="erro" role="alert">{erro}</p>}

      {servico && hora && (
        <button className="principal largo" style={{ marginTop: 12 }} onClick={confirmar} disabled={enviando}>
          {enviando ? "Agendando..." : remarcarToken ? "Confirmar novo horário" : "Confirmar agendamento"}
        </button>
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
