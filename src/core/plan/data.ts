import questionsData from "../../../data/questions.json";
import { CURATED_LISTS, GOAL_PRESETS } from "../../revision/goal";
import type { QuestionData } from "../../types";

// The Study plan, as data. This file owns each course lesson's hours, its
// verdict in each of the four plans and its "essentials" note; the lesson files
// own only their text. Titles are repeated here so the plan page never has to
// load the lesson chunks (0.4–1.3 MB each); data.test.ts checks them against
// the real lessons.

export type PlanId = "1m" | "3m" | "6m" | "12m";
export type SkillId = "dsa" | "oop" | "sql" | "dbms" | "os";
export type CourseSkill = Exclude<SkillId, "dsa">;
export type Verdict = "do" | "ess" | "skip";

export const PLAN_IDS: PlanId[] = ["1m", "3m", "6m", "12m"];
export const SKILL_IDS: SkillId[] = ["dsa", "oop", "sql", "dbms", "os"];

export const SKILLS: Record<SkillId, { title: string; short: string; href: string }> = {
  dsa: { title: "DSA", short: "DSA", href: "#/tracker" },
  oop: { title: "OOP in Java", short: "OOP", href: "#/oop-java" },
  sql: { title: "SQL", short: "SQL", href: "#/sql" },
  dbms: { title: "DBMS", short: "DBMS", href: "#/dbms" },
  os: { title: "Operating Systems", short: "OS", href: "#/os" },
};

export const VERDICT_LABEL: Record<Verdict, string> = { do: "Do fully", ess: "Essentials only", skip: "Skip for now" };

export interface PlanMeta {
  id: PlanId;
  label: string; // "3 months"
  name: string; // "Interview soon"
  forWhom: string;
  weeks: number;
  dsaPreset: string; // a GOAL_PRESETS id: the DSA list this plan names
  altPreset?: string; // a second list the plan offers instead (named in its tip or note)
  dsaNote?: string;
  tip?: string;
  weekly: string; // the standing every-week line
}

export const PLANS: PlanMeta[] = [
  {
    id: "1m",
    label: "1 month",
    name: "Crash revision",
    forWhom: "Interview within 5 weeks, and you have studied these subjects once before.",
    weeks: 4,
    dsaPreset: "blind75",
    altPreset: "lc75",
    tip: "Targeting service companies (TCS, Infosys, Accenture)? Use LeetCode 75 instead of Blind 75 and put the saved hours into the revision kits.",
    weekly: "Every day: clear Reviews due on the Tracker. In week 4, one 45-minute timed mock a day.",
  },
  {
    id: "3m",
    label: "3 months",
    name: "Interview soon",
    forWhom: "Interview in 2–4 months.",
    weeks: 12,
    dsaPreset: "nc150",
    tip: "Service companies lean on SQL theory and the DBMS and OS revision kits; product companies lean on DSA. Don't trim DSA for a product company.",
    weekly: "Every week: clear Reviews due and do the Weekly sweep. From week 6, one timed 45-minute DSA mock a week.",
  },
  {
    id: "6m",
    label: "6 months",
    name: "Strong foundation",
    forWhom: "Placements in about 6 months, or a job switch.",
    weeks: 26,
    dsaPreset: "nc250",
    altPreset: "a2z",
    dsaNote: "New to DSA? Follow Striver A2Z instead: it starts from the basics and adds about 150 hours.",
    weekly: "Every week: clear Reviews due and do the Weekly sweep. From week 9, a timed DSA mock every two weeks; every week from week 19.",
  },
  {
    id: "12m",
    label: "12 months",
    name: "Deep engineer",
    forWhom: "No deadline: you want to be the engineer who knows what runs under your code.",
    weeks: 52,
    dsaPreset: "a2z",
    dsaNote: "Striver A2Z starts from the basics and covers every topic. The Tracker's other problems are there for upkeep once you finish it.",
    weekly: "Every week: clear Reviews due and do the Weekly sweep. From week 13, a timed DSA mock every two weeks.",
  },
];

export const planMeta = (id: PlanId) => PLANS.find((p) => p.id === id)!;

/* ---------- course lessons ---------- */

export interface Row {
  id: string;
  title: string;
  hours: number; // with practice, when done fully
  v: string; // verdict per plan, 1m 3m 6m 12m: D = do fully, E = essentials only, S = skip for now
  ess?: string; // what "essentials only" means for this lesson
  ifAsked?: string; // when skipped: the interview minimum
}

const r = (id: string, title: string, hours: number, v: string, ess?: string, ifAsked?: string): Row => ({ id, title, hours, v, ess, ifAsked });

// OOP lessons are short; in the 1-month plan most get this one note.
const OOP_ESS = "Read the Done-when items, the traps and the Q&A in this lesson; skip the long examples.";

