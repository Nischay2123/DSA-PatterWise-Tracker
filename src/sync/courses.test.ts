import { beforeEach, describe, expect, it, vi } from "vitest";
import { readPlanState, writeJSON, writePlanState } from "../core/progress";
import { emptyAppStoreV2 } from "../persistence/migrate";
import { loadBackupV2, saveBackupV2, toExportableV2 } from "../store";
import { COURSE_EVENT, courseTicks, fileCourses, mergeCourses, readCourses, writeCourses, type Courses } from "./courses";
import { planSync } from "./plan";

beforeEach(() => localStorage.clear());

const full: Courses = {
  core_done: { "sql/joins": { t: [0, 2], n: 5, th: 1 } },
  core_visited: { "sql/joins": 1 },
  oop_checks: { c1: true },
  oop_visited: { constructors: 1 },
  study_plan: { plan: "6m", skills: ["dsa", "sql"], at: 100 },
  plan_checks: { "3m/2/dsa/0": true },
};

describe("mergeCourses", () => {
  it("keeps a tick or visit from either copy", () => {
    const m = mergeCourses(
      { oop_checks: { c1: true }, core_visited: { "sql/joins": 1 }, plan_checks: { a: true } },
      { oop_checks: { c2: true }, oop_visited: { constructors: 1 }, plan_checks: { b: true } }
    );
    expect(m.oop_checks).toEqual({ c1: true, c2: true });
    expect(m.core_visited).toEqual({ "sql/joins": 1 });
    expect(m.oop_visited).toEqual({ constructors: 1 });
    expect(m.plan_checks).toEqual({ a: true, b: true });
  });

  // The same limit as solved problems: a merge can't tell "un-ticked here" from "never ticked here".
  it("an untick on one side doesn't beat a tick on the other", () => {
    expect(mergeCourses({ oop_checks: { c1: false } }, { oop_checks: { c1: true } }).oop_checks).toEqual({ c1: true });
    expect(mergeCourses({ oop_checks: { c1: true } }, { oop_checks: { c1: false } }).oop_checks).toEqual({ c1: true });
  });

  it("unions Done-when ticks and either side's essentials-done; the item count is this device's", () => {
    const m = mergeCourses(
      { core_done: { "sql/joins": { t: [2, 0], n: 4 }, "os/a": { t: [1], n: 3 } } },
      { core_done: { "sql/joins": { t: [1, 2], n: 5, th: 1 }, "dbms/b": { t: [0], n: 2 } } }
    );
    // n 4 here, 5 in the other copy: the list shrank, and 4 of 4 must still finish the lesson.
    expect(m.core_done).toEqual({
      "sql/joins": { t: [0, 1, 2], n: 4, th: 1 },
      "os/a": { t: [1], n: 3 },
      "dbms/b": { t: [0], n: 2 },
    });
  });

  it("the more recently changed study plan wins, from either side", () => {
    const old = { plan: "3m", skills: ["dsa"], at: 100 } as Courses["study_plan"];
    const recent = { plan: "12m", skills: ["sql"], at: 200 } as Courses["study_plan"];
    expect(mergeCourses({ study_plan: old }, { study_plan: recent }).study_plan).toEqual(recent);
    expect(mergeCourses({ study_plan: recent }, { study_plan: old }).study_plan).toEqual(recent);
    // A plan saved before timestamps existed loses to any stamped one, and a plan beats none.
    const unstamped = { plan: "1m", skills: ["os"] } as Courses["study_plan"];
    expect(mergeCourses({ study_plan: unstamped }, { study_plan: old }).study_plan).toEqual(old);
    expect(mergeCourses({}, { study_plan: unstamped }).study_plan).toEqual(unstamped);
  });

  it("two plans changed at the same moment: every device picks the same one", () => {
    const a = { plan: "3m", skills: ["dsa"] } as Courses["study_plan"];
    const b = { plan: "6m", skills: ["dsa"] } as Courses["study_plan"];
    expect(mergeCourses({ study_plan: a }, { study_plan: b }).study_plan).toEqual(
      mergeCourses({ study_plan: b }, { study_plan: a }).study_plan
    );
  });

  it("drops malformed parts of a file instead of trusting them", () => {
    const m = mergeCourses(full, {
      core_done: { "sql/joins": { t: "nope", n: "x" }, "os/x": 5 },
      oop_checks: ["c9"],
      study_plan: "6m",
    });
    expect(m.core_done!["sql/joins"]).toEqual({ t: [0, 2], n: 5, th: 1 });
    expect(m.core_done!["os/x"]).toEqual({ t: [], n: 0 });
    expect(m.oop_checks).toEqual({ c1: true });
    expect(m.study_plan).toEqual(full.study_plan);
    expect(mergeCourses(null, "garbage")).toEqual(mergeCourses({}, {}));
  });

  it("counts ticks for the merge dialog", () => {
    expect(courseTicks(mergeCourses(full, {}))).toBe(2 + 1 + 1 + 1);
  });
});

