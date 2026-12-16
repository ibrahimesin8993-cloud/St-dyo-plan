import type { ImageStats } from "./types";

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image"));
    };
    img.src = url;
  });
}

function draw(img: HTMLImageElement, maxSide: number, square = false) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  if (square) {
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    canvas.width = canvas.height = maxSide;
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      maxSide,
      maxSide,
    );
  } else {
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  }
  return { canvas, ctx };
}

/** Brightness (0-255) and contrast (std dev) of the image, used to catch unusable photos. */
function measure(ctx: CanvasRenderingContext2D, w: number, h: number): ImageStats {
  const { data } = ctx.getImageData(0, 0, w, h);
  let sum = 0;
  let sumSq = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += l;
    sumSq += l * l;
  }
  const mean = sum / n;
  return { brightness: Math.round(mean), contrast: Math.round(Math.sqrt(Math.max(0, sumSq / n - mean * mean))) };
}

/** Shrinks the photo for upload, makes a square thumbnail and measures it. */
export async function preparePhoto(file: File) {
  const img = await loadImage(file);
  const big = draw(img, 1024);
  const photo = big.canvas.toDataURL("image/jpeg", 0.82);
  const small = draw(img, 160, true);
  const thumb = small.canvas.toDataURL("image/jpeg", 0.7);
  const probe = draw(img, 64);
  const stats = measure(probe.ctx, probe.canvas.width, probe.canvas.height);
  return { photo, thumb, stats };
}