// Course order. Course overview pages and the OOP Mastery checklist are not rows: they are not lessons to finish.
export const ROWS: Record<CourseSkill, Row[]> = {
  oop: [
    r("why-classes", "Why Classes Exist", 0.75, "EDDD", OOP_ESS),
    r("objects-memory", "Objects, new & Memory", 1, "EDDD", OOP_ESS),
    r("constructors", "Constructors & this", 1, "EDDD", OOP_ESS),
    r("wrappers-final", "Wrappers, final & GC", 1, "EDDD", OOP_ESS),
    r("strings", "Strings, the Pool & StringBuilder", 1.5, "EDDD", OOP_ESS),
    r("packages", "Packages & Imports", 0.75, "SDDD"),
    r("static", "The static Keyword", 1, "EDDD", OOP_ESS),
    r("inner-classes", "Inner & Nested Classes", 1, "SDDD"),
    r("singleton", "Singleton & println", 1, "EDDD", OOP_ESS),
    r("inheritance", "Inheritance", 1, "EDDD", OOP_ESS),
    r("parent-ref", "Parent Reference, Child Object", 1, "EDDD", OOP_ESS),
    r("super-order", "super & Constructor Order", 1, "EDDD", OOP_ESS),
    r("polymorphism", "Polymorphism", 1.5, "EDDD", OOP_ESS),
    r("encap-abs", "Encapsulation vs Abstraction", 0.75, "EDDD", OOP_ESS),
    r("access", "Access Modifiers", 1, "EDDD", OOP_ESS),
    r("object-class", "The Object Class", 1.5, "EDDD", OOP_ESS),
    r("abstract", "Abstract Classes", 1, "EDDD", OOP_ESS),
    r("interfaces", "Interfaces", 2, "EDDD", OOP_ESS),
    r("composition", "Composition & Relationships", 1, "EDDD", OOP_ESS),
    r("generics", "Generics & a Custom ArrayList", 2, "SDDD"),
    r("comparing-lambdas", "Comparable, Comparator & Lambdas", 1.5, "EDDD", OOP_ESS),
    r("exceptions", "Exception Handling", 2, "EDDD", OOP_ESS),
    r("cloning", "Cloning: Shallow vs Deep", 1, "SDDD"),
    r("collections", "Lists, Sets and Maps", 2, "EDDD", OOP_ESS),
    r("hashmap", "How HashMap works", 1.25, "EDDD", "Step through the put/get stepper and read the HashMap vs ConcurrentHashMap table; skip Deep."),
    r("enums", "Enums", 0.75, "SDDD"),
    r("records-sealed", "Records & Sealed Classes", 1, "SSDD"),
    r("design", "Immutability & SOLID", 1, "SDDD"),
    r("patterns", "Design patterns", 1, "SEDD", "Strategy and Builder only; skim Observer and the table.", "If asked: name Strategy, Builder and Observer and one use each."),
    r("traps", "Interview Traps", 1.5, "DDDD"),
    r("qa", "Interview Questions", 2, "DDDD"),
  ],
  sql: [
    r("select", "SELECT, WHERE, ORDER BY", 3.5, "EDDD", "Re-read NULL and ORDER BY … LIMIT, then do Predict the output and the interview questions."),
    r("joins", "JOINs", 3.5, "EDDD", "Re-read how a join builds its rows and the LEFT JOIN + WHERE trap, then do Predict the output and the interview questions."),
    r("group-by", "GROUP BY & HAVING", 3.5, "EDDD", "Re-read WHERE vs HAVING and grouping a LEFT JOIN, then do Predict the output and the interview questions."),
    r("nulls-subqueries", "NULLs, COUNT and subqueries", 5.5, "EDDD", "Re-read the NOT IN + NULL trap, EXISTS and correlated subqueries, then do Predict the output and the interview questions."),
    r("modify", "Changing data: INSERT, UPDATE, DELETE", 4.5, "EDDD", "Read DELETE vs TRUNCATE vs DROP, UPSERT and the foreign-key actions, then do the interview questions."),
    r("functions", "Functions: text, dates, numbers", 2.5, "SDDD", "Text, Date, Number functions and the NULL helpers sections; skip the MySQL/Oracle table and the Deep; do exercises 1–3.", "If asked: COALESCE and NULLIF, joining strings, and date arithmetic, from the NULL helpers and Date sections."),
    r("ranking", "Window functions: ranking", 3.5, "DDDD"),
    r("lag-frames", "LAG/LEAD, running totals and frames", 3.5, "DDDD"),
    r("ctes", "CTEs and recursive queries", 2.5, "EDDD", "Write one WITH query and one WITH RECURSIVE hierarchy walk; skip generating calendar rows."),
    r("pattern-method", "How to solve any SQL problem", 2.5, "EDDD", "Learn the 5 steps (grain, sources, filter, shape, verify) and the words-to-pattern map; skip the long walk-throughs."),
    r("patterns-rank", "Ranking & comparison patterns", 3, "EDDD", "Read each pattern card and solve its worked example yourself."),
    r("patterns-time", "Time-series patterns I: growth, running totals, streaks", 2.5, "EDDD", "Read the three pattern cards (#6–#8) and solve one example of each."),
    r("patterns-time-2", "Time-series patterns II: sessions, funnels, retention", 2.5, "SDDD", "Read cards #9 and #10; do the time-limited funnel drill.", "If a SQL round is near: read the funnel card and do the funnel drill."),
    r("patterns-shape", "Shaping patterns I: pivot, fill, division", 2, "EDDD", "Read the three pattern cards (#1, #11, #12) and solve one example of each."),
    r("patterns-shape-2", "Shaping patterns II: trees, medians, intervals", 2, "SDDD", "Read cards #13–#15 and #15b; solve one example of each.", "If a SQL round is near: read the medians card only."),
    r("sql50-plan", "Practice plan: SQL 50 by pattern", 16, "EDDD", "Drill cards, the 10 paper problems, and Round 7 problems 1–9 (the Mediums); skip the MySQL rewrites and the LeetCode rounds."),
    r("theory", "DDL and data types", 1.5, "EEDD", "Read the statement-family, type and constraint tables; skip ALTER TABLE and the identity details."),
    r("views-triggers", "Views, triggers and procedures", 2, "EEDD", "Read views vs materialized views and the audit trigger; skim procedures and GRANT."),
    r("sql-mcq", "MySQL, Oracle and the MCQ drill", 3, "EDDD", "Do the 20 MCQs and read the MySQL table; skip the Oracle section and the paper set."),
    r("sql-revision", "SQL revision kit", 9, "DDDD"),
    r("hard-problems", "Hard problems, step by step", 12, "SSSD", undefined, "If a hard SQL round is days away, do problems 2, 3 and 5 only."),
    r("antipatterns", "SQL antipatterns", 13, "SSSD", undefined, "Before a backend interview, read section 8 (SQL injection) and section 7 (spaghetti query) only."),
  ],
  dbms: [
    r("er-model", "ER model and keys", 3, "EDDD", "Read keys, cardinality and participation, and weak entities, then do Predict the answer and the interview questions."),
    r("er-to-tables", "From ER diagram to tables", 2, "SDDD", "Learn the mapping rules, then do Predict the output and the interview questions.", "If asked: a 1:N relationship becomes a foreign key on the N side, and M:N becomes a junction table."),
    r("fds-keys", "Functional dependencies and candidate keys", 4, "EDDD", "Learn closures and how to find every candidate key, then solve the numericals on paper; skip the Postgres demos."),
    r("normal-forms", "Normal forms and decomposition", 4, "EDDD", "Learn the 1NF → BCNF rules and a lossless split, then decompose the examples on paper; skip the Postgres proof."),
    r("decomposition", "Decomposition algorithms", 3, "SDDD", "Do minimal cover and the BCNF split steppers, and the lossless/dependency problem set; skim the chase and 4NF.", "Normal forms covers the interview level. Preparing for GATE? Do the minimal cover and BCNF split steppers."),
    r("relational-algebra", "Relational algebra and calculus", 2, "SDDD", "σ, π, joins and division with their SQL; skim TRC.", "If asked: σ filters rows (WHERE), π picks columns (the SELECT list), ⋈ joins, and division answers \"for all\" questions."),
    r("btree", "How an index works: the B+ tree", 4.5, "EDDD", "Know why a B+ tree beats a BST or a hash table, how a page splits, and heap vs clustered storage."),
    r("index-numericals", "File organisation and index numericals", 2.5, "SDDD", "Do the worked example and the B+ order table; 3 problems from each set.", "Preparing for GATE? Do the worked example and the B+ order table."),
    r("explain", "Reading EXPLAIN", 4, "EDDD", "Read a plan line by line and learn the scan types; skip running the lab."),
    r("index-design", "Designing indexes", 5.5, "EDDD", "Learn the leftmost-prefix rule, what hides an index (functions, LIKE '%x'), covering indexes and keyset pagination; skip the lab."),
    r("acid", "Transactions and ACID", 3, "EDDD", "Name the guarantee that saves each of the four broken transfers, and what COMMIT and ROLLBACK do; skip running them."),
    r("schedules", "Schedules and serializability", 3.5, "SDDD", undefined, "If asked: a schedule is serializable when it ends the same as running the transactions one at a time."),
    r("isolation", "Isolation levels and anomalies", 5.5, "EDDD", "Learn the anomalies and which isolation level allows each, and Postgres's default level; skip running the two-session labs."),
    r("acid-internals", "How ACID is implemented", 3.5, "SDDD", "Explain the write-ahead log, MVCC snapshots and optimistic vs pessimistic locking in one paragraph each.", "If asked: the write-ahead log is written before the data pages so a crash can be replayed, and MVCC lets readers see a snapshot."),
    r("recovery-occ", "Recovery and OCC by hand", 2, "SSDD", undefined, "If asked: after a crash, redo committed transactions and undo uncommitted ones, scanning back to the last checkpoint."),
    r("seat-booking", "Project: seat booking without double booking", 5, "EEDD", "Know the four fixes (FOR UPDATE, a version column, a UNIQUE constraint, SERIALIZABLE + retry) and when to use each; build it later."),
    r("design-drills", "Live schema-design drills", 5.5, "SDDD", "Read the method, then do Drill 1 (BookMyShow) against the clock.", "If a schema-design round is near: read the method and do Drill 1 (BookMyShow)."),
    r("production", "Postgres in production", 9, "SEED", "Read connection pools, the ORM N+1, finding slow queries, the lock queue and the backups section; skip the hands-on."),
    r("scale-primer", "Data at scale: a primer", 4, "SEDD", "Know SQL vs NoSQL, replication lag and sharding vs partitioning in one paragraph each.", "If asked: SQL vs NoSQL, and what replication lag does to a read just after a write."),
    r("dbms-revision", "DBMS revision kit", 9, "DDDD"),
    r("replication", "Replication", 8, "SSSD", undefined, "If asked: sync vs async replication, and what replication lag does to read-your-writes."),
    r("sharding", "Partitioning and sharding", 6, "SSSD", undefined, "If asked: partitioning vs sharding, range vs hash, and the celebrity hotspot."),
    r("capstone-queue", "Capstone C1: a job queue on Postgres", 15, "SSSD", undefined, "If asked: explain FOR UPDATE SKIP LOCKED plus a lease in two minutes."),
    r("storage", "Storage and the buffer pool", 20, "SSSD", undefined, "If asked: slotted pages, what a buffer pool's dirty bit is for, and why LRU floods on a big scan."),
    r("query-processing", "Query processing and the optimizer", 30, "SSSD", undefined, "If asked: EXPLAIN estimated vs actual rows, and when nested loop, hash and merge joins win."),
    r("cc-recovery", "Concurrency control and recovery internals", 40, "SSSD", undefined, "The transactions lessons cover the interview level. If curious, skim the MVCC section and the steal/no-force table."),
    r("capstone-kv", "Capstone C2: a crash-safe key-value store", 20, "SSSD", undefined, "If asked: append-only log + CRC + fsync policy, and why kill -9 isn't a power cut."),
    r("consistency", "Consistency, CAP and consensus", 10, "SSED", "CAP and PACELC, and why two-phase commit blocks; skip Raft and clocks.", "If you face system-design rounds: CAP + PACELC and why 2PC blocks."),
    r("caching", "Caching in front of a database", 5, "SSED", "Cache-aside with delete-on-write, TTLs, and what a thundering herd is.", "If asked: cache-aside with delete-on-write, TTLs, and the thundering herd."),
  ],
  os: [
    r("setup", "Set up your Linux lab", 1, "SDDD", undefined, "Only needed for the labs. Read the commands and set it up later."),
    r("what-is-os", "What an OS does", 2.5, "EDDD", "Read every section; skip running the C examples."),
    r("how-cpu-works", "How a CPU runs your program, and how a computer boots", 2.5, "EDDD", "Read the fetch-decode-execute Stepper, 'The clock: what 3 GHz means', the memory-hierarchy table, the power-button Stepper and the three model answers; skip the Deep boxes and the pipeline stall table."),
    r("c-basics", "C for Java developers", 5, "SEDD", "Read Java and C side by side, pointers, arrays and strings, so you can follow the C in later lessons; skip the exercises."),
    r("c-memory", "Memory in C: stack, heap, malloc, valgrind", 5, "SEDD", "Read only 'The memory layout of a process' and the stack vs heap comparison in 'The stack: one frame per call'."),
    r("process", "The process abstraction", 4, "EDDD", "Learn process states, the context switch and process vs thread; skip the labs."),
    r("fork-exec", "fork, exec, wait and the shell", 6, "SEDD", "Do the theory and the 10 fork puzzles; skip building the shell."),
    r("scheduling", "CPU scheduling", 7, "EEDD", "Solve every algorithm's numerical on paper; skip the OSTEP simulators."),
    r("address-spaces", "Address spaces and segmentation", 5, "SEDD", "Learn why virtual addresses exist, base-and-bounds and segment-table translation, internal vs external fragmentation and first/best/worst fit, then solve the translation numericals; skip the C proof program."),
    r("paging", "Paging and the TLB", 6.5, "EEDD", "Learn VPN and offset, multi-level page tables and the TLB, then solve the effective-access-time numerical."),
    r("virtual-memory", "Virtual memory: page faults and replacement", 7.5, "EEDD", "Learn the page-fault path and FIFO, LRU, Optimal and Clock, then solve the fault-counting numericals; skip the /usr/bin/time lab."),
    r("threads-locks", "Threads, races and locks", 7, "EEDD", "Learn why counter++ races, the three critical-section requirements, mutex vs spinlock and compare-and-swap; skip the C labs."),
    r("cv-semaphores", "Condition variables, semaphores and classic problems", 8.5, "SEDD", "Learn the classic problems and why a condition-variable wait sits in a while; skip the pthreads lab."),
    r("deadlock", "Deadlock", 5.5, "EDDD", "Coffman's four conditions, resource-allocation graphs and the Banker's algorithm by hand; skip the C example."),
    r("java-threads", "Java threads, locks and the memory model", 5, "EDDD", "synchronized, wait/notify in a while, volatile, the happens-before definition (the edge table is optional), then write the thread-safe singleton."),
    r("java-patterns", "Producer-consumer, thread pools and deadlocks in Java", 5, "SDDD"),
    r("java-classics", "Java concurrency interview classics", 3, "SDDD", "Read Interruption, Odd and even printing, wait() vs sleep(); do the round-robin Exercise.", "If asked: odd and even printing with two threads, and wait() vs sleep() (wait gives up the lock, sleep keeps it)."),
    r("filesystems", "Files, inodes and crash consistency", 6, "SEDD", "Do the theory and the 'For interviews' file allocation section; skip adding > and | to the shell."),
    r("disks", "Disks, RAID and disk scheduling", 3, "SEDD", "Do the disk scheduling section and its Exercises and learn the RAID table; skim access time.", "If asked: FCFS, SSTF, SCAN and C-SCAN by hand, and what RAID 0, 1 and 5 trade off."),
    r("io-events", "I/O, mmap and event-driven servers", 5, "SEDD", "Learn blocking vs non-blocking I/O, epoll vs select and the event loop; skip the epoll lab."),
    r("os-revision", "OS revision kit", 9.5, "DDDD"),
    r("linux-backend", "Linux for backend engineers", 25.5, "SSSD"),
    r("capstone-server", "Capstone C3: one server, three concurrency models", 15.5, "SSSD"),
  ],
};

