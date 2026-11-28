import { Callout, Code, Exercise, Figure, Flow, Points, QA, Recap, Rows, Scenario, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";
import { BPlusTree } from "./indexing";

// Revision kit for the DBMS track: the 4-day slice of the final revision days and the
// full must-answer list from the roadmap, each with a 4-layer model answer.
// The isolation demos were run on PostgreSQL 18 with two psql sessions; numbers
// quoted from the DB-1/DB-2/DB-3/DB-4 lessons come from their real runs.

const ISO_LAB = `-- Setup (rerun before each try), as in the isolation lesson
DROP TABLE IF EXISTS doctors_on_call;
CREATE TABLE doctors_on_call (name text PRIMARY KEY, shift_id int NOT NULL, on_call bool NOT NULL);
INSERT INTO doctors_on_call VALUES ('Meera', 1234, true), ('Arjun', 1234, true);

-- Session A (Meera)                           -- Session B (Arjun)
BEGIN ISOLATION LEVEL REPEATABLE READ;
                                               BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM doctors_on_call
 WHERE shift_id = 1234 AND on_call;   -- 2
                                               SELECT count(*) FROM doctors_on_call
                                                WHERE shift_id = 1234 AND on_call;   -- 2
UPDATE doctors_on_call SET on_call = false
 WHERE name = 'Meera';
                                               UPDATE doctors_on_call SET on_call = false
                                                WHERE name = 'Arjun';
COMMIT;
                                               COMMIT;`;

const MVCC = `-- Session A
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM accounts WHERE id = 1;   -- Asha: 1000
-- Session B (autocommit)
UPDATE accounts SET balance = 500 WHERE id = 1;
-- Session A again
SELECT balance FROM accounts WHERE id = 1;   -- still 1000
COMMIT;
VACUUM accounts;   -- removes the old version once no snapshot needs it`;

const MV_HEAD = ["version", "balance", "xmin (created by)", "xmax (deleted by)", "A sees it?", "new transactions see it?"];

function RevisionBody() {
  return (
    <>
      <Scenario
        title="Two weeks before the interview"
        cast={[
          ["library", <>books, authors, copies, members, loans: the design questions (<a href="#/dbms/er-model">ER model</a>, <a href="#/dbms/er-to-tables">ER to tables</a>)</>],
          ["orders sheet", <>the stationery shop's flat sheet: anomalies and normal forms (<a href="#/dbms/fds-keys">FDs</a>, <a href="#/dbms/normal-forms">normal forms</a>)</>],
          ["accounts", <>Asha (id 1, ₹1000) sends Ravi (id 2, ₹200) ₹500; the two always total ₹1200 (<a href="#/dbms/acid">ACID</a>)</>],
          ["doctors_on_call", <>Meera and Arjun, shift 1234: at least one must stay on call (<a href="#/dbms/isolation">isolation</a>)</>],
          ["users", <>1M rows: indexes, EXPLAIN, pagination (<a href="#/dbms/btree">B+ tree</a>, <a href="#/dbms/explain">EXPLAIN</a>, <a href="#/dbms/index-design">index design</a>)</>],
          ["seat A7, show 1", <>Priya and Rahul tap "Book A7" in the same second (<a href="#/dbms/seat-booking">seat booking</a>)</>],
          ["payments", <>Priya's ₹250 payment, sent twice after a network timeout: idempotency</>],
        ]}
      >
        <p>
          This page is the whole DBMS track on one sheet. If you read only this in your final revision days, you should be able
          to answer every DBMS question on the roadmap's must-answer list: each one below has a model answer in four layers,
          using the same handful of examples you met in the course. The first part tells you how to spend the DBMS days of your
          plan's final revision block.
        </p>
      </Scenario>

      <h2>The four DBMS days</h2>
      <p>
        Your plan's final revision days give DBMS about four days (about 2 hours a day; fewer in the 1-month plan). Revise from this page; it is the only resource you need.
        Your own notes from the labs go with it. An optional extra, once: a pass through the{" "}
        <a href="https://www.interviewbit.com/dbms-interview-questions/">InterviewBit DBMS questions</a> to catch gaps. Don't add
        new sources in the last week, and don't revise from GfG's last-minute DBMS notes: they skip isolation, MVCC and WAL, which
        product companies ask most.
      </p>
      <Table
        head={["Day", "Revise", "Hands-on (do it, don't read it)"]}
        rows={[
          ["1", "Part A: design (DBMS vs files, keys, ER → tables, 1NF–BCNF, lossless, denormalization)", <><a href="#/dbms/design-drills">Design drill</a> 1: BookMyShow seats, 25 minutes, talking aloud</>],
          ["2", "Part B: transactions (ACID, schedules, anomalies, MVCC, 2PL, deadlocks, booking, idempotency)", <>Rerun the <a href="#/dbms/isolation">isolation lab</a>: non-repeatable read, lost update, write skew, SERIALIZABLE 40001</>],
          ["3", "Part C: indexing (B+ tree, clustered, prefix, covering, unused index, EXPLAIN, keyset, UUID)", <>Rerun the <a href="#/dbms/explain">EXPLAIN lab</a> on the 1M-row users table; predict 5 plans cold</>],
          ["4", "Part C: scale (SQL vs NoSQL, LSM vs B-tree, replication lag, partitioning vs sharding) + all red questions; Part D if you sit GATE or a written test", <><a href="#/dbms/design-drills">Design drill</a> 2: e-commerce orders and inventory, 25 minutes</>],
        ]}
      />
      <Callout kind="do" title="The self-test method">
        <p>
          For every question below: read only the question, answer <strong>aloud in 2 minutes</strong> (record yourself on your
          phone), then open the model answer. Mark it <strong>green</strong> (all four layers, no hesitation),{" "}
          <strong>yellow</strong> (got there slowly or missed a layer) or <strong>red</strong> (wrong or blank). Redo reds 3 days later
          and again a week later (in the 1-month plan: the next day and 3 days later). Optionally, after your own pass, skim InterviewBit's list and add anything you couldn't
          answer to the red pile.
        </p>
      </Callout>
      <Flow
        caption={<>The shape of every answer. Interviewers at product companies keep asking "and then?" until you reach the mechanism and the trade-off; start there instead of stopping at the definition.</>}
        chart={`flowchart LR
  D["1 · definition<br/>one sentence"] --> M["2 · mechanism<br/>how it really works"]
  M --> T["3 · trade-off<br/>what it costs, when not to"]
  T --> E["4 · real example<br/>Postgres / InnoDB / our labs"]`}
      />

      <h2>Part A · Design</h2>
      <QA level="basic" q="DBMS vs file system: why use a database?">
        <p>
          <strong>Definition:</strong> a DBMS stores data together with its structure and rules and manages access to it; a file
          system just stores bytes. <strong>Mechanism:</strong> constraints (keys, FKs, CHECK) keep data valid; transactions make
          groups of changes all-or-nothing and isolated; a query optimizer answers declarative SQL; users and GRANTs control access;
          logs make committed data survive crashes. <strong>Trade-off:</strong> a server to run and learn; for append-only logs or
          big blobs, files (or object storage) are simpler. <strong>Example:</strong> the library kept loans in a CSV; two
          librarians lent the last copy of Malgudi Days at once. In Postgres a unique index on open loans rejects the second one.
        </p>
      </QA>
      <QA level="basic" q="Explain the 3-schema architecture and data independence.">
        <p>
          <strong>Definition:</strong> external level (each user's views), conceptual level (all tables, keys, constraints),
          internal level (files, pages, indexes). <strong>Mechanism:</strong> the DBMS maps between levels, so a change at one
          level needn't leak to the others. <strong>Trade-off:</strong> physical data independence (new index, new disk, new page
          layout) is almost free; logical data independence (splitting or renaming tables) needs views redefined and is only
          partial. <strong>Example:</strong> adding an index on <code>loans(due_on)</code> speeds the overdue report without
          changing its SQL.
        </p>
      </QA>
      <QA level="basic" q="Super, candidate, primary, alternate, foreign, composite, surrogate keys?">
        <p>
          <strong>Definition:</strong> super key = any unique column set; candidate = minimal super key; primary = the chosen
          candidate (unique, NOT NULL); alternate = the other candidates (declare UNIQUE); foreign = values that must exist as a key
          elsewhere; composite = more than one column; surrogate = a generated meaningless id, natural = a real-world identifier.{" "}
          <strong>Mechanism:</strong> PK and UNIQUE build an index and reject duplicates; FKs are checked on every write.{" "}
          <strong>Trade-off:</strong> natural keys can change or be missing (a 1943 book has no ISBN); surrogates are stable but
          need a UNIQUE on the natural key or duplicates creep in. <strong>Example:</strong> members: {"{"}member_id{"}"} and{" "}
          {"{"}email{"}"} are candidate keys, member_id is primary, email alternate; copies has the composite PK (book_id, copy_no).
          GATE numerical: R(A,B,C,D) with key A has 2³ = 8 super keys.
        </p>
      </QA>
      <QA level="mid" q="How do you convert an ER diagram to tables? M:N? Weak entity?">
        <p>
          <strong>Definition:</strong> a fixed set of mapping rules. <strong>Mechanism:</strong> strong entity → table with its PK;
          1:N → FK on the N side; 1:1 → FK + UNIQUE on the total-participation side; M:N → junction table whose PK is both FKs, plus
          the relationship's attributes; weak entity → PK = owner's key + partial key, owner key also an FK; multivalued attribute →
          its own table; composite → one column per part; derived → not stored. <strong>Trade-off:</strong> junction tables cost
          two joins per M:N query; index the second FK column too. <strong>Example:</strong> book_authors(book_id, author_id,
          author_order); copies(book_id, copy_no); loans gets its own loan_id because Aarav borrowed the same copy twice.
        </p>
      </QA>
      <QA level="mid" q="Explain 1NF, 2NF, 3NF and BCNF with one example.">
        <p>
          <strong>Definition:</strong> 1NF atomic values; 2NF no non-prime attribute depends on part of a candidate key; 3NF for
          every non-trivial X → A, X is a super key or A is prime; BCNF X is always a super key. <strong>Mechanism:</strong> fix
          each violation by moving the offending FD into its own table keyed by its left side. <strong>Trade-off:</strong> more
          joins, but no update/insert/delete anomalies. <strong>Example:</strong> orders sheet (order_id, order_date, cust_id,
          cust_name, cust_city, prod_id, prod_name, unit_price, qty), key (order_id, prod_id). Partial: order_id → customer
          columns, prod_id → product columns (1NF only) → split to products, orders, order_items (2NF) → transitive order_id →
          cust_id → cust_city, split customers out (3NF, and BCNF since every determinant is now a key).
        </p>
      </QA>
      <QA level="mid" q="3NF vs BCNF?">
        <p>
          <strong>Definition:</strong> 3NF allows X → A with non-key X if A is prime; BCNF never allows a non-key determinant.{" "}
          <strong>Mechanism:</strong> a lossless, dependency-preserving 3NF decomposition always exists (synthesis algorithm); BCNF
          decomposition is always lossless but may lose an FD. <strong>Trade-off:</strong> BCNF removes all FD redundancy; 3NF keeps
          every rule enforceable by a key. <strong>Example:</strong> enrolment(student, course, instructor), FDs student, course →
          instructor and instructor → course. Keys (student, course), (student, instructor); 3NF, not BCNF. Splitting into
          teaches(instructor, course) + student_instructor(student, instructor) is BCNF, but Postgres then happily accepted Aman
          in DBMS with two instructors.
        </p>
      </QA>
      <QA level="mid" q="What is a lossless decomposition?">
        <p>
          <strong>Definition:</strong> joining the pieces gives back exactly the original rows. <strong>Mechanism:</strong> for a
          split into R1, R2: lossless iff R1 ∩ R2 → R1 or R1 ∩ R2 → R2 (the shared columns are a key of one side).{" "}
          <strong>Trade-off:</strong> a lossy split doesn't lose rows, it adds spurious ones, so you lose which facts are true.{" "}
          <strong>Example:</strong> splitting orders on cust_city (two customers in Pune) turned 4 orders into 7 joined rows;
          splitting on cust_id rejoined to exactly 5 rows, 0 extra, 0 missing (checked with EXCEPT both ways).
        </p>
      </QA>
      <QA level="mid" q="When would you denormalize?">
        <p>
          <strong>Definition:</strong> deliberately storing a fact twice to make reads cheaper. <strong>Mechanism:</strong> copy a
          column onto a hot table, keep a counter, or build a reporting table; keep copies in sync inside the same transaction, by
          trigger or by a background job. <strong>Trade-off:</strong> faster reads vs double writes, drift, hot-row contention on
          counters, and the anomalies return as your code's job. Try an index, a materialized view or a cache first.{" "}
          <strong>Example:</strong> a nightly daily_sales table for dashboards; storing price_paid in order_items is not
          denormalization (it is the price at sale time, a different fact).
        </p>
      </QA>
      <QA level="adv" q="Live design: how do you approach a 25-minute schema design round?">
        <p>
          <strong>Definition:</strong> requirements → ER → tables → queries → indexes, out loud. <strong>Mechanism:</strong> 3
          minutes clarifying (scale, key flows), 7 minutes ER (entities, cardinalities), 7 minutes tables with keys and constraints,
          5 minutes the 3 main queries, 3 minutes indexes and the concurrency risk. <strong>Trade-off:</strong> say what you would
          denormalize at scale and why, and what you chose not to model. <strong>Example (BookMyShow):</strong> movies, screens,
          seats, shows, bookings and booking_seats (one booking can hold several seats); the key constraint is{" "}
          <code>UNIQUE (show_id, seat_id)</code> on booking_seats, so double booking is impossible; index bookings(user_id) for "my
          tickets" and shows(movie_id, starts_at) for listings. Full worked drill: <a href="#/dbms/design-drills">design drills</a>.
        </p>
      </QA>
      <Flow
        caption={<>The design-drill skeleton for BookMyShow. A booking can hold several seats, so the (show, seat) pairs live in booking_seats, and its UNIQUE (show_id, seat_id) is the line interviewers wait for.</>}
        chart={`erDiagram
  MOVIE ||--o{ SHOW : "screened as"
  SCREEN ||--o{ SHOW : "hosts"
  SCREEN ||--|{ SEAT : "has"
  SHOW ||--o{ BOOKING : "sells"
  USERS ||--o{ BOOKING : "makes"
  BOOKING ||--|{ BOOKING_SEAT : "holds"
  SEAT ||--o{ BOOKING_SEAT : "sold as"
  BOOKING {
    bigint booking_id PK
    int show_id FK
    bigint user_id FK
    text status
  }
  BOOKING_SEAT {
    bigint booking_id PK,FK
    int seat_id PK,FK
    int show_id FK "UNIQUE with seat_id"
  }
  SHOW {
    int show_id PK
    int movie_id FK
    int screen_id FK
    timestamptz starts_at
  }`}
      />

      <h2>Part B · Transactions and concurrency</h2>
      <QA level="basic" q="Explain ACID with a bank transfer. How are atomicity and durability implemented?">
        <p>
          <strong>Definition:</strong> Asha sends Ravi ₹500: <code>BEGIN; UPDATE accounts SET balance = balance - 500 WHERE id =
          1; UPDATE … + 500 WHERE id = 2; COMMIT;</code> <em>Atomicity</em>: both updates or neither. <em>Consistency</em>
          : constraints and invariants hold (CHECK balance ≥ 0; Asha + Ravi still total ₹1200). <em>Isolation</em>: others never see the
          half-done transfer. <em>Durability</em>: once COMMIT returns, a crash can't undo it.
        </p>
        <p>
          <strong>Mechanism:</strong> <em>Atomicity</em> in Postgres: every row version is stamped with the transaction id that
          created it; if that transaction aborts, the commit log marks it aborted and its versions are simply never visible (VACUUM
          cleans them later), so abort needs no undo. InnoDB writes the old values to an <em>undo log</em> and rolls back by applying
          it. <em>Durability</em>: write-ahead logging. Changes are recorded in the WAL, and at COMMIT the WAL is flushed with fsync
          before success is returned; the changed data pages are written later by the checkpointer. After a crash, recovery replays
          the WAL from the last checkpoint (redo). Both are traced record by record in{" "}
          <a href="#/dbms/acid-internals">How ACID is implemented</a>.
        </p>
        <p>
          <strong>Trade-off:</strong> an fsync per commit limits commits per second; <code>synchronous_commit = off</code> returns
          before the flush (much faster, may lose the last few hundred ms of commits on a crash, never corrupts). Group commit
          batches many transactions into one fsync. <strong>Example:</strong> Postgres WAL in pg_wal/; InnoDB redo log + undo log.
        </p>
      </QA>
      <Flow
        caption={<>The commit path of Asha's transfer in Postgres. COMMIT waits only for the sequential WAL write; the random data-page writes happen later, and the WAL can always redo them.</>}
        chart={`sequenceDiagram
  participant App
  participant BE as Postgres backend
  participant BUF as Shared buffers
  participant WAL as WAL on disk
  participant DATA as Data files
  App->>BE: UPDATE Asha -500, Ravi +500
  BE->>BUF: change both pages in memory (dirty)
  BE->>BE: add WAL records to the WAL buffer
  App->>BE: COMMIT
  BE->>WAL: write commit record + fsync
  WAL-->>BE: safely on disk
  BE-->>App: COMMIT ok, durable now
  Note over BUF,DATA: later: checkpointer writes dirty pages
  BUF->>DATA: write pages
  Note over WAL,DATA: crash before that? replay WAL from the last checkpoint`}
      />
      <QA level="mid" q="What is conflict serializability? Draw a precedence graph.">
        <p>
          <strong>Definition:</strong> a schedule is conflict serializable if swapping non-conflicting operations can turn it into
          some serial order. Two operations conflict if they are from different transactions, touch the same item, and at least one
          is a write. <strong>Mechanism:</strong> draw a node per transaction and an edge Ti → Tj for each conflicting pair where
          Ti's operation comes first. No cycle ⇒ conflict serializable (a topological order is the equivalent serial order); a
          cycle ⇒ not. <strong>Trade-off:</strong> conflict serializability is sufficient, not necessary (view serializability is
          broader but NP-hard to test). <strong>Example:</strong> A = Asha's balance; T1 is the ATM withdrawal (−500), T2 the UPI
          payment (−200). S = R1(A) R2(A) W1(A) W2(A): R1(A)→W2(A) gives T1 → T2, R2(A)→W1(A) gives T2 → T1. Cycle: not
          serializable, and it is exactly the lost update of the <a href="#/dbms/isolation">isolation lesson</a> (balance 800
          instead of 300). The <a href="#/dbms/schedules">schedules lesson</a>'s S2 (transfer vs interest job) has the same
          kind of cycle across two items and loses ₹50.
        </p>
      </QA>
      <Flow
        caption={<>Precedence graph of S = R1(A) R2(A) W1(A) W2(A). The cycle means no serial order matches it. Reorder to R1(A) W1(A) R2(A) W2(A) and only T1 → T2 remains: equivalent to running T1 then T2 (balance 1000 → 500 → 300).</>}
        chart={`flowchart LR
  T1["T1: ATM withdraws ₹500<br/>from A"] -- "R1(A) before W2(A)<br/>W1(A) before W2(A)" --> T2["T2: UPI pays ₹200<br/>from A"]
  T2 -- "R2(A) before W1(A)" --> T1`}
      />
      <QA level="mid" q="Recoverable vs cascadeless (vs strict) schedules?">
        <p>
          <strong>Definition:</strong> <em>recoverable</em>: if T2 reads a value written by T1, T1 commits before T2 commits.{" "}
          <em>Cascadeless</em>: transactions read only committed values (no dirty reads), so one abort never forces others to
          abort. <em>Strict</em>: no one reads <em>or overwrites</em> an item until its last writer has committed or aborted.{" "}
          <strong>Mechanism:</strong> strict 2PL (hold write locks until commit) produces strict schedules; MVCC readers only see
          committed versions, which makes schedules cascadeless. <strong>Trade-off:</strong> stricter = simpler recovery, a little
          less concurrency. <strong>Example:</strong> W1(A) R2(A) C2 A1 is <em>not recoverable</em>: T2 committed using T1's value,
          then T1 aborted. W1(A) R2(A) C1 C2 is recoverable but not cascadeless (if T1 had aborted, T2 must too). W1(A) C1 R2(A) C2
          is cascadeless.
        </p>
      </QA>
      <QA level="mid" q="The 5 read/write anomalies vs the isolation levels. What are the defaults?">
        <p>
          <strong>Definition:</strong> <em>dirty read</em> (see uncommitted data); <em>non-repeatable read</em> (same row read twice,
          different values); <em>phantom</em> (same query twice, new rows appear); <em>lost update</em> (two read-modify-writes,
          one overwrites the other); <em>write skew</em> (two transactions read the same data, update different rows, together
          break a rule). <strong>Mechanism:</strong> see the table: each level forbids more. <strong>Trade-off:</strong> stronger
          levels abort or block more often, so the app must retry. <strong>Example:</strong> defaults are{" "}
          <strong>Postgres READ COMMITTED</strong> and <strong>InnoDB REPEATABLE READ</strong> (also Oracle and SQL Server: READ
          COMMITTED).
        </p>
      </QA>
      <Table
        head={["Anomaly", "READ UNCOMMITTED", "READ COMMITTED", "REPEATABLE READ · Postgres", "REPEATABLE READ · InnoDB", "SERIALIZABLE"]}
        rows={[
          ["Dirty read", "possible", "prevented", "prevented", "prevented", "prevented"],
          ["Non-repeatable read", "possible", "possible", "prevented", "prevented", "prevented"],
          ["Phantom read", "possible", "possible", "prevented", "prevented", "prevented"],
          ["Lost update (read, then write)", "possible", "possible", "prevented (40001)", "possible", "prevented"],
          ["Write skew", "possible", "possible", "possible", "possible", "prevented"],
        ]}
      />
      <Points>
        <li>
          Postgres has no real READ UNCOMMITTED: asking for it gives READ COMMITTED, so dirty reads never happen in Postgres.
        </li>
        <li>
          Postgres REPEATABLE READ is snapshot isolation: one snapshot for the whole transaction (no phantoms, stronger than the
          SQL standard requires). A concurrent update of the same row makes the second writer fail: <code>ERROR: could not
          serialize access due to concurrent update</code>. Write skew still gets through.
        </li>
        <li>
          InnoDB REPEATABLE READ (per the MySQL 8 manual): plain SELECTs read a snapshot; locking reads and UPDATEs use next-key
          locks that block inserts into the scanned range (no phantoms for them), but an UPDATE works on the latest committed row,
          so a SELECT-then-UPDATE lost update is not detected.
        </li>
        <li>
          SERIALIZABLE: Postgres uses SSI (tracks read/write dependencies, aborts one transaction with SQLSTATE 40001); InnoDB turns
          plain SELECTs into shared-locking reads (2PL style), so conflicts become lock waits or deadlocks.
        </li>
      </Points>
      <Trap
        n={1}
        title="Two doctors, REPEATABLE READ"
        tag="write skew"
        q={<>Rule: at least one doctor stays on call. Meera and Arjun both check, both see 2, both go off call, in two sessions under Postgres REPEATABLE READ, in the order shown. What happens? And under SERIALIZABLE?</>}
        code={ISO_LAB}
        output={`-- REPEATABLE READ: sessions A and B each print
UPDATE 1
COMMIT
-- afterwards
 name  | shift_id | on_call
-------+----------+---------
 Arjun |     1234 | f
 Meera |     1234 | f

-- SERIALIZABLE, same order: A prints UPDATE 1, COMMIT; B prints
UPDATE 1
ERROR:  could not serialize access due to read/write dependencies among transactions
DETAIL:  Reason code: Canceled on identification as a pivot, during commit attempt.
HINT:  The transaction might succeed if retried.
-- afterwards
 name  | shift_id | on_call
-------+----------+---------
 Arjun |     1234 | t
 Meera |     1234 | f`}
      >
        <p>
          Snapshot isolation only stops two writes to the <em>same</em> row; here they write different rows, so both commit and the
          rule breaks. Under SERIALIZABLE, Meera commits first, so Arjun's transaction is cancelled when it tries to commit; his retry
          sees a count of 1 and the app refuses. Which session loses depends on timing: if B's UPDATE comes after A's COMMIT, B
          fails at the UPDATE ("during write"), as in the <a href="#/dbms/isolation">isolation lesson</a>. Fixes: SERIALIZABLE
          plus a retry loop, or lock what you read (<code>SELECT … FROM doctors_on_call WHERE shift_id = 1234 AND on_call FOR
          UPDATE</code>). Both outputs are from real runs.
        </p>
      </Trap>
      <QA level="mid" q="What is MVCC and why don't readers block writers?">
        <p>
          <strong>Definition:</strong> multi-version concurrency control: an update creates a new version of the row instead of
          overwriting it, and each transaction reads the versions its snapshot allows. <strong>Mechanism:</strong> in Postgres each
          row version carries xmin (creating transaction) and xmax (deleting/replacing transaction); a snapshot lists which
          transactions had committed when it was taken. READ COMMITTED takes a new snapshot per statement, REPEATABLE READ one per
          transaction. Writers still lock rows against other writers. <strong>Trade-off:</strong> old versions pile up: Postgres
          needs VACUUM to remove dead tuples (and a long-open transaction stops VACUUM from cleaning); InnoDB keeps old versions in
          the undo log and purges it. <strong>Example:</strong> step through it below.
        </p>
      </QA>
      <Stepper code="mvcc" after={<Code id="mvcc" file="mvcc.sql" code={MVCC} note={<>Transaction ids borrowed from the two-session run in <a href="#/dbms/acid-internals">How ACID is implemented</a>: 772 created Asha's row, 774 updated it.</>} />}>
        <Step line="2-3" caption={<>A starts a REPEATABLE READ transaction and reads Asha's row: version 1, created earlier by transaction 772.</>}>
          <Rows head={MV_HEAD} rows={[["v1", 1000, 772, "—", "yes", "yes"]]} hl={[1]} />
        </Step>
        <Step line={5} caption={<>B updates the row: Postgres marks v1 as replaced by 774 and writes a new version v2. B didn't wait for A's read, and B commits.</>}>
          <Rows head={MV_HEAD} rows={[["v1", 1000, 772, 774, "yes", "no"], ["v2", 500, 774, "—", "no", "yes"]]} hl={[2]} />
        </Step>
        <Step line={7} caption={<>A reads again. Its snapshot was taken before 774 committed, so v2 is invisible to it and v1 still counts: A sees 1000. The reader never blocked the writer, and vice versa.</>}>
          <Rows head={MV_HEAD} rows={[["v1", 1000, 772, 774, "yes", "no"], ["v2", 500, 774, "—", "no", "yes"]]} hl={[1]} />
        </Step>
        <Step line="8-9" caption={<>A commits. No snapshot can see v1 any more: it is a dead tuple. VACUUM reclaims its space. A transaction left open for hours would keep v1 (and every other old version) alive: that is table bloat.</>}>
          <Rows head={MV_HEAD} rows={[["v1", 1000, 772, 774, "—", "no (dead)"], ["v2", 500, 774, "—", "—", "yes"]]} dim={[1]} hl={[2]} />
        </Step>
      </Stepper>
      <QA level="mid" q="2PL vs strict 2PL?">
        <p>
          <strong>Definition:</strong> two-phase locking: a transaction acquires locks (growing phase) and, once it releases any
          lock, acquires no more (shrinking phase). Strict 2PL: exclusive (write) locks are held until commit or abort; rigorous 2PL
          holds all locks until then. <strong>Mechanism:</strong> 2PL guarantees conflict serializability; strict 2PL also prevents
          cascading aborts, because nobody can read a value until its writer has committed. <strong>Trade-off:</strong> 2PL in any
          form can deadlock, and long transactions hold locks long, reducing concurrency. <strong>Example:</strong> InnoDB's
          SERIALIZABLE behaves like <em>rigorous</em> 2PL: plain SELECTs take shared (next-key) locks and, like the write locks,
          they are held to commit; Postgres takes row locks only for writes (held to commit, i.e. strict) and relies on MVCC for
          reads. <em>Conservative</em> (static) 2PL takes every lock before the transaction starts, so it can't deadlock, but it
          needs to know all the rows in advance, which real queries rarely do. Step-by-step lock table:{" "}
          <a href="#/dbms/schedules">schedules lesson</a>.
        </p>
      </QA>
      <QA level="mid" q="How do databases handle deadlocks?">
        <p>
          <strong>Definition:</strong> a cycle of transactions each waiting for a lock another holds. <strong>Mechanism:</strong>{" "}
          <em>prevention</em> (always lock in a fixed order; or timestamp schemes: wait-die, wound-wait), <em>detection</em> (build
          a wait-for graph, find a cycle, abort a victim), or <em>timeouts</em>. Postgres waits <code>deadlock_timeout</code> (1 s)
          then checks for a cycle and aborts one transaction with <code>ERROR: deadlock detected</code> (SQLSTATE 40P01); InnoDB
          detects immediately and rolls back the transaction that changed fewer rows (per the MySQL 8 manual).{" "}
          <strong>Trade-off:</strong> detection costs CPU on busy systems; prevention needs discipline in code. Either way the app
          must retry. <strong>Example:</strong> Asha → Ravi and Ravi → Asha transfers at the same moment; fix by always locking the
          lower account id first.
        </p>
      </QA>
      <Flow
        caption={<>Wait-for graph of two opposite transfers. Each holds one account's row lock and waits for the other's: a cycle. Locking accounts in id order (Asha's id 1 before Ravi's id 2, in both) makes the cycle impossible.</>}
        chart={`flowchart LR
  T1["T1: Asha → Ravi<br/>holds lock on id 1"] -- "waits for id 2" --> T2["T2: Ravi → Asha<br/>holds lock on id 2"]
  T2 -- "waits for id 1" --> T1`}
      />
      <QA level="mid" q="Optimistic vs pessimistic locking?">
        <p>
          <strong>Definition:</strong> pessimistic: lock the row before you change it so nobody else can. Optimistic: don't lock;
          detect at write time whether someone else changed it. <strong>Mechanism:</strong> pessimistic ={" "}
          <code>SELECT … FOR UPDATE</code>, others wait. Optimistic = a version column:{" "}
          <code>UPDATE seats SET status = 'booked', version = version + 1 WHERE id = ? AND version = ?</code>; 0 rows updated means
          you lost, so re-read and retry. <strong>Trade-off:</strong> pessimistic wins under high contention (no wasted work) but
          holds locks; optimistic wins under low contention and long think times (no locks held while a user fills a form) but
          retries pile up when contention is high. <strong>Example:</strong> JPA's @Version is optimistic locking; an inventory
          decrement on a flash-sale item is a pessimistic or atomic-update job.
        </p>
      </QA>
      <QA level="adv" q="How do you prevent double booking of a seat?">
        <p>
          <strong>Definition:</strong> Priya and Rahul must never both get seat A7 for show 1. <strong>Mechanism:</strong> the race is
          check-then-insert: both check "free", both insert. Four fixes: (1) <code>SELECT … FOR UPDATE</code> on the seat row, so the
          second checker waits and then sees "booked"; (2) optimistic version column on the seat; (3){" "}
          <code>UNIQUE (show_id, seat)</code> on bookings (on booking_seats when a booking holds several seats), so the second
          insert fails no matter what the app did; (4) SERIALIZABLE
          with a retry loop. <strong>Trade-off:</strong> the UNIQUE constraint is the cheapest and survives every app bug and every
          app server, so use it as the final guard; add a short "hold" (a row with an expiry) for the UX of choosing seats.{" "}
          <strong>Example:</strong> the <a href="#/dbms/seat-booking">seat-booking project</a> races 1,000 bookings at A7 and
          gets exactly one winner with each fix.
        </p>
      </QA>
      <Flow
        caption={<>The double booking, and where the UNIQUE constraint stops it.</>}
        chart={`sequenceDiagram
  participant R as Priya
  participant DB as Postgres
  participant K as Rahul
  R->>DB: is show 1 seat A7 free?
  K->>DB: is show 1 seat A7 free?
  DB-->>R: yes
  DB-->>K: yes
  R->>DB: INSERT booking (1, A7, Priya)
  K->>DB: INSERT booking (1, A7, Rahul)
  DB-->>R: INSERT ok
  DB-->>K: ERROR unique violation on (show_id, seat)`}
      />
      <QA level="adv" q="How do you make a payment API idempotent?">
        <p>
          <strong>Definition:</strong> repeating the same request has the same effect as sending it once, so a timeout followed by a
          retry never charges twice. <strong>Mechanism:</strong> the client generates an idempotency key per payment attempt and
          sends it with every retry; the server stores it on the payment row in a UNIQUE column and claims it with{" "}
          <code>INSERT INTO payments (request_id, …) … ON CONFLICT (request_id) DO NOTHING RETURNING id</code>: an id back means
          "I'm first", 0 rows means "duplicate", so it returns the stored response instead of charging again. A concurrent retry
          waits on the unique index until the first attempt commits. The claim is committed <em>before</em> the gateway is called,
          outside any transaction. <strong>Trade-off:</strong> keys must be stored (with an expiry), a reused key with a different
          payload must be rejected, and the gateway needs its own idempotency key, because your DB transaction can't roll back
          their side. <strong>Example:</strong> Priya's ₹250 payment in the <a href="#/dbms/seat-booking">seat-booking
          lesson</a>: the retry waited 1 s, then got 0 rows and the stored "succeeded". Stripe's <code>Idempotency-Key</code> header
          is the well-known public API that works this way.
        </p>
      </QA>

      <h2>Part C · Indexing and scale</h2>
      <QA level="basic" q="How does an index work, and what does it cost?">
        <p>
          <strong>Definition:</strong> a separate sorted structure (a B+ tree) from column values to row locations.{" "}
          <strong>Mechanism:</strong> descend root → internal → leaf, one 8 KB page per level; the leaf holds (key, ctid) in
          Postgres or (key, PK) in InnoDB. <strong>Trade-off:</strong> every insert updates every index, indexed-column updates add
          more work, indexes use disk and cache. <strong>Example:</strong> login by email on 1M users: 11,992 pages read without an
          index, 4 with it (36 ms → 0.04 ms). Inserting 200k rows: 0.37 s with no index, 1.78 s with 3, 3.74 s with 6.
        </p>
      </QA>
      <QA level="basic" q="Why a B+ tree, and not a BST or a hash table?">
        <p>
          <strong>Definition:</strong> a balanced tree whose nodes are disk pages holding hundreds of keys, with all data in linked
          leaves. <strong>Mechanism:</strong> the cost is pages read. Fanout in the hundreds (274 children per internal page for a
          bigint key) gives 3–4 levels for 100M rows (a BST needs ~27); the top levels stay cached; linked leaves serve ranges and
          ORDER BY. <strong>Trade-off:</strong> random inserts split pages; hash indexes do equality in one step but no ranges,
          sorting or prefixes. <strong>Example:</strong> Postgres's 1M-row email index: root (32 entries) → 32 internal pages →
          4,927 leaves; 3 levels.
        </p>
      </QA>
      <Figure caption={<>B+ tree with at most 3 keys per node after inserting 10, 20, … 100. Search 60: root (60 &lt; 70) → left internal (60 ≥ 50) → leaf 50 60. A range scan descends once and follows the dashed leaf links. Leaf splits copy the separator up; internal splits move it up.</>}>
        <BPlusTree t={[[[70]], [[30, 50], [90]], [[10, 20], [30, 40], [50, 60], [70, 80], [90, 100]]]} hot={["0-0", "1-0", "2-2"]} label="B+ tree with root 70, search path to 60 highlighted" />
      </Figure>
      <QA level="mid" q="Clustered vs non-clustered index?">
        <p>
          <strong>Definition:</strong> a clustered index stores the rows themselves in key order (one per table); a non-clustered
          index stores keys plus a pointer to the row. <strong>Mechanism:</strong> InnoDB's table <em>is</em> the PK B+ tree, and
          secondary indexes store the PK, so a secondary lookup descends two trees. Postgres stores rows in a heap and every index
          (PK included) points at a ctid. <strong>Trade-off:</strong> clustering makes PK range scans read adjacent rows, but makes
          random-PK inserts split pages and makes a wide PK bloat every secondary index. <strong>Example:</strong> Postgres{" "}
          <code>CLUSTER</code> sorts the heap once and doesn't maintain it; an UPDATE in Postgres moved user 2 from ctid (0,2) to
          (11991,29).
        </p>
      </QA>
      <QA level="mid" q="What is the leftmost-prefix rule?">
        <p>
          <strong>Definition:</strong> an index on (a, b, c) serves conditions on a prefix: a; a, b; a, b, c. <strong>Mechanism:</strong>{" "}
          entries are sorted by a, then b within a, so only a prefix gives one contiguous range. <strong>Trade-off:</strong> put
          equality columns first and the range/sort column last; one composite index can replace several single-column ones.{" "}
          <strong>Example:</strong> (country, city) serves country = 'JP' and country = 'IN' AND city = 'Pune', classically not city
          = 'Pune' alone. Postgres 18 (and MySQL 8.0.13+) can skip-scan when the leading column has few values: our city-only query
          used 9 index searches, 2.3 ms.
        </p>
      </QA>
      <QA level="mid" q="What is a covering index?">
        <p>
          <strong>Definition:</strong> an index containing every column the query needs. <strong>Mechanism:</strong> the query is
          answered from the index alone (Postgres: Index Only Scan, Heap Fetches 0 when the visibility map says pages are
          all-visible). Postgres adds non-key columns with <code>INCLUDE</code>; MySQL uses trailing key columns, and every InnoDB
          secondary already carries the PK. <strong>Trade-off:</strong> a bigger index (39 MB → 47 MB for INCLUDE (name)) and more
          write work. <strong>Example:</strong> <code>(email) INCLUDE (name)</code> for the login lookup removed the heap visit.
        </p>
      </QA>
      <QA level="mid" q="When is an index not used?">
        <p>
          <strong>Definition:</strong> the planner either can't use it or decides it's slower. <strong>Mechanism:</strong> can't: a
          function or cast on the column (<code>lower(email)</code>, <code>id = 777777.0</code> shows <code>(id)::numeric</code>), a
          leading wildcard <code>LIKE '%x'</code>, a LIKE prefix under a non-C collation without <code>text_pattern_ops</code>, an OR
          with an unindexed side, a non-leading composite column (without skip scan). Won't: low selectivity (status = 'active',
          99.9%), tiny table, bad estimates. <strong>Trade-off:</strong> fix with an expression index, a rewrite to compare the bare
          column, matching types, or fresh statistics. <strong>Example:</strong> every one of these was reproduced on the users
          table in <a href="#/dbms/index-design">Designing indexes</a>.
        </p>
      </QA>
      <QA level="mid" q="How do you read EXPLAIN?">
        <p>
          <strong>Definition:</strong> EXPLAIN shows the chosen plan with estimates; EXPLAIN (ANALYZE, BUFFERS) also runs it and adds
          actual rows, times and pages. <strong>Mechanism:</strong> read inner nodes first. cost = startup..total in abstract units
          (seq page 1, random page 4, row 0.01, operator 0.0025: our seq scan cost 24,492 = 11,992 + 10,000 + 2,500); rows = estimate,
          actual rows are per loop; Buffers hit = cache, read = OS/disk. Scan types: Seq, Index, Index Only, Bitmap. Look for big
          "Rows Removed by Filter", estimate vs actual off by 10×, huge loops counts. <strong>Trade-off:</strong> ANALYZE executes
          the statement; wrap writes in a rolled-back transaction. <strong>Example:</strong> stale stats made a join a 185 ms nested
          loop with 300,700 index probes; after ANALYZE it became a 65 ms hash join.
        </p>
      </QA>
      <QA level="mid" q="OFFSET vs keyset pagination?">
        <p>
          <strong>Definition:</strong> OFFSET n skips n rows; keyset remembers the last row seen and asks for rows after it.{" "}
          <strong>Mechanism:</strong> OFFSET must produce and discard n rows, so page 45,001 walks 900,020 index entries; keyset{" "}
          <code>WHERE (created_at, id) &gt; (last_created_at, last_id) ORDER BY created_at, id LIMIT 20</code> descends once.{" "}
          <strong>Trade-off:</strong> keyset can't jump to page N and needs a unique tie-breaker (id) in the order; in return it is
          constant time and stable when rows are inserted. <strong>Example:</strong> on 1M users: OFFSET 900000 took 78 ms (832 ms on
          a busier run), keyset 0.02 ms. Public APIs call this cursor pagination.
        </p>
      </QA>
      <QA level="adv" q="Are UUID primary keys a good idea?">
        <p>
          <strong>Definition:</strong> random UUIDv4 keys vs sequential keys (bigint identity, time-ordered UUIDv7).{" "}
          <strong>Mechanism:</strong> random keys insert into random B+ tree leaves: more pages must stay cached, pages split and
          stay partly empty. In InnoDB the table is the PK tree, so rows scatter and the 16-byte key is copied into every secondary
          index (the MySQL 8 manual: ~15/16 page fill for sequential inserts, 1/2 to 15/16 for random). <strong>Trade-off:</strong>{" "}
          UUIDs are unguessable and can be generated anywhere; bigints are compact and ordered. <strong>Example:</strong> in
          Postgres 18, 1M keys: bigint index 21 MB (90% full), UUIDv7 30 MB (90%), UUIDv4 38 MB (72%). Use bigint or UUIDv7 (MySQL:{" "}
          <code>UUID_TO_BIN(uuid, 1)</code>), and expose a separate random id if URLs must be unguessable.
        </p>
      </QA>
      <QA level="basic" q="SQL vs NoSQL? Name the four NoSQL types.">
        <p>
          <strong>Definition:</strong> relational databases store tables with a fixed schema, joins and multi-row ACID
          transactions; NoSQL is a family of non-relational stores. <strong>Mechanism:</strong> four types: <em>key-value</em>{" "}
          (Redis, DynamoDB), <em>document</em> (MongoDB: JSON documents), <em>wide-column</em> (Cassandra, HBase: rows with dynamic
          columns, partitioned by key), <em>graph</em> (Neo4j: nodes and edges). Most are built to partition across machines from
          day one and model data around access patterns (denormalized). <strong>Trade-off:</strong> horizontal scale and flexible
          schema vs weaker joins, constraints and (often) transactions; the lines blur (Postgres has JSONB; MongoDB has
          multi-document transactions). <strong>Example:</strong> orders and payments in Postgres; a session cache in Redis; a
          write-heavy event log in Cassandra.
        </p>
      </QA>
      <QA level="mid" q="LSM tree vs B-tree?">
        <p>
          <strong>Definition:</strong> two storage engine designs. A B-tree updates fixed pages in place; an LSM tree
          (log-structured merge) never updates in place. <strong>Mechanism:</strong> LSM: append to a log, insert into an in-memory
          sorted memtable; when full, flush it as an immutable sorted file (SSTable); background compaction merges files. A read
          checks the memtable then several SSTables (bloom filters skip most). <strong>Trade-off:</strong> B-tree: predictable
          reads (one root-to-leaf path) but random page rewrites on writes (write amplification: rewrite an 8 KB page to change a
          few bytes, plus WAL). LSM: writes are sequential and fast, but compaction rewrites the same data several times as it merges levels (write
          amplification too, only sequential instead of random), reads may check several files (read amplification), and
          compaction I/O can cause latency spikes. <strong>Example:</strong> Postgres and InnoDB are B-tree engines;
          RocksDB, LevelDB, Cassandra and ScyllaDB are LSM.
        </p>
      </QA>
      <Flow
        caption={<>The write and read paths of an LSM tree, for 'set user 42 city = Pune'. Writes only ever append; reads may look in several places.</>}
        chart={`flowchart LR
  W["write: user 42 → Pune"] --> LOG["append to log<br/>sequential"]
  LOG --> MEM["memtable<br/>sorted, in RAM"]
  MEM -- "full: flush" --> S0["SSTable L0<br/>sorted, immutable"]
  S0 -- "compaction merges" --> S1["SSTable L1"]
  RD["read user 42"] --> MEM
  RD -. "miss: check bloom filters" .-> S0
  RD -.-> S1`}
      />
      <QA level="mid" q="What is replication lag and how do you deal with it?">
        <p>
          <strong>Definition:</strong> with asynchronous replication, a replica applies the primary's changes a little later, so
          reads from it can be stale. <strong>Mechanism:</strong> the primary streams its WAL; the replica replays it; lag is the
          gap (ms normally, minutes under load or long queries). Problems: read-your-writes (you update, then read old data),
          monotonic reads (two reads from different replicas go back in time). Fixes: read your own recent writes from the primary,
          wait until the replica has replayed past your commit's WAL position (LSN), sticky sessions, or synchronous replication.{" "}
          <strong>Trade-off:</strong> synchronous replication removes the lag for acknowledged commits but adds a network round trip
          to every commit and stalls if the replica is down. <strong>Example:</strong> Aarav changes his city, the page reload hits
          a replica and still shows Pune.
        </p>
      </QA>
      <Flow
        caption={<>A read-your-writes violation with an asynchronous replica.</>}
        chart={`sequenceDiagram
  participant U as Aarav
  participant P as Primary
  participant R as Replica
  U->>P: UPDATE profile SET city = 'Bengaluru'
  P-->>U: COMMIT ok
  P--)R: WAL stream, arrives 300 ms later
  U->>R: reload page: SELECT city
  R-->>U: Pune (stale)
  Note over R: replica replays the WAL
  U->>R: reload again
  R-->>U: Bengaluru`}
      />
      <QA level="mid" q="Partitioning vs sharding?">
        <p>
          <strong>Definition:</strong> partitioning splits one table into pieces inside one database server; sharding spreads rows
          across several servers, each holding a subset chosen by a shard key. <strong>Mechanism:</strong> Postgres declarative
          partitioning by range (orders per month), list (per country) or hash; the planner prunes partitions the WHERE can't match,
          and old data is dropped by dropping a partition. Sharding routes each query by its key (user_id) to one server, in the app
          or a layer like Citus or Vitess. <strong>Trade-off:</strong> partitioning helps maintenance and pruning but not the
          capacity of one machine; sharding scales writes and storage but makes cross-shard joins, transactions, unique constraints
          and resharding hard. Pick a shard key that spreads load and keeps most queries on one shard. <strong>Example:</strong>
          partition an events table by month; shard a social app by user_id so one user's data lives together.
        </p>
      </QA>

      <h2>Quick-fire checks</h2>
      <Trap n={2} title="Defaults" tag="isolation" q={<>What isolation level does a fresh Postgres session use? A fresh MySQL InnoDB session?</>}>
        <p>Postgres: READ COMMITTED. InnoDB: REPEATABLE READ. Say both; interviewers check you know they differ.</p>
      </Trap>
      <Trap n={3} title="Highest normal form" tag="normalization" q={<>R(A, B, C, D), F = {"{"}AB → C, C → D{"}"}. Key? Highest NF? Fix?</>}>
        <p>
          Key AB (A and B never on a right side, {"{"}AB{"}"}⁺ = ABCD). No partial dependency, so 2NF. C → D is non-key → non-prime
          (transitive), so not 3NF. Highest: <strong>2NF</strong>. Decompose: R1(A, B, C), R2(C, D), lossless (C is R2's key) and
          dependency-preserving.
        </p>
      </Trap>
      <Trap n={4} title="Lost update in Postgres" tag="isolation" q={<>An ATM withdrawal (−500) and a UPI payment (−200) both read Asha's balance (1000) and each writes back <code>1000 − x</code>. What happens under READ COMMITTED? Under REPEATABLE READ?</>}>
        <p>
          READ COMMITTED: both commit and the later write wins: the ATM wrote 500, then UPI wrote 800 on top. Final balance{" "}
          <strong>800, should be 300</strong>; the ATM's withdrawal is lost (same result as the{" "}
          <a href="#/dbms/isolation">isolation lesson</a>'s run). REPEATABLE READ: the second writer gets{" "}
          <code>ERROR: could not serialize access due to concurrent update</code>, the balance stays 500, and its retry makes it 300.
          Simplest fix at any level: let the database do the arithmetic, <code>SET balance = balance - 500</code>, or lock with FOR
          UPDATE.
        </p>
      </Trap>
      <Trap n={5} title="Levels of a B+ tree" tag="numerical" q={<>Fanout 300, 300 keys per leaf. How many levels for 27 million keys?</>}>
        <p>27,000,000 / 300 = 90,000 leaves; / 300 = 300; / 300 = 1 root. <strong>3 levels.</strong></p>
      </Trap>
      <h3>Campus quick-fire</h3>
      <p>Service companies and campus written rounds love these short ones. Answer each in one breath.</p>
      <Trap
        n={6}
        title="DELETE vs TRUNCATE vs DROP"
        tag="SQL basics"
        q={<>A small loans demo table, <code>loans_demo(id, member)</code>, has 3 rows. What is the difference between <code>DELETE FROM loans_demo</code>, <code>TRUNCATE loans_demo</code> and <code>DROP TABLE loans_demo</code>? Can each be rolled back?</>}
        code={`CREATE TABLE loans_demo (id int GENERATED ALWAYS AS IDENTITY, member text);
INSERT INTO loans_demo (member) VALUES ('Aarav'), ('Diya'), ('Kabir');
DELETE FROM loans_demo WHERE member = 'Diya';
BEGIN; TRUNCATE loans_demo; ROLLBACK;
SELECT count(*) FROM loans_demo;
TRUNCATE loans_demo;
INSERT INTO loans_demo (member) VALUES ('Meera') RETURNING id;
TRUNCATE loans_demo RESTART IDENTITY;
INSERT INTO loans_demo (member) VALUES ('Meera') RETURNING id;
DROP TABLE loans_demo;
SELECT * FROM loans_demo;`}
        output={`CREATE TABLE
INSERT 0 3
DELETE 1
BEGIN
TRUNCATE TABLE
ROLLBACK
 count
-------
     2

TRUNCATE TABLE
 id
----
  4

INSERT 0 1
TRUNCATE TABLE
 id
----
  1

INSERT 0 1
DROP TABLE
ERROR:  relation "loans_demo" does not exist`}
      >
        <Table
          head={["", "DELETE", "TRUNCATE", "DROP"]}
          rows={[
            ["Removes", "the rows that match WHERE (all, without WHERE)", "all rows, no WHERE allowed", "the rows and the table itself (structure, indexes, constraints)"],
            ["How", "row by row: fires row triggers, logs each row", "drops the data files at once: very fast on big tables", "removes the table from the catalog"],
            ["Identity / auto-increment", "keeps counting", "Postgres keeps counting unless RESTART IDENTITY; MySQL resets it", "gone with the table"],
            ["Roll back?", "yes", "yes in Postgres (it is transactional); no in MySQL and Oracle (DDL commits at once)", "yes in Postgres; no in MySQL and Oracle"],
          ]}
        />
        <p>
          Real run on Postgres 18. It is a separate demo table, not the library's <code>loans</code>, so the DROP at the end can't
          touch your library schema. The rolled-back
          TRUNCATE left 2 rows, the next id after a plain TRUNCATE was 4, and after RESTART IDENTITY it was 1. Say "it depends on the
          database" for the rollback row: interviewers who learned on Oracle expect "TRUNCATE can't be rolled back".
        </p>
      </Trap>
      <Trap
        n={7}
        title="Relational algebra basics"
        tag="theory"
        q={<>Name the basic relational algebra operators. Write an expression for "names of members who borrowed book 7", using members(member_id, name) and loans(loan_id, member_id, book_id). If |members| = 3 and |loans| = 4, how many rows does members × loans have?</>}
      >
        <Points>
          <li>
            <strong>σ (select)</strong> keeps rows that match a condition (SQL WHERE); <strong>π (project)</strong> keeps columns
            and removes duplicate rows (SQL SELECT DISTINCT); <strong>×</strong> (Cartesian product) pairs every row with every row;{" "}
            <strong>∪, −</strong> (union, difference) need the same columns on both sides; <strong>ρ</strong> renames. Join{" "}
            <strong>⋈</strong>, intersection ∩ and division ÷ are built from these.
          </li>
          <li>
            π<sub>name</sub>(σ<sub>book_id = 7</sub>(loans) ⋈ members). Filtering loans first keeps the join small, which is
            exactly what a query optimizer does.
          </li>
          <li>3 × 4 = <strong>12</strong> rows. A product has |R| · |S| rows and the columns of both.</li>
          <li>
            Trap: π removes duplicates, SQL's SELECT doesn't (you need DISTINCT). Relational algebra works on sets, SQL on bags
            (multisets).
          </li>
        </Points>
        <p>
          Full treatment, with division and more practice: the <a href="#/dbms/relational-algebra">relational algebra lesson</a>.
        </p>
      </Trap>
      <Trap n={8} title="Primary key vs UNIQUE" tag="SQL basics" q="Both stop duplicates. What is the difference?">
        <p>
          A table has <strong>one</strong> primary key, and its columns are NOT NULL: it is <em>the</em> name of a row, and foreign
          keys usually point at it. It can have <strong>many</strong> UNIQUE constraints, and a UNIQUE column may hold NULLs: in
          Postgres two rows may both have a NULL email, because NULL is not equal to NULL. Checked on Postgres 18: two NULL emails
          went in; a NULL primary key was refused.
        </p>
      </Trap>
      <Trap n={9} title="WHERE vs HAVING" tag="SQL basics" q="Both filter. When does each run, and which one can use count(*)?">
        <p>
          <strong>WHERE</strong> filters rows <em>before</em> GROUP BY, so it can't use aggregates. <strong>HAVING</strong> filters
          groups <em>after</em> GROUP BY, so it can: <code>… GROUP BY member_id HAVING count(*) &gt;= 2</code> keeps members with at
          least two loans. Filter in WHERE whenever you can: fewer rows reach the grouping.
        </p>
      </Trap>
      <Trap n={10} title="UNION vs UNION ALL" tag="SQL basics" q="What does ALL change, and which is faster?">
        <p>
          <strong>UNION</strong> removes duplicate rows from the combined result, which costs a sort or a hash.{" "}
          <strong>UNION ALL</strong> keeps every row and skips that step, so it is faster. Use UNION ALL when the two sides can't
          overlap, or when duplicates are fine.
        </p>
      </Trap>

      <h2>Part D · GATE numericals (timed)</h2>
      <p>
        Product interviews rarely ask these, but GATE and many campus written tests do. Set a timer for <strong>45 minutes</strong>{" "}
        for D1–D10, work on paper, then open each solution. D11–D13 are a bonus round of about 15 minutes more. The suggested time is in each title. Keep the formula card open only
        on your second attempt.
      </p>
      <Callout kind="rule" title="Formula card">
        <Table
          head={["Topic", "Formula", "Example"]}
          rows={[
            ["Super keys, one candidate key K", <>2<sup>n − |K|</sup> (any mix of the other columns may be added)</>, "R(A, B, C, D), key A: 2³ = 8"],
            ["Super keys, two keys K1, K2", <>2<sup>n − |K1|</sup> + 2<sup>n − |K2|</sup> − 2<sup>n − |K1 ∪ K2|</sup></>, "keys A, B in R(A, B, C, D): 8 + 8 − 4 = 12"],
            ["B+ tree internal order p (max children)", "p · (block pointer) + (p − 1) · (key) ≤ block size", "4096 B, key 12, pointer 8: 20p − 12 ≤ 4096 → p = 205"],
            ["B+ tree leaf capacity q (keys)", "q · (key + record pointer) + (next-leaf pointer) ≤ block size", "20q + 8 ≤ 4096 → q = 204"],
            ["B tree order (data pointers in every node)", "p · (block pointer) + (p − 1) · (key + record pointer) ≤ block size", "the same block holds fewer children than in a B+ tree"],
            ["Minimum fill (non-root)", "internal ≥ ⌈p / 2⌉ children; root ≥ 2 children", "p = 205: at least 103 children"],
            ["Levels", "leaves = ⌈records / q⌉, then divide by p (round up) until 1 node", "count the levels, including leaves and root"],
            ["Blocking factor", "bfr = ⌊block size / record size⌋ (unspanned); blocks = ⌈records / bfr⌉", "1024 / 100 → bfr 10"],
            ["Binary search cost", "⌈log₂ blocks⌉ block reads (+ 1 for the data block, via an index)", "45 index blocks → 6 + 1 = 7"],
            ["Number of schedules", "(n₁ + n₂ + …)! / (n₁! · n₂! · …); serial schedules = (number of transactions)!", "2 + 2 operations: 4! / (2! · 2!) = 6"],
            ["Minimal cover", "(1) one column on each right side; (2) drop a left-side column a if (X − a)⁺ still holds the right side; (3) drop an FD if its left side's closure without it still holds the right side", "AD → E with A → D: D is extraneous, so A → E"],
            ["3NF tables from a minimal cover", "one table per left side (merge FDs with the same left side); drop a table inside another; add a key table if no table holds a key", "A → D, A → E → table ADE"],
            ["Chase (lossless test)", "one row per piece: a under its columns, b elsewhere; for each FD X → Y, rows equal on X get equal Y (a wins); lossless if a row becomes all a", "the row that fills up proves the join adds nothing"],
            ["Division R(A, B) ÷ S(B)", "π A (R) − π A ((π A (R) × S) − R); if S is empty, the answer is π A (R)", "the A values paired with every row of S"],
          ]}
        />
      </Callout>
      <Exercise
        title="D1 · Candidate keys (4 min)"
        hint="Columns that never appear on a right side must be in every key."
        solution={
          <p>
            B and E never appear on a right side, so every key contains BE. {"{BE}"}⁺ = BE: not a key. Add one more column:{" "}
            {"{ABE}"}⁺ = ABE → C (AB → C) → D: all five. {"{BCE}"}⁺ = BCE → D → A: all five. {"{BDE}"}⁺ = BDE → A → C: all five. No
            subset of these is a key, so the candidate keys are <strong>ABE, BCE, BDE</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D, E), F = {"{AB → C, C → D, D → A}"}. Find every candidate key.</p>
      </Exercise>
      <Exercise
        title="D2 · Highest normal form (3 min)"
        hint="Use the keys from D1. Which attributes are prime?"
        solution={
          <p>
            Every attribute is in some candidate key (A, B, C, D, E are all prime), so no FD has a non-prime right side: 2NF and{" "}
            <strong>3NF</strong> hold automatically. BCNF fails: AB → C, but AB is not a super key (it lacks E). Highest form:{" "}
            <strong>3NF</strong>.
          </p>
        }
      >
        <p>Same R and F as D1. What is the highest normal form of R?</p>
      </Exercise>
      <Exercise
        title="D3 · Counting super keys (3 min)"
        solution={
          <p>
            Sets containing A: 2³ = 8. Sets containing B: 8. Counted twice, sets containing both A and B: 2² = 4. Total{" "}
            <strong>8 + 8 − 4 = 12</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D) has exactly two candidate keys, A and B. How many super keys does R have?</p>
      </Exercise>
      <Exercise
        title="D4 · Precedence graph (4 min)"
        solution={
          <p>
            A: W1(A) before R2(A) → T1 → T2. B: W3(B) before R1(B) → T3 → T1 (R3(B), W3(B) are T3's own). C: only T2 touches it.
            Two edges, <strong>T3 → T1 → T2</strong>, no cycle: conflict serializable, and the only equivalent serial order is{" "}
            <strong>T3, T1, T2</strong>.
          </p>
        }
      >
        <p>
          <code>S = R1(A) W1(A) R3(B) R2(A) W3(B) R1(B) W2(C)</code>. Draw the precedence graph. Is S conflict serializable? Give the
          serial order.
        </p>
      </Exercise>
      <Exercise
        title="D5 · B+ tree order (5 min)"
        solution={
          <>
            <p>
              Internal: 8p + 12(p − 1) ≤ 4096 → 20p ≤ 4108 → p ≤ 205.4, so <strong>p = 205</strong>. Check: 205 · 8 + 204 · 12 =
              1640 + 2448 = 4088 ≤ 4096, and p = 206 needs 4108.
            </p>
            <p>
              Leaf: 20q + 8 ≤ 4096 → q ≤ 204.4, so <strong>q = 204</strong> keys. Check: 204 · 20 + 8 = 4088.
            </p>
          </>
        }
      >
        <p>
          Block size 4096 bytes, search key 12 bytes, block (child) pointer 8 bytes, record pointer 8 bytes. Find the order p of an
          internal node (maximum children) and the maximum number of keys in a leaf (each leaf also has one next-leaf pointer).
        </p>
      </Exercise>
      <Exercise
        title="D6 · Levels and lookups (4 min)"
        solution={
          <p>
            Leaves: ⌈1,000,000 / 204⌉ = 4,902 (204 · 4,901 = 999,804 is too few). Next level: ⌈4,902 / 205⌉ = 24. 24 ≤ 205, so the
            root fits in one node. <strong>3 levels</strong> (root, 24 internal nodes, 4,902 leaves), and a lookup reads{" "}
            <strong>3 index blocks + 1 data block = 4</strong>.
          </p>
        }
      >
        <p>
          Using D5's tree (p = 205, 204 keys per leaf) with every node full, how many levels does a dense index on 1,000,000 records
          need? How many block reads does one lookup cost, including the data block?
        </p>
      </Exercise>
      <Exercise
        title="D7 · Primary index blocks (6 min)"
        solution={
          <>
            <p>
              Data: bfr = ⌊1024 / 100⌋ = 10, so 30,000 / 10 = <strong>3,000 blocks</strong>. Binary search on the file: ⌈log₂
              3000⌉ = <strong>12</strong> reads.
            </p>
            <p>
              Index entry = 9 + 6 = 15 bytes; index bfr = ⌊1024 / 15⌋ = 68. A primary index is sparse: one entry per data block,
              3,000 entries → ⌈3000 / 68⌉ = <strong>45 blocks</strong>. Binary search on it: ⌈log₂ 45⌉ = 6, plus 1 data block ={" "}
              <strong>7</strong> reads.
            </p>
          </>
        }
      >
        <p>
          An ordered file has 30,000 records of 100 bytes, stored unspanned in 1024-byte blocks, sorted on a key field of 9 bytes.
          A block pointer is 6 bytes. How many data blocks are there, and how many block reads does a binary search on the file
          cost? How many blocks does a primary index need, and how many reads does a lookup through it cost?
        </p>
      </Exercise>
      <Exercise
        title="D8 · Secondary index blocks (4 min)"
        solution={
          <p>
            A secondary index on a non-ordering field must be dense: one entry per record, 30,000 entries. ⌈30,000 / 68⌉ ={" "}
            <strong>442 blocks</strong> (68 · 441 = 29,988). Binary search: ⌈log₂ 442⌉ = 9 (2⁹ = 512), plus 1 data block ={" "}
            <strong>10</strong> reads, still far better than the 1,500 blocks a linear scan reads on average.
          </p>
        }
      >
        <p>
          Same file as D7. Now build a secondary index on a non-ordering field with 9-byte values (unique per record) and 6-byte
          pointers. How many index blocks, and how many reads per lookup?
        </p>
      </Exercise>
      <Exercise
        title="D9 · Recovery with a checkpoint (6 min)"
        hint="Scan backwards to the checkpoint. A transaction listed in the checkpoint that never committed is undone all the way back to its start."
        solution={
          <>
            <p>
              Backwards: <code>&lt;T4 start&gt;</code>, no commit → undo T4. <code>&lt;T3 commit&gt;</code> → redo T3. At the
              checkpoint, T2 is listed and never committed → undo T2. T1 committed before the checkpoint: nothing.{" "}
              <strong>Redo {"{T3}"}, undo {"{T2, T4}"}.</strong>
            </p>
            <p>
              At the crash P = 4, Q = 2, R = 6. Undo backwards: Q 2 → 8 (T4), R 6 → 1 (T2), then past the checkpoint Q 8 → 3 (T2).
              Redo T3: P = 4. Final <strong>P = 4, Q = 3, R = 1</strong>.
            </p>
          </>
        }
      >
        <Code
          id="d9-log"
          file="log.txt"
          code={`<T1 start>
<T1, P, 5, 9>
<T2 start>
<T1 commit>
<T2, Q, 3, 8>
<checkpoint {T2}>
<T3 start>
<T3, P, 9, 4>
<T3 commit>
<T2, R, 1, 6>
<T4 start>
<T4, Q, 8, 2>
--- crash ---`}
        />
        <p>Immediate update. Give the redo and undo lists and the final values of P, Q and R.</p>
      </Exercise>
      <Exercise
        title="D10 · Schedules and serializability (4 min)"
        solution={
          <>
            <p>4! / (2! · 2!) = <strong>6</strong> schedules:</p>
            <Table
              head={["schedule", "edges", "conflict serializable?"]}
              rows={[
                ["R1 W1 R2 W2", "T1 → T2", "✓ (serial)"],
                ["R1 R2 W1 W2", "R1 < W2: T1 → T2; R2 < W1: T2 → T1", "✗ cycle"],
                ["R1 R2 W2 W1", "T1 → T2 and T2 → T1", "✗"],
                ["R2 R1 W1 W2", "T2 → T1 and T1 → T2", "✗"],
                ["R2 R1 W2 W1", "T2 → T1 and T1 → T2", "✗"],
                ["R2 W2 R1 W1", "T2 → T1", "✓ (serial)"],
              ]}
            />
            <p>
              Only <strong>2</strong>: the serial ones. Every interleaving puts both reads before a write, which is the lost update.
            </p>
          </>
        }
      >
        <p>
          T1 = R1(A) W1(A) and T2 = R2(A) W2(A) (the ATM and the UPI payment on Asha's balance). How many schedules of T1 and T2 are
          there, and how many of them are conflict serializable?
        </p>
      </Exercise>

      <h3>Bonus round (about 15 minutes)</h3>
      <Exercise
        title="D11 · Minimal cover, then 3NF (6 min)"
        hint="Do the three steps in order. In step 2, compute A⁺ with the FDs you have so far."
        solution={
          <>
            <Rows
              head={["step", "what happens", "FDs now"]}
              rows={[
                ["1 · split right sides", "nothing to split", "AB → C, C → B, A → D, AD → E"],
                ["2 · extraneous left side", "AB → C: A⁺ = ADE and B⁺ = B, neither holds C: keep both. AD → E: A⁺ = ADE ⊇ E, so D is extraneous", "AB → C, C → B, A → D, A → E"],
                ["3 · redundant FDs", "drop each in turn and recompute: AB⁺ = ABDE (no C), C⁺ = C, A⁺ = AE (no D), A⁺ = AD (no E): all needed", "AB → C, C → B, A → D, A → E"],
              ]}
              hl={[3]}
            />
            <p>
              Keys: A is on no right side, so it is in every key. A⁺ = ADE; AB⁺ = ABCDE and AC⁺ = ACBDE, so the keys are{" "}
              <strong>AB and AC</strong>.
            </p>
            <p>
              3NF tables: AB → C gives ABC; C → B gives BC, which sits inside ABC, so drop it; A → D and A → E share a left side and
              give ADE. ABC holds the key AB, so no key table is needed. Answer: <strong>ABC, ADE</strong>. (ABC is 3NF but not
              BCNF: C → B, and C is not a key of ABC. B is prime, so 3NF allows it.)
            </p>
          </>
        }
      >
        <p>R(A, B, C, D, E), F = {"{AB → C, C → B, A → D, AD → E}"}. Find a minimal cover, the candidate keys, and the 3NF tables.</p>
      </Exercise>
      <Exercise
        title="D12 · A three-piece chase (5 min)"
        hint="Build the 3 × 5 table of a's and b's first. Then apply A → B, then B → C, and watch the third row."
        solution={
          <>
            <Rows
              head={["row (piece)", "A", "B", "C", "D", "E"]}
              rows={[
                ["start: 1 (AB)", "a", "a", "b₁", "b₁", "b₁"],
                ["start: 2 (BC)", "b₂", "a", "a", "b₂", "b₂"],
                ["start: 3 (ADE)", "a", "b₃", "b₃", "a", "a"],
                ["A → B: rows 1, 3 agree on A, so row 3's B = a", "a", "a", "b₃", "a", "a"],
                ["B → C: all rows now agree on B; row 2 has C = a, so row 3's C = a", "a", "a", "a", "a", "a"],
              ]}
              hl={[5]}
            />
            <p>
              (a) Row 3 is all a's: <strong>lossless</strong>.
            </p>
            <p>
              (b) <strong>Not dependency preserving.</strong> A → B fits in AB and B → C in BC, but CD → E fits in no piece. The test:
              result = CD; (CD ∩ AB)⁺ adds nothing; (CD ∩ BC)⁺ = C⁺ = C; (CD ∩ ADE)⁺ = D⁺ = D. result stays CD, and E is never
              reached.
            </p>
          </>
        }
      >
        <p>
          R(A, B, C, D, E), F = {"{A → B, B → C, CD → E}"}, split into AB, BC and ADE. (a) Is the split lossless? Use the chase. (b)
          Is it dependency preserving?
        </p>
      </Exercise>
      <Exercise
        title="D13 · Compute a division (4 min)"
        hint="Use the formula: start from every (student, course) pair the students would need, and remove the pairs that exist."
        solution={
          <>
            <Points>
              <li>π student (takes) = {"{Asha, Ravi, Meera, Kabir}"}.</li>
              <li>× req gives 8 pairs: each student with DB and with OS.</li>
              <li>Minus takes leaves the missing pairs (Ravi, OS) and (Kabir, DB); their students are {"{Ravi, Kabir}"}.</li>
              <li>{"{Asha, Ravi, Meera, Kabir}"} − {"{Ravi, Kabir}"} = <strong>{"{Asha, Meera}"}</strong>.</li>
            </Points>
            <p>
              With Java added to req, only <strong>Meera</strong> took all three. Both answers were checked with the double NOT
              EXISTS query on Postgres 18.
            </p>
          </>
        }
      >
        <p>
          takes(student, course) = {"{"}(Asha, DB), (Asha, OS), (Ravi, DB), (Ravi, Java), (Meera, DB), (Meera, OS), (Meera, Java),
          (Kabir, OS){"}"} and req(course) = {"{"}DB, OS{"}"}. What is takes ÷ req? What if Java is added to req?
        </p>
      </Exercise>


      <Recap
        items={[
          <>Every answer: definition → mechanism → trade-off → real example (Postgres, InnoDB, or a lab number).</>,
          <>Design: keys, mapping rules, 1NF–BCNF on the orders sheet, lossless = shared columns are a key, 3NF vs BCNF via enrolment.</>,
          <>Transactions: WAL fsync at commit (durability), invisible aborted versions / undo log (atomicity), the anomaly table, MVCC, strict 2PL, deadlock = cycle.</>,
          <>Concurrency recipes: UNIQUE constraint for double booking, idempotency key with UNIQUE for payments, version column for optimistic locking.</>,
          <>Indexes: B+ tree pages and fanout, clustered vs heap, leftmost prefix, covering, unused-index causes, EXPLAIN, keyset, UUIDs.</>,
          <>Scale: four NoSQL types, LSM vs B-tree, replication lag fixes, partitioning (one server) vs sharding (many).</>,
          <>GATE numericals: keys from FDs, super-key counts, B+ tree order from the block inequality, index blocks, undo/redo lists, minimal cover, the chase test and division.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Every question on this page is green: answered aloud in 2 minutes with all four layers.</>,
          <>You reran the isolation lab (non-repeatable read, lost update, write skew, SERIALIZABLE 40001) and the EXPLAIN lab this week.</>,
          <>You did two 25-minute design drills (BookMyShow, e-commerce orders and inventory): ER → tables → 3 queries → indexes.</>,
          <>From memory you can draw the isolation-anomaly table, a B+ tree with a search path, and the WAL commit path.</>,
          <>You went through this page's quick-fire checks and campus quick-fire, and every one you couldn't answer is now on your red list and redone.</>,
          <>You did Part D's ten GATE numericals in 45 minutes and got at least eight right.</>,
          <>You did the bonus round D11–D13 (minimal cover to 3NF, a three-piece chase, a division) and got at least two right.</>,
        ]}
      />
    </>
  );
}

export const DBMS_REVISION: CoreLesson[] = [
  {
    id: "dbms-revision",
    title: "DBMS revision kit",
    module: "Revision · DBMS",
    tier: "rev",
    lede: "The DBMS days of your final revision block, and every must-answer DBMS question with a four-layer model answer you can say in two minutes.",
    Body: RevisionBody,
  },
];
