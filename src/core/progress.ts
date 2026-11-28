import { COURSE_EVENT } from "../sync/courses";
import OLD_CHECKS from "./plan/old-checks.json";
import { checkKey, PHASES, PLAN_IDS, planPresets, SKILL_IDS, type PlanId, type SkillId, type Verdict } from "./plan/data";

// Course progress lives in this browser's localStorage, under the keys the
// course pages have always used, so nothing saved earlier is lost. Backups and
// device sync carry them too (src/sync/courses.ts):
//   core_done     {"sql/joins": {t: [0, 2], n: 5, th?: 1}}  Done-when ticks (by index) + "essentials done"
//                 {"oop/static": {t: [], n: 0, th: 1}}       OOP lessons keep only "essentials done" here
//   core_visited  {"sql/joins": 1}
//   oop_checks    {"c1": true}                               Mastery checklist items, shared with OOP lessons
//   oop_visited   {"constructors": 1}
//   study_plan    {plan, skills, start?, list?, at}          start: "2026-11-30", the day week 1 began; list: a DSA preset; at: last change, for sync
//   plan_checks   {"3m/dsa/Solve …": true}                   "By the end you can…" ticks, keyed by their words (checkKey)

export type CoreDone = Record<string, { t: number[]; n: number; th?: 1 }>;
export type Checks = Record<string, boolean>;

export function readJSON<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(COURSE_EVENT));
  } catch {
    /* private mode: progress just isn't kept */
  }
}

type Entry = CoreDone[string] | undefined;

/** Every Done-when item ticked. */
export const allTicked = (entry: Entry) => !!entry && entry.n > 0 && entry.t.length >= entry.n;

/** All Done-when items ticked, or, when the plan asks only for the essentials, "essentials done" ticked. */
export function coreLessonDone(entry: Entry, verdict: Verdict | null): boolean {
  return allTicked(entry) || (verdict === "ess" && entry?.th === 1);
}

/**
 * "Essentials done" was ticked under an earlier plan, but this plan asks for
 * the whole lesson: shown as "essentials done, finish the rest", not as new.
 */
export function onlyEssentials(fullyDone: boolean, entry: Entry, verdict: Verdict | null): boolean {
  return !fullyDone && verdict === "do" && entry?.th === 1;
}

/** An OOP lesson is done when every Mastery checklist item that belongs to it is ticked. */
export function itemsDone(ids: string[], checks: Checks): boolean {
  return ids.length > 0 && ids.every((id) => checks[id]);
}

export interface PlanState {
  plan: PlanId | null;
  skills: SkillId[];
  start?: string; // YYYY-MM-DD, the day week 1 began; saves from before this have none
  list?: string; // the DSA list followed, when the plan offers a second one
}

const PLAN_KEY = "study_plan";
const OLD_FAST_LANE = "core_fast_lane";

export function readPlanState(): PlanState {
  const saved = readJSON<Partial<PlanState>>(PLAN_KEY, {});
  let plan = PLAN_IDS.includes(saved.plan as PlanId) ? (saved.plan as PlanId) : null;
  // The old "Interview soon (fast lane)" switch meant the 3-month plan.
  if (!plan && readJSON<number>(OLD_FAST_LANE, 0) === 1) {
    plan = "3m";
    writeJSON(PLAN_KEY, { plan, skills: SKILL_IDS });
  }
  try {
    localStorage.removeItem(OLD_FAST_LANE);
  } catch {
    /* nothing to clean up */
  }
  const skills = Array.isArray(saved.skills) ? SKILL_IDS.filter((s) => saved.skills!.includes(s)) : [];
  const out: PlanState = { plan, skills: skills.length ? skills : [...SKILL_IDS] };
  if (plan && typeof saved.start === "string" && DAY.test(saved.start)) out.start = saved.start;
  if (plan && typeof saved.list === "string" && planPresets(plan).includes(saved.list)) out.list = saved.list;
  return out;
}

/** The state after picking a plan: a new plan starts this week, and keeps its list only if it offers it. */
export function pickPlan(prev: PlanState, plan: PlanId | null, today: Date): PlanState {
  if (plan === prev.plan) return prev;
  return { plan, skills: prev.skills, ...(plan && { start: isoDay(today) }) };
}

/* ---------- weeks: which week of the plan today is ---------- */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(2, "0");
/** A local calendar day as YYYY-MM-DD. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Days since 1970 for a calendar day, in UTC so summer-time shifts can't make a week 6 days long.
const dayNo = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

/** Which week of the plan `today` falls in, counting from 1. Before the start date it is week 1. */
export function weekOf(start: string, today: Date): number {
  return Math.max(1, Math.floor((dayNo(isoDay(today)) - dayNo(start)) / 7) + 1);
}

/** The start date that makes `week` the current week today ("Start again from this week"). */
export function startForWeek(week: number, today: Date): string {
  const d = new Date((dayNo(isoDay(today)) - (week - 1) * 7) * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/* ---------- self-test ticks ---------- */

const OLD_CHECK = /^(1m|3m|6m|12m)\/(\d+)\/(\w+)\/(\d+)$/;

// The block self-tests as they were while ticks were saved by position. Frozen, so
// later changes to PHASES can't move an old tick onto a different test.
const OLD = OLD_CHECKS as Record<PlanId, Partial<Record<SkillId, string[]>>[]>;

/** The self-test words a plan has today, end-of-block and halfway. */
const textsOf = (plan: PlanId, skill: SkillId) => new Set(PHASES[plan].flatMap((p) => [...(p.checks[skill] ?? []), ...(p.halfway?.[skill] ?? [])]));

/**
 * Moves ticks saved by position ("3m/2/dsa/0") to keys by their words (checkKey).
 * A position that never existed, or a test the plan no longer has, is dropped.
 */
export function migratePlanChecks(checks: Checks): Checks {
  const out: Checks = {};
  for (const [k, v] of Object.entries(checks)) {
    const m = OLD_CHECK.exec(k);
    if (!m) {
      if (v) out[k] = v;
      continue;
    }
    const [, p, i, s, j] = m;
    const [plan, skill] = [p as PlanId, s as SkillId];
    const text = OLD[plan][Number(i)]?.[skill]?.[Number(j)];
    if (v && text && textsOf(plan, skill).has(text)) out[checkKey(plan, skill, text)] = true;
  }
  return out;
}

/**
 * Stamped later than the plan it replaces, even when that one came from a
 * device whose clock runs ahead, so a fresh pick always wins the next merge.
 */
export function writePlanState(state: PlanState): void {
  const prev = readJSON<{ at?: unknown }>(PLAN_KEY, {}).at;
  writeJSON(PLAN_KEY, { ...state, at: Math.max(Date.now(), typeof prev === "number" ? prev + 1 : 0) });
}