const LETTER: Record<string, Verdict> = { D: "do", E: "ess", S: "skip" };

export function rowOf(skill: CourseSkill, id: string): Row | undefined {
  return ROWS[skill].find((row) => row.id === id);
}

/** The lesson's verdict in a plan, or null when it isn't a plan lesson (an overview page). */
export function verdictOf(plan: PlanId, skill: CourseSkill, id: string): Verdict | null {
  const row = rowOf(skill, id);
  return row ? LETTER[row.v[PLAN_IDS.indexOf(plan)]] : null;
}

/** Hours a lesson costs under a verdict: essentials skip the labs and practice, about 40% of the lesson. */
export function hoursFor(row: Row, verdict: Verdict): number {
  return verdict === "do" ? row.hours : verdict === "ess" ? row.hours * 0.4 : 0;
}

/* ---------- DSA: the sheet stays as it is, the plan only names a list ---------- */

const TOPICS = (questionsData as QuestionData).topics;

export const DSA_TOPICS = TOPICS.map((t) => ({ id: t.id, name: t.name, prereqs: t.prereqs ?? [] }));

/** The DSA lists a plan offers: the one it names first, then its alternative. */
export function planPresets(plan: PlanId): string[] {
  const m = planMeta(plan);
  return m.altPreset ? [m.dsaPreset, m.altPreset] : [m.dsaPreset];
}

