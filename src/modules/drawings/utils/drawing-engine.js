/**
 * Vector SVG Drawing Engine + Path Simplification + Canvas Rasterizer & PDF Export.
 * Logical coordinate space: 1000 × 700 (scales crisply across mobile & desktop).
 */
import { formatDiaryHeading } from "@/lib/utils/date";

export const DRAWING_WIDTH = 1000;
export const DRAWING_HEIGHT = 700;

export const CANVAS_BG_PRESETS = [
  { id: "default", label: "Theme Paper", hexLight: "#fffdf8", hexDark: "#061020" },
  { id: "pure-white", label: "Pure White", hexLight: "#ffffff", hexDark: "#ffffff" },
  { id: "warm-cream", label: "Warm Cream", hexLight: "#fbf3e4", hexDark: "#fbf3e4" },
  { id: "obsidian", label: "Obsidian", hexLight: "#0b0d14", hexDark: "#040812" },
  { id: "slate", label: "Slate Blue", hexLight: "#1e293b", hexDark: "#0f172a" },
];

export const DRAWING_COLOR_SWATCHES = [
  "#1b1917",
  "#ffffff",
  "#dc2626",
  "#ea580c",
  "#eab308",
  "#16a34a",
  "#0284c7",
  "#38bdf8",
  "#7c3aed",
  "#db2777",
];

