// Tema claro, escuro ou automático (escuro das 18h às 6h).

export type Tema = "auto" | "light" | "dark";
const CHAVE = "navalha-tema";

export function temaEscolhido(): Tema {
  try { return (localStorage.getItem(CHAVE) as Tema) || "auto"; } catch { return "auto"; }
}

export function aplicarTema(t: Tema = temaEscolhido()) {
  const h = new Date().getHours();
  document.documentElement.dataset.theme = t === "auto" ? (h >= 18 || h < 6 ? "dark" : "light") : t;
}

export function escolherTema(t: Tema) {
  try { localStorage.setItem(CHAVE, t); } catch {}
  aplicarTema(t);
}

// Roda antes de a página aparecer, para não piscar a cor errada
export const scriptTema = `(function(){try{var t=localStorage.getItem('${CHAVE}')||'auto';if(t==='auto'){var h=new Date().getHours();t=(h>=18||h<6)?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}})()`;
