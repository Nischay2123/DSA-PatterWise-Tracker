/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import { LESSONS as SQL } from "./sql";
import { LESSONS as DBMS } from "./dbms";
import { LESSONS as OS } from "./os";
import { LESSONS as OOP } from "../oop/lessons";
import { COURSES as PAGES } from "./courses";

const COURSES: Record<string, { id: string }[]> = { sql: SQL, dbms: DBMS, os: OS, "oop-java": OOP };
const SOURCES = import.meta.glob<string>(["./*/*.tsx", "../oop/lessons/*.tsx", "../components/PlanPage.tsx"], { query: "?raw", import: "default", eager: true });
const VIEWS = ["topics", "last-2-weeks", "how"];

describe("course links", () => {
  it("has unique lesson ids within each course", () => {
    for (const [course, lessons] of Object.entries(COURSES)) {
      const ids = lessons.map((l) => l.id);
      expect(ids.length, course).toBe(new Set(ids).size);
    }
  });

  it("loads each course page's lessons", async () => {
    expect((await PAGES.sql.load()).length).toBe(SQL.length);
    expect((await PAGES.dbms.load()).length).toBe(DBMS.length);
    expect((await PAGES.os.load()).length).toBe(OS.length);
    expect((await PAGES.oop.load()).length).toBe(OOP.length);
  });

  it("links only to lessons and plan views that exist", () => {
    const broken: string[] = [];
    for (const [file, src] of Object.entries(SOURCES)) {
      for (const [, course, id] of src.matchAll(/#\/(sql|dbms|os|oop-java)\/([\w-]+)/g)) {
        if (!COURSES[course].some((l) => l.id === id)) broken.push(`${file}: #/${course}/${id}`);
      }
      for (const [, view] of src.matchAll(/#\/plan\/([\w-]+)/g)) if (!VIEWS.includes(view)) broken.push(`${file}: #/plan/${view}`);
      if (src.includes("#/core/")) broken.push(`${file}: old #/core/ link`);
    }
    expect(Object.keys(SOURCES).length).toBeGreaterThan(35);
    expect(broken).toEqual([]);
  });
});
