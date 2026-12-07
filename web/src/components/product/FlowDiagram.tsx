import { useState, type CSSProperties, type ReactNode } from "react";
import { kindInfo, type FlowExample, type FlowNode, type FlowNodeKind } from "@/data/flowExamples";

// Medidas del lienzo (px). Los módulos son tarjetas de tamaño fijo en una cuadrícula; el lienzo se desplaza
// en horizontal cuando la pantalla es más estrecha que el flujo.
const NODE_W = 188;
const NODE_H = 72;
const COL_GAP = 52;
const ROW_GAP = 28;
const PAD = 20;

function KindIcon({ kind }: { kind: FlowNodeKind }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true" {...common}>
      {kind === "trigger" && <path d="M13 2 4 14h7l-1 8 9-12h-7z" />}
      {kind === "action" && <path d="M8 5v14l11-7z" />}
      {kind === "logic" && (
        <>
          <path d="M6 3v5a4 4 0 0 0 4 4h4a4 4 0 0 1 4 4v5" />
          <path d="M15 19l3 3 3-3" />
        </>
      )}
      {kind === "data" && <path d="M8 4c-3 0-3 3-3 4s0 3-2 4c2 1 2 3 2 4s0 4 3 4M16 4c3 0 3 3 3 4s0 3 2 4c-2 1-2 3-2 4s0 4-3 4" />}
      {kind === "notify" && (
        <>
          <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
          <path d="M10 21h4" />
        </>
      )}
    </svg>
  );
}

/** Un módulo, tal como se ve en el lienzo. También se usa suelto, para explicar cada tipo de módulo. */
export function FlowNodeCard({
  node,
  selected = false,
  onSelect,
  step,
  style,
}: {
  node: Pick<FlowNode, "kind" | "title" | "tool">;
  selected?: boolean;
  onSelect?: () => void;
  step?: number;
  style?: CSSProperties;
}) {
  const color = kindInfo[node.kind].color;
  const content: ReactNode = (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md text-[#080d18]" style={{ backgroundColor: color }}>
        <KindIcon kind={node.kind} />
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 block text-[14px] font-semibold leading-tight text-text">{node.title}</span>
        <span className="block truncate text-[12px] leading-tight text-text-muted">{node.tool}</span>
      </span>
      {step !== undefined && (
        <span className="absolute -top-2 -left-2 flex size-5 items-center justify-center rounded-full bg-bg text-[11px] font-semibold text-text-muted tabular-nums">
          {step}
        </span>
      )}
    </>
  );
  const className = `relative flex items-center gap-2.5 rounded-md px-2.5 text-left transition-colors ${
    selected ? "bg-surface-hover" : "bg-surface hover:bg-surface-hover"
  }`;
  const boxStyle = { ...style, borderLeft: `3px solid ${color}` };

  if (!onSelect) {
    return (
      <div className={className} style={boxStyle}>
        {content}
      </div>
    );
  }
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} className={`press ${className}`} style={boxStyle}>
      {content}
    </button>
  );
}

function point(node: FlowNode, side: "in" | "out") {
  const x = PAD + node.col * (NODE_W + COL_GAP) + (side === "out" ? NODE_W : 0);
  const y = PAD + node.row * (NODE_H + ROW_GAP) + NODE_H / 2;
  return { x, y };
}

/**
 * Lienzo de un flujo: módulos conectados por líneas, y debajo la explicación del módulo elegido. Cada módulo
 * es un botón (teclado y lector de pantalla); las líneas son decorativas y el orden real va en la lista de
 * pasos que sigue al lienzo.
 */
export function FlowDiagram({ flow }: { flow: FlowExample }) {
  const [selectedId, setSelectedId] = useState(flow.nodes[0].id);
  const selected = flow.nodes.find((n) => n.id === selectedId) ?? flow.nodes[0];
  const byId = new Map(flow.nodes.map((n) => [n.id, n]));

  const cols = Math.max(...flow.nodes.map((n) => n.col)) + 1;
  const rows = Math.max(...flow.nodes.map((n) => n.row)) + 1;
  const width = PAD * 2 + cols * NODE_W + (cols - 1) * COL_GAP;
  const height = PAD * 2 + rows * NODE_H + (rows - 1) * ROW_GAP;

  return (
    <div>
      <div className="w-fit max-w-full overflow-x-auto rounded-md bg-bg-raised">
        <div className="relative" style={{ width, height }}>
          <svg width={width} height={height} className="absolute inset-0" aria-hidden="true" focusable="false">
            {flow.edges.map((edge) => {
              const a = byId.get(edge.from);
              const b = byId.get(edge.to);
              if (!a || !b) return null;
              const p1 = point(a, "out");
              const p2 = point(b, "in");
              const dx = Math.max(24, (p2.x - p1.x) / 2);
              const active = edge.from === selected.id || edge.to === selected.id;
              const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
              return (
                <g key={`${edge.from}-${edge.to}`}>
                  <path
                    d={`M${p1.x} ${p1.y} C${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`}
                    fill="none"
                    stroke={active ? kindInfo[selected.kind].color : "#26385a"}
                    strokeWidth={active ? 2.5 : 2}
                    strokeLinecap="round"
                  />
                  <circle cx={p2.x} cy={p2.y} r="3.5" fill={active ? kindInfo[selected.kind].color : "#26385a"} />
                  {edge.label && (
                    <g transform={`translate(${mid.x} ${mid.y})`}>
                      <rect x="-14" y="-10" width="28" height="20" rx="10" fill="#080d18" />
                      <text textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="600" fill="#a9b6cb">
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {flow.nodes.map((node, index) => (
            <FlowNodeCard
              key={node.id}
              node={node}
              step={index + 1}
              selected={node.id === selected.id}
              onSelect={() => setSelectedId(node.id)}
              style={{
                position: "absolute",
                left: PAD + node.col * (NODE_W + COL_GAP),
                top: PAD + node.row * (NODE_H + ROW_GAP),
                width: NODE_W,
                height: NODE_H,
              }}
            />
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-md bg-surface p-5" aria-live="polite">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-muted">
          <span className="font-semibold" style={{ color: kindInfo[selected.kind].color }}>
            {kindInfo[selected.kind].label}
          </span>
          <span>{selected.tool}</span>
        </p>
        <p className="mt-1 text-lg font-semibold text-text">{selected.title}</p>
        <p className="mt-2 max-w-2xl text-base text-pretty text-text">{selected.what}</p>
      </div>

      <ol className="sr-only">
        {flow.nodes.map((node) => (
          <li key={node.id}>
            {kindInfo[node.kind].label}: {node.title}. {node.what}
          </li>
        ))}
      </ol>
    </div>
  );
}
