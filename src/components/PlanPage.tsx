import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore } from "../context";
import { cx } from "../cx";
import { getState } from "../store";
import { GOAL_PRESETS, goalPresetId, resolveGoal } from "../revision/goal";
import { checksFor, loadChecks } from "../oop/checks";
import { usePlanState, VerdictPill } from "../core/kit";
import { HowBody, LastBody } from "../core/plan/guide";
import {
  checkKey,
  DSA_TOPICS,
  dsaHours,
  dsaProblems,
  hoursFor,
  PHASES,
  phaseHours,
  planHours,
  phaseHoursFirstTime,
  planHoursFirstTime,
  FIRST_TIME,
  planMeta,
  PLANS,
  presetLabel,
  ROWS,
  SKILL_IDS,
  SKILLS,
  verdictOf,
  type CourseSkill,
  type Phase,
  type PlanId,
  type SkillId,
} from "../core/plan/data";
import {
  allTicked,
  isoDay,
  itemsDone,
  migratePlanChecks,
  onlyEssentials,
  pickPlan,
  readJSON,
  startForWeek,
  weekOf,
  writeJSON,
  type Checks,
  type CoreDone,
} from "../core/progress";
import "../oop/oop.css";

// The Study plan: pick a timeline and the skills you want. Every lesson and DSA
// topic gets a verdict, a week block and a status taken from the course pages'
// ticks and the Tracker's solved problems. Views live at #/plan[/topics|/last-2-weeks|/how].

const VIEWS = [
  { id: "", label: "Week by week" },
  { id: "topics", label: "Every topic" },
  { id: "last-2-weeks", label: "Final revision" },
  { id: "how", label: "How to study" },
];

const lessonHref = (skill: CourseSkill, id: string) => (skill === "oop" ? `#/oop-java/${id}` : `#/${skill}/${id}`);
const round = (h: number) => (h >= 10 ? Math.round(h) : Math.round(h * 2) / 2);
const mins = (h: number) => Math.max(5, Math.round((h * 60) / 5) * 5);
const fmtHours = (h: number) => (h <= 0 ? "" : h < 1 ? `~${mins(h)} min` : `~${round(h)} h`);
/** "~20–30 min" or "~1–1.5 h": low is the estimate, high is a first-time solve. */
const fmtRange = (lo: number, hi = lo) =>
  hi < 1 ? (mins(hi) > mins(lo) ? `~${mins(lo)}–${mins(hi)} min` : fmtHours(lo)) : round(hi) > round(lo) ? `~${round(lo)}–${round(hi)} h` : fmtHours(lo);
/** "20" or "20–24": whole hours, low to first-time high. */
const span = (lo: number, hi: number) => (Math.round(hi) > Math.round(lo) ? `${Math.round(lo)}–${Math.round(hi)}` : `${Math.round(lo)}`);
const isCourse = (s: SkillId): s is CourseSkill => s !== "dsa";

// "Not now" on Next up: set aside for this browser session only.
const NOT_NOW = "plan_not_now";
function readNotNow(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(NOT_NOW) || "[]");
  } catch {
    return [];
  }
}
function writeNotNow(ids: string[]) {
  try {
    sessionStorage.setItem(NOT_NOW, JSON.stringify(ids));
  } catch {
    /* not remembered */
  }
}

const PARTIAL = "essentials done, finish the rest";

