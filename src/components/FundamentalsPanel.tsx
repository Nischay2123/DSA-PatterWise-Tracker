import { getFundamentalsForPattern, getPatternCard } from "../revision/session";
import { Icon } from "./Icon";
import { ConceptView, PatternCardView } from "./PatternCardView";

// Makes data/fundamentals.json readable while simply browsing the tracker.
// Until this existed, the 550 authored concepts were only reachable from
// inside a revision session -- 4 at a time, and only once a topic was both
// >=75% complete and due -- so in practice most of the material could never
// be read at all.
//
// Deliberately NOT marked data-accordion: useFilterAccordions force-opens
// every [data-accordion] whose subtree has a visible .problem-row and
// snapshots its state to restore later. This panel is neither a problem list
// nor something a search should fling open, so it stays outside that system.
export function FundamentalsPanel({ patternId }: { patternId: string }) {
  const concepts = getFundamentalsForPattern(patternId);
  const card = getPatternCard(patternId);
  if (concepts.length === 0 && !card) return null;

  return (
    <details className="group/fundamentals mb-2">
      <summary
        className="disclosure inline-flex items-center gap-1.5 rounded-full border border-border bg-bg
          py-1 px-2.5 text-micro font-semibold text-muted hover:text-accent hover:border-accent-line"
      >
        <Icon name="brain" className="size-3.5" />
        {card ? "Pattern card" : "Fundamentals"}
        <span className="tabular-nums text-faint">{concepts.length}</span>
        <Icon
          name="chevronDown"
          className="size-3 transition-transform group-open/fundamentals:rotate-180"
        />
      </summary>
      <div className="mt-2 mb-3 rounded-lg border border-border bg-surface p-3 md:p-4 flex flex-col gap-5">
        {card && <PatternCardView card={card} />}
        {concepts.length > 0 && (
          <section>
            <div className="text-micro font-bold uppercase tracking-wider text-faint mb-2.5">Concepts</div>
            <div className="flex flex-col gap-4">
              {concepts.map((concept) => (
                <ConceptView key={concept.id} concept={concept} />
              ))}
            </div>
          </section>
        )}
      </div>
    </details>
  );
}