export function resolveCanvasBgHex(bgColor, isDark = false) {
  const preset = CANVAS_BG_PRESETS.find((p) => p.id === bgColor);
  if (preset) return isDark ? preset.hexDark : preset.hexLight;
  if (bgColor && /^#[0-9a-f]{3,8}$/i.test(bgColor)) return bgColor;
  return isDark ? "#061020" : "#fffdf8";
}

export function createBlankDrawingPage() {
  const id =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `page-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    title: "",
    mood: "none",
    bgColor: "default",
    baseImage: null,
    elements: [],
  };
}

export function isDrawingPageEmpty(page) {
  if (!page) return true;
  const hasElements = Array.isArray(page.elements) && page.elements.length > 0;
  const hasBase = Boolean(page.baseImage?.secure_url);
  const hasTitle = Boolean((page.title || "").trim());
  const hasMood = Boolean(page.mood && page.mood !== "none");
  const hasCustomBg = Boolean(page.bgColor && page.bgColor !== "default");
  return !hasElements && !hasBase && !hasTitle && !hasMood && !hasCustomBg;
}

export function isDrawingEntryEmpty(pages) {
  if (!Array.isArray(pages) || pages.length === 0) return true;
  return pages.every(isDrawingPageEmpty);
}

/**
 * Ramer-Douglas-Peucker point simplification + 1-decimal rounding
 * to keep hand-drawn SVG JSON compact while preserving smooth curves.
 */
function perpendicularDistance(pt, lineStart, lineEnd) {
  const dx = lineEnd[0] - lineStart[0];
  const dy = lineEnd[1] - lineStart[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(pt[0] - lineStart[0], pt[1] - lineStart[1]);
  }
  const t = Math.max(
    0,
    Math.min(1, ((pt[0] - lineStart[0]) * dx + (pt[1] - lineStart[1]) * dy) / lenSq)
  );
  const projX = lineStart[0] + t * dx;
  const projY = lineStart[1] + t * dy;
  return Math.hypot(pt[0] - projX, pt[1] - projY);
}

function rdpSimplify(points, epsilon) {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;

  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > maxDist) {
      index = i;
      maxDist = d;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

export function simplifyStrokePoints(rawPoints, epsilon = 1.35) {
  if (!Array.isArray(rawPoints) || rawPoints.length === 0) return [];
  const simplified = rdpSimplify(rawPoints, epsilon);
  return simplified.map(([x, y]) => [
    Math.round(x * 10) / 10,
    Math.round(y * 10) / 10,
  ]);
}

export function pointsToSmoothSvgPath(points) {
  if (!points || points.length === 0) return "";
  if (points.length === 1) {
    const [x, y] = points[0];
    return `M ${x} ${y} L ${x + 0.1} ${y + 0.1}`;
  }

  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i][0] + points[i + 1][0]) / 2;
    const midY = (points[i][1] + points[i + 1][1]) / 2;
    d += ` Q ${points[i][0]} ${points[i][1]} ${midX} ${midY}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last[0]} ${last[1]}`;
  return d;
}

export function getStarPolygonPoints(x1, y1, x2, y2) {
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const rx = Math.abs(x2 - x1) / 2;
  const ry = Math.abs(y2 - y1) / 2;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const factor = i % 2 === 0 ? 1 : 0.44;
    pts.push(
      `${(cx + rx * factor * Math.cos(angle)).toFixed(1)},${(
        cy +
        ry * factor * Math.sin(angle)
      ).toFixed(1)}`
    );
  }
  return pts.join(" ");
}

export function getTrianglePolygonPoints(x1, y1, x2, y2) {
  const topX = (x1 + x2) / 2;
  const minY = Math.min(y1, y2);
  const maxY = Math.max(y1, y2);
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  return `${topX.toFixed(1)},${minY.toFixed(1)} ${maxX.toFixed(
    1
  )},${maxY.toFixed(1)} ${minX.toFixed(1)},${maxY.toFixed(1)}`;
}

export function getElementBounds(el) {
  if (!el) return { x: 0, y: 0, w: 0, h: 0 };

  if (el.type === "text") {
    const width = Math.max(40, (el.text || "").length * (el.fontSize || 24) * 0.56);
    const height = (el.fontSize || 24) * 1.3;
    return { x: el.x, y: el.y - height * 0.85, w: width, h: height };
  }

  if (Array.isArray(el.points) && el.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [px, py] of el.points) {
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    const pad = (el.strokeWidth || 4) / 2 + 6;
    return {
      x: minX - pad,
      y: minY - pad,
      w: Math.max(12, maxX - minX + pad * 2),
      h: Math.max(12, maxY - minY + pad * 2),
    };
  }

  const minX = Math.min(el.x1 || 0, el.x2 || 0);
  const minY = Math.min(el.y1 || 0, el.y2 || 0);
  const maxX = Math.max(el.x1 || 0, el.x2 || 0);
  const maxY = Math.max(el.y1 || 0, el.y2 || 0);
  const pad = (el.strokeWidth || 4) / 2 + 6;
  return {
    x: minX - pad,
    y: minY - pad,
    w: Math.max(12, maxX - minX + pad * 2),
    h: Math.max(12, maxY - minY + pad * 2),
  };
}

export function hitTestElement(el, x, y, tolerance = 10) {
  if (!el) return false;
  if (Array.isArray(el.points) && el.points.length > 0) {
    const r = Math.max(tolerance, (el.strokeWidth || 4) / 2 + 6);
    for (const [px, py] of el.points) {
      if (Math.hypot(px - x, py - y) <= r) return true;
    }
    return false;
  }
  const b = getElementBounds(el);
  return (
    x >= b.x - tolerance &&
    x <= b.x + b.w + tolerance &&
    y >= b.y - tolerance &&
    y <= b.y + b.h + tolerance
  );
}

export function translateElement(el, dx, dy) {
  if (!el) return el;
  if (el.type === "text") {
    return { ...el, x: el.x + dx, y: el.y + dy };
  }
  if (Array.isArray(el.points)) {
    return {
      ...el,
      points: el.points.map(([px, py]) => [
        Math.round((px + dx) * 10) / 10,
        Math.round((py + dy) * 10) / 10,
      ]),
    };
  }
  return {
    ...el,
    x1: (el.x1 || 0) + dx,
    y1: (el.y1 || 0) + dy,
    x2: (el.x2 || 0) + dx,
    y2: (el.y2 || 0) + dy,
  };
}

function loadImageCors(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Renders a Drawing page (background + optional flat baseImage + vector elements)
 * onto an offscreen canvas and exports a PNG or WebP Blob.
 */
export async function exportDrawingPageToBlob(
  page,
  { isDark = false, mimeType = "image/png", quality = 0.92 } = {}
) {
  const canvas = document.createElement("canvas");
  canvas.width = DRAWING_WIDTH;
  canvas.height = DRAWING_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable.");

  const bgHex = resolveCanvasBgHex(page?.bgColor, isDark);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, DRAWING_WIDTH, DRAWING_HEIGHT);

  // Draw flat base image (loaded from Cloudinary or device)
  if (page?.baseImage?.secure_url) {
    try {
      const img = await loadImageCors(page.baseImage.secure_url);
      const scale = Math.min(
        DRAWING_WIDTH / img.width,
        DRAWING_HEIGHT / img.height
      );
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const offsetX = (DRAWING_WIDTH - drawW) / 2;
      const offsetY = (DRAWING_HEIGHT - drawH) / 2;
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    } catch {
      // Continue rendering vector layer if CORS image fails
    }
  }

  for (const el of page?.elements || []) {
    ctx.save();
    ctx.globalAlpha = el.opacity ?? 1;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle =
      el.type === "paint-eraser" ? bgHex : el.color || "#1b1917";
    ctx.lineWidth = el.strokeWidth || 3;

    if (
      el.type === "pen" ||
      el.type === "highlighter" ||
      el.type === "paint-eraser"
    ) {
      const pts = el.points || [];
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0][0], pts[0][1], (el.strokeWidth || 3) / 2, 0, Math.PI * 2);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
      } else if (pts.length > 1) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i][0] + pts[i + 1][0]) / 2;
          const midY = (pts[i][1] + pts[i + 1][1]) / 2;
          ctx.quadraticCurveTo(pts[i][0], pts[i][1], midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last[0], last[1]);
        ctx.stroke();
      }
    } else if (el.type === "line" || el.type === "arrow") {
      ctx.beginPath();
      ctx.moveTo(el.x1, el.y1);
      ctx.lineTo(el.x2, el.y2);
      ctx.stroke();

      if (el.type === "arrow") {
        const angle = Math.atan2(el.y2 - el.y1, el.x2 - el.x1);
        const headLen = Math.max(12, (el.strokeWidth || 3) * 3.5);
        ctx.beginPath();
        ctx.moveTo(el.x2, el.y2);
        ctx.lineTo(
          el.x2 - headLen * Math.cos(angle - Math.PI / 6),
          el.y2 - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.moveTo(el.x2, el.y2);
        ctx.lineTo(
          el.x2 - headLen * Math.cos(angle + Math.PI / 6),
          el.y2 - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.stroke();
      }
    } else if (el.type === "rect") {
      const rx = Math.min(el.x1, el.x2);
      const ry = Math.min(el.y1, el.y2);
      const rw = Math.abs(el.x2 - el.x1);
      const rh = Math.abs(el.y2 - el.y1);
      if (el.fill && el.fill !== "transparent") {
        ctx.fillStyle = el.fill;
        ctx.fillRect(rx, ry, rw, rh);
      }
      ctx.strokeRect(rx, ry, rw, rh);
    } else if (el.type === "circle") {
      const cx = (el.x1 + el.x2) / 2;
      const cy = (el.y1 + el.y2) / 2;
      const rx = Math.abs(el.x2 - el.x1) / 2;
      const ry = Math.abs(el.y2 - el.y1) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      if (el.fill && el.fill !== "transparent") {
        ctx.fillStyle = el.fill;
        ctx.fill();
      }
      ctx.stroke();
    } else if (el.type === "triangle" || el.type === "star") {
      const rawPts =
        el.type === "triangle"
          ? getTrianglePolygonPoints(el.x1, el.y1, el.x2, el.y2)
          : getStarPolygonPoints(el.x1, el.y1, el.x2, el.y2);
      const pairs = rawPts.split(" ").map((p) => p.split(",").map(Number));
      if (pairs.length > 0) {
        ctx.beginPath();
        ctx.moveTo(pairs[0][0], pairs[0][1]);
        for (let i = 1; i < pairs.length; i++) {
          ctx.lineTo(pairs[i][0], pairs[i][1]);
        }
        ctx.closePath();
        if (el.fill && el.fill !== "transparent") {
          ctx.fillStyle = el.fill;
          ctx.fill();
        }
        ctx.stroke();
      }
    } else if (el.type === "text") {
      ctx.fillStyle = el.color || "#1b1917";
      ctx.font = `${el.fontSize || 24}px ${
        el.fontFamily || "system-ui, sans-serif"
      }`;
      const lines = (el.text || "").split("\n");
      const lineStep = (el.fontSize || 24) * 1.25;
      lines.forEach((line, idx) => {
        ctx.fillText(line, el.x, el.y + idx * lineStep);
      });
    }

    ctx.restore();
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Failed to render drawing image."));
        else resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Renders chosen drawing pages into an isolated print iframe for Save as PDF.
 */
export async function printDrawingPages({
  entryDate,
  pages = [],
  fromPage = 1,
  toPage = 1,
  isDark = false,
}) {
  const heading = formatDiaryHeading(entryDate);
  const totalPages = Math.max(1, pages.length);
  const safeFrom = Math.max(1, Math.min(fromPage, totalPages));
  const safeTo = Math.max(safeFrom, Math.min(toPage, totalPages));

  const sheetFragments = [];
  for (let p = safeFrom; p <= safeTo; p++) {
    const page = pages[p - 1];
    const blob = await exportDrawingPageToBlob(page, {
      isDark,
      mimeType: "image/png",
      quality: 0.95,
    });
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });

    sheetFragments.push(`
      <section class="print-sheet">
        <header class="sheet-header">
          <div>
            <div class="eyebrow">${escapeHtml(heading.weekday)} · ${heading.year}</div>
            <h1>${escapeHtml(heading.monthDay)}</h1>
            ${page.title ? `<div class="title">${escapeHtml(page.title)}</div>` : ""}
          </div>
          <div class="meta">
            ${page.mood && page.mood !== "none" ? `<span class="badge">${escapeHtml(page.mood)}</span>` : ""}
            <span class="badge">Page ${p} of ${totalPages}</span>
          </div>
        </header>
        <div class="canvas-frame">
          <img src="${dataUrl}" alt="Drawing Page ${p}" />
        </div>
        <footer class="sheet-footer">
          <span>SD-Journal Drawing Archive · ${escapeHtml(heading.short)}</span>
          <span>Page ${p} of ${totalPages}</span>
        </footer>
      </section>
    `);
  }

  const docHtml = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>SD-Journal Drawings — ${escapeHtml(heading.full)}</title>
    <style>
      @page { size: landscape; margin: 10mm; }
      * { box-sizing: border-box; }
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; color: #1b1917; background: #fff; }
      .print-sheet { max-width: 980px; margin: 0 auto; border: 1px solid #e6dfd5; border-radius: 12px; overflow: hidden; page-break-after: always; break-after: page; }
      .print-sheet:last-child { page-break-after: auto; break-after: auto; }
      .sheet-header { display: flex; justify-content: space-between; align-items: flex-start; padding: 14px 20px; border-bottom: 1px solid #e6dfd5; }
      .eyebrow { font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #6e655c; }
      h1 { margin: 2px 0 0; font-size: 20px; }
      .title { margin-top: 4px; font-size: 14px; font-weight: 600; color: #443d37; }
      .meta { display: flex; gap: 6px; }
      .badge { font-size: 11px; padding: 2px 8px; border: 1px solid #dfd6ca; border-radius: 999px; background: #faf6ef; }
      .canvas-frame { padding: 12px; display: flex; justify-content: center; background: #faf8f5; }
      .canvas-frame img { max-width: 100%; max-height: 70vh; border-radius: 8px; border: 1px solid #e6dfd5; }
      .sheet-footer { display: flex; justify-content: space-between; padding: 8px 20px; border-top: 1px solid #e6dfd5; font-size: 11px; color: #6e655c; }
    </style>
  </head>
  <body>${sheetFragments.join("\n")}</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(docHtml);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1500);
  }, 250);
}
