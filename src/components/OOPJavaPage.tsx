import { useEffect, useMemo, useState } from "react";
import { cx } from "../cx";
import { usePersistentFlag } from "../usePersistentFlag";
import { Icon } from "./Icon";
import { CodeScope, LinkScope } from "../oop/kit";
import { LESSONS } from "../oop/lessons";
import "../oop/oop.css";

const VISITED_KEY = "oop_visited";
function readVisited(): Record<string, 1> {
  try {
    return JSON.parse(localStorage.getItem(VISITED_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

// The OOP in Java course: one lesson at a time at #/oop-java/<lesson-id>.
export default function OOPJavaPage({ lessonId, onNavigate }: { lessonId?: string; onNavigate: (hash: string) => void }) {
  const idx = Math.max(0, LESSONS.findIndex((l) => l.id === lessonId));
  const lesson = LESSONS[idx];
  const [visited, setVisited] = useState(readVisited);
  const [navOpen, setNavOpen] = usePersistentFlag("oop_nav_open", true);

  useEffect(() => {
    setVisited((v) => {
      const next = { ...v, [lesson.id]: 1 as const };
      try {
        localStorage.setItem(VISITED_KEY, JSON.stringify(next));
      } catch {
        /* private mode: progress just isn't kept */
      }
      return next;
    });
    window.scrollTo(0, 0);
  }, [lesson.id]);

  const groups = useMemo(() => {
    const m = new Map<string, typeof LESSONS>();
    for (const l of LESSONS) m.set(l.module, [...(m.get(l.module) ?? []), l]);
    return [...m];
  }, []);
  const numberInModule = LESSONS.filter((l) => l.module === lesson.module).indexOf(lesson) + 1;
  const prev = LESSONS[idx - 1];
  const next = LESSONS[idx + 1];
  const seen = LESSONS.filter((l) => visited[l.id]).length;
  const go = (id: string) => onNavigate(`#/oop-java/${id}`);
  const { Body } = lesson;

  return (
    <div className={cx("oop", navOpen && "lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10")}>
      {navOpen && (
      <nav aria-label="Lessons" className="max-lg:hidden sticky top-5 self-start max-h-[calc(100vh-2.5rem)] overflow-y-auto pr-1 pb-6 text-ui">
        <div className="flex items-center mb-3">
          <span className="font-display font-bold text-head">OOP in Java</span>
          <span className="ml-auto mr-1 pill bg-accent-soft text-accent tabular-nums" title="Lessons you have opened">
            {seen}/{LESSONS.length}
          </span>
          <button type="button" className="icon-btn" aria-label="Hide lesson list" title="Hide lesson list" onClick={() => setNavOpen(false)}>
            <Icon name="chevronLeft" className="size-4" />
          </button>
        </div>
        {groups.map(([mod, ls]) => (
          <div key={mod} className="mb-3.5">
            <div className="text-micro font-bold uppercase tracking-wider text-faint py-1">{mod}</div>
            {ls.map((l) => (
              <a
                key={l.id}
                href={`#/oop-java/${l.id}`}
                aria-current={l.id === lesson.id ? "page" : undefined}
                className={cx(
                  "flex items-center gap-2 rounded-md px-2 py-1.5 no-underline! leading-snug",
                  l.id === lesson.id ? "bg-accent-soft text-fg font-semibold" : "text-muted hover:bg-row-hover hover:text-fg"
                )}
              >
                <span
                  className={cx(
                    "size-2 shrink-0 rounded-full border-[1.5px]",
                    visited[l.id] ? "bg-easy border-easy" : l.id === lesson.id ? "border-accent" : "border-faint"
                  )}
                />
                {l.title}
              </a>
            ))}
          </div>
        ))}
      </nav>
      )}

      <div className={cx("min-w-0 max-w-[50rem]", !navOpen && "mx-auto")}>
        {!navOpen && (
          <button type="button" className="max-lg:hidden btn mb-4" onClick={() => setNavOpen(true)}>
            <Icon name="menu" className="size-4" />
            Lessons
            <span className="tabular-nums text-faint">
              {seen}/{LESSONS.length}
            </span>
          </button>
        )}
        <label className="lg:hidden flex items-center gap-2 mb-4">
          <span className="sr-only">Jump to lesson</span>
          <select className="field" value={lesson.id} onChange={(e) => go(e.target.value)}>
            {groups.map(([mod, ls]) => (
              <optgroup key={mod} label={mod}>
                {ls.map((l) => (
                  <option key={l.id} value={l.id}>
                    {visited[l.id] ? "✓ " : ""}
                    {l.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <span className="pill bg-accent-soft text-accent tabular-nums shrink-0">
            {seen}/{LESSONS.length}
          </span>
        </label>

        <article key={lesson.id}>
          <header className="lesson-head">
            <p className="eyebrow">
              {lesson.module}
              {lesson.id !== "home" && ` · Lesson ${numberInModule}`}
            </p>
            <h1>{lesson.heading ?? lesson.title}</h1>
            {lesson.lede && <p className="lede">{lesson.lede}</p>}
            {lesson.meta && <div className="meta">{lesson.meta}</div>}
          </header>
          <CodeScope id={lesson.id}>
            <LinkScope>
              <Body />
            </LinkScope>
          </CodeScope>
        </article>

        <nav className="grid grid-cols-2 gap-3 mt-14 pt-6 border-t border-border" aria-label="Lesson pager">
          {prev ? (
            <a href={`#/oop-java/${prev.id}`} className="card p-3.5 no-underline! hover:border-accent min-w-0">
              <div className="text-micro font-bold uppercase tracking-wider text-faint">← Previous</div>
              <div className="font-semibold text-body text-fg truncate">{prev.title}</div>
            </a>
          ) : (
            <span />
          )}
          {next && (
            <a href={`#/oop-java/${next.id}`} className="card p-3.5 no-underline! hover:border-accent text-right min-w-0">
              <div className="text-micro font-bold uppercase tracking-wider text-faint">Next →</div>
              <div className="font-semibold text-body text-fg truncate">{next.title}</div>
            </a>
          )}
        </nav>
      </div>
    </div>
  );
}
