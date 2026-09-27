export type BannerDesign = {
  title: string;
  description: string;
  offer: string;
  position: "left" | "center" | "right";
  format: "square" | "landscape" | "portrait";
};
export const bannerSizes = {
  square: [1024, 1024],
  landscape: [1536, 864],
  portrait: [1080, 1350],
} as const;
const drawRevisions = new WeakMap<HTMLCanvasElement, number>();
export async function drawBanner(
  canvas: HTMLCanvasElement,
  url: string | undefined,
  design: BannerDesign,
) {
  const revision = (drawRevisions.get(canvas) ?? 0) + 1;
  drawRevisions.set(canvas, revision);
  await document.fonts.load('600 48px "Be Vietnam Pro"');
  const [w, h] = bannerSizes[design.format];
  const frame = document.createElement("canvas");
  frame.width = w;
  frame.height = h;
  const ctx = frame.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ canvas");
  ctx.fillStyle = "#f7eee5";
  ctx.fillRect(0, 0, w, h);
  if (url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.max(w / image.width, h / image.height);
    ctx.drawImage(
      image,
      (w - image.width * scale) / 2,
      (h - image.height * scale) / 2,
      image.width * scale,
      image.height * scale,
    );
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, "rgba(0,0,0,0.08)");
  gradient.addColorStop(1, "rgba(0,0,0,0.72)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = design.position;
  const x =
    design.position === "left"
      ? w * 0.07
      : design.position === "right"
        ? w * 0.93
        : w * 0.5;
  ctx.fillStyle = "#ffffff";
  function block(value: string, size: number, weight: number) {
    ctx!.font = `${weight} ${size}px "Be Vietnam Pro", sans-serif`;
    const words = value.trim().split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (ctx!.measureText(next).width > w * 0.86 && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return { lines: lines.slice(0, 3), size, weight };
  }
  const scale = Math.min(w, h * 1.3);
  const blocks = [
    block(design.title, Math.round(scale * 0.042), 700),
    block(design.description, Math.round(scale * 0.022), 400),
    block(design.offer, Math.round(scale * 0.03), 600),
  ];
  const total = blocks.reduce(
    (sum, b) => sum + b.lines.length * b.size * 1.3 + b.size * 0.35,
    0,
  );
  let y = Math.max(h * 0.12, Math.min(h * 0.63, h * 0.91 - total));
  for (const b of blocks) {
    ctx.font = `${b.weight} ${b.size}px "Be Vietnam Pro", sans-serif`;
    for (const line of b.lines) {
      ctx.fillText(line, x, y, w * 0.86);
      y += b.size * 1.3;
    }
    y += b.size * 0.35;
  }
  if (drawRevisions.get(canvas) !== revision) return false;
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(frame, 0, 0);
  return true;
}
export function canvasBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Không thể xuất banner")),
      "image/png",
    ),
  );
}
