# Study plan + separate course pages: the plan

Four reviewers checked a first draft, each from one point of view:
- a **teacher** (placement and product-company prep),
- a **student** (the person using this app),
- a **product owner**,
- a **UX/frontend engineer**.

This version includes their fixes. A script checked every number and rule below; the same checks become tests when it's built.

---

## 1. What you get

| Today | After |
|---|---|
| One "SQL · DBMS · OS" page with tabs | **SQL**, **DBMS** and **Operating Systems** each get their own page and sidebar item, the same way **OOP in Java** has its own page |
| A Plan tab covering only SQL/DBMS/OS | A **Study plan** page covering **DSA + OOP + SQL + DBMS + OS** |
| One "Interview soon (fast lane)" switch | **4 timelines**. Each one gives every topic one of three labels: **Do fully**, **Essentials only** or **Skip for now** |
| Ticks only in SQL/DBMS/OS | Ticks from every course, plus DSA problems solved on the Tracker, all show on the plan |
| DSA sheet | **Unchanged.** The plan only *names* which list to follow (e.g. "NeetCode 150") and shows your progress on it |

Sidebar:

```
Practice   Tracker (DSA sheet) · Revision · Reviews due · Weekly sweep
Learn      Study plan · OOP in Java · SQL · DBMS · Operating Systems
           My notebook · Notes · How to use
```

Addresses: `#/plan`, `#/sql/<lesson>`, `#/dbms/<lesson>`, `#/os/<lesson>`, `#/oop-java/<lesson>`. Old `#/core/...` links keep working.

---

## 2. The four timelines

| Plan | For you if | DSA list it names | h/week, all 5 skills | ≈ h/day (6 days) |
|---|---|---|---|---|
| **1 month · Crash revision** | Interview in ≤ 5 weeks and you've studied these once before | Blind 75 (service companies: LeetCode 75) | ~50 | ~8 (warning shown: pick 2–3 skills) |
| **3 months · Interview soon** | Interview in 2–4 months | NeetCode 150 | ~30 | ~5 |
| **6 months · Strong foundation** | Placements in ~6 months, or a job switch | NeetCode 250 (new to DSA: Striver A2Z, adds ~150 h) | ~18 | ~3 |
| **12 months · Deep engineer** | No deadline; you want to be the engineer who knows what runs under the code | Full syllabus (all 649) | ~20 | ~3.5 |

Total hours by skill (computed from the data, never typed by hand):

| Plan | DSA | OOP | SQL | DBMS | OS | Total |
|---|---|---|---|---|---|---|
| 1 month | 73 | 25 | 38 | 38 | 25 | 198 |
| 3 months | 139 | 31 | 60 | 59 | 76 | 365 |
| 6 months | 215 | 32 | 63 | 70 | 99 | 479 |
| 12 months | 532 | 32 | 90 | 223 | 139 | 1016 |

How hours are counted:
- **Course lessons:** a *Do fully* lesson counts its full hours, which include practice. *Essentials only* counts 40% of that, and *Skip* counts nothing.
- **DSA:** the sheet's own solve-time estimates for that list plus 25% for review, plus the mock and redo time in each plan's last weeks. If you're seeing the problems for the first time, expect up to twice as long; the page says so.

**Following one skill is built in.** Untick skills you don't need. Hours per week and per day recalculate, and weeks with nothing for your skills disappear. If your choice needs more than 35 hours a week, the page says so plainly and suggests picking fewer skills.

---

## 3. The three labels

- **Do fully**: the whole lesson, including labs and practice.
- **Essentials only**: every lesson that gets this label also gets a one-line note saying exactly what to do. For example:
  - SQL 50 practice plan: "rounds 1–2 only".
  - Seat booking: "know the 3 fixes: FOR UPDATE, a version column, a unique constraint".
  - OS lessons: "the concepts, every numerical and puzzle, and the Java code; skip the C and Linux labs".
  
  An *Essentials only* lesson turns green when you tick **"I've done the essentials"**. Its full Done-when list stays below it as optional.
- **Skip for now**: dimmed, and Next/Previous jump over it. It's never hidden, and ticks you already have on it still count as "+N extra".