describe("course progress in backups", () => {
  const save = (c: Courses) => {
    for (const [k, v] of Object.entries(c)) localStorage.setItem(k, JSON.stringify(v));
  };
  // What Export backup writes, and what Import backup does with a file.
  const exportFile = () => JSON.parse(JSON.stringify({ ...toExportableV2(emptyAppStoreV2()), courses: mergeCourses(readCourses(), {}) }));
  const importFile = (file: { courses?: unknown }) => {
    const theirs = fileCourses(file.courses);
    if (theirs) writeCourses(theirs);
  };

  it("export → import into an empty browser restores every tick and the plan", () => {
    save(full);
    const file = exportFile();
    localStorage.clear();
    importFile(file);
    expect(readCourses()).toEqual(full);
    expect(readPlanState()).toEqual({ plan: "6m", skills: ["dsa", "sql"] });
  });

  it("import replaces course progress, like problems: ticks and a plan the file lacks are gone", () => {
    save({ oop_checks: { c1: true } });
    const file = exportFile();
    localStorage.clear();
    save(full);
    importFile(file);
    expect(readCourses().oop_checks).toEqual({ c1: true });
    expect(readCourses().core_done).toEqual({});
    expect(readCourses().study_plan).toBeUndefined();
  });

  it("an older backup without course progress leaves this browser's alone", () => {
    save(full);
    importFile(JSON.parse(JSON.stringify(toExportableV2(emptyAppStoreV2()))));
    expect(readCourses()).toEqual(full);
  });

  it("Undo import puts back the course progress from before the import", () => {
    save(full);
    saveBackupV2(emptyAppStoreV2(), mergeCourses(readCourses(), {}));
    importFile({ courses: { oop_checks: { c9: true } } });
    const theirs = fileCourses(loadBackupV2()!.courses);
    writeCourses(theirs!);
    expect(readCourses()).toEqual(full);
    // A snapshot made before course sync has none, so Undo leaves course progress alone.
    saveBackupV2(emptyAppStoreV2());
    expect(fileCourses(loadBackupV2()!.courses)).toBeNull();
  });

  it("a new plan pick beats the plan it replaces, even one stamped by a clock running ahead", () => {
    localStorage.setItem("study_plan", JSON.stringify({ plan: "3m", skills: ["dsa"], at: 9e12 }));
    writePlanState({ plan: "6m", skills: ["dsa"] });
    const mine = readCourses().study_plan!;
    expect(mine.at).toBe(9e12 + 1);
    expect(mergeCourses({ study_plan: mine }, { study_plan: { plan: "3m", skills: ["dsa"], at: 9e12 } }).study_plan).toEqual(mine);
  });

  it("stamps the plan when it is saved, and tells sync about course writes", () => {
    const heard = vi.fn();
    window.addEventListener(COURSE_EVENT, heard);
    vi.spyOn(Date, "now").mockReturnValue(1234);
    writePlanState({ plan: "3m", skills: ["dsa"] });
    writeJSON("oop_checks", { c1: true });
    expect(readCourses().study_plan).toEqual({ plan: "3m", skills: ["dsa"], at: 1234 });
    expect(heard).toHaveBeenCalledTimes(2);
    window.removeEventListener(COURSE_EVENT, heard);
    vi.restoreAllMocks();
  });
});

describe("course progress in sync", () => {
  const store = emptyAppStoreV2();
  const gist = (courses?: Courses) => JSON.stringify({ ...toExportableV2(store), courses });

  it("first device uploads its course progress", () => {
    const plan = planSync(store, null, full);
    expect(plan.push).toBe(true);
    expect(JSON.parse(plan.upload).courses.oop_checks).toEqual({ c1: true });
  });

  it("keeps ticks from both devices: applies the gist's here and pushes this device's", () => {
    const plan = planSync(store, gist({ oop_checks: { c2: true } }), { oop_checks: { c1: true } });
    expect(plan).toMatchObject({ applyLocal: true, push: true });
    expect(plan.courses.oop_checks).toEqual({ c1: true, c2: true });
    expect(JSON.parse(plan.upload).courses.oop_checks).toEqual({ c1: true, c2: true });
  });

  it("already in step: nothing to apply, nothing to push", () => {
    const merged = mergeCourses(full, {});
    expect(planSync(store, gist(merged), full)).toMatchObject({ applyLocal: false, push: false });
  });

  it("a gist from before course sync gets this device's course progress, and none is lost", () => {
    expect(planSync(store, gist(), full)).toMatchObject({ applyLocal: false, push: true });
    expect(planSync(store, gist(), {})).toMatchObject({ applyLocal: false, push: false });
  });
});
