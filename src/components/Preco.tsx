// Preço com promoção: mostra o cheio riscado e o novo em destaque
import { reais } from "@/lib/regras";

export default function Preco({ cheio, final, desconto }: { cheio: number; final: number; desconto: number }) {
  if (!desconto) return <b>{reais(cheio)}</b>;
  return (
    <span>
      <span className="riscado">{reais(cheio)}</span> <b className="destaque">{reais(final)}</b> <small>({desconto}% off)</small>
    </span>
  );
}