export default function PlanPage({ view = "" }: { view?: string }) {
  const [state, setState] = usePlanState();
  const { plan, skills } = state;
  const { store, v2Store, dispatchV2 } = useStore();
  // Read once per visit: the course pages write these while you study.
  const snap = useMemo(
    () => ({
      done: readJSON<CoreDone>("core_done", {}),
      visited: readJSON<Record<string, 1>>("core_visited", {}),
      oopVisited: readJSON<Record<string, 1>>("oop_visited", {}),
      checks: loadChecks(),
    }),
    []
  );
  const [planChecks, setPlanChecks] = useState<Checks>(() => migratePlanChecks(readJSON("plan_checks", {})));
  const [notNow, setNotNow] = useState<string[]>(readNotNow);
  const [notice, setNotice] = useState<string | null>(null);
  const currentRef = useRef<HTMLElement>(null);

  // Ticks saved by position (before keys by words) are moved once.
  useEffect(() => {
    const raw = readJSON<Checks>("plan_checks", {});
    const moved = migratePlanChecks(raw);
    if (JSON.stringify(moved) !== JSON.stringify(raw)) writeJSON("plan_checks", moved);
  }, []);

  const tickPhase = (k: string) => {
    const cur = migratePlanChecks(readJSON<Checks>("plan_checks", {}));
    const next = { ...cur, [k]: !cur[k] };
    setPlanChecks(next);
    writeJSON("plan_checks", next);
  };

  const entryOf = (skill: CourseSkill, id: string) => snap.done[`${skill}/${id}`];
  const fullyDone = (skill: CourseSkill, id: string) =>
    skill === "oop" ? itemsDone(checksFor(id).map(([c]) => c), snap.checks) : allTicked(entryOf(skill, id));
  const isDone = (skill: CourseSkill, id: string, p: PlanId) =>
    fullyDone(skill, id) || (verdictOf(p, skill, id) === "ess" && entryOf(skill, id)?.th === 1);
  const isPartial = (skill: CourseSkill, id: string, p: PlanId) => onlyEssentials(fullyDone(skill, id), entryOf(skill, id), verdictOf(p, skill, id));
  const isOpened = (skill: CourseSkill, id: string) => (skill === "oop" ? !!snap.oopVisited[id] : !!snap.visited[`${skill}/${id}`]);
  const solved = (id: string) => getState(store, id).done;

  const pick = (id: PlanId | null) => {
    if (id === plan) return;
    if (plan && id) {
      let changed = 0;
      let partial = 0;
      for (const s of skills) {
        if (!isCourse(s)) continue;
        for (const r of ROWS[s]) {
          if (verdictOf(plan, s, r.id) !== verdictOf(id, s, r.id)) changed++;
          if (isPartial(s, r.id, id) && !isPartial(s, r.id, plan)) partial++;
        }
      }
      setNotice(
        `Switched to ${planMeta(id).label}, starting this week. ${changed} ${changed === 1 ? "lesson has" : "lessons have"} a different label now.` +
          (partial ? ` ${partial} you finished as essentials now ${partial === 1 ? "asks" : "ask"} for the whole lesson; ${partial === 1 ? "it shows" : "they show"} as "${PARTIAL}".` : "") +
          " No ticks were lost."
      );
    } else setNotice(null);
    setState(pickPlan(state, id, new Date()));
  };
  const toggleSkill = (s: SkillId) => {
    const next = skills.includes(s) ? skills.filter((x) => x !== s) : SKILL_IDS.filter((x) => x === s || skills.includes(x));
    if (next.length) setState({ ...state, skills: next });
  };

  // Progress per skill in the chosen plan: done / in plan, plus finished lessons the plan skips.
  const progress = (s: SkillId, p: PlanId, preset: string) => {
    if (s === "dsa") {
      const qs = DSA_TOPICS.flatMap((t) => dsaProblems(p, t.id, preset));
      return { done: qs.filter((q) => solved(q.id)).length, total: qs.length, extra: 0 };
    }
    const rows = ROWS[s];
    const inPlan = rows.filter((r) => verdictOf(p, s, r.id) !== "skip");
    return {
      done: inPlan.filter((r) => isDone(s, r.id, p)).length,
      total: inPlan.length,
      extra: rows.filter((r) => verdictOf(p, s, r.id) === "skip" && isDone(s, r.id, p)).length,
    };
  };

  const meta = plan ? planMeta(plan) : null;
  const preset = (meta && state.list) || meta?.dsaPreset || "";
  const today = new Date();
  const week = plan && state.start ? weekOf(state.start, today) : null;
  const curIdx = plan && week ? PHASES[plan].findIndex((p) => week >= p.from && week <= p.to) : -1;

  // Open the week view at the current block.
  useEffect(() => {
    if (view !== "" || curIdx < 0) return;
    const id = requestAnimationFrame(() => currentRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
    return () => cancelAnimationFrame(id);
  }, [view, curIdx]);

  const head = (
    <header className="lesson-head">
      <p className="eyebrow">DSA · OOP · SQL · DBMS · OS</p>
      <h1>Study plan</h1>
      <p className="lede">
        Pick how much time you have. Every topic in every skill gets a label: <b>Do fully</b>, <b>Essentials only</b> or{" "}
        <b>Skip for now</b>. Follow all five skills or only the ones you need; ticks from the course pages and problems solved on
        the Tracker show up here.
      </p>
    </header>
  );

  const picker = (
    <>
      <fieldset>
        <legend className="sr-only">Plan</legend>
        <div className="plan-seg">
          {PLANS.map((p) => {
            const pre = p.id === plan ? preset : undefined;
            const h = planHours(p.id, skills, pre) / p.weeks;
            const hi = planHoursFirstTime(p.id, skills, pre) / p.weeks;
            return (
              <label key={p.id} className="plan-opt">
                <input type="radio" name="plan" checked={plan === p.id} onChange={() => pick(p.id)} />
                <span className="t">{p.label}</span>
                <span className="n">{p.name}</span>
                <span className="h">≈ {span(h, hi)} h/week</span>
              </label>
            );
          })}
          <label className="plan-opt">
            <input type="radio" name="plan" checked={plan === null} onChange={() => pick(null)} />
            <span className="t">No plan</span>
            <span className="n">Study in any order; no labels</span>
          </label>
        </div>
      </fieldset>
      <fieldset>
        <legend className="sr-only">Skills</legend>
        <div className="skill-chips">
          {SKILL_IDS.map((s) => {
            const pr = plan ? progress(s, plan, preset) : null;
            const only = skills.length === 1 && skills[0] === s;
            return (
              <label key={s} className="skill-chip">
                <input type="checkbox" checked={skills.includes(s)} disabled={only} onChange={() => toggleSkill(s)} />
                {only && <span className="sr-only">(keep at least one skill)</span>}
                {SKILLS[s].short}
                {pr && (
                  <span className="p">
                    {pr.done}/{pr.total}
                    {pr.extra > 0 && ` +${pr.extra}`}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );

  const savedNote = (
    <p className="text-micro text-faint">
      Course ticks, your plan and DSA progress are all saved in your backups, and sync to your other devices when sync is on.
      Switching plans never loses ticks.
    </p>
  );

  if (!plan || !meta) {
    return (
      <div className="oop max-w-[60rem] mx-auto">
        {head}
        {picker}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Plan</th>
                <th>For you if</th>
                <th>DSA list</th>
                <th>Hours</th>
              </tr>
            </thead>
            <tbody>
              {PLANS.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b>{p.label}</b> · {p.name}
                  </td>
                  <td>{p.forWhom}</td>
                  <td>
                    {presetLabel(p.dsaPreset)}
                    {p.altPreset && <span className="text-faint"> or {presetLabel(p.altPreset)}</span>}
                  </td>
                  <td>≈ {Math.round(planHours(p.id, skills) / p.weeks)} h/week</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-muted">
          Pick a plan above to see it week by week. Your plan starts the week you pick it, and you can switch at any time.
        </p>
        {savedNote}
      </div>
    );
  }

  const total = planHours(plan, skills, preset);
  const perWeek = total / meta.weeks;
  const highWeek = planHoursFirstTime(plan, skills, preset) / meta.weeks;
  const listLabel = presetLabel(preset);
  const trackerFollows = goalPresetId(resolveGoal(v2Store.settings));
  const trackerList = GOAL_PRESETS.find((g) => g.id === trackerFollows)?.label ?? "a custom goal";
  const follow = () => {
    const goal = GOAL_PRESETS.find((g) => g.id === preset)?.goal;
    if (goal) dispatchV2({ type: "SET_SETTINGS", patch: { goal } });
  };
  const trackerButton =
    trackerFollows !== preset ? (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span className="text-muted">Your Tracker follows {trackerList}.</span>
        <button type="button" className="btn" onClick={follow}>
          Make the Tracker follow {listLabel}
        </button>
      </span>
    ) : null;
  const restartAt = (from: number) => setState({ ...state, start: startForWeek(from, new Date()) });
  const pastEnd = week !== null && week > meta.weeks;

  // What to do next, per skill: the first unfinished lesson (or unsolved problem) in plan order that isn't set aside.
  const setAside = (k: string) => {
    const next = [...notNow, k];
    setNotNow(next);
    writeNotNow(next);
  };
  const bringBack = () => {
    setNotNow([]);
    writeNotNow([]);
  };
  const nextUp = skills.map((s) => {
    for (const phase of PHASES[plan]) {
      if (isCourse(s)) {
        const id = phase[s].find((x) => !isDone(s, x, plan) && !notNow.includes(`${s}/${x}`));
        if (id) {
          const row = ROWS[s].find((r) => r.id === id)!;
          const v = verdictOf(plan, s, id)!;
          return {
            s,
            k: `${s}/${id}`,
            node: (
              <>
                <a href={lessonHref(s, id)}>{row.title}</a> {v === "ess" && <VerdictPill v="ess" />}
                {isPartial(s, id, plan) && <span className="text-faint"> · {PARTIAL}</span>}
              </>
            ),
            hrs: hoursFor(row, v),
          };
        }
      } else {
        for (const t of phase.dsa) {
          const q = dsaProblems(plan, t, preset).find((x) => !solved(x.id) && !notNow.includes(`dsa/${x.id}`));
          if (q) {
            const name = DSA_TOPICS.find((x) => x.id === t)!.name;
            return {
              s,
              k: `dsa/${q.id}`,
              node: (
                <>
                  {q.link ? (
                    <a href={q.link} target="_blank" rel="noreferrer">
                      {q.question}
                    </a>
                  ) : (
                    q.question
                  )}{" "}
                  <span className="text-faint">· {name}</span>
                </>
              ),
              hrs: dsaHours([q]),
              hi: dsaHours([q]) * FIRST_TIME,
            };
          }
        }
      }
    }
    return { s, k: "", node: <span className="text-muted">Everything in your plan is done{notNow.length ? ", apart from what you set aside" : ""}.</span>, hrs: 0 };
  });

  const topicsIn = (p: Phase) => p.dsa.map((t) => ({ t, qs: dsaProblems(plan, t, preset) })).filter((x) => x.qs.length > 0);
  const phaseVisible = (p: Phase) =>
    skills.some((s) => (s === "dsa" ? topicsIn(p).length > 0 || !!p.extra : p[s].length > 0) || (p.checks[s]?.length ?? 0) > 0);
  const firstVisible = PHASES[plan].findIndex(phaseVisible);

  const lessonChip = (s: CourseSkill, id: string) => {
    const row = ROWS[s].find((r) => r.id === id)!;
    const done = isDone(s, id, plan);
    const partial = isPartial(s, id, plan);
    const open = isOpened(s, id);
    const v = verdictOf(plan, s, id)!;
    return (
      <a key={id} href={lessonHref(s, id)} className="p-item">
        <span className={cx("p-dot", done ? "is-done" : (partial || open) && "is-open")} />
        <span className="sr-only">{done ? "(done)" : partial ? `(${PARTIAL})` : open ? "(opened)" : ""}</span>
        {row.title}
        {v === "ess" && <VerdictPill v="ess" />}
        {partial && (
          <span className="fast-pill fast-ess" aria-hidden="true" title={PARTIAL}>
            Finish
          </span>
        )}
      </a>
    );
  };

  const checkList = (title: string, list: Phase["checks"] | undefined) =>
    skills.some((s) => list?.[s]?.length) && (
      <div className="phase-checks">
        <b className="blk-label">{title}</b>
        {skills.flatMap((s) =>
          (list?.[s] ?? []).map((text) => {
            const k = checkKey(plan, s, text);
            return (
              <label key={k} className="check">
                <input type="checkbox" checked={!!planChecks[k]} onChange={() => tickPhase(k)} />
                <span>
                  <b>{SKILLS[s].short}:</b> {text}
                </span>
              </label>
            );
          })
        )}
      </div>
    );

  const weekView = (
    <>
      <p className="text-muted">{meta.weekly}</p>
      {skills.length < SKILL_IDS.length && (
        <p className="text-muted text-caption">
          You follow {skills.length} of the 5 skills, so blocks with nothing for them are hidden and every block's hours count only
          your skills. Begin at the block marked <b>Start here</b> and work down at your own pace. The week numbers assume all five
          skills share the time; for more depth in the same weeks, pick a longer plan.
        </p>
      )}
      {PHASES[plan].map((p, i) => {
        if (!phaseVisible(p)) return null;
        const h = phaseHours(plan, p, skills, preset);
        const hi = phaseHoursFirstTime(plan, p, skills, preset);
        const weeks = p.to - p.from + 1;
        const current = i === curIdx;
        const label = [i === firstVisible && skills.length < SKILL_IDS.length && "Start here", current && "You are here", p.label].filter(Boolean).join(" · ");
        return (
          <section
            key={i}
            ref={current ? currentRef : undefined}
            className="phase scroll-mt-4"
            style={current ? { borderColor: "var(--o-accent)", boxShadow: "inset 0 0 0 1px var(--o-accent)" } : undefined}
            aria-label={`Weeks ${p.from} to ${p.to}`}
            aria-current={current ? "step" : undefined}
          >
            <div className="phase-head">
              <h3>{p.from === p.to ? `Week ${p.from}` : `Weeks ${p.from}–${p.to}`}</h3>
              {label && <span className="lbl">{label}</span>}
              <span className="hrs">
                ≈ {span(h, hi)} h · {span(h / weeks, hi / weeks)} h/week
              </span>
            </div>
            {skills.map((s) => {
              const items: ReactNode[] = [];
              if (s === "dsa") {
                for (const { t, qs } of topicsIn(p)) {
                  items.push(
                    <span key={t} className="p-item">
                      <span className={cx("p-dot", qs.every((q) => solved(q.id)) ? "is-done" : qs.some((q) => solved(q.id)) && "is-open")} />
                      {DSA_TOPICS.find((x) => x.id === t)!.name}
                      <span className="text-faint tabular-nums">
                        {qs.filter((q) => solved(q.id)).length}/{qs.length}
                      </span>
                    </span>
                  );
                }
                if (p.extra) items.push(<span key="extra" className="p-extra">{p.extra.text}</span>);
              } else {
                for (const id of p[s]) items.push(lessonChip(s, id));
              }
              if (!items.length) return null;
              return (
                <div key={s} className="phase-row">
                  <b>{SKILLS[s].short}</b>
                  <div className="phase-items">{items}</div>
                </div>
              );
            })}
            {checkList(`Halfway (week ${p.from + Math.floor(weeks / 2) - 1}) you can`, p.halfway)}
            {checkList("By the end you can", p.checks)}
            {!current && (
              <p className="text-micro mt-2 mb-0">
                <button type="button" className="text-faint hover:text-fg underline" onClick={() => restartAt(p.from)}>
                  Start again from this week
                </button>
              </p>
            )}
          </section>
        );
      })}
    </>
  );

  const topicsView = (
    <>
      {skills.map((s) => {
        if (s === "dsa") {
          const rows = DSA_TOPICS.map((t) => ({ t, qs: dsaProblems(plan, t.id, preset) }));
          const all = rows.flatMap((r) => r.qs);
          return (
            <section key={s}>
              <h2>DSA</h2>
              <p>
                This plan follows <b>{listLabel}</b>: {all.length} problems, about {Math.round(dsaHours(all))}–{Math.round(dsaHours(all) * FIRST_TIME)} hours of
                solving and review. The lower figure is for problems you have seen before; the higher one (×{FIRST_TIME}) is for
                solving them for the first time. The sheet itself stays as it is; below,
                "solved" counts every problem you have solved in this list, whatever the Tracker follows.
              </p>
              {trackerButton && <p>{trackerButton}</p>}
              {meta.dsaNote && <p className="text-muted">{meta.dsaNote}</p>}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Topic</th>
                      <th>In {listLabel}</th>
                      <th>Solved</th>
                      <th>Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ t, qs }) => (
                      <tr key={t.id}>
                        <td>{t.name}</td>
                        <td>{qs.length || <span className="text-faint">not in this list</span>}</td>
                        <td>{qs.length ? qs.filter((q) => solved(q.id)).length : "—"}</td>
                        <td>{qs.length ? round(dsaHours(qs)) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        }
        return (
          <section key={s}>
            <h2>
              <a href={SKILLS[s].href}>{SKILLS[s].title}</a>
            </h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Lesson</th>
                    <th>Your plan</th>
                    <th>Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS[s].map((r) => {
                    const v = verdictOf(plan, s, r.id)!;
                    const done = isDone(s, r.id, plan);
                    const partial = isPartial(s, r.id, plan);
                    const open = isOpened(s, r.id);
                    const note = v === "ess" ? r.ess : v === "skip" ? r.ifAsked : undefined;
                    return (
                      <tr key={r.id} className={cx(v === "skip" && "text-faint")}>
                        <td>
                          <span className={cx("p-dot inline-block mr-2", done ? "is-done" : (partial || open) && "is-open")} />
                          <span className="sr-only">{done ? "(done)" : open ? "(opened)" : ""}</span>
                          <a href={lessonHref(s, r.id)}>{r.title}</a>
                          {partial && <span className="text-faint text-micro"> · {PARTIAL}</span>}
                        </td>
                        <td>
                          <VerdictPill v={v} long />
                          {note && <span className="fast-note"> {note}</span>}
                        </td>
                        <td>{v === "skip" ? "—" : round(hoursFor(r, v))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </>
  );

  return (
    <div className="oop max-w-[60rem] mx-auto">
      {head}
      {picker}
      {notice && (
        <p className="text-caption" role="status">
          {notice}
        </p>
      )}
      <p>
        <b>
          {meta.label} · {meta.name}.
        </b>{" "}
        {week !== null && !pastEnd && (
          <>
            <b>
              Week {week} of {meta.weeks}.
            </b>{" "}
          </>
        )}
        {meta.forWhom} {meta.weeks} weeks, about{" "}
        <b>
          {Math.round(perWeek)}
          {highWeek > perWeek + 0.5 && `–${Math.round(highWeek)}`} hours a week
        </b>{" "}
        (≈ {round(perWeek / 6)}
        {highWeek > perWeek + 0.5 && `–${round(highWeek / 6)}`} h a day, 6 days a week) for the skills you picked.
        {highWeek > perWeek + 0.5 && " The higher figure is for solving the DSA problems for the first time."}
        {perWeek > 35 && <span className="plan-warn"> That is more than most people can keep up; untick the skills your interviews don't test.</span>}
      </p>
      {pastEnd && (
        <p className="text-muted">
          The plan's {meta.weeks} weeks have passed. Carry on with whatever is left at your own pace, or use "Start again from this
          week" on any block.
        </p>
      )}
      {week === null && (
        <p className="text-muted">
          No start date yet.{" "}
          <button type="button" className="btn" onClick={() => setState({ ...state, start: isoDay(new Date()) })}>
            Start week 1 today
          </button>
        </p>
      )}
      {skills.includes("dsa") && (
        <div className="mb-3">
          {meta.altPreset ? (
            <div role="radiogroup" aria-label="DSA list" className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>DSA list:</span>
              {[meta.dsaPreset, meta.altPreset].map((id) => (
                <label key={id} className="inline-flex items-center gap-1.5">
                  <input type="radio" name="dsa-list" checked={preset === id} onChange={() => setState({ ...state, list: id === meta.dsaPreset ? undefined : id })} />
                  {presetLabel(id)}
                </label>
              ))}
            </div>
          ) : (
            <span>
              DSA list: <b>{listLabel}</b>.
            </span>
          )}
          {trackerButton && <div className="mt-1.5">{trackerButton}</div>}
        </div>
      )}
      {(meta.tip || meta.dsaNote) && <p className="text-muted text-caption">{meta.tip ?? meta.dsaNote}</p>}

      <div className="next-up">
        <b className="blk-label">Next up</b>
        <ul>
          {nextUp.map(({ s, k, node, hrs, hi }) => (
            <li key={s}>
              <b>{SKILLS[s].short}</b>
              <span>{node}</span>
              <span className="hrs">
                {fmtRange(hrs, hi)}
                {k && (
                  <button type="button" className="ml-2 text-faint hover:text-fg underline" title="Set this aside until you close the browser" onClick={() => setAside(k)}>
                    Not now
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
        {notNow.length > 0 && (
          <button type="button" className="text-micro text-faint hover:text-fg underline" onClick={bringBack}>
            Bring back the {notNow.length} you set aside
          </button>
        )}
      </div>
      {savedNote}

      <nav className="plan-views" aria-label="Plan views">
        {VIEWS.map((x) => (
          <a key={x.id} href={x.id ? `#/plan/${x.id}` : "#/plan"} aria-current={view === x.id ? "page" : undefined}>
            {x.label}
          </a>
        ))}
      </nav>

      {view === "topics" ? topicsView : view === "last-2-weeks" ? <LastBody skills={skills} /> : view === "how" ? <HowBody /> : weekView}
    </div>
  );
}
