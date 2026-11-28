import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SKILL_IDS } from "./plan/data";
import { checkKey, PHASES } from "./plan/data";
import {
  coreLessonDone,
  isoDay,
  itemsDone,
  migratePlanChecks,
  onlyEssentials,
  pickPlan,
  readJSON,
  readPlanState,
  startForWeek,
  weekOf,
  writeJSON,
  writePlanState,
} from "./progress";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

// Spy where the method actually lives: which localStorage a test gets varies by Node version.
function failing(method: "setItem" | "removeItem") {
  let owner: object = localStorage;
  while (!Object.prototype.hasOwnProperty.call(owner, method)) owner = Object.getPrototypeOf(owner);
  vi.spyOn(owner as Storage, method).mockImplementation(() => {
    throw new Error("blocked");
  });
}

describe("storage helpers", () => {
  it("reads saved JSON, and falls back when it is missing or broken", () => {
    expect(readJSON("nope", { a: 1 })).toEqual({ a: 1 });
    localStorage.setItem("bad", "{not json");
    expect(readJSON("bad", 7)).toBe(7);
    writeJSON("good", { b: 2 });
    expect(readJSON("good", null)).toEqual({ b: 2 });
  });

  it("keeps going when the browser refuses to store", () => {
    failing("setItem");
    expect(() => writeJSON("k", 1)).not.toThrow();
  });
});

describe("when a lesson counts as done", () => {
  it("needs every Done-when item ticked", () => {
    expect(coreLessonDone(undefined, "do")).toBe(false);
    expect(coreLessonDone({ t: [0, 1], n: 3 }, "do")).toBe(false);
    expect(coreLessonDone({ t: [0, 1, 2], n: 3 }, "do")).toBe(true);
    expect(coreLessonDone({ t: [], n: 0 }, "do")).toBe(false);
  });

  it("accepts 'essentials done' only while the plan asks for essentials", () => {
    expect(coreLessonDone({ t: [], n: 4, th: 1 }, "ess")).toBe(true);
    expect(coreLessonDone({ t: [], n: 4, th: 1 }, "do")).toBe(false);
    expect(coreLessonDone({ t: [], n: 4, th: 1 }, null)).toBe(false);
  });

  it("shows essentials ticked under an older plan as partial when the new plan asks for the whole lesson", () => {
    expect(onlyEssentials(false, { t: [0], n: 4, th: 1 }, "do")).toBe(true);
    expect(onlyEssentials(true, { t: [0, 1, 2, 3], n: 4, th: 1 }, "do")).toBe(false);
    expect(onlyEssentials(false, { t: [], n: 4, th: 1 }, "ess")).toBe(false);
    expect(onlyEssentials(false, { t: [], n: 4 }, "do")).toBe(false);
  });

  it("marks an OOP lesson done when all its checklist items are ticked", () => {
    expect(itemsDone(["c1", "c2"], { c1: true, c2: true })).toBe(true);
    expect(itemsDone(["c1", "c2"], { c1: true })).toBe(false);
    expect(itemsDone([], {})).toBe(false);
  });
});

describe("the saved study plan", () => {
  it("starts with no plan and every skill", () => {
    expect(readPlanState()).toEqual({ plan: null, skills: SKILL_IDS });
  });

  it("round-trips, keeping skills in order and dropping unknown ones", () => {
    writePlanState({ plan: "6m", skills: ["sql", "dsa"] });
    expect(readPlanState()).toEqual({ plan: "6m", skills: ["dsa", "sql"] });
    localStorage.setItem("study_plan", JSON.stringify({ plan: "2y", skills: ["cn"] }));
    expect(readPlanState()).toEqual({ plan: null, skills: SKILL_IDS });
  });

  it("turns the old fast-lane switch into the 3-month plan, once", () => {
    localStorage.setItem("core_fast_lane", "1");
    expect(readPlanState().plan).toBe("3m");
    expect(localStorage.getItem("core_fast_lane")).toBeNull();
    expect(readPlanState().plan).toBe("3m");
    localStorage.clear();
    localStorage.setItem("core_fast_lane", "0");
    expect(readPlanState().plan).toBeNull();
  });

  it("survives a browser that refuses to remove keys", () => {
    failing("removeItem");
    expect(readPlanState().plan).toBeNull();
  });
});

describe("start date and weeks", () => {
  const day = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d, 15, 30);
  };

  it("counts weeks from the start date, 7 days each, never below week 1", () => {
    expect(weekOf("2026-11-02", day("2026-11-02"))).toBe(1);
    expect(weekOf("2026-11-02", day("2026-11-08"))).toBe(1);
    expect(weekOf("2026-11-02", day("2026-11-09"))).toBe(2);
    expect(weekOf("2026-11-02", day("2027-01-04"))).toBe(10);
    expect(weekOf("2026-11-30", day("2026-11-02"))).toBe(1);
  });

  it("keeps weeks 7 days long across a summer-time change", () => {
    expect(weekOf("2026-03-23", day("2026-03-30"))).toBe(2);
    expect(weekOf("2026-10-19", day("2026-10-26"))).toBe(2);
  });

  it("restarts so the chosen week is this week", () => {
    const today = day("2026-11-29");
    expect(startForWeek(1, today)).toBe("2026-11-29");
    expect(startForWeek(3, today)).toBe("2026-11-15");
    expect(weekOf(startForWeek(7, today), today)).toBe(7);
    expect(startForWeek(2, day("2026-03-01"))).toBe("2026-02-22");
  });

  it("starts a newly picked plan today, and leaves the same plan alone", () => {
    const today = day("2026-11-29");
    const prev = { plan: "3m" as const, skills: ["sql" as const], start: "2026-10-01", list: undefined };
    expect(pickPlan(prev, "3m", today)).toBe(prev);
    expect(pickPlan(prev, "6m", today)).toEqual({ plan: "6m", skills: ["sql"], start: isoDay(today) });
    expect(pickPlan(prev, null, today)).toEqual({ plan: null, skills: ["sql"] });
  });

  it("saves the start date and DSA list, and still reads saves without them", () => {
    writePlanState({ plan: "6m", skills: ["dsa"], start: "2026-11-02", list: "a2z" });
    expect(readPlanState()).toEqual({ plan: "6m", skills: ["dsa"], start: "2026-11-02", list: "a2z" });
    localStorage.setItem("study_plan", JSON.stringify({ plan: "3m", skills: ["dsa"], start: "soon", list: "a2z" }));
    expect(readPlanState()).toEqual({ plan: "3m", skills: ["dsa"] });
  });
});

describe("self-test ticks", () => {
  it("moves ticks saved by position to keys by their words", () => {
    const text = PHASES["3m"][1].checks.sql![0];
    expect(migratePlanChecks({ "3m/1/sql/0": true, "3m/9/sql/0": true, "3m/1/sql/5": true, kept: true, off: false })).toEqual({
      [checkKey("3m", "sql", text)]: true,
      kept: true,
    });
  });

  it("drops an old tick whose test has changed, instead of moving it onto whatever sits there now", () => {
    // Week 2 of the 1-month plan used to test LRU and the Banker's algorithm; the Banker's part moved to week 3.
    const now = PHASES["1m"][1].checks.os![0];
    expect(now).not.toMatch(/Banker/);
    expect(migratePlanChecks({ "1m/1/os/0": true, "1m/2/os/0": true, "12m/3/dsa/0": true })).toEqual({
      [checkKey("12m", "dsa", PHASES["12m"][3].checks.dsa![0])]: true,
    });
  });
});
