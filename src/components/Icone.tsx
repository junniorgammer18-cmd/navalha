// Os desenhos do Navalha: tesoura, máquina, navalha, pente, poste de barbearia e outros.
// Usar assim: <Icone nome="tesoura" />

const desenhos: Record<string, React.ReactNode> = {
  tesoura: (
    <>
      <circle cx="12" cy="36" r="7" /><circle cx="36" cy="36" r="7" />
      <path d="M16 30 36 4M32 30 12 4" /><circle cx="24" cy="20" r="1.5" />
    </>
  ),
  maquina: (
    <>
      <path d="M15 14h18l-2 27a4 4 0 0 1-4 3h-6a4 4 0 0 1-4-3zM14 14v-4h20v4M16 10V5M21 10V5M27 10V5M32 10V5" />
      <rect x="21" y="22" width="6" height="11" rx="3" />
    </>
  ),
  navalha: (
    <>
      <path d="M5 12h28l5 9H10a5 5 0 0 1-5-5zM34 20l8 6M42 26 14 40a4 4 0 0 1-4-7l24-11" />
      <circle cx="37" cy="24" r="1" />
    </>
  ),
  pente: (
    <>
      <rect x="4" y="14" width="40" height="8" rx="3" />
      <path d="M8 22v13M13 22v13M18 22v13M23 22v13M28 22v9M33 22v9M38 22v9" />
    </>
  ),
  poste: (
    <>
      <rect x="17" y="10" width="14" height="28" />
      <path d="M17 20 31 12M17 29l14-9M17 38l14-9M14 10h20M14 38h20M20 10a4 4 0 0 1 8 0M20 38a4 4 0 0 0 8 0" />
    </>
  ),
  agenda: (
    <>
      <rect x="7" y="10" width="34" height="32" rx="5" /><path d="M7 20h34M16 5v10M32 5v10" />
    </>
  ),
  sacola: <path d="M10 16h28l3 27H7zM17 20v-7a7 7 0 0 1 14 0v7" />,
  ajuste: (
    <>
      <circle cx="24" cy="24" r="7" /><circle cx="24" cy="24" r="14" />
      <path d="M24 4v6M24 38v6M4 24h6M38 24h6M10 10l4 4M34 34l4 4M38 10l-4 4M14 34l-4 4" />
    </>
  ),
  chat: <path d="M6 10h36v24H22l-11 8v-8H6z" />,
  estrela: <path d="M24 5l5.6 12.2 13.4 1.4-10 9 2.9 13.2L24 34l-11.9 6.8L15 27.6l-10-9 13.4-1.4z" />,
  pessoas: (
    <>
      <circle cx="18" cy="16" r="7" /><path d="M5 41c0-8 6-13 13-13s13 5 13 13" />
      <circle cx="34" cy="18" r="5" /><path d="M33 28c6 0 10 4 10 11" />
    </>
  ),
  painel: (
    <>
      <rect x="6" y="6" width="36" height="36" rx="5" /><path d="M14 32V22M24 32V14M34 32v-6" />
    </>
  ),
  etiqueta: (
    <>
      <path d="M6 24 24 6h18v18L24 42z" /><circle cx="34" cy="14" r="3" />
    </>
  ),
};

export default function Icone({ nome, className }: { nome: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {desenhos[nome] ?? desenhos.tesoura}
    </svg>
  );
}

// Ícone de cada serviço, pela ordem em que aparecem
export const iconeDoServico = (i: number) => ["tesoura", "maquina", "navalha", "pente", "poste"][i % 5];
