import { describe, expect, it } from "vitest";
import { GOAL_PRESETS } from "../../revision/goal";
import { CHECKS, checksFor } from "../../oop/checks";
import { LESSONS as OOP } from "../../oop/lessons";
import { LESSONS as SQL } from "../sql";
import { LESSONS as DBMS } from "../dbms";
import { LESSONS as OS } from "../os";
import type { CoreLesson } from "../types";
import {
  checkKey,
  DSA_TOPICS,
  dsaHours,
  dsaListLabel,
  dsaProblems,
  hoursFor,
  PHASES,
  phaseHours,
  planHours,
  phaseHoursFirstTime,
  planHoursFirstTime,
  planPresets,
  PLAN_IDS,
  PLANS,
  rowOf,
  ROWS,
  SKILL_IDS,
  verdictOf,
  type CourseSkill,
} from "./data";

const COURSE_SKILLS: CourseSkill[] = ["oop", "sql", "dbms", "os"];
const lessonsOf: Record<CourseSkill, { id: string; title: string }[]> = {
  oop: OOP.filter((l) => l.id !== "home" && l.id !== "checklist"),
  sql: (SQL as CoreLesson[]).filter((l) => l.tier !== "start"),
  dbms: (DBMS as CoreLesson[]).filter((l) => l.tier !== "start"),
  os: (OS as CoreLesson[]).filter((l) => l.tier !== "start"),
};

describe("plan rows match the real lessons", () => {
  it.each(COURSE_SKILLS)("%s: same ids, titles and order", (skill) => {
    expect(ROWS[skill].map((r) => [r.id, r.title])).toEqual(lessonsOf[skill].map((l) => [l.id, l.title]));
  });

  it("gives every lesson hours and a verdict that never weakens in a longer plan (12 months does everything)", () => {
    for (const skill of COURSE_SKILLS) {
      for (const r of ROWS[skill]) {
        expect(r.hours, r.id).toBeGreaterThan(0);
        expect(r.v, `${skill}/${r.id}`).toMatch(/^S*E*D+$/);
      }
    }
  });

  it("says what 'essentials only' means wherever a plan asks for it", () => {
    for (const skill of COURSE_SKILLS) for (const r of ROWS[skill]) if (r.v.includes("E")) expect(r.ess, `${skill}/${r.id}`).toBeTruthy();
  });

  it("names the Mastery checklist's real size in its self-test", () => {
    const n = CHECKS.reduce((sum, [, , items]) => sum + items.length, 0);
    const texts = PLAN_IDS.flatMap((p) => PHASES[p].flatMap((ph) => ph.checks.oop ?? [])).filter((t) => t.includes("Mastery checklist"));
    expect(texts.length).toBeGreaterThan(0);
    for (const t of texts) expect(t).toContain(`of the ${n} items`);
  });

  it("maps every OOP lesson to at least one Mastery checklist item, and every item to a real lesson", () => {
    for (const r of ROWS.oop) expect(checksFor(r.id).length, r.id).toBeGreaterThan(0);
    const ids = OOP.map((l) => l.id);
    for (const [, , items] of CHECKS) for (const [, lesson] of items) expect(ids).toContain(lesson);
  });
});

describe("verdicts and hours", () => {
  it("reads a lesson's verdict per plan, and null for pages that aren't lessons", () => {
    expect(verdictOf("1m", "sql", "select")).toBe("ess");
    expect(verdictOf("3m", "sql", "select")).toBe("do");
    expect(verdictOf("6m", "sql", "hard-problems")).toBe("skip");
    expect(verdictOf("3m", "sql", "home")).toBeNull();
    expect(rowOf("oop", "checklist")).toBeUndefined();
  });

  it("counts essentials as 40% of a lesson and skipped lessons as nothing", () => {
    const row = rowOf("sql", "sql50-plan")!;
    expect(hoursFor(row, "do")).toBe(16);
    expect(hoursFor(row, "ess")).toBeCloseTo(6.4);
    expect(hoursFor(row, "skip")).toBe(0);
  });
});

