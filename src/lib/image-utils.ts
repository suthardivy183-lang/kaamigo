const MAX_DIMENSION = 1024;

function drawToCompressedJpeg(img: HTMLImageElement): string {
  const scale = Math.min(
    1,
    MAX_DIMENSION / Math.max(img.naturalWidth || 640, img.naturalHeight || 420)
  );
  const width = Math.max(1, Math.round((img.naturalWidth || 640) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || 420) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return canvas.toDataURL("image/jpeg", 0.84);
}

/**
 * Reads an uploaded File (camera or gallery) and returns both a preview Data URL
 * and a compressed JPEG base64 Data URL suitable for Gemini 2.5 Flash.
 */
export async function fileToCompressedDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });

  if (typeof window === "undefined") return rawDataUrl;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Failed to decode image"));
      element.src = rawDataUrl;
    });
    return drawToCompressedJpeg(img) || rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}

/**
 * Rasterizes a static SVG/image URL into a JPEG Data URL so Gemini 2.5 Flash
 * can inspect even the 1-tap Expo sample thumbnails when GEMINI_API_KEY is set.
 */
export async function imageUrlToJpegDataUrl(url: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.crossOrigin = "anonymous";
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Failed to load sample asset"));
      element.src = url;
    });
    return drawToCompressedJpeg(img) || null;
  } catch {
    return null;
  }
}
