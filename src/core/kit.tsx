import { createContext, useContext, useState, type ReactNode } from "react";
import { cx } from "../cx";
import type { Lesson } from "../oop/kit";
import { planMeta, rowOf, VERDICT_LABEL, verdictOf, type CourseSkill, type Verdict } from "./plan/data";
import { readPlanState, writePlanState, type PlanState } from "./progress";
import type { CoreLesson, CourseId } from "./types";

// Course-level pieces on top of the OOP kit: the "Done when" checklist (its
// ticks are the progress the lesson list and the Study plan show), the course
// overview, the verdict pill, and the saved study plan.

export interface CourseCtxValue {
  course: CourseId;
  lessons: Lesson[];
  lessonId: string;
  ticks: number[];
  toggle: (i: number, total: number) => void;
}
export const CourseCtx = createContext<CourseCtxValue | null>(null);

/** The plan picked on the Study plan page, shared by every page that reads it. */
export function usePlanState(): [PlanState, (next: PlanState) => void] {
  const [state, setState] = useState(readPlanState);
  const set = (next: PlanState) => {
    setState(next);
    writePlanState(next);
  };
  return [state, set];
}

const PILL: Record<Verdict, string> = { do: "Do fully", ess: "Essentials", skip: "Skip" };
export function VerdictPill({ v, long }: { v: Verdict; long?: boolean }) {
  return <span className={cx("fast-pill", `fast-${v}`)}>{long ? VERDICT_LABEL[v] : PILL[v]}</span>;
}

/** The step's exit test. Tick every item before moving on; all ticked = lesson complete. */
export function DoneWhen({ items }: { items: ReactNode[] }) {
  const ctx = useContext(CourseCtx);
  const ticks = ctx?.ticks ?? [];
  return (
    <div className="done-when">
      <b className="blk-label">
        Done when · {ticks.filter((t) => t < items.length).length}/{items.length}
      </b>
      {items.map((it, i) => (
        <label key={i} className="check">
          <input type="checkbox" checked={ticks.includes(i)} onChange={() => ctx?.toggle(i, items.length)} />
          <span>{it}</span>
        </label>
      ))}
    </div>
  );
}

function modulesOf(lessons: CoreLesson[]) {
  const m = new Map<string, CoreLesson[]>();
  for (const l of lessons) if (l.tier !== "start") m.set(l.module, [...(m.get(l.module) ?? []), l]);
  return [...m];
}

/** Module cards (click to open) and the full lesson table with hours and your plan's verdict. */
export function CourseMap() {
  const ctx = useContext(CourseCtx);
  const [{ plan }] = usePlanState();
  if (!ctx) return null;
  const course: CourseSkill = ctx.course;
  const lessons = ctx.lessons as CoreLesson[];
  const mods = modulesOf(lessons);
  const hoursOf = (l: CoreLesson) => rowOf(course, l.id)?.hours ?? 0;
  const hours = (ls: CoreLesson[]) => ls.reduce((s, l) => s + hoursOf(l), 0);
  return (
    <>
      <div className="grid">
        {mods.map(([mod, ls]) => (
          <a key={mod} className="mod-card" href={`#/${course}/${ls[0].id}`}>
            <div className="k">
              {mod.split(" · ")[0]} · {ls.length} {ls.length === 1 ? "lesson" : "lessons"}
              {hours(ls) > 0 && ` · ~${hours(ls)} h`}
            </div>
            <div className="t">{mod.split(" · ").slice(1).join(" · ") || mod}</div>
            <div className="d">{ls.map((l) => l.title).join(" · ")}</div>
          </a>
        ))}
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Lesson</th>
              <th>Step</th>
              <th>Tier</th>
              <th>Hours</th>
              <th>{plan ? `Your plan (${planMeta(plan).label})` : <a href="#/plan">Pick a plan</a>}</th>
            </tr>
          </thead>
          <tbody>
            {lessons
              .filter((l) => l.tier !== "start")
              .map((l) => {
                const v = plan ? verdictOf(plan, course, l.id) : null;
                const row = rowOf(course, l.id);
                return (
                  <tr key={l.id}>
                    <td>
                      <a href={`#/${course}/${l.id}`}>{l.title}</a>
                    </td>
                    <td>{l.step ?? "—"}</td>
                    <td>{l.tier === "rev" ? "Revision" : `Tier ${l.tier}`}</td>
                    <td>{row?.hours ?? "—"}</td>
                    <td>
                      {v ? <VerdictPill v={v} long /> : "—"}
                      {v === "ess" && row?.ess && <span className="fast-note"> {row.ess}</span>}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </>
  );
}
