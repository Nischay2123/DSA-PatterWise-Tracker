import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// DB-3: transactions, schedules, isolation, and how ACID is built. One running
// example: Asha (1000) sends ₹500 to Ravi (200). Every SQL output below was run
// on PostgreSQL 18.4; two-session demos were run as two concurrent psql
// processes timed with `\! sleep`, and the outputs are what really happened.

const ACCOUNTS_SQL = `DROP TABLE IF EXISTS accounts;
CREATE TABLE accounts (
  id      int  PRIMARY KEY,
  owner   text NOT NULL,
  balance int  NOT NULL CHECK (balance >= 0)   -- no overdrafts
);
INSERT INTO accounts VALUES (1, 'Asha', 1000), (2, 'Ravi', 200);`;

const ACC_HEAD = ["id", "owner", "balance"];

const TRANSFER = `BEGIN;                                                     -- start one unit of work
UPDATE accounts SET balance = balance - 500 WHERE id = 1;  -- take 500 from Asha
UPDATE accounts SET balance = balance + 500 WHERE id = 2;  -- give 500 to Ravi
COMMIT;                                                    -- make both permanent, together`;

/* ------------------------------------------------------------------ */
/* Lesson 1: Transactions and ACID                                     */
/* ------------------------------------------------------------------ */

