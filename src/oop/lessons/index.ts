import type { Lesson } from "../kit";
import { START } from "./start";
import { CLASSES } from "./classes";
import { STATIC } from "./static";
import { PILLARS } from "./pillars";
import { ACCESS } from "./access";
import { ABSTRACT } from "./abstract";
import { GENERICS } from "./generics";
import { COLLECTIONS } from "./collections";
import { INTERVIEW } from "./interview";

// Course order. Each module file exports its lessons in reading order.
export const LESSONS: Lesson[] = [
  ...START,
  ...CLASSES,
  ...STATIC,
  ...PILLARS,
  ...ACCESS,
  ...ABSTRACT,
  ...GENERICS,
  ...COLLECTIONS,
  ...INTERVIEW,
];
