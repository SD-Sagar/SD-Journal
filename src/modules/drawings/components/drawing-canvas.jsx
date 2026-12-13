"use client";

import { useRef, useState } from "react";
import {
  ArrowUpRight,
  Circle,
  Eraser,
  Highlighter,
  Minus,
  MousePointer2,
  PaintBucket,
  Pen,
  Redo2,
  Square,
  Star,
  Trash2,
  Triangle,
  Type,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  CANVAS_BG_PRESETS,
  DRAWING_COLOR_SWATCHES,
  DRAWING_HEIGHT,
  DRAWING_WIDTH,
  getElementBounds,
  getStarPolygonPoints,
  getTrianglePolygonPoints,
  hitTestElement,
  pointsToSmoothSvgPath,
  resolveCanvasBgHex,
  simplifyStrokePoints,
  translateElement,
} from "@/modules/drawings/utils/drawing-engine";
import { cn } from "@/lib/utils/cn";

const TOOLS = [
  { id: "select", label: "Select / Move", icon: MousePointer2 },
  { id: "pen", label: "Pen", icon: Pen },
  { id: "highlighter", label: "Highlighter", icon: Highlighter },
  { id: "object-eraser", label: "Erase Stroke", icon: Eraser },
  { id: "paint-eraser", label: "Paint Eraser", icon: PaintBucket },
  { id: "line", label: "Line", icon: Minus },
  { id: "arrow", label: "Arrow", icon: ArrowUpRight },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "circle", label: "Circle", icon: Circle },
  { id: "triangle", label: "Triangle", icon: Triangle },
  { id: "star", label: "Star", icon: Star },
  { id: "text", label: "Text", icon: Type },
];

