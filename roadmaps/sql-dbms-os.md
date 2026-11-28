# SQL + DBMS + OS — Zero to Strong Engineer (and interview-ready)

Built and checked by two review councils (Nov 2026):
- **Council 1:** SQL, DBMS and OS researchers checked every resource live.
- **Council 2:** critics for beginner ease, engineering depth and interview coverage, plus a link validator.

Everything is **free** except three books: DDIA (worth buying), SQL Antipatterns (optional) and TLPI (reference).

**How to use this**
- Every step has the same parts:
  - **Watch / Read / Do**: one primary resource. Where a video is optional, pick ONE, not both.
  - **Time**
  - **Done when**: a test you must pass before moving on.
  - **Skip**
- Rule: *if you're behind, use a buffer week. Never skip a "Done when".*
- Make a **one-page cheat sheet per step**. Those pages become your interview revision kit.
- Answer every concept in 4 layers: **definition → mechanism → trade-off → real-system example**. That is the depth product companies probe for.

**Tools (one-time)**
- PostgreSQL ([Postgres.app](https://postgresapp.com) or Docker) with `psql` and DBeaver. Postgres is the main engine. LeetCode defaults to MySQL, so do a second pass of some problems in MySQL.
- An Ubuntu VM for the OS track ([OrbStack](https://orbstack.dev), free for personal use; or UTM). valgrind, strace and helgrind don't run on Apple-Silicon macOS.

---

## Tier 1 — Strong foundation + interview-ready (~210 h ≈ 19 weeks at 11 h/week + 2 buffer weeks ≈ 5 months, alongside DSA)

### Weekly order (one main track + one light track at a time)

| Weeks | Main | Light |
|---|---|---|
| 1–4 | SQL-1 → SQL-3 | DB-1 modeling |
| 5–8 | DB-2 indexing | SQL-4 (1 LeetCode a day) + OS-0 → OS-2 (C bridge) |
| 9–14 | OS-3 → OS-5 | SQL-4 continues (3 a week) |
| 15–17 | OS-6 Java concurrency → DB-3 transactions → DB-4 booking project | — |
| 18–19 | OS-7 files and I/O, DB-5 design drills, DB-6 production Postgres, DB-7 scale primer | SQL-5 |
| 20–21 | Buffer weeks (catch up; never skip a "Done when") | |

DB transactions come **after** OS concurrency on purpose: you learn races, locks and deadlock once, then reuse them.

---

### SQL track

**SQL-1 · Basics (6 h)**
- Day 1: [SQL Murder Mystery](https://mystery.knightlab.com), a fun first win.
- Then [SQLBolt](https://sqlbolt.com) lessons 1–12. Skim 13–18. (The Subqueries and Unions extras come in SQL-2, once subqueries are taught.)
- Video backup: [CS50 SQL](https://cs50.harvard.edu/sql/) lectures 0–1.
- Setup: install Postgres and load the [pgexercises](https://pgexercises.com) clubdata dump.
- **Done when:**
  - you write JOIN / GROUP BY / HAVING unaided;
  - you can recite the logical order FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT;
  - `SELECT count(*) FROM cd.bookings` runs locally.

**SQL-2 · Drill (10 h)**
- [pgexercises](https://pgexercises.com): Basic, Joins & Subqueries, Aggregates **#1–14**, Modifying data.
- Skip the String section.
- **Done when:**
  - you can explain COUNT(*) vs COUNT(col);
  - you can explain why `NOT IN (subquery with a NULL)` returns nothing;
  - you can predict row counts of INNER, LEFT and CROSS joins when keys have duplicates and NULLs.

**SQL-3 · Window functions + CTEs (9 h)**
- [DataLemur free SQL tutorial](https://datalemur.com/sql-tutorial): skim 201–212; do 301–312 fully (303–305 are the window functions).
- Then [Postgres docs §3.5 Window Functions](https://www.postgresql.org/docs/current/tutorial-window.html) (15 min).
- Then pgexercises Aggregates #15–22, Recursive, Dates.
- Video backup: techTFQ [part 1](https://www.youtube.com/watch?v=Ww71knvhQ-s), [part 2 (frames)](https://www.youtube.com/watch?v=zAmJPdZu8Rg).
- **Done when:**
  - you can show ROW_NUMBER vs RANK vs DENSE_RANK on ties;
  - you can write a running total with an explicit `ROWS` frame and explain the default-`RANGE` trap;
  - you can write a recursive org chart query.

**SQL-4 · Patterns through practice (24 h)**
1. Watch [Darshil Parmar – 12 SQL Patterns](https://www.youtube.com/watch?v=cGtPup-EwrM) once (1 h) as the map.
2. Solve [LeetCode SQL 50](https://leetcode.com/studyplan/top-sql-50/) (all 50 are free) in Postgres, **grouped by the pattern catalog below**. The first time you meet a pattern, write its "pattern card" (signal words, template query, trap) using [Olga Braginskaya – Patterns over Queries](https://dev.to/olgabraginskaya/sql-interviews-in-the-age-of-llms-patterns-over-queries-13n1).
3. Then the classics outside SQL 50: **177, 178, 181, 182, 183, 184, 262, 601**.
4. Then:
   - Nth highest salary **three ways** (LIMIT/OFFSET, correlated COUNT(DISTINCT), DENSE_RANK), handling ties and the "doesn't exist" case.
   - Delete duplicate rows from a table **with no primary key**.
   - Write 10 solutions **on paper first** (people fail on syntax in live rounds).
- **Done when:**
  - SQL 50 is complete;
  - you solve 80% or more of mediums in under 15 min;
  - you can name the pattern from a problem statement in under 1 min.

**SQL-5 · Online-assessment theory + MySQL pass (5 h)**
- CS50 SQL lectures 3–4: views, triggers, stored procedures, DDL/DML/DCL/TCL, cascades.
- Redo 10 SQL 50 problems in MySQL 8. Know the differences: no FULL OUTER JOIN, IFNULL, date functions.
- Do 2 h of [HackerRank SQL](https://www.hackerrank.com/domains/sql) (Advanced Select / Advanced Join), because some assessments run there.
- **Done when:**
  - you can explain DELETE vs TRUNCATE vs DROP, UNION vs UNION ALL, and view vs materialized view vs CTE;
  - you can solve 5 problems in 45 min on paper.

#### SQL pattern catalog (15)
| # | Pattern | Core trick | Practice |
|---|---|---|---|
| 1 | Conditional aggregation / pivot | `SUM(CASE…)` / `FILTER` | LC 1193, 1934 |
| 2 | Top-N per group, Nth highest | DENSE_RANK in a CTE | LC 185, 176, 177 |
| 3 | Dedup, keep latest | `ROW_NUMBER() = 1` | LC 196 |
| 4 | Anti-join | NOT EXISTS / LEFT JOIN … IS NULL | LC 183, 1581 |
| 5 | Self-join comparison | join a table to itself | LC 181, 197 |
| 6 | Previous/next row, growth | LAG / LEAD | LC 197, MoM growth |
| 7 | Running totals / moving average | window frames | LC 1204, 1321 |
| 8 | Gaps & islands / streaks | ROW_NUMBER difference | LC 180, 601, [Red Gate intro](https://www.red-gate.com/simple-talk/databases/sql-server/t-sql-programming-sql-server/introduction-to-gaps-and-islands-analysis/) |
| 9 | Sessionization | LAG flag → cumulative SUM | Darshil video |
| 10 | First event / funnel / retention | MIN date + join back | LC 550, 1174 |
| 11 | Cartesian fill | CROSS JOIN + LEFT JOIN / generate_series | LC 1280 |
| 12 | Relational division / set difference | HAVING COUNT = total / EXCEPT | LC 1045 |
| 13 | Hierarchy | recursive CTE | pgexercises Recursive |
| 14 | Median / percentile | PERCENTILE_CONT | DataLemur |
| 15 | Interval overlap | `a.start < b.end AND b.start < a.end` | Olga article |

---

### DBMS track

**DB-1 · Modeling + normalization (12 h)**
- [Gate Smashers DBMS](https://www.youtube.com/playlist?list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y) (Hindi), from the start through normal forms (~Lec 1–32). Follow it **by title**, because the numbering is inconsistent: intro, 3-schema architecture, ER model, keys, functional dependencies and closure, candidate keys, 1NF–BCNF, lossless and dependency-preserving decomposition.
- English option: Decomplexify's "Learn Database Normalization" video. Text option: [Berkeley CS186 notes](https://cs186berkeley.net/notes/).
- Do:
  - Normalize this flat sheet to BCNF: `order_id, order_date, cust_id, cust_name, cust_city, prod_id, prod_name, unit_price, qty`.
  - Mini-project: design a library schema (books, authors, members, loans; includes an M:N relationship), build it in Postgres, write 10 queries.
- **Done when:** given R(ABCDE) plus FDs, you find the candidate keys and the highest normal form, and decompose to 3NF.
- Skip: relational calculus; 4NF/5NF beyond their definitions. Deep FD theory is GATE material, not backend.

**DB-2 · Indexing + slow queries (15 h)**
- [Use The Index, Luke](https://use-the-index-luke.com), chapters: Anatomy of an Index, The Where Clause, The Join Operation, Clustering Data, Sorting & Grouping, Partial Results.
- Alongside it: [Postgres "Using EXPLAIN"](https://www.postgresql.org/docs/current/using-explain.html).
- Gate Smashers DBMS Lec ~107–118 (B/B+ trees), so you can draw them by hand. Self-check on the [USFCA B+ tree visualizer](https://www.cs.usfca.edu/~galles/visualization/BPlusTree.html).
- Lab:
  1. Create a 1M-row table with `generate_series`.
  2. Run `EXPLAIN (ANALYZE, BUFFERS)` before and after each change: composite index column order, a function wrapped around the column, `LIKE '%x'`, a covering index with `INCLUDE`, and keyset vs OFFSET pagination.
  3. Screenshot the before/after. Watching the same query go from 800 ms to 2 ms is a strong early win.
- **Done when:**
  - you predict Seq / Index / Bitmap / Index-Only scan for 5 WHERE clauses and confirm each with EXPLAIN;
  - you insert keys into a B+ tree (max 3 keys per node) with splits, by hand;
  - you can explain **why a B+ tree and not a BST or hash**: 8 KB pages, fanout in the hundreds, 3–4 levels for 100M rows, linked leaves for range scans;
  - you can explain clustered (InnoDB) vs heap (Postgres) storage, why random UUID primary keys hurt InnoDB, and the write cost of every index.

**DB-3 · Transactions, isolation, how ACID is implemented (16 h)** *(after OS-6)*
- Gate Smashers DBMS Lec ~87–106 (ACID, schedules, conflict serializability with precedence graphs, recoverability, 2PL variants, timestamp ordering) and Lec 119–120 (log-based recovery).
- Then Postgres docs:
  - [Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html)
  - [WAL intro](https://www.postgresql.org/docs/current/wal-intro.html)
  - [MVCC intro](https://www.postgresql.org/docs/current/mvcc-intro.html)
  - [Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html)
- If you own DDIA: the "Weak Isolation Levels" section of the Transactions chapter.
- Lab with two `psql` sessions, demonstrating:
  - a non-repeatable read (READ COMMITTED);
  - a lost update (read-modify-write);
  - write skew (two doctors both go off call) under REPEATABLE READ;
  - SERIALIZABLE aborting one transaction with SQLSTATE 40001.
- Repeat the lab in **MySQL 8** in Docker. See gap/next-key locks (`FOR UPDATE` on a missing row blocks inserts) and read `SHOW ENGINE INNODB STATUS` ([InnoDB locking](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking.html)).
- **Done when:**
  - you can show and explain why Postgres REPEATABLE READ still allows write skew, and fix it two ways;
  - you can explain **durability**: the WAL is fsync'd before COMMIT returns, pages are written at checkpoint, crash recovery redoes the WAL;
  - you can explain **atomicity**: aborted row versions are invisible in Postgres; InnoDB uses an undo log;
  - you can explain why readers don't block writers (MVCC);
  - you can state the defaults: Postgres READ COMMITTED, InnoDB REPEATABLE READ.

**DB-4 · Seat-booking mini-project — Java + JDBC + Postgres (5 h)**
- Two threads book the same seat, and you see a double booking.
- Fix it **three ways**: `SELECT … FOR UPDATE`, an optimistic `version` column, and a UNIQUE constraint as the idempotency key.
- Add SERIALIZABLE plus retry as a fourth.
- **Done when:** a 1,000-thread test produces zero double bookings for each fix, and you can say which fix you'd use in production and why. (BookMyShow-style questions are very common in Indian interviews.)

**DB-5 · Live schema-design drills (4 h)**
- Four 25-minute drills: BookMyShow seats, Twitter follows and feed, e-commerce orders and inventory, **your own project's schema**.
- Output for each: ER → tables → 3 queries → indexes.
- **Done when:** you can do one cold in 25 minutes while talking aloud.

**DB-6 · Postgres in production essentials (8 h)**
- Why each connection is a process, and why you need a pool: [brandur – Postgres connections](https://brandur.org/postgres-connections) plus [HikariCP pool sizing](https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing).
- ORM N+1: [Vlad Mihalcea](https://vladmihalcea.com/n-plus-1-query-problem/).
- Finding slow queries: [pg_stat_statements](https://www.postgresql.org/docs/current/pgstatstatements.html).
- Safe migrations (lock queue, `lock_timeout`, `CREATE INDEX CONCURRENTLY`): [GoCardless – zero-downtime migrations](https://gocardless.com/blog/zero-downtime-postgres-migrations-the-hard-parts/).
- VACUUM basics: [Routine vacuuming](https://www.postgresql.org/docs/current/routine-vacuuming.html).
- **Done when:**
  - you can explain why pool size ≈ a small multiple of CPU cores beats 500 connections;
  - you can find an N+1 by its `calls` count in pg_stat_statements;
  - you can explain why `ALTER TABLE` can freeze a whole app behind the lock queue.

**DB-7 · Data at scale primer (4 h)**
- CS50 SQL lecture 6 "Scaling": replication, sharding, access control, SQL injection.
- DDIA 2e chapter "Storage and Retrieval": LSM vs B-tree. DDIA is the one book worth buying: [2nd ed](https://martin.kleppmann.com/2026/03/24/designing-data-intensive-applications-2e.html).
- **Done when:** you can explain SQL vs NoSQL and its 4 types, LSM vs B-tree (write vs read amplification), replication lag, and partitioning vs sharding. CAP, consistent hashing and 2PC belong to Tier 2 / system-design prep.

---

### OS track

Pattern for every OS step: **Read** the [OSTEP](https://pages.cs.wisc.edu/~remzi/OSTEP/) chapters (primary, free, the clearest OS book) → optional **Watch**: ONE of [Mythili Vutukuru, IIT Bombay](https://www.youtube.com/playlist?list=PLDW872573QAb4bj0URobvQTD41IV6gRkx) (English, mapped to OSTEP) or the matching [Gate Smashers OS](https://www.youtube.com/playlist?list=PLxCzCOWd7aiGz9donHRrE9I3Mwn6XdP8p) video (Hindi) → **Do** the [OSTEP simulators](https://github.com/remzi-arpacidusseau/ostep-homework). Run them with `python3 x.py`; your answers must match `-c`. Labs come from [Mythili's course page](https://www.cse.iitb.ac.in/~mythili/os/), with starter code.

**OS-0 · Setup (1 h)**
- Ubuntu VM (OrbStack or UTM).
- **Done when:** `gcc`, `gdb`, `valgrind ./a.out` and `strace ls` all run inside it.

**OS-1 · The map (2 h)**
- Gate Smashers OS L-1.x intro videos only: what an OS is, kernel vs user mode, system calls.
- **Done when:** you can draw user program → syscall → kernel → hardware and explain a trap.

**OS-2 · C + Linux bridge for a Java dev (10 h)**
- [CS50x Week 1](https://cs50.harvard.edu/x/weeks/1/) (only if you have never written C) and [Week 4 Memory](https://cs50.harvard.edu/x/weeks/4/).
- OSTEP Appendix F "Laboratory: Tutorial" (gcc, make, gdb).
- Mythili's "Intro to Linux tools" lab.
- Do: a linked list with malloc/free that runs clean under `valgrind`; step through it in `gdb`.
- **Done when:**
  - you can explain `p+1` vs `(int)p+1` and write `char **argv` by hand;
  - you can draw a process's memory layout (text, data, heap, stack) and explain stack vs heap.

**OS-3 · Processes + CPU scheduling (18 h)**
- OSTEP ch 4–8: Processes, Process API, Limited Direct Execution, Scheduling, MLFQ. Skim 9–10.
- Watch: Mythili L1–6 *or* Gate Smashers scheduling videos.
- Simulators:
  - `process-run.py -l 4:100,1:0 -S SWITCH_ON_IO`
  - `scheduler.py -p SJF -l 200,200,200`, then `-p RR -q 1`
  - `mlfq.py`
- Numericals: Gantt charts for FCFS / SJF / SRTF / RR / priority (Gate Smashers).
- Lab: Mythili's **shell lab** (fork/exec/wait, background `&`); run `strace -f` on your shell.
- **Fork drill:** 10 puzzles:
  - fork in loops;
  - `fork()&&fork()||fork()`;
  - printf without `\n` printing twice (buffering);
  - wait ordering;
  - exec never returns.
- **Done when:**
  - your shell runs `ls -l` and `sleep 5 &`;
  - you solve the 10 fork puzzles in 20 minutes;
  - you can explain zombie vs orphan and copy-on-write fork, including why Redis BGSAVE can double memory use.

**OS-4 · Memory + virtual memory (18 h)**
- OSTEP ch 13–22: Address Spaces → Swapping Policies.
- Watch: Mythili L7–11 *or* Gate Smashers paging videos.
- Simulators: `relocation.py`, `segmentation.py`, `paging-linear-translate.py -P 1k -a 16k -p 32k -v -u 50`, `paging-multilevel-translate.py`.
- **Belady's anomaly:** `paging-policy.py -a 1,2,3,4,1,2,5,1,2,3,4,5 --policy=FIFO -C 3 -c` gives 9 misses; `-C 4` gives 10 misses.
- Numericals: address split, TLB effective access time, FIFO / LRU / OPT.
- Measure page faults with `/usr/bin/time -v`.
- **Done when:**
  - you translate a virtual address by hand through 2-level paging and walk the page-fault path;
  - you can explain why `malloc(1GB)` succeeds instantly (lazy allocation);
  - you can explain why a JVM with `-Xmx8g` shows about 10 GB virtual but about 300 MB resident;
  - you can explain thrashing and the working set.

**OS-5 · Concurrency in C (20 h)**
- OSTEP ch 26–32: Concurrency, Thread API, Locks, Locked Data Structures, Condition Variables, Semaphores, Concurrency Bugs.
- Watch: Mythili L12–16 *or* Gate Smashers process-sync videos. Use Gate Smashers for Peterson, TSL, Banker's and dining philosophers.
- Simulators/programs: `x86.py`, `valgrind --tool=helgrind main-race.c`, `main-two-cvs-while.c`, `vector-deadlock.c`.
- Lab: Mythili's **pthreads lab**: producer-consumer with condition variables, then with semaphores.
- **Done when:**
  - you can explain why a CV wait sits in a `while`, not an `if`;
  - you can code a reader-writer lock from memory;
  - you can state the 4 Coffman conditions with a fix for each;
  - you can solve a Banker's numerical;
  - you can explain mutex vs binary semaphore vs spinlock.

**OS-6 · Java concurrency bridge (10 h)**
- [Oracle Java Concurrency tutorial](https://docs.oracle.com/javase/tutorial/essential/concurrency/index.html): Synchronization, Liveness, Guarded Blocks, Lock Objects, Executors, Concurrent Collections, Atomic Variables.
- The [JSR-133 (Java Memory Model) FAQ](https://www.cs.umd.edu/~pugh/java/memoryModel/jsr-133-faq.html): happens-before, volatile, safe publication.
- [JEP 444 virtual threads](https://openjdk.org/jeps/444).
- Do:
  - Producer-consumer 3 ways: `synchronized`+`wait/notify`, `ReentrantLock` with 2 Conditions, `Semaphore`. Then replace all three with `ArrayBlockingQueue`.
  - Create a deadlock, find it with `jstack`, and fix it two ways (lock ordering; `tryLock` with a timeout).
  - Write a fixed-size thread-pool task scheduler with a bounded queue.
- **Done when:**
  - you can show a stop-flag loop that hangs without `volatile`, and explain it;
  - you can map each Java construct to its pthread equivalent;
  - you can write a thread-safe singleton.

**OS-7 · Files, I/O, event-driven servers (14 h)**
- OSTEP ch 33 (Event-based Concurrency), 36 (I/O Devices), 39 (Files & Directories), 40 (FS Implementation), 42 (Crash Consistency). Skim 37 for disk scheduling numericals.
- Watch: Mythili L17–20.
- Add `>` and `|` to your shell with `dup2` and `pipe`; inspect `/proc/<pid>/fd`.
- **fsync experiment:** append 100k records three ways: no fsync, fsync every write, fsync every 100 writes.
  - Report ops/s for each.
  - `kill -9` each mode and count lost records (none are lost: the page cache survives).
  - Power-off the VM and count again (data is lost).
- **Done when:**
  - you can trace the inodes and blocks touched by `open("/a/b")`;
  - you can explain hard vs soft links, write() vs fsync, mmap, select vs epoll, and blocking vs non-blocking I/O;
  - you can explain how this connects to Postgres `synchronous_commit` and the OS part of "what happens when you type a URL".

---

## Fast lane — interviews in under 3 months (~120 h ≈ 12 weeks at 10 h/week)
1. SQL-1 → SQL-4, then SQL-5.
2. DB-1 → DB-2 → DB-3 (theory + psql lab) → DB-5.
3. OS-3 → OS-7 as theory + simulators + numericals + fork drill + OS-6 Java coding. **Skip the C labs (OS-2, shell, pthreads).**
4. Then the revision kit below.

---

## Final 2-week revision kit (~2 h/day)

**One resource per subject**
- **DBMS:** [InterviewBit DBMS questions](https://www.interviewbit.com/dbms-interview-questions/) plus your DB-2/DB-3 lab notes. Don't use GfG Last Minute Notes DBMS as the main source: it has no isolation, MVCC or WAL.
- **OS:** Mythili's 4 core problem sets (processes, memory, concurrency, I/O-FS), done closed book. They include answers. Skip the xv6-specific questions. Use [GfG Last Minute Notes OS](https://www.geeksforgeeks.org/operating-systems/last-minute-notes-operating-systems/) only the night before.
- **SQL:** your pattern cards plus a redo list.

**Schedule**
- **Days 1–4 (DBMS):** rerun the isolation and EXPLAIN labs; do 2 design drills.
- **Days 5–8 (OS):** Mythili sets, fork drill, producer-consumer and the deadlock fix in Java from memory.
- **Days 9–11 (SQL):** 30 redo problems (mediums in 15 min or less); 3 paper sets of 5 problems in 45 min.
- **Days 12–13:** two 45-minute mocks with a friend (15 min each of SQL, DBMS, OS); the friend asks "and then what?" twice per question.
- **Day 14:** cheat sheets only.

**Self-test**
- Answer aloud in 2 minutes: why → how → trade-off. Record yourself.
- Mark each question red, yellow or green; redo the reds on days 3, 7 and 12.

**Must-answer lists**
- **SQL:**
  - logical execution order; WHERE vs HAVING; join row counts; COUNT variants; NOT IN vs NOT EXISTS with NULL; UNION vs UNION ALL; DELETE / TRUNCATE / DROP; ranking functions; correlated subqueries; CTE vs view vs materialized view; keys and cascades;
  - problems: LC 176, 177 (3 ways), 178, 180–185, 196 (plus the no-PK version), 197, 262, 550, 570, 601, 626, 1045, 1164, 1174, 1193, 1204, 1280, 1321, 1934; MoM growth; recursive org chart; median.
- **DBMS:**
  - DBMS vs file system; 3-schema architecture; keys; ER → tables (M:N, weak entity); 1NF–BCNF with an example; 3NF vs BCNF; lossless decomposition; denormalization; live design;
  - ACID using a bank transfer, and how atomicity and durability are implemented; precedence graph; recoverable vs cascadeless schedules; the 5 anomalies vs the isolation levels and their defaults; MVCC; 2PL vs strict 2PL; deadlock handling; optimistic vs pessimistic locking; double booking; idempotent payments;
  - how an index works and what it costs; why B+ tree; clustered vs non-clustered; leftmost prefix; covering index; when an index is unused; reading EXPLAIN; keyset pagination; UUID primary keys; SQL vs NoSQL; LSM vs B-tree; replication lag; partitioning vs sharding.
- **OS:**
  - process vs thread (what's shared); PCB and process states; context-switch cost; user/kernel mode and syscalls; interrupt vs trap vs signal; fork puzzles; how a shell works; zombie vs orphan; copy-on-write; concurrency vs parallelism; scheduling Gantt charts, aging, MLFQ; IPC types;
  - race conditions and the 3 critical-section requirements; mutex vs semaphore vs spinlock; producer-consumer; while-not-if; reader-writer; dining philosophers; Peterson/TSL; monitors; Coffman conditions and prevention/avoidance/detection; Banker's; Java deadlock fix; livelock; thread pools; volatile;
  - memory layout; why virtual memory; 2-level translation; TLB effective access time; page-fault steps; `malloc(1GB)`; FIFO/LRU/OPT and Belady; thrashing; fragmentation; leak detection;
  - inodes; hard vs soft links; write vs fsync; mmap; select vs epoll.

*Scope note:* some assessments (Amazon, Meesho) also test **computer networks**, which this roadmap doesn't cover.

---

## Tier 2 — Deep engineer (~250 h, months 6–12)

Order matters: DDIA first gives the *why*, so the internals have a frame.

1. **T-1 · DDIA 2e, part 1 (20 h):** chapters "Storage and Retrieval", "Replication", "Sharding".
   - Lab: Postgres primary plus replica in Docker; observe a read-your-writes violation; build a hash-partitioned table.
2. **T-2 · Capstone C1: Postgres job queue in Java (15 h).**
   - Claim jobs with `FOR UPDATE SKIP LOCKED`, a `locked_until` lease, retries with backoff, and a dead-letter queue.
   - Accept when:
     - a naive version double-processes;
     - the correct one runs 200k jobs on 32 workers across 2 JVMs with a `kill -9` every 10 s and ends with exactly 200k results;
     - you chart throughput vs pool size (4/8/16/64) and explain the knee;
     - an idle-in-transaction session visibly slows claims, and you fix it with `idle_in_transaction_session_timeout`.
3. **T-3 · DB internals: storage (40 h).**
   - [CMU 15-445 Fall 2025](https://www.youtube.com/playlist?list=PLSE8ODhjZXjYMAgsGH-GtY5rJYZ6zjsd5) (Andy Pavlo; the only public semester) lectures #3–10: storage, buffer pool, hash tables, B+ trees, index concurrency.
   - Labs: [MIT SimpleDB (Java)](https://github.com/MIT-DB-Class/simple-db-hw-2022) Lab 1. The repo is archived but works on Java 11 with `ant test`; check that it builds on day 1.
   - **Do the labs strictly in order 1 → 2 → 3 → 4; each builds on the last.**
   - Done when the tests pass and you can explain slotted pages, sequential flooding vs LRU-K/Clock, and latch crabbing.
4. **T-4 · Query processing (30 h).**
   - CMU #11–16 plus SimpleDB Labs 2–3.
   - Postgres planner lab: read `pg_stats`, cause a row-count misestimate with correlated columns, fix it with `CREATE STATISTICS`.
   - Done when you can compare estimated vs actual rows and explain how stale statistics cause a bad plan.
5. **T-5 · Concurrency control + recovery internals (40 h).**
   - CMU #17–22, plus [Rogov – PostgreSQL 14 Internals](https://edu.postgrespro.com/postgresql_internals-14_en.pdf) (free) Part I and the WAL chapter, plus SimpleDB Lab 4.
   - Labs:
     - Session A holds REPEATABLE READ idle; session B updates 1M rows; `VACUUM VERBOSE` reports "dead rows cannot be removed yet". Also explain HOT updates.
     - Point-in-time recovery to just before a `DROP TABLE` ([continuous archiving](https://www.postgresql.org/docs/current/continuous-archiving.html)).
   - Done when you can walk ARIES Analysis/Redo/Undo on a sample log and explain steal/no-force.
   - SimpleDB Lab 5 (B+ tree) is optional.
6. **T-6 · Linux for backend engineers (25 h).**
   - Sockets: [Beej's Guide](https://beej.us/guide/bgnet/) (backlog, `ulimit -n`, TIME_WAIT).
   - Mythili's epoll key-value server lab.
   - [strace zine](https://wizardzines.com/zines/strace/) and [Brendan Gregg's 60-second checklist](https://www.brendangregg.com/Articles/Netflix_Linux_Perf_Analysis_60s.pdf).
   - Containers = namespaces + cgroups: [containers-from-scratch](https://github.com/lizrice/containers-from-scratch).
   - CPU caches and false sharing: [Gallery of processor cache effects](http://igoro.com/archive/gallery-of-processor-cache-effects/).
   - [TLPI](https://man7.org/tlpi/) as reference: ch 20–22, 24–27, 44, 49, 63.
7. **T-7 · Capstone C2: Bitcask-style KV store with WAL + crash recovery, in Java (20 h)** ([Bitcask paper](https://riak.com/assets/bitcask-intro.pdf)).
   - Accept when:
     - 200 random `kill -9` / restart cycles lose no write acknowledged under fsync-always;
     - a CRC catches a corrupted byte;
     - you report ops/s for the 3 fsync policies.
8. **T-8 · Capstone C3: one server, three concurrency models (15 h).**
   - Build a GET/PUT front-end for C2 three ways: thread-per-connection, NIO Selector (epoll), virtual threads.
   - Accept when:
     - each holds 10k idle connections and you record RSS and thread count;
     - you hit and fix "Too many open files";
     - you report p50/p99 latency with `wrk`;
     - the virtual-thread version runs in `docker --memory=512m` and you push it to an OOM kill (exit code 137).
9. **T-9 · DDIA 2e, part 2 + distributed systems (30 h).**
   - Chapters "Transactions", "The Trouble with Distributed Systems", "Consistency and Consensus".
   - [Kleppmann's Cambridge lectures](https://www.youtube.com/playlist?list=PLeKd45zvjcDFUEv_ohr_HdUFe97RItdiB) (free, 23 videos).
   - Caching: cache-aside, stale sets, thundering herd ([Scaling Memcache at Facebook](https://www.usenix.org/system/files/conference/nsdi13/nsdi13-final170_update.pdf) §3). Redis lab: reproduce a stale-set race with two threads, then fix it.
   - Done when you can explain CAP precisely plus PACELC, quorums (w + r > n), why 2PC blocks, and consistent hashing.
10. **T-10 · Ongoing SQL mastery:**
    - [Ankit Bansal – Complex SQL Questions](https://www.youtube.com/playlist?list=PLBTZqjSKn0IeKBQDjLmzisazhqQy4iGkb) (attempt each before watching). Done when you solve an unseen hard in 30 min.
    - Bill Karwin, [SQL Antipatterns Vol 1](https://www.oreilly.com/library/view/sql-antipatterns-volume/9798888650011/) (paid): Jaywalking, EAV, Polymorphic Associations, Fear of the Unknown, Ambiguous Groups, Random Selection, Spaghetti Query, SQL Injection.

**Only if you target systems/kernel roles:**
- [MIT 6.1810 (xv6)](https://pdos.csail.mit.edu/6.828/2025/): 80–150 h, needs solid C.
- CMU BusTub (C++).
- CMU 15-721.
- Petrov, *Database Internals*.

---

## What the councils cut (and why)
- **Neso Academy (OS + DBMS):** the free OS playlist stops at chapter 6, and the rest is paid. The DBMS course has no transactions, concurrency, recovery or indexing.
- **Select Star SQL:** only 4 short chapters, repeating SQLBolt.
- **StrataScratch, DataLemur's question bank, Ankit Bansal (in Tier 1):** aimed at analyst/data-science roles, and mostly paywalled. LeetCode SQL 50 matches SDE rounds best.
- **Itzik Ben-Gan's gaps-and-islands chapter:** paywalled, written in T-SQL, overkill.
- **Striver's Core CS sheet:** the old sheet is gone; the new TUF prep hub is mostly paid. **Hitesh:** no standout SQL/DBMS course.
- **GfG:** fine for lookups and last-night notes only (its OS notes even contain errors).
- **xv6 in the core path:** poor payoff for backend work compared with the 3 capstones.
- **CMU BusTub:** needs C++. Replaced by MIT SimpleDB (Java).
- **Little Book of Semaphores, the malloc lab and the simplefs lab:** moved out of Tier 1 because they are too steep for the payoff.
