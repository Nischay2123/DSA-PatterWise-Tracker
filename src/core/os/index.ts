import { OS_HOME } from "./home";
import { OS_START } from "./start";
import { OS_C } from "./c";
import { OS_PROCESSES } from "./processes";
import { OS_SCHED } from "./scheduling";
import { OS_MEMORY } from "./memory";
import { OS_CONCURRENCY } from "./concurrency";
import { OS_JAVA } from "./java";
import { OS_FILES } from "./files";
import { OS_LINUX } from "./linux";
import { OS_REVISION } from "./revision";
import type { CoreLesson } from "../types";

// Course order. Each file exports its lessons in reading order.
export const LESSONS: CoreLesson[] = [
  ...OS_HOME,
  ...OS_START,
  ...OS_C,
  ...OS_PROCESSES,
  ...OS_SCHED,
  ...OS_MEMORY,
  ...OS_CONCURRENCY,
  ...OS_JAVA,
  ...OS_FILES,
  ...OS_REVISION,
  ...OS_LINUX,
];