export function DrawingCanvas({
  page,
  isDark = false,
  onChangePage,
}) {
  const svgRef = useRef(null);
  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState(isDark ? "#38bdf8" : "#1b1917");
  const [fillEnabled, setFillEnabled] = useState(false);
  const [fillColor, setFillColor] = useState("#38bdf8");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [opacity, setOpacity] = useState(1);
  const [fontSize, setFontSize] = useState(26);

  const [historyPast, setHistoryPast] = useState([]);
  const [historyFuture, setHistoryFuture] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [draftElement, setDraftElement] = useState(null);
  const [textEditor, setTextEditor] = useState(null); // { id?, x, y, value }

  const activePointerRef = useRef(null); // { mode: 'draw' | 'drag' | 'erase', startX, startY, lastX, lastY, points, dragOriginEl }

  const elements = page?.elements || [];
  const bgHex = resolveCanvasBgHex(page?.bgColor, isDark);

  function commitElements(nextElements, { recordHistory = true } = {}) {
    if (recordHistory) {
      setHistoryPast((prev) => [...prev.slice(-39), elements]);
      setHistoryFuture([]);
    }
    onChangePage({ ...page, elements: nextElements });
  }

  function handleUndo() {
    if (historyPast.length === 0) return;
    const prevElements = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [elements, ...f]);
    setSelectedId(null);
    onChangePage({ ...page, elements: prevElements });
  }

  function handleRedo() {
    if (historyFuture.length === 0) return;
    const nextElements = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p, elements]);
    setSelectedId(null);
    onChangePage({ ...page, elements: nextElements });
  }

  function toSvgCoords(clientX, clientY) {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * DRAWING_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * DRAWING_HEIGHT;
    return {
      x: Math.max(0, Math.min(DRAWING_WIDTH, Math.round(x * 10) / 10)),
      y: Math.max(0, Math.min(DRAWING_HEIGHT, Math.round(y * 10) / 10)),
    };
  }

  function handlePointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") {
      return;
    }

    const { x, y } = toSvgCoords(e.clientX, e.clientY);

    if (tool === "text") {
      // Check if clicking an existing text element to edit it
      const hitText = [...elements]
        .reverse()
        .find((el) => el.type === "text" && hitTestElement(el, x, y, 12));
      if (hitText) {
        setTextEditor({
          id: hitText.id,
          x: hitText.x,
          y: hitText.y,
          value: hitText.text || "",
        });
      } else {
        setTextEditor({ id: null, x, y, value: "" });
      }
      return;
    }

    e.currentTarget.setPointerCapture?.(e.pointerId);

    if (tool === "select") {
      const hit = [...elements]
        .reverse()
        .find((el) => hitTestElement(el, x, y, 12));
      setSelectedId(hit?.id || null);
      if (hit) {
        activePointerRef.current = {
          mode: "drag",
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          targetId: hit.id,
          snapshotBeforeDrag: elements,
        };
      }
      return;
    }

    if (tool === "object-eraser") {
      activePointerRef.current = {
        mode: "erase",
        snapshotBeforeErase: elements,
        erasedAny: false,
      };
      const hit = [...elements]
        .reverse()
        .find((el) => hitTestElement(el, x, y, 14));
      if (hit) {
        activePointerRef.current.erasedAny = true;
        onChangePage({
          ...page,
          elements: elements.filter((item) => item.id !== hit.id),
        });
      }
      return;
    }

    const id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `el-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (
      tool === "pen" ||
      tool === "highlighter" ||
      tool === "paint-eraser"
    ) {
      const nextDraft = {
        id,
        type: tool,
        points: [[x, y]],
        color,
        strokeWidth:
          tool === "highlighter"
            ? Math.max(14, strokeWidth * 2.5)
            : tool === "paint-eraser"
            ? Math.max(12, strokeWidth * 2)
            : strokeWidth,
        opacity: tool === "highlighter" ? 0.4 : opacity,
      };
      activePointerRef.current = { mode: "draw", points: [[x, y]] };
      setDraftElement(nextDraft);
      return;
    }

    // Shape tools: line, arrow, rect, circle, triangle, star
    const shapeDraft = {
      id,
      type: tool,
      x1: x,
      y1: y,
      x2: x,
      y2: y,
      color,
      fill: fillEnabled ? fillColor : "transparent",
      strokeWidth,
      opacity,
    };
    activePointerRef.current = { mode: "shape" };
    setDraftElement(shapeDraft);
  }

  function handlePointerMove(e) {
    const active = activePointerRef.current;
    if (!active) return;

    const { x, y } = toSvgCoords(e.clientX, e.clientY);

    if (active.mode === "drag") {
      const dx = x - active.lastX;
      const dy = y - active.lastY;
      active.lastX = x;
      active.lastY = y;
      onChangePage({
        ...page,
        elements: elements.map((el) =>
          el.id === active.targetId ? translateElement(el, dx, dy) : el
        ),
      });
      return;
    }

    if (active.mode === "erase") {
      const hit = [...elements]
        .reverse()
        .find((el) => hitTestElement(el, x, y, 14));
      if (hit) {
        active.erasedAny = true;
        onChangePage({
          ...page,
          elements: elements.filter((item) => item.id !== hit.id),
        });
      }
      return;
    }

    if (active.mode === "draw") {
      const prevPts = active.points;
      const last = prevPts[prevPts.length - 1];
      if (last && Math.hypot(x - last[0], y - last[1]) < 1.5) return;
      const nextPts = [...prevPts, [x, y]];
      active.points = nextPts;
      setDraftElement((prev) => (prev ? { ...prev, points: nextPts } : null));
      return;
    }

    if (active.mode === "shape") {
      setDraftElement((prev) => (prev ? { ...prev, x2: x, y2: y } : null));
    }
  }

  function handlePointerUp() {
    const active = activePointerRef.current;
    if (!active) return;
    activePointerRef.current = null;

    if (active.mode === "drag") {
      if (
        Math.abs(active.lastX - active.startX) > 0.5 ||
        Math.abs(active.lastY - active.startY) > 0.5
      ) {
        setHistoryPast((prev) => [...prev.slice(-39), active.snapshotBeforeDrag]);
        setHistoryFuture([]);
      }
      return;
    }

    if (active.mode === "erase") {
      if (active.erasedAny) {
        setHistoryPast((prev) => [
          ...prev.slice(-39),
          active.snapshotBeforeErase,
        ]);
        setHistoryFuture([]);
      }
      return;
    }

    if (draftElement) {
      let finalized = draftElement;
      if (Array.isArray(finalized.points)) {
        finalized = {
          ...finalized,
          points: simplifyStrokePoints(finalized.points, 1.35),
        };
      }
      setDraftElement(null);
      commitElements([...elements, finalized]);
    }
  }

  function handleSaveTextBox() {
    if (!textEditor) return;
    const trimmed = textEditor.value.trim();

    if (textEditor.id) {
      if (!trimmed) {
        commitElements(elements.filter((el) => el.id !== textEditor.id));
      } else {
        commitElements(
          elements.map((el) =>
            el.id === textEditor.id
              ? { ...el, text: trimmed, color, fontSize }
              : el
          )
        );
      }
    } else if (trimmed) {
      const id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `txt-${Date.now()}`;
      commitElements([
        ...elements,
        {
          id,
          type: "text",
          x: textEditor.x,
          y: textEditor.y,
          text: trimmed,
          color,
          fontSize,
          opacity: 1,
        },
      ]);
    }

    setTextEditor(null);
  }

  function handleDeleteSelected() {
    if (!selectedId) return;
    commitElements(elements.filter((el) => el.id !== selectedId));
    setSelectedId(null);
  }

  function handleClearCanvas() {
    if (elements.length === 0 && !page.baseImage) return;
    setHistoryPast((prev) => [...prev.slice(-39), elements]);
    setHistoryFuture([]);
    setSelectedId(null);
    onChangePage({
      ...page,
      baseImage: null,
      elements: [],
    });
  }

  const selectedEl = elements.find((el) => el.id === selectedId) || null;
  const selectedBounds = selectedEl ? getElementBounds(selectedEl) : null;

  return (
    <div className="space-y-3">
      {/* Studio Toolbar — Sticky & Mobile-Friendly */}
      <div className="sticky top-14 z-20 space-y-2 border-b border-border/80 bg-card/95 px-3 py-2.5 backdrop-blur-md lg:top-0 sm:px-4">
        {/* Tools Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              disabled={historyPast.length === 0}
              onClick={handleUndo}
              title="Undo"
              aria-label="Undo"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              disabled={historyFuture.length === 0}
              onClick={handleRedo}
              title="Redo"
              aria-label="Redo"
            >
              <Redo2 className="h-4 w-4" />
            </Button>

            <div className="mx-1 h-5 w-px bg-border" />

            {TOOLS.map((item) => {
              const Icon = item.icon;
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTool(item.id);
                    if (item.id !== "select") setSelectedId(null);
                  }}
                  title={item.label}
                  aria-label={item.label}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg transition cursor-pointer",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {selectedId && (
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="h-8 px-2.5 text-xs"
                onClick={handleDeleteSelected}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Selected
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 px-2.5 text-xs hover:text-destructive"
              onClick={handleClearCanvas}
              disabled={elements.length === 0 && !page.baseImage}
            >
              Clear Page
            </Button>
          </div>
        </div>

        {/* Stroke, Colors, Fill & Canvas Background Controls */}
        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2 text-xs">
          {/* Quick Color Swatches + Custom Color Picker */}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 cursor-pointer hover:bg-accent"
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-border"
                  style={{ backgroundColor: color }}
                />
                <span>Color</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-60 p-3" align="start">
              <p className="mb-2 text-xs font-semibold">Stroke / Text Color</p>
              <div className="grid grid-cols-5 gap-2">
                {DRAWING_COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "h-7 w-7 rounded-full border border-border cursor-pointer transition",
                      color === c && "ring-2 ring-primary ring-offset-2"
                    )}
                    style={{ backgroundColor: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2">
                <span className="text-xs text-muted-foreground">Custom:</span>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-7 w-14 cursor-pointer rounded border border-border bg-transparent"
                />
              </div>
            </PopoverContent>
          </Popover>

          {/* Shape Fill Toggle */}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 cursor-pointer",
                  fillEnabled
                    ? "border-primary bg-accent font-medium"
                    : "border-border bg-background hover:bg-accent"
                )}
              >
                <span
                  className="h-3.5 w-3.5 rounded border border-border"
                  style={{
                    backgroundColor: fillEnabled ? fillColor : "transparent",
                  }}
                />
                <span>Fill</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-56 p-3" align="start">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold">Shape Fill</span>
                <button
                  type="button"
                  onClick={() => setFillEnabled((v) => !v)}
                  className="text-xs font-medium text-primary underline cursor-pointer"
                >
                  {fillEnabled ? "Disable" : "Enable"}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Fill Color:</span>
                <input
                  type="color"
                  value={fillColor}
                  onChange={(e) => {
                    setFillColor(e.target.value);
                    setFillEnabled(true);
                  }}
                  className="h-7 w-14 cursor-pointer rounded border border-border bg-transparent"
                />
              </div>
            </PopoverContent>
          </Popover>

          {/* Stroke Width / Font Size */}
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 h-8">
            <span className="text-muted-foreground">
              {tool === "text" ? "Size:" : "Width:"}
            </span>
            {tool === "text" ? (
              <input
                type="range"
                min="14"
                max="64"
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-16 sm:w-20 accent-primary cursor-pointer"
              />
            ) : (
              <input
                type="range"
                min="1"
                max="24"
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(Number(e.target.value))}
                className="w-16 sm:w-20 accent-primary cursor-pointer"
              />
            )}
            <span className="w-6 text-right font-mono">
              {tool === "text" ? fontSize : strokeWidth}
            </span>
          </div>

          {/* Opacity */}
          <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 h-8">
            <span className="text-muted-foreground">Opacity:</span>
            <input
              type="range"
              min="0.2"
              max="1"
              step="0.1"
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-16 accent-primary cursor-pointer"
            />
          </div>

          {/* Canvas Paper Background */}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 cursor-pointer hover:bg-accent ml-auto"
              >
                <span
                  className="h-3.5 w-3.5 rounded border border-border"
                  style={{ backgroundColor: bgHex }}
                />
                <span>Paper</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-56 p-3" align="end">
              <p className="mb-2 text-xs font-semibold">Canvas Background</p>
              <div className="space-y-1">
                {CANVAS_BG_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChangePage({ ...page, bgColor: preset.id })
                    }
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs cursor-pointer",
                      (page.bgColor || "default") === preset.id
                        ? "bg-accent font-semibold"
                        : "hover:bg-muted"
                    )}
                  >
                    <span
                      className="h-4 w-4 rounded border border-border"
                      style={{
                        backgroundColor: isDark
                          ? preset.hexDark
                          : preset.hexLight,
                      }}
                    />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Interactive SVG Canvas (No Ruled Lines) */}
      <div className="relative px-2 sm:px-4 pb-2">
        <div
          className="relative mx-auto w-full overflow-hidden rounded-2xl border border-border shadow-inner"
          style={{
            backgroundColor: bgHex,
            aspectRatio: `${DRAWING_WIDTH} / ${DRAWING_HEIGHT}`,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${DRAWING_WIDTH} ${DRAWING_HEIGHT}`}
            className={cn(
              "h-full w-full select-none touch-none",
              tool === "select"
                ? "cursor-default"
                : tool === "text"
                ? "cursor-text"
                : "cursor-crosshair"
            )}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {/* Optional Loaded Flat Raster Base Image (MS Paint Mode) */}
            {page?.baseImage?.secure_url && (
              <image
                href={page.baseImage.secure_url}
                x="0"
                y="0"
                width={DRAWING_WIDTH}
                height={DRAWING_HEIGHT}
                preserveAspectRatio="xMidYMid meet"
              />
            )}

            {/* Vector Elements */}
            {elements.map((el) => (
              <SvgVectorElement key={el.id} el={el} bgHex={bgHex} />
            ))}

            {/* Live Draft Element */}
            {draftElement && (
              <SvgVectorElement el={draftElement} bgHex={bgHex} />
            )}

            {/* Active Selection Bounding Box */}
            {selectedBounds && (
              <rect
                x={selectedBounds.x}
                y={selectedBounds.y}
                width={selectedBounds.w}
                height={selectedBounds.h}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                strokeDasharray="6 4"
                pointerEvents="none"
              />
            )}
          </svg>

          {/* Inline Vector Text Placement Popover */}
          {textEditor && (
            <div
              className="absolute z-30 w-64 rounded-xl border border-border bg-popover/95 p-2.5 shadow-xl backdrop-blur-md"
              style={{
                left: `${Math.min(68, Math.max(4, (textEditor.x / DRAWING_WIDTH) * 100))}%`,
                top: `${Math.min(72, Math.max(4, (textEditor.y / DRAWING_HEIGHT) * 100))}%`,
              }}
            >
              <Input
                autoFocus
                value={textEditor.value}
                onChange={(e) =>
                  setTextEditor((t) => ({ ...t, value: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSaveTextBox();
                  }
                  if (e.key === "Escape") {
                    setTextEditor(null);
                  }
                }}
                placeholder="Type text for canvas..."
                className="h-8 text-xs"
              />
              <div className="mt-2 flex justify-end gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => setTextEditor(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={handleSaveTextBox}
                >
                  Place Text
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SvgVectorElement({ el, bgHex }) {
  const stroke = el.type === "paint-eraser" ? bgHex : el.color || "#1b1917";
  const opacity = el.opacity ?? 1;

  if (
    el.type === "pen" ||
    el.type === "highlighter" ||
    el.type === "paint-eraser"
  ) {
    return (
      <path
        d={pointsToSmoothSvgPath(el.points)}
        fill="none"
        stroke={stroke}
        strokeWidth={el.strokeWidth || 4}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={opacity}
      />
    );
  }

  if (el.type === "line") {
    return (
      <line
        x1={el.x1}
        y1={el.y1}
        x2={el.x2}
        y2={el.y2}
        stroke={stroke}
        strokeWidth={el.strokeWidth || 4}
        strokeLinecap="round"
        opacity={opacity}
      />
    );
  }

  if (el.type === "arrow") {
    const angle = Math.atan2((el.y2 || 0) - (el.y1 || 0), (el.x2 || 0) - (el.x1 || 0));
    const headLen = Math.max(12, (el.strokeWidth || 4) * 3.5);
    const p1x = (el.x2 || 0) - headLen * Math.cos(angle - Math.PI / 6);
    const p1y = (el.y2 || 0) - headLen * Math.sin(angle - Math.PI / 6);
    const p2x = (el.x2 || 0) - headLen * Math.cos(angle + Math.PI / 6);
    const p2y = (el.y2 || 0) - headLen * Math.sin(angle + Math.PI / 6);

    return (
      <g
        stroke={stroke}
        strokeWidth={el.strokeWidth || 4}
        strokeLinecap="round"
        opacity={opacity}
      >
        <line x1={el.x1} y1={el.y1} x2={el.x2} y2={el.y2} />
        <line x1={el.x2} y1={el.y2} x2={p1x} y2={p1y} />
        <line x1={el.x2} y1={el.y2} x2={p2x} y2={p2y} />
      </g>
    );
  }

  if (el.type === "rect") {
    return (
      <rect
        x={Math.min(el.x1, el.x2)}
        y={Math.min(el.y1, el.y2)}
        width={Math.abs(el.x2 - el.x1)}
        height={Math.abs(el.y2 - el.y1)}
        fill={el.fill || "transparent"}
        stroke={stroke}
        strokeWidth={el.strokeWidth || 4}
        strokeLinejoin="round"
        opacity={opacity}
      />
    );
  }

  if (el.type === "circle") {
    return (
      <ellipse
        cx={(el.x1 + el.x2) / 2}
        cy={(el.y1 + el.y2) / 2}
        rx={Math.abs(el.x2 - el.x1) / 2}
        ry={Math.abs(el.y2 - el.y1) / 2}
        fill={el.fill || "transparent"}
        stroke={stroke}
        strokeWidth={el.strokeWidth || 4}
        opacity={opacity}
      />
    );
  }

  if (el.type === "triangle") {
    return (
      <polygon
        points={getTrianglePolygonPoints(el.x1, el.y1, el.x2, el.y2)}
        fill={el.fill || "transparent"}
        stroke={stroke}
        strokeWidth={el.strokeWidth || 4}
        strokeLinejoin="round"
        opacity={opacity}
      />
    );
  }

  if (el.type === "star") {
    return (
      <polygon
        points={getStarPolygonPoints(el.x1, el.y1, el.x2, el.y2)}
        fill={el.fill || "transparent"}
        stroke={stroke}
        strokeWidth={el.strokeWidth || 4}
        strokeLinejoin="round"
        opacity={opacity}
      />
    );
  }

  if (el.type === "text") {
    return (
      <text
        x={el.x}
        y={el.y}
        fill={el.color || "#1b1917"}
        fontSize={el.fontSize || 24}
        fontFamily="system-ui, -apple-system, sans-serif"
        opacity={opacity}
      >
        {el.text}
      </text>
    );
  }

  return null;
}