describe("hours", () => {
  it("keeps every 3-month block at or under the page's 35 h/week warning", () => {
    for (const p of PHASES["3m"]) expect(phaseHours("3m", p, SKILL_IDS) / (p.to - p.from + 1), `weeks ${p.from}-${p.to}`).toBeLessThanOrEqual(35);
  });

  it("keeps the 1-month plan with every skill near 40 hours a week", () => {
    expect(planHours("1m", SKILL_IDS) / 4).toBeLessThanOrEqual(42);
  });
});

describe("first-time hours", () => {
  it("adds 60% to the list's problems only, and nothing without DSA", () => {
    const problems = PHASES["3m"].reduce((n, p) => n + p.dsa.reduce((m, t) => m + dsaHours(dsaProblems("3m", t)), 0), 0);
    expect(planHoursFirstTime("3m", SKILL_IDS) - planHours("3m", SKILL_IDS)).toBeCloseTo(problems * 0.6);
    expect(planHoursFirstTime("3m", ["sql"])).toBe(planHours("3m", ["sql"]));
  });

  it("does the same per block: revision time stays, a block's problems grow by 60%", () => {
    const [first, last] = [PHASES["3m"][0], PHASES["3m"].at(-1)!];
    const problems = first.dsa.reduce((n, t) => n + dsaHours(dsaProblems("3m", t)), 0);
    expect(phaseHoursFirstTime("3m", first, ["dsa"])).toBeCloseTo(phaseHours("3m", first, ["dsa"]) + problems * 0.6);
    expect(phaseHoursFirstTime("3m", last, ["dsa"])).toBe(phaseHours("3m", last, ["dsa"]));
  });
});

describe("where trees and graphs sit", () => {
  const weekOf = (plan: "6m" | "12m", topic: string) => PHASES[plan].find((p) => p.dsa.includes(topic))!.to;
  it("reaches graphs by week 18 in 6 months, and trees by 18 and graphs by 30 in 12 months", () => {
    expect(weekOf("6m", "trees")).toBeLessThanOrEqual(13);
    expect(weekOf("6m", "graphs")).toBeLessThanOrEqual(18);
    expect(weekOf("12m", "trees")).toBeLessThanOrEqual(18);
    expect(weekOf("12m", "graphs")).toBeLessThanOrEqual(30);
  });
});

describe("DSA", () => {
  it("names a real Tracker list for every plan, and for its alternative", () => {
    for (const p of PLANS) for (const preset of planPresets(p.id)) expect(GOAL_PRESETS.map((g) => g.id)).toContain(preset);
    expect(dsaListLabel("3m")).toBe("NeetCode 150");
    expect(dsaListLabel("12m")).toBe("Striver A2Z");
    expect(planPresets("1m")).toEqual(["blind75", "lc75"]);
    expect(planPresets("6m")).toEqual(["nc250", "a2z"]);
  });

  it("filters each topic to the plan's list, and the full syllabus keeps everything", () => {
    const count = (plan: "1m" | "3m" | "12m", preset?: string) => DSA_TOPICS.reduce((n, t) => n + dsaProblems(plan, t.id, preset).length, 0);
    expect(count("1m")).toBe(75);
    expect(count("1m", "lc75")).toBe(75);
    expect(count("3m")).toBe(150);
    expect(count("12m")).toBe(467);
    expect(count("12m", "full")).toBe(649);
    expect(dsaProblems("1m", "fundamentals")).toEqual([]);
    expect(dsaProblems("12m", "no-such-topic")).toEqual([]);
  });

  it("turns the sheet's minute estimates into real hours", () => {
    expect(dsaHours([{ estMinutes: "30" }, { estMinutes: "18" }])).toBe(1);
    for (const plan of PLAN_IDS) {
      const h = DSA_TOPICS.reduce((n, t) => n + dsaHours(dsaProblems(plan, t.id)), 0);
      expect(Number.isFinite(h) && h > 0, plan).toBe(true);
    }
  });
});

