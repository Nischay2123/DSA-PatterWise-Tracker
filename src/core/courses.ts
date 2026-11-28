import type { Lesson } from "../oop/kit";
import type { CourseSkill } from "./plan/data";

// Each course is its own page and its own chunk, loaded when the page opens.
export interface CourseDef {
  id: CourseSkill;
  title: string;
  base: string; // lesson hashes are `${base}/${lessonId}`
  load: () => Promise<Lesson[]>;
}

export const COURSES: Record<CourseSkill, CourseDef> = {
  oop: { id: "oop", title: "OOP in Java", base: "#/oop-java", load: () => import("../oop/lessons").then((m) => m.LESSONS) },
  sql: { id: "sql", title: "SQL", base: "#/sql", load: () => import("./sql").then((m) => m.LESSONS) },
  dbms: { id: "dbms", title: "DBMS", base: "#/dbms", load: () => import("./dbms").then((m) => m.LESSONS) },
  os: { id: "os", title: "Operating Systems", base: "#/os", load: () => import("./os").then((m) => m.LESSONS) },
};
