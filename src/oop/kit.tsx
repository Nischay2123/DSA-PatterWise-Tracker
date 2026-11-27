import {
  Children,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { cx } from "../cx";
import { highlightLines, parseLines } from "./highlight";

// Building blocks for the OOP course. A lesson is plain JSX made of these.
// The one idea that ties them together: every diagram box, step and prose
// chip can point at lines of a code block (`code` id + `line` spec), and
// hovering it lights those lines up -- so picture, story and code stay in sync.

export interface Lesson {
  id: string;
  title: string; // sidebar + pager
  module: string; // sidebar group, e.g. "OOP 3 · The Four Pillars"
  heading?: ReactNode; // h1, defaults to title
  lede?: ReactNode;
  meta?: ReactNode;
  Body: ComponentType;
}

/* ---------- code <-> picture links ---------- */

interface Hot {
  code: string;
  lines: Set<number>;
}
const LinkCtx = createContext<{ hot: Hot | null; setHot: (h: Hot | null) => void; flash: string | null; setFlash: (c: string | null) => void }>({
  hot: null,
  setHot: () => {},
  flash: null,
  setFlash: () => {},
});

export function LinkScope({ children }: { children: ReactNode }) {
  const [hot, setHot] = useState<Hot | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  return <LinkCtx.Provider value={{ hot, setHot, flash, setFlash }}>{children}</LinkCtx.Provider>;
}

function useLink(code: string, line?: string | number) {
  const { setHot } = useContext(LinkCtx);
  if (line === undefined) return {};
  const lines = parseLines(line);
  return {
    onMouseEnter: () => setHot({ code, lines }),
    onMouseLeave: () => setHot(null),
    onFocus: () => setHot({ code, lines }),
    onBlur: () => setHot(null),
    "data-linked": "",
  };
}

/** Inline chip in prose: <L line="7">line 7</L>. Click scrolls to the code. */
export function L({ line, code = "main", children }: { line: string | number; code?: string; children?: ReactNode }) {
  const handlers = useLink(code, line);
  const { setFlash } = useContext(LinkCtx);
  const scope = useContext(ScopeIdCtx);
  return (
    <button
      type="button"
      className="ln-ref"
      {...handlers}
      onClick={() => {
        const el = document.getElementById(`${scope}-${code}`);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.top < 60 || r.bottom > innerHeight) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        setFlash(code);
        setTimeout(() => setFlash(null), 900);
      }}
    >
      {children ?? `line ${line}`}
    </button>
  );
}

/** Wrap any SVG shapes so hovering them lights up code lines. */
export function Hot({ line, code = "main", children }: { line: string | number; code?: string; children: ReactNode }) {
  return (
    <g {...useLink(code, line)} tabIndex={0} className="sv-hot">
      {children}
    </g>
  );
}

const ScopeIdCtx = createContext("oop");
export function CodeScope({ id, children }: { id: string; children: ReactNode }) {
  return <ScopeIdCtx.Provider value={id}>{children}</ScopeIdCtx.Provider>;
}

/* ---------- code ---------- */

export type OutKind = "ok" | "compile" | "runtime";
const OUT_LABEL: Record<OutKind, string> = { ok: "Output", compile: "Compiler error", runtime: "Runtime exception" };

export function Code({
  id = "main",
  file = "Main.java",
  code,
  hl,
  output,
  outputKind = "ok",
  note,
}: {
  id?: string;
  file?: string;
  code: string;
  hl?: string; // lines always marked (amber): the point of the snippet
  output?: string;
  outputKind?: OutKind;
  note?: ReactNode;
}) {
  const scope = useContext(ScopeIdCtx);
  const { hot, flash } = useContext(LinkCtx);
  const stepHot = useContext(StepCtx);
  const lines = useMemo(() => highlightLines(code), [code]);
  const marked = useMemo(() => parseLines(hl), [hl]);
  const live = hot?.code === id ? hot.lines : stepHot?.code === id ? stepHot.lines : null;
  const [copied, setCopied] = useState(false);
  return (
    <div id={`${scope}-${id}`} className={cx("code-wrap", live && "is-linked", flash === id && "is-flash")}>
      <div className="code-head">
        <span className="code-file">{file}</span>
        <button
          type="button"
          className="copy-btn"
          onClick={() => {
            navigator.clipboard?.writeText(code.replace(/\n$/, "")).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1300);
            });
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="code-body">
        {lines.map((html, i) => (
          <div
            key={i}
            className={cx("cl", marked.has(i + 1) && "is-mark", live?.has(i + 1) && "is-hot")}
          >
            {lines.length > 2 && <span className="cl-n">{i + 1}</span>}
            <code dangerouslySetInnerHTML={{ __html: html || " " }} />
          </div>
        ))}
      </pre>
      {output !== undefined && (
        <div className="out-panel">
          <span className={cx("answer-kind", `kind-${outputKind}`)}>{OUT_LABEL[outputKind]}</span>
          <pre className="out">{output}</pre>
          {note && <div className="out-note">{note}</div>}
        </div>
      )}
    </div>
  );
}