/** The problems of one topic that are in the list (the plan's own list by default), in sheet order. */
export function dsaProblems(plan: PlanId, topicId: string, preset = planMeta(plan).dsaPreset) {
  const list = presetList(preset);
  const topic = TOPICS.find((t) => t.id === topicId);
  const all = topic ? topic.patterns.flatMap((p) => p.problems) : [];
  return list ? all.filter((q) => list.has(q.id)) : all;
}

function presetList(preset: string): Set<string> | null {
  const goal = GOAL_PRESETS.find((p) => p.id === preset)!.goal;
  const list = goal.listId ? CURATED_LISTS[goal.listId] : undefined;
  return list ? new Set(list.ids) : null; // "full" names every problem
}

export function presetLabel(preset: string): string {
  return GOAL_PRESETS.find((p) => p.id === preset)!.label;
}

export function dsaListLabel(plan: PlanId, preset = planMeta(plan).dsaPreset): string {
  return presetLabel(preset);
}

/** The sheet's solve-time estimates plus 25% for review. */
export function dsaHours(problems: { estMinutes: string }[]): number {
  return (problems.reduce((sum, q) => sum + Number(q.estMinutes), 0) * 1.25) / 60;
}

/* ---------- week by week ---------- */

export interface Phase {
  from: number; // first week
  to: number; // last week
  label?: string;
  dsa: string[]; // DSA topic ids
  oop: string[];
  sql: string[];
  dbms: string[];
  os: string[];
  extra?: { hours: number; text: string }; // DSA time not tied to a topic: redos, mocks, upkeep
  checks: Partial<Record<SkillId, string[]>>; // "By the end you can…"
  halfway?: Partial<Record<SkillId, string[]>>; // a mid-block self-test, for blocks longer than 6 weeks
}