Two rules hold everywhere, and a test enforces them:
- A longer plan never gives a weaker label than a shorter one.
- The 12-month plan does everything fully.

OOP lessons are only *Do fully* or *Skip*, because they're short (about 1 hour each).

### Every lesson, every plan

D = Do fully · E = Essentials only · – = Skip for now. Columns: 1m · 3m · 6m · 12m.

**SQL**

| Lesson | h | 1m | 3m | 6m | 12m |
|---|---|---|---|---|---|
| SELECT, WHERE, ORDER BY | 3 | E | D | D | D |
| JOINs | 3 | E | D | D | D |
| GROUP BY & HAVING | 3 | E | D | D | D |
| NULLs, COUNT and subqueries | 5 | E | D | D | D |
| Changing data | 4 | E | D | D | D |
| Window functions: ranking | 3 | D | D | D | D |
| LAG/LEAD, running totals, frames | 3 | D | D | D | D |
| CTEs and recursive queries | 2 | D | D | D | D |
| How to solve any SQL problem | 2 | D | D | D | D |
| Ranking & comparison patterns | 3 | D | D | D | D |
| Time-series patterns | 4 | E | D | D | D |
| Shaping patterns | 3 | E | D | D | D |
| Practice plan: SQL 50 by pattern | 12 | E (rounds 1–2) | D | D | D |
| Views, triggers, procedures & MySQL | 5 | E | E | D | D |
| SQL revision kit | 8 | D | D | D | D |
| Hard problems | 15 | – | – | – | D |
| SQL antipatterns | 12 | – | – | – | D |

**DBMS**

| Lesson | h | 1m | 3m | 6m | 12m |
|---|---|---|---|---|---|
| ER model and keys | 3 | E | D | D | D |
| From ER diagram to tables | 2 | E | D | D | D |
| Functional dependencies & candidate keys | 3 | D | D | D | D |
| Normal forms and decomposition | 4 | D | D | D | D |
| How an index works: the B+ tree | 4 | E | D | D | D |
| Reading EXPLAIN | 4 | E | D | D | D |
| Designing indexes | 5 | E | D | D | D |
| Transactions and ACID | 3 | D | D | D | D |
| Schedules and serializability | 3 | E | D | D | D |
| Isolation levels and anomalies | 5 | D | D | D | D |
| How ACID is implemented | 4 | E | D | D | D |
| Project: seat booking | 5 | E | E | D | D |
| Live schema-design drills | 4 | E | D | D | D |
| Postgres in production | 8 | – | E | E | D |
| Data at scale: a primer | 4 | E | E | D | D |
| DBMS revision kit | 8 | D | D | D | D |
| Replication · Partitioning & sharding | 8 · 6 | – | – | – | D |
| Big project: job queue on Postgres | 15 | – | – | – | D |
| Storage & buffer pool · Query processing · Concurrency control & recovery | 20 · 30 · 40 | – | – | – | D |
| Big project: crash-safe key-value store | 20 | – | – | – | D |
| Consistency, CAP & consensus | 10 | – | – | E (CAP/PACELC only) | D |
| Caching in front of a database | 5 | – | – | E | D |

**Operating Systems**

| Lesson | h | 1m | 3m | 6m | 12m |
|---|---|---|---|---|---|
| Set up your Linux lab | 1 | – | D | D | D |
| What an OS does | 2 | E | D | D | D |
| C for Java developers | 5 | – | E (read enough C to follow later code) | D | D |
| Memory in C | 5 | – | E (memory layout, stack vs heap) | D | D |
| The process abstraction | 4 | E | D | D | D |
| fork, exec, wait and the shell | 8 | – | E (puzzles yes, shell no) | D | D |
| CPU scheduling | 6 | E | D | D | D |
| Address spaces and segmentation | 5 | – | D | D | D |
| Paging and the TLB | 6 | E | D | D | D |
| Virtual memory | 7 | E | D | D | D |
| Threads, races and locks | 7 | E | D | D | D |
| Condition variables, semaphores, classic problems | 8 | – | E | D | D |
| Deadlock | 5 | E | D | D | D |
| Java threads, locks, memory model | 5 | E | D | D | D |
| Producer-consumer, thread pools in Java | 5 | – | D | D | D |
| Files, inodes, crash consistency | 7 | – | E | D | D |
| I/O, mmap, event-driven servers | 5 | – | E | D | D |
| OS revision kit | 8 | D | D | D | D |
| Linux for backend engineers | 25 | – | – | – | D |
| Big project: one server, three concurrency models | 15 | – | – | – | D |

