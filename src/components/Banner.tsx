// Faixa grande com foto, no alto das telas principais

type Props = { foto: "salao" | "quadros" | "produtos" | "navalha"; titulo?: string; alto?: boolean; children?: React.ReactNode };

export default function Banner({ foto, titulo, alto, children }: Props) {
  return (
    <div
      className={`banner ${alto ? "alto" : ""}`}
      role="img"
      aria-label={titulo ?? "Foto da barbearia"}
      style={{ backgroundImage: `linear-gradient(transparent 40%, #050505e6), url(/fotos/${foto}.jpg)` }}
    >
      {children ?? <span className="simples">{titulo}</span>}
    </div>
  );
}
