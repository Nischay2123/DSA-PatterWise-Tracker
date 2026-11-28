import { DBMS_HOME } from "./home";
import { DBMS_MODELING } from "./modeling";
import { DBMS_ALGEBRA } from "./algebra";
import { DBMS_INDEXING } from "./indexing";
import { DBMS_TX } from "./transactions";
import { DBMS_APPLIED } from "./applied";
import { DBMS_INTERNALS } from "./internals";
import { DBMS_DISTRIBUTED } from "./distributed";
import { DBMS_REVISION } from "./revision";
import type { CoreLesson } from "../types";

// Tier 2 follows the roadmap, not file order: replication and sharding, the
// job-queue capstone, the engine internals, the KV capstone, then consistency
// and caching. Revision sits right after Tier 1, where interview prep ends.
const TIER2_ORDER = ["replication", "sharding", "capstone-queue", "storage", "query-processing", "cc-recovery", "capstone-kv", "consistency", "caching"];
const tier2 = [...DBMS_INTERNALS, ...DBMS_DISTRIBUTED];
const byOrder = (id: string) => tier2.find((l) => l.id === id)!;

export const LESSONS: CoreLesson[] = [
  ...DBMS_HOME,
  ...DBMS_MODELING, // er-model … normal-forms, decomposition
  ...DBMS_ALGEBRA, // relational-algebra, right after the decomposition lesson
  ...DBMS_INDEXING,
  ...DBMS_TX,
  ...DBMS_APPLIED,
  ...DBMS_REVISION,
  ...TIER2_ORDER.map(byOrder),
];
