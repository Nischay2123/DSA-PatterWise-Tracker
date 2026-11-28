import type { Checks, CoreDone, PlanState } from "../core/progress";

// Course progress (OOP, SQL, DBMS, OS and the Study plan) lives in this
// browser's localStorage under the keys in src/core/progress.ts. Backups and
// the sync gist carry a copy in a `courses` field beside the DSA store; a file
// without one (made before this existed) still loads, it just adds no ticks.
// No runtime imports, so the main bundle doesn't pull in the course data.

export const COURSE_KEYS = ["core_done", "core_visited", "oop_checks", "oop_visited", "study_plan", "plan_checks"] as const;

/** Fired by writeJSON on every course write, so sync can push it. */
export const COURSE_EVENT = "course-progress";

export interface Courses {
  core_done?: CoreDone;
  core_visited?: Record<string, 1>;
  oop_checks?: Checks;
  oop_visited?: Record<string, 1>;
  /** `at`: when it was last changed (ms since 1970), so the newer plan wins a merge. */
  study_plan?: PlanState & { at?: number };
  plan_checks?: Checks;
}

export function readCourses(): Courses {
  const out: Record<string, unknown> = {};
  for (const key of COURSE_KEYS) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      if (value !== null) out[key] = value;
    } catch {
      /* unreadable: left out */
    }
  }
  return out as Courses;
}

/**
 * Makes localStorage hold exactly this copy; a key it lacks is removed. Safe
 * for a merge, which keeps everything local. Doesn't fire COURSE_EVENT: this
 * is sync's or an import's own write, not news from the student.
 */
export function writeCourses(courses: Courses): void {
  for (const key of COURSE_KEYS) {
    try {
      if (courses[key] === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(courses[key]));
    } catch {
      /* storage blocked */
    }
  }
}

/** A file's course progress, cleaned, or null when it has none (files from before course sync): then there is nothing to replace. */
export function fileCourses(raw: unknown): Courses | null {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? mergeCourses({}, raw) : null;
}

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});

/** Every key ticked or visited in either copy. */
function union<T>(a: unknown, b: unknown): Record<string, T> {
  const out: Rec = {};
  for (const src of [rec(a), rec(b)]) for (const [k, v] of Object.entries(src)) if (v) out[k] = v;
  return out as Record<string, T>;
}

function mergeDone(a: unknown, b: unknown): CoreDone {
  const out: CoreDone = {};
  for (const src of [rec(a), rec(b)]) {
    for (const [k, raw] of Object.entries(src)) {
      const e = rec(raw);
      const prev = out[k];
      const t: number[] = Array.isArray(e.t) ? e.t.filter(Number.isInteger) : [];
      const n = typeof e.n === "number" && e.n > 0 ? e.n : 0;
      const entry: CoreDone[string] = {
        t: [...new Set([...(prev?.t ?? []), ...t])].sort((x, y) => x - y),
        // The item count comes from this device's copy of the lesson when it
        // has one: a Done-when list can shrink, and the larger old count would
        // then never let the lesson finish.
        n: prev?.n || n,
      };
      if (prev?.th === 1 || e.th === 1) entry.th = 1;
      out[k] = entry;
    }
  }
  return out;
}

const changedAt = (plan: unknown) => {
  const at = rec(plan).at;
  return typeof at === "number" ? at : 0;
};
/** Same moment (or both unstamped): any fixed rule will do, so every device picks the same plan instead of each keeping its own. */
const tieKey = (plan: unknown) => JSON.stringify([rec(plan).plan, rec(plan).skills]);

function newerPlan(a: unknown, b: unknown): unknown {
  if (!a || !b) return a ?? b;
  const d = changedAt(b) - changedAt(a);
  return d > 0 || (d === 0 && tieKey(b) > tieKey(a)) ? b : a;
}

/**
 * Both copies combined: a tick or visit in either wins, Done-when lists are
 * unioned ("essentials done" if either has it), and the more recently
 * changed study plan wins. Either side may be anything a file
 * held, so malformed parts are dropped rather than trusted.
 */
export function mergeCourses(local: unknown, incoming: unknown): Courses {
  const a = rec(local);
  const b = rec(incoming);
  const planA = Object.keys(rec(a.study_plan)).length ? a.study_plan : undefined;
  const planB = Object.keys(rec(b.study_plan)).length ? b.study_plan : undefined;
  return {
    core_done: mergeDone(a.core_done, b.core_done),
    core_visited: union(a.core_visited, b.core_visited),
    oop_checks: union(a.oop_checks, b.oop_checks),
    oop_visited: union(a.oop_visited, b.oop_visited),
    study_plan: newerPlan(planA, planB) as Courses["study_plan"],
    plan_checks: union(a.plan_checks, b.plan_checks),
  };
}

/** Ticks only (Done-when items, "essentials done", checklists), for the merge dialog. */
export function courseTicks(c: Courses): number {
  const done = Object.values(c.core_done ?? {}).reduce((n, e) => n + e.t.length + (e.th ? 1 : 0), 0);
  return done + Object.keys(c.oop_checks ?? {}).length + Object.keys(c.plan_checks ?? {}).length;
}
