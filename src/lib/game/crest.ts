export const MAX_CREST_DIMENSION = 128;

/** Decode every accepted format (including SVG), and never persist an uncompressed fallback. */
export async function compressCrest(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("Imagem inválida.");
    const scale = Math.min(1, MAX_CREST_DIMENSION / image.naturalWidth, MAX_CREST_DIMENSION / image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar o escudo.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL("image/webp", 0.8);
    const result = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.8);
    if (!/^data:image\/(webp|jpeg);base64,/.test(result)) throw new Error("Não foi possível comprimir o escudo.");
    return result;
  } finally { URL.revokeObjectURL(url); }
}
