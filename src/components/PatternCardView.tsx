import { useEffect, useState } from "react";
import { cx } from "../cx";
import type { FundamentalConcept, PatternCardData } from "../revision/session";
import { Icon } from "./Icon";

// The revision card for a pattern, and a concept with its worked example.
// Shared by the weekly sweep, the tracker's per-pattern panel and revision
// results, so a pattern reads the same everywhere.

/** Java with highlighting. The highlighter is loaded on first use, plain text until then. */
export function JavaSnippet({ code, className }: { code: string; className?: string }) {
  const [lines, setLines] = useState<string[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    import("../oop/highlight").then((m) => !cancelled && setLines(m.highlightLines(code)));
    return () => {
      cancelled = true;
    };
  }, [code]);
  return (
    <pre className={cx("m-0 overflow-x-auto font-mono text-caption leading-relaxed whitespace-pre", className)}>
      {lines ? lines.map((html, i) => <div key={i} dangerouslySetInnerHTML={{ __html: html || " " }} />) : code}
    </pre>
  );
}

function Label({ icon, children, className }: { icon: Parameters<typeof Icon>[0]["name"]; children: React.ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-center gap-1.5 text-micro font-bold uppercase tracking-wider mb-1.5", className ?? "text-faint")}>
      <Icon name={icon} className="size-3.5" />
      {children}
    </div>
  );
}

export function PatternCardView({ card, compact = false }: { card: PatternCardData; compact?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <div className={cx("grid gap-4", !compact && "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]")}>
        <div className="flex flex-col gap-4 min-w-0">
          <section>
            <Label icon="target" className="text-accent">Spot it when</Label>
            <ul className="m-0 p-0 list-none flex flex-wrap gap-1.5">
              {card.spot.map((s) => (
                <li key={s} className="rounded-full border border-accent-line bg-accent-soft px-2.5 py-0.5 text-caption text-fg leading-snug">
                  {s}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <Label icon="brain">The idea</Label>
            <p className="m-0 text-body leading-relaxed text-fg">{card.idea}</p>
          </section>
          <section className="rounded-lg border border-hard/30 bg-hard-soft px-3 py-2.5">
            <Label icon="alert" className="text-hard">The tricky part</Label>
            <p className="m-0 text-body leading-relaxed text-fg">{card.trick}</p>
          </section>
        </div>

        <section className="rounded-lg border border-border bg-sunken p-3 min-w-0">
          <Label icon="play">Worked example</Label>
          <p className="m-0 mb-2.5 font-mono text-caption text-fg leading-relaxed break-words">{card.trace.problem}</p>
          <ol className="m-0 p-0 list-none flex flex-col">
            {card.trace.steps.map((s, i) => (
              <li key={i} className="relative flex gap-2.5 pb-2 last:pb-0">
                <span className="relative z-10 grid size-5 shrink-0 place-items-center rounded-full bg-surface border border-border-strong text-[10px] font-bold text-muted tabular-nums">
                  {i + 1}
                </span>
                {i < card.trace.steps.length - 1 && <span className="absolute left-[9.5px] top-5 bottom-0 w-px bg-border-strong" aria-hidden />}
                <span className="font-mono text-caption leading-relaxed text-muted pt-px min-w-0 break-words">{s}</span>
              </li>
            ))}
          </ol>
          <div className="mt-2.5 flex items-center gap-2 text-caption">
            <span className="font-bold uppercase tracking-wider text-micro text-easy">Answer</span>
            <span className="font-mono rounded-md bg-easy-soft text-easy px-2 py-0.5 break-all">{card.trace.result}</span>
          </div>
        </section>
      </div>

      <section className="rounded-lg border border-border overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-surface border-b border-border">
          <span className="flex items-center gap-1.5 text-micro font-bold uppercase tracking-wider text-faint">
            <Icon name="code" className="size-3.5" />
            Template
          </span>
          <span className="font-mono text-micro text-muted">{card.cost}</span>
        </div>
        <JavaSnippet code={card.template} className="p-3 bg-sunken" />
      </section>
    </div>
  );
}

/** A concept: the question, what an answer covers, and a concrete example. */
export function ConceptView({ concept, showPoints = true }: { concept: FundamentalConcept; showPoints?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-ui font-semibold flex items-start gap-2 leading-snug">
        <span className="min-w-0">{concept.prompt}</span>
        {concept.criticality === "core" && <span className="pill bg-accent-soft text-accent shrink-0 uppercase tracking-wider">core</span>}
      </div>
      {showPoints && (
        <ul className="list-none p-0 mt-1.5 mb-0 flex flex-col gap-1">
          {concept.expectedConcepts.map((point) => (
            <li key={point} className="flex items-start gap-1.5 text-caption text-muted">
              <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent/50" aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
      )}
      {(concept.example || concept.code) && (
        <div className="mt-2 rounded-md border-l-2 border-accent bg-accent-soft/60 px-2.5 py-1.5">
          <div className="text-micro font-bold uppercase tracking-wider text-accent mb-0.5">Example</div>
          {concept.example && <p className="m-0 font-mono text-caption leading-relaxed text-fg whitespace-pre-wrap break-words">{concept.example}</p>}
          {concept.code && <JavaSnippet code={concept.code} className="mt-1.5" />}
        </div>
      )}
    </div>
  );
}
