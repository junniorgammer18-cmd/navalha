// Diminui a foto no próprio celular antes de enviar: fica mais leve e carrega rápido.

export function reduzirFoto(arquivo: File, maximo = 1200): Promise<Blob> {
  return new Promise((ok, falha) => {
    if (!arquivo.type.startsWith("image/")) return falha(new Error("Escolha um arquivo de imagem."));
    const img = new Image();
    img.onerror = () => falha(new Error("Não foi possível ler essa imagem."));
    img.onload = () => {
      const f = Math.min(1, maximo / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * f);
      c.height = Math.round(img.height * f);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      c.toBlob((b) => (b ? ok(b) : falha(new Error("Não foi possível preparar a foto."))), "image/jpeg", 0.82);
    };
    img.src = URL.createObjectURL(arquivo);
  });
}