function AcidBody() {
  return (
    <>
      <Scenario
        title="Asha sends ₹500 to Ravi"
        cast={[
          ["accounts", "one row per customer: id, owner, balance. A CHECK says balance can never go below 0"],
          ["Asha (id 1)", "starts with ₹1000 and sends ₹500"],
          ["Ravi (id 2)", "starts with ₹200 and should end with ₹700"],
          ["the transfer", "two UPDATEs: minus 500 on Asha, plus 500 on Ravi"],
          ["the rule", "money is never created or destroyed: Asha + Ravi must always total ₹1200"],
        ]}
      >
        <p>
          You work on the payments team of a small bank. A transfer looks like two lines of SQL, but between those two lines the
          app server can crash, the disk can fail, the power can go, and a second transfer can run at the same moment. This
          lesson breaks the transfer each of those ways, on a real database, and shows which ACID letter saves it.
        </p>
      </Scenario>

      <Callout kind="do" title="Set up (2 minutes)">
        <p>
          Paste this into <code>psql</code>. Every query in this lesson starts from these two rows.
        </p>
      </Callout>
      <Code id="setup" file="accounts.sql" code={ACCOUNTS_SQL} />
      <Callout kind="rule" title="One rule for every demo in DB-3">
        <p>
          Each demo in this step (all four lessons) starts from this exact state: Asha 1000, Ravi 200. Re-run{" "}
          <code>accounts.sql</code> before each one; it drops and recreates the table. When a demo deliberately continues from the
          previous one, it says so.
        </p>
      </Callout>

      <h2>What a transaction is</h2>
      <p>
        A <strong>transaction</strong> is a group of statements that the database treats as one unit. Either every statement in it
        takes effect, or none does. You open one with <code>BEGIN</code>, and close it with <code>COMMIT</code> (keep everything)
        or <code>ROLLBACK</code> (throw everything away). Until you commit, your changes are private: other sessions still see
        the old values.
      </p>
      <Stepper code="tx" after={<Code id="tx" file="transfer.sql" code={TRANSFER} />}>
        <Step line={1} caption={<><b>BEGIN</b>: the transaction starts. Nothing has changed yet, and both views agree.</>}>
          <Compare>
            <Side title="Inside the transaction">
              <Rows head={ACC_HEAD} rows={[[1, "Asha", 1000], [2, "Ravi", 200]]} />
            </Side>
            <Side title="Every other session">
              <Rows head={ACC_HEAD} rows={[[1, "Asha", 1000], [2, "Ravi", 200]]} />
            </Side>
          </Compare>
        </Step>
        <Step line={2} caption={<>Asha is debited. <b>Only this transaction</b> sees 500. Everyone else still sees 1000, and right now ₹500 exists nowhere: total 700 inside, 1200 outside.</>}>
          <Compare>
            <Side title="Inside the transaction">
              <Rows head={ACC_HEAD} rows={[[1, "Asha", 500], [2, "Ravi", 200]]} hl={[1]} />
            </Side>
            <Side title="Every other session">
              <Rows head={ACC_HEAD} rows={[[1, "Asha", 1000], [2, "Ravi", 200]]} />
            </Side>
          </Compare>
        </Step>
        <Step line={3} caption={<>Ravi is credited. Inside, the total is back to 1200. Outside, nothing has moved.</>}>
          <Compare>
            <Side title="Inside the transaction">
              <Rows head={ACC_HEAD} rows={[[1, "Asha", 500], [2, "Ravi", 700]]} hl={[1, 2]} />
            </Side>
            <Side title="Every other session">
              <Rows head={ACC_HEAD} rows={[[1, "Asha", 1000], [2, "Ravi", 200]]} />
            </Side>
          </Compare>
        </Step>
        <Step line={4} caption={<><b>COMMIT</b>: both changes become visible to everyone at the same instant, and are now safe on disk. No session ever saw "Asha debited, Ravi not credited".</>}>
          <Compare>
            <Side title="Inside the transaction">
              <Rows head={ACC_HEAD} rows={[[1, "Asha", 500], [2, "Ravi", 700]]} />
            </Side>
            <Side title="Every other session">
              <Rows head={ACC_HEAD} rows={[[1, "Asha", 500], [2, "Ravi", 700]]} hl={[1, 2]} />
            </Side>
          </Compare>
        </Step>
      </Stepper>
      <Code
        id="after-commit"
        file="psql"
        code={`SELECT * FROM accounts ORDER BY id;`}
        output={` id | owner | balance
----+-------+---------
  1 | Asha  |     500
  2 | Ravi  |     700`}
      />

      <h3>ROLLBACK: change your mind</h3>
      <p>
        This demo continues from the committed transfer above (Asha 500, Ravi 700). Asha starts a second ₹500 transfer, then
        cancels it. Inside the transaction her balance really reads 0; after <code>ROLLBACK</code> it is 500 again, as if the UPDATE
        never ran.
      </p>
      <Code
        id="rollback"
        file="psql"
        code={`BEGIN;
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
SELECT * FROM accounts ORDER BY id;
ROLLBACK;
SELECT * FROM accounts ORDER BY id;`}
        output={` id | owner | balance
----+-------+---------
  1 | Asha  |       0
  2 | Ravi  |     700

 id | owner | balance
----+-------+---------
  1 | Asha  |     500
  2 | Ravi  |     700`}
      />
      <Callout kind="warn" title="Autocommit: no BEGIN means one transaction per statement">
        <p>
          psql, JDBC and most drivers start in <strong>autocommit</strong> mode: each statement is its own transaction and commits
          the moment it finishes. Two UPDATEs without <code>BEGIN</code> are two separate transactions, and nothing ties them
          together. In JDBC you turn this off with <code>conn.setAutoCommit(false)</code> and end with <code>conn.commit()</code>;
          in Spring, <code>@Transactional</code> does it for you.
        </p>
      </Callout>

      <h2>A is for atomicity: the crash halfway</h2>
      <p>
        <strong>Atomicity</strong> means all or nothing. If anything stops the transaction before COMMIT (an error, a crash, a
        killed connection), the database undoes every change it made. To see why you need it, we ran the transfer twice (each run
        from a fresh <code>accounts.sql</code>) and killed
        the app's connection between the two UPDATEs, using a second session that calls <code>pg_terminate_backend</code> (exactly
        what happens to your connection when the app server dies).
      </p>
      <Compare>
        <Side kind="bad" title="Without BEGIN (autocommit)">
          <Code
            id="crash-auto"
            file="transfer_app.sql"
            code={`UPDATE accounts SET balance = balance - 500 WHERE id = 1;
-- app server dies here
UPDATE accounts SET balance = balance + 500 WHERE id = 2;`}
            output={`FATAL:  terminating connection due to administrator command
server closed the connection unexpectedly

 id | owner | balance
----+-------+---------
  1 | Asha  |     500
  2 | Ravi  |     200

 total
-------
   700`}
            outputKind="runtime"
          />
        </Side>
        <Side kind="good" title="With BEGIN … COMMIT">
          <Code
            id="crash-tx"
            file="transfer_app.sql"
            code={`BEGIN;
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
-- app server dies here
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
COMMIT;`}
            output={`FATAL:  terminating connection due to administrator command
server closed the connection unexpectedly

 id | owner | balance
----+-------+---------
  1 | Asha  |    1000
  2 | Ravi  |     200

 total
-------
  1200`}
          />
        </Side>
      </Compare>
      <Flow
        caption={<>The two runs side by side. Without a transaction, the first UPDATE committed on its own and ₹500 vanished. With one, the database rolled back the half-done transfer when the connection died.</>}
        chart={`flowchart TD
  S["Asha 1000 · Ravi 200 · total 1200"] --> U1["UPDATE Asha - 500"]
  U1 --> X{"app server dies<br/>before the 2nd UPDATE"}
  X -- "autocommit: UPDATE 1 already committed" --> BAD["Asha 500 · Ravi 200<br/>total 700: ₹500 lost"]
  X -- "inside BEGIN: nothing committed yet" --> RB["database rolls back"]
  RB --> OK["Asha 1000 · Ravi 200<br/>total 1200"]`}
      />

      <h2>C is for consistency: the constraint that says no</h2>
      <p>
        <strong>Consistency</strong> means a transaction takes the database from one valid state to another valid state. "Valid"
        means every rule you declared holds: primary keys, foreign keys, <code>NOT NULL</code>, <code>CHECK</code>. Here (balances reset
        to 1000/200: re-run <code>accounts.sql</code>) Asha tries to send ₹1500 she doesn't have. Ravi's credit runs first and succeeds; Asha's debit would make her balance -500, so the CHECK
        rejects it.
      </p>
      <Code
        id="check"
        file="psql"
        code={`BEGIN;
UPDATE accounts SET balance = balance + 1500 WHERE id = 2;   -- Ravi: fine
UPDATE accounts SET balance = balance - 1500 WHERE id = 1;   -- Asha: -500
SELECT * FROM accounts ORDER BY id;
COMMIT;
SELECT * FROM accounts ORDER BY id;`}
        output={`UPDATE 1
ERROR:  new row for relation "accounts" violates check constraint "accounts_balance_check"
DETAIL:  Failing row contains (1, Asha, -500).
ERROR:  current transaction is aborted, commands ignored until end of transaction block
ROLLBACK

 id | owner | balance
----+-------+---------
  1 | Asha  |    1000
  2 | Ravi  |     200`}
        note={<>Look at the line after <code>COMMIT</code>: psql printed <code>ROLLBACK</code>. Once any statement fails, Postgres marks the whole transaction as failed; COMMIT can only roll it back. Ravi's +1500 is gone too.</>}
      />
      <Callout kind="trap" title="Consistency is half yours">
        <p>
          The database only enforces the rules you wrote down. If the app sends ₹500 to the wrong account, every constraint still
          holds and the database calls it consistent. Atomicity, isolation and durability are the database's job; consistency is
          the database enforcing your constraints <em>plus</em> your code writing correct transactions. Interviewers like this point.
        </p>
      </Callout>

      <h2>I is for isolation: two transfers at once</h2>
      <p>
        <strong>Isolation</strong> means concurrent transactions don't see each other's half-done work, so the result is as if they
        ran one after another. Here is what breaks without enough of it. Asha withdraws ₹500 at an ATM while a ₹200 UPI payment
        runs at the same moment. Both read her balance first, then each writes back its own answer. We ran this on Postgres at its
        default level, READ COMMITTED (balances reset to 1000/200: re-run <code>accounts.sql</code>):
      </p>
      <Flow
        caption={<>Real run: both sessions read 1000, the ATM writes 500, then UPI writes 800 on top. Final balance 800; the correct answer is 300. The ATM's withdrawal is lost. This is a <em>lost update</em>, one of five anomalies in the isolation lesson.</>}
        chart={`sequenceDiagram
  participant ATM as Session A (ATM, -500)
  participant DB as accounts
  participant UPI as Session B (UPI, -200)
  ATM->>DB: SELECT balance → 1000
  UPI->>DB: SELECT balance → 1000
  ATM->>DB: UPDATE balance = 1000 - 500, COMMIT
  UPI->>DB: UPDATE balance = 1000 - 200, COMMIT
  Note over DB: balance = 800, should be 300`}
      />
      <p>
        The fix here is one line: let the database do the arithmetic, <code>SET balance = balance - 500</code>, so the second
        UPDATE waits for the first and works on its result. The <a href="#/dbms/isolation">isolation lesson</a> runs that fix
        and four others.
      </p>

      <h2>D is for durability: the power cut after COMMIT</h2>
      <p>
        <strong>Durability</strong> means once COMMIT returns "ok", the change survives anything short of losing the disk: a crash,
        a kill, a power cut one millisecond later. A real power cut also wipes the operating system's file cache (data the OS has
        accepted but not yet put on disk); that is exactly what the <code>fsync</code> at COMMIT (a call that forces that cached data
        onto the disk itself) protects against. We tested it on a scratch
        Postgres, starting from a fresh <code>accounts.sql</code>: committed the transfer, then immediately
        stopped the server with <code>pg_ctl stop -m immediate</code> (no clean shutdown, no flushing of data files: as close to
        pulling the plug as software gets), started it again and read the log.
      </p>
      <Code
        id="crash-log"
        file="server.log"
        code={`LOG:  received immediate shutdown request
LOG:  database system is shut down
LOG:  database system was interrupted; last known up at 2026-11-28 13:38:57 IST
LOG:  database system was not properly shut down; automatic recovery in progress
LOG:  redo starts at 0/1839880
LOG:  redo done at 0/1839A88 system usage: CPU: user: 0.00 s, system: 0.00 s, elapsed: 0.00 s
LOG:  database system is ready to accept connections`}
        output={` id | owner | balance
----+-------+---------
  1 | Asha  |     500
  2 | Ravi  |     700`}
        note="Trimmed log of a real run (timestamps and PIDs removed). The table data was never flushed to the data file, yet the transfer is there: recovery replayed it from the write-ahead log."
      />
      <p>
        How? Before COMMIT returns, Postgres writes a description of the change to the <strong>write-ahead log (WAL)</strong> and
        forces it to disk with <code>fsync</code>. The table pages themselves are written later. After a crash, "redo" replays the
        WAL. The last lesson of this step, <a href="#/dbms/acid-internals">How ACID is implemented</a>, walks through it
        record by record.
      </p>

      <h2>The life of a transaction</h2>
      <p>
        Textbooks (and GATE) describe five states. Trace our transfer through them: it is <em>active</em> while the UPDATEs run,{" "}
        <em>partially committed</em> after the last statement but before the commit is safely logged, then <em>committed</em>. The
        ₹1500 attempt went <em>active → failed</em> at the CHECK error and <em>aborted</em> after the rollback.
      </p>
      <Flow
        caption={<>Transaction states. After <em>aborted</em> the system can restart the transaction (if it failed for a temporary reason, like a deadlock) or kill it (if the transaction itself is wrong, like the ₹1500 overdraft).</>}
        chart={`stateDiagram-v2
  state "Active" as Active
  state "Partially committed" as PC
  state "Committed" as Committed
  state "Failed" as Failed
  state "Aborted" as Aborted
  [*] --> Active : BEGIN
  Active --> PC : last UPDATE done
  PC --> Committed : WAL record on disk, COMMIT ok
  Active --> Failed : error, e.g. CHECK violated
  PC --> Failed : crash before the log is safe
  Failed --> Aborted : changes undone
  Committed --> [*]
  Aborted --> [*] : restart or kill`}
      />

      <h3>Savepoints: undo part of a transaction</h3>
      <p>
        A <code>SAVEPOINT</code> marks a spot inside a transaction you can roll back to without losing the earlier work. Here the
        app credits the wrong customer (Kabir), rolls back to the savepoint, and credits Ravi instead. Start from a fresh{" "}
        <code>accounts.sql</code> plus one more row: <code>INSERT INTO accounts VALUES (3, 'Kabir', 300);</code> (Kabir appears again,
        with the same 300, in the <a href="#/dbms/isolation">isolation lesson</a>).
      </p>
      <Code
        id="savepoint"
        file="psql"
        code={`BEGIN;
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
SAVEPOINT debited;
UPDATE accounts SET balance = balance + 500 WHERE id = 3;   -- oops: Kabir
ROLLBACK TO SAVEPOINT debited;                              -- undo only that
UPDATE accounts SET balance = balance + 500 WHERE id = 2;   -- Ravi
COMMIT;
SELECT * FROM accounts ORDER BY id;`}
        output={` id | owner | balance
----+-------+---------
  1 | Asha  |     500
  2 | Ravi  |     700
  3 | Kabir |     300`}
        note="Kabir is untouched: the +500 to him was rolled back to the savepoint, while Asha's debit before it survived."
      />

      <h2>ACID on one page</h2>
      <p>
        One new name in the last column: <strong>MVCC</strong> (multi-version concurrency control). In Postgres an UPDATE never
        overwrites a row; it writes a new <em>version</em> of it, and each reader sees the versions that had committed when it took
        its <em>snapshot</em> (its picture of which transactions had committed). That is why, in the stepper above, other sessions
        kept seeing Asha 1000 while the transfer was running. The <a href="#/dbms/isolation">isolation lesson</a> uses
        snapshots, and <a href="#/dbms/acid-internals">How ACID is implemented</a> opens them up row by row.
      </p>
      <Table
        head={["Letter", "Promise", "Transfer without it", "How Postgres keeps it"]}
        rows={[
          ["Atomicity", "all statements or none", "crash after the debit: ₹500 vanishes", "uncommitted row versions are never made visible (next lessons)"],
          ["Consistency", "only valid states are committed", "Asha goes to -500", "constraints checked on every change; your code does the rest"],
          ["Isolation", "concurrent transactions don't trample each other", "ATM + UPI: balance 800 instead of 300", "MVCC snapshots plus row locks"],
          ["Durability", "committed means permanent", "power cut after 'ok': transfer gone", "WAL fsync'd before COMMIT returns; redo after a crash"],
        ]}
      />
      <Flow
        caption={<>Which part of the engine provides each letter. You will meet each box again in this step.</>}
        chart={`flowchart LR
  A["Atomicity"] --> MV["row versions + commit log<br/>aborted = invisible"]
  C["Consistency"] --> CK["PK · FK · CHECK · NOT NULL<br/>+ correct app code"]
  I["Isolation"] --> LK["MVCC snapshots<br/>+ row locks"]
  D["Durability"] --> WAL["write-ahead log<br/>fsync before COMMIT ok"]`}
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="COMMIT after an error" tag="atomicity" code={`BEGIN;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;
UPDATE accounts SET balance = balance - 5000 WHERE id = 1;  -- fails CHECK
COMMIT;
SELECT balance FROM accounts WHERE id = 2;`}>
        <p>
          Ravi still has <strong>200</strong>. The CHECK error puts the transaction in the failed state, so <code>COMMIT</code> answers{" "}
          <code>ROLLBACK</code> and Ravi's +100 is undone too. Some drivers don't raise an error on that COMMIT, so always check the
          result, or let your framework roll back on exceptions.
        </p>
      </Trap>
      <Trap n={2} title="What does the other session see?" tag="isolation" q="Session A has run BEGIN and the debit of Asha (1000 → 500), but not COMMIT. Session B runs SELECT balance FROM accounts WHERE id = 1. What does B see?">
        <p>
          <strong>1000</strong>. Uncommitted changes are invisible to other sessions in Postgres at every isolation level. B does not
          wait, either: readers never wait for writers (<a href="#/dbms/acid-internals">How ACID is implemented</a> shows
          why).
        </p>
      </Trap>
      <Trap n={3} title="Two statements, one crash" tag="autocommit" q="A JDBC app runs the two UPDATEs with autocommit left on. The JVM is killed between them. What is the total balance afterwards?">
        <p>
          <strong>700</strong>, exactly like our autocommit run: the first UPDATE was already its own committed transaction. Fix:{" "}
          <code>setAutoCommit(false)</code>, both updates, <code>commit()</code>.
        </p>
      </Trap>

      <h2>Your turn</h2>
      <Exercise
        title="Write it, then predict it"
        hint="Ravi starts with 200, and the CHECK says no balance may go below 0."
        solution={
          <>
            <Code
              id="ex-transfer"
              file="solution.sql"
              lang="sql"
              code={`BEGIN;
UPDATE accounts SET balance = balance - 300 WHERE id = 2;   -- Ravi
UPDATE accounts SET balance = balance + 300 WHERE id = 1;   -- Asha
COMMIT;
SELECT * FROM accounts ORDER BY id;`}
              output={`ERROR:  new row for relation "accounts" violates check constraint "accounts_balance_check"
DETAIL:  Failing row contains (2, Ravi, -100).
ERROR:  current transaction is aborted, commands ignored until end of transaction block
ROLLBACK

 id | owner | balance
----+-------+---------
  1 | Asha  |    1000
  2 | Ravi  |     200`}
            />
            <p>
              Ravi has only 200, so his debit breaks the CHECK. The transaction is failed, Asha's credit is ignored, and COMMIT
              becomes ROLLBACK: <strong>1000 / 200, unchanged</strong> (real run). That is consistency and atomicity together.
            </p>
          </>
        }
      >
        <p>
          From a fresh <code>accounts.sql</code>, write one transaction that moves ₹300 from Ravi (id 2) to Asha (id 1), then select
          both rows. Before you run it, predict exactly what psql prints and the final balances.
        </p>
      </Exercise>
      <Exercise
        title="Which letter?"
        solution={
          <Points>
            <li>(a) <strong>Durability</strong>: COMMIT said ok, so the WAL was on disk; recovery replays it.</li>
            <li>(b) <strong>Atomicity</strong>: the half-done order is rolled back as a whole.</li>
            <li>(c) <strong>Isolation</strong>: the report must not see the half-done transfer (with too much or too little money).</li>
            <li>(d) <strong>Consistency</strong>: a declared rule (UNIQUE on email) rejects the change.</li>
          </Points>
        }
      >
        <p>Name the ACID letter that protects each case:</p>
        <Points>
          <li>(a) The server loses power 2 ms after telling the app "COMMIT ok". After restart, the order is there.</li>
          <li>(b) An order inserts its row, then the app crashes before inserting its items. After restart, there is no order row.</li>
          <li>(c) A report summing all balances runs while a transfer is between its two UPDATEs, and still totals ₹1200.</li>
          <li>(d) A sign-up with an email that already exists fails with a duplicate-key error.</li>
        </Points>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="Explain ACID with a bank transfer.">
        <p>
          <strong>Definition:</strong> a transaction is one unit of work; ACID is its four guarantees. <strong>Mechanism:</strong>{" "}
          Atomicity: debit and credit both happen or neither (a crash between them rolls back). Consistency: Asha can't go below 0
          because a CHECK rejects it. Isolation: a concurrent ATM withdrawal can't overwrite the transfer's update. Durability: once
          the app sees "ok", a power cut can't undo it. <strong>Trade-off:</strong> stronger isolation and synchronous durability cost
          throughput (locks, aborts, fsync per commit). <strong>Real system:</strong> Postgres provides A through invisible aborted row
          versions, I through MVCC + row locks, D through the WAL fsync'd at commit.
        </p>
      </QA>
      <QA level="basic" q="What happens if the database crashes before COMMIT? After COMMIT?">
        <p>
          <strong>Before:</strong> the transaction never committed, so on restart its changes are treated as never having happened
          (Postgres simply never marks it committed; aborted versions stay invisible). <strong>After:</strong> COMMIT returned only
          once the WAL record was on disk, so recovery replays the WAL and the change is there even if the table page never reached
          disk. The window between "last statement" and "WAL flushed" is the <em>partially committed</em> state.
        </p>
      </QA>
      <QA level="mid" q="Is consistency guaranteed by the database?">
        <p>
          Only for declared constraints. <strong>Mechanism:</strong> the engine checks PK, FK, UNIQUE, NOT NULL and CHECK on each change
          and aborts violators. <strong>Trade-off:</strong> every constraint costs a check per write, but catches bugs at the source.{" "}
          <strong>Example:</strong> "total money is constant" is not a constraint Postgres can check; the transfer code must always pair
          a debit with an equal credit inside one transaction.
        </p>
      </QA>
      <QA level="mid" q="What is autocommit, and why is it dangerous for multi-step changes?">
        <p>
          Each statement commits on its own. Two related statements are then two transactions, so a crash between them leaves half a
          change. In JDBC: <code>setAutoCommit(false)</code> → statements → <code>commit()</code>, with <code>rollback()</code> in the
          catch block; Spring's <code>@Transactional</code> wraps a method this way.
        </p>
      </QA>
      <QA level="adv" q="Does 'C' in ACID mean the same as 'C' in CAP?">
        <p>
          No. ACID consistency is "constraints hold after each transaction". CAP consistency is <em>linearizability</em>: every read sees
          the latest write, across replicas. A single Postgres node is ACID-consistent; a replica that lags behind the primary is
          still ACID-consistent but not CAP-consistent. CAP belongs to the Tier 2 distributed-systems lessons.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 1.5 hours)">
        <p>
          First the two exercises above ("Write it, then predict it" and "Which letter?"). Then redo the crash lab yourself: two{" "}
          <code>psql</code> windows, run the transfer without <code>BEGIN</code> in window 1, and kill it from window 2 with{" "}
          <code>SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE …</code> between the updates.
        </p>
        <p>
          Optional extras: Gate Smashers DBMS (Hindi), the transaction lectures at the start of the concurrency section (about Lec
          87–89, by title: "Transactions", "ACID properties", "Transaction states"), and the Postgres tutorial page "Transactions"
          (section 3.4).
        </p>
      </Callout>

      <Recap
        items={[
          <>A transaction is BEGIN … COMMIT/ROLLBACK: all its statements take effect together or not at all.</>,
          <>Autocommit turns each statement into its own transaction: two UPDATEs without BEGIN can be split by a crash.</>,
          <>After any error, the transaction is failed: COMMIT turns into ROLLBACK.</>,
          <>A = all or nothing, C = declared rules hold (plus your code), I = concurrent work doesn't collide, D = committed survives a crash.</>,
          <>States: active → partially committed → committed; active/partially committed → failed → aborted.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain all four ACID letters using the Asha → Ravi transfer, each with the failure it prevents.</>,
          <>You ran the crash lab and saw total 700 without BEGIN and 1200 with it.</>,
          <>You can draw the five transaction states and place the ₹1500 overdraft attempt on them.</>,
          <>You can say what psql prints for COMMIT after an error, and why.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 2: Schedules and serializability                             */
/* ------------------------------------------------------------------ */

const S1_ROWS = [
  [1, "R(A) = 1000", "", 1000, 200],
  [2, "W(A) = 500", "", 500, 200],
  [3, "", "R(A) = 500", 500, 200],
  [4, "", "W(A) = 550", 550, 200],
  [5, "R(B) = 200", "", 550, 200],
  [6, "W(B) = 700", "", 550, 700],
  [7, "", "R(B) = 700", 550, 700],
  [8, "", "W(B) = 770", 550, 770],
];

const S2PL = `T1: lock-X(A)
T1: R(A) = 1000, W(A) = 500
T2: lock-X(A)                  -- T1 holds A: T2 waits
T1: lock-X(B)                  -- lock point: T1 has every lock it needs
T1: R(B) = 200, W(B) = 700
T1: COMMIT, then unlock(A), unlock(B)
T2: gets A: R(A) = 500, W(A) = 550
T2: lock-X(B), R(B) = 700, W(B) = 770
T2: COMMIT, then unlock(A), unlock(B)`;

const LOCK_HEAD = ["item", "held by", "mode", "waiting"];

function SchedulesBody() {
  return (
    <>
      <Scenario
        title="Month-end: the transfer meets the interest job"
        cast={[
          ["A", "Asha's balance, starts at 1000"],
          ["B", "Ravi's balance, starts at 200"],
          ["T1 · transfer", "moves ₹500 from A to B: R(A) W(A) R(B) W(B)"],
          ["T2 · interest", "adds 10% to every balance: R(A) W(A) R(B) W(B)"],
          ["T3 · refund", "moves ₹100 from B back to A (used for the deadlock)"],
        ]}
      >
        <p>
          At midnight the bank's interest job T2 runs while Asha's transfer T1 is still in flight. The database interleaves their
          reads and writes to keep the CPU busy. Some interleavings give a correct answer, some lose money. This lesson gives you
          the tools to tell them apart by hand (precedence graphs, the classic GATE question) and shows the two ways real engines
          prevent the bad ones: locking (2PL) and timestamps.
        </p>
      </Scenario>
      <p>
        Notation: <code>R1(A)</code> means "T1 reads A", <code>W2(B)</code> means "T2 writes B". Run alone, one after the other, both
        orders keep the bank correct, and the total is ₹1320 either way:
      </p>
      <Table
        head={["Serial order", "A after", "B after", "Total"]}
        rows={[
          ["T1 then T2", "1000 → 500 → 550", "200 → 700 → 770", "1320"],
          ["T2 then T1", "1000 → 1100 → 600", "200 → 220 → 720", "1320"],
        ]}
      />

      <h2>Schedules: serial and concurrent</h2>
      <p>
        A <strong>schedule</strong> is the order in which the operations of several transactions actually run. A{" "}
        <strong>serial</strong> schedule runs one transaction completely, then the next: always correct, but nothing overlaps, so a
        slow transaction stalls everyone. A <strong>concurrent</strong> schedule interleaves them. The goal of concurrency control is to
        allow only concurrent schedules that give the same result as <em>some</em> serial order. Those are called{" "}
        <strong>serializable</strong>.
      </p>
      <p>Here is schedule S1. Step through it and watch A and B.</p>
      <Stepper>
        {S1_ROWS.map((r, i) => (
          <Step
            key={i}
            caption={
              i === 2 ? (
                <>T2 reads A <b>after</b> T1 wrote it: T2 sees 500, the post-transfer value.</>
              ) : i === 7 ? (
                <>Final state A = 550, B = 770: exactly the result of serial <b>T1 then T2</b>. S1 is serializable.</>
              ) : (
                <>Step {r[0]}: {r[1] ? <>T1 does <code>{r[1]}</code></> : <>T2 does <code>{r[2]}</code></>}.</>
              )
            }
          >
            <Rows head={["step", "T1 · transfer", "T2 · interest", "A", "B"]} rows={S1_ROWS} hl={[i + 1]} dim={S1_ROWS.map((_, k) => k + 1).filter((k) => k > i + 1)} />
          </Step>
        ))}
      </Stepper>

      <h2>Conflicts: which pairs of operations matter</h2>
      <p>
        Two operations <strong>conflict</strong> if they belong to different transactions, touch the same item, and at least one is a
        write. Swapping two conflicting operations can change the result; swapping non-conflicting ones never can.
      </p>
      <Table
        head={["Pair on the same item", "Conflict?", "Why it matters (our example)"]}
        rows={[
          ["R1(A), R2(A)", "✗", "two reads of 1000 give 1000 in any order"],
          ["R1(A), W2(A)", "✓  RW", "T1 reads 1000 or 1100 depending on who goes first"],
          ["W1(A), R2(A)", "✓  WR", "T2 computes interest on 1000 or on 500"],
          ["W1(A), W2(A)", "✓  WW", "the last writer's value is what stays"],
          ["W1(A), W2(B)", "✗", "different items: never a conflict"],
        ]}
      />

      <h2>Conflict serializability and the precedence graph</h2>
      <p>
        A schedule is <strong>conflict serializable</strong> if you can turn it into a serial schedule by swapping adjacent
        non-conflicting operations. The quick test is the <strong>precedence graph</strong>:
      </p>
      <Points>
        <li>one node per transaction;</li>
        <li>
          for every conflicting pair where Ti's operation comes first, draw an edge <code>Ti → Tj</code>;
        </li>
        <li>
          <strong>no cycle</strong> = conflict serializable, and any topological order of the graph is an equivalent serial order;{" "}
          <strong>a cycle</strong> = not conflict serializable.
        </li>
      </Points>
      <p>
        S1's conflicts: W1(A) before R2(A) and W2(A); W1(B) before R2(B) and W2(B). Every edge points T1 → T2. (Swap R1(B) W1(B) up
        past R2(A) W2(A): they touch different items, so it's allowed, and you get the serial schedule T1 T2.)
      </p>
      <Flow
        caption={<>S1's precedence graph. One direction only, no cycle: S1 is equivalent to T1 → T2, and its result (550, 770) matches.</>}
        chart={`flowchart LR
  T1(("T1<br/>transfer")) -- "A: W1(A) before R2(A), W2(A)" --> T2(("T2<br/>interest"))
  T1 -- "B: W1(B) before R2(B), W2(B)" --> T2`}
      />
      <p>Now schedule S2: T2 handles Ravi's account before T1 gets to it.</p>
      <Rows
        title="Schedule S2"
        head={["step", "T1 · transfer", "T2 · interest", "A", "B"]}
        rows={[
          [1, "R(A) = 1000", "", 1000, 200],
          [2, "W(A) = 500", "", 500, 200],
          [3, "", "R(A) = 500", 500, 200],
          [4, "", "W(A) = 550", 550, 200],
          [5, "", "R(B) = 200", 550, 200],
          [6, "", "W(B) = 220", 550, 220],
          [7, "R(B) = 220", "", 550, 220],
          [8, "W(B) = 720", "", 550, 720],
        ]}
        hl={[3, 7]}
        note="Final A = 550, B = 720, total 1270. Neither serial order gives that (they give 550/770 or 600/720, both totalling 1320). ₹50 of interest has disappeared."
      />
      <Flow
        caption={<>S2's precedence graph has a cycle: on A, T1 must come before T2; on B, T2 must come before T1. No serial order satisfies both, so S2 is not conflict serializable, and the lost ₹50 is the symptom.</>}
        chart={`flowchart LR
  T1(("T1<br/>transfer")) -- "A: W1(A) before R2(A)" --> T2(("T2<br/>interest"))
  T2 -- "B: W2(B) before R1(B)" --> T1`}
      />
      <Callout kind="tip" title="Exam method in 4 lines">
        <p>
          (1) List operations in order. (2) For each item, scan for RW, WR, WW pairs across transactions and draw Ti → Tj. (3) Look for a
          cycle. (4) No cycle: write the topological order as the equivalent serial schedule. With 3+ transactions, there may be
          several valid orders; any one is a correct answer.
        </p>
      </Callout>

      <h3>View serializability</h3>
      <p>
        Conflict serializability is strict: some schedules give a correct result yet fail the graph test. <strong>View
        serializability</strong> is the looser rule. It only asks whether every transaction <em>sees</em> the same values and the
        database <em>ends</em> with the same values as in some serial order.
      </p>
      <p>Two schedules are <strong>view equivalent</strong> when, for every item, these three facts match:</p>
      <Points>
        <li><strong>Initial read:</strong> the same transaction reads the item's starting value.</li>
        <li><strong>Reads-from:</strong> every read sees the value written by the same transaction (or the starting value) in both.</li>
        <li><strong>Final write:</strong> the same transaction writes the item last.</li>
      </Points>
      <p>
        Worked example with three transactions on Asha's balance A: <code>S = R1(A) W2(A) W1(A) W3(A)</code>. T2 and T3 write A
        without reading it first. Such a write is a <strong>blind write</strong> (think of a reset job that sets A to a fixed value).
        The method:
      </p>
      <Rows
        title="Checking S = R1(A) W2(A) W1(A) W3(A) step by step"
        head={["step", "question", "answer for S", "what it forces in a serial order"]}
        rows={[
          [1, "who reads A's starting value?", "T1 (R1(A) comes before every write)", "T1 before T2 and T3, since both write A"],
          [2, "every other read: whose write does it see?", "there are no other reads", "nothing more"],
          [3, "who writes A last?", "T3", "T3 last"],
          [4, "which serial orders obey 1 and 3?", "only T1, T2, T3", "check it"],
          [5, "check T1 T2 T3: same three facts?", "T1 reads the start value ✓, T3 writes last ✓", "view equivalent to T1 → T2 → T3"],
        ]}
        hl={[5]}
      />
      <p>
        So S is view serializable. Yet its precedence graph has R1(A) before W2(A) (T1 → T2) and W2(A) before W1(A) (T2 → T1): a
        cycle, so S is <em>not</em> conflict serializable. T3's final blind write hides whatever T1 and T2 wrote, which is why the
        order between them doesn't matter.
      </p>
      <Callout kind="tip" title="Exam shortcuts">
        <p>
          Every conflict-serializable schedule is view serializable. If a schedule fails the conflict test <em>and has no blind
          write</em>, it is not view serializable either, so you can stop. Only when it fails the conflict test and has a blind write
          do you need the three-fact check above. In general, testing view serializability is NP-complete, which is why real systems
          use the conflict rule.
        </p>
      </Callout>

      <h2>Recoverable, cascadeless, strict</h2>
      <p>
        Serializability is about the result when everyone commits. Now suppose T1 <strong>aborts</strong>. In schedule S3 below, T2
        reads A after T1 wrote it but before T1 committed: a <strong>dirty read</strong>.
      </p>
      <Rows
        title="Schedule S3: T2 reads T1's uncommitted write"
        head={["step", "T1 · transfer", "T2 · interest"]}
        rows={[
          [1, "W(A) = 500", ""],
          [2, "", "R(A) = 500  (dirty)"],
          [3, "", "W(A) = 550"],
          [4, "", "COMMIT"],
          [5, "ABORT", ""],
        ]}
        hl={[2, 4]}
        note="T1 aborts, so A should go back to 1000, but T2 has already committed interest computed on 500. Committed work can't be undone: S3 is unrecoverable."
      />
      <Table
        head={["Class", "Rule", "S3 under the rule"]}
        rows={[
          ["Recoverable", "if T2 reads from T1, T2 commits only after T1 commits", "T2 must wait at step 4; when T1 aborts, T2 is aborted too"],
          ["Cascadeless", "read only committed data (no dirty reads)", "T2 can't read A at step 2 until T1 commits or aborts"],
          ["Strict", "no read or write of an item until its last writer commits or aborts", "T2 can't read or write A until T1 ends; undo is just 'restore the old value'; what real engines do"],
        ]}
      />
      <Deep title="A cascading abort, step by step">
      <p>
        Recoverable schedules can still suffer <strong>cascading aborts</strong>: one abort drags down everyone who read its dirty
        data, and everyone who read theirs. Schedule S4 adds T4, the monthly-statement job, which reads A after T2:
      </p>
      <Rows
        title="Schedule S4: a chain of dirty reads"
        head={["step", "T1 · transfer", "T2 · interest", "T4 · statement"]}
        rows={[
          [1, "W(A) = 500", "", ""],
          [2, "", "R(A) = 500  (dirty, from T1)", ""],
          [3, "", "W(A) = 550", ""],
          [4, "", "", "R(A) = 550  (dirty, from T2)"],
          [5, "ABORT", "must abort", "must abort"],
        ]}
        hl={[5]}
        note="Nobody has committed yet, so S4 is still recoverable: T2 and T4 can be rolled back. But T1's abort forces T2 (which read T1's write) and T4 (which read T2's) to abort too."
      />
      <Flow
        caption={<>A cascading abort. T1 aborts; T2 read T1's dirty A; a statement job T4 read T2's dirty value. All three roll back, and all their work is wasted. Cascadeless schedules make this impossible.</>}
        chart={`flowchart LR
  T1["T1 transfer<br/>W(A) = 500 · ABORT"] -- "T2 read dirty A" --> T2["T2 interest<br/>must abort"]
  T2 -- "T4 read dirty A = 550" --> T4["T4 monthly statement<br/>must abort"]`}
      />
      </Deep>
      <Callout kind="rule" title="The hierarchy">
        <p>
          strict ⊂ cascadeless ⊂ recoverable. Every strict schedule is cascadeless, and every cascadeless schedule is recoverable.
          Serializability is a separate axis: a schedule can be serializable and unrecoverable (S3 with T1 committing would be
          serializable).
        </p>
      </Callout>

      <h2>Two-phase locking (2PL)</h2>
      <p>
        Locking makes transactions wait instead of interleave badly. A <strong>shared lock (S)</strong> lets you read; an{" "}
        <strong>exclusive lock (X)</strong> lets you write. Many transactions can share S, but X excludes everyone else.
      </p>
      <Table head={["Held \\ Requested", "S (read)", "X (write)"]} rows={[["S", "✓", "✗"], ["X", "✗", "✗"]]} />
      <p>
        Locks alone don't guarantee serializability: if T1 unlocks A and later locks B, T2 can slip in between. The{" "}
        <strong>two-phase locking</strong> rule fixes that: every transaction has a <strong>growing phase</strong> (it may acquire
        locks, never release) followed by a <strong>shrinking phase</strong> (it may release, never acquire). The moment it holds its
        last new lock is its <strong>lock point</strong>. 2PL guarantees conflict serializability: transactions are equivalent to the
        serial order of their lock points.
      </p>
      <Stepper code="s2pl" after={<Code id="s2pl" file="strict_2pl.txt" code={S2PL} />}>
        <Step line={1} caption={<>T1 locks Asha's balance A in X mode. Growing phase.</>}>
          <Rows head={LOCK_HEAD} rows={[["A", "T1", "X", ""]]} />
        </Step>
        <Step line={2} caption={<>T1 debits A: 1000 → 500.</>}>
          <Rows head={LOCK_HEAD} rows={[["A", "T1", "X", ""]]} hl={[1]} />
        </Step>
        <Step line={3} caption={<>T2 wants A for the interest. X conflicts with X, so T2 <b>waits</b>. It cannot read the uncommitted 500.</>}>
          <Rows head={LOCK_HEAD} rows={[["A", "T1", "X", "T2 (X)"]]} hl={[1]} />
        </Step>
        <Step line={4} caption={<>T1 locks B. This is T1's <b>lock point</b>: it now holds everything it needs. Basic 2PL would allow T1 to unlock A right here.</>}>
          <Rows head={LOCK_HEAD} rows={[["A", "T1", "X", "T2 (X)"], ["B", "T1", "X", ""]]} hl={[2]} />
        </Step>
        <Step line={5} caption={<>T1 credits B: 200 → 700.</>}>
          <Rows head={LOCK_HEAD} rows={[["A", "T1", "X", "T2 (X)"], ["B", "T1", "X", ""]]} />
        </Step>
        <Step line={6} caption={<><b>Strict 2PL</b>: T1 releases its X locks only after COMMIT. The shrinking phase happens all at once.</>}>
          <Rows head={LOCK_HEAD} rows={[["A", "—", "", "T2 (X)"], ["B", "—", "", ""]]} />
        </Step>
        <Step line={7} caption={<>T2 finally gets A and reads the <b>committed</b> 500. Interest: 550.</>}>
          <Rows head={LOCK_HEAD} rows={[["A", "T2", "X", ""]]} hl={[1]} />
        </Step>
        <Step line={8} caption={<>T2 locks B, reads 700, writes 770.</>}>
          <Rows head={LOCK_HEAD} rows={[["A", "T2", "X", ""], ["B", "T2", "X", ""]]} hl={[2]} />
        </Step>
        <Step line={9} caption={<>T2 commits and unlocks. Final 550 / 770: serial order T1 → T2, the order of their lock points.</>}>
          <Rows head={LOCK_HEAD} rows={[["A", "—", "", ""], ["B", "—", "", ""]]} />
        </Step>
      </Stepper>
      <Table
        head={["Variant", "Rule", "Serializable", "Cascadeless", "Deadlock-free"]}
        rows={[
          ["Basic 2PL", "growing then shrinking; may unlock before commit", "✓", "✗ (T2 could read A after T1's early unlock)", "✗"],
          ["Strict 2PL", "hold X locks until commit/abort", "✓", "✓", "✗"],
          ["Rigorous 2PL", "hold all locks (S and X) until commit/abort", "✓ (in commit order)", "✓", "✗"],
          ["Conservative 2PL", "take every lock before starting", "✓", "depends", "✓ (but you must know all items up front)"],
        ]}
      />
      <h3>Lock granularity: intention locks</h3>
      <p>
        So far each lock covered one row. The interest job T2 touches <em>every</em> row, so locking a million rows one by one is
        slow. It would rather lock the whole <code>accounts</code> table once. But then how does it know, without checking every
        row, that T1 already holds an X lock on Asha's row? Databases lock a <strong>hierarchy</strong>: table, then page, then
        row, and leave a note on every level above a real lock.
      </p>
      <p>
        That note is an <strong>intention lock</strong>. Before T1 X-locks row 1, it takes <strong>IX</strong> ("intend to
        write something below") on the table and on page 0. A reader takes <strong>IS</strong> ("intend to read something
        below"). <strong>SIX</strong> means "S on this whole node, plus IX: I read all of it and will update some of it", which
        is exactly what the interest job does.
      </p>
      <Flow
        caption={<>T1 updates Asha's row: IX on the table, IX on page 0, X on row 1. T3 reads Ravi's row: IS, IS, S on row 2. The interest job asks for S on the whole table and must wait, because S conflicts with T1's IX: one check at the top instead of a million.</>}
        chart={`flowchart TD
  TB["table accounts<br/>T1: IX · T3: IS · interest job wants S: waits"] --> P0["page 0<br/>T1: IX · T3: IS"]
  TB --> P1["page 1<br/>(no locks)"]
  P0 --> R1["row 1 · Asha<br/>T1: X"]
  P0 --> R2["row 2 · Ravi<br/>T3: S"]`}
      />
      <Table
        head={["Held \\ Requested", "IS", "IX", "S", "SIX", "X"]}
        rows={[
          ["IS", "✓", "✓", "✓", "✓", "✗"],
          ["IX", "✓", "✓", "✗", "✗", "✗"],
          ["S", "✓", "✗", "✓", "✗", "✗"],
          ["SIX", "✓", "✗", "✗", "✗", "✗"],
          ["X", "✗", "✗", "✗", "✗", "✗"],
        ]}
      />
      <p>
        Read a row of the matrix as "someone holds this; may I get that?". Two intention locks never conflict with each other: IX
        and IX only say both will write <em>somewhere</em> below, and the real conflict, if any, is found at the row. The rules:
        lock from the top down (IS or IX on the parent before S or X on the child), and release from the bottom up.
      </p>
      <Deep title="Where you meet these in MySQL / InnoDB">
        <p>
          Per the MySQL 8 manual, InnoDB uses exactly this scheme with two levels. A <code>SELECT … FOR SHARE</code> first takes IS on
          the table, a <code>FOR UPDATE</code> or an UPDATE takes IX, and then each row gets a record lock. Its{" "}
          <strong>next-key lock</strong> (from the <a href="#/dbms/isolation">isolation lesson</a>) is a row-level lock on an index
          record plus the gap before it. The table-level IS/IX locks only block whole-table locks such as{" "}
          <code>LOCK TABLES … WRITE</code>; row-level conflicts are settled by the record and gap locks. Postgres has the same idea
          in its table lock modes: an UPDATE takes ROW EXCLUSIVE on the table, which conflicts with a <code>LOCK TABLE … IN SHARE
          MODE</code>.
        </p>
      </Deep>
      <h3>Locking rows that don't exist yet</h3>
      <p>
        Row locks have a gap: a <strong>phantom</strong>. If T1 counts "accounts with balance ≥ 100" and locks the 2 rows it found,
        nothing stops T2 from inserting a third matching row, so T1's count is wrong under 2PL. The textbook fix is a{" "}
        <strong>predicate lock</strong>: lock the <em>condition</em> <code>balance &gt;= 100</code> itself, so any insert or update
        that would match it must wait. Checking whether two arbitrary conditions overlap is expensive, so real engines lock
        something cheaper that covers the condition: a range of an index. InnoDB's next-key (gap) locks do that, and Postgres's
        SERIALIZABLE records which index pages a query read (its "SIREAD" locks) and uses them to spot conflicting inserts.
      </p>
      <Callout kind="modern" title="What real databases use">
        <p>
          Writes in Postgres and InnoDB behave like strict 2PL: a row you UPDATE stays X-locked until your transaction ends. Reads are
          different: they use MVCC snapshots instead of S locks (from the ACID lesson: a write creates a new row version, and a reader
          picks the version that had committed when its snapshot was taken; the <a href="#/dbms/isolation">next lesson</a> uses
          it and <a href="#/dbms/acid-internals">How ACID is implemented</a> opens it up), so readers never wait for writers. SQL Server in
          its default mode and Postgres's <code>SELECT … FOR SHARE</code> are the places you see classic S locks.
        </p>
      </Callout>

      <h2>Deadlock: 2PL's weak spot</h2>
      <p>
        T1 sends ₹500 Asha → Ravi (locks A, then B). At the same time T3 refunds ₹100 Ravi → Asha (locks B, then A). Each holds what
        the other needs. We ran exactly that in two psql sessions, starting from a fresh <code>accounts.sql</code>:
      </p>
      <Code
        id="deadlock"
        file="psql (session B = T3)"
        lang="sql"
        code={`BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 2;  -- T3 locks Ravi
UPDATE accounts SET balance = balance + 100 WHERE id = 1;  -- wants Asha: held by T1`}
        output={`ERROR:  deadlock detected
DETAIL:  Process 90826 waits for ShareLock on transaction 12452; blocked by process 90827.
Process 90827 waits for ShareLock on transaction 12455; blocked by process 90826.
HINT:  See server log for query details.
CONTEXT:  while updating tuple (0,1) in relation "accounts"`}
        outputKind="runtime"
        note="Real output. Session A (T1) had locked Asha and then asked for Ravi. After deadlock_timeout (1 s) Postgres found the cycle and aborted T3; T1 then finished, leaving Asha 500, Ravi 700."
      />
      <Flow
        caption={<>The <strong>wait-for graph</strong>: an edge Ti → Tj means Ti waits for a lock Tj holds. A cycle is a deadlock. Detection = build this graph and look for cycles, then abort one transaction in the cycle (the victim).</>}
        chart={`flowchart LR
  T1(("T1 transfer<br/>holds A")) -- "waits for B" --> T3(("T3 refund<br/>holds B"))
  T3 -- "waits for A" --> T1`}
      />
      <p>Two families of fixes:</p>
      <Points>
        <li>
          <strong>Detection</strong>: let deadlocks happen, find cycles, abort a victim. Postgres checks after a lock wait exceeds{" "}
          <code>deadlock_timeout</code> (default 1 s); InnoDB checks immediately (per the MySQL 8 manual). The app must retry the victim.
        </li>
        <li>
          <strong>Prevention</strong>: never let a cycle form. Simplest in application code: always lock rows in the same order (for
          example, lower account id first). With that rule, T3 would lock A before B and simply wait behind T1.
        </li>
      </Points>
      <h3>Wait-die and wound-wait</h3>
      <p>
        Textbook prevention uses transaction <strong>timestamps</strong>: older transactions (smaller timestamp) get priority. Give
        T1 timestamp 5 (started first) and T3 timestamp 10.
      </p>
      <Table
        head={["Situation", "Wait-die (non-preemptive)", "Wound-wait (preemptive)"]}
        rows={[
          ["Older T1 (ts 5) wants B, held by younger T3 (ts 10)", "T1 waits", "T1 wounds T3: T3 is aborted, T1 gets B"],
          ["Younger T3 (ts 10) wants A, held by older T1 (ts 5)", "T3 dies: aborted, restarted", "T3 waits"],
          ["Rule of thumb", "only old waits for young", "only young waits for old"],
        ]}
      />
      <Flow
        caption={<>The decision both schemes make when Ti requests a lock held by Tj. Waits only ever go one direction by age, so no cycle can form.</>}
        chart={`flowchart TD
  R["Ti requests a lock held by Tj"] --> Q{"Is Ti older?<br/>ts(Ti) < ts(Tj)"}
  Q -- "yes · wait-die" --> W1["Ti waits"]
  Q -- "no · wait-die" --> D1["Ti dies<br/>restarts with the same ts"]
  Q -- "yes · wound-wait" --> K1["Tj is wounded<br/>aborted, restarts"]
  Q -- "no · wound-wait" --> W2["Ti waits"]`}
      />
      <Callout kind="trap" title="Restart with the SAME timestamp">
        <p>
          A restarted transaction keeps its original timestamp. Over time it becomes the oldest one around and stops being killed.
          Give it a new timestamp and it could be aborted forever: <strong>starvation</strong>.
        </p>
      </Callout>

      <h2>Timestamp ordering (brief)</h2>
      <p>
        A lock-free alternative: each transaction gets a timestamp at start, and the schedule must be equivalent to the serial order
        of timestamps. Each item X remembers <code>R-TS(X)</code> (largest timestamp that read it) and <code>W-TS(X)</code> (largest that
        wrote it).
      </p>
      <Table
        head={["T wants to…", "Abort T if…", "Otherwise"]}
        rows={[
          ["read X", "TS(T) < W-TS(X): a younger transaction already overwrote X", "read; R-TS(X) = max(R-TS(X), TS(T))"],
          ["write X", "TS(T) < R-TS(X): a younger transaction already read the old value", "check W-TS next"],
          ["write X", "TS(T) < W-TS(X): a younger transaction already wrote X", "write; W-TS(X) = TS(T)"],
        ]}
      />
      <Rows
        title="Worked example: T1 (ts 5) transfer, T2 (ts 10) interest, item A starts with R-TS = W-TS = 0"
        head={["step", "operation", "check", "result", "R-TS(A)", "W-TS(A)"]}
        rows={[
          [1, "R2(A)", "10 ≥ W-TS 0", "ok", 10, 0],
          [2, "R1(A)", "5 ≥ W-TS 0", "ok", 10, 0],
          [3, "W1(A)", "5 < R-TS 10", "abort T1, restart with a new ts", 10, 0],
          [4, "W2(A)", "10 ≥ 10 and 10 ≥ 0", "ok", 10, 10],
        ]}
        hl={[3]}
        note="T1 is 'too late': the younger T2 already read A, so in timestamp order T1's write should have come first. Timestamp ordering never deadlocks (nobody waits), but it can abort a lot under contention."
      />
      <Deep title="Thomas write rule">
      <p>
        <strong>Thomas write rule</strong>: in the third row of the rules table, instead of aborting, just <em>skip</em> the write. If a
        younger transaction already wrote X and nobody younger read the old value, the older write would be overwritten anyway in
        timestamp order, so it's obsolete. Example: T2 (ts 10) blindly writes B, then T1 (ts 5) writes B. Basic TO aborts T1; Thomas
        ignores T1's write and lets T1 continue. This allows some view-serializable schedules that are not conflict serializable.
      </p>

      </Deep>

      <h2>Predict the answer</h2>
      <Trap n={1} title="Three transactions" tag="precedence graph" q="Schedule: R1(A) R2(B) W1(B) R3(A) W2(A) W3(B). Conflict serializable? If yes, give the order.">
        <p>
          Edges: R2(B) before W1(B) → <strong>T2 → T1</strong>. R1(A) before W2(A) → <strong>T1 → T2</strong>. That's already a cycle T1 ⇄ T2:{" "}
          <strong>not conflict serializable</strong>. (The other edges: R3(A) → W2(A) gives T3 → T2, R2(B) → W3(B) gives T2 → T3, and
          W1(B) → W3(B) gives T1 → T3; one cycle is enough.)
        </p>
      </Trap>
      <Trap n={2} title="Three transactions, no cycle" tag="precedence graph" q="Schedule: R1(A) R2(B) W1(A) R3(A) W2(B) W3(B). Conflict serializable? If yes, give every valid serial order.">
        <p>
          On A: W1(A) before R3(A) → <strong>T1 → T3</strong> (R1(A) and R3(A) are both reads: no edge). On B: R2(B) and W2(B) before
          W3(B) → <strong>T2 → T3</strong>. No edge between T1 and T2, and no cycle: <strong>conflict serializable</strong>. T3 must come
          last; T1 and T2 can go in either order, so both <strong>T1, T2, T3</strong> and <strong>T2, T1, T3</strong> are correct answers.
        </p>
      </Trap>
      <Trap n={3} title="Recoverable?" tag="recoverability" q="W1(A) R2(A) W2(B) C1 C2. Recoverable? Cascadeless?">
        <p>
          <strong>Recoverable</strong>: T2 read from T1 and committed after T1 (C1 before C2). <strong>Not cascadeless</strong>: R2(A) is a
          dirty read of T1's uncommitted write; if T1 had aborted, T2 would have had to abort too.
        </p>
      </Trap>
      <Trap n={4} title="Wound-wait" tag="deadlock" q="Wound-wait. T7 (ts 7) holds row X. T4 (ts 4) requests X. Then T9 (ts 9) requests X. What happens to each?">
        <p>
          T4 is older than T7, so T4 <strong>wounds</strong> T7: T7 is aborted and restarts with ts 7, T4 gets X. T9 is younger than the
          holder T4, so T9 <strong>waits</strong>.
        </p>
      </Trap>

      <h2>Your turn: a small problem set</h2>
      <Exercise
        title="Precedence graph"
        hint="Item A only. List every pair of operations from different transactions where at least one is a write."
        solution={
          <>
            <p>
              Conflicting pairs, in schedule order: R3(A) before W1(A) → <strong>T3 → T1</strong>; R3(A) before W2(A) →{" "}
              <strong>T3 → T2</strong>; R1(A) before W2(A), W1(A) before R2(A), W1(A) before W2(A) → <strong>T1 → T2</strong>.
              R3(A), R1(A) are two reads: no edge.
            </p>
            <p>
              No cycle, so the schedule is <strong>conflict serializable</strong>. The only topological order is{" "}
              <strong>T3, T1, T2</strong>: T3 has no incoming edge, then T1, then T2.
            </p>
          </>
        }
      >
        <p>
          <code>S = R3(A) R1(A) W1(A) R2(A) W2(A)</code>. Draw the precedence graph. Is S conflict serializable? If yes, give every
          equivalent serial order.
        </p>
      </Exercise>
      <Exercise
        title="Wait-die vs wound-wait"
        solution={
          <Table
            head={["Request", "Wait-die", "Wound-wait"]}
            rows={[
              ["T2 (ts 2) asks for X held by T5 (ts 5)", "T2 is older: T2 waits", "T2 is older: T2 wounds T5 (T5 aborts, restarts with ts 5); T2 gets X"],
              ["then T8 (ts 8) asks for X", "holder is still T5; T8 is younger: T8 dies (restarts with ts 8)", "holder is now T2; T8 is younger: T8 waits"],
            ]}
          />
        }
      >
        <p>
          T5 (timestamp 5) holds an X lock on item X. Then T2 (timestamp 2) requests X, and after that T8 (timestamp 8) requests X.
          What happens to each request under wait-die, and under wound-wait?
        </p>
      </Exercise>
      <Exercise
        title="View serializable?"
        hint="Run the three-fact check: who reads X's starting value, and who writes X last?"
        solution={
          <p>
            T1 reads X's starting value, so in a serial order T1 must come <em>before</em> T2 (T2 writes X). T1 also writes X last,
            so T1 must come <em>after</em> T2. Both can't hold: <strong>not view serializable</strong> (and so not conflict
            serializable either). W2(X) is a blind write, so the shortcut alone couldn't settle it; the three-fact check did. In the
            worked example a later blind write by T3 hid T2's write; here nothing does.
          </p>
        }
      >
        <p>
          <code>S = R1(X) W2(X) W1(X)</code>. Is S view serializable? Use the method from the worked example.
        </p>
      </Exercise>
      <Exercise
        title="Count the schedules"
        hint="A schedule keeps each transaction's own operations in order, so you only choose which positions belong to which transaction."
        solution={
          <>
            <p>
              (a) Choose which 3 of the 5 positions are T1's: 5! / (3! · 2!) = 120 / 12 = <strong>10</strong>.
            </p>
            <p>
              (b) 7 positions split 3 + 2 + 2: 7! / (3! · 2! · 2!) = 5040 / 24 = <strong>210</strong>.
            </p>
            <p>
              (c) A serial schedule is just an order of whole transactions: 3! = <strong>6</strong>. So 204 of the 210 are
              concurrent schedules, and the precedence graph tells you which of those are safe.
            </p>
          </>
        }
      >
        <p>
          T1 has 3 operations, T2 has 2, T3 has 2. (a) How many different schedules of T1 and T2 alone are there? (b) Of all three?
          (c) How many of the schedules in (b) are serial?
        </p>
      </Exercise>
      <Exercise
        title="Could 2PL produce this schedule?"
        hint="For each schedule, ask: when must T1 give up its lock on A, and does T1 still need a new lock after that moment?"
        solution={
          <>
            <p>
              <strong>S1, basic 2PL: yes.</strong> T1 must unlock A before R2(A), and it still needs B later. That is fine if T1
              locks B <em>first</em>, so its growing phase ends before the unlock:
            </p>
            <Code
              id="ex-2pl"
              file="s1_with_basic_2pl.txt"
              code={`T1: lock-X(A), R1(A), W1(A)
T1: lock-X(B)        -- lock point: T1 has everything it needs
T1: unlock(A)        -- shrinking phase starts; no new locks for T1 now
T2: lock-X(A), R2(A), W2(A)
T1: R1(B), W1(B), unlock(B), COMMIT
T2: unlock(A), COMMIT`}
            />
            <p>
              <strong>S1, strict 2PL: no.</strong> Strict 2PL keeps T1's X lock on A until C1, but R2(A) comes before C1. (This is
              also why S1 is not cascadeless: T2 reads T1's uncommitted A.)
            </p>
            <p>
              <strong>S2: neither.</strong> R1(A) before W2(A) gives T1 → T2, and W2(B) before R1(B) gives T2 → T1. That is a
              cycle, so S2 is not conflict serializable, and 2PL only ever produces conflict-serializable schedules. In lock terms:
              T1 must release A before W2(A), yet it needs a new lock on B after W2(B).
            </p>
          </>
        }
      >
        <p>For each schedule, say whether basic 2PL could produce it, and whether strict 2PL could. Ci means Ti commits.</p>
        <Points>
          <li><code>S1 = R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) C1 C2</code></li>
          <li><code>S2 = R1(A) W2(A) W2(B) C2 R1(B) C1</code></li>
        </Points>
      </Exercise>
      <Exercise
        title="Timestamp ordering with a reject"
        hint="Use the three rules in the table above. Keep a small table of R-TS and W-TS for A and B, and update it after every allowed step."
        solution={
          <>
            <Rows
              head={["step", "operation", "check", "result", "R-TS(A)", "W-TS(A)", "R-TS(B)", "W-TS(B)"]}
              rows={[
                [1, "R1(A)", "5 ≥ W-TS(A) 0", "ok", 5, 0, 0, 0],
                [2, "W1(A)", "5 ≥ R-TS 5 and 5 ≥ W-TS 0", "ok, A = 600", 5, 5, 0, 0],
                [3, "R2(B)", "8 ≥ W-TS(B) 0", "ok", 5, 5, 8, 0],
                [4, "W2(B)", "8 ≥ R-TS 8 and 8 ≥ W-TS 0", "ok", 5, 5, 8, 8],
                [5, "R1(B)", "5 < W-TS(B) 8", "reject: abort T1", 5, 5, 8, 8],
              ]}
              hl={[5]}
            />
            <p>
              <strong>Why the reject:</strong> in timestamp order T1 (5) comes before T2 (8), so T1 should have read B{" "}
              <em>before</em> T2 wrote it. The value now on B comes from T1's "future", so T1 is too late.
            </p>
            <p>
              <strong>Rollback:</strong> T1's write at step 2 is undone, so A goes back to 1000. T1 restarts with a new, larger
              timestamp, 9.
            </p>
            <p>
              <strong>The rerun passes.</strong> R1(A): 9 ≥ W-TS(A). W1(A): 9 ≥ R-TS(A) and 9 ≥ W-TS(A). R1(B): 9 ≥ W-TS(B) 8. Whether
              W-TS(A) went back to 0 or stayed at 5 after the rollback doesn't matter here: 9 is bigger than both.
            </p>
          </>
        }
      >
        <p>
          Basic timestamp ordering. TS(T1) = 5, TS(T2) = 8. A = 1000 and B = 200, and every R-TS and W-TS starts at 0. The schedule
          is <code>R1(A) W1(A) R2(B) W2(B) R1(B)</code>, where W1(A) sets A to 600.
        </p>
        <p>
          Trace R-TS and W-TS step by step. Which step is rejected, and why? What happens to A when T1 rolls back? T1 restarts with
          timestamp 9 and runs <code>R1(A) W1(A) R1(B)</code> again: does it pass?
        </p>
      </Exercise>
      <Exercise
        title="Recoverable, cascadeless or strict?"
        hint="Recoverable looks at commit order after a read-from. Cascadeless looks only at reads. Strict looks at reads and writes."
        solution={
          <Table
            head={["schedule", "recoverable?", "cascadeless?", "strict?"]}
            rows={[
              ["S1 = W1(A) R2(A) C2 C1", "✗ T2 read from T1 but committed first", "✗", "✗"],
              ["S2 = W1(A) R2(A) C1 C2", "✓ T2 commits after T1", "✗ R2(A) is a dirty read", "✗"],
              ["S3 = W1(A) W2(A) C1 C2", "✓ no reads at all", "✓ no reads, so no dirty reads", "✗ W2(A) overwrites A before T1 ends"],
            ]}
          />
        }
      >
        <p>Classify each schedule. Remember: strict ⊂ cascadeless ⊂ recoverable.</p>
        <Points>
          <li><code>S1 = W1(A) R2(A) C2 C1</code></li>
          <li><code>S2 = W1(A) R2(A) C1 C2</code></li>
          <li><code>S3 = W1(A) W2(A) C1 C2</code></li>
        </Points>
      </Exercise>
      <Exercise
        title="Three transactions: view serializable?"
        hint="Do the three-fact check item by item: X first, then Y. Then test the one serial order those facts allow."
        solution={
          <>
            <Rows
              head={["step", "question", "answer for S", "what it forces in a serial order"]}
              rows={[
                [1, "who reads X's starting value?", "T1 (R1(X) is first)", "T1 before T2 and T3, which write X"],
                [2, "who reads Y's starting value?", "T3", "only T3 writes Y, so nothing new"],
                [3, "who writes X last?", "T3", "T3 last"],
                [4, "who writes Y last?", "T3", "nothing new"],
                [5, "serial orders allowed by 1 and 3", "only T1, T2, T3", "check it"],
                [6, "T1 T2 T3: same facts?", "T1 reads X's start ✓, T3 reads Y's start ✓, T3 writes X and Y last ✓", "view serializable"],
              ]}
              hl={[6]}
            />
            <p>
              <strong>Conflict serializable? No.</strong> R1(X) before W2(X) gives T1 → T2, and W2(X) before W1(X) gives T2 → T1: a
              cycle. W2(X) and W3(X) are blind writes, which is how a schedule can pass the view test and fail the conflict test.
            </p>
          </>
        }
      >
        <p>
          <code>S = R1(X) W2(X) R3(Y) W1(X) W3(X) W3(Y)</code>. Is S view serializable? If yes, give the serial order. Is it conflict
          serializable?
        </p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is a precedence graph and how do you use it?">
        <p>
          <strong>Definition:</strong> a directed graph with one node per transaction and an edge Ti → Tj for each conflicting pair (RW,
          WR, WW on the same item) where Ti's operation comes first. <strong>Mechanism:</strong> a cycle means no serial order can respect
          every conflict; no cycle means a topological sort gives an equivalent serial order. <strong>Trade-off:</strong> it tests
          conflict serializability, which is stricter than view serializability but checkable in linear time.{" "}
          <strong>Example:</strong> our S2 had T1 → T2 on A and T2 → T1 on B, and it lost ₹50 of interest.
        </p>
      </QA>
      <QA level="mid" q="2PL vs strict 2PL: why do databases use the strict version?">
        <p>
          Basic 2PL gives serializability but lets a transaction release X locks before it commits, so others can read uncommitted
          data, which brings cascading aborts and even unrecoverable schedules. Strict 2PL holds X locks until commit or abort, so
          nobody reads dirty data and undo is just restoring old values. Cost: locks are held longer, so more waiting. Postgres and
          InnoDB hold row write locks until the transaction ends.
        </p>
      </QA>
      <QA level="mid" q="Does 2PL prevent deadlock? How do databases handle it?">
        <p>
          No: our transfer and refund deadlocked under exactly these rules. Options: detection (wait-for graph, abort a victim;
          Postgres does this after <code>deadlock_timeout</code>, the error is SQLSTATE <code>40P01</code>), prevention (wait-die,
          wound-wait, conservative 2PL, or a global lock order in your code), or timeouts (<code>lock_timeout</code>). In practice:
          lock rows in a consistent order and retry on 40P01.
        </p>
      </QA>
      <QA level="adv" q="Wait-die vs wound-wait: which one aborts more?">
        <p>
          In wait-die, a young transaction that asks for an old one's lock dies, and can die repeatedly as it restarts and asks again.
          In wound-wait, a young one waits, and only gets wounded when an older one wants what it holds, so it usually aborts fewer
          times. Both keep the original timestamp on restart to prevent starvation, and both may abort transactions that would never
          have deadlocked (they are conservative).
        </p>
      </QA>
      <QA level="adv" q="What is the Thomas write rule?">
        <p>
          A tweak to timestamp ordering: when an older transaction tries to write an item that a younger one has already written (and
          no younger one has read it), ignore the write instead of aborting. The write is obsolete in timestamp order. It reduces
          aborts and admits some view-serializable but not conflict-serializable schedules (blind writes).
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          First the problem set above, on paper, before opening any answer. A day later, redo the precedence-graph and timestamp
          problems from a blank page. Then rerun the deadlock lab in two psql windows and read the server log.
        </p>
        <p>
          Optional extras: Gate Smashers DBMS (Hindi) Lec ~87–106, followed by title: schedules (serial vs concurrent), conflict
          serializability, precedence graph, view serializability, recoverable / cascadeless / strict schedules, cascading rollback,
          2PL, strict and rigorous 2PL, timestamp ordering, Thomas write rule, and the deadlock lectures (wait-die, wound-wait). For
          every schedule in the videos, draw the precedence graph <em>before</em> the teacher does. GateOverflow's past questions on
          the same topics, for more of the same.
        </p>
      </Callout>

      <Recap
        items={[
          <>Serializable = same result as some serial order. Conflicts are RW, WR, WW on the same item from different transactions.</>,
          <>Precedence graph: edge for each conflict in time order; cycle = not conflict serializable; topological order = the serial order.</>,
          <>strict ⊂ cascadeless ⊂ recoverable. Dirty reads cause cascading aborts.</>,
          <>2PL (growing then shrinking) guarantees serializability; strict 2PL also avoids cascades; none of them avoids deadlock.</>,
          <>Deadlocks: detect with a wait-for graph (Postgres, InnoDB) or prevent with lock ordering / wait-die / wound-wait.</>,
          <>Timestamp ordering aborts "late" operations instead of waiting; Thomas write rule skips obsolete writes.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Given a schedule of 2–3 transactions, you draw its precedence graph and give the equivalent serial order (or the cycle) in under 3 minutes.</>,
          <>You can classify a schedule as recoverable, cascadeless or strict, and show the cascading abort when it isn't cascadeless.</>,
          <>You can run the transfer through strict 2PL step by step, naming the lock point.</>,
          <>You reproduced the deadlock in two psql sessions and can solve a wait-die / wound-wait question with timestamps.</>,
          <>You can check a three-transaction schedule for view serializability with the three-fact method, and say which intention locks T1 takes to update one row.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 3: Isolation levels and anomalies                            */
/* ------------------------------------------------------------------ */

const DOCTORS_SQL = `DROP TABLE IF EXISTS doctors_on_call;   -- rerun to reset: both doctors back on call
CREATE TABLE doctors_on_call (
  name     text PRIMARY KEY,
  shift_id int  NOT NULL,
  on_call  bool NOT NULL
);
INSERT INTO doctors_on_call VALUES ('Meera', 1234, true), ('Arjun', 1234, true);
-- hospital rule: at least one doctor must stay on call for shift 1234`;

const TL = ["t", "Session A", "Session B"];

const RETRY_JAVA = `import java.sql.*;
import java.util.concurrent.ThreadLocalRandom;

public class GoOffCall {
    interface TxBody<T> { T run(Connection c) throws SQLException; }

    // Run body in a SERIALIZABLE transaction; on 40001 roll back and run it again.
    static <T> T serializable(Connection c, TxBody<T> body) throws SQLException, InterruptedException {
        c.setAutoCommit(false);
        c.setTransactionIsolation(Connection.TRANSACTION_SERIALIZABLE);
        for (int attempt = 1; ; attempt++) {
            try {
                T result = body.run(c);
                c.commit();                         // 40001 can also come from here
                return result;
            } catch (SQLException e) {
                c.rollback();
                boolean retryable = "40001".equals(e.getSQLState()) || "40P01".equals(e.getSQLState());
                if (!retryable || attempt == 5) throw e;
                Thread.sleep(ThreadLocalRandom.current().nextInt(10, 50) * attempt);  // back off, with jitter
            }
        }
    }

    // Meera asks to go off call. Allowed only if someone else stays on call.
    static boolean goOffCall(Connection c, String doctor) throws SQLException, InterruptedException {
        return serializable(c, conn -> {
            try (PreparedStatement count = conn.prepareStatement(
                    "SELECT count(*) FROM doctors_on_call WHERE shift_id = 1234 AND on_call")) {
                ResultSet rs = count.executeQuery();
                rs.next();
                if (rs.getInt(1) < 2) return false;     // the last doctor may not leave
            }
            try (PreparedStatement off = conn.prepareStatement(
                    "UPDATE doctors_on_call SET on_call = false WHERE name = ?")) {
                off.setString(1, doctor);
                off.executeUpdate();
            }
            return true;
        });
    }

    public static void main(String[] args) throws Exception {
        try (Connection c = DriverManager.getConnection("jdbc:postgresql://localhost/postgres")) {
            System.out.println("Meera off call: " + goOffCall(c, "Meera"));
        }
    }
}`;

// A beginner's MVCC: one row, two versions, two sessions. Used at the start of
// the isolation lesson's snapshot section and again to open "How ACID is implemented".
const MVCC_BASIC = `-- Session A
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM accounts WHERE id = 1;   -- 1000 (A's snapshot is taken here)
-- Session B (autocommit: commits at once)
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
-- Session A again
SELECT balance FROM accounts WHERE id = 1;   -- still 1000
COMMIT;
SELECT balance FROM accounts WHERE id = 1;   -- 500: a new snapshot`;

const MV_HEAD = ["version", "Asha's balance", "created by", "replaced by", "A's snapshot sees it?", "a new snapshot sees it?"];

function MvccBasics() {
  return (
    <Stepper
      code="mvcc-basic"
      after={<Code id="mvcc-basic" file="mvcc.sql" code={MVCC_BASIC} note="The balances in the comments are what the real two-session REPEATABLE READ run printed. 772 and 774 are the transaction ids from that run." />}
    >
      <Step line="2-3" caption={<>A starts and reads Asha's row. Only one version exists, <b>v1</b>, created long ago by transaction 772, which committed. A's snapshot includes 772, so A sees 1000.</>}>
        <Rows head={MV_HEAD} rows={[["v1", 1000, "772 (committed)", "—", "yes", "yes"]]} hl={[1]} />
      </Step>
      <Step line={5} caption={<>B's UPDATE does <b>not</b> overwrite v1. It writes a new version <b>v2</b> (500) and stamps v1 "replaced by 774". B commits at once. B never waited for A, and A was never asked.</>}>
        <Rows head={MV_HEAD} rows={[["v1", 1000, "772 (committed)", "774", "yes", "no"], ["v2", 500, "774 (committed)", "—", "no", "yes"]]} hl={[2]} />
      </Step>
      <Step line={7} caption={<>A reads again. A's snapshot was taken before 774 committed, so for A, transaction 774 hasn't happened: v2 is hidden and v1's "replaced by 774" stamp is ignored. A sees <b>1000</b> again.</>}>
        <Rows head={MV_HEAD} rows={[["v1", 1000, "772 (committed)", "774", "yes", "no"], ["v2", 500, "774 (committed)", "—", "no", "yes"]]} hl={[1]} />
      </Step>
      <Step line="8-9" caption={<>A commits. Its next statement takes a <b>new</b> snapshot, which includes 774: now A sees <b>500</b>. No snapshot will ever need v1 again; it is a <em>dead</em> version, and a cleanup job (VACUUM) later frees its space.</>}>
        <Rows head={MV_HEAD} rows={[["v1", 1000, "772 (committed)", "774", "—", "no (dead)"], ["v2", 500, "774 (committed)", "—", "—", "yes"]]} dim={[1]} hl={[2]} />
      </Step>
    </Stepper>
  );
}

function IsolationBody() {
  return (
    <>
      <Scenario
        title="Two windows, one bank, one hospital"
        cast={[
          ["accounts", "Asha (id 1) has 1000, Ravi (id 2) has 200, as before"],
          ["Session A / Session B", "two psql windows (or two app threads) running at the same time"],
          ["Kabir (id 3)", "a new account that appears mid-transaction: the phantom"],
          ["doctors_on_call", "Dr Meera and Dr Arjun are both on call for shift 1234; at least one must stay"],
          ["40001", "the SQLSTATE Postgres returns when it aborts you to keep things serializable"],
        ]}
      >
        <p>
          Full serializability is expensive, so databases offer weaker <strong>isolation levels</strong> that allow some
          interference in exchange for speed. Each level is defined by which <strong>anomalies</strong> (wrong results) it permits.
          We'll produce all five anomalies on a real Postgres 18 with two sessions, read the actual output, then fix each one.
        </p>
      </Scenario>
      <Code id="doctors" file="doctors.sql" code={DOCTORS_SQL} />
      <p>
        You pick the level per transaction: <code>BEGIN ISOLATION LEVEL REPEATABLE READ;</code>. With no level given you get the
        server default:
      </p>
      <Code
        id="default"
        file="psql"
        code={`SHOW transaction_isolation;`}
        output={` transaction_isolation
-----------------------
 read committed`}
        note="Postgres defaults to READ COMMITTED. MySQL/InnoDB defaults to REPEATABLE READ (per the MySQL 8 manual). Memorise both."
      />
      <Callout kind="do" title="How these demos were run">
        <p>
          Each demo is two <code>psql</code> scripts started at the same moment, timed with <code>\! sleep 1</code> so the steps
          interleave exactly as in the timeline tables (t is in seconds). Following the DB-3 rule, each demo started from a fresh{" "}
          <code>accounts.sql</code> (Asha 1000, Ravi 200), and each write-skew demo from a fresh <code>doctors.sql</code> (both
          doctors on call). The scripts ran with <code>psql -e</code>, which echoes every statement
          before running it; that is why some outputs below show an echoed UPDATE line (type <code>\set ECHO queries</code> in an
          open psql to get the same). Open two terminal windows and type them yourself; the timing doesn't need to be exact, only the
          order.
        </p>
      </Callout>

      <h2>1 · Dirty read</h2>
      <p>
        A <strong>dirty read</strong> is reading another transaction's <em>uncommitted</em> change. If that transaction then rolls
        back, you acted on a value that never officially existed. We asked Postgres for the weakest level, READ UNCOMMITTED, and
        tried:
      </p>
      <Table
        head={TL}
        rows={[
          ["0", "BEGIN ISOLATION LEVEL READ UNCOMMITTED; SELECT balance → 1000", ""],
          ["1", "", "BEGIN; UPDATE Asha −500 (not committed); its own SELECT → 500"],
          ["2", "SELECT balance → 1000 (not 500)", ""],
          ["3", "", "ROLLBACK"],
          ["4", "SELECT balance → 1000", ""],
        ]}
      />
      <Code
        id="dirty"
        file="psql (session A)"
        lang="sql"
        code={`BEGIN ISOLATION LEVEL READ UNCOMMITTED;
SELECT balance FROM accounts WHERE id = 1;   -- t = 0
SELECT balance FROM accounts WHERE id = 1;   -- t = 2, B has 500 uncommitted
SELECT balance FROM accounts WHERE id = 1;   -- t = 4, B rolled back
COMMIT;`}
        output={` balance
---------
    1000

 balance
---------
    1000

 balance
---------
    1000`}
        note="Postgres accepts READ UNCOMMITTED but runs it as READ COMMITTED: dirty reads are impossible at every level. Per the MySQL 8 manual, InnoDB at READ UNCOMMITTED really does return the uncommitted 500 at t = 2."
      />
      <Flow
        caption={<>The dirty-read attempt as a timeline. Postgres (real run) answers 1000 at t = 2. InnoDB at READ UNCOMMITTED (per the MySQL 8 manual) would answer 500, a balance that disappears one second later when B rolls back.</>}
        chart={`sequenceDiagram
  participant A as Session A (READ UNCOMMITTED)
  participant DB as Asha's row
  participant B as Session B
  A->>DB: SELECT → 1000
  B->>DB: BEGIN, UPDATE balance - 500 (uncommitted)
  A->>DB: SELECT again
  DB-->>A: Postgres: 1000 (only committed data)
  DB-->>A: InnoDB READ UNCOMMITTED: 500 (dirty)
  B->>DB: ROLLBACK
  Note over DB: 500 never officially existed`}
      />

      <h2>2 · Non-repeatable read</h2>
      <p>
        You read the same row twice in one transaction and get different values, because someone committed a change in between.
        Under READ COMMITTED, every <em>statement</em> sees the latest committed data.
      </p>
      <Table
        head={TL}
        rows={[
          ["0", "BEGIN (READ COMMITTED); SELECT balance → 1000", ""],
          ["1", "", "UPDATE Asha −500 (autocommit: committed)"],
          ["2", "SELECT balance → 500   ← changed under me", ""],
        ]}
      />
      <Compare>
        <Side kind="bad" title="READ COMMITTED">
          <Code
            id="nrr-rc"
            file="psql (session A)"
            lang="sql"
            code={`BEGIN ISOLATION LEVEL READ COMMITTED;
SELECT balance FROM accounts WHERE id = 1;
-- B commits -500 here
SELECT balance FROM accounts WHERE id = 1;
COMMIT;`}
            output={` balance
---------
    1000

 balance
---------
     500`}
          />
        </Side>
        <Side kind="good" title="REPEATABLE READ">
          <Code
            id="nrr-rr"
            file="psql (session A)"
            lang="sql"
            code={`BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM accounts WHERE id = 1;
-- B commits -500 here
SELECT balance FROM accounts WHERE id = 1;
COMMIT;`}
            output={` balance
---------
    1000

 balance
---------
    1000`}
          />
        </Side>
      </Compare>
      <p>
        The difference comes from <strong>snapshots</strong>. A snapshot is a frozen picture of which transactions had committed at
        one moment. A statement that reads "through" a snapshot sees exactly what those transactions wrote, and nothing committed
        later, even if newer versions of the row already exist. The two levels just take snapshots at different times:
      </p>
      <Flow
        caption={<>Why the two levels differ: READ COMMITTED takes a fresh snapshot for every statement; REPEATABLE READ takes one snapshot at its first statement and keeps it until the end.</>}
        chart={`sequenceDiagram
  participant A as Session A
  participant DB as accounts (Asha)
  participant B as Session B
  A->>DB: SELECT → 1000
  B->>DB: UPDATE balance - 500, COMMIT
  Note over DB: committed value is now 500
  A->>DB: SELECT again
  DB-->>A: READ COMMITTED: 500 (new snapshot)
  DB-->>A: REPEATABLE READ: 1000 (same snapshot)`}
      />
      <h3>What a snapshot looks at: row versions</h3>
      <p>
        How can Asha's row say 1000 to session A and 500 to everyone else at the same moment? Because Postgres keeps both. This is{" "}
        <strong>MVCC</strong> (multi-version concurrency control): an UPDATE writes a new <em>version</em> of the row instead of
        overwriting the old one. Each version is stamped with the transaction that created it and the transaction that replaced it.
      </p>
      <p>
        The rule fits in one sentence: <strong>you see a version if the transaction that created it had committed when your snapshot
        was taken, and the transaction that replaced it (if any) had not.</strong> Step through the REPEATABLE READ run above:
      </p>
      <MvccBasics />
      <p>
        Under READ COMMITTED, step 3 would take a fresh snapshot that already includes 774, so A would see 500: that is the
        non-repeatable read. Same versions, same rule; only the moment the snapshot is taken differs.
      </p>

      <h2>3 · Phantom read</h2>
      <p>
        A <strong>phantom</strong> is a row that appears in (or vanishes from) a <em>set</em> you queried, because another transaction
        inserted or deleted a matching row. Non-repeatable read is about one row's value; phantom is about which rows exist.
      </p>
      <Table
        head={TL}
        rows={[
          ["0", "BEGIN; SELECT count(*), sum(balance) WHERE balance >= 100 → 2, 1200", ""],
          ["1", "", "INSERT (3, 'Kabir', 300) (committed)"],
          ["2", "same SELECT → READ COMMITTED: 3, 1500 · REPEATABLE READ: 2, 1200", ""],
        ]}
      />
      <Compare>
        <Side kind="bad" title="READ COMMITTED">
          <Code
            id="ph-rc"
            file="psql (session A)"
            lang="sql"
            code={`SELECT count(*), sum(balance)
FROM accounts WHERE balance >= 100;
-- B inserts Kabir here
SELECT count(*), sum(balance)
FROM accounts WHERE balance >= 100;`}
            output={` count | sum
-------+------
     2 | 1200

 count | sum
-------+------
     3 | 1500`}
          />
        </Side>
        <Side kind="good" title="REPEATABLE READ (Postgres)">
          <Code
            id="ph-rr"
            file="psql (session A)"
            lang="sql"
            code={`SELECT count(*), sum(balance)
FROM accounts WHERE balance >= 100;
-- B inserts Kabir here
SELECT count(*), sum(balance)
FROM accounts WHERE balance >= 100;`}
            output={` count | sum
-------+------
     2 | 1200

 count | sum
-------+------
     2 | 1200`}
          />
        </Side>
      </Compare>
      <Flow
        caption={<>The phantom as a timeline: Kabir's row didn't exist at A's first count. READ COMMITTED's second statement takes a new snapshot and sees him; REPEATABLE READ keeps the first snapshot and doesn't.</>}
        chart={`sequenceDiagram
  participant A as Session A
  participant DB as accounts
  participant B as Session B
  A->>DB: count, sum where balance >= 100 → 2, 1200
  B->>DB: INSERT (3, Kabir, 300), COMMIT
  A->>DB: same query again
  DB-->>A: READ COMMITTED: 3, 1500 (phantom row)
  DB-->>A: REPEATABLE READ: 2, 1200 (old snapshot)`}
      />
      <Callout kind="trap" title="The textbook says REPEATABLE READ allows phantoms. Postgres doesn't.">
        <p>
          The SQL standard only <em>requires</em> REPEATABLE READ to stop dirty and non-repeatable reads. Postgres implements it as{" "}
          <strong>snapshot isolation</strong>: every statement in the transaction reads from the one snapshot taken at its first
          statement. That snapshot can't see rows committed after it was taken, new rows included, so phantoms don't appear either. Say both in an interview: "the standard allows phantoms at RR; Postgres prevents them".
        </p>
      </Callout>

      <h2>4 · Lost update</h2>
      <p>
        Two transactions read the same value, each computes a new value in the app, and each writes it back. The second write
        silently erases the first. This is the ATM (−500) and UPI (−200) race from the <a href="#/dbms/acid">ACID lesson</a>,
        now with the real output.
      </p>
      <Table
        head={TL}
        rows={[
          ["0", "BEGIN; SELECT balance → 1000", ""],
          ["1", "", "BEGIN; SELECT balance → 1000"],
          ["2", "UPDATE SET balance = 1000 − 500; COMMIT", ""],
          ["3", "", "UPDATE SET balance = 1000 − 200; COMMIT"],
          ["after", "balance = 800 (should be 300)", ""],
        ]}
      />
      <Code
        id="lost"
        file="psql (session B, READ COMMITTED)"
        lang="sql"
        code={`BEGIN;
SELECT balance AS bal FROM accounts WHERE id = 1 \\gset
\\echo read :bal
UPDATE accounts SET balance = :bal - 200 WHERE id = 1;
COMMIT;
SELECT balance FROM accounts WHERE id = 1;   -- after both sessions`}
        output={`read 1000
UPDATE accounts SET balance = 1000 - 200 WHERE id = 1;

 balance
---------
     800`}
        outputKind="runtime"
        note={<><code>\gset</code> stores the result in a psql variable, which is exactly what app code does when it reads into a Java variable. The echoed UPDATE line (printed because the script ran with <code>psql -e</code>) shows the stale 1000 being written back.</>}
      />
      <Flow
        caption={<>The race that produced 800. Each session's UPDATE is correct on its own; the bug is that B computed its new value from a read that was already stale when it wrote.</>}
        chart={`sequenceDiagram
  participant A as Session A (ATM -500)
  participant DB as Asha's row
  participant B as Session B (UPI -200)
  A->>DB: SELECT → 1000
  B->>DB: SELECT → 1000
  A->>DB: UPDATE balance = 500, COMMIT
  B->>DB: UPDATE balance = 800, COMMIT
  Note over DB: 800, A's -500 is lost`}
      />
      <p>Now the same two scripts at REPEATABLE READ. Postgres notices that B is about to overwrite a row changed after B's snapshot:</p>
      <Code
        id="lost-rr"
        file="psql (session B, REPEATABLE READ)"
        lang="sql"
        code={`BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance AS bal FROM accounts WHERE id = 1 \\gset
UPDATE accounts SET balance = :bal - 200 WHERE id = 1;
COMMIT;
\\echo SQLSTATE :LAST_ERROR_SQLSTATE
SELECT balance FROM accounts WHERE id = 1;   -- after both sessions`}
        output={`ERROR:  could not serialize access due to concurrent update
SQLSTATE 40001

 balance
---------
     500`}
        outputKind="runtime"
        note="B is aborted instead of losing A's update. The balance is 500 (A's withdrawal); B must retry, re-read 500 and write 300. Per the MySQL 8 manual, InnoDB's REPEATABLE READ does not raise this error: its UPDATE works on the latest committed row, so an app-side read-modify-write still loses the update unless you use FOR UPDATE or an atomic UPDATE."
      />
      <p>
        <strong>Two fixes that work even at READ COMMITTED.</strong> (1) An <strong>atomic UPDATE</strong>:{" "}
        <code>SET balance = balance - 200</code> lets the database do the maths on the latest committed value, so B waits for A's
        row lock and then subtracts from 500. (2) <strong>SELECT … FOR UPDATE</strong>: lock the row before reading it, so B's read
        waits until A commits and then sees 500. Either way the final balance is 300.
      </p>
      <Deep title="Both fixes, run for real">
      <Compare>
        <Side kind="good" title="Atomic UPDATE: let the database do the maths">
          <Code
            id="atomic"
            file="psql (session B)"
            lang="sql"
            code={`-- A has run UPDATE balance - 500, not committed yet
\\timing on
UPDATE accounts SET balance = balance - 200 WHERE id = 1;
\\timing off
SELECT balance FROM accounts WHERE id = 1;   -- after A commits`}
            output={`Time: 1000.575 ms (00:01.001)

 balance
---------
     300`}
            note="B waited a full second for A's row lock, then re-read the committed 500 and applied −200 to it."
          />
        </Side>
        <Side kind="good" title="SELECT … FOR UPDATE: lock, then read">
          <Code
            id="forupdate"
            file="psql (session B)"
            lang="sql"
            code={`BEGIN;
\\timing on
SELECT balance AS bal FROM accounts
WHERE id = 1 FOR UPDATE \\gset
\\timing off
\\echo read :bal
UPDATE accounts SET balance = :bal - 200 WHERE id = 1;
COMMIT;
SELECT balance FROM accounts WHERE id = 1;`}
            output={`Time: 998.527 ms
read 500
UPDATE accounts SET balance = 500 - 200 WHERE id = 1;

 balance
---------
     300`}
            note="FOR UPDATE took A's lock queue spot: B waited until A committed, then read 500, not 1000."
          />
        </Side>
      </Compare>
      <Flow
        caption={<>The FOR UPDATE version as a timeline. The row lock turns "read, think, write" into a critical section, the same idea as <code>synchronized</code> in Java, but held by the database.</>}
        chart={`sequenceDiagram
  participant A as Session A (ATM -500)
  participant DB as Asha's row
  participant B as Session B (UPI -200)
  A->>DB: SELECT ... FOR UPDATE → 1000 (lock taken)
  B->>DB: SELECT ... FOR UPDATE
  Note over B,DB: B waits for A's lock
  A->>DB: UPDATE = 500, COMMIT (lock released)
  DB-->>B: 500
  B->>DB: UPDATE = 300, COMMIT`}
      />
      </Deep>

      <h2>5 · Write skew</h2>
      <p>
        The subtle one. Two transactions read the <em>same</em> data, make a decision, and write to <em>different</em> rows. Neither
        overwrites the other, so no lost update is detected, yet together they break a rule that each one checked. Meera and Arjun
        both feel unwell and ask to go off call at the same moment. Each checks "is someone else still on call?", sees 2, and leaves.
      </p>
      <Table
        head={TL}
        rows={[
          ["0", "BEGIN REPEATABLE READ; count on call → 2", ""],
          ["1", "", "BEGIN REPEATABLE READ; count on call → 2"],
          ["2", "UPDATE Meera off call; COMMIT", ""],
          ["3", "", "UPDATE Arjun off call; COMMIT"],
          ["after", "nobody on call", ""],
        ]}
      />
      <Code
        id="ws-rr"
        file="psql (after both sessions, REPEATABLE READ)"
        lang="sql"
        code={`SELECT * FROM doctors_on_call ORDER BY name;`}
        output={` name  | shift_id | on_call
-------+----------+---------
 Arjun |     1234 | f
 Meera |     1234 | f`}
        outputKind="runtime"
        note="Both commits succeeded. REPEATABLE READ (snapshot isolation) only checks write-write conflicts, and they wrote different rows."
      />
      <Flow
        caption={<>Write skew: each transaction's check reads a row the other one writes. Snapshot isolation never notices, because no row is written twice.</>}
        chart={`sequenceDiagram
  participant M as Session A (Meera)
  participant DB as doctors_on_call
  participant K as Session B (Arjun)
  M->>DB: count on call → 2
  K->>DB: count on call → 2
  M->>DB: UPDATE Meera off, COMMIT
  K->>DB: UPDATE Arjun off, COMMIT
  Note over DB: 0 doctors on call, rule broken`}
      />
      <p>
        <strong>Fix 1: SERIALIZABLE.</strong> Postgres's SERIALIZABLE level is <strong>Serializable Snapshot Isolation (SSI)</strong>: it
        runs like REPEATABLE READ but also tracks who read what. When it sees a dangerous pattern of read/write dependencies (each
        read data the other later wrote), it aborts one transaction. Same two scripts, real output:
      </p>
      <Code
        id="ws-ser"
        file="psql (session B, SERIALIZABLE)"
        lang="sql"
        code={`BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT count(*) FROM doctors_on_call WHERE shift_id = 1234 AND on_call;
UPDATE doctors_on_call SET on_call = false WHERE name = 'Arjun';
COMMIT;
\\echo SQLSTATE :LAST_ERROR_SQLSTATE
SELECT * FROM doctors_on_call ORDER BY name;   -- after both sessions`}
        output={` count
-------
     2

ERROR:  could not serialize access due to read/write dependencies among transactions
DETAIL:  Reason code: Canceled on identification as a pivot, during write.
HINT:  The transaction might succeed if retried.
SQLSTATE 40001

 name  | shift_id | on_call
-------+----------+---------
 Arjun |     1234 | t
 Meera |     1234 | f`}
        outputKind="runtime"
        note="Arjun's transaction is aborted. When his app retries, the count is 1 and the rule refuses him. The error can also arrive at COMMIT, so retry the whole transaction, not one statement."
      />
      <Deep title="How SSI decides whom to abort: the dangerous structure">
        <p>
          SSI watches one kind of dependency. <code>T1 →rw T2</code> (a <em>read-write antidependency</em>) means: T1 read some
          data, and T2, running at the same time, wrote a newer version of it that T1's snapshot couldn't see. In any equivalent
          serial order, T1 must therefore come <em>before</em> T2.
        </p>
        <p>
          Cahill, Röhm and Fekete (2008) proved that every non-serializable result under snapshot isolation contains a{" "}
          <strong>dangerous structure</strong>: three transactions with <code>T1 →rw T2 →rw T3</code>, where T2 overlaps in time
          with both T1 and T3. T1 and T3 may be the same transaction. T2, with an rw edge coming in and one going out, is the{" "}
          <strong>pivot</strong>.
        </p>
        <p>
          Postgres adds one more condition before it aborts anyone (Ports and Grittner, 2012): <strong>T3, the "out" transaction,
          must commit first</strong>, before both T1 and T2. If T3 hasn't committed first, no cycle can close yet, and Postgres lets
          the transactions carry on. This cuts many false aborts.
        </p>
        <Table
          head={["Edge", "Why it exists in the doctors run"]}
          rows={[
            ["Meera →rw Arjun", "Meera's count read Arjun's row; Arjun's transaction then wrote a new version of it"],
            ["Arjun →rw Meera", "Arjun's count read Meera's row; Meera's transaction wrote a new version of it"],
            ["T1 = T3 = Meera, pivot T2 = Arjun", "the structure Meera →rw Arjun →rw Meera"],
            ["T3 committed first?", "yes: Meera committed at t = 2, before Arjun's UPDATE at t = 3"],
            ["Result", "Arjun is aborted: \"Canceled on identification as a pivot, during write\""],
          ]}
        />
        <Flow
          caption={<>The dangerous structure in the doctors run. A cycle of two rw edges, with the out-transaction (Meera) already committed, means one more commit would make the result non-serializable, so the pivot is aborted.</>}
          chart={`flowchart LR
  M(("Meera<br/>committed first")) -- "rw: read Arjun's row,<br/>Arjun wrote it" --> A(("Arjun<br/>pivot"))
  A -- "rw: read Meera's row,<br/>Meera wrote it" --> M`}
        />
        <p>
          The test is conservative. Two rw edges don't always mean a real cycle, so SSI sometimes aborts a transaction that would
          have been fine. That is why every SERIALIZABLE transaction needs a retry loop, and why marking read-only transactions{" "}
          <code>READ ONLY</code> helps: it lets Postgres rule some of them out.
        </p>
      </Deep>
      <p>
        <strong>Fix 2: lock what you read.</strong> At READ COMMITTED, lock the rows your decision depends on with{" "}
        <code>SELECT … FOR UPDATE</code>. B's SELECT waits for A, then re-checks the rows: Meera no longer matches{" "}
        <code>on_call</code>, so B sees only Arjun and refuses.
      </p>
      <p>
        This only works because the rows exist. If the rule is about rows that don't exist yet ("no two bookings of the same room
        may overlap"), there is nothing to lock. Then use SERIALIZABLE, or better, a constraint that says the rule: Postgres's{" "}
        <strong>EXCLUDE</strong> constraint refuses <em>overlapping</em> values the way UNIQUE refuses equal ones.
      </p>
      <Deep title="Fix 2 and the EXCLUDE constraint, run for real">
      <Compare>
        <Side title="Session A (Meera, t = 0)">
          <Code
            id="ws-lock-a"
            file="psql (READ COMMITTED)"
            code={`BEGIN;
SELECT name FROM doctors_on_call WHERE shift_id = 1234 AND on_call FOR UPDATE;
-- 2 on call: Meera may leave (t = 2)
UPDATE doctors_on_call SET on_call = false WHERE name = 'Meera';
COMMIT;`}
            output={` name
-------
 Meera
 Arjun`}
            note="A locks both on-call rows, so B's identical SELECT must wait."
          />
        </Side>
        <Side title="Session B (Arjun, t = 1)">
          <Code
            id="ws-lock"
            file="psql (READ COMMITTED)"
            code={`BEGIN;
\\timing on
SELECT name FROM doctors_on_call WHERE shift_id = 1234 AND on_call FOR UPDATE;
-- only 1 doctor left on call: the app refuses to go off call
ROLLBACK;`}
            output={` name
-------
 Arjun

Time: 993.183 ms`}
            note="B waited about a second for A's COMMIT, then saw only Arjun."
          />
        </Side>
      </Compare>
      <p>
        <code>FOR UPDATE</code> can't be combined with <code>count(*)</code>, so select the rows and count them in the app. For rows
        that don't exist yet, here is the room-booking rule as an EXCLUDE constraint. Two different new bookings could both pass an
        "is the room free?" check; the constraint refuses the second one whatever the timing:
      </p>
      <Code
        id="exclude"
        file="psql"
        code={`CREATE TABLE room_bookings (
  id     int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room   int       NOT NULL,
  guest  text      NOT NULL,
  during tstzrange NOT NULL,     -- a time range: [from, to)
  EXCLUDE USING gist (int4range(room, room, '[]') WITH &&, during WITH &&)
);
INSERT INTO room_bookings (room, guest, during) VALUES (101, 'Priya', '[2026-12-05 14:00+05:30, 2026-12-07 11:00+05:30)');
INSERT INTO room_bookings (room, guest, during) VALUES (101, 'Rahul', '[2026-12-06 14:00+05:30, 2026-12-08 11:00+05:30)');
INSERT INTO room_bookings (room, guest, during) VALUES (102, 'Rahul', '[2026-12-06 14:00+05:30, 2026-12-08 11:00+05:30)');
INSERT INTO room_bookings (room, guest, during) VALUES (101, 'Meera', '[2026-12-07 11:00+05:30, 2026-12-09 11:00+05:30)');`}
        output={`CREATE TABLE
INSERT 0 1
ERROR:  conflicting key value violates exclusion constraint "room_bookings_int4range_during_excl"
INSERT 0 1
INSERT 0 1`}
        note={<>Real run (the DETAIL line under the error is trimmed). <code>&amp;&amp;</code> means "overlaps". Rahul's stay in room 101 overlaps Priya's on the 6th, so it is refused, however many sessions try at once. The same dates in room 102 are fine, and Meera can check in at 11:00 on the 7th, the moment Priya leaves: <code>[ )</code> includes the start and excludes the end. The textbook form is <code>EXCLUDE USING gist (room WITH =, during WITH &amp;&amp;)</code>; it needs the <code>btree_gist</code> extension (<code>CREATE EXTENSION btree_gist;</code>, not run here). The form above works without it: the one-number range <code>[101, 101]</code> overlaps only itself, so "the room ranges overlap" means "same room".</>}
      />
      </Deep>

      <h2>The table to memorise</h2>
      <p>
        The SQL standard defines levels by the first three anomalies only (— below means the standard says nothing about it). What
        Postgres actually does is stronger:
      </p>
      <Table
        head={["Level", "Dirty read", "Non-repeatable read", "Phantom", "Lost update", "Write skew"]}
        rows={[
          ["READ UNCOMMITTED · standard", "possible", "possible", "possible", "—", "—"],
          ["READ COMMITTED · standard", "prevented", "possible", "possible", "—", "—"],
          ["REPEATABLE READ · standard", "prevented", "prevented", "possible", "—", "—"],
          ["SERIALIZABLE · standard", "prevented", "prevented", "prevented", "prevented", "prevented"],
          ["Postgres READ UNCOMMITTED (= READ COMMITTED)", "prevented", "possible", "possible", "possible", "possible"],
          ["Postgres READ COMMITTED (default)", "prevented", "possible", "possible", "possible", "possible"],
          ["Postgres REPEATABLE READ (snapshot isolation)", "prevented", "prevented", "prevented", "prevented (40001)", "possible"],
          ["Postgres SERIALIZABLE (SSI)", "prevented", "prevented", "prevented", "prevented (40001)", "prevented (40001)"],
        ]}
      />
      <Deep title="MySQL / InnoDB does this differently">
      <Callout kind="modern" title="MySQL / InnoDB, per the MySQL 8 manual">
        <Points>
          <li>
            Default is <strong>REPEATABLE READ</strong>. Plain SELECTs read a consistent snapshot taken at the first read.
          </li>
          <li>
            <strong>Locking reads</strong> (<code>SELECT … FOR UPDATE</code>, <code>FOR SHARE</code>) and UPDATE/DELETE read the latest
            committed rows and take <strong>next-key locks</strong>: a lock on the index record plus the <em>gap</em> before it. So{" "}
            <code>SELECT * FROM accounts WHERE id = 3 FOR UPDATE</code> on a missing row locks the gap, and another session's{" "}
            <code>INSERT … VALUES (3, 'Kabir', 300)</code> <em>waits</em>. That is how InnoDB stops phantoms for locking reads.{" "}
            <code>SHOW ENGINE INNODB STATUS</code> lists the locks and the latest deadlock.
          </li>
          <li>
            READ UNCOMMITTED really allows dirty reads. SERIALIZABLE turns plain SELECTs into <code>FOR SHARE</code> reads (when
            autocommit is off), so it works by locking, not by SSI.
          </li>
        </Points>
      </Callout>
      <p>
        For contrast, the same "lock a missing row" on Postgres locks nothing: there is no row to put a lock on, and Postgres has no
        gap locks. We ran it: session A did <code>SELECT * FROM accounts WHERE id = 3 FOR UPDATE</code> (0 rows) and stayed open;
        session B's insert of id 3 finished in <strong>2.8 ms</strong> without waiting.
      </p>
      </Deep>

      <h2>Choosing a fix</h2>
      <Flow
        caption={<>A decision path for the anomaly in front of you. The cheapest fix that covers it wins.</>}
        chart={`flowchart TD
  Q["What kind of race?"] --> C1{"One row, arithmetic?<br/>balance - 500, seats_left - 1"}
  C1 -- "yes" --> F1["atomic UPDATE<br/>SET x = x - 500 WHERE x >= 500"]
  C1 -- "no" --> C2{"Decision depends on rows<br/>you can name and lock?"}
  C2 -- "yes" --> F2["SELECT ... FOR UPDATE<br/>(or a version column)"]
  C2 -- "no: depends on a set,<br/>or on rows not existing yet" --> C3{"Can a constraint<br/>say it?"}
  C3 -- "yes" --> F3["UNIQUE / EXCLUDE constraint"]
  C3 -- "no" --> F4["SERIALIZABLE<br/>+ retry on 40001"]`}
      />
      <p>
        SERIALIZABLE is the "don't think about races" option, but it has a price: any transaction may fail with 40001, so the app{" "}
        <strong>must</strong> retry the <em>whole</em> transaction.
      </p>
      <Deep title="The retry loop in Java">
      <p>
        Here is the retry pattern for the doctors example. It retries the whole transaction, backs off with a little randomness so
        the two doctors don't collide again, and gives up after 5 tries.
      </p>
      <Code
        id="retry"
        file="GoOffCall.java"
        code={RETRY_JAVA}
        hl="7-22"
        note="Compiled with javac (JDK 26). Running it needs the PostgreSQL JDBC driver (org.postgresql:postgresql) on the classpath. 40P01 is Postgres's deadlock error, which is also safe to retry."
      />
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="When does the snapshot start?" tag="REPEATABLE READ" q="Session A runs BEGIN ISOLATION LEVEL REPEATABLE READ and then does nothing. One second later, session B commits Asha −500 (1000 → 500). One more second later, A runs its first SELECT balance. What does A see?">
        <p>
          <strong>500</strong> (we ran it). The snapshot is taken at the transaction's <em>first statement</em>, not at BEGIN. If you
          need the snapshot "now", run a query right after BEGIN.
        </p>
      </Trap>
      <Trap n={2} title="Dirty read on demand" tag="Postgres" q="In Postgres, can you ever see another session's uncommitted UPDATE?">
        <p>
          <strong>No.</strong> READ UNCOMMITTED is accepted but behaves as READ COMMITTED. Our run read 1000 three times while the other
          session had 500 uncommitted.
        </p>
      </Trap>
      <Trap n={3} title="Retry what?" tag="40001" q="A SERIALIZABLE transaction does SELECT, SELECT, UPDATE and then gets 40001 at COMMIT. Can you just re-run the UPDATE?">
        <p>
          <strong>No.</strong> The decision was based on the SELECTs, and those are exactly what changed. Roll back and re-run the whole
          transaction from its first statement, like <code>serializable(...)</code> above.
        </p>
      </Trap>
      <Trap n={4} title="RR and the two doctors" tag="write skew" q="Would changing both sessions to REPEATABLE READ fix the doctors problem?">
        <p>
          <strong>No.</strong> That is exactly the run that ended with nobody on call. RR detects two writes to the same row; write skew
          writes different rows. Use SERIALIZABLE or lock the rows read.
        </p>
      </Trap>

      <h2>Your turn</h2>
      <Exercise
        title="Predict it on paper"
        solution={
          <Points>
            <li>READ COMMITTED: <strong>500</strong>. The second SELECT takes a new snapshot that includes B's commit.</li>
            <li>REPEATABLE READ: <strong>200</strong>. A keeps the snapshot from its first SELECT.</li>
            <li>
              The UPDATE fails with <code>ERROR: could not serialize access due to concurrent update</code> (SQLSTATE 40001): A
              tries to change a row that someone else changed after A's snapshot. After ROLLBACK, a fresh SELECT shows 500 (we
              ran it).
            </li>
          </Points>
        }
      >
        <p>
          Fresh <code>accounts.sql</code>: Ravi has 200. Session A runs <code>BEGIN</code> and{" "}
          <code>SELECT balance FROM accounts WHERE id = 2</code> (200). Then session B runs, in autocommit,{" "}
          <code>UPDATE accounts SET balance = balance + 300 WHERE id = 2</code>. Then A runs the same SELECT again.
        </p>
        <Points>
          <li>What does A's second SELECT print if A is at READ COMMITTED?</li>
          <li>And at REPEATABLE READ?</li>
          <li>Still at REPEATABLE READ, A now runs <code>UPDATE accounts SET balance = balance + 100 WHERE id = 2</code>. What happens?</li>
        </Points>
      </Exercise>
      <Exercise
        title="Name the anomaly"
        hint="Ask: one row's value changed, the set of rows changed, a write was overwritten, or two writes to different rows broke a rule together?"
        solution={
          <Points>
            <li>(a) <strong>Phantom</strong>: the set of matching rows changed. Prevented in Postgres from REPEATABLE READ up.</li>
            <li>(b) <strong>Lost update</strong>. Fix with an atomic <code>UPDATE … SET stock = stock - 1</code>; REPEATABLE READ turns it into a 40001.</li>
            <li>(c) <strong>Write skew</strong>: both read the same pair, each wrote a different row. Only SERIALIZABLE (or locking both rows with FOR UPDATE) stops it.</li>
            <li>(d) <strong>Non-repeatable read</strong>: one row, two values. Prevented from REPEATABLE READ up.</li>
          </Points>
        }
      >
        <Points>
          <li>(a) A report counts free hotel rooms twice in one transaction and gets 12, then 11, because a booking was inserted in between.</li>
          <li>(b) Two cashiers both read "stock = 10" for a pen, each sells one and writes back 9.</li>
          <li>(c) Rule: Asha's savings + current account must stay ≥ 0. Two withdrawals each check the sum (₹600), then one takes ₹500 from savings and the other ₹500 from current.</li>
          <li>(d) Session A reads Kabir's balance as 300; Kabir's deposit commits; A reads it again in the same transaction and gets 800.</li>
        </Points>
      </Exercise>
      <Exercise
        title="Write it"
        solution={
          <>
            <Code
              id="ex-atomic"
              file="solution.sql"
              lang="sql"
              code={`UPDATE accounts SET balance = balance - 300 WHERE id = 1 AND balance >= 300;   -- ATM
UPDATE accounts SET balance = balance - 400 WHERE id = 1 AND balance >= 400;   -- UPI`}
            />
            <p>
              Each statement reads and writes the row in one step while holding its row lock, so the second waits for the first and
              works on its result: 1000 → 700 → 300 in either order. If the money runs out, the <code>WHERE balance &gt;= …</code>{" "}
              makes it report <code>UPDATE 0</code> instead of failing on the CHECK; the app shows "insufficient balance".
            </p>
          </>
        }
      >
        <p>
          The ATM withdraws ₹300 and a UPI payment takes ₹400 from Asha's 1000, at the same moment, at READ COMMITTED. Write the two
          statements so that no update can be lost and the balance can never go below 0, with no <code>SELECT</code> and no explicit
          lock. What is the final balance?
        </p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="Name the read anomalies and which isolation levels prevent them. What are the defaults?">
        <p>
          <strong>Definition:</strong> dirty read (uncommitted data), non-repeatable read (same row, different value), phantom (same
          query, different set of rows); plus lost update and write skew. <strong>Mechanism:</strong> READ COMMITTED stops dirty reads,
          REPEATABLE READ also stops non-repeatable reads (and in Postgres, phantoms and lost updates), SERIALIZABLE stops all.{" "}
          <strong>Trade-off:</strong> each step up costs more waiting or more aborts. <strong>Real system:</strong> Postgres defaults to
          READ COMMITTED, InnoDB to REPEATABLE READ.
        </p>
      </QA>
      <QA level="mid" q="Why does Postgres REPEATABLE READ still allow write skew, and how do you fix it?">
        <p>
          Postgres RR is snapshot isolation: each transaction reads from its own snapshot and only conflicts on write-write to the{" "}
          <em>same</em> row. In write skew both read the same rows but write <em>different</em> rows, so nothing conflicts. Fixes: (1)
          SERIALIZABLE (SSI detects the read/write dependency cycle and aborts one with 40001; retry it), or (2){" "}
          <code>SELECT … FOR UPDATE</code> on the rows the decision depends on. When the rule is about rows that don't exist yet, use
          a constraint or SERIALIZABLE.
        </p>
      </QA>
      <QA level="mid" q="Atomic UPDATE vs SELECT FOR UPDATE vs optimistic version check: when do you use which?">
        <p>
          Atomic UPDATE (<code>SET balance = balance - 500 WHERE balance &gt;= 500</code>) when the whole decision fits in one
          statement: one round trip, shortest lock. FOR UPDATE when the app must read, think and then write several things: simple,
          but holds the lock across round trips. Optimistic (<code>UPDATE … WHERE version = ?</code>, 0 rows = someone else won) when
          conflicts are rare and you don't want to hold locks while the user or a remote call is involved.
        </p>
      </QA>
      <QA level="adv" q="What is SSI and what does a 40001 mean for the application?">
        <p>
          Serializable Snapshot Isolation runs transactions on snapshots (no read locks) and records read-write antidependencies:{" "}
          <code>T1 →rw T2</code> means T1 read data that a concurrent T2 then overwrote. Cahill's <strong>dangerous structure</strong>{" "}
          is <code>T1 →rw T2 →rw T3</code> with T2 concurrent with both (T1 and T3 may be the same transaction); T2 is the{" "}
          <strong>pivot</strong>. Postgres aborts only when, in addition, T3 (the out-transaction) commits first, before T1 and T2.
          Then it cancels one transaction with SQLSTATE 40001. For the app, 40001 is not a bug: roll back and retry the whole
          transaction with backoff. Keep SERIALIZABLE transactions short, and mark read-only ones <code>READ ONLY</code> to reduce
          false aborts.
        </p>
      </QA>
      <QA level="adv" q="How do Postgres and MySQL REPEATABLE READ differ?">
        <p>
          Both give plain SELECTs a snapshot. Postgres aborts a transaction that tries to update a row changed after its snapshot
          (40001), and has no gap locks. InnoDB (per the MySQL 8 manual) lets UPDATE/DELETE/locking reads work on the latest committed
          rows and protects ranges with next-key (gap) locks, so a <code>FOR UPDATE</code> on a missing key blocks other sessions'
          inserts into that gap. Same name, different behaviour: always ask "which database?".
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          First the exercises above, before opening the answers. Then run the lab in two psql windows: (1) a non-repeatable read
          under READ COMMITTED, (2) the lost update with a read-modify-write, (3) the doctors' write skew under REPEATABLE READ, (4)
          the same under SERIALIZABLE until you see SQLSTATE 40001.
        </p>
        <p>
          Optional extras: the Postgres docs pages "Transaction Isolation" (chapter 13.2) and "Explicit Locking" (13.3: row locks,
          FOR UPDATE / FOR SHARE, table lock modes, advisory locks); if you own DDIA, the "Weak Isolation Levels" section; and, if you
          are curious, the same lab in MySQL 8 with Docker, watching a gap lock block an INSERT in{" "}
          <code>SHOW ENGINE INNODB STATUS</code>.
        </p>
      </Callout>

      <Recap
        items={[
          <>Five anomalies: dirty read, non-repeatable read, phantom, lost update, write skew.</>,
          <>Defaults: Postgres READ COMMITTED, InnoDB REPEATABLE READ.</>,
          <>Postgres: READ UNCOMMITTED = READ COMMITTED; REPEATABLE READ = snapshot isolation (no phantoms, lost update → 40001, write skew allowed); SERIALIZABLE = SSI (aborts with 40001).</>,
          <>Fixes: atomic UPDATE for arithmetic, FOR UPDATE for read-then-write, constraints for "must not exist", SERIALIZABLE + retry for everything else.</>,
          <>InnoDB uses next-key (gap) locks: FOR UPDATE on a missing row blocks inserts into that gap.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You reproduced a non-repeatable read, a lost update and the doctors' write skew in two psql sessions.</>,
          <>You saw SERIALIZABLE abort one transaction with SQLSTATE 40001 and can explain why REPEATABLE READ didn't.</>,
          <>You can fix write skew two ways (SERIALIZABLE + retry, FOR UPDATE) and the lost update two ways (atomic UPDATE, FOR UPDATE).</>,
          <>You can fill in the anomaly table from memory, including where Postgres is stronger than the standard, and state both defaults.</>,
          <>You can step through two row versions under a snapshot, and stop overlapping room bookings with an EXCLUDE constraint.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 4: How ACID is implemented                                   */
/* ------------------------------------------------------------------ */

function WalPic({ buf, wal, client, file, disk, ckpt, hot }: { buf: string[]; wal: string[]; client: string[]; file: string[]; disk: string[]; ckpt: string[]; hot: string[] }) {
  const tone = (k: string) => (hot.includes(k) ? "accent" : "plain");
  return (
    <Svg w={680} h={300} label="The transfer moving through shared buffers, WAL buffer, WAL on disk and the data file">
      <T x={8} y={14} kind="lab" anchor="start">memory</T>
      <Box x={10} y={22} w={210} h={112} tone={tone("buf")} title="shared buffers" sub={buf} />
      <Box x={235} y={22} w={210} h={112} tone={tone("wal")} title="WAL buffer" sub={wal} />
      <Box x={460} y={22} w={210} h={112} tone={tone("client")} title="client (psql)" sub={client} />
      <T x={8} y={170} kind="lab" anchor="start">disk</T>
      <Box x={10} y={178} w={210} h={112} tone={tone("file")} title="data file (accounts)" sub={file} />
      <Box x={235} y={178} w={210} h={112} tone={tone("disk")} title="pg_wal (WAL files)" sub={disk} />
      <Box x={460} y={178} w={210} h={112} tone={tone("ckpt")} title="checkpointer" sub={ckpt} />
      <Arrow from={[115, 134]} to={[115, 176]} dashed label="at checkpoint" labelAt={[160, 160]} />
      <Arrow from={[340, 134]} to={[340, 176]} tone="accent" head="accent" label="fsync at COMMIT" labelAt={[408, 160]} />
    </Svg>
  );
}

const WAL_TX = `BEGIN;                                                     -- xid 765
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
COMMIT;
CHECKPOINT;                                                -- normally automatic`;

function AcidInternalsBody() {
  return (
    <>
      <Scenario
        title="Open the engine under the ₹500 transfer"
        cast={[
          ["shared buffers", "Postgres's RAM cache of 8 KB table pages; the accounts page lives here"],
          ["WAL", "write-ahead log: an append-only file of 'what changed', in pg_wal/"],
          ["checkpointer", "background process that writes dirty pages to the data files every few minutes"],
          ["xmin / xmax", "hidden columns on every row version: which transaction created it, which one replaced it"],
          ["pg_xact (clog)", "the commit log: 2 bits per transaction id saying in progress, committed or aborted"],
          ["xid 765, 774, 778", "real transaction ids from our runs: a committed transfer, a concurrent update, a rolled-back one"],
        ]}
      >
        <p>
          The <a href="#/dbms/acid">ACID lesson</a> showed the guarantees from outside. Now we watch Postgres keep them, using its
          own tools: <code>pg_waldump</code> to read the log, the hidden <code>xmin</code>/<code>xmax</code> columns, and{" "}
          <code>pageinspect</code> (the extension you used on the email index in the <a href="#/dbms/btree">B+ tree lesson</a>)
          to look at the raw 8 KB page. All output below is from a scratch PostgreSQL 18.4 instance, and each
          demo starts from a fresh <code>accounts.sql</code> (the DB-3 rule from the ACID lesson).
        </p>
      </Scenario>

      <h2>Warm-up: one row, two versions</h2>
      <p>
        Everything in this lesson builds on one picture from the <a href="#/dbms/isolation">isolation lesson</a>. An UPDATE in
        Postgres never overwrites a row. It adds a new <em>version</em>, and each version is stamped with the transaction that
        created it and the one that replaced it. A reader picks the version its snapshot allows. Step through it once more before we
        open the engine:
      </p>
      <MvccBasics />
      <p>
        The three sections below show how Postgres builds each guarantee from this picture: the log that makes COMMIT survive a
        crash, the stamps that make ROLLBACK free, and the snapshots that let readers ignore writers.
      </p>

      <h2>Durability: the write-ahead log</h2>
      <p>
        Writing the changed table pages to disk at every COMMIT would be slow: they are scattered all over the file (random I/O), and
        a busy page would be rewritten thousands of times a second. Instead Postgres follows one rule:{" "}
        <strong>log first</strong>. Every change is described in a small WAL record, appended to the end of the log (sequential
        I/O). COMMIT returns only after the WAL up to the commit record is <strong>fsync'd</strong> (forced from the OS cache to
        the disk). The table pages are written later, in bulk, by the checkpointer. Step through the transfer:
      </p>
      <Stepper code="wal" after={<Code id="wal" file="transfer.sql" code={WAL_TX} />}>
        <Step line={1} caption={<><b>BEGIN.</b> Postgres gives the transaction an id, <b>xid 765</b>, when it first writes. Nothing has changed yet.</>}>
          <WalPic hot={[]} buf={["page 0: Asha 1000", "Ravi 200"]} wal={["(empty)"]} client={["BEGIN"]} file={["page 0: Asha 1000", "Ravi 200"]} disk={["older records"]} ckpt={["idle"]} />
        </Step>
        <Step line={2} caption={<>Debit Asha. The page in <b>RAM</b> gets a new row version (Asha 500) and is now <em>dirty</em>. A WAL record "HOT_UPDATE, xid 765" goes into the WAL buffer, also in RAM. Disk is untouched. (<b>HOT</b> = heap-only tuple: the new version fits on the same page and no indexed column changed, so no new index entry is needed.)</>}>
          <WalPic hot={["buf", "wal"]} buf={["page 0: Asha 500 (new)", "Ravi 200 · DIRTY"]} wal={["HOT_UPDATE Asha"]} client={["UPDATE 1"]} file={["page 0: Asha 1000", "Ravi 200"]} disk={["older records"]} ckpt={["idle"]} />
        </Step>
        <Step line={3} caption={<>Credit Ravi. Same again: page changed in RAM, second WAL record buffered.</>}>
          <WalPic hot={["buf", "wal"]} buf={["page 0: Asha 500", "Ravi 700 · DIRTY"]} wal={["HOT_UPDATE Asha", "HOT_UPDATE Ravi"]} client={["UPDATE 1"]} file={["page 0: Asha 1000", "Ravi 200"]} disk={["older records"]} ckpt={["idle"]} />
        </Step>
        <Step line={4} caption={<><b>COMMIT.</b> A COMMIT record is appended, the WAL buffer is written to pg_wal and <b>fsync'd</b>. Only then does the client get "COMMIT". The data file still says 1000 / 200, and that's fine: the log can rebuild the page.</>}>
          <WalPic hot={["disk", "client"]} buf={["page 0: Asha 500", "Ravi 700 · DIRTY"]} wal={["(flushed)"]} client={["COMMIT ok", "(after fsync)"]} file={["page 0: Asha 1000", "Ravi 200 (stale)"]} disk={["HOT_UPDATE ×2", "COMMIT xid 765"]} ckpt={["idle"]} />
        </Step>
        <Step line={4} caption={<><b>Crash now?</b> RAM is lost: shared buffers and WAL buffer vanish. On restart, recovery reads pg_wal from the last checkpoint's redo point and replays the two updates onto page 0. Result: Asha 500, Ravi 700, as in the ACID lesson's crash run.</>}>
          <WalPic hot={["disk", "file"]} buf={["(lost in crash)"]} wal={["(lost in crash)"]} client={["reconnects"]} file={["page 0 rebuilt by redo:", "Asha 500 · Ravi 700"]} disk={["HOT_UPDATE ×2", "COMMIT xid 765"]} ckpt={["recovery: redo"]} />
        </Step>
        <Step line={5} caption={<><b>Checkpoint</b> (every <code>checkpoint_timeout</code> = 5 min by default, or when <code>max_wal_size</code> fills): the checkpointer writes every dirty page to the data files, fsyncs them, and records a new redo point. WAL older than it is no longer needed for crash recovery and gets recycled.</>}>
          <WalPic hot={["ckpt", "file"]} buf={["page 0: Asha 500", "Ravi 700 · clean"]} wal={["(empty)"]} client={["—"]} file={["page 0: Asha 500", "Ravi 700"]} disk={["CHECKPOINT record", "new redo point"]} ckpt={["writes dirty pages", "+ fsync"]} />
        </Step>
      </Stepper>
      <Deep title="The real WAL records of the transfer (pg_waldump)">
      <p>
        Here are the real WAL records of that transfer, read with <code>pg_waldump</code>, and the WAL position (LSN, log sequence
        number: a byte offset into the log) before and after:
      </p>
      <Code
        id="waldump"
        file="Terminal"
        code={`SELECT pg_current_wal_lsn();     -- before: 0/1802028
-- ... the transfer, xid 765 ...
SELECT pg_current_wal_lsn();     -- after:  0/1802870   (2120 bytes later)
pg_waldump -p pgdata/pg_wal -s 0/1802028 -e 0/1802870`}
        output={`rmgr: XLOG        len (rec/tot):     49/   161, tx:        765, lsn: 0/01802710, desc: FPI_FOR_HINT , blkref #0: rel 1663/5/16388 blk 0 FPW
rmgr: Heap        len (rec/tot):     72/    72, tx:        765, lsn: 0/018027B8, desc: HOT_UPDATE old_xmax: 765, old_off: 1, ... new_off: 3, blkref #0: rel 1663/5/16388 blk 0
rmgr: Heap        len (rec/tot):     72/    72, tx:        765, lsn: 0/01802800, desc: HOT_UPDATE old_xmax: 765, old_off: 2, ... new_off: 4, blkref #0: rel 1663/5/16388 blk 0
rmgr: Transaction len (rec/tot):     34/    34, tx:        765, lsn: 0/01802848, desc: COMMIT 2026-11-28 13:38:44.168090 IST`}
        note="Trimmed: a 1,765-byte record for a system-catalog page and some fields removed. Each UPDATE is a 72-byte record and the COMMIT record is 34 bytes. The FPI records are full-page images: the first time a page is WAL-logged after a checkpoint, the whole page goes into the log once, so a half-written page can be repaired after a crash. The two full-page images are why the transfer cost 2,120 bytes of WAL instead of about 180."
      />
      </Deep>
      <Flow
        caption={<>Crash recovery in Postgres. Our crash run printed exactly these steps: "automatic recovery in progress", "redo starts at 0/1839880", "redo done at 0/1839A88", then "ready to accept connections".</>}
        chart={`flowchart TD
  S["restart after crash"] --> CF["read pg_control:<br/>last checkpoint + its redo point"]
  CF --> R["redo: replay every WAL record<br/>from the redo point onwards"]
  R --> E{"end of valid WAL?"}
  E -- "no" --> R
  E -- "yes" --> CK["end-of-recovery checkpoint"]
  CK --> OK["accept connections<br/>xid 765 committed: Asha 500 · Ravi 700"]`}
      />

      <p>
        The fsync at COMMIT is the slow part: on our laptop, one client managed 139 commits a second with it and 13,163 without.
        Postgres lets you skip the wait with <code>synchronous_commit = off</code>, at the price of losing the last fraction of a
        second of commits in a power cut (never half a transaction, never corruption).
      </p>
      <Deep title="What synchronous_commit = off trades, measured">
      <p>
        The fsync at COMMIT is the expensive part. <code>synchronous_commit = off</code> lets COMMIT return as soon as the record is
        in the WAL buffer; the WAL writer flushes it a moment later (every <code>wal_writer_delay</code> = 200 ms). We measured
        single-row UPDATE transactions with <code>pgbench</code> on a laptop SSD, with the Mac forced to really flush the drive cache
        on each fsync (<code>wal_sync_method = fsync_writethrough</code>, which behaves like a server disk):
      </p>
      <Table
        head={["Setting", "Clients", "Commits / second", "Avg latency"]}
        rows={[
          ["synchronous_commit = on", "1", "139", "7.2 ms"],
          ["synchronous_commit = off", "1", "13,163", "0.08 ms"],
          ["synchronous_commit = on", "16", "1,797", "8.9 ms"],
        ]}
      />
      <Points>
        <li>
          <strong>What you lose with off:</strong> after an OS crash or power cut, the last few hundred milliseconds of commits (up to
          about 3 × <code>wal_writer_delay</code>) can be missing, even though the client was told "ok". Durability is gone for that
          window.
        </li>
        <li>
          <strong>What you keep:</strong> no corruption and no half transactions. The lost commits disappear completely, so atomicity
          and consistency still hold. (Contrast <code>fsync = off</code>, which can corrupt the database. Never in production.)
        </li>
        <li>
          <strong>Group commit</strong> (the third row): with 16 clients, one fsync carries many commits at once, so throughput rises
          13× with the same disk.
        </li>
        <li>
          You can choose per transaction: <code>SET LOCAL synchronous_commit = off</code> for page-view counters or analytics events,
          never for the ₹500 transfer.
        </li>
      </Points>
      </Deep>

      <h2>Atomicity: row versions and the commit log</h2>
      <p>
        Postgres never overwrites a row in place. An UPDATE writes a <strong>new row version</strong> (a <em>tuple</em>) and stamps the
        old one as replaced. Every tuple carries two hidden columns you can select:
      </p>
      <Points>
        <li>
          <code>xmin</code>: the transaction id that created this version;
        </li>
        <li>
          <code>xmax</code>: the transaction id that deleted or replaced it (or is trying to), 0 if none;
        </li>
        <li>
          <code>ctid</code>: where it physically lives, (page, slot).
        </li>
      </Points>
      <p>
        So what does ROLLBACK do? Almost nothing. It flips xid 778's two bits in <strong>pg_xact</strong> (the commit log) to
        "aborted". Every reader that later meets a tuple stamped 778 looks up 778, sees "aborted", and ignores it. Real run:
      </p>
      <Code
        id="abort"
        file="psql"
        code={`BEGIN;
SELECT pg_current_xact_id();                 -- 778
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
UPDATE accounts SET balance = balance + 500 WHERE id = 2;
ROLLBACK;
SELECT xmin, xmax, ctid, * FROM accounts ORDER BY id;
SELECT lp, t_xmin, t_xmax, t_ctid FROM heap_page_items(get_raw_page('accounts', 0));
SELECT pg_xact_status('778');`}
        output={` xmin | xmax | ctid  | id | owner | balance
------+------+-------+----+-------+---------
  777 |  778 | (0,1) |  1 | Asha  |    1000
  777 |  778 | (0,2) |  2 | Ravi  |     200

 lp | t_xmin | t_xmax | t_ctid
----+--------+--------+--------
  1 |    777 |    778 | (0,3)
  2 |    777 |    778 | (0,4)
  3 |    778 |      0 | (0,3)
  4 |    778 |      0 | (0,4)

 pg_xact_status
----------------
 aborted`}
        note={<>The page holds <strong>four</strong> tuples: the originals (slots 1, 2) and xid 778's new versions (slots 3, 4: Asha 500, Ravi 700). The new ones are invisible because their xmin, 778, is aborted. The originals still show xmax = 778, but an aborted xmax doesn't count, so they stay visible. <code>heap_page_items</code> comes from the <code>pageinspect</code> extension (superuser only).</>}
      />
      <Rows
        title="Page 0 of accounts after the rollback, as a reader sees it"
        head={["slot", "row", "xmin", "xmax", "visible?", "why"]}
        rows={[
          [1, "Asha 1000", "777 committed", "778 aborted", "yes", "creator committed, deleter aborted"],
          [2, "Ravi 200", "777 committed", "778 aborted", "yes", "same"],
          [3, "Asha 500", "778 aborted", "0", "no", "creator aborted"],
          [4, "Ravi 700", "778 aborted", "0", "no", "creator aborted"],
        ]}
        dim={[3, 4]}
      />
      <Callout kind="tip" title="Consequences you can explain in an interview">
        <p>
          ROLLBACK in Postgres is instant, whatever the size: nothing is undone on the pages. Crash recovery needs only redo, never
          undo: an in-progress transaction at crash time simply never gets marked committed. The price: dead tuples pile up and{" "}
          <code>VACUUM</code> must clean them later (see the <a href="#/dbms/production">production lesson</a>).
        </p>
      </Callout>
      <Table
        head={["", "PostgreSQL", "MySQL InnoDB (per the MySQL 8 manual)"]}
        rows={[
          ["UPDATE writes", "a new tuple; old one gets xmax", "the row in place in the clustered index; the old values go to the undo log"],
          ["Old versions live", "in the table itself (heap)", "in undo logs (undo tablespaces)"],
          ["ROLLBACK", "mark xid aborted in pg_xact: instant", "apply undo records: work proportional to the change"],
          ["Cleanup", "VACUUM removes dead tuples", "purge thread discards undo nobody needs"],
          ["Durability log", "WAL", "redo log"],
          ["Crash recovery", "redo only", "redo, then roll back unfinished transactions using undo"],
        ]}
      />

      <h2>Isolation: MVCC snapshots plus row locks</h2>
      <p>
        <strong>MVCC</strong> (multi-version concurrency control) means readers look at old versions instead of waiting. A{" "}
        <strong>snapshot</strong> is essentially "the set of transactions that had committed when I started". A tuple is visible to
        you if its creator is in your snapshot and its deleter (if any) is not. Here is a real two-session run: B updates Asha while A
        keeps looking.
      </p>
      <Code
        id="mvcc"
        file="psql (session A, while B runs xid 774)"
        code={`SELECT xmin, xmax, ctid, * FROM accounts ORDER BY id;   -- t = 0
-- t = 1: B: BEGIN; UPDATE Asha - 500 (xid 774), not committed
SELECT xmin, xmax, ctid, * FROM accounts ORDER BY id;   -- t = 2
-- t = 3: B: COMMIT
SELECT xmin, xmax, ctid, * FROM accounts ORDER BY id;   -- t = 4`}
        output={` xmin | xmax | ctid  | id | owner | balance
------+------+-------+----+-------+---------
  772 |    0 | (0,1) |  1 | Asha  |    1000
  772 |    0 | (0,2) |  2 | Ravi  |     200

 xmin | xmax | ctid  | id | owner | balance
------+------+-------+----+-------+---------
  772 |  774 | (0,1) |  1 | Asha  |    1000
  772 |    0 | (0,2) |  2 | Ravi  |     200

 xmin | xmax | ctid  | id | owner | balance
------+------+-------+----+-------+---------
  774 |    0 | (0,3) |  1 | Asha  |     500
  772 |    0 | (0,2) |  2 | Ravi  |     200`}
        note={<>At t = 2, A still reads Asha 1000 from slot (0,1), but its xmax is already 774: B has replaced it and holds a row lock on it (Postgres records the lock in the tuple's xmax). At the same moment B itself sees 500 at (0,3). After the commit, A's next statement (READ COMMITTED: new snapshot) sees the new version.</>}
      />
      <Deep title="Inside a snapshot: xmin:xmax:xip and the full visibility check">
      <p>
        You can look at a snapshot directly with <code>pg_current_snapshot()</code>. It prints three parts,{" "}
        <code>xmin:xmax:xip</code>. Careful: these <code>xmin</code> and <code>xmax</code> belong to the <em>snapshot</em> and mean
        something different from a row's <code>xmin</code>/<code>xmax</code> columns above:
      </p>
      <Points>
        <li>
          <code>xmin</code>: the oldest transaction that was still running. Every xid below it had finished (committed or aborted).
        </li>
        <li>
          <code>xmax</code>: one past the newest finished transaction. Every xid at or above it counts as "not yet happened": invisible.
        </li>
        <li>
          <code>xip</code>: the transactions between the two that were still in progress. Invisible too.
        </li>
      </Points>
      <p>
        So a committed transaction's changes are in your snapshot when its xid is below <code>xmax</code> and not in{" "}
        <code>xip</code>. In this separate run (on the scratch server after the benchmarks, hence the big numbers), B (xid 805511)
        updated Asha and stayed open, C (xid 805512) gave Ravi +500 and committed, and then A looked:
      </p>
      <Code
        id="snapshot"
        file="psql (session A)"
        code={`SELECT pg_current_snapshot();
SELECT xmin, xmax, * FROM accounts ORDER BY id;`}
        output={` pg_current_snapshot
----------------------
 805511:805513:805511

  xmin  |  xmax  | id | owner | balance
--------+--------+----+-------+---------
 805510 | 805511 |  1 | Asha  |    1000
 805512 |      0 |  2 | Ravi  |     700`}
        note="Read it as: 805511 (B) is in xip, still running, so B's new Asha version is invisible and the old one, whose xmax 805511 isn't committed, stays visible (1000). 805512 (C) is below xmax 805513 and not in xip, so it had committed: Ravi's new version (700) is visible."
      />
      <Flow
        caption={<>The visibility check, run for every tuple a query meets. Your own changes come first: B sees its new Asha version (0,3) because xmin 774 is B's own xid, and no longer sees the old (0,1) because B itself set its xmax. For session A at t = 2, the old version (0,1) has xmin 772 committed and xmax 774 still in progress → visible.</>}
        chart={`flowchart TD
  T["tuple: xmin, xmax"] --> OWN{"xmin = my own xid?"}
  OWN -- "yes: I created it" --> OWND{"xmax = my own xid?"}
  OWND -- "no" --> V["visible"]
  OWND -- "yes: I already replaced it" --> N["invisible"]
  OWN -- "no" --> Q1{"xmin committed and<br/>in my snapshot?"}
  Q1 -- "no (aborted, in progress, or too new)" --> N
  Q1 -- "yes" --> Q2{"xmax = 0, or<br/>xmax aborted?"}
  Q2 -- "yes" --> V
  Q2 -- "no" --> Q3{"xmax = my own xid, or<br/>committed and in my snapshot?"}
  Q3 -- "yes: replaced by me or before I looked" --> N
  Q3 -- "no: replacer in progress or too new" --> V`}
      />
      </Deep>
      <h3>Why readers don't block writers</h3>
      <p>
        A reader never needs a lock on a row: it picks the version its snapshot allows. A writer only waits for another{" "}
        <em>writer</em> of the same row. We held a REPEATABLE READ transaction open on Asha's row and updated it from a second session:
      </p>
      <Compare>
        <Side title="Session A (reader, REPEATABLE READ)">
          <Code
            id="rnb-a"
            file="psql"
            code={`BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM accounts WHERE id = 1;  -- t = 0
SELECT balance FROM accounts WHERE id = 1;  -- t = 2
COMMIT;
SELECT balance FROM accounts WHERE id = 1;`}
            output={` balance
---------
    1000

 balance
---------
    1000

 balance
---------
     500`}
          />
        </Side>
        <Side title="Session B (writer, t = 1)">
          <Code
            id="rnb-b"
            file="psql"
            code={`\\timing on
UPDATE accounts SET balance = balance - 500 WHERE id = 1;`}
            output={`Time: 3.093 ms`}
            note="No waiting. Compare the 1000 ms waits earlier, when B wanted a row another writer had locked."
          />
        </Side>
      </Compare>
      <Flow
        caption={<>Who waits for whom under MVCC. Only the writer-writer pair on the same row waits; in a lock-based (2PL) engine, the first pair would wait too.</>}
        chart={`sequenceDiagram
  participant R as Reader (A)
  participant Row as Asha's row
  participant W1 as Writer (B)
  participant W2 as Writer (C)
  R->>Row: SELECT (snapshot) → 1000
  W1->>Row: UPDATE → new version, row lock
  Note over R,W1: no wait: A keeps reading 1000
  W2->>Row: UPDATE same row
  Note over W2,Row: C waits for B's lock
  W1->>Row: COMMIT, lock released
  Row-->>W2: C re-reads 500 and updates`}
      />

      <h2>Optimistic vs pessimistic locking</h2>
      <Compare>
        <Side title="Pessimistic: lock first">
          <p>
            Assume a conflict will happen. Take the lock before reading (<code>SELECT … FOR UPDATE</code>), so others wait. Simple and
            correct; costs waiting and lock hold time, and can deadlock. Best when conflicts are frequent: a hot seat, a popular
            product's stock.
          </p>
        </Side>
        <Side title="Optimistic: check at the end">
          <p>
            Assume no conflict. Read without locking, and at write time verify nothing changed (<code>UPDATE … WHERE version = 7</code>{" "}
            → 0 rows means someone else won), or let SERIALIZABLE abort you with 40001. No waiting; costs retries, which get expensive
            under heavy contention. Best when conflicts are rare or the "think time" is long (a user editing a form).
          </p>
        </Side>
      </Compare>
      <p>
        Postgres itself is both: MVCC reads are optimistic (no locks, SSI aborts on danger), row writes are pessimistic (row locks
        until commit). The <a href="#/dbms/seat-booking">seat-booking project</a> builds both on the same table and measures
        them.
      </p>
      <p>
        The textbook form of optimistic locking, which checks whole transactions instead of one row, is worked by hand in the next
        lesson, <a href="#/dbms/recovery-occ">Recovery and OCC by hand</a>, together with the textbook logging schemes.
      </p>

      <h2>Predict the output</h2>
      <Trap n={1} title="Visible with a non-zero xmax" tag="MVCC" q="After the rollback above, Asha's row shows xmax = 778. A new session runs SELECT balance FROM accounts WHERE id = 1. Does it see the row?">
        <p>
          <strong>Yes, 1000.</strong> xmax only hides a row if the deleting transaction committed. 778 aborted, so the stamp is ignored
          (it gets cleaned up later).
        </p>
      </Trap>
      <Trap n={2} title="Committed but not on disk" tag="WAL" q="COMMIT returned at 10:00:00. The checkpoint runs at 10:04:00. The server loses power at 10:01:00. Is the transfer lost?">
        <p>
          <strong>No.</strong> The data file is stale, but the WAL records (including COMMIT) were fsync'd before COMMIT returned. Recovery
          redoes them from the last checkpoint's redo point.
        </p>
      </Trap>
      <Trap n={3} title="synchronous_commit = off" tag="durability" q="With synchronous_commit = off, the server crashes 50 ms after a transfer's COMMIT returned. Possible outcomes?">
        <p>
          Either the whole transfer is there, or the whole transfer is missing. Never half. Durability is relaxed; atomicity is not.
        </p>
      </Trap>

      <h2>Your turn: a small problem set</h2>
      <Exercise
        title="Where is Asha's new balance?"
        hint="Follow the WAL stepper above. Three places: the page in shared buffers (RAM), the WAL on disk, the data file on disk. A crash wipes RAM only."
        solution={
          <Table
            head={["moment", "RAM page", "WAL on disk", "data file", "after a crash right then"]}
            rows={[
              ["(a) first UPDATE returned", "500 (dirty)", "not yet guaranteed", "1000", "Asha has 1000: correct, since the transfer never committed"],
              ["(b) COMMIT returned", "500", "yes, fsync'd", "1000 (stale)", "Asha has 500: redo replays the WAL"],
              ["(c) the next checkpoint finished", "500 (clean)", "yes", "500", "Asha has 500, and recovery starts after this point"],
              ["(d) synchronous_commit = off, 50 ms after COMMIT", "500", "maybe: flushed within about 200 ms", "1000", "either the whole transfer (500 / 700) or none of it (1000 / 200)"],
            ]}
          />
        }
      >
        <p>
          The transfer runs as in the WAL stepper. For each moment, say where "Asha 500" exists (the page in RAM, the WAL on disk, the
          data file), and what Asha's balance is if the server crashes right then.
        </p>
        <Points>
          <li>(a) The first UPDATE has returned.</li>
          <li>(b) COMMIT has returned.</li>
          <li>(c) The next checkpoint has finished.</li>
          <li>(d) Same as (b), but with <code>synchronous_commit = off</code>, 50 ms after COMMIT returned.</li>
        </Points>
      </Exercise>
      <Exercise
        title="Which version does each session see?"
        solution={
          <Points>
            <li>(a) <strong>200</strong>: v2's creator, 905, hasn't committed, so v2 is invisible; v1's replacer is 905, not committed, so v1 still counts.</li>
            <li>(b) <strong>700</strong>: READ COMMITTED takes a new snapshot for the new statement, and 905 is now committed.</li>
            <li>(c) <strong>200</strong>: the REPEATABLE READ snapshot was taken before 905 committed and is kept to the end.</li>
            <li>(d) <strong>v1</strong> (Ravi 200): once no running snapshot can need it, it is dead and VACUUM can remove it.</li>
          </Points>
        }
      >
        <p>
          Ravi's row has one version, v1 = 200, created by transaction 900 (committed). Session B, transaction 905, runs{" "}
          <code>UPDATE accounts SET balance = 700 WHERE id = 2</code> and has not committed yet.
        </p>
        <Points>
          <li>(a) Session A, at READ COMMITTED, runs <code>SELECT balance FROM accounts WHERE id = 2</code>. What does it print?</li>
          <li>(b) B commits. A runs the same SELECT again, in the same transaction. What now?</li>
          <li>(c) What would (b) print if A were at REPEATABLE READ and its first SELECT had run before B committed?</li>
          <li>(d) After A and B have both finished, which version is dead?</li>
        </Points>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="How does a database guarantee durability?">
        <p>
          <strong>Definition:</strong> committed data survives crashes. <strong>Mechanism:</strong> write-ahead logging: each change is
          appended to the WAL, and COMMIT returns only after the WAL is fsync'd; data pages are written later at checkpoints; after a
          crash, redo replays the WAL from the last checkpoint. <strong>Trade-off:</strong> one fsync per commit limits single-client
          throughput (139 commits/s on our flushed SSD); group commit and <code>synchronous_commit = off</code> trade latency or a small
          loss window for speed. <strong>Real system:</strong> Postgres WAL in <code>pg_wal/</code>; InnoDB's redo log.
        </p>
      </QA>
      <QA level="mid" q="How is atomicity implemented in Postgres vs InnoDB?">
        <p>
          Postgres: every change creates new tuple versions stamped with the xid; abort just marks the xid aborted in pg_xact, so those
          versions are never visible, and VACUUM removes them later. ROLLBACK is instant and recovery needs no undo. InnoDB (per the
          MySQL 8 manual): updates rows in place and keeps the before-images in the undo log; rollback applies them, and MVCC reads use
          undo to rebuild older versions.
        </p>
      </QA>
      <QA level="mid" q="Why don't readers block writers in Postgres?">
        <p>
          MVCC: a writer creates a new version instead of overwriting, so a reader can keep reading the version its snapshot allows
          without any lock. Only two writers of the same row wait for each other (row lock in xmax). Trade-off: old versions accumulate
          and need VACUUM; long-running readers keep old versions alive. In our run, an UPDATE took 3 ms while a REPEATABLE READ reader
          held the row.
        </p>
      </QA>
      <QA level="mid" q="What is MVCC?">
        <p>
          <strong>Definition:</strong> multi-version concurrency control keeps several versions of each row, and gives every
          transaction (or statement) a snapshot, so each reader sees one consistent state while writers create new versions.{" "}
          <strong>Mechanism:</strong> in Postgres each version carries xmin (creator) and xmax (replacer); a snapshot (xmin:xmax:xip)
          decides which creators count as committed; the visibility rule picks one version per row; a writer also records its row lock
          in xmax, so two writers of the same row wait for each other. <strong>Trade-off:</strong> no read locks, so readers and writers
          never block each other; the price is dead versions that VACUUM must remove, and a long-running transaction keeps old versions
          alive and bloats tables. <strong>Real system:</strong> Postgres stores old versions in the table (heap) itself; InnoDB and
          Oracle keep only the newest version in the table and rebuild older ones from undo logs when a snapshot needs them.
        </p>
      </QA>
      <QA level="mid" q="Optimistic vs pessimistic locking?">
        <p>
          Pessimistic locks before reading (FOR UPDATE) so conflicts wait; optimistic reads freely and validates at write (version
          column, or SERIALIZABLE's 40001) so conflicts retry. Pick pessimistic for hot, contended rows and short transactions;
          optimistic for low contention or long think time. JPA's <code>@Version</code> is optimistic; <code>LockModeType.PESSIMISTIC_WRITE</code>{" "}
          issues FOR UPDATE.
        </p>
      </QA>
      <QA level="adv" q="What does a checkpoint do, and what is the trade-off of checkpointing more often?">
        <p>
          It writes all dirty buffers to the data files, fsyncs them, and records a redo point; WAL before that point can be recycled.
          More frequent checkpoints mean shorter crash recovery and less WAL on disk, but more I/O and more full-page images (the first
          change to each page after a checkpoint logs the whole 8 KB page). Postgres defaults to 5 minutes or <code>max_wal_size</code>.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 1.5 hours)">
        <p>
          First the two exercises above, before opening the answers. Then the lab: run <code>SELECT xmin, xmax, * FROM accounts</code>{" "}
          in two sessions across an UPDATE, and run the abort demo above with <code>CREATE EXTENSION pageinspect</code> (in a scratch
          database) to find the dead tuples yourself.
        </p>
        <p>
          Optional extras: the Postgres docs, "Reliability and the Write-Ahead Log" intro (chapter 28.1–28.3) and "MVCC intro"
          (13.1).
        </p>
      </Callout>

      <Recap
        items={[
          <>Durability = WAL fsync'd before COMMIT returns; pages written later at checkpoint; crash recovery redoes WAL from the last redo point.</>,
          <>Atomicity in Postgres = new tuple versions + commit log; aborted xids are simply invisible. InnoDB uses an undo log.</>,
          <>Isolation = MVCC snapshots (xmin/xmax visibility) for reads + row locks for writes. Readers never block writers.</>,
          <><code>synchronous_commit = off</code> trades a small window of lost commits for far faster commits; never corruption.</>,
          <>Pessimistic = lock then read; optimistic = read then validate (version column or 40001).</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can walk the transfer through WAL buffer → fsync → COMMIT ok → checkpoint, and say what crash recovery does at each point.</>,
          <>You ran <code>SELECT xmin, xmax, ctid, * FROM accounts</code> across an UPDATE in two sessions and can explain every number.</>,
          <>You can explain why a rolled-back row version is invisible in Postgres, and how InnoDB does the same with undo.</>,
          <>You can explain why readers don't block writers and when you'd pick optimistic over pessimistic locking.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 5: Recovery and OCC by hand                                  */
/* ------------------------------------------------------------------ */

function RecoveryOccBody() {
  return (
    <>
      <Scenario
        title="The bank, on paper"
        cast={[
          ["A, B, C", "Asha's balance, Ravi's balance, and the bank's interest pool"],
          ["T1, T2, …", "transactions: the ₹500 transfer, the interest job, a statement job"],
          ["log", "a list of records the database appends before it changes any data: who started, what changed, who committed"],
          ["crash", "the server dies; everything in RAM is gone, only the disk (data and log) is left"],
          ["checkpoint", "a moment when every changed page in RAM has been written to disk, marked by a record in the log"],
          ["read set / write set", "the items a transaction read, and the items it wrote"],
        ]}
      >
        <p>
          The <a href="#/dbms/acid-internals">last lesson</a> watched Postgres keep its promises with real tools. GATE and many
          placement tests ask about the simpler textbook versions instead, worked with a pencil. This lesson covers the two that come
          up most: <strong>optimistic concurrency control</strong> (check for conflicts at the end instead of locking) and{" "}
          <strong>log-based recovery</strong> (rebuild the right data after a crash from the log).
        </p>
        <p>
          You need the transfer from the <a href="#/dbms/acid">ACID lesson</a>: Asha's A starts at 1000, Ravi's B at 200, and T1
          moves ₹500 from A to B. Nothing here needs a computer.
        </p>
      </Scenario>

      <h2>Optimistic concurrency control</h2>
      <p>
        Locking is <strong>pessimistic</strong>: it assumes two transactions will collide, so it makes one wait before it even reads.
        The <strong>optimistic</strong> idea is the opposite: let everyone work freely, and check for a collision only at the end.
        If there was one, throw that transaction's work away and run it again. It pays off when collisions are rare.
      </p>
      <p>
        The textbook protocol (Kung and Robinson, 1981; called "validation-based" in Silberschatz) applies this to whole
        transactions. Every transaction runs in three phases:
      </p>
      <Flow
        caption={<>The three phases. Only the short validation and write phases need any coordination; the read phase, where the real work happens, runs with no locks at all.</>}
        chart={`flowchart LR
  R["1 · Read phase<br/>read from the database,<br/>write only to a private copy"] --> V{"2 · Validate<br/>did anyone who finished<br/>meanwhile write what I read?"}
  V -- "no" --> W["3 · Write phase<br/>copy my private writes<br/>into the database"]
  V -- "yes" --> X["abort, restart<br/>from the read phase"]`}
      />
      <p>
        Each transaction T records three times: Start(T), Validation(T) and Finish(T). The validation order is the serial order, so
        T's timestamp is Validation(T). When Tj validates, it is checked against every Ti that validated earlier. Tj passes against
        Ti if <strong>either</strong>:
      </p>
      <Points>
        <li><strong>(1)</strong> Finish(Ti) &lt; Start(Tj): Ti was completely done before Tj began, so they never overlapped; or</li>
        <li>
          <strong>(2)</strong> Start(Tj) &lt; Finish(Ti) &lt; Validation(Tj) <strong>and</strong> WriteSet(Ti) ∩ ReadSet(Tj) = ∅:
          they overlapped, but Ti wrote nothing that Tj read, so Tj's reads can't be stale.
        </li>
      </Points>
      <p>If Tj fails against any Ti, Tj aborts and restarts. A worked example with the transfer, the interest job and a statement job:</p>
      <Rows
        title="Times are clock ticks. Validate in order: T1 at 4, T2 at 6, T3 at 7"
        head={["T", "job", "reads", "writes", "Start", "Validation", "Finish", "result"]}
        rows={[
          ["T1", "transfer A → B", "{A, B}", "{A, B}", 1, 4, 5, "nothing validated before it: commits"],
          ["T2", "interest on B", "{B}", "{B}", 2, 6, "—", "vs T1: (1) 5 < 2? no. (2) 2 < 5 < 6 yes, but {A, B} ∩ {B} = {B}: abort"],
          ["T3", "statement for C", "{C}", "—", 3, 7, 8, "vs T1: 3 < 5 < 7 and {A, B} ∩ {C} = ∅: commits (T2 aborted, so it isn't checked)"],
        ]}
        hl={[2]}
        note="T2 read Ravi's B at tick 2, before T1 wrote it at tick 5, so T2's interest would be computed on the old 200. Validation catches exactly that. T2 restarts, reads B = 700 and computes 770."
      />
      <p>
        Postgres doesn't run this protocol literally, but its SERIALIZABLE level is a close cousin: work without read locks, then
        abort with 40001 if what you read has been overwritten in a dangerous way.
      </p>

      <h2>Log-based recovery: the textbook view</h2>
      <p>
        GATE asks about the classic logging schemes, which work on a simple log. Each record is one of:{" "}
        <code>&lt;T1 start&gt;</code>, <code>&lt;T1, A, old, new&gt;</code> (T1 changed A from old to new), or{" "}
        <code>&lt;T1 commit&gt;</code>. Take this log, with a crash at the end:
      </p>
      <Code
        id="log"
        file="log.txt"
        code={`<T1 start>
<T1, A, 1000, 500>
<T1, B, 200, 700>
<T1 commit>
<T2 start>
<T2, A, 500, 550>
--- crash ---`}
      />
      <p>
        Two words first. <strong>Undo</strong> means writing a record's <em>old</em> value back, to erase a change that must
        not survive. <strong>Redo</strong> means writing its <em>new</em> value again, to repeat a committed change that may
        not have reached the disk.
      </p>
      <Table
        head={["Scheme", "When pages may change", "Log needs", "Recovery for this log"]}
        rows={[
          ["Deferred update", "only after commit", "new values only (no undo needed)", "redo T1 (A = 500, B = 700); ignore T2: it never touched the database"],
          ["Immediate update", "any time, even before commit", "old and new values", "undo T2 backwards (A back to 500), then redo T1 forwards (A = 500, B = 700)"],
        ]}
      />
      <h3>With a checkpoint: building the undo and redo lists</h3>
      <p>
        A real log is millions of records long, so recovery can't replay all of it. A <strong>checkpoint</strong> record{" "}
        <code>&lt;checkpoint L&gt;</code> is written after every changed page in memory has been forced to disk; L lists the
        transactions still running at that moment. Anything that committed before the checkpoint is already safe on disk, so
        recovery only has to look back to the last checkpoint (and, for transactions in L, a little further). Here is a longer log
        for immediate update, with C the bank's interest pool:
      </p>
      <Code
        id="log-ckpt"
        file="log_with_checkpoint.txt"
        code={`<T1 start>
<T1, A, 1000, 500>
<T1 commit>
<T2 start>
<T2, B, 200, 700>
<checkpoint {T2}>
<T3 start>
<T3, A, 500, 600>
<T2, C, 50, 80>
<T2 commit>
<T4 start>
<T4, B, 700, 900>
--- crash ---`}
      />
      <p>
        The method: scan <strong>backwards</strong> from the end to the checkpoint. A <code>commit</code> puts that transaction on
        the <strong>redo list</strong>. A <code>start</code> of a transaction not on the redo list puts it on the{" "}
        <strong>undo list</strong>. At the checkpoint, every transaction in L that isn't on the redo list goes on the undo list.
      </p>
      <Stepper>
        <Step caption={<>Read <code>&lt;T4, B, 700, 900&gt;</code>: an update. Nothing to decide yet: we don't know if T4 committed.</>}>
          <Rows head={["record read (backwards)", "redo list", "undo list"]} rows={[["<T4, B, 700, 900>", "—", "—"]]} hl={[1]} />
        </Step>
        <Step caption={<>Read <code>&lt;T4 start&gt;</code>. We met no commit for T4 on the way, so T4 was still running at the crash: <b>undo</b>.</>}>
          <Rows head={["record read (backwards)", "redo list", "undo list"]} rows={[["<T4, B, 700, 900>", "—", "—"], ["<T4 start>", "—", "T4"]]} hl={[2]} />
        </Step>
        <Step caption={<>Read <code>&lt;T2 commit&gt;</code>: T2 finished, so its work must survive: <b>redo</b>.</>}>
          <Rows head={["record read (backwards)", "redo list", "undo list"]} rows={[["<T4, B, 700, 900>", "—", "—"], ["<T4 start>", "—", "T4"], ["<T2 commit>", "T2", "T4"]]} hl={[3]} />
        </Step>
        <Step caption={<>Read two updates, then <code>&lt;T3 start&gt;</code>. No commit for T3 was seen: <b>undo</b>.</>}>
          <Rows head={["record read (backwards)", "redo list", "undo list"]} rows={[["<T4, B, 700, 900>", "—", "—"], ["<T4 start>", "—", "T4"], ["<T2 commit>", "T2", "T4"], ["<T2, C, 50, 80>, <T3, A, 500, 600>", "T2", "T4"], ["<T3 start>", "T2", "T4, T3"]]} hl={[5]} />
        </Step>
        <Step caption={<>Reach <code>&lt;checkpoint {"{T2}"}&gt;</code>. T2 was running at the checkpoint, but it is already on the redo list. Stop scanning. T1 committed before the checkpoint, so it is on disk and needs nothing.</>}>
          <Rows head={["record read (backwards)", "redo list", "undo list"]} rows={[["<T4, B, 700, 900>", "—", "—"], ["<T4 start>", "—", "T4"], ["<T2 commit>", "T2", "T4"], ["<T2, C, 50, 80>, <T3, A, 500, 600>", "T2", "T4"], ["<T3 start>", "T2", "T4, T3"], ["<checkpoint {T2}>", "T2", "T4, T3"]]} hl={[6]} />
        </Step>
      </Stepper>
      <Rows
        title="Apply the lists: undo backwards, then redo forwards from the checkpoint"
        head={["step", "action", "A", "B", "C"]}
        rows={[
          ["at crash (on disk, worst case)", "", 600, 900, 80],
          ["undo T4", "<T4, B, 700, 900>: put back old value", 600, 700, 80],
          ["undo T3", "<T3, A, 500, 600>: put back old value", 500, 700, 80],
          ["redo T2", "<T2, C, 50, 80>: write new value", 500, 700, 80],
          ["result", "", 500, 700, 80],
        ]}
        hl={[5]}
        note="T2's earlier write B = 700 came before the checkpoint, so it was already forced to disk. Redoing it anyway would be harmless: redo writes the new value, so doing it twice gives the same result (redo is idempotent)."
      />
      <p>
        Final state: A = 500 (only T1's committed transfer), B = 700 (T2 committed, T4 undone), C = 80 (T2's committed write).
        Exactly the committed transactions survive. Many textbooks undo first, as here; ARIES redoes everything first ("repeat
        history") and then undoes, and for a log like this both give the same answer.
      </p>
      <h3>Two more rules GATE likes</h3>
      <Points>
        <li>
          <strong>Several checkpoints?</strong> Use only the <strong>last</strong> one. Everything before it was already on disk
          when it was written, so older checkpoints add nothing.
        </li>
        <li>
          <strong>An abort record?</strong> <code>&lt;T abort&gt;</code> means T was rolled back before the crash. T never
          committed, so put it on the undo list like any unfinished transaction. Its rollback may not have reached the disk, and
          undoing again only writes back the same old values. (Some textbooks log each rollback step as a redo-only record
          instead; the final values come out the same.)
        </li>
      </Points>
      <p>
        Real engines: Postgres is redo-only (MVCC makes undo unnecessary). InnoDB, SQL Server and DB2 follow{" "}
        <strong>ARIES</strong>: redo everything from the checkpoint, then undo the transactions that never committed. Oracle does a
        similar two-pass recovery (roll forward with redo, then roll back with undo), with its own design rather than ARIES. ARIES
        is a Tier 2 topic: see <a href="#/dbms/cc-recovery">concurrency control and recovery internals</a>.
      </p>


      <h2>Your turn: a small problem set</h2>
      <Exercise
        title="Recover this log (immediate update)"
        hint="Scan backwards to the checkpoint. A transaction in the checkpoint's list that never committed must be undone all the way back to its start, even past the checkpoint."
        solution={
          <>
            <p>
              Backwards: <code>&lt;T4 start&gt;</code> with no commit → undo T4. <code>&lt;T3 commit&gt;</code> → redo T3. At{" "}
              <code>&lt;checkpoint {"{T2}"}&gt;</code>, T2 is not on the redo list → undo T2. T1 committed before the checkpoint:
              nothing to do. <strong>Redo {"{T3}"}, undo {"{T4, T2}"}.</strong>
            </p>
            <Rows
              head={["action", "X", "Y", "Z"]}
              rows={[
                ["at crash (worst case on disk)", 30, 25, 7],
                ["undo T4: Y 25 → 15", 30, 15, 7],
                ["undo T2: Z 7 → 0", 30, 15, 0],
                ["undo T2, before the checkpoint: Y 15 → 5", 30, 5, 0],
                ["redo T3: X = 30", 30, 5, 0],
              ]}
              hl={[5]}
            />
            <p>
              Final <strong>X = 30, Y = 5, Z = 0</strong>. T1's X = 20 was overwritten by committed T3; T2's changes are gone.
            </p>
          </>
        }
      >
        <Code
          id="ex-log"
          file="exercise_log.txt"
          code={`<T1 start>
<T1, X, 10, 20>
<T2 start>
<T2, Y, 5, 15>
<T1 commit>
<checkpoint {T2}>
<T3 start>
<T3, X, 20, 30>
<T2, Z, 0, 7>
<T3 commit>
<T4 start>
<T4, Y, 15, 25>
--- crash ---`}
        />
        <p>Build the redo and undo lists, then give the final values of X, Y and Z after recovery.</p>
      </Exercise>
      <Exercise
        title="Validate these transactions"
        solution={
          <Points>
            <li>
              <strong>T2 aborts.</strong> Against T1: (1) Finish(T1) = 16 &lt; Start(T2) = 12? No. (2) 12 &lt; 16 &lt; 18 yes, but
              WriteSet(T1) ∩ ReadSet(T2) = {"{Y}"} ∩ {"{Y, Z}"} = {"{Y}"}: fail.
            </li>
            <li>
              <strong>T3 commits.</strong> Against T1: Finish(T1) = 16 &lt; Start(T3) = 17, so condition (1) holds: no overlap at all,
              even though T3 reads the Y that T1 wrote (it reads T1's committed value). T2 aborted, so T3 isn't checked against it.
            </li>
          </Points>
        }
      >
        <Table
          head={["T", "reads", "writes", "Start", "Validation", "Finish"]}
          rows={[
            ["T1", "{X}", "{Y}", 10, 14, 16],
            ["T2", "{Y, Z}", "{Z}", 12, 18, "—"],
            ["T3", "{Y}", "{X}", 17, 20, "—"],
          ]}
        />
        <p>Using the optimistic (validation) test, which of T2 and T3 commit and which abort? T1 has already committed.</p>
      </Exercise>
      <Exercise
        title="Recover this log (deferred update)"
        hint="In deferred update a transaction's writes reach the database only after its commit record is in the log. So there is never anything to undo."
        solution={
          <>
            <p>
              (a) T1 and T2 have commit records: <strong>redo T1, then T2</strong>, in log order. T3 never committed, so under deferred
              update its write never reached the database: <strong>ignore T3</strong>. There is no undo list.
            </p>
            <Rows
              head={["action", "A", "B", "C"]}
              rows={[
                ["start values", 1000, 300, 250],
                ["redo T1: A = 900, B = 400", 900, 400, 250],
                ["redo T2: C = 300", 900, 400, 300],
                ["T3: ignored", 900, 400, 300],
              ]}
              hl={[4]}
            />
            <p>
              (b) Now T2's commit record is missing, so T2 is ignored too: <strong>A = 900, B = 400, C = 250</strong>.
            </p>
            <p>
              (c) The log needs only new values. Old values are for undo, and deferred update never undoes anything.
            </p>
          </>
        }
      >
        <p>
          Deferred update. Records are <code>&lt;T, item, new value&gt;</code>. Before the log starts, A = 1000, B = 300 and C = 250.
        </p>
        <Code
          id="ex-deferred"
          file="deferred_log.txt"
          code={`<T1 start>
<T1, A, 900>
<T1, B, 400>
<T1 commit>
<T2 start>
<T2, C, 300>
<T2 commit>
<T3 start>
<T3, A, 950>
--- crash ---`}
        />
        <Points>
          <li>(a) Which transactions are redone, and which are ignored? Give A, B and C after recovery.</li>
          <li>(b) Same question if the crash had come just before <code>&lt;T2 commit&gt;</code>.</li>
          <li>(c) Why does this log hold no old values?</li>
        </Points>
      </Exercise>
      <Exercise
        title="An abort and two checkpoints"
        hint="Only the last checkpoint matters. An aborted transaction never committed, so treat it like any transaction without a commit record."
        solution={
          <>
            <p>
              <strong>Start from the second checkpoint.</strong> It is the most recent one, so everything older is already on disk
              or covered by its list {"{T2, T3}"}. The first checkpoint is never looked at.
            </p>
            <p>
              Backwards from the crash: <code>&lt;T4 start&gt;</code> with no commit → undo T4. <code>&lt;T3 commit&gt;</code> → redo
              T3. <code>&lt;T2 abort&gt;</code>: T2 never committed → undo T2. At the checkpoint, T2 and T3 are already placed.{" "}
              <strong>Redo {"{T3}"}, undo {"{T4, T2}"}.</strong> T2 must be undone back to its start, past the checkpoint.
            </p>
            <Rows
              head={["action", "A", "B", "C"]}
              rows={[
                ["at crash (worst case on disk)", 120, 60, 40],
                ["undo T4: B 60 → 50", 120, 50, 40],
                ["undo T2: A 120 → 150", 150, 50, 40],
                ["undo T2, before the checkpoint: B 80 → 50", 150, 50, 40],
                ["redo T3: C = 40", 150, 50, 40],
              ]}
              hl={[5]}
            />
            <p>
              Final <strong>A = 150, B = 50, C = 40</strong>: T1's and T3's committed work, nothing from T2 or T4. Undoing T2 again
              is harmless even though its rollback already ran before the crash: undo writes back the same old values, and that
              rollback may not have reached the disk.
            </p>
          </>
        }
      >
        <p>Immediate update. Records are <code>&lt;T, item, old, new&gt;</code>. Before the log starts, A = 100, B = 50, C = 20.</p>
        <Code
          id="ex-two-ckpt"
          file="abort_log.txt"
          code={`<T1 start>
<T1, A, 100, 150>
<T1 commit>
<checkpoint {}>
<T2 start>
<T2, B, 50, 80>
<T3 start>
<T3, C, 20, 40>
<checkpoint {T2, T3}>
<T2, A, 150, 120>
<T2 abort>
<T3 commit>
<T4 start>
<T4, B, 50, 60>
--- crash ---`}
        />
        <p>
          T2 aborted before the crash, and its rollback put A back to 150 and B back to 50 (that is why T4's old value of B is 50).
          Which checkpoint does recovery start from? Build the redo and undo lists, and give A, B and C after recovery.
        </p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="Deferred update vs immediate update?">
        <p>
          Deferred update changes the database only after a transaction commits, so recovery only redoes committed work and the log
          needs new values only. Immediate update may change the database before commit, so recovery must also undo uncommitted
          work, and the log needs old and new values. Real engines are "immediate": they write pages whenever the buffer pool needs
          room.
        </p>
      </QA>
      <QA level="mid" q="Why does recovery start from the last checkpoint?">
        <p>
          At a checkpoint every changed page was on disk, so everything committed before it is already safe. Recovery only redoes
          what came after it, and undoes unfinished transactions, following those listed in the checkpoint back to their start.
          Without checkpoints it would have to replay the whole log.
        </p>
      </QA>
      <QA level="mid" q="When is optimistic concurrency control a bad idea?">
        <p>
          When conflicts are common. Every failed validation throws away a whole transaction's work and runs it again, so under heavy
          contention (a hot seat, one popular product's stock) the system spends its time redoing work. Locks, which make
          transactions wait instead, do better there.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 1 hour)">
        <p>
          First the four exercises above, on paper, before opening any answer. A day later, recover the checkpoint stepper's log from
          a blank page, and change one record (move <code>&lt;T4 start&gt;</code> before the checkpoint) to see what changes.
        </p>
        <p>
          Optional extras: Gate Smashers DBMS (Hindi) Lec 119–120 (log-based recovery: deferred vs immediate update, checkpoints);
          solve each log in the video before the teacher does. GateOverflow's past questions on recovery and validation-based
          protocols.
        </p>
      </Callout>

      <Recap
        items={[
          <>OCC: read phase (private writes) → validate → write phase. Tj passes against an earlier Ti if Ti finished before Tj started, or Ti finished before Tj validated and wrote nothing Tj read.</>,
          <>Deferred update: changes only after commit, so redo committed work and never undo; the log holds new values only.</>,
          <>Immediate update: changes any time, so undo uncommitted work backwards and redo committed work forwards; the log holds old and new values.</>,
          <>Scan back to the last checkpoint: commit → redo list; start without a commit → undo list; listed in the checkpoint and not committed → undo, back to its start.</>,
          <>An aborted transaction never committed: undo it like any other. Redo and undo are both safe to repeat.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can recover a given log under deferred and immediate update.</>,
          <>You can build the undo and redo lists for a log with a checkpoint, including one with an abort and two checkpoints.</>,
          <>You can apply the validation test of optimistic concurrency control to three transactions and say which commit.</>,
          <>You solved the four exercises on this page before opening their answers.</>,
        ]}
      />
    </>
  );
}

export const DBMS_TX: CoreLesson[] = [
  {
    id: "acid",
    title: "Transactions and ACID",
    module: "DB-3 · Transactions",
    step: "DB-3",
    tier: 1,
    lede: "Break a ₹500 bank transfer four ways on a real database (crash, bad data, concurrency, power cut) and see which ACID guarantee saves it.",
    Body: AcidBody,
  },
  {
    id: "schedules",
    title: "Schedules and serializability",
    module: "DB-3 · Transactions",
    step: "DB-3",
    tier: 1,
    lede: "Tell good interleavings from bad ones with precedence graphs, then see how locking (2PL) and timestamps enforce the good ones, and what happens when they deadlock.",
    Body: SchedulesBody,
  },
  {
    id: "isolation",
    title: "Isolation levels and anomalies",
    module: "DB-3 · Transactions",
    step: "DB-3",
    tier: 1,
    lede: "Produce all five anomalies (dirty read, non-repeatable read, phantom, lost update, write skew) with two real Postgres sessions, see what each isolation level really does, and fix each one.",
    Body: IsolationBody,
  },
  {
    id: "acid-internals",
    title: "How ACID is implemented",
    module: "DB-3 · Transactions",
    step: "DB-3",
    tier: 1,
    lede: "Watch Postgres keep its promises: the WAL record by record, row versions with xmin/xmax on the raw page, snapshots that let readers ignore writers, and what synchronous_commit = off really costs.",
    Body: AcidInternalsBody,
  },
  {
    id: "recovery-occ",
    title: "Recovery and OCC by hand",
    module: "DB-3 · Transactions",
    step: "DB-3",
    tier: 1,
    lede: "Work the two GATE favourites with a pencil: optimistic concurrency control's validation test, and rebuilding the bank's data from a log after a crash, with deferred and immediate update, checkpoints and aborts.",
    Body: RecoveryOccBody,
  },
];