/** A self-test tick's storage key: by its words, so reordering blocks never moves a tick. Unique within a plan (tested). */
export const checkKey = (plan: PlanId, skill: SkillId, text: string) => `${plan}/${skill}/${text}`;

const w = (x: string) => (x ? x.split(" ") : []);
const ph = (from: number, to: number, dsa: string, oop: string, sql: string, dbms: string, os: string, checks: Phase["checks"], more: Partial<Phase> = {}): Phase => ({
  from,
  to,
  dsa: w(dsa),
  oop: w(oop),
  sql: w(sql),
  dbms: w(dbms),
  os: w(os),
  checks,
  ...more,
});

const KIT = "Answer every must-answer question in the revision kit aloud, 2 minutes each.";
const MOCKS = "Pass two timed 45-minute mocks.";
const MASTERY = "Tick at least 34 of the 38 items on the Mastery checklist.";
const TRAPS = "Get at least 8 of 10 traps right on a fresh read.";
// Self-tests point at real problems: ones on the Tracker outside your list, so you haven't seen them.
const fresh = (what: string, min = 45) => `On the Tracker, pick ${what} from outside your list that you haven't solved, and finish within ${min} minutes.`;
const UPKEEP = "Upkeep: 5 redos and 1 timed mock a week.";

// New lessons go into the block where their course neighbours sit; data.test.ts
// checks every kept lesson is scheduled once, in course order.
export const PHASES: Record<PlanId, Phase[]> = {
  "1m": [
    ph(1, 1, "recursion arrays binary-search strings", "why-classes objects-memory constructors wrappers-final strings static singleton inheritance parent-ref super-order polymorphism encap-abs access object-class", "select joins group-by nulls-subqueries modify", "er-model fds-keys normal-forms", "what-is-os how-cpu-works process scheduling", {
      dsa: [fresh("2 array or string mediums")],
      oop: ["Explain the four pillars aloud with one code example each, in 4 minutes."],
      sql: ["Solve 5 JOIN and GROUP BY problems on paper in 30 minutes."],
      dbms: ["Find the candidate keys of a relation and decompose it to BCNF in 10 minutes."],
      os: ["Draw a Round Robin Gantt chart and work out the average waiting time in 8 minutes."],
    }),
    ph(2, 2, "linked-list stack-queue bit-manipulation trees bst heaps", "abstract interfaces composition comparing-lambdas exceptions collections hashmap", "ranking lag-frames ctes pattern-method patterns-rank", "btree explain index-design", "paging virtual-memory threads-locks", {
      dsa: [fresh("2 linked-list or tree mediums")],
      oop: ["Write equals/hashCode and a Comparator lambda from memory."],
      sql: ["Write top-N per group and a running total from memory."],
      dbms: ["Say whether a composite index is used for 3 given WHERE clauses, and why."],
      os: ["Count the LRU page faults for a reference string in 8 minutes."],
    }),
    ph(3, 3, "backtracking greedy graphs dp tries", "traps qa", "patterns-time patterns-shape sql50-plan theory views-triggers sql-mcq", "acid isolation seat-booking", "deadlock java-threads", {
      dsa: [fresh("1 graph medium and 1 DP medium")],
      oop: [TRAPS],
      sql: ["Solve 5 Round 7 problems from the practice plan in 45 minutes."],
      dbms: ["Name the anomaly each isolation level allows, and the fixes for double booking."],
      os: ["Find a Banker's safe sequence in 8 minutes, and explain why wait() sits inside a while loop."],
    }),
    ph(4, 4, "", "", "sql-revision", "dbms-revision", "os-revision", { dsa: [MOCKS], oop: [MASTERY], sql: [KIT], dbms: [KIT], os: [KIT] }, {
      label: "Revision week",
      extra: { hours: 8, text: "Redo the problems you got wrong, plus a timed 45-minute mock a day." },
    }),
  ],
  "3m": [
    ph(1, 2, "fundamentals recursion arrays", "why-classes objects-memory constructors wrappers-final strings packages static inner-classes singleton", "select joins group-by nulls-subqueries", "er-model er-to-tables fds-keys normal-forms decomposition relational-algebra", "setup what-is-os how-cpu-works", {
      dsa: [fresh("2 array mediums")],
      oop: ["Draw stack and heap for Student b = a; and write a thread-safe singleton."],
      sql: ["Solve 5 JOIN and GROUP BY problems on paper in 30 minutes."],
      dbms: ["Find the candidate keys of a relation and decompose it to BCNF in 10 minutes."],
      os: ["Explain user mode vs kernel mode and what a system call does, in 2 minutes."],
    }),
    ph(3, 5, "binary-search strings linked-list stack-queue heaps", "inheritance parent-ref super-order polymorphism encap-abs access object-class abstract interfaces", "modify functions ranking lag-frames ctes pattern-method", "btree index-numericals explain index-design", "c-basics c-memory process fork-exec scheduling", {
      dsa: [fresh("2 linked-list or stack mediums")],
      oop: ["List the initialisation order of new Child(), and write equals/hashCode."],
      sql: ["Write top-N per group with DENSE_RANK and day-over-day change with LAG, from memory."],
      dbms: ["Read an EXPLAIN plan and pick a composite index for a slow query."],
      os: ["Solve a fork-count puzzle and an SRTF Gantt chart, 8 minutes each."],
    }),
    ph(6, 8, "trees bst graphs dp", "composition generics comparing-lambdas exceptions cloning collections hashmap", "patterns-rank patterns-time patterns-time-2 patterns-shape patterns-shape-2", "acid schedules isolation acid-internals", "address-spaces paging virtual-memory threads-locks cv-semaphores deadlock", {
      dsa: [fresh("1 tree medium and 1 graph medium"), fresh("1 DP medium", 25)],
      oop: ["Write a Comparator lambda without the subtraction bug, and a custom checked exception."],
      sql: ["Name the pattern of 10 problems, 1 minute each."],
      dbms: ["Draw the precedence graph of a schedule, and name the anomalies each isolation level allows."],
      os: ["Solve a TLB effective-access-time, an LRU page-fault and a Banker's problem, 8 minutes each."],
    }),
    ph(9, 10, "bit-manipulation backtracking greedy tries", "enums design patterns traps qa", "sql50-plan theory views-triggers", "seat-booking design-drills production scale-primer", "java-threads java-patterns java-classics", {
      dsa: [fresh("1 backtracking medium and 1 greedy medium")],
      oop: [TRAPS],
      sql: ["Solve 5 Round 7 problems from the practice plan in 45 minutes."],
      dbms: ["Design the schema for a drill in 30 minutes, and explain the double-booking fixes."],
      os: ["Write producer-consumer in Java from memory."],
    }),
    ph(11, 12, "", "", "sql-mcq sql-revision", "dbms-revision", "filesystems disks io-events os-revision", { dsa: [MOCKS], oop: [MASTERY], sql: ["Score at least 16 of 20 on the MCQ drill.", KIT], dbms: [KIT], os: ["Solve a SCAN disk-scheduling problem in 8 minutes, and explain epoll vs select in 2 minutes.", KIT] }, {
      label: "Last 2 weeks",
      extra: { hours: 24, text: "Redo the problems you got wrong, plus two timed mocks a week." },
    }),
  ],
  "6m": [
    ph(1, 4, "fundamentals recursion sorting arrays", "why-classes objects-memory constructors wrappers-final strings packages static inner-classes singleton", "select joins group-by nulls-subqueries modify functions ranking", "er-model er-to-tables fds-keys normal-forms decomposition relational-algebra", "", {
      dsa: [fresh("2 array mediums")],
      oop: ["Draw stack and heap for Student b = a; and write a thread-safe singleton."],
      sql: ["Solve 5 problems mixing JOIN, GROUP BY and RANK on paper in 30 minutes."],
      dbms: ["Find the candidate keys of a relation and decompose it to BCNF in 10 minutes."],
    }),
    ph(5, 8, "binary-search strings linked-list", "inheritance parent-ref super-order polymorphism encap-abs access object-class", "lag-frames ctes pattern-method patterns-rank", "btree index-numericals", "setup what-is-os how-cpu-works c-basics c-memory", {
      dsa: [fresh("2 binary-search or linked-list mediums")],
      oop: ["List the initialisation order of new Child(), and write equals/hashCode."],
      sql: ["Solve one problem per ranking pattern, 15 minutes each."],
      dbms: ["Explain why a database index is a B+ tree and not a binary search tree, in 2 minutes."],
      os: ["Write and run a C program that uses malloc and free with no valgrind errors."],
    }),
    ph(9, 13, "bit-manipulation stack-queue trees heaps", "abstract interfaces composition generics comparing-lambdas exceptions cloning collections hashmap", "patterns-time patterns-time-2 patterns-shape patterns-shape-2", "explain index-design acid schedules", "process fork-exec scheduling address-spaces paging", {
      dsa: [fresh("1 tree medium and 1 heap medium")],
      oop: ["Write a generic class with a bounded type, and a Comparator lambda."],
      sql: ["Solve one problem per time-series and shaping pattern."],
      dbms: ["Pick an index for 3 slow queries and confirm each with EXPLAIN.", "Explain each ACID property with the bank-transfer example, and draw the precedence graph of a schedule."],
      os: ["Solve a fork puzzle, an SRTF Gantt chart and a paging address translation, 8 minutes each."],
    }),
    ph(14, 18, "greedy backtracking bst graphs", "enums records-sealed design patterns", "sql50-plan", "isolation acid-internals recovery-occ", "virtual-memory threads-locks cv-semaphores deadlock", {
      dsa: [fresh("1 graph medium and 1 backtracking medium")],
      oop: ["Write an enum with fields, and a record with a defensive copy."],
      sql: ["Finish the practice plan's paper problems and Round 7, with mediums in 15 minutes or less."],
      dbms: ["Name the anomalies each isolation level allows, and explain the write-ahead log and MVCC in one paragraph each."],
      os: ["Count LRU page faults and find a Banker's safe sequence, 8 minutes each, and fix a deadlock by ordering the locks."],
    }),
    ph(19, 23, "tries dp advanced-strings", "traps qa", "theory views-triggers sql-mcq", "seat-booking design-drills production scale-primer", "java-threads java-patterns java-classics filesystems disks io-events", {
      dsa: [fresh("1 DP medium")],
      oop: [TRAPS],
      sql: ["Paper set: 5 problems in 45 minutes."],
      dbms: ["Design a schema in 30 minutes, and explain the four fixes for double booking."],
      os: ["Write producer-consumer in Java from memory, and explain epoll in 2 minutes."],
    }),
    ph(24, 26, "", "", "sql-revision", "dbms-revision consistency caching", "os-revision", { dsa: [MOCKS], oop: [MASTERY], sql: [KIT], dbms: [KIT], os: [KIT] }, {
      label: "Last 3 weeks",
      extra: { hours: 30, text: "Redo the problems you got wrong, plus a timed mock every week." },
    }),
  ],
  "12m": [
    ph(1, 8, "fundamentals recursion sorting arrays bit-manipulation", "why-classes objects-memory constructors wrappers-final strings packages static inner-classes singleton", "select joins group-by nulls-subqueries modify functions ranking lag-frames ctes", "er-model er-to-tables fds-keys normal-forms decomposition relational-algebra", "", {
      dsa: [fresh("2 array mediums")],
      oop: ["Draw stack and heap for Student b = a; and write a thread-safe singleton."],
      sql: ["Write top-N per group, LAG and a recursive CTE from memory."],
      dbms: ["Find the candidate keys of a relation and decompose it to BCNF in 10 minutes."],
    }, {
      halfway: {
        dsa: ["Solve 3 recursion problems from your list again without notes, 15 minutes each."],
        oop: ["Explain what new does in memory, and why == on two Strings can be false."],
        sql: ["Write a LEFT JOIN with GROUP BY and HAVING from memory."],
        dbms: ["Draw an ER diagram for a small library and mark its keys."],
      },
    }),
    ph(9, 18, "binary-search strings linked-list stack-queue heaps trees", "inheritance parent-ref super-order polymorphism encap-abs access object-class abstract interfaces composition", "pattern-method patterns-rank patterns-time patterns-time-2 patterns-shape patterns-shape-2", "btree index-numericals explain index-design", "setup what-is-os how-cpu-works c-basics c-memory process fork-exec scheduling", {
      dsa: [fresh("1 stack medium and 1 tree medium")],
      oop: ["Resolve a default-method diamond, and refactor an inheritance design into composition."],
      sql: ["Solve one problem per pattern card, 15 minutes each."],
      dbms: ["Pick an index for 3 slow queries and confirm each with EXPLAIN."],
      os: ["Solve a fork puzzle and an SRTF Gantt chart, 8 minutes each."],
    }, {
      halfway: {
        dsa: ["Solve 2 binary-search problems from your list again without notes, 20 minutes each."],
        oop: ["Show in code how a Parent reference runs the Child's version of a method."],
        sql: ["Talk through the 5-step method on one Round 7 problem, aloud."],
        dbms: ["Explain why a database index is a B+ tree and not a binary search tree, in 2 minutes."],
        os: ["Explain what happens during a system call, in 2 minutes."],
      },
    }),
    ph(19, 30, "greedy backtracking bst graphs dp", "generics comparing-lambdas exceptions cloning collections hashmap enums records-sealed design patterns traps qa", "sql50-plan theory views-triggers sql-mcq", "acid schedules isolation acid-internals recovery-occ seat-booking", "address-spaces paging virtual-memory threads-locks cv-semaphores deadlock java-threads", {
      dsa: [fresh("1 graph medium and 1 DP medium")],
      oop: [TRAPS],
      sql: ["Finish the practice plan, then a paper set of 5 problems in 45 minutes."],
      dbms: ["Reproduce one isolation anomaly in two psql sessions, and fix seat booking all four ways.", "Ship seat booking as a small Git repo with tests and a README."],
      os: ["Solve TLB, LRU and Banker's problems in 8 minutes each, and write a thread-safe counter in Java."],
    }, {
      halfway: {
        dsa: [fresh("1 backtracking medium and 1 greedy medium")],
        oop: ["Write a generic method with a bounded type, from memory."],
        sql: ["Finish the drill cards and paper problems 1–5 of the practice plan."],
        dbms: ["Explain each ACID property with the bank-transfer example, in 2 minutes."],
        os: ["Solve an LRU page-fault problem in 8 minutes."],
      },
    }),
    ph(31, 36, "tries advanced-strings", "", "sql-revision", "design-drills production scale-primer dbms-revision", "java-patterns java-classics filesystems disks io-events os-revision", {
      dsa: [fresh("1 graph medium", 25), MOCKS],
      oop: [MASTERY],
      sql: [KIT],
      dbms: [KIT],
      os: ["Write producer-consumer in Java from memory.", KIT],
    }, { label: "Interview-ready checkpoint", extra: { hours: 18, text: "Redo the problems you got wrong, plus a timed 45-minute mock every week." } }),
    ph(37, 41, "", "", "hard-problems", "replication sharding capstone-queue storage", "", {
      sql: ["Solve the hard problems without looking at the steps."],
      dbms: ["Your job queue survives a killed worker, with FOR UPDATE SKIP LOCKED and a lease, in its Git repo with a test that reproduces it."],
    }, { extra: { hours: 20, text: UPKEEP } }),
    ph(42, 49, "", "", "antipatterns", "query-processing cc-recovery capstone-kv", "linux-backend", {
      sql: ["Rewrite 3 of your old queries to remove an antipattern."],
      dbms: ["Your key-value store survives kill -9 without losing an acknowledged write, in its Git repo with a test that reproduces it."],
      os: ["Find why a process is slow using top, strace and perf."],
    }, {
      extra: { hours: 32, text: UPKEEP },
      halfway: {
        sql: ["Find one antipattern in a query you wrote earlier, and say why it hurts."],
        dbms: ["Explain what the optimizer does between your SQL and the plan, in 3 minutes.", "Commit your key-value store's first version to its Git repo, with a test that writes a record and reads it back."],
        os: ["Use strace to list the system calls of a small program you wrote."],
      },
    }),
    ph(50, 52, "", "", "", "consistency caching", "capstone-server", {
      dbms: ["Explain CAP vs PACELC, and the stale-set race in a cache."],
      os: ["Benchmark your three server models and explain the numbers, in its Git repo with a script that reproduces them."],
    }, { extra: { hours: 12, text: UPKEEP } }),
  ],
};