/* ---------- diagrams ---------- */

export type Tone = "plain" | "accent" | "blue" | "green" | "amber" | "red";
const ArrowCtx = createContext("arr");

/** An SVG canvas with arrowheads ready for <Arrow>. Coordinates are in viewBox units. */
export function Svg({ w, h, label, children }: { w: number; h: number; label: string; children: ReactNode }) {
  const id = useId().replace(/:/g, "");
  return (
    // Shrinks with the column down to 75% of its drawn size, then scrolls sideways
    // instead, so labels never get too small to read.
    <svg viewBox={`0 0 ${w} ${h}`} width={w} role="img" aria-label={label} className="oop-svg" style={{ minWidth: Math.round(w * 0.75) }}>
      <defs>
        {(["plain", "accent", "red", "green"] as const).map((t) => (
          <marker key={t} id={`${id}-${t}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path className={`mk-${t}`} d="M1 1 L9 5 L1 9 Z" />
          </marker>
        ))}
        <marker id={`${id}-tri`} viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
          <path className="mk-tri" d="M1 1 L11 6 L1 11 Z" />
        </marker>
        <marker id={`${id}-dia`} viewBox="0 0 14 10" refX="13" refY="5" markerWidth="13" markerHeight="9" orient="auto-start-reverse">
          <path className="mk-dia" d="M1 5 L7 1 L13 5 L7 9 Z" />
        </marker>
        <marker id={`${id}-diao`} viewBox="0 0 14 10" refX="13" refY="5" markerWidth="13" markerHeight="9" orient="auto-start-reverse">
          <path className="mk-tri" d="M1 5 L7 1 L13 5 L7 9 Z" />
        </marker>
      </defs>
      <ArrowCtx.Provider value={id}>{children}</ArrowCtx.Provider>
    </svg>
  );
}

/**
 * A labelled box. `title` is bold, `sub` lines are smaller (mono when `mono`).
 * Give it `line` (+ `code`) to link it to code lines.
 */
export function Box({
  x,
  y,
  w,
  h,
  tone = "plain",
  title,
  sub = [],
  label,
  mono = true,
  dashed,
  line,
  code,
  rx = 9,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  tone?: Tone;
  title?: ReactNode;
  sub?: ReactNode[];
  label?: string; // tiny uppercase caption above the title
  mono?: boolean;
  dashed?: boolean;
  line?: string | number;
  code?: string;
  rx?: number;
}) {
  const cxm = x + w / 2;
  const rows: [string, ReactNode][] = [
    ...(label ? [["sv-lab", label] as [string, ReactNode]] : []),
    ...(title ? [["sv-t", title] as [string, ReactNode]] : []),
    ...sub.map((s) => [mono ? "sv-sm" : "sv-s", s] as [string, ReactNode]),
  ];
  const lh = 19;
  const top = y + h / 2 - ((rows.length - 1) * lh) / 2 + 4.5;
  const body = (
    <>
      <rect className={cx(`sv-${tone}`, dashed && "sv-dash")} x={x} y={y} width={w} height={h} rx={rx} />
      {rows.map(([cls, content], i) => (
        <text key={i} className={cls} x={cxm} y={top + i * lh} textAnchor="middle">
          {content}
        </text>
      ))}
    </>
  );
  return line !== undefined ? (
    <Hot line={line} code={code}>
      {body}
    </Hot>
  ) : (
    <g>{body}</g>
  );
}

/**
 * A connector. Pass `d` for a custom path, or `from`/`to` for a straight line.
 * head: "plain" | "accent" | "red" | "green" arrowheads, "tri" = UML inheritance
 * (hollow triangle), "dia"/"diao" = composition / aggregation diamonds (at `from`).
 */
export function Arrow({
  from,
  to,
  d,
  tone = "plain",
  head = "plain",
  dashed,
  label,
  labelAt,
}: {
  from?: [number, number];
  to?: [number, number];
  d?: string;
  tone?: "plain" | "accent" | "red" | "green";
  head?: "plain" | "accent" | "red" | "green" | "tri" | "dia" | "diao" | "none";
  dashed?: boolean;
  label?: ReactNode;
  labelAt?: [number, number];
}) {
  const id = useContext(ArrowCtx);
  const path = d ?? `M${from![0]} ${from![1]} L${to![0]} ${to![1]}`;
  const atStart = head === "dia" || head === "diao";
  const mk = head === "none" ? undefined : `url(#${id}-${head})`;
  const mid = labelAt ?? (from && to ? [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 7] : undefined);
  return (
    <g>
      <path
        className={cx(`ln-${tone}`, dashed && "sv-dash")}
        d={path}
        markerEnd={atStart ? undefined : mk}
        markerStart={atStart ? mk : undefined}
      />
      {label && mid && (
        <text className="sv-arrow-lab" x={mid[0]} y={mid[1]} textAnchor="middle">
          {label}
        </text>
      )}
    </g>
  );
}

/** Free text. kind: t (bold), tm (mono), s (small), sm (small mono), lab (caption), a/r/g (coloured mono). */
export function T({
  x,
  y,
  kind = "s",
  anchor = "middle",
  children,
}: {
  x: number;
  y: number;
  kind?: "t" | "tm" | "s" | "sm" | "lab" | "a" | "r" | "g";
  anchor?: "start" | "middle" | "end";
  children: ReactNode;
}) {
  return (
    <text className={`sv-${kind === "a" ? "ta" : kind === "r" ? "tr" : kind === "g" ? "tg" : kind}`} x={x} y={y} textAnchor={anchor}>
      {children}
    </text>
  );
}

export function Figure({ caption, children }: { caption?: ReactNode; children: ReactNode }) {
  const linked = useMemo(() => hasLinks(children), [children]);
  return (
    <figure className="figure">
      <div className="figure-canvas">{children}</div>
      {caption && <figcaption className="figcap">{caption}</figcaption>}
      {linked && <div className="fig-hint">Hover or tap a box to light up its code</div>}
    </figure>
  );
}
function hasLinks(node: ReactNode): boolean {
  let found = false;
  Children.forEach(node, (c) => {
    if (found || !isValidElement(c)) return;
    const p = c.props as { line?: unknown; children?: ReactNode };
    if (p.line !== undefined) found = true;
    else if (p.children) found = hasLinks(p.children);
  });
  return found;
}

/* ---------- stepper ---------- */

const StepCtx = createContext<Hot | null>(null);

export function Step(_: { line?: string | number; caption: ReactNode; children?: ReactNode }) {
  return null; // rendered by Stepper
}

/**
 * Walk a diagram one step at a time; each <Step line> lights up code lines.
 * Pass the <Code> it steps through as `after`, so the highlight can reach it.
 */
export function Stepper({ code = "main", children, after }: { code?: string; children: ReactNode; after?: ReactNode }) {
  const steps = Children.toArray(children).filter(isValidElement) as React.ReactElement<{
    line?: string | number;
    caption: ReactNode;
    children?: ReactNode;
  }>[];
  const [i, setI] = useState(0);
  const step = steps[i];
  const go = (n: number) => setI(Math.max(0, Math.min(steps.length - 1, n)));
  const hot = step?.props.line !== undefined ? { code, lines: parseLines(step.props.line) } : null;
  useEffect(() => setI((n) => Math.min(n, steps.length - 1)), [steps.length]);
  if (!step) return null;
  return (
    <StepCtx.Provider value={hot}>
      <div
        className="stepper"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(i + 1), e.preventDefault();
          if (e.key === "ArrowLeft") go(i - 1), e.preventDefault();
        }}
      >
        <div className="step" key={i}>
          {step.props.children && <div className="figure-canvas">{step.props.children}</div>}
          <p className="step-cap">
            <span className="step-num">Step {i + 1}</span>
            {step.props.caption}
          </p>
        </div>
        <div className="step-bar">
          <button type="button" className="btn" disabled={i === 0} onClick={() => go(i - 1)}>
            ← Back
          </button>
          <div className="step-dots">
            {steps.map((_, k) => (
              <button key={k} type="button" aria-label={`Step ${k + 1}`} className={cx(k === i && "is-on")} onClick={() => go(k)} />
            ))}
          </div>
          <span className="step-count">
            {i + 1} / {steps.length}
          </span>
          <button type="button" className="btn" disabled={i === steps.length - 1} onClick={() => go(i + 1)}>
            Next →
          </button>
        </div>
      </div>
      {after}
    </StepCtx.Provider>
  );
}

/* ---------- prose blocks ---------- */

/** The real-world story the lesson's code models. `cast` maps each class in the code to its role in the story. */
export function Scenario({ title, cast, children }: { title: ReactNode; cast?: [string, ReactNode][]; children: ReactNode }) {
  return (
    <div className="scenario">
      <b className="blk-label">Scenario</b>
      <h3>{title}</h3>
      {children}
      {cast && (
        <div className="cast">
          {cast.map(([name, role]) => (
            <div key={name}>
              <code>{name}</code>
              <span>{role}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Recap({ items }: { items: ReactNode[] }) {
  return (
    <div className="recap">
      <b className="blk-label">Remember</b>
      <ul>
        {items.map((it, i) => (
          <li key={i}>{it}</li>
        ))}
      </ul>
    </div>
  );
}

export type CalloutKind = "analogy" | "tip" | "warn" | "trap" | "modern" | "rule";
export function Callout({ kind, title, children }: { kind: CalloutKind; title: ReactNode; children: ReactNode }) {
  return (
    <div className={cx("callout", `c-${kind}`)}>
      <b className="blk-label">{title}</b>
      <div>{children}</div>
    </div>
  );
}

export function Points({ children }: { children: ReactNode }) {
  return <ul className="points">{children}</ul>;
}

export function Compare({ children }: { children: ReactNode }) {
  return <div className="compare">{children}</div>;
}
export function Side({ kind = "plain", title, children }: { kind?: "good" | "bad" | "plain"; title: ReactNode; children: ReactNode }) {
  return (
    <div className={kind}>
      <b className="blk-label">{title}</b>
      {children}
    </div>
  );
}

export function Table({ head, rows }: { head: ReactNode[]; rows: ReactNode[][] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={c === "✓" ? "y" : c === "✗" ? "n" : undefined}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Predict-the-output card. Children = the explained answer. */
export function Trap({
  n,
  title,
  tag,
  q = "What happens?",
  children,
  code,
  ...rest
}: {
  n: number;
  title: ReactNode;
  tag?: string;
  q?: ReactNode;
  code?: string;
  output?: string;
  outputKind?: OutKind;
  children: ReactNode;
}) {
  return (
    <div className="trap" data-tag={tag}>
      <div className="trap-head">
        <span className="trap-num">#{String(n).padStart(2, "0")}</span>
        <h3 className="trap-title">{title}</h3>
        {tag && <span className="chip">{tag}</span>}
      </div>
      <p className="trap-q">{q}</p>
      {code && <Code id={`trap-${n}`} code={code} />}
      <details className="trap-answer">
        <summary>Show answer</summary>
        {rest.output !== undefined && (
          <div className="out-panel standalone">
            <span className={cx("answer-kind", `kind-${rest.outputKind ?? "ok"}`)}>{OUT_LABEL[rest.outputKind ?? "ok"]}</span>
            <pre className="out">{rest.output}</pre>
          </div>
        )}
        {children}
      </details>
    </div>
  );
}

export function QA({ level, q, children }: { level: "basic" | "mid" | "adv"; q: ReactNode; children: ReactNode }) {
  return (
    <details className="qa">
      <summary>
        <span className={cx("lvl", `lvl-${level}`)}>{level === "basic" ? "BASIC" : level === "mid" ? "INTER" : "ADV"}</span>
        <span>{q}</span>
      </summary>
      <div className="qa-body">{children}</div>
    </details>
  );
}
