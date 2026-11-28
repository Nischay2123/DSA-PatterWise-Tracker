import { Callout, Code, Compare, Deep, Exercise, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// DB-4 to DB-7: applying transactions and design to real systems. SQL outputs
// were run on PostgreSQL 18.4 (a scratch instance for pgbench, pg_stat_statements,
// pageinspect and the crash/lock demos). Java was compiled with JDK 26; the JDBC
// driver isn't installed here, so the 1,000-attempt races ran through pgbench
// with the same SQL the Java methods send.

/* ------------------------------------------------------------------ */
/* Lesson 1: Seat booking without double booking (DB-4)                */
/* ------------------------------------------------------------------ */

const SEAT_SCHEMA = `DROP TABLE IF EXISTS bookings, seats;   -- rerun to reset before every demo
CREATE TABLE seats (
  show_id   int  NOT NULL,
  seat      text NOT NULL,
  booked_by text,                     -- NULL = free
  version   int  NOT NULL DEFAULT 0,  -- used by fix 2 (optimistic)
  PRIMARY KEY (show_id, seat)
);
CREATE TABLE bookings (
  id        bigserial PRIMARY KEY,
  show_id   int  NOT NULL,
  seat      text NOT NULL,
  user_name text NOT NULL
);
INSERT INTO seats (show_id, seat) VALUES (1, 'A7'), (1, 'A8');`;

const NAIVE_JAVA = `// Naive: check, then book. Two threads can both see "free".
static boolean bookNaive(Connection c, String user) throws SQLException {
    c.setAutoCommit(false);
    try (PreparedStatement check = c.prepareStatement(
            "SELECT booked_by FROM seats WHERE show_id = 1 AND seat = 'A7'")) {
        ResultSet rs = check.executeQuery();
        rs.next();
        if (rs.getString(1) != null) { c.rollback(); return false; }   // taken
    }
    claim(c, user);                                                    // both threads get here
    c.commit();
    return true;
}

static void claim(Connection c, String user) throws SQLException {
    try (PreparedStatement upd = c.prepareStatement(
            "UPDATE seats SET booked_by = ? WHERE show_id = 1 AND seat = 'A7'")) {
        upd.setString(1, user);
        upd.executeUpdate();
    }
    insertBooking(c, user);           // INSERT INTO bookings (show_id, seat, user_name) ...
}`;

const RACE_JAVA = `// 1,000 threads try to book A7 at the same moment. Expect exactly 1 winner.
static int race(Booker booker) throws Exception {
    Semaphore connections = new Semaphore(80);          // stay under max_connections
    CountDownLatch start = new CountDownLatch(1);
    AtomicInteger winners = new AtomicInteger();
    List<Future<?>> results = new ArrayList<>();
    try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
        for (int i = 0; i < 1000; i++) {
            String user = "user" + i;
            results.add(pool.submit(() -> {
                start.await();                           // everyone waits here...
                connections.acquire();
                try (Connection c = DriverManager.getConnection(URL)) {
                    if (booker.book(c, user)) winners.incrementAndGet();
                } finally {
                    connections.release();
                }
                return null;
            }));
        }
        start.countDown();                               // ...then all 1,000 go at once
        for (Future<?> r : results) r.get();             // rethrows any task's exception
    }
    return winners.get();
}`;

const NAIVE_PGB = `\\set uid random(1, 1000000)
BEGIN;
SELECT (booked_by IS NULL)::int AS free FROM seats WHERE show_id = 1 AND seat = 'A7' \\gset
\\if :free = 1
\\sleep 5 ms
UPDATE seats SET booked_by = 'user' || :uid WHERE show_id = 1 AND seat = 'A7';
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'user' || :uid);
\\endif
COMMIT;`;

const FU_JAVA = `// Fix 1, pessimistic: FOR UPDATE makes the second thread wait at the SELECT.
static boolean bookForUpdate(Connection c, String user) throws SQLException {
    c.setAutoCommit(false);
    try (PreparedStatement check = c.prepareStatement(
            "SELECT booked_by FROM seats WHERE show_id = 1 AND seat = 'A7' FOR UPDATE")) {
        ResultSet rs = check.executeQuery();                           // waits for the lock
        rs.next();
        if (rs.getString(1) != null) { c.rollback(); return false; }
    }
    claim(c, user);
    c.commit();                                                        // releases the lock
    return true;
}`;

const OPT_JAVA = `// Fix 2, optimistic: remember the version, write only if it is unchanged.
static boolean bookOptimistic(Connection c, String user) throws SQLException {
    c.setAutoCommit(false);
    int version;
    try (PreparedStatement read = c.prepareStatement(
            "SELECT booked_by, version FROM seats WHERE show_id = 1 AND seat = 'A7'")) {
        ResultSet rs = read.executeQuery();                            // no lock taken
        rs.next();
        if (rs.getString(1) != null) { c.rollback(); return false; }
        version = rs.getInt(2);
    }
    try (PreparedStatement upd = c.prepareStatement(
            "UPDATE seats SET booked_by = ?, version = version + 1 " +
            "WHERE show_id = 1 AND seat = 'A7' AND version = ?")) {
        upd.setString(1, user);
        upd.setInt(2, version);
        if (upd.executeUpdate() == 0) { c.rollback(); return false; }  // 0 rows: someone won first
    }
    insertBooking(c, user);
    c.commit();
    return true;
}`;

const UNIQUE_JAVA = `// Fix 3, constraint: UNIQUE (show_id, seat) on bookings. The loser gets SQLSTATE 23505.
static boolean bookUnique(Connection c, String user) throws SQLException {
    c.setAutoCommit(true);
    try {
        insertBooking(c, user);
        return true;
    } catch (SQLException e) {
        if ("23505".equals(e.getSQLState())) return false;            // seat already taken
        throw e;
    }
}`;

const SER_JAVA = `// Fix 4: the naive code, run under SERIALIZABLE and retried on 40001 or 40P01.
static boolean bookSerializable(Connection c, String user) throws SQLException {
    c.setTransactionIsolation(Connection.TRANSACTION_SERIALIZABLE);
    for (int attempt = 1; ; attempt++) {
        try {
            return bookNaive(c, user);
        } catch (SQLException e) {
            c.rollback();
            String state = e.getSQLState();         // 40001 = serialization failure, 40P01 = deadlock
            if (!("40001".equals(state) || "40P01".equals(state)) || attempt == 10) throw e;
        }
    }
}`;

const SEAT_FULL = `import java.sql.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

public class SeatBooking {
    static final String URL = "jdbc:postgresql://localhost:5432/postgres?user=postgres";

    // Naive: check, then book. Two threads can both see "free".
    static boolean bookNaive(Connection c, String user) throws SQLException {
        c.setAutoCommit(false);
        try (PreparedStatement check = c.prepareStatement(
                "SELECT booked_by FROM seats WHERE show_id = 1 AND seat = 'A7'")) {
            ResultSet rs = check.executeQuery();
            rs.next();
            if (rs.getString(1) != null) { c.rollback(); return false; }   // taken
        }
        claim(c, user);                                                    // both threads get here
        c.commit();
        return true;
    }

    // Fix 1, pessimistic: FOR UPDATE makes the second thread wait at the SELECT.
    static boolean bookForUpdate(Connection c, String user) throws SQLException {
        c.setAutoCommit(false);
        try (PreparedStatement check = c.prepareStatement(
                "SELECT booked_by FROM seats WHERE show_id = 1 AND seat = 'A7' FOR UPDATE")) {
            ResultSet rs = check.executeQuery();                           // waits for the lock
            rs.next();
            if (rs.getString(1) != null) { c.rollback(); return false; }
        }
        claim(c, user);
        c.commit();                                                        // releases the lock
        return true;
    }

    // Fix 2, optimistic: remember the version, write only if it is unchanged.
    static boolean bookOptimistic(Connection c, String user) throws SQLException {
        c.setAutoCommit(false);
        int version;
        try (PreparedStatement read = c.prepareStatement(
                "SELECT booked_by, version FROM seats WHERE show_id = 1 AND seat = 'A7'")) {
            ResultSet rs = read.executeQuery();                            // no lock taken
            rs.next();
            if (rs.getString(1) != null) { c.rollback(); return false; }
            version = rs.getInt(2);
        }
        try (PreparedStatement upd = c.prepareStatement(
                "UPDATE seats SET booked_by = ?, version = version + 1 " +
                "WHERE show_id = 1 AND seat = 'A7' AND version = ?")) {
            upd.setString(1, user);
            upd.setInt(2, version);
            if (upd.executeUpdate() == 0) { c.rollback(); return false; }  // 0 rows: someone won first
        }
        insertBooking(c, user);
        c.commit();
        return true;
    }

    // Fix 3, constraint: UNIQUE (show_id, seat) on bookings. The loser gets SQLSTATE 23505.
    static boolean bookUnique(Connection c, String user) throws SQLException {
        c.setAutoCommit(true);
        try {
            insertBooking(c, user);
            return true;
        } catch (SQLException e) {
            if ("23505".equals(e.getSQLState())) return false;            // seat already taken
            throw e;
        }
    }

    // Fix 4: the naive code, run under SERIALIZABLE and retried on 40001 or 40P01.
    static boolean bookSerializable(Connection c, String user) throws SQLException {
        c.setTransactionIsolation(Connection.TRANSACTION_SERIALIZABLE);
        for (int attempt = 1; ; attempt++) {
            try {
                return bookNaive(c, user);
            } catch (SQLException e) {
                c.rollback();
                String state = e.getSQLState();     // 40001 = serialization failure, 40P01 = deadlock
                if (!("40001".equals(state) || "40P01".equals(state)) || attempt == 10) throw e;
            }
        }
    }

    static void claim(Connection c, String user) throws SQLException {
        try (PreparedStatement upd = c.prepareStatement(
                "UPDATE seats SET booked_by = ? WHERE show_id = 1 AND seat = 'A7'")) {
            upd.setString(1, user);
            upd.executeUpdate();
        }
        insertBooking(c, user);
    }

    static void insertBooking(Connection c, String user) throws SQLException {
        try (PreparedStatement ins = c.prepareStatement(
                "INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', ?)")) {
            ins.setString(1, user);
            ins.executeUpdate();
        }
    }

    interface Booker { boolean book(Connection c, String user) throws SQLException; }

    // 1,000 threads try to book A7 at the same moment. Expect exactly 1 winner.
    static int race(Booker booker) throws Exception {
        Semaphore connections = new Semaphore(80);          // stay under max_connections
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger winners = new AtomicInteger();
        List<Future<?>> results = new ArrayList<>();
        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 1000; i++) {
                String user = "user" + i;
                results.add(pool.submit(() -> {
                    start.await();                           // everyone waits here...
                    connections.acquire();
                    try (Connection c = DriverManager.getConnection(URL)) {
                        if (booker.book(c, user)) winners.incrementAndGet();
                    } finally {
                        connections.release();
                    }
                    return null;
                }));
            }
            start.countDown();                               // ...then all 1,000 go at once
            for (Future<?> r : results) r.get();             // rethrows any task's exception
        }
        return winners.get();
    }

    static void reset(boolean unique) throws SQLException {
        try (Connection c = DriverManager.getConnection(URL); Statement s = c.createStatement()) {
            s.execute("TRUNCATE bookings");
            s.execute("UPDATE seats SET booked_by = NULL, version = 0");
            s.execute("ALTER TABLE bookings DROP CONSTRAINT IF EXISTS one_booking_per_seat");
            if (unique) s.execute("ALTER TABLE bookings ADD CONSTRAINT one_booking_per_seat UNIQUE (show_id, seat)");
        }
    }

    public static void main(String[] args) throws Exception {
        Map<String, Booker> fixes = new LinkedHashMap<>();
        fixes.put("naive", SeatBooking::bookNaive);
        fixes.put("for update", SeatBooking::bookForUpdate);
        fixes.put("optimistic", SeatBooking::bookOptimistic);
        fixes.put("unique", SeatBooking::bookUnique);
        fixes.put("serializable", SeatBooking::bookSerializable);
        for (var fix : fixes.entrySet()) {
            reset(fix.getKey().equals("unique"));
            System.out.printf("%-12s users told 'booked' = %d%n", fix.getKey(), race(fix.getValue()));
        }
    }
}`;

const PGB_FORUPDATE = `\\set uid random(1, 1000000)
BEGIN;
SELECT (booked_by IS NULL)::int AS free FROM seats WHERE show_id = 1 AND seat = 'A7' FOR UPDATE \\gset
\\if :free = 1
\\sleep 5 ms
UPDATE seats SET booked_by = 'user' || :uid WHERE show_id = 1 AND seat = 'A7';
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'user' || :uid);
\\endif
COMMIT;`;

const PGB_OPTIMISTIC = `\\set uid random(1, 1000000)
SELECT (booked_by IS NULL)::int AS free, version AS v FROM seats WHERE show_id = 1 AND seat = 'A7' \\gset
\\if :free = 1
\\sleep 5 ms
BEGIN;
WITH u AS (
  UPDATE seats SET booked_by = 'user' || :uid, version = version + 1
  WHERE show_id = 1 AND seat = 'A7' AND version = :v
  RETURNING 1)
SELECT count(*) AS won FROM u \\gset
\\if :won = 1
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'user' || :uid);
\\endif
COMMIT;
\\endif`;

const PGB_UNIQUE = `\\set uid random(1, 1000000)
\\sleep 5 ms
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'user' || :uid)
ON CONFLICT (show_id, seat) DO NOTHING;`;

const PGB_SERIALIZABLE = `\\set uid random(1, 1000000)
BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT (booked_by IS NULL)::int AS free FROM seats WHERE show_id = 1 AND seat = 'A7' \\gset
\\if :free = 1
\\sleep 5 ms
UPDATE seats SET booked_by = 'user' || :uid WHERE show_id = 1 AND seat = 'A7';
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'user' || :uid);
\\endif
COMMIT;`;

const PAYMENTS_SQL = `DROP TABLE IF EXISTS payments;   -- rerun to reset
CREATE TABLE payments (
  id           bigserial PRIMARY KEY,
  request_id   uuid NOT NULL UNIQUE,       -- idempotency key, made by the phone when Priya taps Pay
  booking_id   bigint NOT NULL,
  amount_paise int  NOT NULL,
  status       text NOT NULL DEFAULT 'processing',  -- processing -> succeeded / failed
  response     jsonb                         -- what we told the client the first time
);`;

function SeatBookingBody() {
  return (
    <>
      <Scenario
        title="Friday 7 pm: 1,000 fans, one seat A7"
        cast={[
          ["seats", "one row per seat per show: booked_by (NULL = free) and a version number"],
          ["bookings", "one row per ticket sold; the customer gets an SMS for every row here"],
          ["Priya and Rahul", "two users who tap 'Book A7' in the same second"],
          ["SeatBooking.java", "the booking service: one method per strategy, plus a 1,000-thread race"],
          ["pgbench", "Postgres's load tool: 250 connections × 4 attempts = 1,000 concurrent bookings"],
        ]}
      >
        <p>
          You run the booking service for a movie-ticket app. A blockbuster opens, and thousands of people try to grab the same good
          seats at once. If two of them both get a confirmation SMS for seat A7, one will be standing in the aisle at the show. This
          project builds the naive service, proves it double-books, then fixes it four ways and measures each fix with 1,000
          concurrent attempts.
        </p>
      </Scenario>
      <Code id="schema" file="schema.sql" code={SEAT_SCHEMA} note="Every demo and every pgbench run below starts from a fresh schema.sql: seat A7 free, no bookings." />

      <h2>The bug: check, then act</h2>
      <p>
        The natural code reads the seat, and if it's free, books it. Between the read and the write there is a gap, and another
        request can read the same "free" in that gap. This is the <strong>check-then-act</strong> race from{" "}
        <a href="#/os/threads-locks">OS concurrency</a>, with the
        database row as the shared variable.
      </p>
      <Code id="naive" file="SeatBooking.java" code={NAIVE_JAVA} hl="8,10" />
      <p>We ran Priya's and Rahul's requests as two psql sessions, Rahul one second behind:</p>
      <Compare>
        <Side title="Session A (Priya)">
          <Code
            id="dbl-a"
            file="psql"
            code={`BEGIN;
SELECT booked_by FROM seats WHERE show_id = 1 AND seat = 'A7';
-- (2 s: payment page)
UPDATE seats SET booked_by = 'Priya' WHERE show_id = 1 AND seat = 'A7';
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'Priya');
COMMIT;`}
            output={` booked_by
-----------
 `}
          />
        </Side>
        <Side title="Session B (Rahul, 1 s later)">
          <Code
            id="dbl-b"
            file="psql"
            code={`BEGIN;
SELECT booked_by FROM seats WHERE show_id = 1 AND seat = 'A7';
-- (2 s: payment page)
UPDATE seats SET booked_by = 'Rahul' WHERE show_id = 1 AND seat = 'A7';
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'Rahul');
COMMIT;`}
            output={` booked_by
-----------
 `}
          />
        </Side>
      </Compare>
      <Code
        id="dbl-after"
        file="psql"
        code={`SELECT id, seat, user_name FROM bookings ORDER BY id;`}
        output={` id | seat | user_name
----+------+-----------
  1 | A7   | Priya
  2 | A7   | Rahul`}
        outputKind="runtime"
        note="Both saw booked_by empty (NULL), both booked, both got an SMS. Rahul's UPDATE even overwrote Priya's name in seats: a lost update on top of the double booking."
      />
      <Flow
        caption={<>The double booking as a timeline. Default READ COMMITTED doesn't stop it: each SELECT saw the latest committed data, which really was "free".</>}
        chart={`sequenceDiagram
  participant P as Priya
  participant DB as seat A7
  participant R as Rahul
  P->>DB: SELECT booked_by → NULL (free)
  R->>DB: SELECT booked_by → NULL (free)
  P->>DB: UPDATE booked_by = Priya, INSERT booking, COMMIT
  R->>DB: UPDATE booked_by = Rahul, INSERT booking, COMMIT
  Note over DB: two bookings for A7`}
      />
      <Callout kind="trap" title="Why not just synchronized in Java?">
        <p>
          A <code>synchronized</code> block or <code>ReentrantLock</code> only stops threads <em>inside one JVM</em>. Production runs 3–30
          copies of the service behind a load balancer, plus admin scripts and batch jobs that write the same table. The only place
          every writer meets is the database, so the lock (or the rule) must live there.
        </p>
      </Callout>

      <h2>The test: 1,000 bookings at the same instant</h2>
      <p>
        One run proves little; races are about probability. The test fires 1,000 booking attempts at once and counts how many users
        were told "booked". The right answer is always <strong>1</strong>. In Java: 1,000 virtual threads wait on a latch, then all
        start together (a semaphore keeps open connections under Postgres's <code>max_connections</code>):
      </p>
      <Code id="race" file="SeatBooking.java" code={RACE_JAVA} hl="11,21-22" note="Compiled with javac (JDK 26), but not executed for this course: the machine that built it has no PostgreSQL JDBC driver. Every number on this page comes from the pgbench equivalent below. The complete runnable file, with the run command, is in the 'Build it' box at the end." />
      <p>
        The same race with <code>pgbench</code>: each "transaction" below is one booking attempt doing exactly what{" "}
        <code>bookNaive</code> does. The 5 ms sleep stands in for the app's own work between check and book (rendering, a fraud check).
      </p>
      <Code
        id="naive-pgb"
        file="naive.pgb"
        lang="sql"
        code={NAIVE_PGB}
        output={`$ pgbench -n -c 250 -j 10 -t 4 -f naive.pgb
number of transactions actually processed: 1000/1000
number of failed transactions: 0 (0.000%)

 bookings_for_a7 | users_told_yes
-----------------+----------------
             157 |            157`}
        outputKind="runtime"
        note="Real run: one seat, 157 confirmed tickets. Your number will vary run to run; it is never reliably 1."
      />
      <Callout kind="warn" title="250 connections needs max_connections above 250">
        <p>
          These runs used a scratch server with <code>max_connections = 300</code>. A default Postgres allows only 100, and pgbench
          aborts if it can't connect. Either raise it (<code>ALTER SYSTEM SET max_connections = 300;</code> then restart) or keep 1,000
          attempts with fewer clients: <code>pgbench -n -c 50 -j 10 -t 20 -f naive.pgb</code>. We ran that too: 50 users were told
          "booked" for A7. Reset the tables with <code>schema.sql</code> before every run.
        </p>
      </Callout>

      <h2>Fix 1: pessimistic lock, SELECT … FOR UPDATE</h2>
      <p>
        Add two words to the check. <code>FOR UPDATE</code> locks the seat row until the transaction ends, so the second request{" "}
        <em>waits</em> at its SELECT, and when it gets the row it reads the committed result: Priya.
      </p>
      <Code id="fu" file="SeatBooking.java" code={FU_JAVA} hl="5" />
      <Code
        id="fu-b"
        file="psql (session B, Rahul, 1 s after Priya locked)"
        lang="sql"
        code={`BEGIN;
\\timing on
SELECT booked_by FROM seats WHERE show_id = 1 AND seat = 'A7' FOR UPDATE;
\\timing off
-- booked_by is not NULL: tell Rahul the seat is gone
ROLLBACK;`}
        output={` booked_by
-----------
 Priya

Time: 1002.371 ms (00:01.002)`}
        note="Rahul's SELECT blocked for about a second until Priya committed, then returned her name. bookings ends with one row: Priya."
      />
      <Flow
        caption={<>FOR UPDATE turns check-then-act into a critical section. Requests for A7 line up; requests for A8 don't wait at all, because the lock is per row.</>}
        chart={`sequenceDiagram
  participant P as Priya
  participant DB as seat A7
  participant R as Rahul
  P->>DB: SELECT ... FOR UPDATE → free (row locked)
  R->>DB: SELECT ... FOR UPDATE
  Note over R,DB: Rahul waits
  P->>DB: UPDATE, INSERT booking, COMMIT (lock released)
  DB-->>R: booked_by = Priya
  R->>DB: ROLLBACK → "sorry, A7 is taken"`}
      />
      <Callout kind="warn" title="FOR UPDATE does nothing in autocommit">
        <p>
          With autocommit on, the SELECT is its own transaction: the lock is taken and released in the same statement, and the race is
          back. FOR UPDATE only protects you between it and the COMMIT of an explicit transaction.
        </p>
      </Callout>

      <h2>Fix 2: optimistic lock, a version column</h2>
      <p>
        Don't lock while reading. Remember the row's <code>version</code>, and make the write conditional on it being unchanged. If
        someone else booked first, they bumped the version, your <code>WHERE version = ?</code> matches nothing, and the UPDATE
        reports <strong>0 rows</strong>.
      </p>
      <Code id="opt" file="SeatBooking.java" code={OPT_JAVA} hl="14,17" />
      <Code
        id="opt-sql"
        file="psql"
        code={`SELECT booked_by, version FROM seats WHERE show_id = 1 AND seat = 'A7';
UPDATE seats SET booked_by = 'Priya', version = version + 1
WHERE show_id = 1 AND seat = 'A7' AND version = 0;     -- Priya read version 0
UPDATE seats SET booked_by = 'Rahul', version = version + 1
WHERE show_id = 1 AND seat = 'A7' AND version = 0;     -- Rahul also read version 0
SELECT booked_by, version FROM seats WHERE show_id = 1 AND seat = 'A7';`}
        output={` booked_by | version
-----------+---------
           |       0

UPDATE 1
UPDATE 0

 booked_by | version
-----------+---------
 Priya     |       1`}
      />
      <Flow
        caption={<>Optimistic locking: nobody waits during the read. If both UPDATEs arrive together, the second waits only for the first's short row lock, then re-checks <code>version = 0</code> against the new row (version 1) and matches nothing.</>}
        chart={`sequenceDiagram
  participant P as Priya
  participant DB as seat A7
  participant R as Rahul
  P->>DB: SELECT → free, version 0
  R->>DB: SELECT → free, version 0
  P->>DB: UPDATE ... WHERE version = 0 → 1 row, COMMIT
  R->>DB: UPDATE ... WHERE version = 0 → 0 rows
  R->>R: 0 rows = lost the race → "A7 is taken"`}
      />
      <Callout kind="tip" title="JPA does this for you">
        <p>
          Annotate a field with <code>@Version</code> in a JPA entity and Hibernate adds <code>AND version = ?</code> to every UPDATE; 0
          rows becomes an <code>OptimisticLockException</code>.
        </p>
      </Callout>

      <h2>Fix 3: let a UNIQUE constraint say no</h2>
      <p>
        The simplest fix doesn't touch the seats table at all. Declare that a (show, seat) pair may appear in bookings only once, and
        just INSERT. The database's unique index decides the race; the loser gets error <code>23505</code>. It is the same idea as the
        library's <code>one_open_loan_per_copy</code> index in <a href="#/dbms/er-to-tables">From ER diagram to tables</a>.
      </p>
      <Code
        id="unique-sql"
        file="psql"
        code={`ALTER TABLE bookings ADD CONSTRAINT one_booking_per_seat UNIQUE (show_id, seat);
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'Priya');
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'Rahul');
\\echo SQLSTATE :LAST_ERROR_SQLSTATE`}
        output={`INSERT 0 1
ERROR:  duplicate key value violates unique constraint "one_booking_per_seat"
DETAIL:  Key (show_id, seat)=(1, A7) already exists.
SQLSTATE 23505`}
      />
      <Code id="unique" file="SeatBooking.java" code={UNIQUE_JAVA} hl="8" />
      <Flow
        caption={<>The unique index is the arbiter. If both INSERTs race, the second waits for the first transaction to finish, then fails (or succeeds, if the first rolled back).</>}
        chart={`sequenceDiagram
  participant P as Priya
  participant IX as unique index (show_id, seat)
  participant R as Rahul
  P->>IX: INSERT (1, A7) → ok
  R->>IX: INSERT (1, A7)
  IX-->>R: ERROR 23505 duplicate key
  R->>R: catch 23505 → "A7 is taken"`}
      />
      <h2 id="idempotency">The same trick makes retries safe: idempotent payments</h2>
      <p>
        Priya's booking needs a ₹250 payment. Her phone sends "pay", the network hiccups, the app times out and sends it again; or she
        double-taps. Without protection the server charges her twice. A request is <strong>idempotent</strong> if doing it twice has
        the same effect as doing it once. The tool is the same UNIQUE constraint, on a key that names the <em>request</em>:
      </p>
      <Points>
        <li>
          The phone creates a random <strong>idempotency key</strong> (a UUID) when Priya taps Pay, and sends that same key with every
          retry of that tap (often as an <code>Idempotency-Key</code> header). A new tap gets a new key.
        </li>
        <li>
          The server stores the key in a <code>UNIQUE</code> column. The first request claims it with{" "}
          <code>INSERT … ON CONFLICT (request_id) DO NOTHING RETURNING id</code>: a returned id means "I'm first", 0 rows means
          "duplicate".
        </li>
        <li>
          The first request commits that row at once (status <code>processing</code>), calls the payment gateway <em>outside</em> any
          transaction, then saves the outcome and the exact response it sent.
        </li>
        <li>
          A duplicate never charges again: it reads the stored row and returns the saved response, or "still processing, try again"
          if there isn't one yet.
        </li>
      </Points>
      <Code id="payments" file="payments.sql" code={PAYMENTS_SQL} />
      <p>
        Real two-session run. Session A is the first attempt; to make the race visible it keeps its claiming transaction open for 2
        seconds. Session B is the retry, arriving at t = 1 with the same key.
      </p>
      <Compare>
        <Side title="Session A: first attempt">
          <Code
            id="idem-a"
            file="psql"
            code={`BEGIN;
INSERT INTO payments (request_id, booking_id, amount_paise)
VALUES ('5f0c2a7e-8d1b-4c3a-9e2f-1a2b3c4d5e6f', 1, 25000)
ON CONFLICT (request_id) DO NOTHING
RETURNING id;
-- (t = 2)
COMMIT;
-- gateway called outside the transaction; at t = 3:
UPDATE payments SET status = 'succeeded',
       response = '{"payment_id": 1, "status": "succeeded"}'
WHERE request_id = '5f0c2a7e-8d1b-4c3a-9e2f-1a2b3c4d5e6f';`}
            output={` id
----
  1`}
          />
        </Side>
        <Side title="Session B: the retry (t = 1)">
          <Code
            id="idem-b"
            file="psql"
            code={`\\timing on
INSERT INTO payments (request_id, booking_id, amount_paise)
VALUES ('5f0c2a7e-8d1b-4c3a-9e2f-1a2b3c4d5e6f', 1, 25000)
ON CONFLICT (request_id) DO NOTHING
RETURNING id;
\\timing off
SELECT id, status, response FROM payments
WHERE request_id = '5f0c2a7e-8d1b-4c3a-9e2f-1a2b3c4d5e6f';
-- (t = 4) ask again
SELECT id, status, response FROM payments
WHERE request_id = '5f0c2a7e-8d1b-4c3a-9e2f-1a2b3c4d5e6f';`}
            output={` id
----
(0 rows)

Time: 1004.139 ms (00:01.004)

 id |   status   | response
----+------------+----------
  1 | processing |

 id |  status   |                 response
----+-----------+------------------------------------------
  1 | succeeded | {"status": "succeeded", "payment_id": 1}`}
          />
        </Side>
      </Compare>
      <p>
        B's INSERT <strong>waited about a second</strong>: the unique index made it wait until A's claiming transaction committed,
        and only then reported "conflict, nothing inserted". If A had rolled back instead, B's INSERT would have succeeded and B would
        have become the first attempt. So two copies of the same request can never both think they're first.
      </p>
      <Flow
        caption={<>The retry protocol. The duplicate is answered from the stored row; the gateway is called once.</>}
        chart={`sequenceDiagram
  participant Ph as Priya's phone
  participant S as booking service
  participant DB as payments
  participant G as payment gateway
  Ph->>S: pay, key 5f0c...
  S->>DB: INSERT ... ON CONFLICT DO NOTHING → id 1, COMMIT
  S->>G: charge ₹250 (key 5f0c...)
  Ph->>S: timeout, retry with key 5f0c...
  S->>DB: INSERT ... → 0 rows (duplicate)
  S->>DB: SELECT status, response
  S-->>Ph: still processing, retry later
  G-->>S: succeeded
  S->>DB: UPDATE status, response
  Ph->>S: retry with key 5f0c...
  S-->>Ph: stored response: succeeded`}
      />
      <p>
        One more case: a buggy client reuses the key for a <em>different</em> request. Detect it by comparing the stored payload
        (or a hash of it) with the new one:
      </p>
      <Code
        id="idem-diff"
        file="psql"
        code={`INSERT INTO payments (request_id, booking_id, amount_paise)
VALUES ('5f0c2a7e-8d1b-4c3a-9e2f-1a2b3c4d5e6f', 1, 99900)
ON CONFLICT (request_id) DO NOTHING
RETURNING id;
SELECT amount_paise, amount_paise = 99900 AS same_payload
FROM payments WHERE request_id = '5f0c2a7e-8d1b-4c3a-9e2f-1a2b3c4d5e6f';`}
        output={` id
----
(0 rows)

 amount_paise | same_payload
--------------+--------------
        25000 | f`}
        note="Same key, different amount: reject it (HTTP 422) instead of returning the old response, which would be for a different request."
      />
      <Table
        head={["Decision", "Trade-off"]}
        rows={[
          ["How long to keep keys", "long enough to cover every client retry (often 24 hours to a few days); then delete old rows so the unique index doesn't grow forever. A retry after the purge would be treated as new."],
          ["Commit the claim before calling the gateway", "a duplicate waits milliseconds, not the gateway's 30 seconds, and no connection is held during the call. But a crash between the claim and the gateway call leaves a 'processing' row that a recovery job must check with the gateway."],
          ["Store the full response", "duplicates get byte-identical answers; costs storage per request."],
          ["Scope of the key", "unique per user or merchant, not globally, if keys come from many clients you don't control: UNIQUE (user_id, request_id)."],
          ["Pass the key downstream", "real gateways accept their own idempotency key; send the same one so their side is safe too."],
        ]}
      />

      <h2>Fix 4: SERIALIZABLE plus retry</h2>
      <p>
        Keep the naive code exactly as it was and run it at SERIALIZABLE, retrying on SQLSTATE 40001. Be precise about <em>why</em>{" "}
        it works here: both transactions UPDATE the same seats row, and Postgres's <strong>first-updater-wins</strong> rule aborts the
        second writer of a row that changed after its snapshot. That is the same check REPEATABLE READ already does (the lost update
        in the <a href="#/dbms/isolation">isolation lesson</a>), not SSI's read/write tracking. We ran Rahul's side at both levels and got the same error:
      </p>
      <Code id="ser" file="SeatBooking.java" code={SER_JAVA} hl="3,8-10" />
      <Code
        id="ser-psql"
        file="psql (session B, Rahul, 1 s behind Priya, SERIALIZABLE)"
        lang="sql"
        code={`BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT booked_by FROM seats WHERE show_id = 1 AND seat = 'A7';
UPDATE seats SET booked_by = 'Rahul' WHERE show_id = 1 AND seat = 'A7';
\\echo SQLSTATE :SQLSTATE
ROLLBACK;`}
        output={` booked_by
-----------
 

ERROR:  could not serialize access due to concurrent update
SQLSTATE 40001`}
        note="Rahul's UPDATE waited for Priya's transaction, saw that she had committed a change to the row, and failed. The same script at REPEATABLE READ printed the identical error. bookings ends with one row: Priya."
      />
      <Code
        id="ser-pgb"
        file="Terminal"
        code={`$ pgbench -n -c 250 -j 10 -t 4 -f serializable.pgb --max-tries=1000`}
        output={`number of transactions actually processed: 1000/1000
number of failed transactions: 0 (0.000%)
number of transactions retried: 247 (24.700%)

 bookings_for_a7 | users_told_yes
-----------------+----------------
               1 |              1`}
        note="serializable.pgb is naive.pgb with BEGIN ISOLATION LEVEL SERIALIZABLE (listed under the results table). pgbench's --max-tries retries 40001 errors automatically, the way the Java loop does. A quarter of the attempts had to run twice."
      />
      <Flow
        caption={<>SERIALIZABLE + retry on this schema. The loser is aborted at its UPDATE (first updater wins), rolled back completely and re-run from the top; on the second run its SELECT sees Priya.</>}
        chart={`sequenceDiagram
  participant P as Priya (SERIALIZABLE)
  participant DB as seat A7
  participant R as Rahul (SERIALIZABLE)
  P->>DB: SELECT → free
  R->>DB: SELECT → free
  P->>DB: UPDATE, INSERT, COMMIT → ok
  R->>DB: UPDATE same row
  DB-->>R: ERROR 40001 could not serialize access due to concurrent update
  R->>DB: ROLLBACK, retry: SELECT → Priya
  R->>R: "A7 is taken"`}
      />
      <h3>Where SERIALIZABLE really earns its keep</h3>
      <p>
        Now drop the shared row: no seats UPDATE, no UNIQUE constraint. Each booking just counts the existing bookings for A7 and
        inserts if the count is 0. Two inserts are two <em>different</em> new rows, so first-updater-wins has nothing to catch, and
        REPEATABLE READ lets both through. This is write skew (the two doctors of the{" "}
        <a href="#/dbms/isolation">isolation lesson</a>), and only SSI stops it. Real runs, Rahul 1 s behind Priya:
      </p>
      <Compare>
        <Side kind="bad" title="REPEATABLE READ">
          <Code
            id="cnt-rr"
            file="psql (session B, Rahul)"
            lang="sql"
            code={`BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM bookings WHERE show_id = 1 AND seat = 'A7';
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'Rahul');
COMMIT;
SELECT id, seat, user_name FROM bookings ORDER BY id;   -- after both`}
            output={` count
-------
     0

 id | seat | user_name
----+------+-----------
  1 | A7   | Priya
  2 | A7   | Rahul`}
            outputKind="runtime"
          />
        </Side>
        <Side kind="good" title="SERIALIZABLE">
          <Code
            id="cnt-ser"
            file="psql (session B, Rahul)"
            lang="sql"
            code={`BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT count(*) FROM bookings WHERE show_id = 1 AND seat = 'A7';
INSERT INTO bookings (show_id, seat, user_name) VALUES (1, 'A7', 'Rahul');
COMMIT;
SELECT id, seat, user_name FROM bookings ORDER BY id;   -- after both`}
            output={` count
-------
     0

ERROR:  could not serialize access due to read/write dependencies among transactions
DETAIL:  Reason code: Canceled on identification as a pivot, during write.
HINT:  The transaction might succeed if retried.

 id | seat | user_name
----+------+-----------
  1 | A7   | Priya`}
          />
        </Side>
      </Compare>
      <p>
        SSI noticed that each transaction read something (the count) that the other one then changed (by inserting), and aborted
        Rahul. On retry his count is 1 and the code refuses. This is the case where SERIALIZABLE is worth its retries: the rule is
        about rows that don't exist yet, so there is nothing to lock.
      </p>

      <h2>Results: 1,000 attempts per fix</h2>
      <Rows
        title="pgbench, 250 connections × 4 attempts, all on seat A7 (real runs)"
        head={["strategy", "users told 'booked'", "failed", "retried", "double bookings"]}
        rows={[
          ["naive (check, then book)", 157, 0, 0, 156],
          ["1 · SELECT … FOR UPDATE", 1, 0, 0, 0],
          ["2 · optimistic version", 1, 0, 0, 0],
          ["3 · UNIQUE (show_id, seat)", 1, 0, 0, 0],
          ["4 · SERIALIZABLE + retry", 1, 0, 247, 0],
        ]}
        hl={[1]}
        note="The UNIQUE run used INSERT … ON CONFLICT (show_id, seat) DO NOTHING, which is the SQL form of 'catch 23505'. Throughput numbers aren't comparable here (everyone fights over one row), so they're left out."
      />
      <p>
        The four scripts behind the table (naive.pgb is above). Reset with <code>schema.sql</code> before each run; for the UNIQUE run,
        also add the constraint first: <code>ALTER TABLE bookings ADD CONSTRAINT one_booking_per_seat UNIQUE (show_id, seat);</code>
      </p>
      <Compare>
        <Side title="forupdate.pgb">
          <Code id="pgb-fu" file="forupdate.pgb" lang="sql" code={PGB_FORUPDATE} hl="3" />
        </Side>
        <Side title="optimistic.pgb">
          <Code id="pgb-opt" file="optimistic.pgb" lang="sql" code={PGB_OPTIMISTIC} hl="6-10" />
        </Side>
      </Compare>
      <Compare>
        <Side title="unique.pgb">
          <Code id="pgb-uq" file="unique.pgb" lang="sql" code={PGB_UNIQUE} hl="3-4" />
        </Side>
        <Side title="serializable.pgb">
          <Code id="pgb-ser" file="serializable.pgb" lang="sql" code={PGB_SERIALIZABLE} hl="2" note="Run with --max-tries=1000 so 40001 errors are retried." />
        </Side>
      </Compare>
      <Table
        head={["", "FOR UPDATE", "Optimistic version", "UNIQUE constraint", "SERIALIZABLE + retry"]}
        rows={[
          ["What the loser sees", "waits, then 'taken'", "0 rows → 'taken' (or retry)", "error 23505 → 'taken'", "40001 → retry → 'taken'"],
          ["Under heavy contention", "a queue forms on the hot row", "fine if a loss ends the attempt; costly if you retry", "best: one index probe", "many retries (247 of 1,000 here)"],
          ["Extra latency", "the wait for the lock holder", "none for the winner", "≈ none", "retries + SSI bookkeeping"],
          ["Code complexity", "low", "medium (version column, 0-row check)", "lowest", "retry wrapper; whole transaction must be safe to re-run"],
          ["Protects writers that forget the rule?", "✗", "✗", "✓ every INSERT, even ad-hoc SQL", "only transactions run at SERIALIZABLE"],
          ["Deadlock risk (one booking, several seats)", "yes, if two bookings lock seats in different orders", "yes, same reason: each UPDATE locks its row", "yes: we saw it with opposite-order INSERTs", "yes: SERIALIZABLE still takes row locks (run below)"],
        ]}
      />
      <h3>SERIALIZABLE does not stop deadlocks</h3>
      <p>
        It is tempting to think SERIALIZABLE "aborts instead of waiting", so it can't deadlock. It can. SSI adds checks on top of
        normal row locks; it doesn't remove them. An UPDATE still locks its row until the transaction ends, so two bookings that
        grab seats in opposite orders still wait for each other. We ran it in two psql sessions on <code>schema.sql</code>:
        Priya updates A7 then A8, Rahul (half a second later) updates A8 then A7, both at SERIALIZABLE.
      </p>
      <Code
        id="ser-deadlock"
        file="psql (session A, Priya, SERIALIZABLE)"
        lang="sql"
        code={`BEGIN ISOLATION LEVEL SERIALIZABLE;
UPDATE seats SET booked_by = 'Priya' WHERE show_id = 1 AND seat = 'A7';
-- (1 second later; Rahul now holds A8)
UPDATE seats SET booked_by = 'Priya' WHERE show_id = 1 AND seat = 'A8';
\\echo SQLSTATE :SQLSTATE
COMMIT;`}
        output={`BEGIN
UPDATE 1
ERROR:  deadlock detected
DETAIL:  Process 58046 waits for ShareLock on transaction 40388; blocked by process 58045.
Process 58045 waits for ShareLock on transaction 40387; blocked by process 58046.
HINT:  See server log for query details.
CONTEXT:  while updating tuple (0,2) in relation "seats"
SQLSTATE 40P01
ROLLBACK`}
        outputKind="runtime"
        note="Real run on Postgres 18.4. Session B (Rahul) printed UPDATE 1, UPDATE 1, COMMIT and ended up with both seats. The error is 40P01 (deadlock), not 40001, which is why the retry loop above retries both codes."
      />
      <Flow
        caption={<>The wait-for cycle, at SERIALIZABLE exactly as at READ COMMITTED. Postgres found it after <code>deadlock_timeout</code> (1 s) and aborted Priya: she started waiting first, so her 1-second check ran first and she became the victim.</>}
        chart={`flowchart LR
  P(("Priya<br/>holds A7")) -- "waits for A8" --> R(("Rahul<br/>holds A8"))
  R -- "waits for A7" --> P`}
      />
      <p>
        The fix is the same at every level: claim seats in a fixed order (for example <code>ORDER BY seat</code> with{" "}
        <code>FOR UPDATE</code>, or one UPDATE for all seats), and retry on 40P01 as well as 40001.
      </p>

      <h2>Which one in production, and why</h2>
      <Points>
        <li>
          <strong>Always add the UNIQUE constraint.</strong> It is the last line of defence: whatever bug ships in the app, the database
          will never store two bookings for one seat. Cheapest, and it covers code you didn't write.
        </li>
        <li>
          <strong>Use a short conditional UPDATE (or FOR UPDATE) for the seat hold.</strong> Real ticket apps hold a seat for a few
          minutes while you pay. One statement claims the seat only if it's free or the old hold has expired:
        </li>
      </Points>
      <Code
        id="hold"
        file="psql"
        code={`CREATE TABLE seat_holds (
  show_id    int  NOT NULL,
  seat       text NOT NULL,
  held_by    text,
  held_until timestamptz,          -- NULL or in the past = free
  PRIMARY KEY (show_id, seat)
);
INSERT INTO seat_holds (show_id, seat) VALUES (1, 'A7');
-- Priya holds A7 for 10 minutes while she pays
UPDATE seat_holds SET held_by = 'Priya', held_until = now() + interval '10 minutes'
WHERE show_id = 1 AND seat = 'A7' AND (held_until IS NULL OR held_until < now());
-- Rahul, 2 seconds later
UPDATE seat_holds SET held_by = 'Rahul', held_until = now() + interval '10 minutes'
WHERE show_id = 1 AND seat = 'A7' AND (held_until IS NULL OR held_until < now());`}
        output={`CREATE TABLE
INSERT 0 1
UPDATE 1
UPDATE 0`}
        note="An atomic conditional UPDATE: the check and the claim are one statement, so there is no gap to race through. 0 rows = someone else holds it."
      />
      <Points>
        <li>
          <strong>Optimistic versions</strong> fit low-contention edits with long think time (a user editing their profile), not a hot
          seat where most attempts collide.
        </li>
        <li>
          <strong>SERIALIZABLE + retry</strong> when the rule spans many rows and no constraint can express it ("a group booking of 6
          must be 6 adjacent free seats"). Correct by construction, but every transaction must be retry-safe (no emails or payment calls
          inside it).
        </li>
      </Points>
      <Flow
        caption={<>A 60-second interview answer as a flow. Booking A7 lands on the left branch: UNIQUE as the guard, a conditional UPDATE for the hold.</>}
        chart={`flowchart TD
  Q["Prevent double booking"] --> U["UNIQUE (show_id, seat)<br/>always: the safety net"]
  U --> H{"Hot rows, many users<br/>on the same seat?"}
  H -- "yes" --> P["conditional UPDATE / FOR UPDATE<br/>short transaction, seat hold with expiry"]
  H -- "no, rare conflicts" --> O["optimistic version column"]
  U --> M{"Rule spans many rows,<br/>no constraint can say it?"}
  M -- "yes" --> S["SERIALIZABLE + retry<br/>on 40001 and 40P01"]`}
      />

      <h2>Predict the outcome</h2>
      <Trap n={1} title="Optimistic without the check" tag="version" q="A teammate 'simplifies' fix 2 to UPDATE seats SET booked_by = ?, version = version + 1 WHERE show_id = 1 AND seat = 'A7' (no version in WHERE). What happens under the race?">
        <p>
          Double booking again. The version is incremented but never compared, so both UPDATEs succeed (1 row each). The <code>AND version = ?</code>{" "}
          is the whole point; bumping it alone does nothing.
        </p>
      </Trap>
      <Trap n={2} title="Two seats, two orders" tag="deadlock" q="With FOR UPDATE, Priya books A7 then A8 in one transaction; Rahul books A8 then A7. What can happen?">
        <p>
          A <strong>deadlock</strong>: each holds one seat and waits for the other. Postgres aborts one with SQLSTATE 40P01 after about a
          second. Fix: lock seats in a fixed order (<code>ORDER BY seat … FOR UPDATE</code>), or claim all seats in one statement.
        </p>
      </Trap>
      <Trap n={3} title="UNIQUE and cancellations" tag="constraint" q="Priya cancels her A7 booking by setting status = 'cancelled'. Can Rahul now book A7 under fix 3?">
        <p>
          <strong>No</strong>: her row still exists, so the unique key (1, A7) is still taken. Either delete (or move) cancelled rows, or
          use a partial unique index: <code>CREATE UNIQUE INDEX ON bookings (show_id, seat) WHERE status &lt;&gt; 'cancelled'</code>.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="How do you prevent double booking in a BookMyShow-like system?">
        <p>
          <strong>Definition:</strong> double booking is a check-then-act race: two requests both see the seat free. <strong>Mechanism:</strong>{" "}
          make the check and the claim atomic in the database: a UNIQUE (show_id, seat) constraint so a second booking can't be stored,
          plus a conditional UPDATE or <code>SELECT … FOR UPDATE</code> for the seat-hold step. <strong>Trade-off:</strong> pessimistic
          locks queue users on hot seats; optimistic versions waste attempts under contention; SERIALIZABLE needs retries.{" "}
          <strong>Real system:</strong> our 1,000-attempt test went from 157 bookings for A7 to exactly 1 with each fix.
        </p>
      </QA>
      <QA level="mid" q="Optimistic vs pessimistic locking for seat booking?">
        <p>
          Pessimistic (FOR UPDATE) when many users hit the same seat: losers wait briefly and then see "taken". Optimistic (version
          column) when conflicts are rare: no locks held during user think time, losers get 0 rows. For a hot seat, optimistic with
          retries burns work; but if a loss simply means "taken", it behaves well too, as our run showed.
        </p>
      </QA>
      <QA level="mid" q="What is an idempotency key and why do payments need one?">
        <p>
          <strong>Definition:</strong> a client-generated unique id for one logical request, sent again with every retry of it.{" "}
          <strong>Mechanism:</strong> the server claims it with <code>INSERT … ON CONFLICT (request_id) DO NOTHING RETURNING id</code> on
          a UNIQUE column; 0 rows means duplicate, so it returns the stored response instead of charging again; a concurrent retry
          blocks on the unique index until the first attempt commits (ours waited 1,004 ms). <strong>Trade-off:</strong> keys must be
          kept long enough to cover retries and then purged; a reused key with a different payload must be rejected; commit the claim
          before the slow gateway call and reconcile 'processing' rows after crashes. <strong>Real system:</strong> payment APIs accept an{" "}
          <code>Idempotency-Key</code> header and work exactly this way.
        </p>
      </QA>
      <QA level="adv" q="The payment gateway takes 30 seconds. Do you hold the row lock during the payment call?">
        <p>
          No. A transaction (and its locks, and its pooled connection) must never wait on a network call. Instead: a short transaction
          places a hold (<code>held_by</code>, <code>held_until</code>), commit, call the gateway, then a second short transaction converts
          the hold into a booking if it's still yours. Expired holds are released by the <code>held_until &lt; now()</code> condition or a
          sweeper job.
        </p>
      </QA>
      <QA level="adv" q="How do you test that a fix really works?">
        <p>
          Concurrency bugs are probabilistic, so test with many simultaneous attempts on the same row: a start latch so all threads
          begin together, enough connections, and an artificial delay between check and act to widen the window. Assert the invariant
          on the database afterwards (exactly 1 booking per seat), not just in the app's counters. Run the naive version first to prove
          the test can fail.
        </p>
      </QA>

      <Callout kind="do" title="Build it (about 4 hours)">
        <p>
          Create the tables with <code>schema.sql</code>, then run the complete program below. You need the PostgreSQL JDBC driver,
          Maven coordinates <code>org.postgresql:postgresql</code> (42.7.x). Without a build tool, download the jar and run the source
          file directly (Java 11+): <code>java -cp postgresql-42.7.4.jar SeatBooking.java</code>. Edit <code>URL</code> for your user
          and password. <code>main</code> resets the tables, runs the 1,000-thread race for each strategy and prints how many users
          were told "booked"; expect more than 1 for naive and exactly 1 for every fix. Then run the pgbench scripts. Finally, add a{" "}
          <code>request_id uuid UNIQUE</code> column to bookings and show that sending the same request twice creates one booking.
        </p>
        <p>
          Honest note: this program was compiled with javac (JDK 26) but never run for this course (no JDBC driver on the build
          machine). The race results on this page come from pgbench sending the same SQL.
        </p>
      </Callout>
      <Code id="full" file="SeatBooking.java" code={SEAT_FULL} />

      <Recap
        items={[
          <>Double booking is check-then-act: two requests read "free" before either writes. READ COMMITTED doesn't prevent it.</>,
          <>FOR UPDATE: lock the row, the loser waits. Optimistic: <code>WHERE version = ?</code>, 0 rows means you lost.</>,
          <>UNIQUE (show_id, seat): the database rejects the second booking with 23505. Always have it.</>,
          <>SERIALIZABLE + retry: unchanged code, aborts with 40001, retry the whole transaction.</>,
          <>Never hold locks across a payment call: hold with an expiry, commit, pay, confirm.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Your naive version produces more than one booking for A7 under a 1,000-attempt race (Java threads or pgbench).</>,
          <>Each of the four fixes produces exactly one booking for A7 in the same test.</>,
          <>You can explain in 60 seconds which fix you'd use in production and why (UNIQUE as the net, conditional UPDATE / FOR UPDATE for holds).</>,
          <>You can draw the sequence diagram of the race and of each fix from memory.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 2: Live schema-design drills (DB-5)                          */
/* ------------------------------------------------------------------ */

const BMS_SQL = `CREATE TABLE cities (
  id   int  PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE theatres (
  id      int  PRIMARY KEY,
  city_id int  NOT NULL REFERENCES cities,
  name    text NOT NULL
);
CREATE TABLE screens (
  id         int  PRIMARY KEY,
  theatre_id int  NOT NULL REFERENCES theatres,
  name       text NOT NULL
);
CREATE TABLE seats (                       -- physical seats: fixed per screen
  id        int  PRIMARY KEY,
  screen_id int  NOT NULL REFERENCES screens,
  label     text NOT NULL,                 -- 'A7'
  category  text NOT NULL,                 -- 'gold', 'silver'
  UNIQUE (screen_id, label)
);
CREATE TABLE movies (
  id      int  PRIMARY KEY,
  title   text NOT NULL,
  minutes int  NOT NULL
);
CREATE TABLE shows (                       -- one movie on one screen at one time
  id        int  PRIMARY KEY,
  screen_id int  NOT NULL REFERENCES screens,
  movie_id  int  NOT NULL REFERENCES movies,
  starts_at timestamptz NOT NULL
);
CREATE TABLE bookings (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    int    NOT NULL,
  show_id    int    NOT NULL REFERENCES shows,
  status     text   NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE booking_seats (               -- which seats a booking holds
  booking_id bigint NOT NULL REFERENCES bookings,
  show_id    int    NOT NULL REFERENCES shows,
  seat_id    int    NOT NULL REFERENCES seats,
  PRIMARY KEY (booking_id, seat_id),
  UNIQUE (show_id, seat_id)                -- a seat is sold once per show
);
CREATE INDEX ON theatres (city_id);
CREATE INDEX ON shows (movie_id, starts_at);
CREATE INDEX ON bookings (user_id, created_at DESC);`;

const TW_SQL = `CREATE TABLE users (
  id     bigint PRIMARY KEY,
  handle text   NOT NULL UNIQUE,
  name   text   NOT NULL
);
CREATE TABLE follows (                     -- M:N between users and users
  follower_id bigint NOT NULL REFERENCES users,
  followee_id bigint NOT NULL REFERENCES users,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followee_id),  -- "who do I follow" + no duplicates
  CHECK (follower_id <> followee_id)
);
CREATE TABLE tweets (
  id         bigint PRIMARY KEY,
  user_id    bigint NOT NULL REFERENCES users,
  body       text   NOT NULL CHECK (length(body) <= 280),
  created_at timestamptz NOT NULL
);
CREATE INDEX ON follows (followee_id);                -- "who follows me"
CREATE INDEX ON tweets (user_id, created_at DESC);    -- one user's latest tweets
CREATE TABLE timelines (                   -- only for fan-out on write
  user_id    bigint NOT NULL,              -- whose home feed
  created_at timestamptz NOT NULL,
  tweet_id   bigint NOT NULL,
  PRIMARY KEY (user_id, created_at, tweet_id)
);`;

const EC_SQL = `CREATE TABLE customers (
  id    int  PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name  text NOT NULL
);
CREATE TABLE products (
  id          int  PRIMARY KEY,
  sku         text NOT NULL UNIQUE,
  name        text NOT NULL,
  price_paise int  NOT NULL CHECK (price_paise >= 0)   -- money as integer paise
);
CREATE TABLE inventory (
  product_id int PRIMARY KEY REFERENCES products,
  on_hand    int NOT NULL CHECK (on_hand >= 0),
  reserved   int NOT NULL DEFAULT 0 CHECK (reserved >= 0),
  CHECK (reserved <= on_hand)
);
CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id int    NOT NULL REFERENCES customers,
  status      text   NOT NULL CHECK (status IN ('pending', 'paid', 'shipped', 'cancelled')),
  total_paise int    NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE order_items (
  order_id         bigint NOT NULL REFERENCES orders,
  product_id       int    NOT NULL REFERENCES products,
  qty              int    NOT NULL CHECK (qty > 0),
  unit_price_paise int    NOT NULL,          -- price at the time of the order
  PRIMARY KEY (order_id, product_id)
);
CREATE TABLE payments (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id        bigint NOT NULL REFERENCES orders,
  idempotency_key text   NOT NULL UNIQUE,    -- same key = same payment, even if retried
  amount_paise    int    NOT NULL,
  status          text   NOT NULL CHECK (status IN ('initiated', 'succeeded', 'failed'))
);
CREATE INDEX ON orders (customer_id, created_at DESC);
CREATE INDEX ON order_items (product_id);
CREATE INDEX ON payments (order_id);
CREATE INDEX ON orders (created_at) WHERE status = 'pending';  -- sweeper: stale pending orders`;

const TEMPLATE = `-- 0. Clarify (2-3 min): users? main actions? reads vs writes? scale? what must never go wrong?
-- 1. Entities (nouns) and relationships (1:1, 1:N, M:N):  ______  ______  ______
-- 2. Tables: PK for each; FK for each 1:N; a join table for each M:N
-- 3. Constraints that encode the business rules: UNIQUE, CHECK, NOT NULL, FK
-- 4. The 3 most frequent / important queries, written out in SQL:
--    Q1 ______  Q2 ______  Q3 ______
-- 5. One index per query, columns in the order: equality filters, then range/sort
-- 6. The concurrency hot spot (what two users can race on) and its fix
-- 7. What you'd change at 100x scale (denormalise? cache? partition?)`;

const BMS_SEED = `INSERT INTO cities VALUES (1, 'Pune'), (2, 'Delhi');
INSERT INTO theatres VALUES (10, 1, 'PVR Phoenix'), (11, 1, 'INOX Amanora'), (20, 2, 'PVR Saket');
INSERT INTO screens VALUES (100, 10, 'Audi 1'), (110, 11, 'Screen 3'), (200, 20, 'Audi 2');
INSERT INTO seats SELECT 1000 + g, 100, 'A' || g, CASE WHEN g <= 4 THEN 'silver' ELSE 'gold' END FROM generate_series(1, 8) g;
INSERT INTO movies VALUES (1, 'Kalki 2', 175), (2, 'Stree 3', 140);
INSERT INTO shows VALUES
  (501, 100, 1, '2026-12-05 18:30+05:30'),
  (502, 110, 1, '2026-12-05 21:00+05:30'),
  (503, 200, 1, '2026-12-05 19:00+05:30'),
  (504, 100, 2, '2026-12-05 22:00+05:30');
INSERT INTO bookings (user_id, show_id, status) VALUES (42, 501, 'confirmed');
INSERT INTO booking_seats VALUES (1, 501, 1007), (1, 501, 1008);`;

const TW_SEED = `INSERT INTO users VALUES (1, 'asha', 'Asha'), (2, 'ravi', 'Ravi'), (3, 'meera', 'Meera'), (4, 'srk', 'Shah Rukh');
INSERT INTO follows (follower_id, followee_id) VALUES (1, 2), (1, 3), (1, 4), (2, 4), (3, 4), (3, 1);
INSERT INTO tweets VALUES
  (101, 2, 'Shipping the seat-booking fix today', '2026-12-01 09:00+05:30'),
  (102, 4, 'New film announcement at 6 pm!',      '2026-12-01 10:00+05:30'),
  (103, 3, 'SKIP LOCKED is underrated',            '2026-12-01 11:00+05:30'),
  (104, 1, 'Learning MVCC',                       '2026-12-01 12:00+05:30');`;

const EC_SEED = `INSERT INTO customers VALUES (1, 'asha@example.com', 'Asha'), (2, 'ravi@example.com', 'Ravi');
INSERT INTO products VALUES (5, 'BOAT-AIRDOPES', 'boAt earbuds', 149900), (6, 'USB-C-CABLE', 'USB-C cable', 29900);
INSERT INTO inventory VALUES (5, 3, 0), (6, 50, 0);`;

const WAL_SQL = `CREATE TABLE wallets (
  id            int    PRIMARY KEY,
  owner         text   NOT NULL,
  kind          text   NOT NULL CHECK (kind IN ('user', 'system')),
  balance_paise bigint NOT NULL DEFAULT 0,        -- a cache of SUM(entries); the ledger is the truth
  CHECK (kind = 'system' OR balance_paise >= 0)   -- users can't go negative; the bank's float can
);
CREATE TABLE transfers (                          -- one money movement
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  idempotency_key text   NOT NULL UNIQUE,         -- a retried request can't move money twice
  memo            text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE entries (                            -- the ledger: append-only, never UPDATE
  transfer_id  bigint NOT NULL REFERENCES transfers,
  wallet_id    int    NOT NULL REFERENCES wallets,
  amount_paise bigint NOT NULL CHECK (amount_paise <> 0),   -- minus = money out, plus = money in
  PRIMARY KEY (transfer_id, wallet_id)
);
CREATE INDEX ON entries (wallet_id, transfer_id);   -- one wallet's statement, in order`;

const WAL_SEED = `INSERT INTO wallets (id, owner, kind) VALUES (1, 'Asha', 'user'), (2, 'Ravi', 'user'), (99, 'bank float', 'system');
-- Asha tops up ₹1000 by UPI: money comes in from the bank's float wallet
INSERT INTO transfers (idempotency_key, memo) VALUES ('upi-7781', 'top-up');
INSERT INTO entries VALUES (1, 99, -100000), (1, 1, 100000);
UPDATE wallets SET balance_paise = balance_paise + 100000 WHERE id = 1;    -- lower id first, as in every transfer
UPDATE wallets SET balance_paise = balance_paise - 100000 WHERE id = 99;`;

const HOTEL_SQL = `CREATE TABLE hotels (
  id   int  PRIMARY KEY,
  name text NOT NULL,
  city text NOT NULL
);
CREATE TABLE rooms (
  id       int  PRIMARY KEY,
  hotel_id int  NOT NULL REFERENCES hotels,
  number   text NOT NULL,                     -- '101'
  kind     text NOT NULL,                     -- 'deluxe', 'suite'
  UNIQUE (hotel_id, number)
);
CREATE TABLE stays (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id int       NOT NULL REFERENCES rooms,
  guest   text      NOT NULL,
  nights  daterange NOT NULL,                 -- [check-in, check-out): check-out day is free again
  status  text      NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  -- no two live stays of the same room may overlap
  EXCLUDE USING gist (int4range(room_id, room_id, '[]') WITH &&, nights WITH &&)
    WHERE (status = 'confirmed')
);`;

const HOTEL_SEED = `INSERT INTO hotels VALUES (1, 'Sea View Goa', 'Goa');
INSERT INTO rooms VALUES (11, 1, '101', 'deluxe'), (12, 1, '102', 'deluxe'), (13, 1, '201', 'suite');
INSERT INTO stays (room_id, guest, nights) VALUES
  (11, 'Priya', '[2026-12-05, 2026-12-08)'),
  (12, 'Kabir', '[2026-12-07, 2026-12-09)');`;

const CM_SQL = `CREATE TABLE comments (
  id         bigint PRIMARY KEY,
  post_id    int    NOT NULL,
  parent_id  bigint REFERENCES comments,        -- NULL = a top-level comment
  author     text   NOT NULL,
  body       text   NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (parent_id <> id)
);
CREATE INDEX ON comments (post_id, parent_id);  -- top-level comments of a post
CREATE INDEX ON comments (parent_id);           -- replies to one comment`;

const CM_SEED = `INSERT INTO comments (id, post_id, parent_id, author, body) VALUES
  (1, 7, NULL, 'Asha',  'Great post on MVCC'),
  (2, 7, 1,    'Ravi',  'Agreed, the stepper helped'),
  (3, 7, 2,    'Asha',  'Which step was hardest?'),
  (4, 7, 3,    'Ravi',  'The snapshot one'),
  (5, 7, 1,    'Meera', 'Could you add VACUUM?'),
  (6, 7, NULL, 'Kabir', 'Typo in the second diagram');`;

function DesignDrillsBody() {
  return (
    <>
      <Scenario
        title="Interview round 2: 'Design the database for…'"
        cast={[
          ["you", "25 minutes, a whiteboard or shared doc, thinking aloud"],
          ["the interviewer", "will ask 'and then what?' and 'what if two users do that at once?'"],
          ["the method", "clarify → ER → tables → 3 queries → indexes, in that order, every time"],
          ["BookMyShow, Twitter, e-commerce", "the three classics, each solved below and run on Postgres 18"],
          ["wallet, hotel, comments", "three more shapes: a money ledger, time ranges that must not overlap, and a tree"],
          ["your project", "the seventh drill: a template to fill in for something you built"],
        ]}
      >
        <p>
          Schema design rounds are less about the "right answer" and more about watching you reason: do you ask what the system does,
          name the entities, put constraints where the business rules are, and know which index each query needs? This lesson gives
          you one method and six worked solutions. Every <code>CREATE TABLE</code> and query here was run, so you can paste them.
        </p>
      </Scenario>
      <Callout kind="do" title="Run each drill in its own schema">
        <p>
          The drills reuse table names from earlier lessons (<code>users</code> from DB-2, <code>seats</code> and{" "}
          <code>bookings</code> from DB-4, <code>customers</code>, <code>orders</code>, <code>products</code> and{" "}
          <code>order_items</code> from DB-1). Give each drill a fresh schema so nothing collides, for example{" "}
          <code>CREATE SCHEMA drill_bms; SET search_path = drill_bms;</code> before <code>bookmyshow.sql</code>, and likewise{" "}
          <code>drill_twitter</code>, <code>drill_shop</code>, <code>drill_wallet</code>, <code>drill_hotel</code> and <code>drill_comments</code>.
        </p>
      </Callout>

      <h2>The method (25 minutes)</h2>
      <Flow
        caption={<>The five stages with a time box each. Say the stage name out loud as you enter it, so the interviewer can follow.</>}
        chart={`flowchart LR
  C["0-3 min<br/>Clarify<br/>actions, scale, rules"] --> E["3-8 min<br/>ER diagram<br/>entities + cardinality"]
  E --> T["8-15 min<br/>Tables<br/>PK, FK, UNIQUE, CHECK"]
  T --> Q["15-20 min<br/>3 key queries<br/>in real SQL"]
  Q --> I["20-25 min<br/>Indexes + races<br/>+ scale trade-offs"]`}
      />
      <Points>
        <li>
          <strong>Clarify:</strong> "Who are the users? What are the 3 main actions? Read-heavy or write-heavy? What must never go
          wrong?" (For BookMyShow: double booking.)
        </li>
        <li>
          <strong>ER:</strong> nouns become entities; for each pair ask "one or many on each side?". Every M:N becomes a join table.
        </li>
        <li>
          <strong>Tables:</strong> write real column types. Put business rules in constraints, not just in code.
        </li>
        <li>
          <strong>Queries:</strong> write the 3 most frequent ones. They decide the indexes and expose missing columns.
        </li>
        <li>
          <strong>Indexes and races:</strong> one index per hot query (equality columns first, then range/sort), then name the
          concurrency hot spot and its fix.
        </li>
      </Points>

      <h2>Drill 1: BookMyShow</h2>
      <p>
        <strong>Clarify:</strong> users browse movies by city and date, pick a show, see a seat map, book several seats. Read-heavy
        (browsing), with sharp write spikes on popular shows. The rule that must never break: one seat sold twice for one show.
      </p>
      <Flow
        caption={<>The key modelling decision: <em>seats</em> belong to a screen (physical, fixed), <em>shows</em> are a movie on a screen at a time, and what you sell is a (show, seat) pair, stored in booking_seats.</>}
        chart={`erDiagram
  CITY ||--o{ THEATRE : "has"
  THEATRE ||--o{ SCREEN : "has"
  SCREEN ||--o{ SEAT : "has"
  SCREEN ||--o{ SHOW : "hosts"
  MOVIE ||--o{ SHOW : "is shown in"
  SHOW ||--o{ BOOKING : "sells"
  BOOKING ||--|{ BOOKING_SEAT : "holds"
  SEAT ||--o{ BOOKING_SEAT : "sold as"`}
      />
      <Code id="bms" file="bookmyshow.sql" code={BMS_SQL} hl="45" />
      <p>Seed: Pune has PVR Phoenix (Audi 1, seats A1–A8) and INOX Amanora; Delhi has PVR Saket. User 42 already holds A7 and A8 for show 501 (booking 1), which is why the next booking ids are 2 and 3.</p>
      <Code id="bms-seed" file="bookmyshow_seed.sql" code={BMS_SEED} />
      <Code
        id="bms-q1"
        file="Q1: where is Kalki 2 playing in Pune on 5 Dec?"
        lang="sql"
        code={`SELECT t.name AS theatre, sc.name AS screen, s.starts_at
FROM shows s
JOIN screens  sc ON sc.id = s.screen_id
JOIN theatres t  ON t.id  = sc.theatre_id
WHERE t.city_id = 1
  AND s.movie_id = 1
  AND s.starts_at >= '2026-12-05' AND s.starts_at < '2026-12-06'
ORDER BY s.starts_at;`}
        output={`   theatre    |  screen  |         starts_at
--------------+----------+---------------------------
 PVR Phoenix  | Audi 1   | 2026-12-05 18:30:00+05:30
 INOX Amanora | Screen 3 | 2026-12-05 21:00:00+05:30`}
      />
      <Code
        id="bms-q2"
        file="Q2: seat map for show 501"
        lang="sql"
        code={`SELECT st.label, st.category, bs.booking_id IS NOT NULL AS taken
FROM shows s
JOIN seats st ON st.screen_id = s.screen_id
LEFT JOIN booking_seats bs ON bs.show_id = s.id AND bs.seat_id = st.id
WHERE s.id = 501
ORDER BY st.id;`}
        output={` label | category | taken
-------+----------+-------
 A1    | silver   | f
 A2    | silver   | f
 A3    | silver   | f
 A4    | silver   | f
 A5    | gold     | f
 A6    | gold     | f
 A7    | gold     | t
 A8    | gold     | t`}
      />
      <Code
        id="bms-q3"
        file="Q3: book A5 + A6 for user 77, then someone tries A6 again"
        lang="sql"
        code={`BEGIN;
INSERT INTO bookings (user_id, show_id, status) VALUES (77, 501, 'confirmed') RETURNING id;
INSERT INTO booking_seats VALUES (2, 501, 1005), (2, 501, 1006);
COMMIT;

BEGIN;
INSERT INTO bookings (user_id, show_id, status) VALUES (88, 501, 'confirmed') RETURNING id;
INSERT INTO booking_seats VALUES (3, 501, 1006);
ROLLBACK;`}
        output={` id
----
  2

 id
----
  3

ERROR:  duplicate key value violates unique constraint "booking_seats_show_id_seat_id_key"
DETAIL:  Key (show_id, seat_id)=(501, 1006) already exists.`}
        note={<>The <a href="#/dbms/seat-booking">DB-4 lesson</a>'s fix 3, built into the design: UNIQUE (show_id, seat_id) makes double booking impossible, even for group bookings.</>}
      />
      <Table
        head={["Query", "Index", "Why"]}
        rows={[
          ["Q1 shows of a movie on a date", "shows (movie_id, starts_at)", "equality on movie_id, then a range on starts_at"],
          ["Q1 theatres in a city", "theatres (city_id)", "FK columns aren't indexed automatically in Postgres"],
          ["Q2 seat map", "UNIQUE (show_id, seat_id) on booking_seats; UNIQUE (screen_id, label) on seats", "the constraints already create these indexes"],
          ["'My bookings' page", "bookings (user_id, created_at DESC)", "one user's rows, newest first, no sort step"],
        ]}
      />
      <Callout kind="tip" title="Talking points that score">
        <p>
          Seat holds with expiry (<code>held_until</code>) so a seat isn't blocked by someone who abandoned payment; cancelled bookings
          must free the seat (delete the booking_seats rows, or a partial unique index); show prices per seat category in a{" "}
          <code>show_prices</code> table; at scale, cache the seat map and partition bookings by show date. A sharp interviewer may
          spot that <code>booking_seats.show_id</code> can disagree with its booking's <code>show_id</code>: add{" "}
          <code>UNIQUE (id, show_id)</code> on bookings and make booking_seats reference it with a composite foreign key,{" "}
          <code>FOREIGN KEY (booking_id, show_id) REFERENCES bookings (id, show_id)</code>, so the two can never differ.
        </p>
      </Callout>

      <h2>Drill 2: Twitter (follows and feed)</h2>
      <p>
        <strong>Clarify:</strong> users post short tweets, follow other users, and read a home feed of tweets from people they follow,
        newest first. Extremely read-heavy: a feed is read far more often than tweets are written. A few accounts have millions of
        followers.
      </p>
      <Flow
        caption={<>follows is a self-referencing M:N on users: one user follows many, and is followed by many. timelines exists only if you choose fan-out on write.</>}
        chart={`erDiagram
  USERS ||--o{ TWEETS : "writes"
  USERS ||--o{ FOLLOWS : "follower_id"
  USERS ||--o{ FOLLOWS : "followee_id"
  USERS ||--o{ TIMELINES : "owns feed"
  TWEETS ||--o{ TIMELINES : "appears in"`}
      />
      <Code id="tw" file="twitter.sql" code={TW_SQL} />
      <p>Seed: Asha follows Ravi, Meera and Shah Rukh (srk); Ravi and Meera also follow srk; Meera follows Asha.</p>
      <Code id="tw-seed" file="twitter_seed.sql" code={TW_SEED} />
      <Code
        id="tw-q1"
        file="Q1 (fan-out on read): Asha's home feed"
        lang="sql"
        code={`SELECT u.handle, t.body, t.created_at
FROM follows f
JOIN tweets t ON t.user_id = f.followee_id
JOIN users  u ON u.id = t.user_id
WHERE f.follower_id = 1
ORDER BY t.created_at DESC
LIMIT 20;`}
        output={` handle |                body                 |        created_at
--------+-------------------------------------+---------------------------
 meera  | SKIP LOCKED is underrated           | 2026-12-01 11:00:00+05:30
 srk    | New film announcement at 6 pm!      | 2026-12-01 10:00:00+05:30
 ravi   | Shipping the seat-booking fix today | 2026-12-01 09:00:00+05:30`}
      />
      <Code
        id="tw-q2"
        file="Q2: follower / following counts"
        lang="sql"
        code={`SELECT (SELECT count(*) FROM follows WHERE followee_id = 4) AS followers,
       (SELECT count(*) FROM follows WHERE follower_id = 4) AS following;`}
        output={` followers | following
-----------+-----------
         3 |         0`}
        note="followers uses the follows (followee_id) index; following uses the primary key (follower_id, …). At real scale you'd keep counters in a separate table instead of counting."
      />
      <Code
        id="tw-q3"
        file="Q3 (fan-out on write): Ravi tweets; push it to every follower"
        lang="sql"
        code={`INSERT INTO tweets VALUES (105, 2, 'Small pools beat big pools', '2026-12-01 13:00+05:30');
INSERT INTO timelines (user_id, created_at, tweet_id)
SELECT follower_id, '2026-12-01 13:00+05:30', 105 FROM follows WHERE followee_id = 2;
SELECT tweet_id, created_at FROM timelines WHERE user_id = 1 ORDER BY created_at DESC LIMIT 20;`}
        output={` tweet_id |        created_at
----------+---------------------------
      105 | 2026-12-01 13:00:00+05:30`}
        note="Reading the feed is now a single primary-key range scan on timelines (user_id = 1). The cost moved to write time: one row per follower."
      />
      <Flow
        caption={<>The classic trade-off. Fan-out on read does the join when Asha opens the app; fan-out on write copies each tweet into followers' timelines when it's posted. Real systems mix them: write-fanout for normal users, read-time merge for celebrities like srk.</>}
        chart={`flowchart LR
  subgraph R["Fan-out on read"]
    R1["Asha opens app"] --> R2["join follows × tweets<br/>sort, LIMIT 20"]
  end
  subgraph W["Fan-out on write"]
    W1["Ravi tweets"] --> W2["INSERT one timelines row<br/>per follower"]
    W3["Asha opens app"] --> W4["read timelines<br/>WHERE user_id = 1"]
  end`}
      />
      <Table
        head={["", "Fan-out on read", "Fan-out on write"]}
        rows={[
          ["Tweet cost", "1 INSERT", "1 INSERT + one row per follower (srk: millions)"],
          ["Feed cost", "join + sort over everyone you follow", "one index range scan"],
          ["Good for", "users who follow few; celebrity tweets", "the common case; read-heavy apps"],
          ["Problem", "slow feeds for users following thousands", "celebrity tweets explode into millions of writes"],
        ]}
      />

      <h2>Drill 3: e-commerce (orders, inventory, payments)</h2>
      <p>
        <strong>Clarify:</strong> customers order several products; stock must never go negative or be sold twice; payments may be
        retried by the app or the gateway and must never charge twice; prices change, but an old order must show what was paid.
      </p>
      <Flow
        caption={<>Five entities. Note order_items (M:N between orders and products, with qty and the price at order time) and inventory (1:1 with product, kept separate because it's the hot, frequently updated part).</>}
        chart={`erDiagram
  CUSTOMERS ||--o{ ORDERS : "places"
  ORDERS ||--|{ ORDER_ITEMS : "contains"
  PRODUCTS ||--o{ ORDER_ITEMS : "appears in"
  PRODUCTS ||--|| INVENTORY : "has stock"
  ORDERS ||--o{ PAYMENTS : "paid by"`}
      />
      <Code id="ec" file="ecommerce.sql" code={EC_SQL} hl="10,16,29,35" />
      <p>Seed: two customers, earbuds (3 in stock) and a cable (50 in stock).</p>
      <Code id="ec-seed" file="ecommerce_seed.sql" code={EC_SEED} />
      <Code
        id="ec-q1"
        file="Q1: reserve stock. Only 3 earbuds exist; Asha wants 2, then Ravi wants 2"
        lang="sql"
        code={`UPDATE inventory SET reserved = reserved + 2
WHERE product_id = 5 AND on_hand - reserved >= 2;
UPDATE inventory SET reserved = reserved + 2
WHERE product_id = 5 AND on_hand - reserved >= 2;
SELECT * FROM inventory WHERE product_id = 5;`}
        output={`UPDATE 1
UPDATE 0

 product_id | on_hand | reserved
------------+---------+----------
          5 |       3 |        2`}
        note="A conditional atomic UPDATE: the stock check and the reservation are one statement, so two buyers can't both take the last units. UPDATE 0 = out of stock. The CHECK (reserved <= on_hand) is a second safety net."
      />
      <Code
        id="ec-q2"
        file="Q2: place the order, then pay once even if the app retries (full pattern: DB-4 idempotent payments)"
        lang="sql"
        code={`BEGIN;
INSERT INTO orders (customer_id, status, total_paise) VALUES (1, 'pending', 299800) RETURNING id;
INSERT INTO order_items VALUES (1, 5, 2, 149900);
COMMIT;
INSERT INTO payments (order_id, idempotency_key, amount_paise, status)
VALUES (1, 'ord1-try', 299800, 'initiated')
ON CONFLICT (idempotency_key) DO NOTHING;
INSERT INTO payments (order_id, idempotency_key, amount_paise, status)   -- the retry
VALUES (1, 'ord1-try', 299800, 'initiated')
ON CONFLICT (idempotency_key) DO NOTHING;
SELECT count(*) AS payments_for_order_1 FROM payments WHERE order_id = 1;`}
        output={` id
----
  1

INSERT 0 1
INSERT 0 0

 payments_for_order_1
----------------------
                    1`}
      />
      <Code
        id="ec-q3"
        file="Q3: a customer's order history"
        lang="sql"
        code={`SELECT o.id, o.status, round(o.total_paise / 100.0, 2) AS total_rupees, p.name, i.qty
FROM orders o
JOIN order_items i ON i.order_id = o.id
JOIN products p    ON p.id = i.product_id
WHERE o.customer_id = 1
ORDER BY o.created_at DESC
LIMIT 10;`}
        output={` id | status  | total_rupees |     name     | qty
----+---------+--------------+--------------+-----
  1 | pending |      2998.00 | boAt earbuds |   2`}
      />
      <Stepper>
        <Step caption={<><b>Cart → reserve.</b> Asha checks out 2 earbuds. The conditional UPDATE moves 2 units from available to reserved. The order is <code>pending</code>.</>}>
          <Rows head={["product", "on_hand", "reserved", "available", "order 1"]} rows={[["earbuds", 3, 2, 1, "pending"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>Pay.</b> A payment row with an idempotency key is created; the gateway is called <em>outside</em> any transaction.</>}>
          <Rows head={["product", "on_hand", "reserved", "available", "order 1"]} rows={[["earbuds", 3, 2, 1, "pending · payment initiated"]]} />
        </Step>
        <Step caption={<><b>Payment succeeded.</b> One transaction: payment → succeeded, order → paid, and the reservation becomes a real deduction (on_hand −2, reserved −2).</>}>
          <Rows head={["product", "on_hand", "reserved", "available", "order 1"]} rows={[["earbuds", 1, 0, 1, "paid"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>Or: payment failed / timed out.</b> A sweeper job finds pending orders older than 15 minutes, sets them cancelled and releases the reservation (reserved −2). Stock is back to 3 available.</>}>
          <Rows head={["product", "on_hand", "reserved", "available", "order 1"]} rows={[["earbuds", 3, 0, 3, "cancelled"]]} hl={[1]} />
        </Step>
      </Stepper>
      <Table
        head={["Query", "Index", "Why"]}
        rows={[
          ["Q1 reserve", "inventory PK (product_id)", "single-row update by key"],
          ["Q2 payment retry", "UNIQUE (idempotency_key)", "makes the duplicate INSERT a no-op"],
          ["Q3 order history", "orders (customer_id, created_at DESC)", "one customer, newest first"],
          ["'top sellers this week', FK checks", "order_items (product_id)", "PK starts with order_id, so it can't serve product lookups"],
          ["sweeper: stale pending orders", "partial index orders (created_at) WHERE status = 'pending'", "tiny index over just the rows the job scans"],
        ]}
      />
      <Callout kind="warn" title="Mistakes interviewers wait for">
        <Points>
          <li>Money as <code>float</code>/<code>double</code>: 0.1 + 0.2 ≠ 0.3. Use integer paise or <code>numeric(12,2)</code>.</li>
          <li>No price snapshot: reading the price from products for an old order shows today's price, not what was paid.</li>
          <li>Stock check in app code (<code>SELECT</code>, then <code>UPDATE</code>): the lost update from the <a href="#/dbms/isolation">isolation lesson</a>. Use the conditional UPDATE.</li>
          <li>Seats on the show instead of the screen, or no UNIQUE on (show, seat).</li>
          <li>Forgetting that Postgres doesn't index foreign-key columns automatically.</li>
        </Points>
      </Callout>

      <h2>Drill 4: a wallet with a double-entry ledger</h2>
      <p>
        <strong>Clarify:</strong> users top up a wallet (Paytm, PhonePe style), send money to each other, and see a statement.
        The rule that must never break: money is never created or lost. Auditors must be able to explain every rupee, so
        history is never edited.
      </p>
      <p>
        The key idea is <strong>double entry</strong>, which banks have used for centuries. Every money movement (a{" "}
        <em>transfer</em>) writes at least two <em>entries</em>: minus on the wallet money leaves, plus on the wallet it enters.
        The entries of one transfer always add up to zero. A wallet's balance is simply the sum of its entries.
      </p>
      <Flow
        caption={<>A transfer has two or more entries; each entry touches one wallet. Money that comes from outside (a UPI top-up) is taken from a system wallet, the "bank float", so even top-ups add up to zero.</>}
        chart={`erDiagram
  TRANSFERS ||--|{ ENTRIES : "has 2 or more"
  WALLETS ||--o{ ENTRIES : "is changed by"`}
      />
      <Code id="wal" file="wallet.sql" code={WAL_SQL} hl="6,10,17" />
      <p>Seed: Asha, Ravi and the bank's float wallet; Asha tops up ₹1000 (transfer 1).</p>
      <Code id="wal-seed" file="wallet_seed.sql" code={WAL_SEED} />
      <Code
        id="wal-q1"
        file="Q1: Asha sends Ravi ₹500, then tries to send ₹800 more"
        lang="sql"
        code={`BEGIN;
INSERT INTO transfers (idempotency_key, memo) VALUES ('app-asha-0001', 'dinner') RETURNING id;
INSERT INTO entries VALUES (2, 1, -50000), (2, 2, 50000);
UPDATE wallets SET balance_paise = balance_paise - 50000 WHERE id = 1;   -- lower id first, always
UPDATE wallets SET balance_paise = balance_paise + 50000 WHERE id = 2;
COMMIT;

BEGIN;
INSERT INTO transfers (idempotency_key, memo) VALUES ('app-asha-0002', 'phone') RETURNING id;
INSERT INTO entries VALUES (3, 1, -80000), (3, 2, 80000);
UPDATE wallets SET balance_paise = balance_paise - 80000 WHERE id = 1;
ROLLBACK;`}
        output={` id
----
  2

 id
----
  3

ERROR:  new row for relation "wallets" violates check constraint "wallets_check"
DETAIL:  Failing row contains (1, Asha, user, -30000).`}
        note="The first transfer commits. In the second, the CHECK refuses to let Asha go to −₹300, the transaction fails, and ROLLBACK removes its transfer row and entries too. Nothing half-done is left behind."
      />
      <Code
        id="wal-q2"
        file="Q2: Asha's statement with a running balance"
        lang="sql"
        code={`SELECT e.transfer_id, t.memo, e.amount_paise / 100 AS rupees,
       sum(e.amount_paise) OVER (ORDER BY e.transfer_id)::bigint / 100 AS balance_after
FROM entries e JOIN transfers t ON t.id = e.transfer_id
WHERE e.wallet_id = 1
ORDER BY e.transfer_id;`}
        output={` transfer_id |  memo  | rupees | balance_after
-------------+--------+--------+---------------
           1 | top-up |   1000 |          1000
           2 | dinner |   -500 |           500`}
        note={<>The window function <code>sum(...) OVER (ORDER BY ...)</code> adds up the entries so far (a running total, from the <a href="#/sql/lag-frames">running totals lesson</a>). The <code>entries (wallet_id, transfer_id)</code> index hands them over already in order.</>}
      />
      <Code
        id="wal-q3"
        file="Q3: the nightly audit: does everything add up?"
        lang="sql"
        code={`SELECT transfer_id, sum(amount_paise) AS should_be_zero
FROM entries GROUP BY transfer_id HAVING sum(amount_paise) <> 0;

SELECT w.id, w.owner, w.balance_paise / 100 AS cached, sum(e.amount_paise)::bigint / 100 AS from_ledger
FROM wallets w LEFT JOIN entries e ON e.wallet_id = w.id
GROUP BY w.id ORDER BY w.id;`}
        output={` transfer_id | should_be_zero
-------------+----------------
(0 rows)

 id |   owner    | cached | from_ledger
----+------------+--------+-------------
  1 | Asha       |    500 |         500
  2 | Ravi       |    500 |         500
 99 | bank float |  -1000 |       -1000`}
        note="0 unbalanced transfers, and every cached balance equals the sum of its entries. All three wallets together total 0: money was only moved, never created."
      />
      <Table
        head={["Decision", "Why"]}
        rows={[
          ["entries are append-only", "a mistake is fixed by a new reversing transfer, never by UPDATE: history stays explainable"],
          ["balance_paise cached on wallets", "reading a balance is one row, not a SUM over years of entries; the audit query checks the cache"],
          ["CHECK (kind = 'system' OR balance_paise >= 0)", "the database itself refuses an overdraft, even when two transfers race"],
          ["update wallets in ascending id order", "two opposite transfers (Asha → Ravi, Ravi → Asha) can't deadlock (the schedules lesson's fix)"],
          ["UNIQUE idempotency_key", "a retried 'send' request can't move the money twice"],
        ]}
      />
      <Deep title="Make the database enforce 'entries add up to zero'">
        <p>
          The audit query only <em>finds</em> an unbalanced transfer. To make one impossible, add a constraint trigger that runs at
          COMMIT (<code>CREATE CONSTRAINT TRIGGER … DEFERRABLE INITIALLY DEFERRED</code>) and raises an error if the transfer's
          entries don't sum to 0. It has to be deferred, because between the first and second entry the sum is briefly not zero.
          Many teams instead only allow transfers through one stored function or one service method that always writes both sides.
        </p>
      </Deep>

      <h2>Drill 5: hotel rooms and calendar bookings (no overlaps)</h2>
      <p>
        <strong>Clarify:</strong> guests search a hotel for free rooms between two dates and book one. A room can't be given to two
        guests on the same night. The same shape appears in meeting-room calendars and doctor appointments. It is different from
        seat booking: a booking is a <em>range</em> of time, and two different ranges can still clash.
      </p>
      <p>
        So a UNIQUE constraint can't help: (room 101, 5–8 Dec) and (room 101, 7–10 Dec) are different values, yet they overlap on
        the 7th. Postgres has a constraint built for this, <strong>EXCLUDE</strong>: "no two rows may have equal room AND
        overlapping dates". A date range is written <code>[2026-12-05, 2026-12-08)</code>: the square bracket includes the
        check-in day, the round bracket excludes the check-out day, so the next guest can check in that afternoon.
      </p>
      <Flow
        caption={<>A hotel has rooms; a room has many stays over time. The rule lives on stays: one room, no two overlapping live stays.</>}
        chart={`erDiagram
  HOTELS ||--|{ ROOMS : "has"
  ROOMS ||--o{ STAYS : "booked as"`}
      />
      <Code
        id="hotel"
        file="hotel.sql"
        code={HOTEL_SQL}
        hl="20-21"
        note={<>The textbook form is <code>EXCLUDE USING gist (room_id WITH =, nights WITH &amp;&amp;)</code>, but a GiST index can't compare plain integers with <code>=</code> unless the <code>btree_gist</code> extension is installed (<code>CREATE EXTENSION btree_gist;</code>, not run here). The trick above works without it: the range <code>[101, 101]</code> overlaps <code>[101, 101]</code> and never <code>[102, 102]</code>, so "ranges overlap" means "same room".</>}
      />
      <p>Seed: Sea View Goa has rooms 101, 102 and 201. Priya has 101 for 5–8 Dec; Kabir has 102 for 7–9 Dec.</p>
      <Code id="hotel-seed" file="hotel_seed.sql" code={HOTEL_SEED} />
      <Code
        id="hotel-q1"
        file="Q1: which rooms are free for the nights of 6 and 7 Dec?"
        lang="sql"
        code={`SELECT r.number, r.kind
FROM rooms r
WHERE r.hotel_id = 1
  AND NOT EXISTS (
    SELECT 1 FROM stays s
    WHERE s.room_id = r.id AND s.status = 'confirmed'
      AND s.nights && daterange('2026-12-06', '2026-12-08'))
ORDER BY r.number;`}
        output={` number | kind
--------+-------
 201    | suite`}
        note={<><code>&amp;&amp;</code> means "overlaps". 101 is Priya's until the 8th and 102 is Kabir's from the 7th, so only 201 is free for both nights.</>}
      />
      <Code
        id="hotel-q2"
        file="Q2: Rahul tries 101 from the 7th; Meera tries 101 from the 8th"
        lang="sql"
        code={`INSERT INTO stays (room_id, guest, nights) VALUES (11, 'Rahul', '[2026-12-07, 2026-12-10)');
INSERT INTO stays (room_id, guest, nights) VALUES (11, 'Meera', '[2026-12-08, 2026-12-10)');`}
        output={`ERROR:  conflicting key value violates exclusion constraint "stays_int4range_nights_excl"
DETAIL:  Key (int4range(room_id, room_id, '[]'::text), nights)=([11,12), [2026-12-07,2026-12-10)) conflicts with existing key (int4range(room_id, room_id, '[]'::text), nights)=([11,12), [2026-12-05,2026-12-08)).
INSERT 0 1`}
        note="Rahul's stay overlaps Priya's on the night of the 7th: refused, even if two app servers insert at the same instant. Meera checks in on the 8th, the day Priya checks out: allowed."
      />
      <Code
        id="hotel-q3"
        file="Q3: Priya cancels; now Rahul can have the 7th"
        lang="sql"
        code={`UPDATE stays SET status = 'cancelled' WHERE guest = 'Priya';
INSERT INTO stays (room_id, guest, nights) VALUES (11, 'Rahul', '[2026-12-07, 2026-12-08)');
SELECT r.number, s.guest, s.nights, s.status
FROM stays s JOIN rooms r ON r.id = s.room_id ORDER BY r.number, lower(s.nights);`}
        output={`UPDATE 1
INSERT 0 1

 number | guest |         nights          |  status
--------+-------+-------------------------+-----------
 101    | Priya | [2026-12-05,2026-12-08) | cancelled
 101    | Rahul | [2026-12-07,2026-12-08) | confirmed
 101    | Meera | [2026-12-08,2026-12-10) | confirmed
 102    | Kabir | [2026-12-07,2026-12-09) | confirmed`}
        note={<>The <code>WHERE (status = 'confirmed')</code> on the constraint makes it partial: cancelled stays no longer block anyone, but stay in the table for history.</>}
      />
      <Table
        head={["Query", "Index", "Why"]}
        rows={[
          ["Q1 free rooms, Q2 clash check", "the GiST index the EXCLUDE constraint creates", "it answers 'overlaps' (&&) on (room, nights) directly"],
          ["rooms of a hotel", "UNIQUE (hotel_id, number)", "its index starts with hotel_id"],
          ["'my trips' page", "stays (guest) (in a real schema: guest_id)", "one guest's stays"],
        ]}
      />

      <h2>Drill 6: threaded comments (a tree in a table)</h2>
      <p>
        <strong>Clarify:</strong> readers comment on a post and reply to comments, to any depth (Reddit, YouTube). Pages show a
        whole thread, indented. Reads are far more common than writes.
      </p>
      <p>
        The simplest model is an <strong>adjacency list</strong>: every comment stores its parent's id, and top-level comments
        have no parent. To read a whole thread you follow parent links level by level, which SQL does with a{" "}
        <strong>recursive CTE</strong> (from the <a href="#/sql/ctes">CTE lesson</a>): a starting query, plus a step that is
        repeated on the rows found so far until it finds nothing new.
      </p>
      <Flow
        caption={<>The seeded thread on post 7. Each arrow points from a reply to the comment it answers; comment 4 is three levels deep.</>}
        chart={`flowchart BT
  C2["2 · Ravi"] --> C1["1 · Asha"]
  C3["3 · Asha"] --> C2
  C4["4 · Ravi"] --> C3
  C5["5 · Meera"] --> C1
  C6["6 · Kabir<br/>(top level)"]`}
      />
      <Code id="cm" file="comments.sql" code={CM_SQL} hl="4" />
      <Code id="cm-seed" file="comments_seed.sql" code={CM_SEED} />
      <Code
        id="cm-q1"
        file="Q1: the whole thread for post 7, indented"
        lang="sql"
        code={`WITH RECURSIVE thread AS (
  SELECT id, parent_id, author, body, 0 AS depth, ARRAY[id] AS path
  FROM comments
  WHERE post_id = 7 AND parent_id IS NULL            -- start: top-level comments
  UNION ALL
  SELECT c.id, c.parent_id, c.author, c.body, t.depth + 1, t.path || c.id
  FROM comments c
  JOIN thread t ON c.parent_id = t.id                -- step: children of rows found so far
)
SELECT repeat('    ', depth) || author || ': ' || body AS thread
FROM thread
ORDER BY path;`}
        output={`                thread
---------------------------------------
 Asha: Great post on MVCC
     Ravi: Agreed, the stepper helped
         Asha: Which step was hardest?
             Ravi: The snapshot one
     Meera: Could you add VACUUM?
 Kabir: Typo in the second diagram`}
        note={<><code>path</code> is the list of ids from the top comment down, for example {"{1,2,3}"}. Sorting by it puts every reply right under its parent.</>}
      />
      <Code
        id="cm-q2"
        file="Q2: how many replies sit under comment 2 (at any depth)?"
        lang="sql"
        code={`WITH RECURSIVE sub AS (
  SELECT id FROM comments WHERE id = 2
  UNION ALL
  SELECT c.id FROM comments c JOIN sub ON c.parent_id = sub.id
)
SELECT count(*) - 1 AS replies_under_2 FROM sub;`}
        output={` replies_under_2
-----------------
               2`}
      />
      <Code
        id="cm-q3"
        file="Q3: the chain from comment 4 up to its top comment"
        lang="sql"
        code={`WITH RECURSIVE up AS (
  SELECT id, parent_id, author, 0 AS hops FROM comments WHERE id = 4
  UNION ALL
  SELECT c.id, c.parent_id, c.author, up.hops + 1 FROM comments c JOIN up ON c.id = up.parent_id
)
SELECT id, author, hops FROM up ORDER BY hops DESC;`}
        output={` id | author | hops
----+--------+------
  1 | Asha   |    3
  2 | Ravi   |    2
  3 | Asha   |    1
  4 | Ravi   |    0`}
        note="This time the step walks up: join on c.id = up.parent_id instead of c.parent_id = t.id."
      />
      <Table
        head={["Model", "Stores", "Whole subtree", "Move a subtree", "Use when"]}
        rows={[
          ["adjacency list (above)", "parent_id", "recursive CTE, one index probe per level", "change one parent_id", "the default; trees a few levels deep"],
          ["closure table", "a comment_paths(ancestor, descendant, depth) row for every ancestor pair", "one plain join, no recursion", "delete and re-insert many path rows", "deep trees read far more than they change"],
          ["materialised path", "a path text like '1/2/3'", "LIKE '1/2/%' on an index", "rewrite the path of every descendant", "simple, read-heavy, rarely moved"],
        ]}
      />
      <p>
        Indexes: <code>comments (post_id, parent_id)</code> finds a post's top-level comments, and <code>comments (parent_id)</code>{" "}
        makes every recursive step one index lookup. Without the second, each level scans the table.
      </p>

      <h2>Drill 7: your own project</h2>
      <p>
        Interviewers love "tell me about the schema of something you built", because you can't have memorised it. Fill in this
        template for one of your projects, out loud, in 25 minutes:
      </p>
      <Code id="template" file="my_project_schema.txt" lang="text" code={TEMPLATE} />

      <h2>Predict the answer</h2>
      <Trap n={1} title="Where do seats live?" tag="BookMyShow" q="A candidate puts seat rows under shows (show_id, label) and creates 200 seat rows for every new show. What's the problem, and is it ever right?">
        <p>
          It duplicates the physical layout for every show (200 rows × thousands of shows a day) and makes layout changes painful. Seats
          belong to screens; what's sold per show is a (show, seat) pair. It <em>can</em> be a deliberate denormalisation: pre-creating a{" "}
          <code>show_seats</code> row per seat with a status makes the seat map and the hold a single-table operation, which many real
          systems do. Say which you chose and why.
        </p>
      </Trap>
      <Trap n={2} title="The follows primary key" tag="Twitter" q="follows has PRIMARY KEY (follower_id, followee_id). Which of these does it serve: 'who does Asha follow?' and 'who follows srk?'">
        <p>
          Only the first. A composite index serves a leftmost-prefix lookup (<code>follower_id = 1</code>); for{" "}
          <code>followee_id = 4</code> you need the extra <code>follows (followee_id)</code> index, which is why the schema creates it.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Design the database for BookMyShow.">
        <p>
          <strong>Definition of the problem:</strong> browse shows by city/movie/date, view a seat map, book seats without double
          booking. <strong>Mechanism:</strong> cities → theatres → screens → seats (physical); shows = movie × screen × time; bookings +
          booking_seats with UNIQUE (show_id, seat_id). Indexes: shows (movie_id, starts_at), theatres (city_id), bookings (user_id,
          created_at). <strong>Trade-off:</strong> normalised seats vs a pre-materialised show_seats table for faster seat maps and holds.{" "}
          <strong>Real system:</strong> holds with expiry during payment, cache seat maps, partition bookings by date.
        </p>
      </QA>
      <QA level="mid" q="Fan-out on read vs fan-out on write for a feed?">
        <p>
          Read: store tweets once and join at feed time; cheap writes, expensive reads. Write: copy each tweet id into every follower's
          timeline; expensive writes, very cheap reads. Most users get fan-out on write; accounts with millions of followers are merged in
          at read time (hybrid), because writing millions of timeline rows per tweet is too slow.
        </p>
      </QA>
      <QA level="mid" q="How do you stop overselling stock?">
        <p>
          Make the check and the decrement one atomic statement: <code>UPDATE inventory SET reserved = reserved + n WHERE product_id = ? AND on_hand - reserved &gt;= n</code>,
          and treat 0 rows as out of stock. Back it with <code>CHECK (reserved &lt;= on_hand)</code>. Reserve at checkout, convert to a
          deduction when payment succeeds, release on timeout.
        </p>
      </QA>
      <QA level="adv" q="Why store unit_price in order_items when products already has a price?">
        <p>
          It's a historical fact, not derived data: the order must show the price at purchase time even after the product price changes.
          This looks like denormalisation but isn't redundancy: the two prices mean different things (current price vs price paid).
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          Four 25-minute drills with a timer, out loud, ideally recorded or with a friend asking "what if two users do that at once?":
          BookMyShow, Twitter follows + feed, e-commerce orders + inventory, and your own project with the template. Then, as a second pass, the wallet ledger, the hotel bookings and the comment tree. For each, produce
          the ER diagram, the CREATE TABLEs, 3 queries and their indexes, then run the SQL in Postgres and fix whatever fails.
        </p>
      </Callout>

      <Recap
        items={[
          <>Method: clarify → ER → tables → 3 queries → indexes (+ the race and the scale story), in 25 minutes.</>,
          <>Put business rules in constraints: UNIQUE (show_id, seat_id), CHECK (reserved &lt;= on_hand), UNIQUE idempotency keys.</>,
          <>Every M:N gets a join table; every FK you filter on needs its own index in Postgres.</>,
          <>Feeds: fan-out on read vs write, hybrid for celebrities.</>,
          <>Money in integer paise; snapshot prices in order_items; reserve stock with a conditional UPDATE.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can do one drill cold in 25 minutes while talking aloud: ER, CREATE TABLEs, 3 queries, indexes.</>,
          <>You ran all three schemas in Postgres and every query on this page returns the output shown.</>,
          <>You can explain fan-out on read vs write and the celebrity problem in 2 minutes.</>,
          <>You filled in the template for your own project and can defend each constraint and index.</>,
          <>You ran the wallet, hotel and comments drills and can explain double entry, an EXCLUDE constraint on date ranges, and a recursive CTE over parent_id.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 3: Postgres in production (DB-6)                             */
/* ------------------------------------------------------------------ */

const JPA_JAVA = `@Entity
class Show {
    @Id Long id;
    @ManyToOne(fetch = FetchType.LAZY)          // movie is loaded only when first touched
    Movie movie;
    OffsetDateTime startsAt;
    Movie getMovie() { return movie; }
}

@Entity
class Movie {
    @Id Long id;
    String title;
    String getTitle() { return title; }
}

interface ShowRepository extends JpaRepository<Show, Long> {
    List<Show> findByIdLessThanEqual(Long id);                   // SELECT ... FROM shows WHERE id <= ?

    @Query("SELECT s FROM Show s JOIN FETCH s.movie WHERE s.id <= :id")
    List<Show> findWithMovies(@Param("id") Long id);             // the fix: one query with a join
}

public class TodayPage {
    static void render(ShowRepository repo) {
        for (Show s : repo.findByIdLessThanEqual(50L)) {         // 1 query
            System.out.println(s.getMovie().getTitle());         // +1 query per movie: N+1
        }
    }
}`;

const SHOWTIME_SQL = `CREATE TABLE movies (id int PRIMARY KEY, title text NOT NULL);
CREATE TABLE shows (
  id        int PRIMARY KEY,
  movie_id  int NOT NULL REFERENCES movies(id),
  starts_at timestamptz NOT NULL
);
CREATE TABLE bookings (
  id        bigserial PRIMARY KEY,
  show_id   int  NOT NULL REFERENCES shows(id),
  seat      text NOT NULL,
  user_id   int  NOT NULL,
  booked_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO movies SELECT g, 'Movie ' || g FROM generate_series(1, 50) g;
INSERT INTO shows SELECT g, 1 + (g % 50), '2026-11-28 10:00+05:30'::timestamptz + (g % 12) * interval '1 hour'
FROM generate_series(1, 1000) g;
INSERT INTO bookings (show_id, seat, user_id)
SELECT 1 + (g % 1000), chr(65 + (g % 10)) || (g % 20), g % 50000
FROM generate_series(1, 1000000) g;      -- 1M bookings, about 80 MB with its index`;

const VAC_TRIM = `-- while 'forgotten_tx' (BEGIN ISOLATION LEVEL REPEATABLE READ; one SELECT) sits idle:
VACUUM (VERBOSE) bookings;
-- after forgotten_tx commits:
VACUUM (VERBOSE) bookings;`;

function ProductionBody() {
  return (
    <>
      <Scenario
        title="ShowTime goes live: the first Friday-night incidents"
        cast={[
          ["ShowTime", "a Spring Boot + Hibernate booking app, 6 instances, each with a HikariCP connection pool"],
          ["bookings", "1,000,000 rows; shows (1,000) and movies (50) beside it"],
          ["report", "an analyst's session that ran one SELECT and then went for chai, transaction still open"],
          ["migration", "a deploy that adds a column to bookings"],
          ["you", "on call, with psql, pg_stat_activity and pg_stat_statements"],
        ]}
      >
        <p>
          The schema is right and the transactions are correct. Production still finds new ways to hurt: too many connections, an
          ORM sending thousands of tiny queries, a migration that freezes every request, a table that doubles in size. Each section
          below is one incident, reproduced on Postgres 18 with the table on the right, and the tool that finds it.
        </p>
      </Scenario>
      <Code
        id="showtime"
        file="showtime.sql"
        code={SHOWTIME_SQL}
        note={<>Load it into its own schema first (<code>CREATE SCHEMA showtime; SET search_path = showtime;</code>): its <code>bookings</code> has a different shape from DB-4's.</>}
      />

      <h2>One process per connection</h2>
      <p>
        Postgres starts a separate operating-system <strong>process</strong> (a <em>backend</em>) for every client connection. Here
        are three app connections, seen from inside and outside the database:
      </p>
      <Code
        id="backends"
        file="psql + Terminal"
        code={`SELECT pid, backend_type, application_name, state FROM pg_stat_activity ORDER BY backend_type, pid;
-- and from the OS:
ps -o pid,ppid,rss,command -p 96976,96977,96978`}
        output={`  pid  |         backend_type         | application_name | state
-------+------------------------------+------------------+--------
 88042 | autovacuum launcher          |                  |
 88039 | background writer            |                  |
 88038 | checkpointer                 |                  |
 96976 | client backend               | showtime-app     | active
 96977 | client backend               | showtime-app     | active
 96978 | client backend               | showtime-app     | active
 97015 | client backend               | psql             | active
 88035 | io worker                    |                  |
 88041 | walwriter                    |                  |

  PID  PPID    RSS COMMAND
96976 88034   5280 postgres: postgres postgres 127.0.0.1(57694) SELECT
96977 88034   5984 postgres: postgres postgres 127.0.0.1(57695) SELECT
96978 88034   5344 postgres: postgres postgres 127.0.0.1(57696) SELECT`}
        note="Real output, trimmed (two more io workers and the replication launcher removed). Each client backend is a child (PPID 88034) of the postmaster. RSS is a fresh backend's memory in KB; it grows with caches and work_mem as queries run."
      />
      <p>
        A process costs memory, a slot in <code>max_connections</code> (default 100), and work for the whole server: every new
        snapshot scans the list of running transactions, and hundreds of runnable processes fight over the same CPU cores. Opening
        a connection is also slow (a fork plus authentication, often several milliseconds). So you never open one per request, and
        you never want thousands.
      </p>

      <h2>Connection pools and the knee</h2>
      <p>
        A <strong>pool</strong> keeps a few connections open and lends them out: a request borrows one for the length of its
        transaction and returns it. HikariCP does this inside each Java app; <strong>PgBouncer</strong> does it in front of the
        database for all apps together.
      </p>
      <Flow
        caption={<>ShowTime's path to the database. 6 instances × 200 request threads would be 1,200 connections; pooling turns them into a few dozen real backends.</>}
        chart={`flowchart LR
  T["6 app instances<br/>200 request threads each"] --> H["HikariCP per instance<br/>maximumPoolSize = 10"]
  H --> B["PgBouncer<br/>transaction pooling"]
  B --> P["Postgres<br/>~30 backends"]`}
      />
      <p>
        How big should the pool be? Smaller than people think. A database server can only run as many queries at once as it has CPU
        cores (plus some overlap while queries wait on disk). Beyond that, extra connections don't add throughput; they queue for the
        CPU and for locks, and every query gets slower. We measured it with <code>pgbench -S</code> (primary-key lookups) on a
        10-core laptop:
      </p>
      <Rows
        title="pgbench select-only, 6 s per run (real numbers; pgbench itself shares the CPU, so treat them as rough)"
        head={["connections", "transactions / s", "avg latency"]}
        rows={[
          [1, "34,048", "0.03 ms"],
          [5, "88,680", "0.06 ms"],
          [10, "90,211", "0.11 ms"],
          [20, "106,103", "0.19 ms"],
          [40, "110,909", "0.36 ms"],
          [80, "118,347", "0.68 ms"],
          [160, "100,031", "1.60 ms"],
          [250, "97,452", "2.57 ms"],
        ]}
        hl={[3, 8]}
        note="Throughput rises steeply up to about the core count (10 connections: 90k/s), creeps up to a peak at 80 (118k/s), then drops (250: 97k/s). Latency grows the whole way: 0.11 ms at 10 → 2.57 ms at 250, 23× worse for about the same work. That bend at the core count is the knee."
      />
      <Callout kind="rule" title="Sizing rule of thumb">
        <p>
          HikariCP's guidance: connections ≈ (CPU cores × 2) + number of disks (effective spindles). For a 4-core database server
          that's about 10, and that budget is shared by <em>all</em> app instances. Start small, measure latency and throughput, and
          grow only while throughput still rises. In Spring Boot: <code>spring.datasource.hikari.maximum-pool-size=10</code>.
        </p>
      </Callout>
      <Table
        head={["PgBouncer pool_mode", "A server connection is lent for…", "Breaks"]}
        rows={[
          ["session", "the whole client connection", "nothing, but saves little: one backend per connected client"],
          ["transaction", "one transaction", "session state: SET without LOCAL, session advisory locks, LISTEN, temp tables (prepared statements need PgBouncer 1.21+ with max_prepared_statements)"],
          ["statement", "one statement", "multi-statement transactions are refused"],
        ]}
      />

      <h2>The ORM N+1</h2>
      <p>
        The "today's shows" page lists 50 shows with their movie titles. With a lazy <code>@ManyToOne</code>, Hibernate loads the
        shows with one query, then fires one more query the first time each show's movie is touched.
      </p>
      <Code
        id="jpa"
        file="TodayPage.java"
        code={JPA_JAVA}
        hl="4,27"
        note="Compile-checked against stub annotations (Hibernate and Spring Data aren't installed here). The SQL it would send was replayed against Postgres below."
      />
      <Flow
        caption={<>N+1 as a timeline: 1 query for the list, then N round trips, each small and fast, so no single query ever shows up as slow.</>}
        chart={`sequenceDiagram
  participant App as TodayPage
  participant DB as Postgres
  App->>DB: SELECT ... FROM shows WHERE id <= 50
  DB-->>App: 50 shows
  loop for each show (50 times)
    App->>DB: SELECT ... FROM movies WHERE id = ?
    DB-->>App: 1 movie
  end
  Note over App,DB: 51 round trips. The fix: 1 query with JOIN FETCH`}
      />
      <p>
        You find it in <strong>pg_stat_statements</strong>, an extension that groups queries by shape (constants become{" "}
        <code>$1</code>) and counts calls, rows and time. The give-away is a tiny query with a huge <code>calls</code> count and{" "}
        <code>rows</code> ≈ <code>calls</code>:
      </p>
      <Code
        id="pss-n1"
        file="psql"
        code={`SELECT calls, rows, query
FROM pg_stat_statements
WHERE query ~* 'from (shows|movies)' AND query !~* 'format|pg_stat'
ORDER BY calls DESC;`}
        output={` calls | rows |                                               query
-------+------+----------------------------------------------------------------------------------------------------
    50 |   50 | SELECT id, title FROM movies WHERE id = $1
     1 |   50 | SELECT id, movie_id, starts_at FROM shows WHERE id <= $1
     1 |   50 | SELECT s.id, s.starts_at, m.title FROM shows s JOIN movies m ON m.id = s.movie_id WHERE s.id <= $1`}
        note="Real output after one page load the N+1 way and one the fixed way. Same 50 rows: 51 calls vs 1 call. In production the movies line would read calls = 2,000,000 after a day."
      />
      <Callout kind="do" title="Turning on pg_stat_statements">
        <p>
          It must be preloaded: add <code>shared_preload_libraries = 'pg_stat_statements'</code> to <code>postgresql.conf</code>,
          restart, then <code>CREATE EXTENSION pg_stat_statements;</code> in your database. Managed services (RDS, Cloud SQL) usually
          have it on already. Fixes for N+1: <code>JOIN FETCH</code>, <code>@EntityGraph</code>, or Hibernate's{" "}
          <code>@BatchSize</code> (loads the lazy side 50 ids at a time with <code>WHERE id IN (…)</code>).
        </p>
      </Callout>

      <h2>Finding slow queries</h2>
      <p>Three tools, three questions:</p>
      <Table
        head={["Tool", "Answers", "Use when"]}
        rows={[
          ["pg_stat_statements", "which query shapes cost the most in total?", "weekly review; 'the DB is slow lately'"],
          ["log_min_duration_statement", "which individual executions were slower than X ms?", "catch outliers with their real parameters"],
          ["pg_stat_activity", "what is running or waiting right now?", "live incident: 'everything is stuck'"],
        ]}
      />
      <Code
        id="pss-top"
        file="psql"
        code={`SELECT calls, round(total_exec_time::numeric, 1) AS total_ms,
       round(mean_exec_time::numeric, 1) AS mean_ms, query
FROM pg_stat_statements
WHERE query !~* 'pg_stat|SET '
ORDER BY total_exec_time DESC
LIMIT 3;`}
        output={` calls | total_ms | mean_ms |                      query
-------+----------+---------+--------------------------------------------------
     3 |     53.3 |    17.8 | SELECT count(*) FROM bookings WHERE user_id = $1
     2 |      0.0 |     0.0 | SELECT * FROM shows WHERE id = $1`}
        note="Real output after a few queries. 'My bookings' (user_id = ?) scans 1M rows because there is no index on user_id: 17.8 ms each. Sort by total_exec_time to find what to fix first; a 1 ms query called 10 million times beats a 5 s query called once."
      />
      <Code
        id="slowlog"
        file="server.log"
        code={`-- postgresql.conf (or per session as superuser):
-- log_min_duration_statement = '10ms'`}
        output={`LOG:  duration: 18.471 ms  statement: SELECT count(*) FROM bookings WHERE user_id = 4242;`}
        note="Real log line. Unlike pg_stat_statements, the log keeps the actual parameter (4242), so you can paste it into EXPLAIN ANALYZE."
      />
      <Flow
        caption={<>A triage path for "the app is slow". Each box is a query you can run; the <a href="#/dbms/explain">DB-2 EXPLAIN lesson</a> covers the EXPLAIN step.</>}
        chart={`flowchart TD
  S["app is slow"] --> A{"pg_stat_activity:<br/>many sessions waiting?"}
  A -- "yes, wait_event_type = Lock" --> L["find the blocker:<br/>pg_blocking_pids(pid)"]
  A -- "no, all active on CPU / IO" --> P["pg_stat_statements:<br/>top total_exec_time"]
  P --> E["EXPLAIN (ANALYZE, BUFFERS)<br/>on the top query"]
  E --> F["index, rewrite, or fix N+1"]
  L --> K["end the blocker, or<br/>fix the code holding locks"]`}
      />

      <h2>Locks you will use on purpose</h2>
      <p>
        On a copy of the DB-4 <code>seats</code> table (created in the showtime schema below), seeded with six free seats for show
        7, session A locked seats A1 and A2 (<code>FOR UPDATE</code>) and took advisory lock 7001, then sat for a few seconds.
        Session B tried each tool in turn. Real output:
      </p>
      <Code
        id="seats7"
        file="seats_show7.sql"
        code={`CREATE TABLE seats (show_id int, seat text, booked_by text, version int NOT NULL DEFAULT 0,
                    PRIMARY KEY (show_id, seat));
INSERT INTO seats (show_id, seat) SELECT 7, 'A' || g FROM generate_series(1, 6) g;   -- A1 … A6`}
      />
      <Code
        id="locks"
        file="psql (session B)"
        code={`SELECT seat FROM seats WHERE show_id = 7 AND seat = 'A1' FOR UPDATE NOWAIT;

SELECT seat FROM seats
WHERE show_id = 7 AND booked_by IS NULL
ORDER BY seat LIMIT 2
FOR UPDATE SKIP LOCKED;

SET lock_timeout = '1s';
\\timing on
UPDATE seats SET booked_by = 'Rahul' WHERE show_id = 7 AND seat = 'A1';
\\timing off

SELECT pg_try_advisory_lock(7001);`}
        output={`ERROR:  could not obtain lock on row in relation "seats"

 seat
------
 A3
 A4

ERROR:  canceling statement due to lock timeout
CONTEXT:  while updating tuple (0,1) in relation "seats"
Time: 1002.338 ms (00:01.002)

 pg_try_advisory_lock
----------------------
 f`}
      />
      <Table
        head={["Tool", "What it does", "Typical use"]}
        rows={[
          ["FOR UPDATE", "lock the rows you read until commit", "read-then-write on known rows (DB-4 fix 1)"],
          ["NOWAIT", "fail at once instead of waiting", "'someone else is editing this', show an error immediately"],
          ["SKIP LOCKED", "silently skip rows others have locked", "job queues; 'give me any 2 free seats'"],
          ["lock_timeout", "give up waiting after N ms", "migrations; any request with a latency budget"],
          ["pg_advisory_lock(key)", "a lock on a number you choose, not a row", "'only one instance runs the nightly payout job'"],
        ]}
      />
      <p>
        Deadlocks in production land in the server log with both queries, which is how you find the two code paths that lock in
        opposite orders. Real log from the transfer/refund deadlock of the{" "}
        <a href="#/dbms/schedules">schedules lesson</a>:
      </p>
      <Code
        id="dl-log"
        file="server.log"
        code={`LOG:  process 5591 detected deadlock while waiting for ShareLock on transaction 805400 after 1000.477 ms
ERROR:  deadlock detected
DETAIL:  Process 5591 waits for ShareLock on transaction 805400; blocked by process 5589.
        Process 5589 waits for ShareLock on transaction 805401; blocked by process 5591.
        Process 5591: UPDATE accounts SET balance = balance + 100 WHERE id = 1;
        Process 5589: UPDATE accounts SET balance = balance + 500 WHERE id = 2;`}
        note="Trimmed (timestamps, CONTEXT and STATEMENT lines removed). The ERROR and DETAIL lines are always logged. The first LOG line ('detected deadlock while waiting…') appears only because our scratch server had log_lock_waits = on, which is off by default; turn it on in production to also log every lock wait longer than deadlock_timeout, deadlock or not."
      />

      <h2>Safe migrations: the lock queue</h2>
      <p>
        Most <code>ALTER TABLE</code> forms need an <strong>ACCESS EXCLUSIVE</strong> lock, which conflicts with everything, even a
        plain SELECT. Adding a nullable column takes milliseconds once it has the lock. The danger is <em>waiting</em> for the lock:
        lock requests queue in order, so every query that arrives after the ALTER queues behind it. We reproduced it with four
        sessions (each first ran <code>SET application_name = 'report'</code>, <code>'migration'</code> or <code>'app'</code>, so
        pg_stat_activity can tell them apart):
      </p>
      <Points>
        <li><code>report</code> (t = 0): <code>BEGIN; SELECT count(*) FROM bookings;</code> then idles, transaction open.</li>
        <li><code>migration</code> (t = 1): <code>ALTER TABLE bookings ADD COLUMN coupon text;</code></li>
        <li><code>app</code> (t = 2): <code>SELECT id, seat FROM bookings WHERE id = 42;</code>, a 1 ms query.</li>
        <li>observer (t = 3): looks at pg_stat_activity and pg_locks.</li>
      </Points>
      <Code
        id="lockq"
        file="psql (observer, t = 3)"
        code={`SELECT pid, application_name AS app, state, wait_event_type AS wait_type, wait_event,
       pg_blocking_pids(pid) AS blocked_by, left(query, 44) AS query
FROM pg_stat_activity WHERE application_name IN ('report', 'migration', 'app')
ORDER BY application_name DESC;
SELECT l.pid, a.application_name AS app, l.mode, l.granted
FROM pg_locks l JOIN pg_stat_activity a USING (pid)
WHERE l.relation = 'bookings'::regclass ORDER BY a.application_name DESC;`}
        output={` pid  |    app    |        state        | wait_type | wait_event | blocked_by |                    query
------+-----------+---------------------+-----------+------------+------------+----------------------------------------------
 3793 | report    | idle in transaction | Client    | ClientRead | {}         | SELECT count(*) FROM bookings;
 3796 | migration | active              | Lock      | relation   | {3793}     | ALTER TABLE bookings ADD COLUMN coupon text;
 3794 | app       | active              | Lock      | relation   | {3796}     | SELECT id, seat FROM bookings WHERE id = 42;

 pid  |    app    |        mode         | granted
------+-----------+---------------------+---------
 3793 | report    | AccessShareLock     | t
 3796 | migration | AccessExclusiveLock | f
 3794 | app       | AccessShareLock     | f`}
        outputKind="runtime"
        note="The app's SELECT only needs AccessShareLock, which the report already holds happily. It is blocked by the migration (blocked_by = {3796}), which is itself waiting for the report. In our runs the app's 1 ms query took about 4 s (4,023 ms) and the ALTER about 5 s, both waiting for the report to commit. With hundreds of requests per second, every one of them piles up behind the ALTER: the whole app freezes."
      />
      <Flow
        caption={<>The lock queue. The migration hasn't done anything yet; just waiting in line is enough to freeze reads.</>}
        chart={`sequenceDiagram
  participant R as report (idle in tx)
  participant T as bookings lock queue
  participant M as migration
  participant A as app requests
  R->>T: AccessShare: granted
  M->>T: AccessExclusive: must wait for report
  A->>T: AccessShare: queued behind migration
  A->>T: more requests: all queued
  Note over T,A: the app is frozen until report ends
  R->>T: COMMIT (after 6 s)
  T-->>M: ALTER runs (ms)
  T-->>A: queue drains`}
      />
      <p>
        <strong>The fix: never wait long for the lock.</strong> Set <code>lock_timeout</code> in the migration, let it fail fast, and
        retry later. Same four sessions, migration with a 2 s timeout:
      </p>
      <Compare>
        <Side title="migration">
          <Code
            id="lt-m"
            file="psql"
            code={`SET lock_timeout = '2s';
\\timing on
ALTER TABLE bookings ADD COLUMN coupon text;`}
            output={`ERROR:  canceling statement due to lock timeout
Time: 2001.876 ms (00:02.002)`}
            outputKind="runtime"
          />
        </Side>
        <Side title="app (arrived 1 s after the ALTER)">
          <Code
            id="lt-a"
            file="psql"
            code={`\\timing on
SELECT id, seat FROM bookings WHERE id = 42;`}
            output={` id | seat
----+------
 42 | C2

Time: 1007.158 ms (00:01.007)`}
          />
        </Side>
      </Compare>
      <p>
        The app stalled for 1 s instead of 4+, and the migration tool simply retries (in a loop with a short timeout) until it gets
        a quiet moment. Other migration rules:
      </p>
      <Table
        head={["Change", "What happens", "Safe way"]}
        rows={[
          ["ADD COLUMN coupon text (nullable)", "metadata only, instant once locked", "lock_timeout + retry"],
          ["ADD COLUMN status text NOT NULL DEFAULT 'confirmed'", "instant since PG 11: the constant default is stored once, not written to every row (we measured 4.5 ms on 1M rows)", "lock_timeout + retry"],
          ["ADD COLUMN ref uuid DEFAULT gen_random_uuid()", "volatile default: rewrites the whole table under ACCESS EXCLUSIVE (2,554 ms on our 1M rows; minutes at 100M)", "add nullable, backfill in batches, then set the default"],
          ["CREATE INDEX", "SHARE lock: blocks all writes for the whole build", "CREATE INDEX CONCURRENTLY"],
          ["ADD CONSTRAINT … CHECK / FOREIGN KEY", "scans the table while locked", "add NOT VALID, then VALIDATE CONSTRAINT (weaker lock)"],
          ["ALTER COLUMN coupon SET NOT NULL", "scans every row under ACCESS EXCLUSIVE to prove there is no NULL (68 ms on our 1M rows; it grows with the table)", "CHECK (coupon IS NOT NULL) NOT VALID, then VALIDATE, then SET NOT NULL (run below)"],
          ["ALTER COLUMN user_id TYPE bigint", "rewrites the whole table and every index under ACCESS EXCLUSIVE (2,288 ms on 1M rows; the table got a new file on disk)", "add a new bigint column, backfill in batches, switch over in one short transaction"],
          ["ALTER COLUMN seat TYPE varchar(20) (was varchar(10))", "only widens a limit: no rewrite, 0.2 ms", "lock_timeout + retry (but text → varchar(10) did rewrite: 2,171 ms)"],
        ]}
      />
      <Compare>
        <Side kind="bad" title="CREATE INDEX">
          <Code
            id="ci"
            file="psql (session B inserts 0.3 s into the build)"
            code={`\\timing on
INSERT INTO bookings (show_id, seat, user_id) VALUES (7, 'A7', 4242);`}
            output={`Time: 143.512 ms`}
            outputKind="runtime"
            note="The insert waited until the 450 ms build finished. On a 100M-row table that wait is minutes, for every write."
          />
        </Side>
        <Side kind="good" title="CREATE INDEX CONCURRENTLY">
          <Code
            id="cic"
            file="psql (same timing)"
            code={`\\timing on
INSERT INTO bookings (show_id, seat, user_id) VALUES (7, 'A7', 4242);`}
            output={`Time: 2.406 ms`}
            note="No wait. The concurrent build took a bit longer (520 ms), can't run inside a transaction block, and if it fails it leaves an INVALID index you must drop and retry."
          />
        </Side>
      </Compare>

      <h3>SET NOT NULL without the long lock</h3>
      <p>
        Say every booking now has a coupon (we backfilled <code>coupon = 'NONE'</code> on all 1M rows) and you want the column
        to be <code>NOT NULL</code>. A plain <code>SET NOT NULL</code> must read every row to check, while holding ACCESS
        EXCLUSIVE, so the app is frozen for the whole scan. Split it so the scan happens under a weaker lock:
      </p>
      <Code
        id="notnull"
        file="psql (1M bookings)"
        code={`\\timing on
ALTER TABLE bookings ADD CONSTRAINT coupon_not_null CHECK (coupon IS NOT NULL) NOT VALID;
ALTER TABLE bookings VALIDATE CONSTRAINT coupon_not_null;
ALTER TABLE bookings ALTER COLUMN coupon SET NOT NULL;
ALTER TABLE bookings DROP CONSTRAINT coupon_not_null;`}
        output={`ALTER TABLE
Time: 0.218 ms
ALTER TABLE
Time: 27.401 ms
ALTER TABLE
Time: 0.214 ms
ALTER TABLE
Time: 0.122 ms`}
        note="Real timings. Step 1 only records the rule (new rows are checked from now on). Step 2 does the scan, but VALIDATE takes a SHARE UPDATE EXCLUSIVE lock, which lets SELECTs and writes carry on. Step 3 sees a valid CHECK that already proves no NULLs, so it skips the scan: 0.2 ms instead of the 68 ms full scan. Step 4 removes the now-redundant CHECK."
      />

      <h3>Timeouts that cap the damage</h3>
      <p>
        <code>lock_timeout</code> limits how long you <em>wait for a lock</em>. Two more settings limit how long work may run,
        so one runaway query or forgotten transaction can't hold locks and a connection for hours:
      </p>
      <Compare>
        <Side title="statement_timeout: one statement">
          <Code
            id="stmt-to"
            file="psql"
            code={`\\timing on
SELECT count(DISTINCT (user_id, seat)) FROM bookings;
SET statement_timeout = '100ms';
SELECT count(DISTINCT (user_id, seat)) FROM bookings;`}
            output={` count
-------
 50000

Time: 765.216 ms
ERROR:  canceling statement due to statement timeout
Time: 221.292 ms`}
            outputKind="runtime"
            note="The same report query: 765 ms without a limit, cancelled with one. The cancel landed a little after 100 ms because a query stops at its next safe checkpoint."
          />
        </Side>
        <Side title="transaction_timeout: the whole transaction (Postgres 17+)">
          <Code
            id="tx-to"
            file="psql"
            code={`SET transaction_timeout = '2s';
BEGIN;
SELECT count(*) FROM shows;
SELECT pg_sleep(1);
SELECT pg_sleep(1.5);   -- the transaction passes 2 s here`}
            output={` count
-------
  1000

 pg_sleep
----------
 

FATAL:  terminating connection due to transaction timeout
server closed the connection unexpectedly`}
            outputKind="runtime"
            note="Each statement was short, but the transaction as a whole passed 2 s, so Postgres ended the session. Unlike statement_timeout, it also catches a transaction that is slow because the app pauses between statements."
          />
        </Side>
      </Compare>
      <p>
        Set them per application role, not server-wide, because a nightly batch job legitimately runs longer than a web request:{" "}
        <code>ALTER ROLE showtime_app SET statement_timeout = '5s';</code>. In a migration, combine a short <code>lock_timeout</code>{" "}
        with a generous <code>statement_timeout</code>.
      </p>

      <h2>VACUUM and bloat</h2>
      <p>
        Remember from <a href="#/dbms/acid-internals">How ACID is implemented</a>: an UPDATE writes a new row version and leaves
        the old one behind, dead. <strong>VACUUM</strong> finds dead
        versions that no running transaction can still see and marks their space reusable. <strong>Autovacuum</strong> runs it
        automatically when a table's dead rows exceed 50 + 20% of its rows (defaults). We turned autovacuum off for{" "}
        <code>bookings</code>, left a REPEATABLE READ transaction idle in another session, and updated every row:
      </p>
      <Code
        id="bloat"
        file="psql"
        code={`SELECT pg_size_pretty(pg_relation_size('bookings')) AS size, n_live_tup, n_dead_tup
FROM pg_stat_user_tables WHERE relname = 'bookings';
UPDATE bookings SET booked_at = booked_at + interval '1 second';
-- same SELECT again`}
        output={` size  | n_live_tup | n_dead_tup
-------+------------+------------
 65 MB |    1000004 |          0

  size  | n_live_tup | n_dead_tup
--------+------------+------------
 130 MB |    1000004 |    1000004`}
      />
      <Code
        id="vac"
        file="psql"
        code={VAC_TRIM}
        output={`tuples: 0 removed, 2000008 remain, 1000004 are dead but not yet removable
removable cutoff: 805390, which was 1 XIDs old when operation ended

tuples: 1000004 removed, 1000004 remain, 0 are dead but not yet removable
removable cutoff: 805391, which was 0 XIDs old when operation ended`}
        note="Trimmed VACUUM VERBOSE output (the 'tuples' and 'removable cutoff' lines). While the old transaction was open, its snapshot might still need the old versions, so VACUUM could remove nothing. After it committed, all 1,000,004 were removed. The table stayed 130 MB: VACUUM makes space reusable for future rows but doesn't return it to the OS (VACUUM FULL or pg_repack do, with heavier locking)."
      />
      <Stepper>
        <Step caption={<><b>Before.</b> 1M live bookings in 65 MB of pages.</>}>
          <Rows head={["state", "live", "dead", "size"]} rows={[["fresh table", "1,000,004", 0, "65 MB"]]} />
        </Step>
        <Step caption={<><b>UPDATE every row.</b> Each update writes a new version; the old ones are dead but still on disk. The table doubles.</>}>
          <Rows head={["state", "live", "dead", "size"]} rows={[["after UPDATE", "1,000,004", "1,000,004", "130 MB"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>VACUUM with an old snapshot open.</b> The idle transaction might still read old versions, so nothing can go. This is how one forgotten session bloats a busy table for hours.</>}>
          <Rows head={["state", "live", "dead", "size"]} rows={[["VACUUM (blocked by snapshot)", "1,000,004", "1,000,004 not removable", "130 MB"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>VACUUM after it ends.</b> Dead versions removed; their space is free <em>inside</em> the file and the next million updates reuse it instead of growing the table.</>}>
          <Rows head={["state", "live", "dead", "size"]} rows={[["VACUUM", "1,000,004", 0, "130 MB (half free)"]]} />
        </Step>
      </Stepper>
      <Callout kind="modern" title="Also VACUUM's job: freezing">
        <p>
          Transaction ids are 32-bit and are compared in a circle, so "older than me" only works for ids within about 2 billion of
          each other. VACUUM "freezes" old rows (marks them as visible to everyone) so their xid stops mattering. If an unfrozen row's
          xid gets close to 2 billion transactions old because autovacuum can't keep up, Postgres eventually refuses new transactions
          to protect the data. Don't disable
          autovacuum; tune it to run more often on hot tables.
        </p>
      </Callout>

      <h2>Idle in transaction: the quiet killer</h2>
      <p>
        <code>report</code> appeared in both incidents above. A session that ran BEGIN and then stopped talking (a developer's psql
        window, an app that makes an HTTP call inside a transaction, a missing commit in an error path) is{" "}
        <strong>idle in transaction</strong>. It holds its locks (it froze the migration), its snapshot (it blocked VACUUM) and a pooled
        connection. Protect the server with a timeout (run on the DB-3 <code>accounts</code> table, fresh from{" "}
        <code>accounts.sql</code>):
      </p>
      <Code
        id="iit"
        file="psql"
        code={`SET idle_in_transaction_session_timeout = '2s';
BEGIN;
SELECT balance FROM accounts WHERE id = 1;
-- (3 seconds of nothing)
SELECT balance FROM accounts WHERE id = 1;`}
        output={` balance
---------
    1000

FATAL:  terminating connection due to idle-in-transaction timeout
server closed the connection unexpectedly`}
        outputKind="runtime"
        note="Set it server-wide (for example 60s) or per application role. Find offenders with: SELECT pid, now() - xact_start AS open_for, query FROM pg_stat_activity WHERE state = 'idle in transaction' ORDER BY 2 DESC;"
      />

      <h2>Backups: two kinds, and the restore you actually test</h2>
      <p>
        Replicas don't replace backups: a <code>DROP TABLE</code> or a bad <code>UPDATE</code> without a WHERE is copied to every
        replica in milliseconds. A <strong>backup</strong> is a copy you can go back to. Postgres has two kinds, and they answer
        different questions:
      </p>
      <Table
        head={["", "Logical: pg_dump", "Physical: base backup + WAL archive"]}
        rows={[
          ["What it copies", "SQL-level contents: CREATE TABLE statements and rows, for one database (or one schema, one table)", "the raw data files of the whole server (pg_basebackup), plus every WAL file written after it"],
          ["Restore to", "any Postgres, even a newer major version", "the same major version only"],
          ["Restore to a moment", "only to when the dump started", "any second you choose: replay WAL up to just before the DROP (point-in-time recovery)"],
          ["Speed on big data", "slow: every row is read, and every index rebuilt on restore", "fast to take and restore: file copies"],
          ["Good for", "small databases, upgrades, copying one table to staging", "production: the backup that can save the business"],
        ]}
      />
      <p>
        The rule every on-call engineer learns once: <strong>a backup you have never restored is not a backup</strong>. Files go
        missing, permissions are wrong, the dump was of the wrong database. So restore on a schedule and check the result. Here is
        a small, real version of that drill on our 1M-row bookings (we ran it on a scratch schema; on a real server you restore
        into a separate test database or machine):
      </p>
      <Code
        id="dump"
        file="Terminal"
        code={`pg_dump -d postgres -n showtime -Fc -f showtime.dump    # -Fc: compressed custom format
wc -c < showtime.dump                                    # size in bytes
psql -c "ALTER SCHEMA showtime RENAME TO showtime_old"   # keep the original to compare
pg_restore -d postgres showtime.dump
psql -c "SELECT (SELECT count(*) FROM showtime.bookings)     AS restored,
                (SELECT count(*) FROM showtime_old.bookings) AS original"`}
        output={`  6611974

 restored | original
----------+----------
  1000000 |  1000000`}
        note="Real run. The 87 MB table and its index became a 6.6 MB dump in 0.45 s, and pg_restore rebuilt everything in 1.5 s. Then the counts were compared, which is the step people skip. After the check, drop showtime_old."
      />
      <p>
        A physical backup is taken with <code>pg_basebackup -D /backups/base -X stream</code> on a server set up for replication,
        with WAL archiving (<code>archive_mode = on</code>) shipping every finished WAL file somewhere safe. Most teams use a
        tool for this: pgBackRest, Barman, WAL-G, or the managed backups of RDS / Cloud SQL. The point-in-time restore itself is
        walked through, with real output, in{" "}
        <a href="#/dbms/cc-recovery">Concurrency control and recovery internals</a>.
      </p>
      <h3>Watch your replication slots</h3>
      <p>
        A <strong>replication slot</strong> is the primary's promise to a replica: "I will keep every WAL file until you have
        received it". That promise is what you want while the replica is up. When the replica is deleted or stops forever, the
        slot stays, and the primary keeps WAL forever, until its disk is full and it stops. We created a slot with no replica
        attached and then updated every booking:
      </p>
      <Code
        id="slot"
        file="psql"
        code={`SELECT slot_name FROM pg_create_physical_replication_slot('replica_b', true);   -- a replica that then goes away
UPDATE bookings SET booked_at = booked_at + interval '1 second';                -- 1M updates = lots of WAL
SELECT slot_name, active,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS wal_held_back
FROM pg_replication_slots;
SELECT pg_drop_replication_slot('replica_b');`}
        output={` slot_name
-----------
 replica_b

UPDATE 1000000

 slot_name | active | wal_held_back
-----------+--------+---------------
 replica_b | f      | 786 MB`}
        outputKind="runtime"
        note="Real run. Nobody is reading the slot (active = f), yet 786 MB of WAL can't be recycled after one big UPDATE. On a busy server that becomes hundreds of GB in a day."
      />
      <Points>
        <li>
          <strong>Alert</strong> on <code>wal_held_back</code> above a limit and on any slot with <code>active = f</code> for more
          than a few minutes.
        </li>
        <li>
          <strong>Cap it:</strong> <code>max_slot_wal_keep_size</code> (default -1, meaning no limit) lets the primary give up on
          a slot that falls too far behind. The replica then has to be rebuilt, which is far better than the primary going down.
        </li>
        <li>
          <strong>Drop</strong> the slot when you remove its replica: <code>SELECT pg_drop_replication_slot('replica_b');</code>
        </li>
      </Points>

      <h2>Predict the outcome</h2>
      <Trap n={1} title="Bigger pool, faster app?" tag="pooling" q="Requests are slow and the pool (size 10) shows threads waiting for a connection. The team raises the pool to 200 on each of 6 instances. What happens?">
        <p>
          Usually slower. The database still has the same cores; 1,200 connections exceed <code>max_connections</code> or, if allowed,
          contend for CPU and locks, so each query's latency climbs (our sweep: 0.11 ms at 10 connections, 2.57 ms at 250, same
          throughput). Fix the slow queries or the long transactions holding connections instead.
        </p>
      </Trap>
      <Trap n={2} title="The 10 ms ALTER" tag="migration" q="ALTER TABLE bookings ADD COLUMN coupon text takes 10 ms in staging. In production it froze the app for 40 seconds. Why?">
        <p>
          It waited in the lock queue behind a long-running transaction (a report, or an idle-in-transaction session), and every query
          after it queued behind the ALTER. Use <code>lock_timeout</code> with retries, and check pg_stat_activity for old transactions
          before migrating.
        </p>
      </Trap>
      <Trap n={3} title="VACUUM shrinks the file?" tag="bloat" q="After VACUUM removed 1M dead rows from a 130 MB table, what does pg_relation_size show?">
        <p>
          Still about <strong>130 MB</strong> (we saw exactly that). Plain VACUUM frees space for reuse inside the table; only VACUUM FULL
          (ACCESS EXCLUSIVE lock, full rewrite) or pg_repack give it back to the OS.
        </p>
      </Trap>

      <h2>Your turn: a small problem set</h2>
      <Exercise
        title="Size the pools"
        hint="Use the rule of thumb: (cores × 2) + disks, and remember that the budget is shared by every app instance."
        solution={
          <>
            <p>
              (a) (8 × 2) + 1 = <strong>17</strong> connections for the whole database.
            </p>
            <p>
              (b) 17 / 4 = 4.25, so <strong>4 per instance</strong> (16 in total, just under the budget). Rounding up to 5 would give
              20, over the budget.
            </p>
            <p>
              (c) 4 × 100 = <strong>400</strong> backends, each a separate Postgres process: far past the knee, so throughput falls
              and every query waits longer. Requests should wait for a pooled connection in the app, not as extra backends.
            </p>
          </>
        }
      >
        <p>The ShowTime database moves to a server with 8 CPU cores and 1 SSD. Four app instances share it.</p>
        <Points>
          <li>(a) About how many connections should the database serve in total?</li>
          <li>(b) What <code>maximum-pool-size</code> would you give each instance's HikariCP?</li>
          <li>(c) A teammate sets it to 100 per instance "to be safe". How many backends can that open, and why is it worse?</li>
        </Points>
      </Exercise>
      <Exercise
        title="Count the N+1 cost"
        hint="Every query is a round trip. Count the queries first, then multiply."
        solution={
          <>
            <p>
              (a) 1 query for the list + 30 for the movies = <strong>31 queries</strong>, about 31 × 0.5 = <strong>15.5 ms</strong>{" "}
              of round trips. The JOIN FETCH version is <strong>1 query</strong>, about 0.5 ms plus a slightly bigger result.
            </p>
            <p>
              (b) 30 movie queries per load × 1,000 loads a minute × 60 × 24 = <strong>43,200,000 calls</strong> a day, each with
              rows = 1. That is the line you would see at the top of pg_stat_statements when sorted by calls.
            </p>
          </>
        }
      >
        <p>
          The "today's shows" page lists 30 shows and loads each show's movie lazily (the N+1). One round trip to the database takes
          about 0.5 ms, and the queries themselves are almost free.
        </p>
        <Points>
          <li>(a) How many queries does one page load send, and how long do the round trips take? And with JOIN FETCH?</li>
          <li>(b) The page is loaded 1,000 times a minute. What <code>calls</code> count does the movies query reach in a day?</li>
        </Points>
      </Exercise>
      <Exercise
        title="Write a migration that can't freeze the app"
        hint="Set a lock timeout for this session only, so the ALTER gives up quickly instead of queueing, then retry."
        solution={
          <>
            <Code
              id="ex-locktimeout"
              file="migration.sql"
              code={`SET lock_timeout = '500ms';                    -- give up after 0.5 s of waiting for the lock
ALTER TABLE bookings ADD COLUMN coupon text;   -- try 1: a report holds a lock on bookings
\echo SQLSTATE :LAST_ERROR_SQLSTATE
\! sleep 3
ALTER TABLE bookings ADD COLUMN coupon text;   -- try 2: the report has finished`}
              output={`SET
ERROR:  canceling statement due to lock timeout
SQLSTATE 55P03
ALTER TABLE`}
              note="Real run on Postgres 18, with a second session holding an open transaction that had read bookings for 3 seconds. The first ALTER waited only 0.5 s, so app queries queued behind it for at most 0.5 s instead of for the whole report. A deploy script retries on 55P03 a few times, with a pause between tries."
            />
          </>
        }
      >
        <p>
          Write the psql script for adding the nullable <code>coupon</code> column to bookings so that, if a long report is holding a
          lock on the table, your ALTER gives up after half a second instead of queueing (and freezing every query behind it), then
          tries again a little later.
        </p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="Why do you need a connection pool for Postgres?">
        <p>
          <strong>Definition:</strong> a pool keeps a few open connections and lends them per transaction. <strong>Mechanism:</strong>{" "}
          Postgres forks one process per connection, so connections are expensive to open and costly to keep (memory, snapshot work,
          CPU contention). <strong>Trade-off:</strong> too small and requests wait for a connection; too big and the database thrashes.
          Throughput peaks near the core count and latency keeps rising after it. <strong>Real system:</strong> HikariCP in each JVM
          (≈ cores × 2 + disks), PgBouncer in transaction mode in front when many app instances connect.
        </p>
      </QA>
      <QA level="mid" q="What is the N+1 problem and how do you detect it?">
        <p>
          An ORM loads a list with 1 query, then lazily loads a relation once per row: N more queries. Each is fast, so slow-query logs
          miss it; pg_stat_statements shows it as a tiny query with a huge <code>calls</code> count and rows ≈ calls (our run: 50 calls
          of <code>SELECT … FROM movies WHERE id = $1</code> for one page). Fix with JOIN FETCH / @EntityGraph or batch fetching.
        </p>
      </QA>
      <QA level="mid" q="How can an ALTER TABLE freeze the whole application?">
        <p>
          It needs ACCESS EXCLUSIVE. If any transaction holds even a read lock on the table, the ALTER waits, and lock requests are
          queued in order, so all later queries (even SELECTs) wait behind the ALTER. Use <code>lock_timeout</code> + retry, avoid
          long transactions, and prefer non-rewriting changes (nullable columns, constant defaults, CREATE INDEX CONCURRENTLY, NOT VALID
          constraints).
        </p>
      </QA>
      <QA level="mid" q="What is table bloat and what causes it?">
        <p>
          Space held by dead row versions. MVCC updates and deletes leave old versions behind; VACUUM reclaims them only once no
          snapshot can see them. Causes: autovacuum too slow for the update rate, or a long-running / idle-in-transaction session
          holding an old snapshot (our VACUUM removed 0 of 1M dead rows until that session ended).
        </p>
      </QA>
      <QA level="adv" q="SKIP LOCKED vs NOWAIT vs advisory locks: when do you use each?">
        <p>
          SKIP LOCKED for work queues: many workers each take different unlocked rows without waiting (<code>… ORDER BY id LIMIT 10
          FOR UPDATE SKIP LOCKED</code>). NOWAIT when waiting is wrong for the user: fail fast and say "being edited". Advisory locks
          for things that aren't rows: one cron job across many instances, or serialising work on an external resource.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 5 hours)">
        <p>
          First the three exercises above. Then the hands-on part (skip it if your plan says Essentials only): load the 1M-row showtime schema, reproduce the lock queue with
          four psql windows, find an N+1 by its calls count, and watch n_dead_tup grow and shrink around a VACUUM.
        </p>
        <p>
          Optional extras: brandur's "Postgres connections" article and the HikariCP "About Pool Sizing" wiki page; Vlad Mihalcea's
          N+1 article; the pg_stat_statements docs; GoCardless's "zero-downtime Postgres migrations: the hard parts"; the Postgres
          "Routine Vacuuming" page.
        </p>
      </Callout>

      <Recap
        items={[
          <>One connection = one Postgres process. Pool them: throughput peaks near the core count, latency keeps rising after.</>,
          <>N+1 hides as a tiny query with a huge <code>calls</code> in pg_stat_statements; fix with JOIN FETCH or batching.</>,
          <>pg_stat_statements = what costs most in total; log_min_duration_statement = slow executions; pg_stat_activity = right now.</>,
          <>ALTER TABLE waits in the lock queue and everything queues behind it: lock_timeout + retry, CREATE INDEX CONCURRENTLY, NOT VALID.</>,
          <>Dead row versions need VACUUM; an idle-in-transaction session blocks VACUUM and holds locks. Set idle_in_transaction_session_timeout.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain why a pool of about (cores × 2) beats 500 connections, using the knee in throughput vs latency.</>,
          <>You can find an N+1 in pg_stat_statements by its calls count and name two fixes.</>,
          <>You can explain, with the lock queue, why an ALTER TABLE can freeze a whole app, and how lock_timeout prevents it.</>,
          <>You can explain why VACUUM couldn't remove dead rows while an old transaction was open, and what idle_in_transaction_session_timeout does.</>,
          <>You can make a column NOT NULL on a big table without a long lock, and say what statement_timeout and transaction_timeout each stop.</>,
          <>You can compare pg_dump with a base backup + WAL archive, you have restored a dump and checked it, and you know why an inactive replication slot fills the disk.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 4: Data at scale, a primer (DB-7)                            */
/* ------------------------------------------------------------------ */

const PART_SQL = `CREATE TABLE bookings_p (
  id        bigint NOT NULL,
  show_id   int    NOT NULL,
  seat      text   NOT NULL,
  booked_at timestamptz NOT NULL
) PARTITION BY RANGE (booked_at);
CREATE TABLE bookings_2026_11 PARTITION OF bookings_p
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE bookings_2026_12 PARTITION OF bookings_p
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
INSERT INTO bookings_p
SELECT g, 1 + g % 1000, 'A' || (g % 20), '2026-11-01'::timestamptz + (g % 61) * interval '1 day'
FROM generate_series(1, 100000) g;`;

const INJ_JAVA = `// BAD: the user's text becomes part of the SQL.
static ResultSet unsafe(Connection c, String email) throws SQLException {
    Statement st = c.createStatement();
    return st.executeQuery("SELECT id, name FROM customers WHERE email = '" + email + "'");
}

// GOOD: the SQL is fixed; the email travels separately as a parameter.
static ResultSet safe(Connection c, String email) throws SQLException {
    PreparedStatement ps = c.prepareStatement("SELECT id, name FROM customers WHERE email = ?");
    ps.setString(1, email);
    return ps.executeQuery();
}`;

const LSM_HEAD = ["where", "contents (sorted by key)"];

function ScalePrimerBody() {
  return (
    <>
      <Scenario
        title="ShowTime grows from one city to fifty"
        cast={[
          ["primary", "the one Postgres server that accepts writes"],
          ["replica", "a copy that replays the primary's WAL and serves reads, a little behind"],
          ["Priya", "books seat A7, then refreshes 'My bookings' a moment later"],
          ["shards", "several primaries, each owning some cities' data"],
          ["seat-hold store", "a key-value store holding 'show501:A7 → Priya' for 10 minutes"],
        ]}
      >
        <p>
          One Postgres box served Pune well. Now ShowTime runs in fifty cities, reads outnumber writes 50 to 1, and the bookings table
          grows by millions of rows a month. This primer gives you the vocabulary and the trade-offs, one paragraph each, so you can
          hold a system-design conversation. The deep versions are Tier 2.
        </p>
      </Scenario>

      <h2>Replication: copies for reads and for safety</h2>
      <p>
        <strong>Replication</strong> keeps copies of the database on other servers. In Postgres the primary streams its WAL to each
        replica, which replays it (the same redo you saw in crash recovery, running continuously). Replicas serve read-only queries
        and can be promoted if the primary dies (<em>failover</em>).
      </p>
      <Flow
        caption={<>Streaming replication. Writes go only to the primary; replicas replay its WAL and serve reads. The gap between the primary's latest WAL and what a replica has replayed is the <strong>replication lag</strong>.</>}
        chart={`flowchart LR
  App["ShowTime app"] -- "writes + some reads" --> P[("primary")]
  P -- "WAL stream" --> R1[("replica 1")]
  P -- "WAL stream" --> R2[("replica 2")]
  App -- "most reads" --> R1
  App -- "most reads" --> R2`}
      />
      <Points>
        <li>
          <strong>Asynchronous</strong> (default): the primary commits without waiting for replicas. Fast, but replicas lag (usually
          milliseconds, seconds under load), and a failover can lose the last commits that hadn't been shipped.
        </li>
        <li>
          <strong>Synchronous</strong> (<code>synchronous_standby_names</code>): COMMIT waits until a replica confirms. No loss on failover,
          but every commit pays a network round trip, and a dead replica can stall writes.
        </li>
      </Points>
      <Flow
        caption={<>Read-your-writes violation: Priya's booking is committed on the primary but hasn't reached the replica serving her next read. To her, the booking vanished.</>}
        chart={`sequenceDiagram
  participant U as Priya
  participant P as primary
  participant R as replica (lag 2 s)
  U->>P: book A7, COMMIT ok
  P-->>R: WAL on its way
  U->>R: GET my bookings
  R-->>U: (empty)
  Note over U,R: "Where is my ticket?"
  P-->>R: WAL replayed
  U->>R: refresh
  R-->>U: A7`}
      />
      <p>
        Fixes for <strong>read-your-writes</strong>: send a user's reads to the primary for a short time after they write; or remember
        the commit's WAL position (<code>pg_current_wal_lsn()</code>) and read from a replica only once its{" "}
        <code>pg_last_wal_replay_lsn()</code> has passed it; or use synchronous replication with{" "}
        <code>synchronous_commit = remote_apply</code> for that transaction. Monitor lag on the primary with{" "}
        <code>SELECT client_addr, replay_lag FROM pg_stat_replication;</code> (the{" "}
        <a href="#/dbms/replication">Tier 2 replication lesson</a> builds a primary + replica: two local servers, with a Docker script included).
      </p>

      <h2>Partitioning vs sharding</h2>
      <p>
        <strong>Partitioning</strong> splits one big table into smaller tables <em>on the same server</em>, by a key such as month. Queries
        that filter on the key touch only the matching partitions (<em>partition pruning</em>), and dropping an old month is instant (
        <code>DROP TABLE bookings_2026_11</code> instead of a giant DELETE). Real run:
      </p>
      <Code id="part" file="partitions.sql" code={PART_SQL} />
      <Code
        id="prune"
        file="psql"
        code={`SELECT tableoid::regclass AS partition, count(*) FROM bookings_p GROUP BY 1 ORDER BY 1;
EXPLAIN (COSTS OFF)
SELECT count(*) FROM bookings_p
WHERE booked_at >= '2026-12-05' AND booked_at < '2026-12-06';`}
        output={`    partition     | count
------------------+-------
 bookings_2026_11 | 49191
 bookings_2026_12 | 50809

                                                                           QUERY PLAN
----------------------------------------------------------------------------------------------------------------------------------------------------------------
 Aggregate
   ->  Seq Scan on bookings_2026_12 bookings_p
         Filter: ((booked_at >= '2026-12-05 00:00:00+05:30'::timestamp with time zone) AND (booked_at < '2026-12-06 00:00:00+05:30'::timestamp with time zone))`}
        note="Real PG18 plan: only the December partition is scanned; November was pruned at planning time. (Session time zone Asia/Kolkata.)"
      />
      <p>
        <strong>Sharding</strong> splits the data across <em>different servers</em>, each a full primary for its slice. It's how you scale
        writes and storage beyond one machine, and it's much harder: you choose a <strong>shard key</strong> (for ShowTime, city_id: a
        booking never spans cities), route every query to the right shard, and lose easy cross-shard joins, transactions and unique
        constraints.
      </p>
      <Flow
        caption={<>Same idea, different scope. Partitioning is a feature of one database; sharding is an architecture across many.</>}
        chart={`flowchart TD
  subgraph PT["Partitioning: one server"]
    T["bookings"] --> P1["bookings_2026_11"]
    T --> P2["bookings_2026_12"]
  end
  subgraph SH["Sharding: many servers"]
    RT["router: city_id"] --> S1[("shard 1<br/>Pune, Mumbai")]
    RT --> S2[("shard 2<br/>Delhi, Jaipur")]
    RT --> S3[("shard 3<br/>Bengaluru, Chennai")]
  end`}
      />
      <Table
        head={["", "Partitioning", "Sharding"]}
        rows={[
          ["Where", "one server, one database", "many servers"],
          ["Main win", "pruning, cheap deletion of old data, smaller indexes", "more write throughput and storage than one box"],
          ["Transactions, joins, FKs", "work as usual", "only within a shard (cross-shard needs 2PC or sagas)"],
          ["Hard part", "choosing the key so queries prune", "choosing a key without hot spots; resharding later"],
          ["Do it when", "a table is huge and queries filter by time or tenant", "one primary can't keep up even after indexes, caching and replicas"],
        ]}
      />
      <Callout kind="tip" title="Tier 2 territory">
        <p>
          Know one line each now; the Tier 2 lessons cover them properly.
        </p>
        <Points>
          <li>
            <strong>CAP</strong>: when the network splits replicas apart, a system must choose to stay consistent (refuse some
            requests) or stay available (answer, possibly with stale data). <strong>PACELC</strong> adds: even without a split, you
            trade latency for consistency. See <a href="#/dbms/consistency">consistency and consensus</a>.
          </li>
          <li>
            <strong>Consistent hashing</strong>: keys and servers sit on a ring, so adding a node moves only about 1/N of the keys
            instead of reshuffling almost all of them. See <a href="#/dbms/sharding">sharding</a>.
          </li>
          <li>
            <strong>Two-phase commit (2PC)</strong>: a coordinator asks every shard to <em>prepare</em>, then tells all of them to{" "}
            <em>commit</em>; if the coordinator dies after prepare, the shards are stuck holding locks until it comes back. See{" "}
            <a href="#/dbms/consistency">consistency and consensus</a>.
          </li>
        </Points>
      </Callout>

      <h2>SQL vs NoSQL</h2>
      <p>
        "NoSQL" is a family of databases that drop some relational features (joins, multi-row transactions, a fixed schema) to get
        something else: simpler horizontal scaling, flexible documents, or a data model that fits one access pattern perfectly.
        Four types:
      </p>
      <Table
        head={["Type", "Data model", "Examples", "ShowTime use", "Pick it when"]}
        rows={[
          ["Key-value", "key → opaque value; get/put by key", "Redis, DynamoDB, Memcached", <>seat holds 'show501:A7 → Priya' with a 10-minute TTL; sessions; cache (see <a href="#/dbms/caching">caching</a>)</>, "access is always by one key, and speed or TTL matters"],
          ["Document", "key → JSON-like document, nested, flexible fields", "MongoDB, Couchbase", "movie catalogue: cast, trailers, per-language titles", "records are read and written whole and vary in shape"],
          ["Wide-column", "partition key → many sorted rows; spread across many nodes", "Cassandra, ScyllaDB, Bigtable", "every seat-map view and ticket scan as an event, billions per day", "huge write volume, queries known in advance, by partition key"],
          ["Graph", "nodes and edges with properties", "Neo4j, Amazon Neptune", "'friends who booked this movie'", "the questions are about relationships many hops deep"],
        ]}
      />
      <Flow
        caption={<>A starting point, not a law. Bookings and payments stay relational: they need transactions, constraints and joins.</>}
        chart={`flowchart TD
  Q["New data to store"] --> T{"Needs multi-row transactions,<br/>constraints, ad-hoc joins?"}
  T -- "yes: bookings, payments" --> SQL["relational (Postgres)"]
  T -- "no" --> K{"Always fetched by one key,<br/>maybe with a TTL?"}
  K -- "yes: seat holds, sessions" --> KV["key-value"]
  K -- "no" --> D{"Whole nested records<br/>with varying fields?"}
  D -- "yes: catalogue" --> DOC["document"]
  D -- "no" --> W{"Massive append-heavy writes,<br/>known query by partition?"}
  W -- "yes: events" --> WC["wide-column"]
  W -- "no: relationship hops" --> G["graph"]`}
      />
      <Callout kind="modern" title="The line is blurry now">
        <p>
          Postgres has <code>jsonb</code> with indexes (document-style data inside a relational table), and many "NoSQL" systems added
          transactions and SQL-like languages. In interviews, argue from access patterns and guarantees, not from labels.
        </p>
      </Callout>

      <h2>LSM tree vs B-tree</h2>
      <p>
        Postgres and InnoDB store tables and indexes in <strong>B-trees</strong> (<a href="#/dbms/btree">DB-2</a>): fixed-size pages updated <em>in place</em>, plus
        a WAL. Cassandra, RocksDB, LevelDB and ScyllaDB use a <strong>log-structured merge tree (LSM)</strong>: never update in place,
        always append, and clean up in the background. Step through an LSM storing seat holds for show 501:
      </p>
      <Stepper>
        <Step caption={<><b>Writes go to the memtable.</b> put(A5, Priya), put(A7, Rahul), put(A2, Kabir). The memtable is a sorted structure in memory (a WAL on disk protects it). Writes are very fast: no page to find.</>}>
          <Rows head={LSM_HEAD} rows={[["memtable (RAM)", "A2 Kabir · A5 Priya · A7 Rahul"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>Flush.</b> When the memtable fills, it's written out as an immutable, sorted file: an <b>SSTable</b>. One big sequential write.</>}>
          <Rows head={LSM_HEAD} rows={[["memtable (RAM)", "(empty)"], ["SSTable 1 (disk)", "A2 Kabir · A5 Priya · A7 Rahul"]]} hl={[2]} />
        </Step>
        <Step caption={<><b>More writes, including an update and a delete.</b> put(A7, Meera) doesn't touch SSTable 1; it's a newer entry. delete(A5) writes a <b>tombstone</b> marker. put(A9, Zoya) adds a new key. Then another flush.</>}>
          <Rows head={LSM_HEAD} rows={[["memtable (RAM)", "(empty)"], ["SSTable 2 (disk, newer)", "A5 ✝ tombstone · A7 Meera · A9 Zoya"], ["SSTable 1 (disk, older)", "A2 Kabir · A5 Priya · A7 Rahul"]]} hl={[2]} />
        </Step>
        <Step caption={<><b>Read get(A7).</b> Check the memtable, then SSTables newest first. SSTable 2 has A7 → Meera: done. get(A2) has to look further: a per-file <b>Bloom filter</b> says "A2 is definitely not in SSTable 2", so only SSTable 1 is read. Reads may touch several files: <b>read amplification</b>.</>}>
          <Rows head={LSM_HEAD} rows={[["memtable (RAM)", "miss"], ["SSTable 2", "A7 → Meera ✓ (newest wins)"], ["SSTable 1", "A2 → Kabir (for get(A2))"]]} hl={[2]} />
        </Step>
        <Step caption={<><b>Compaction.</b> In the background, SSTables are merge-sorted into a new one: the old A7 is dropped, A5 and its tombstone cancel out. Fewer files, faster reads, but the same data was written again: <b>write amplification</b>.</>}>
          <Rows head={LSM_HEAD} rows={[["memtable (RAM)", "(empty)"], ["SSTable 3 (compacted)", "A2 Kabir · A7 Meera · A9 Zoya"]]} hl={[2]} />
        </Step>
      </Stepper>
      <Table
        head={["", "B-tree (Postgres, InnoDB)", "LSM tree (RocksDB, Cassandra)"]}
        rows={[
          ["Write path", "find the page, change it in place (+ WAL)", "append to WAL + memtable; flush sequentially"],
          ["Write amplification", "a tiny change rewrites a whole 8 KB / 16 KB page (plus full-page images)", "data is rewritten at each compaction"],
          ["Read path", "3–4 page reads down one tree", "memtable + possibly several SSTables (Bloom filters help)"],
          ["Read amplification", "low and predictable", "higher, depends on compaction state"],
          ["Space", "pages partly empty after splits; MVCC bloat", "old versions and tombstones until compaction"],
          ["Best at", "read-heavy and mixed workloads, range scans, transactions", "write-heavy workloads: events, logs, time series"],
        ]}
      />

      <h2>Access control, in one paragraph</h2>
      <p>
        Databases have <strong>roles</strong> (users or groups) and <strong>privileges</strong> on objects, managed with{" "}
        <code>GRANT</code> and <code>REVOKE</code>. Follow least privilege: the app's role can read and write its own tables but not
        drop them; an analyst's role can only SELECT; nobody uses the superuser from application code. Real run on the{" "}
        <code>customers</code> table from the <a href="#/dbms/design-drills">DB-5 e-commerce drill</a> (Asha and Ravi; run{" "}
        <code>SET search_path = drill_shop;</code> first), with a read-only <code>analyst</code> role:
      </p>
      <Code
        id="acl"
        file="psql"
        code={`CREATE ROLE analyst NOLOGIN;
GRANT USAGE ON SCHEMA drill_shop TO analyst;   -- lets it look inside the schema
GRANT SELECT ON customers TO analyst;
SET ROLE analyst;
SELECT count(*) FROM customers;
DELETE FROM customers WHERE id = 2;
RESET ROLE;`}
        output={` count
-------
     2

ERROR:  permission denied for table customers`}
      />

      <h2>SQL injection, in one paragraph</h2>
      <p>
        If an app glues user input into SQL text, the input can change the query itself. A login form receiving{" "}
        <code>nobody@x.com' OR '1'='1</code> turns <code>WHERE email = '…'</code> into a condition that is always true. The fix is not
        escaping by hand: use <strong>parameters</strong> (JDBC <code>PreparedStatement</code>, <code>?</code> placeholders), so the
        SQL text is fixed and the input is sent separately as plain data. Real run of both:
      </p>
      <Compare>
        <Side kind="bad" title="Input glued into the SQL">
          <Code
            id="inj-bad"
            file="psql"
            code={`SELECT id, name FROM customers
WHERE email = 'nobody@x.com' OR '1'='1';`}
            output={` id | name
----+------
  1 | Asha
  2 | Ravi`}
            outputKind="runtime"
          />
        </Side>
        <Side kind="good" title="Same input as a parameter">
          <Code
            id="inj-good"
            file="psql"
            code={`PREPARE find_customer(text) AS
  SELECT id, name FROM customers WHERE email = $1;
EXECUTE find_customer('nobody@x.com'' OR ''1''=''1');`}
            output={` id | name
----+------
(0 rows)`}
          />
        </Side>
      </Compare>
      <Code id="inj-java" file="FindCustomer.java" code={INJ_JAVA} hl="4,9-10" note="Compiled with javac (JDK 26). Parameters work for values only; table or column names that come from users must be checked against an allow-list." />

      <h2>Predict the answer</h2>
      <Trap n={1} title="Booking vanished" tag="replication" q="Priya books A7 (write to primary), and the 'My bookings' page (read from a replica) doesn't show it for 2 seconds. Is the database broken?">
        <p>
          No: that's asynchronous replication lag, a read-your-writes violation. Route her reads to the primary right after a write, or
          wait until the replica has replayed past her commit's LSN.
        </p>
      </Trap>
      <Trap n={2} title="Partition or shard?" tag="scale" q="The bookings table is 2 TB, most queries ask for the last 30 days, and old data is deleted after 2 years. The single primary handles the write rate fine. Partition or shard?">
        <p>
          <strong>Partition</strong> by month on the same server: queries prune to the recent partitions and deleting old data becomes{" "}
          <code>DROP TABLE</code> of a partition. Sharding solves a write-throughput problem you don't have, and costs cross-shard queries.
        </p>
      </Trap>
      <Trap n={3} title="Where does the read go?" tag="LSM" q="An LSM store has the key in the memtable, SSTable 2 and SSTable 1, with different values. Which value does get(key) return?">
        <p>
          The memtable's: the newest write wins, and the read stops at the first place it finds the key. Older copies are garbage that
          compaction removes later.
        </p>
      </Trap>

      <h2>Your turn: a small problem set</h2>
      <Exercise
        title="Add next month, drop an old one"
        hint="A new range partition is CREATE TABLE … PARTITION OF … FOR VALUES FROM … TO …. Removing a month is a DROP TABLE, not a DELETE."
        solution={
          <Code
            id="ex-part"
            file="psql"
            code={`CREATE TABLE bookings_2027_01 PARTITION OF bookings_p
  FOR VALUES FROM ('2027-01-01') TO ('2027-02-01');
INSERT INTO bookings_p VALUES (100001, 42, 'B7', '2027-01-15 18:30+05:30');
EXPLAIN (COSTS OFF)
SELECT * FROM bookings_p
WHERE booked_at >= '2027-01-10' AND booked_at < '2027-01-20';
DROP TABLE bookings_2026_11;                      -- November gone, instantly
SELECT tableoid::regclass AS partition, count(*) FROM bookings_p GROUP BY 1 ORDER BY 1;
INSERT INTO bookings_p VALUES (100002, 1, 'A1', '2027-02-02');`}
            output={`CREATE TABLE
INSERT 0 1
                                                                        QUERY PLAN
----------------------------------------------------------------------------------------------------------------------------------------------------------
 Seq Scan on bookings_2027_01 bookings_p
   Filter: ((booked_at >= '2027-01-10 00:00:00+05:30'::timestamp with time zone) AND (booked_at < '2027-01-20 00:00:00+05:30'::timestamp with time zone))
(2 rows)

DROP TABLE
    partition     | count
------------------+-------
 bookings_2026_12 | 50809
 bookings_2027_01 |     1
(2 rows)

ERROR:  no partition of relation "bookings_p" found for row
DETAIL:  Partition key of the failing row contains (booked_at) = (2027-02-02 00:00:00+05:30).`}
            note="Real run on Postgres 18 (time zone Asia/Kolkata), right after partitions.sql. Only January is scanned. The last insert fails because no partition covers February yet: create next month's partition before the month starts (a scheduled job usually does it)."
          />
        }
      >
        <p>
          On the <code>bookings_p</code> table from <code>partitions.sql</code>: add a partition for January 2027, insert one January
          booking, and show with EXPLAIN that a query for 10–20 January scans only that partition. Then remove all of November 2026
          in one statement. What happens if someone inserts a booking dated 2 February 2027?
        </p>
      </Exercise>
      <Exercise
        title="Trace a tiny LSM"
        hint="The memtable flushes to a new SSTable after every 3 writes. Reads check the memtable, then SSTables newest first; a tombstone means 'deleted'."
        solution={
          <>
            <Rows
              head={["where", "contents"]}
              rows={[
                ["memtable", "B3 Priya"],
                ["SSTable 2 (newer)", "B1 ✝ tombstone · B2 Kabir · B4 Zoya"],
                ["SSTable 1 (older)", "B1 Asha · B2 Ravi · B3 Meera"],
              ]}
            />
            <Points>
              <li>(a) get(B1): <strong>not found</strong>, SSTable 2's tombstone wins. get(B2): <strong>Kabir</strong> (SSTable 2). get(B3): <strong>Priya</strong> (memtable).</li>
              <li>(b) Compacting the two SSTables gives <strong>B2 Kabir · B3 Meera · B4 Zoya</strong>: B1 and its tombstone cancel, the old B2 is dropped. B3 Priya is still in the memtable, so it still wins reads.</li>
              <li>(c) The flushes wrote 6 entries and compaction rewrote 3 more: 9 entries on disk for 6 flushed operations, a write amplification of <strong>9 / 6 = 1.5</strong>. This counts SSTable entries only; a real store also writes every operation to its WAL first, which adds more.</li>
            </Points>
          </>
        }
      >
        <p>
          A fresh LSM store flushes its memtable after every 3 writes. It receives: put(B1, Asha), put(B2, Ravi), put(B3, Meera),
          put(B2, Kabir), delete(B1), put(B4, Zoya), put(B3, Priya).
        </p>
        <Points>
          <li>(a) Draw the memtable and SSTables. What do get(B1), get(B2) and get(B3) return?</li>
          <li>(b) The two SSTables are compacted into one. What does it hold?</li>
          <li>(c) Counting entries written to disk by flushes and the compaction, what is the write amplification?</li>
        </Points>
      </Exercise>
      <Exercise
        title="Which replica may serve the read?"
        hint="A replica has everything up to its replay LSN. Compare LSNs like hex numbers: 0/3000200 is larger than 0/3000150."
        solution={
          <Points>
            <li>(a) <strong>Replica 2 or the primary.</strong> Replica 2 has replayed up to 0/3000200 ≥ 0/3000150, so it has Priya's booking. Replica 1 is at 0/3000100, behind her commit.</li>
            <li>(b) Seat map browsing: <strong>any replica</strong>; a seat that looks free a second too long is caught by the UNIQUE constraint on booking.</li>
            <li>(c) "My bookings" right after booking: <strong>the primary</strong>, or a replica that passes the LSN check from (a).</li>
            <li>(d) The payment check before charging: <strong>the primary</strong>. A stale "not paid" would charge Priya twice.</li>
          </Points>
        }
      >
        <p>
          Priya's booking committed on the primary at WAL position (LSN) 0/3000150. Replica 1 has replayed up to 0/3000100, replica
          2 up to 0/3000200.
        </p>
        <Points>
          <li>(a) Which servers can show Priya her booking right now?</li>
          <li>(b)–(d) Where should each read go: the seat map for a show, "my bookings" just after booking, the payment-status check before charging a card?</li>
        </Points>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="SQL vs NoSQL: how do you choose?">
        <p>
          <strong>Definition:</strong> relational databases give tables, joins, constraints and multi-row transactions; NoSQL stores
          (key-value, document, wide-column, graph) trade some of that for scale-out or a better-fitting model. <strong>Mechanism:</strong>{" "}
          choose by access pattern and guarantees. <strong>Trade-off:</strong> NoSQL often means doing joins and integrity checks in app
          code. <strong>Real system:</strong> ShowTime keeps bookings and payments in Postgres, seat holds in Redis with a TTL, catalogue
          in a document store or jsonb, events in Cassandra.
        </p>
      </QA>
      <QA level="mid" q="What is replication lag and what problems does it cause?">
        <p>
          The delay between a commit on the primary and its replay on a replica. With async replication, replicas serve stale reads:
          read-your-writes violations (your own update missing), and non-monotonic reads (refreshing hits a more-lagged replica and data
          goes backwards). Mitigate with primary reads after writes, LSN-based waits, sticky replicas per user, or synchronous replication.
        </p>
      </QA>
      <QA level="mid" q="LSM tree vs B-tree?">
        <p>
          B-trees update pages in place: predictable fast reads and range scans, but each small write rewrites a page (random I/O). LSM
          trees buffer writes in a memtable and flush sorted immutable SSTables, compacting in the background: sequential, very fast
          writes, at the cost of read amplification (several files per lookup, eased by Bloom filters) and write amplification during
          compaction. B-tree: Postgres, InnoDB. LSM: RocksDB, Cassandra, LevelDB.
        </p>
      </QA>
      <QA level="mid" q="Partitioning vs sharding?">
        <p>
          Partitioning splits a table into pieces inside one database (pruning, easy archival; transactions and joins still work).
          Sharding spreads data across servers by a shard key (scales writes and storage; cross-shard joins, transactions and uniqueness
          become hard, and resharding needs planning, usually consistent hashing).
        </p>
      </QA>
      <QA level="basic" q="How do you prevent SQL injection?">
        <p>
          Parameterised queries (PreparedStatement with <code>?</code>), so input is data, never SQL; ORMs do this by default unless you
          build query strings yourself. Allow-list identifiers you can't parameterise. Add least-privilege roles so a successful injection
          can do less damage.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 2.5 hours)">
        <p>
          First the three exercises above. Then run the partition-pruning and GRANT/injection demos above yourself.
        </p>
        <p>
          Optional extras: CS50 SQL lecture 6 "Scaling" (replication, sharding, access control, SQL injection), and the "Storage and
          Retrieval" chapter of DDIA (2nd edition): hash indexes, SSTables and LSM trees, B-trees, and their comparison.
        </p>
      </Callout>

      <Recap
        items={[
          <>Replication: primary streams WAL to replicas; async = lag and read-your-writes problems; sync = slower commits, no loss.</>,
          <>Partitioning = split a table inside one server (pruning, cheap archival). Sharding = split data across servers (scale writes, lose easy joins/transactions).</>,
          <>NoSQL types: key-value (by key, TTL), document (nested records), wide-column (huge writes by partition), graph (relationships).</>,
          <>B-tree: in-place pages, cheap reads. LSM: memtable → SSTables → compaction, cheap writes, read and write amplification.</>,
          <>Least-privilege roles with GRANT; parameterised queries stop SQL injection. CAP, consistent hashing and 2PC are Tier 2.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain SQL vs NoSQL and give a use case for each of the 4 NoSQL types in one paragraph.</>,
          <>You can walk an LSM write and read through memtable → SSTables → compaction, and compare write vs read amplification with a B-tree.</>,
          <>You can explain replication lag with the read-your-writes example and give two fixes.</>,
          <>You can explain partitioning vs sharding in one paragraph and say when you'd choose each.</>,
        ]}
      />
    </>
  );
}

export const DBMS_APPLIED: CoreLesson[] = [
  {
    id: "seat-booking",
    title: "Project: seat booking without double booking",
    module: "DB-4 · Seat-booking project",
    step: "DB-4",
    tier: 1,
    lede: "Make 1,000 users fight over seat A7, watch the naive code sell it 157 times, then fix it four ways (FOR UPDATE, version column, UNIQUE, SERIALIZABLE) and prove each with the same test.",
    Body: SeatBookingBody,
  },
  {
    id: "design-drills",
    title: "Live schema-design drills",
    module: "DB-5 · Schema design",
    step: "DB-5",
    tier: 1,
    lede: "One 25-minute method for any 'design the database for…' round, worked through BookMyShow, Twitter and an online store, with every table and query run on Postgres.",
    Body: DesignDrillsBody,
  },
  {
    id: "production",
    title: "Postgres in production",
    module: "DB-6 · Production Postgres",
    step: "DB-6",
    tier: 1,
    lede: "Reproduce the classic production incidents on a 1M-row table (too many connections, an ORM N+1, a migration that freezes the app, bloat, an idle transaction) and learn the tool that finds each one.",
    Body: ProductionBody,
  },
  {
    id: "scale-primer",
    title: "Data at scale: a primer",
    module: "DB-7 · Scale primer",
    step: "DB-7",
    tier: 1,
    lede: "The vocabulary of a growing system in one sitting: replicas and their lag, partitioning vs sharding, the four NoSQL families, LSM trees vs B-trees, access control and SQL injection.",
    Body: ScalePrimerBody,
  },
];