**OOP in Java**: everything is *Do fully* in 3, 6 and 12 months, except Records & Sealed Classes (skip in 3 months). The 1-month plan skips:
- Packages
- Inner classes
- Generics
- Cloning
- Enums
- Records & Sealed Classes
- Immutability & Design Habits

**DSA**: no labels per problem, because the sheet stays as it is. Topics with no problems in the named list show as "not in this list". For example, Blind 75 has no Fundamentals, Sorting or Advanced Strings.

---

## 4. Week by week

Each plan is split into blocks of weeks. Every block shows:
- its weeks and hours;
- for each skill, the lessons or DSA topics, with your tick status;
- **"By the end you can…"**: short timed self-tests you can tick. These are the achievements.

Every plan also has a standing line: *"Every week: clear Reviews due on the Tracker and do the Weekly sweep."* Timed mocks are scheduled:
- 1 month: a mock a day in week 4.
- 3 months: one a week from week 6.
- 6 and 12 months: one every two weeks from month 3, then weekly near the end.

The order follows a few rules, and tests check them:
- Lessons in each course keep the course order.
- DSA topics come after their prerequisites, e.g. Recursion before Trees, Backtracking and DP.
- OS locks and deadlock come before database transactions.
- DP and Graphs are never left to the end.
- The last block of every plan is the 2-week revision kit plus mocks.

### 1 month (≈ 50 h/week with all five skills)

| Weeks | DSA (Blind 75) | OOP | SQL | DBMS | OS |
|---|---|---|---|---|---|
| 1 | Recursion, Arrays, Binary Search, Strings | Classes → Object class (13 lessons) | SELECT → Changing data | ER model → Normal forms | What an OS does, Processes, Scheduling |
| 2 | Linked List, Stack & Queue, Bits, Trees, BST, Heaps | Abstract, Interfaces, Composition, Comparator & lambdas, Exceptions, Collections | Ranking, LAG/frames, CTEs, Method, Ranking patterns | B+ tree, EXPLAIN, Index design | Paging, Virtual memory, Threads & locks, Deadlock, Java threads |
| 3 | Backtracking, Greedy, Graphs, DP, Tries | Traps, 30 Q&A | Time-series & shaping patterns, SQL 50 (rounds 1–2), Theory | ACID → Seat booking, Design drills, Scale primer | — |
| 4 | Redo the problems you got wrong + a mock a day | Mastery checklist | SQL revision kit | DBMS revision kit | OS revision kit |

By the end of each week you can:
- **Week 1**
  - DSA: solve 2 unseen array/string mediums in 45 min.
  - SQL: solve 5 JOIN/GROUP BY problems on paper in 30 min.
  - DBMS: find candidate keys and decompose to BCNF in 10 min.
  - OS: draw an RR Gantt chart and find the average waiting time in 8 min.
- **Week 2**
  - DSA: solve 2 tree/linked-list mediums in 45 min.
  - OOP: write equals/hashCode and a Comparator from memory.
  - SQL: write top-N per group from memory.
  - OS: count LRU page faults and find a Banker's safe sequence, ≤ 8 min each.
- **Week 3**
  - DSA: solve 1 graph and 1 DP medium in 45 min.
  - OOP: get at least 8 of 10 traps right.
  - SQL: solve 5 unseen SQL 50 mediums in 45 min.
  - DBMS: name the anomaly each isolation level allows, and the 3 double-booking fixes.
- **Week 4**: answer every must-answer question aloud in 2 min, and pass two full mocks.

### 3 months (≈ 30 h/week)

