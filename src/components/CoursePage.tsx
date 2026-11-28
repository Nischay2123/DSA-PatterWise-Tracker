import { useEffect, useMemo, useState } from "react";
import { cx } from "../cx";
import { usePersistentFlag } from "../usePersistentFlag";
import { Icon } from "./Icon";
import { Callout, CodeScope, LinkScope, setPredictFirst, usePredictFirst, type Lesson } from "../oop/kit";
import { checksFor, loadChecks, saveChecks } from "../oop/checks";
import { COURSES } from "../core/courses";
import { CourseCtx, usePlanState, VerdictPill } from "../core/kit";
import { planMeta, rowOf, VERDICT_LABEL, verdictOf, type CourseSkill } from "../core/plan/data";
import { allTicked, itemsDone, onlyEssentials, readJSON, writeJSON, type Checks, type CoreDone } from "../core/progress";
import type { CoreLesson, CourseId } from "../core/types";
import "../oop/oop.css";

// One page per course (OOP in Java, SQL, DBMS, Operating Systems), one lesson at
// a time at `${course.base}/<lesson>`. The plan picked on the Study plan page
// marks each lesson Do fully / Essentials only / Skip for now; the pager jumps
// over skipped lessons. A lesson is done when its "Done when" list is ticked.

const loaded = new Map<CourseSkill, Lesson[]>();