describe.each(PLAN_IDS)("the %s week-by-week plan", (plan) => {
  const phases = PHASES[plan];
  const meta = PLANS.find((p) => p.id === plan)!;
  const phaseOf = (skill: CourseSkill | "dsa", id: string) => phases.findIndex((p) => p[skill].includes(id));

  it("covers every week once, in order", () => {
    expect(phases[0].from).toBe(1);
    phases.forEach((p, i) => {
      expect(p.to).toBeGreaterThanOrEqual(p.from);
      if (i) expect(p.from).toBe(phases[i - 1].to + 1);
    });
    expect(phases.at(-1)!.to).toBe(meta.weeks);
  });

  it("schedules every lesson the plan keeps exactly once, never a skipped one, in course order", () => {
    for (const skill of COURSE_SKILLS) {
      const scheduled = phases.flatMap((p) => p[skill]);
      for (const id of scheduled) expect(rowOf(skill, id), `${skill}/${id}`).toBeDefined();
      for (const r of ROWS[skill]) {
        const n = scheduled.filter((id) => id === r.id).length;
        expect(n, `${skill}/${r.id}`).toBe(verdictOf(plan, skill, r.id) === "skip" ? 0 : 1);
      }
      let last = 0;
      for (const r of ROWS[skill]) {
        const at = phaseOf(skill, r.id);
        if (at < 0) continue;
        expect(at, `${skill}/${r.id} comes before an earlier lesson`).toBeGreaterThanOrEqual(last);
        last = at;
      }
    }
  });

  it("schedules every DSA topic in either of its lists once, after its prerequisites", () => {
    for (const t of DSA_TOPICS) {
      const n = phases.filter((p) => p.dsa.includes(t.id)).length;
      const inAList = planPresets(plan).some((preset) => dsaProblems(plan, t.id, preset).length > 0);
      expect(n, t.id).toBe(inAList ? 1 : 0);
      for (const pre of t.prereqs) {
        if (n && phaseOf("dsa", pre) >= 0) expect(phaseOf("dsa", pre), `${t.id} needs ${pre}`).toBeLessThanOrEqual(phaseOf("dsa", t.id));
      }
    }
  });

  it("teaches OS locks before database transactions", () => {
    expect(phaseOf("os", "threads-locks")).toBeLessThanOrEqual(phaseOf("dbms", "isolation"));
  });

  it("ends every block with a self-test for each skill it teaches", () => {
    for (const [i, p] of phases.entries()) {
      for (const skill of SKILL_IDS) if (p[skill].length) expect(p.checks[skill]?.length, `block ${i + 1} ${skill}`).toBeGreaterThan(0);
    }
  });

  it("keys every self-test tick uniquely within the plan", () => {
    const keys = phases.flatMap((p) =>
      SKILL_IDS.flatMap((s) => [...(p.checks[s] ?? []), ...(p.halfway?.[s] ?? [])].map((text) => checkKey(plan, s, text)))
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("gives blocks longer than 6 weeks a halfway self-test", () => {
    for (const [i, p] of phases.entries()) if (p.to - p.from + 1 > 6) expect(Object.keys(p.halfway ?? {}).length, `block ${i + 1}`).toBeGreaterThan(0);
  });

  it("keeps every block within 25% of the plan's average week", () => {
    const avg = planHours(plan, SKILL_IDS) / meta.weeks;
    for (const [i, p] of phases.entries()) {
      const perWeek = phaseHours(plan, p, SKILL_IDS) / (p.to - p.from + 1);
      expect(perWeek / avg, `block ${i + 1}`).toBeLessThanOrEqual(1.25);
    }
  });

  it("adds up hours per skill", () => {
    const total = planHours(plan, SKILL_IDS);
    const bySkill = SKILL_IDS.reduce((n, s) => n + planHours(plan, [s]), 0);
    expect(total).toBeCloseTo(bySkill);
  });
});