| Weeks | DSA (NeetCode 150) | OOP | SQL | DBMS | OS |
|---|---|---|---|---|---|
| 1–2 | Fundamentals, Recursion, Arrays | Classes & objects, Packages & static | SELECT → NULLs & subqueries | ER model → Normal forms | Setup, What an OS does |
| 3–5 | Binary Search, Strings, Linked List, Stack & Queue, Heaps | The four pillars, Access, Object class, Abstract, Interfaces | Changing data, Ranking, LAG/frames, CTEs, Method | B+ tree, EXPLAIN, Index design | C basics (essentials), Memory in C (essentials), Processes, fork/exec, Scheduling |
| 6–8 | Bits, Trees, BST, Backtracking, DP | Composition, Generics, Comparator & lambdas, Exceptions, Cloning, Collections | Ranking, time-series and shaping patterns | ACID, Schedules, Isolation, ACID internals (after OS locks in the same block) | Address spaces, Paging, Virtual memory, Threads & locks, CVs & semaphores, Deadlock |
| 9–10 | Greedy, Graphs, Tries | Enums, Design habits, Traps, 30 Q&A | SQL 50 plan, Theory | Seat booking, Design drills, Production, Scale primer | Java threads, Java patterns, File systems, I/O |
| 11–12 | Redo misses + mocks | Mastery checklist | SQL revision kit | DBMS revision kit | OS revision kit |

### 6 months (≈ 18 h/week)

| Weeks | DSA (NeetCode 250) | OOP | SQL | DBMS | OS |
|---|---|---|---|---|---|
| 1–4 | Fundamentals, Recursion, Sorting, Arrays | OOP 1–2 | SELECT → Ranking | Modeling (4 lessons) | — |
| 5–8 | Binary Search, Strings, Linked List | OOP 3–4 | LAG/frames, CTEs, Method, Ranking patterns | Indexing (3) | Setup, What an OS does, C basics, Memory in C |
| 9–13 | Bits, Stack & Queue, Heaps, Greedy | OOP 5–6 + Collections | Time-series & shaping patterns | — | Processes, fork/exec, Scheduling, Memory (3) |
| 14–18 | Backtracking, Trees, DP | Enums, Records & Sealed, Design habits | SQL 50 plan | — | Threads & locks, CVs & semaphores, Deadlock |
| 19–23 | BST, Graphs, Tries | Traps, 30 Q&A | Theory | Transactions (4), Seat booking, Design drills, Production, Scale primer | Java threads, Java patterns, File systems, I/O |
| 24–26 | Redo misses + weekly mocks | Mastery checklist | SQL revision kit | DBMS revision kit + CAP & caching essentials | OS revision kit |

### 12 months (≈ 20 h/week)

| Weeks | DSA (Full syllabus) | OOP | SQL | DBMS | OS |
|---|---|---|---|---|---|
| 1–8 | Fundamentals, Recursion, Sorting, Arrays | OOP 1–2 | SELECT → CTEs | Modeling | — |
| 9–18 | Binary Search, Strings, Linked List, Bits, Stack & Queue | OOP 3–5 | All four pattern lessons | Indexing | Setup → Scheduling (7 lessons) |
| 19–30 | Heaps, Greedy, Backtracking, Trees, BST, DP | OOP 6–7, modern Java, Traps, Q&A | SQL 50 plan, Theory | Transactions + Seat booking | Memory, Concurrency, Java (8 lessons) |
| 31–36 | Graphs, Tries, Advanced Strings | — | SQL revision kit | Design drills, Production, Scale primer, DBMS revision kit | Files, I/O, OS revision kit |
| *Week 36: interview-ready checkpoint* | | | | | |
| 37–41 | Upkeep: 5 redos + 1 mock a week | — | Hard problems | Replication, Sharding, Big project: job queue, Storage | — |
| 42–49 | Upkeep | — | Antipatterns | Query processing, Concurrency control & recovery, Big project: KV store | Linux for backend |
| 50–52 | Upkeep | — | — | Consistency, Caching | Big project: one server, three models |

Every block stays within 25% of its plan's average week. The heaviest is weeks 6–8 of the 3-month plan, about 36 h/week against an average of 30.

---

## 5. The Study plan page

Top to bottom:

