import axios from "axios";
import type { StudioDesignResponse } from "../../api/hooks";

export type DesignDocument = StudioDesignResponse["document"];
export type LayerName = keyof DesignDocument["layers"];
export const sizes = {
  square: [1024, 1024],
  landscape: [1536, 864],
  portrait: [1080, 1350],
} as const;
export const layerLabels: Record<LayerName, string> = {
  product: "Sản phẩm",
  logo: "Logo",
  title: "Tiêu đề",
  description: "Mô tả",
  offer: "Giá / ưu đãi",
};
export function emptyDocument(): DesignDocument {
  const image = {
    x: 0.06,
    y: 0.15,
    width: 0.4,
    height: 0.6,
    rotation: 0,
    visible: true,
    assetId: null,
  };
  const text = {
    x: 0.53,
    y: 0.23,
    width: 0.41,
    height: 0.18,
    rotation: 0,
    visible: true,
    text: "",
    color: "#1c1917",
    font: "Be Vietnam Pro" as const,
    fontSize: 48,
    align: "left" as const,
    bold: true,
  };
  return {
    schemaVersion: 1,
    format: "square",
    background: { color: "#fff7ed", assetId: null },
    layers: {
      product: { ...image },
      logo: {
        ...image,
        x: 0.05,
        y: 0.04,
        width: 0.14,
        height: 0.1,
        visible: false,
      },
      title: { ...text, text: "Tên sản phẩm" },
      description: {
        ...text,
        y: 0.44,
        height: 0.17,
        fontSize: 26,
        bold: false,
        text: "Thông tin sản phẩm",
      },
      offer: { ...text, y: 0.69, height: 0.14, fontSize: 38, color: "#991b1b" },
    },
    offerConfirmed: false,
    backgroundPrompt: "",
  };
}
export function preset(doc: DesignDocument, value: string): DesignDocument {
  const n = structuredClone(doc),
    center = value === "PRODUCT_CENTER",
    left = value === "PRODUCT_LEFT";
  Object.assign(n.layers.product, {
    x: center ? 0.3 : left ? 0.05 : 0.55,
    y: 0.13,
    width: center ? 0.4 : 0.4,
  });
  for (const [key, y] of [
    ["title", center ? 0.64 : 0.24],
    ["description", center ? 0.77 : 0.43],
    ["offer", center ? 0.9 : 0.68],
  ] as const)
    Object.assign(n.layers[key], {
      x: center ? 0.08 : left ? 0.53 : 0.05,
      y,
      width: center ? 0.84 : 0.42,
      align: center ? "center" : "left",
    });
  return n;
}
const images = new Map<string, Promise<HTMLImageElement>>();
export function loadAsset(id: string) {
  if (!images.has(id))
    images.set(
      id,
      (async () => {
        const blob = (
          await axios.get<Blob>(`/seller/studio/assets/${id}/file`, {
            responseType: "blob",
          })
        ).data;
        const url = URL.createObjectURL(blob),
          image = new Image();
        try {
          await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () => reject(new Error("Không đọc được ảnh"));
            image.src = url;
          });
          return image;
        } finally {
          URL.revokeObjectURL(url);
        }
      })().catch((error) => {
        images.delete(id);
        throw error;
      }),
    );
  return images.get(id)!;
}
export type DesignWarning = { layer: string; message: string };
export async function renderDesign(
  doc: DesignDocument,
): Promise<{ canvas: HTMLCanvasElement; warnings: DesignWarning[] }> {
  const [w, h] = sizes[doc.format],
    canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ Canvas");
  const warnings: DesignWarning[] = [];
  await document.fonts.ready;
  for (const key of ["title", "description", "offer"] as const) {
    const l = doc.layers[key];
    await document.fonts.load(
      `${l.bold ? "700" : "400"} ${l.fontSize}px "${l.font}"`,
      l.text || "Tiếng Việt",
    );
    if (
      !document.fonts.check(
        `${l.bold ? "700" : "400"} ${l.fontSize}px "${l.font}"`,
        l.text || "Tiếng Việt",
      )
    )
      throw new Error(`Font ${l.font} chưa sẵn sàng`);
  }
  ctx.fillStyle = doc.background.color;
  ctx.fillRect(0, 0, w, h);
  if (doc.background.assetId) {
    const image = await loadAsset(doc.background.assetId),
      scale = Math.max(w / image.width, h / image.height);
    ctx.drawImage(
      image,
      (w - image.width * scale) / 2,
      (h - image.height * scale) / 2,
      image.width * scale,
      image.height * scale,
    );
  }
  const boxes: {
    key: LayerName;
    x: number;
    y: number;
    width: number;
    height: number;
  }[] = [];
  for (const key of [
    "product",
    "logo",
    "title",
    "description",
    "offer",
  ] as const) {
    const l = doc.layers[key];
    if (!l.visible || ("assetId" in l ? !l.assetId : !l.text)) continue;
    const x = l.x * w,
      y = l.y * h,
      lw = l.width * w,
      lh = l.height * h,
      angle = (l.rotation * Math.PI) / 180;
    const bw = Math.abs(lw * Math.cos(angle)) + Math.abs(lh * Math.sin(angle)),
      bh = Math.abs(lw * Math.sin(angle)) + Math.abs(lh * Math.cos(angle));
    if (
      x + lw / 2 - bw / 2 < 0 ||
      y + lh / 2 - bh / 2 < 0 ||
      x + lw / 2 + bw / 2 > w ||
      y + lh / 2 + bh / 2 > h
    )
      warnings.push({
        layer: key,
        message: "Lớp vượt khung và có thể bị cắt khi xuất.",
      });
    ctx.save();
    ctx.translate(x + lw / 2, y + lh / 2);
    ctx.rotate(angle);
    if ("assetId" in l) {
      const image = await loadAsset(l.assetId!),
        scale = Math.min(lw / image.width, lh / image.height);
      ctx.drawImage(
        image,
        (-image.width * scale) / 2,
        (-image.height * scale) / 2,
        image.width * scale,
        image.height * scale,
      );
      if (scale > 1.5)
        warnings.push({
          layer: key,
          message: "Ảnh bị phóng lớn, có thể giảm độ rõ.",
        });
    } else {
      ctx.font = `${l.bold ? "700" : "400"} ${l.fontSize}px "${l.font}"`;
      ctx.fillStyle = l.color;
      ctx.textAlign = l.align;
      ctx.textBaseline = "top";
      const lines: string[] = [];
      for (const paragraph of l.text.split("\n")) {
        let line = "";
        for (const word of paragraph.split(/\s+/)) {
          const next = line ? `${line} ${word}` : word;
          if (ctx.measureText(next).width > lw && line) {
            lines.push(line);
            line = word;
          } else line = next;
          if (ctx.measureText(line).width > lw) {
            let part = "";
            for (const char of line) {
              if (ctx.measureText(part + char).width > lw) {
                lines.push(part);
                part = char;
              } else part += char;
            }
            line = part;
          }
        }
        lines.push(line);
      }
      const step = l.fontSize * 1.3;
      if (lines.length * step > lh)
        warnings.push({
          layer: key,
          message:
            "Chữ cao hơn vùng chữ. Tăng chiều cao, giảm cỡ chữ hoặc rút gọn nội dung.",
        });
      if (y + lines.length * step > h)
        warnings.push({ layer: key, message: "Nội dung chữ vượt mép trang." });
      const luminance = (rgb: number[]) => {
        const c = rgb
          .map((v) => v / 255)
          .map((v) =>
            v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
          );
        return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
      };
      const foreground = luminance(
        l.color
          .slice(1)
          .match(/../g)!
          .map((v) => parseInt(v, 16)),
      );
      let lowContrast = false;
      for (const dx of [0.15, 0.5, 0.85]) {
        for (const dy of [0.15, 0.5, 0.85]) {
          const px = Math.max(0, Math.min(w - 1, Math.round(x + lw * dx)));
          const py = Math.max(0, Math.min(h - 1, Math.round(y + lh * dy)));
          const pixel = ctx.getImageData(px, py, 1, 1).data;
          const background = luminance([pixel[0], pixel[1], pixel[2]]);
          if (
            (Math.max(foreground, background) + 0.05) /
              (Math.min(foreground, background) + 0.05) <
            3
          )
            lowContrast = true;
        }
      }
      if (lowContrast)
        warnings.push({
          layer: key,
          message:
            "Tương phản chữ/nền thấp tại vùng lấy mẫu; kiểm tra khả năng đọc.",
        });
      lines.forEach((line, i) =>
        ctx.fillText(
          line,
          l.align === "left" ? -lw / 2 : l.align === "right" ? lw / 2 : 0,
          -lh / 2 + i * step,
        ),
      );
    }
    ctx.restore();
    boxes.push({ key, x, y, width: lw, height: lh });
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i],
        b = boxes[j];
      if (
        a.x < b.x + b.width &&
        b.x < a.x + a.width &&
        a.y < b.y + b.height &&
        b.y < a.y + a.height
      )
        warnings.push({
          layer: `${a.key}/${b.key}`,
          message: "Hai vùng lớp chồng lấn; kiểm tra nội dung có bị che.",
        });
    }
  return { canvas, warnings };
}
export async function pngBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (x) => (x ? resolve(x) : reject(new Error("Không thể xuất PNG"))),
      "image/png",
    ),
  );
}
