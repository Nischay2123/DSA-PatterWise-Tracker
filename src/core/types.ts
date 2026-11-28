import type { Lesson } from "../oop/kit";

export type CourseId = "sql" | "dbms" | "os";

// A lesson in the SQL / DBMS / OS courses. Hours, plan verdicts and the
// "essentials" note live in plan/data.ts, keyed by lesson id.
export interface CoreLesson extends Lesson {
  step?: string; // roadmap step, e.g. "SQL-1"
  tier: "start" | 1 | 2 | "rev";
}