1. **Pick your plan.** Four options in a row, each showing its "for you if" line. Below the row are the chosen plan's details: weeks, hours per week and per day, the DSA list, and a one-line tip for service companies.
2. **Your skills.** DSA, OOP, SQL, DBMS and OS checkboxes, each showing its progress ("SQL 12/40"). At least one stays on.
3. **Next up.** For each chosen skill, the first lesson you haven't finished in plan order, with its hours and an Open link. For DSA it's the next unsolved problem in the plan's list, with its problem link.
4. **Views**, each with its own address so Back works:
   - **Week by week**: the blocks above as cards rather than a wide table, so they work on a phone.
   - **Every topic**: every lesson in every chosen skill, including skipped ones, with its label, hours, note and tick status. The DSA section names the list, says how to make the Tracker follow it (Settings → Sheet; the plan never changes your Tracker settings itself), and shows each topic's count in the list and how many you've solved.
   - **Last 2 weeks**: the revision kit, now with DSA, OOP and Computer Networks rows, at about 5 hours a day.
   - **How to study**: rules, one-time setup and sources, moved from the old Plan tab.
5. **Plain notes on the page:**
   - "Switching plans never loses ticks."
   - "Course ticks are saved in this browser; DSA progress syncs."
   - "Not covered here: Computer Networks (~8–10 h; it gets a row in Last 2 weeks), low-level design and machine coding, system design, aptitude, resume and projects."

## 6. Course pages (SQL, DBMS, OS, OOP)

- Same reading layout as now: lesson list on the left, one lesson at a time, Previous/Next.
- With a plan picked:
  - Each lesson in the list shows a word label (*Essentials* or *Skip*), never colour alone.
  - Skipped lessons are faded and Next/Previous jump over them.
  - The lesson header says *"Your plan (3 months): Essentials only · Change"*, and the note says exactly what to do.
- The old "Interview soon (fast lane)" switch is removed. If you had it on, you start on the 3-month plan.
- Each course's Overview table shows your plan's label for every lesson.
- Lesson text that says "fast lane" or "Plan tab" is reworded.

## 7. Ticks everywhere

| Skill | What counts as done |
|---|---|
| SQL · DBMS · OS | All Done-when items ticked, or "I've done the essentials" ticked when the plan says *Essentials only*. Existing ticks are kept exactly as they are. |
| OOP | Each lesson gets a Done-when list built from the Mastery checklist items for that lesson. It's the same tick as on the Mastery checklist page. The 7 lessons with no item get one real item each, so the checklist grows from 24 to 31 items. The Mastery checklist lesson itself isn't counted twice. The dot changes from "opened = green" to "green = done, green ring = opened". |
| DSA | Problems solved on the Tracker in the plan's list, labelled "42/150 solved from NeetCode 150". |

## 8. How it's built

- One small data file owns each lesson's **hours, four labels and essentials note**. The `fast`, `fastNote` and `hours` fields are removed from the lesson files.
  - Lesson titles are copied into it so the plan page never loads the large lesson files (0.4–1.3 MB each).
  - A test checks the copies match the real lessons.
- No storage key or lesson id is renamed, and no Done-when item is added, removed or moved, so all existing ticks survive.
- The OOP checklist data moves to its own small file, so the plan page doesn't load the whole OOP course. The Mastery score counts only checklist items.
- **Tests:**
  - data matches the lessons;
  - labels never get weaker in longer plans, and 12 months does everything;
  - every Do or Essentials lesson appears in exactly one block, and no skipped lesson appears;
  - course order, DSA prerequisites, and OS-locks-before-DB-transactions;
  - every block has its self-tests;
  - every *Essentials* lesson has a note;
  - no block exceeds 125% of its plan's average week;
  - DSA hours are real numbers;
  - progress rules: done, essentials, OOP count;
  - links to the new pages;
  - all 602 existing tests still pass.
- The How to use guide gets new "Study plan" and "Course pages" sections.

## 9. Left for later, on purpose

1. **Syncing course ticks and your chosen plan to your other devices.** DSA already syncs; this changes the sync file format, so it's a separate change.
2. **A start date** with "you're in week 5 of 12" and the current block opened automatically.
3. **An OOP lesson on Strings.** The String pool, String immutability, `==` vs `equals` on Strings, and StringBuilder/StringBuffer aren't taught anywhere yet. The teacher flagged them as a top-3 fresher question.
4. **Custom plans:** your own length, your own labels, your own DSA mix.