export default function CoursePage({ courseId, lessonId, onNavigate }: { courseId: CourseSkill; lessonId?: string; onNavigate: (hash: string) => void }) {
  const course = COURSES[courseId];
  const isOop = courseId === "oop";
  const visitedKey = isOop ? "oop_visited" : "core_visited";
  const keyOf = (id: string) => (isOop ? id : `${courseId}/${id}`);
  // core_done keys: OOP lessons keep only "essentials done" there, under "oop/<id>".
  const doneKeyOf = (id: string) => `${courseId}/${id}`;

  const [lessons, setLessons] = useState<Lesson[] | null>(() => loaded.get(courseId) ?? null);
  const [visited, setVisited] = useState<Record<string, 1>>(() => readJSON(visitedKey, {}));
  const [done, setDone] = useState<CoreDone>(() => readJSON("core_done", {}));
  const [checks, setChecks] = useState<Checks>(loadChecks);
  const [navOpen, setNavOpen] = usePersistentFlag(isOop ? "oop_nav_open" : "core_nav_open", true);
  const [{ plan }] = usePlanState();
  const predict = usePredictFirst();

  useEffect(() => {
    if (loaded.has(courseId)) return;
    let live = true;
    course.load().then((ls) => {
      loaded.set(courseId, ls);
      if (live) setLessons(ls);
    });
    return () => {
      live = false;
    };
  }, [course, courseId]);

  const list = lessons ?? [];
  const idx = Math.max(0, list.findIndex((l) => l.id === lessonId));
  const lesson = list[idx];
  const key = lesson ? keyOf(lesson.id) : "";
  const doneKey = lesson ? doneKeyOf(lesson.id) : "";

  // Each lesson: record the visit (once, so reopening doesn't queue a sync),
  // and pick up ticks saved elsewhere since this page opened -- it stays
  // mounted across lessons, and the Mastery checklist keeps its own copy.
  // Scrolling to the top is App's job, so a sync or import remounting this
  // page doesn't move the reader.
  useEffect(() => {
    if (!key) return;
    const v = readJSON<Record<string, 1>>(visitedKey, {});
    if (!v[key]) writeJSON(visitedKey, { ...v, [key]: 1 });
    setVisited({ ...v, [key]: 1 });
    setDone(readJSON("core_done", {}));
    setChecks(loadChecks());
  }, [key, visitedKey]);

  const groups = useMemo(() => {
    const m = new Map<string, Lesson[]>();
    for (const l of list) m.set(l.module, [...(m.get(l.module) ?? []), l]);
    return [...m];
  }, [list]);

  const verdict = (l: Lesson) => (plan ? verdictOf(plan, courseId, l.id) : null);
  const fullyDone = (l: Lesson) => (isOop ? itemsDone(checksFor(l.id).map(([id]) => id), checks) : allTicked(done[doneKeyOf(l.id)]));
  const isDone = (l: Lesson) => fullyDone(l) || (verdict(l) === "ess" && done[doneKeyOf(l.id)]?.th === 1);
  // Essentials ticked under an earlier plan that this plan wants done in full.
  const isPartial = (l: Lesson) => onlyEssentials(fullyDone(l), done[doneKeyOf(l.id)], verdict(l));
  const counted = list.filter((l) => rowOf(courseId, l.id));
  const doneCount = counted.filter(isDone).length;
  const inLane = (l: Lesson) => verdict(l) !== "skip";
  const prev = list.slice(0, idx).reverse().find(inLane);
  const next = list.slice(idx + 1).find(inLane);

  // Writes start from what's saved, not this page's copy, so they can't undo a tick made elsewhere.
  const saveDone = (fn: (cur: CoreDone[string] | undefined) => CoreDone[string]) => {
    const d = readJSON<CoreDone>("core_done", {});
    const nextDone = { ...d, [doneKey]: fn(d[doneKey]) };
    writeJSON("core_done", nextDone);
    setDone(nextDone);
  };
  const toggle = (i: number, total: number) =>
    saveDone((cur) => {
      const t0 = cur?.t ?? [];
      const t = t0.includes(i) ? t0.filter((x) => x !== i) : [...t0, i].sort((a, b) => a - b);
      return { ...cur, t, n: total };
    });
  const toggleEssentials = () =>
    saveDone((cur) => {
      const { th, ...rest } = cur ?? { t: [], n: 0 };
      return th ? rest : { ...rest, th: 1 };
    });
  const setCheck = (id: string, v: boolean) => {
    const nextChecks = { ...loadChecks(), [id]: v };
    setChecks(nextChecks);
    saveChecks(nextChecks);
  };

  const href = (l: Lesson) => `${course.base}/${l.id}`;
  const status = (l: Lesson) => (isDone(l) ? "done" : isPartial(l) ? "essentials done" : visited[keyOf(l.id)] ? "opened" : "");
  const dot = (l: Lesson) =>
    isDone(l) ? "bg-easy border-easy" : visited[keyOf(l.id)] ? "border-easy" : l.id === lesson?.id ? "border-accent" : "border-faint";

  if (!lesson) {
    return (
      <div className="oop">
        <p className="text-caption text-muted">{lessons ? "No lessons here yet." : "Loading the course…"}</p>
      </div>
    );
  }

  const { Body } = lesson;
  const core = lesson as CoreLesson;
  const row = rowOf(courseId, lesson.id);
  const v = verdict(lesson);
  const items = isOop ? checksFor(lesson.id) : [];
  const numberInModule = list.filter((l) => l.module === lesson.module).indexOf(lesson) + 1;
  const isOverview = !isOop ? core.tier === "start" : lesson.id === "home";

  return (
    <div className="oop">
      <div className={cx(navOpen && "lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10")}>
        {navOpen && (
          <nav aria-label="Lessons" className="max-lg:hidden sticky top-5 self-start max-h-[calc(100vh-2.5rem)] overflow-y-auto pr-1 pb-6 text-ui">
            <div className="flex items-center mb-3">
              <span className="font-display font-bold text-head">{course.title}</span>
              <span className="ml-auto mr-1 pill bg-accent-soft text-accent tabular-nums" title="Lessons whose Done-when list is fully ticked">
                {doneCount}/{counted.length}
              </span>
              <button type="button" className="icon-btn" aria-label="Hide lesson list" title="Hide lesson list" onClick={() => setNavOpen(false)}>
                <Icon name="chevronLeft" className="size-4" />
              </button>
            </div>
            {plan && (
              <a href="#/plan" className="block mb-3 text-micro text-muted no-underline! hover:text-fg">
                Plan: <b className="text-fg">{planMeta(plan).label}</b> · change
              </a>
            )}
            {groups.map(([mod, ls]) => (
              <div key={mod} className="mb-3.5">
                <div className="text-micro font-bold uppercase tracking-wider text-faint py-1">{mod}</div>
                {ls.map((l) => {
                  const lv = verdict(l);
                  return (
                    <a
                      key={l.id}
                      href={href(l)}
                      aria-current={l.id === lesson.id ? "page" : undefined}
                      className={cx(
                        "flex items-center gap-2 rounded-md px-2 py-1.5 no-underline! leading-snug",
                        l.id === lesson.id ? "bg-accent-soft text-fg font-semibold" : lv === "skip" ? "text-faint hover:bg-row-hover" : "text-muted hover:bg-row-hover hover:text-fg"
                      )}
                    >
                      <span className={cx("size-2 shrink-0 rounded-full border-[1.5px]", dot(l))} />
                      {status(l) && <span className="sr-only">({status(l)})</span>}
                      <span className="min-w-0">{l.title}</span>
                      {isPartial(l) ? (
                        <span className="ml-auto fast-pill fast-ess" title="Essentials done; your plan now asks for the whole lesson">
                          Finish
                        </span>
                      ) : (
                        lv &&
                        lv !== "do" && (
                          <span className="ml-auto">
                            <VerdictPill v={lv} />
                          </span>
                        )
                      )}
                    </a>
                  );
                })}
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
                {doneCount}/{counted.length}
              </span>
            </button>
          )}
          <label className="lg:hidden flex items-center gap-2 mb-4">
            <span className="sr-only">Jump to lesson</span>
            <select className="field" value={lesson.id} onChange={(e) => onNavigate(`${course.base}/${e.target.value}`)}>
              {groups.map(([mod, ls]) => (
                <optgroup key={mod} label={mod}>
                  {ls.map((l) => (
                    <option key={l.id} value={l.id}>
                      {isDone(l) ? "✓ " : ""}
                      {l.title}
                      {isPartial(l) ? " (essentials done, finish the rest)" : verdict(l) === "skip" ? " (skip)" : verdict(l) === "ess" ? " (essentials)" : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <span className="pill bg-accent-soft text-accent tabular-nums shrink-0">
              {doneCount}/{counted.length}
            </span>
          </label>

          <article key={key}>
            <header className="lesson-head">
              <p className="eyebrow">
                {lesson.module}
                {!isOverview && ` · Lesson ${numberInModule}`}
              </p>
              <h1>{lesson.heading ?? lesson.title}</h1>
              {lesson.lede && <p className="lede">{lesson.lede}</p>}
              {row && (
                <div className="meta">
                  {core.step && (
                    <span>
                      Step <b>{core.step}</b>
                    </span>
                  )}
                  {!isOop && (
                    <span>
                      <b>{core.tier === "rev" ? "Revision" : `Tier ${core.tier}`}</b>
                      {core.tier === 1 ? " · foundation + interview" : core.tier === 2 ? " · deep engineer" : ""}
                    </span>
                  )}
                  <span>
                    <b>~{row.hours} h</b> with practice
                  </span>
                  <span>
                    {plan ? (
                      <>
                        Your plan ({planMeta(plan).label}): <b>{VERDICT_LABEL[v!]}</b> · <a href="#/plan">change</a>
                      </>
                    ) : (
                      <a href="#/plan">Pick a study plan</a>
                    )}
                  </span>
                </div>
              )}
              <div className="meta">
                <button
                  type="button"
                  className="btn"
                  aria-pressed={predict}
                  title="When on, every code output stays hidden until you have guessed it"
                  onClick={() => setPredictFirst(!predict)}
                >
                  Predict first: {predict ? "on" : "off"}
                </button>
              </div>
              {lesson.meta && <div className="meta">{lesson.meta}</div>}
            </header>

            {plan && v === "ess" && row && (
              <Callout kind="fast" title={`Your plan (${planMeta(plan).label}): essentials only`}>
                <p>{row.ess}</p>
                <label className="check">
                  <input type="checkbox" checked={done[doneKey]?.th === 1} onChange={toggleEssentials} />
                  <span>
                    I've done the essentials. (That marks this lesson done for your plan; the full Done-when list below is
                    optional.)
                  </span>
                </label>
              </Callout>
            )}
            {plan && isPartial(lesson) && (
              <Callout kind="fast" title="Essentials done, finish the rest">
                <p>
                  You did this lesson's essentials under an earlier plan. Your plan ({planMeta(plan).label}) asks for the whole
                  lesson, so it turns green when every Done-when item below is ticked.
                </p>
              </Callout>
            )}
            {plan && v === "skip" && row && (
              <Callout kind="fast" title={`Your plan (${planMeta(plan).label}): skip for now`}>
                <p>{row.ifAsked ?? "Not needed for your plan. Come back to it later; any ticks you add still count."}</p>
              </Callout>
            )}

            <CourseCtx.Provider value={isOop ? null : { course: courseId as CourseId, lessons: list, lessonId: lesson.id, ticks: done[doneKey]?.t ?? [], toggle }}>
              <CodeScope id={isOop ? lesson.id : `${courseId}-${lesson.id}`}>
                <LinkScope>
                  <Body />
                </LinkScope>
              </CodeScope>
            </CourseCtx.Provider>

            {items.length > 0 && (
              <div className="done-when">
                <b className="blk-label">
                  Done when · {items.filter(([id]) => checks[id]).length}/{items.length}
                </b>
                {items.map(([id, text]) => (
                  <label key={id} className="check">
                    <input type="checkbox" checked={!!checks[id]} onChange={(e) => setCheck(id, e.target.checked)} />
                    <span>{text}</span>
                  </label>
                ))}
                <p className="text-micro text-faint mt-2 mb-0">
                  These are this lesson's items from the <a href="#/oop-java/checklist">Mastery checklist</a>; a tick here is a tick there.
                </p>
              </div>
            )}
          </article>

          <nav className="grid grid-cols-2 gap-3 mt-14 pt-6 border-t border-border" aria-label="Lesson pager">
            {prev ? (
              <a href={href(prev)} className="card p-3.5 no-underline! hover:border-accent min-w-0">
                <div className="text-micro font-bold uppercase tracking-wider text-faint">← Previous</div>
                <div className="font-semibold text-body text-fg truncate">{prev.title}</div>
              </a>
            ) : (
              <span />
            )}
            {next && (
              <a href={href(next)} className="card p-3.5 no-underline! hover:border-accent text-right min-w-0">
                <div className="text-micro font-bold uppercase tracking-wider text-faint">Next →</div>
                <div className="font-semibold text-body text-fg truncate">{next.title}</div>
              </a>
            )}
          </nav>
        </div>
      </div>
    </div>
  );
}
