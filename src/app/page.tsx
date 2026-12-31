import Link from "next/link";

export default function Inicio() {
  return (
    <>
      <header className="topo">
        <h1>Navalha</h1>
        <p className="suave">Barbearia e tradição</p>
      </header>

      <h2>Agende em 4 passos</h2>
      <ol className="suave">
        <li>Escolha o serviço</li>
        <li>Escolha o barbeiro, ou qualquer um</li>
        <li>Escolha o dia e o horário</li>
        <li>Informe nome e telefone. Sem senha.</li>
      </ol>
      <Link href="/agendar" className="botao principal" style={{ width: "100%" }}>
        Agendar agora
      </Link>

      <h2>Já marcou?</h2>
      <Link href="/meus-horarios" className="botao" style={{ width: "100%" }}>
        Ver, confirmar ou remarcar
      </Link>

      <p className="aviso" style={{ marginTop: 24 }}>
        <small>Versão de teste: os dados ficam só neste aparelho.</small>
      </p>
    </>
  );
}