/** Hours a phase asks of the chosen skills. */
export function phaseHours(plan: PlanId, phase: Phase, skills: SkillId[], preset = planMeta(plan).dsaPreset): number {
  let h = 0;
  for (const skill of skills) {
    if (skill === "dsa") {
      h += phase.dsa.reduce((sum, t) => sum + dsaHours(dsaProblems(plan, t, preset)), 0) + (phase.extra?.hours ?? 0);
    } else {
      for (const id of phase[skill]) {
        const row = rowOf(skill, id)!;
        h += hoursFor(row, verdictOf(plan, skill, id)!);
      }
    }
  }
  return h;
}

/** Total hours of a plan for the chosen skills. */
export function planHours(plan: PlanId, skills: SkillId[], preset = planMeta(plan).dsaPreset): number {
  return PHASES[plan].reduce((sum, p) => sum + phaseHours(plan, p, skills, preset), 0);
}

/** Solving a problem for the first time takes longer than the sheet's estimate: about 1.6 times. */
export const FIRST_TIME = 1.6;

/** phaseHours for someone seeing the DSA problems for the first time: list problems ×1.6 (redos and mocks stay as they are). */
export function phaseHoursFirstTime(plan: PlanId, phase: Phase, skills: SkillId[], preset = planMeta(plan).dsaPreset): number {
  const problems = skills.includes("dsa") ? phase.dsa.reduce((n, t) => n + dsaHours(dsaProblems(plan, t, preset)), 0) : 0;
  return phaseHours(plan, phase, skills, preset) + problems * (FIRST_TIME - 1);
}

export function planHoursFirstTime(plan: PlanId, skills: SkillId[], preset = planMeta(plan).dsaPreset): number {
  return PHASES[plan].reduce((sum, p) => sum + phaseHoursFirstTime(plan, p, skills, preset), 0);
}
