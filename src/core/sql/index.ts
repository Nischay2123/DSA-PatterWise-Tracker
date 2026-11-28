import { SQL_HOME } from "./home";
import { SQL_SELECT } from "./select";
import { SQL_JOINS } from "./joins";
import { SQL_DRILL } from "./drill";
import { SQL_FUNCTIONS } from "./functions";
import { SQL_WINDOWS } from "./windows";
import { SQL_PATTERNS } from "./patterns";
import { SQL_THEORY } from "./theory";
import { SQL_ADVANCED } from "./advanced";
import { SQL_REVISION } from "./revision";
import type { CoreLesson } from "../types";

// Course order. Each file exports its lessons in reading order.
export const LESSONS: CoreLesson[] = [
  ...SQL_HOME,
  ...SQL_SELECT,
  ...SQL_JOINS,
  ...SQL_DRILL,
  ...SQL_FUNCTIONS,
  ...SQL_WINDOWS,
  ...SQL_PATTERNS,
  ...SQL_THEORY,
  ...SQL_REVISION,
  ...SQL_ADVANCED,
];
