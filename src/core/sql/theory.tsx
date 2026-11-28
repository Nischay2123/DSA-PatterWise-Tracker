import { Callout, Code, Compare, Deep, Exercise, Flow, Later, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { ReactNode } from "react";
import type { CoreLesson } from "../types";
import { COMPANY_SQL } from "./data";

// SQL-5: online-assessment theory in three lessons: DDL and data types; views,
// triggers, procedures and GRANT; the MySQL/Oracle differences with the MCQ drill
// and paper set. Every Postgres query was run on PostgreSQL 18 against
// COMPANY_SQL (reloaded before each section); MySQL facts are from the MySQL 8
// reference manual and labelled as such, since MySQL wasn't run.

const VIEW_SQL = `CREATE VIEW dept_payroll AS
SELECT d.name AS dept,
       COUNT(e.id)                AS people,
       COALESCE(SUM(e.salary), 0) AS payroll
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
GROUP BY d.id, d.name;

SELECT * FROM dept_payroll ORDER BY payroll DESC;`;

const MV_SQL = `CREATE MATERIALIZED VIEW dept_payroll_mv AS
SELECT * FROM dept_payroll;                                    -- SELECT 4

UPDATE employees SET salary = 100000 WHERE name = 'Dev';       -- Dev's raise

SELECT dept, payroll FROM dept_payroll    WHERE dept = 'HR';   -- view
SELECT dept, payroll FROM dept_payroll_mv WHERE dept = 'HR';   -- snapshot

REFRESH MATERIALIZED VIEW dept_payroll_mv;
SELECT dept, payroll FROM dept_payroll_mv WHERE dept = 'HR';`;

const TRIGGER_SQL = `CREATE TABLE salary_audit (
  emp_id     int,
  old_salary int,
  new_salary int,
  changed_at timestamptz DEFAULT now()
);

CREATE FUNCTION log_salary_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO salary_audit (emp_id, old_salary, new_salary)
  VALUES (OLD.id, OLD.salary, NEW.salary);
  RETURN NEW;
END;
$$;

CREATE TRIGGER salary_audit_trg
AFTER UPDATE OF salary ON employees
FOR EACH ROW
WHEN (OLD.salary IS DISTINCT FROM NEW.salary)
EXECUTE FUNCTION log_salary_change();`;

// The 20-question MCQ drill. Postgres answers were run on PostgreSQL 18;
// "(manual)" questions are from the MySQL 8 / Oracle manuals, not run.
const MCQS: { q: ReactNode; options: ReactNode[]; answer: string; why: ReactNode }[] = [
  {
    q: "Which statement is DDL?",
    options: ["UPDATE", "TRUNCATE", "GRANT", "COMMIT"],
    answer: "(b) TRUNCATE.",
    why: "It works on the table as a whole. UPDATE is DML, GRANT is DCL, COMMIT is TCL.",
  },
  {
    q: <>A <code>char(6)</code> column stores <code>'PAY1'</code>. What is stored?</>,
    options: ["'PAY1' (4 characters)", "'PAY1' followed by 2 spaces", "an error", "NULL"],
    answer: "(b)",
    why: <>CHAR(n) pads to exactly n. OCTET_LENGTH showed 6 bytes for 'PAY1' in <a href="#/sql/theory">DDL and data types</a>.</>,
  },
  {
    q: "The best type for a salary in rupees and paise is:",
    options: ["REAL", "DOUBLE PRECISION", "NUMERIC(12,2)", "VARCHAR(12)"],
    answer: "(c) NUMERIC(12,2).",
    why: <>It is exact. Floating types are approximate: <code>0.1::float8 + 0.2::float8 = 0.3</code> is false.</>,
  },
  {
    q: <>What does <code>SELECT 2147483647 + 1;</code> return in PostgreSQL?</>,
    options: ["2147483648", "-2147483648", "ERROR: integer out of range", "NULL"],
    answer: "(c)",
    why: "2147483647 is the largest INTEGER; Postgres raises an error instead of wrapping around. Use BIGINT for bigger values.",
  },
  {
    q: "Which constraint can a table have only one of?",
    options: ["UNIQUE", "CHECK", "FOREIGN KEY", "PRIMARY KEY"],
    answer: "(d) PRIMARY KEY.",
    why: "One per table, though it may span several columns, like (project_id, emp_id).",
  },
  {
    q: "In PostgreSQL, which column can hold several NULLs without an error?",
    options: ["a PRIMARY KEY column", "a UNIQUE column", "a NOT NULL column", "none of them"],
    answer: "(b) a UNIQUE column.",
    why: "NULL never equals NULL, so two NULLs don't clash (MySQL agrees; SQL Server allows only one NULL, per its manual). A primary key is NOT NULL.",
  },
  {
    q: <>Table has <code>salary int CHECK (salary &gt; 0)</code>. <code>INSERT … VALUES (NULL)</code>:</>,
    options: ["fails the CHECK", "succeeds", "stores 0", "fails as NOT NULL"],
    answer: "(b) succeeds.",
    why: <>NULL &gt; 0 is unknown, and CHECK rejects only <em>false</em>. Add NOT NULL to forbid it.</>,
  },
  {
    q: "A FOREIGN KEY column may contain:",
    options: ["any value", "only values present in the parent's key", "values present in the parent's key, or NULL", "only NULL"],
    answer: "(c)",
    why: "NULL means 'no parent'; Nina's dept_id is NULL under a foreign key.",
  },
  {
    q: <><code>ALTER TABLE employees ADD COLUMN email text;</code> What is email in the 7 existing rows?</>,
    options: ["empty string ''", "NULL", "an error, the table has rows", "the column name"],
    answer: "(b) NULL.",
    why: "Without a DEFAULT, existing rows get NULL. With DEFAULT x, they get x.",
  },
  {
    q: <>A <code>serial</code> id column has rows 1 and 2. Someone inserts id 99 by hand. The next plain INSERT gets:</>,
    options: ["100", "3", "an error", "99"],
    answer: "(b) 3.",
    why: "The counter doesn't look at the table. GENERATED ALWAYS AS IDENTITY would have refused the hand-typed 99.",
  },
  {
    q: "MySQL's keyword for an auto-numbered column is: (manual)",
    options: ["SERIAL", "IDENTITY", "AUTO_INCREMENT", "SEQUENCE"],
    answer: "(c) AUTO_INCREMENT.",
    why: <>As in <code>id INT AUTO_INCREMENT PRIMARY KEY</code>.</>,
  },
  {
    q: <>Oracle's <code>NVL(salary, 0)</code> is written in PostgreSQL as: (manual)</>,
    options: ["IFNULL(salary, 0)", "COALESCE(salary, 0)", "NULLIF(salary, 0)", "ISNULL(salary)"],
    answer: "(b)",
    why: "NULLIF does the opposite (turns a value into NULL). IFNULL is MySQL.",
  },
  {
    q: "Oracle's keyword for set difference is: (manual)",
    options: ["EXCEPT", "MINUS", "DIFFERENCE", "NOT IN"],
    answer: "(b) MINUS.",
    why: "Postgres and standard SQL call it EXCEPT.",
  },
  {
    q: "In Oracle, DUAL is: (manual)",
    options: ["a two-column system table", "a one-row dummy table for SELECTs without a real table", "a duplicate-row checker", "a backup copy"],
    answer: "(b)",
    why: <>Oracle needs a FROM, so <code>SELECT SYSDATE FROM DUAL</code>. Postgres allows <code>SELECT 1 + 1;</code>.</>,
  },
  {
    q: <>Oracle: <code>SELECT name FROM employees WHERE ROWNUM &lt;= 3 ORDER BY salary DESC</code> returns: (manual)</>,
    options: ["the top 3 earners", "3 arbitrary rows, then sorted", "an error", "all rows"],
    answer: "(b)",
    why: "ROWNUM is assigned before ORDER BY. Sort in a subquery first, or use ORDER BY salary DESC NULLS LAST FETCH FIRST 3 ROWS ONLY.",
  },
  {
    q: "Which can remove only some rows?",
    options: ["TRUNCATE", "DROP", "DELETE", "ALTER"],
    answer: "(c) DELETE.",
    why: "Only DELETE takes a WHERE. TRUNCATE empties the table; DROP removes it.",
  },
  {
    q: "TIMESTAMPTZ stores:",
    options: ["a date and time plus the zone's name", "an exact moment, shown in the session's time zone", "a date only", "a time only"],
    answer: "(b)",
    why: "It is stored as UTC and converted for display; the zone name itself is not stored.",
  },
  {
    q: <>Inserting <code>'A title that is far too long for forty chars'</code> into <code>varchar(40)</code> in PostgreSQL:</>,
    options: ["stores the first 40 characters", "raises an error", "stores NULL", "widens the column"],
    answer: "(b) raises an error.",
    why: <>"value too long for type character varying(40)". Only an explicit cast like <code>::varchar(3)</code> cuts silently.</>,
  },
  {
    q: "In MySQL, DDL such as CREATE TABLE inside a transaction: (manual)",
    options: ["can be rolled back", "causes an implicit COMMIT", "is not allowed", "waits for COMMIT"],
    answer: "(b)",
    why: "MySQL commits implicitly on DDL. Postgres DDL is transactional and can be rolled back.",
  },
  {
    q: "Which pair is functionally the same?",
    options: ["NUMERIC(10,2) and DECIMAL(10,2)", "CHAR(10) and VARCHAR(10)", "DATE and TIMESTAMP", "SERIAL and UUID"],
    answer: "(a)",
    why: "NUMERIC and DECIMAL are the same exact type in Postgres and in the SQL standard.",
  },
];

const CLEANUP = `DROP TABLE IF EXISTS employees, departments CASCADE;
DROP TABLE IF EXISTS salary_audit, left_company, project_members, projects, tickets, trainings;
DROP FUNCTION IF EXISTS log_salary_change(), log_leaver(), dept_headcount(int), dept_total(int);
DROP PROCEDURE IF EXISTS give_raise(int, numeric);
DROP ROLE IF EXISTS intern;`;

/** The reset every SQL-5 lesson starts with: clean up, then reload the company tables. */
function Reset({ what }: { what: ReactNode }) {
  return (
    <>
      <Callout kind="do" title="Reset script (run before each section that changes data)">
        <p>
          {what} Run this at the start of the lesson, and again before any section or exercise that changes data (an
          UPDATE, DELETE, trigger or procedure), so its outputs match. The setup script alone fails once a view exists ("cannot drop desired object(s) because other objects depend
          on them"), so clean up first, then reload. <code>DROP TABLE … CASCADE</code> also removes the views, the
          materialized view, the trigger and the index that hang off the tables. The same script works for all three SQL-5
          lessons.
        </p>
      </Callout>
      <Code id="cleanup" file="cleanup.sql" code={CLEANUP} />
      <Code id="setup" file="company.sql" code={COMPANY_SQL} />
    </>
  );
}

/* ================================================================== */
/* Lesson 1 · DDL and data types                                       */
/* ================================================================== */

function TheoryBody() {
  return (
    <>
      <Scenario
        title="The online assessment, part 1: table definitions"
        cast={[
          ["DDL / DML / DCL / TCL", "the four families of SQL statements MCQs love to ask about"],
          ["projects", "a new table for Finance that uses every common type and constraint"],
          ["trainings", "the table you build yourself in the Write it exercises"],
          ["MySQL 8, Oracle", "where their spelling differs, it is shown and labelled as taken from their manuals"],
        ]}
      >
        <p>
          The assessment link arrives: 20 MCQs on SQL theory, then a few queries. The first MCQs are about statement families
          and table definitions: which type to pick, what a constraint allows, what ALTER TABLE does to existing rows. This
          lesson builds a real table on the company database so you have seen each rule run.
        </p>
        <p>
          The next lesson, <a href="#/sql/views-triggers">Views, triggers and procedures</a>, adds the database objects that
          sit on top of tables. The one after, <a href="#/sql/sql-mcq">MySQL, Oracle and the MCQ drill</a>, covers the other
          dialects and gives you the full 20-question drill and a timed paper set.
        </p>
      </Scenario>
      <Reset what={<>This lesson creates new tables (projects, tickets, project_members, trainings) next to the company tables.</>} />

      <h2>DDL, DML, DCL, TCL</h2>
      <Table
        head={["Family", "Stands for", "Statements", "Example on our tables"]}
        rows={[
          ["DDL", "Data Definition Language: the structure", "CREATE, ALTER, DROP, TRUNCATE (RENAME in MySQL/Oracle; Postgres uses ALTER TABLE … RENAME)", <code key="d">ALTER TABLE employees ADD COLUMN email text;</code>],
          ["DML", "Data Manipulation Language: the rows", "SELECT, INSERT, UPDATE, DELETE, MERGE", <code key="m">UPDATE employees SET salary = 75000 WHERE id = 5;</code>],
          ["DCL", "Data Control Language: permissions", "GRANT, REVOKE", <code key="c">GRANT SELECT ON employees TO intern;</code>],
          ["TCL", "Transaction Control Language", "BEGIN / START TRANSACTION, COMMIT, ROLLBACK, SAVEPOINT", <code key="t">BEGIN; … ROLLBACK;</code>],
        ]}
      />
      <Flow
        caption={<>Classify by what the statement changes. Some books put SELECT in its own family, DQL (Data Query Language); TRUNCATE is DDL even though it "deletes rows", because it works on the table, not row by row.</>}
        chart={`flowchart TD
  Q{"What does the statement change?"}
  Q -- "the table's shape<br/>(columns, indexes, the table itself)" --> DDL["DDL<br/>CREATE · ALTER · DROP · TRUNCATE"]
  Q -- "the rows inside" --> DML["DML<br/>SELECT · INSERT · UPDATE · DELETE"]
  Q -- "who may do what" --> DCL["DCL<br/>GRANT · REVOKE"]
  Q -- "when changes become permanent" --> TCL["TCL<br/>BEGIN · COMMIT · ROLLBACK · SAVEPOINT"]`}
      />
      <Callout kind="trap" title="Trap: DDL and transactions">
        <p>
          In PostgreSQL, DDL is transactional: <code>BEGIN; DROP TABLE x; ROLLBACK;</code> brings the table back. In MySQL,
          DDL statements (and TRUNCATE) cause an implicit COMMIT, so they can't be rolled back, and they also commit whatever
          your transaction had done before them (per the MySQL 8 manual).
        </p>
      </Callout>

      <h2>DDL in depth: CREATE TABLE and data types</h2>
      <p>
        MCQ rounds ask a lot about table definitions: which type to pick, what a constraint allows, what ALTER TABLE can
        change. Here is one table that uses every common type and constraint. Finance wants to track projects: a short
        fixed code, a title, the owning department, a budget in rupees and paise, a start date.
      </p>
      <Code
        id="create"
        file="psql"
        code={`CREATE TABLE projects (
  id          int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code        char(6)       NOT NULL UNIQUE,
  title       varchar(40)   NOT NULL,
  dept_id     int           REFERENCES departments(id),
  budget      numeric(12,2) CHECK (budget >= 0),
  headcount   smallint      DEFAULT 1,
  starts_on   date          NOT NULL,
  created_at  timestamptz   DEFAULT now(),
  is_active   boolean       DEFAULT true
);

INSERT INTO projects (code, title, dept_id, budget, starts_on)
VALUES ('PAY1', 'Payroll revamp', 1, 250000.5, '2026-02-01'),
       ('CRM2', 'Sales CRM',      2, 90000,    '2026-03-15')
RETURNING id, code, budget, headcount, is_active;

SELECT code, LENGTH(code) AS chars, OCTET_LENGTH(code) AS bytes
FROM projects ORDER BY id;`}
        output={`CREATE TABLE
 id |  code  |  budget   | headcount | is_active
----+--------+-----------+-----------+-----------
  1 | PAY1   | 250000.50 |         1 | t
  2 | CRM2   |  90000.00 |         1 | t

INSERT 0 2
  code  | chars | bytes
--------+-------+-------
 PAY1   |     4 |     6
 CRM2   |     4 |     6`}
        note="We never gave id, headcount or is_active: the identity column numbered the rows and the DEFAULTs filled the rest. char(6) padded 'PAY1' with two spaces (6 bytes stored), though LENGTH ignores the padding."
      />
      <Table
        head={["Type", "Holds", "Pick it for", "MCQ point"]}
        rows={[
          ["CHAR(n)", "exactly n characters, padded with spaces", "fixed-size codes (country 'IN', PIN codes)", "always n long; short values are padded"],
          ["VARCHAR(n)", "up to n characters, no padding", "names, titles with a known maximum", "longer values are an error, not cut (Postgres, strict MySQL)"],
          ["TEXT", "any length (Postgres)", "free text", "Oracle calls its string type VARCHAR2 (per manual)"],
          ["SMALLINT / INTEGER / BIGINT", "whole numbers in 2 / 4 / 8 bytes", "counts, ids; BIGINT past 2.1 billion", "INTEGER max is 2,147,483,647"],
          ["NUMERIC(p, s) = DECIMAL(p, s)", "exact decimal: p digits in all, s after the point", "money", "exact; REAL / DOUBLE PRECISION are approximate"],
          ["DATE", "a day", "birthdays, hire dates", "no time part"],
          ["TIMESTAMP", "a day and a time, no time zone", "a wall-clock reading", "same text means different moments in different zones"],
          ["TIMESTAMPTZ", "an exact moment (stored in UTC)", "events: logins, orders", "shown in your session's time zone"],
          ["BOOLEAN", "true, false or NULL", "flags", "MySQL's BOOLEAN is TINYINT(1) (per manual)"],
        ]}
      />
      <p>
        Each type rejects values that don't fit. These four inserts fail, and the one with a NULL budget succeeds, because a
        CHECK only rejects a row when its test is <em>false</em>, and <code>NULL &gt;= 0</code> is unknown:
      </p>
      <Code
        id="typeerrs"
        file="psql"
        code={`\\set VERBOSITY terse
INSERT INTO projects (code, title, starts_on)
VALUES ('LONG1', 'A title that is far too long for forty chars', '2026-01-01');
INSERT INTO projects (code, title, budget, starts_on)
VALUES ('BIG', 'Huge', 12345678901.5, '2026-01-01');
INSERT INTO projects (code, title, budget, starts_on)
VALUES ('NEG', 'Refund', -5, '2026-01-01');
INSERT INTO projects (code, title, budget, starts_on)
VALUES ('TBD', 'Budget not set', NULL, '2026-01-01')
RETURNING id, code, budget;
SELECT 2147483647 + 1;`}
        output={`ERROR:  value too long for type character varying(40)
ERROR:  numeric field overflow
ERROR:  new row for relation "projects" violates check constraint "projects_budget_check"
 id |  code  | budget
----+--------+--------
  4 | TBD    |

INSERT 0 1
ERROR:  integer out of range`}
        outputKind="runtime"
        note="\set VERBOSITY terse makes psql print just the ERROR lines. TBD got id 4, not 3: a failed insert had already taken 3. Identity numbers are never handed back, so gaps are normal."
      />

      <h3>ALTER TABLE: change a table that already has rows</h3>
      <Code
        id="alter"
        file="psql"
        code={`ALTER TABLE projects ADD COLUMN lead_id int REFERENCES employees(id);
ALTER TABLE projects ADD COLUMN priority int NOT NULL DEFAULT 3;
ALTER TABLE projects RENAME COLUMN title TO name;
ALTER TABLE projects ALTER COLUMN headcount SET DEFAULT 2;
ALTER TABLE projects ALTER COLUMN budget TYPE numeric(14,2);
ALTER TABLE projects DROP COLUMN is_active;

SELECT id, code, name, lead_id, priority, headcount
FROM projects ORDER BY id;`}
        output={`ALTER TABLE
ALTER TABLE
ALTER TABLE
ALTER TABLE
ALTER TABLE
ALTER TABLE
 id |  code  |      name      | lead_id | priority | headcount
----+--------+----------------+---------+----------+-----------
  1 | PAY1   | Payroll revamp |         |        3 |         1
  2 | CRM2   | Sales CRM      |         |        3 |         1
  4 | TBD    | Budget not set |         |        3 |         1`}
      />
      <Points>
        <li>A new column without a DEFAULT is NULL in every existing row (lead_id). With a DEFAULT, existing rows get it (priority 3).</li>
        <li>Changing a DEFAULT affects only future inserts: headcount stays 1 on old rows.</li>
        <li>
          Postgres renames with <code>ALTER TABLE … RENAME</code>. MySQL also has <code>RENAME TABLE a TO b</code> and{" "}
          <code>ALTER TABLE … MODIFY col type</code>; Oracle uses <code>ALTER TABLE … MODIFY (col type)</code> (per their manuals).
        </li>
      </Points>

      <h3>Auto-numbered keys: IDENTITY, SERIAL, AUTO_INCREMENT</h3>
      <p>
        All three hand out 1, 2, 3… for a key column. <code>GENERATED ALWAYS AS IDENTITY</code> is the SQL-standard form
        (Postgres 10+, Oracle 12c+). <code>serial</code> is the older Postgres shorthand. MySQL writes{" "}
        <code>id INT AUTO_INCREMENT PRIMARY KEY</code> (per the MySQL 8 manual). The difference shows when someone types an id
        by hand:
      </p>
      <Compare>
        <Side kind="good" title="IDENTITY ALWAYS: refuses">
          <Code
            id="identity"
            file="psql"
            code={`INSERT INTO projects (id, code, name, starts_on)
VALUES (99, 'X1', 'Test', '2026-01-01');`}
            output={`ERROR:  cannot insert a non-DEFAULT value into column "id"
DETAIL:  Column "id" is an identity column defined as GENERATED ALWAYS.
HINT:  Use OVERRIDING SYSTEM VALUE to override.`}
            outputKind="runtime"
          />
        </Side>
        <Side kind="bad" title="serial: accepts, then drifts">
          <Code
            id="serial"
            file="psql"
            code={`CREATE TABLE tickets (id serial PRIMARY KEY, note text);
INSERT INTO tickets (note)     VALUES ('first');
INSERT INTO tickets (id, note) VALUES (99, 'typed by hand');
INSERT INTO tickets (note)     VALUES ('second');
SELECT * FROM tickets ORDER BY id;`}
            output={` id |     note
----+---------------
  1 | first
  2 | second
 99 | typed by hand`}
            note="The counter didn't notice 99. Ninety-seven inserts later it will try 99 and hit a duplicate-key error."
          />
        </Side>
      </Compare>

      <h3>Keys and constraints in one place</h3>
      <p>
        You met these in <a href="#/sql/modify">Changing data</a>, where each one rejected a bad write. The definitions MCQs
        test:
      </p>
      <Table
        head={["Constraint", "Rule", "How many per table", "NULLs?"]}
        rows={[
          ["PRIMARY KEY", "unique + NOT NULL; identifies a row", "one (may span several columns)", "never"],
          ["UNIQUE", "no two rows equal", "any number", "allowed; in Postgres and MySQL several NULLs don't clash. SQL Server allows only one NULL in a UNIQUE column. Oracle lets rows whose key columns are all NULL repeat, but in a two-column key, rows that match on the non-NULL column and are NULL in the other do clash (per their manuals)"],
          ["FOREIGN KEY", "value must exist in the parent's key", "any number", "allowed: NULL means 'no parent'"],
          ["CHECK", "expression must not be false", "any number", "NULL makes it unknown, so the row passes"],
          ["NOT NULL", "a value is required", "per column", "that's the point"],
          ["DEFAULT", "value used when the INSERT omits the column (not a constraint, but asked alongside)", "per column", "—"],
        ]}
      />
      <p>
        A key over two columns is written as a table-level constraint. A project can have many members and a person can be
        on many projects, but the same person can't be added to the same project twice:
      </p>
      <Code
        id="composite"
        file="psql"
        code={`CREATE TABLE project_members (
  project_id int  REFERENCES projects(id),
  emp_id     int  REFERENCES employees(id),
  role       text NOT NULL DEFAULT 'member',
  PRIMARY KEY (project_id, emp_id)
);
INSERT INTO project_members (project_id, emp_id) VALUES (1, 2), (1, 3), (2, 4);
INSERT INTO project_members (project_id, emp_id) VALUES (1, 2);`}
        output={`CREATE TABLE
INSERT 0 3
ERROR:  duplicate key value violates unique constraint "project_members_pkey"
DETAIL:  Key (project_id, emp_id)=(1, 2) already exists.`}
        outputKind="runtime"
      />
      <Deep title="CHAR vs VARCHAR vs TEXT in Postgres, and when types bite">
        <p>
          In Postgres all three string types are stored the same way and run at the same speed; <code>char(n)</code> only
          adds padding. Use <code>text</code> or <code>varchar(n)</code> unless the value is truly fixed-length. Comparisons
          on <code>char(n)</code> ignore trailing spaces, which surprises people moving values between types.
        </p>
        <p>
          Money in <code>double precision</code> drifts: <code>0.1::float8 + 0.2::float8 = 0.3</code> is false in Postgres,
          while the same sum in <code>numeric</code> is true. Casting a too-long string with <code>::varchar(3)</code>{" "}
          silently cuts it (<code>'Kabir'::varchar(3)</code> is <code>Kab</code>), unlike an INSERT, which errors.
        </p>
      </Deep>

      <h2>Indexes are DDL too</h2>
      <p>
        <code>CREATE INDEX employees_dept_idx ON employees (dept_id);</code> builds a{" "}
        <Later href="#/dbms/btree" lesson="How an index works">sorted lookup structure (think: the index at the back of a book)</Later>{" "}
        so{" "}
        <code>WHERE dept_id = 2</code> can jump to the rows instead of scanning the table. It's DDL, it costs disk space, and
        every INSERT/UPDATE/DELETE must also update it. <a href="#/dbms/btree">DB-2</a> covers how it works and when the database
        uses it.
      </p>

      <h2>Interview questions</h2>
      <QA level="basic" q="What are DDL, DML, DCL and TCL? Give an example of each.">
        <p>
          <strong>Definition:</strong> DDL defines structure (CREATE, ALTER, DROP, TRUNCATE); DML reads and changes rows
          (SELECT, INSERT, UPDATE, DELETE); DCL manages permissions (GRANT, REVOKE); TCL controls transactions (BEGIN, COMMIT,
          ROLLBACK, SAVEPOINT).
        </p>
        <p>
          <strong>Mechanism:</strong> DDL changes the catalog (the database's own tables describing tables); DML changes data
          pages; DCL changes access lists; TCL decides when changes become durable and visible.
        </p>
        <p>
          <strong>Trade-off:</strong> DDL usually takes a{" "}
          <Later href="#/dbms/acid" lesson="Transactions and ACID">strong lock (it makes every other query on the table wait)</Later>, so an{" "}
          <code>ALTER TABLE</code> on a busy table needs care in production.
        </p>
        <p>
          <strong>Real system:</strong> Postgres runs DDL inside transactions, so a migration can be all-or-nothing; MySQL
          commits implicitly around DDL (per the MySQL 8 manual), so a failed multi-step migration can be left half done.
        </p>
      </QA>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · a trainings table"
        hint={<>Copy the shape of <code>projects</code>: IDENTITY for the id, <code>varchar(60)</code> for the title, <code>numeric(8,2)</code> plus a CHECK for the fee.</>}
        solution={
          <Code
            id="ex-t1"
            file="psql"
            code={`CREATE TABLE trainings (
  id       int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title    varchar(60)  NOT NULL,
  dept_id  int          REFERENCES departments(id),
  fee      numeric(8,2) CHECK (fee >= 0),
  held_on  date         NOT NULL
);

INSERT INTO trainings (title, dept_id, fee, held_on)
VALUES ('Negotiation basics', 2, 4999.5, '2026-04-10')
RETURNING id, title, fee;`}
            output={`CREATE TABLE
 id |       title        |   fee
----+--------------------+---------
  1 | Negotiation basics | 4999.50

INSERT 0 1`}
            note="numeric(8,2) stored 4999.5 as 4999.50: always two digits after the point, which is what money needs."
          />
        }
      >
        <p>
          HR wants to track trainings. Create a table <code>trainings</code> with: an auto-numbered id, a title of up to 60
          characters (required), the department running it (must be a real department), a fee in rupees and paise that can't
          be negative, and the date it is held (required). Then add "Negotiation basics" for Sales, fee 4999.50, on 10 April
          2026, and return its id and fee.
        </p>
      </Exercise>
      <Exercise
        title="Write it · change the table without losing rows"
        hint={<>Two ALTER TABLE statements: <code>ADD COLUMN … NOT NULL DEFAULT 20</code>, and <code>ADD UNIQUE (title, held_on)</code>. Then try the duplicate insert.</>}
        solution={
          <Code
            id="ex-t2"
            file="psql"
            code={`ALTER TABLE trainings ADD COLUMN seats smallint NOT NULL DEFAULT 20;
ALTER TABLE trainings ADD UNIQUE (title, held_on);

INSERT INTO trainings (title, dept_id, fee, held_on)
VALUES ('Negotiation basics', 2, 0, '2026-04-10');

SELECT id, title, held_on, seats FROM trainings;`}
            output={`ALTER TABLE
ALTER TABLE
ERROR:  duplicate key value violates unique constraint "trainings_title_held_on_key"
 id |       title        |  held_on   | seats
----+--------------------+------------+-------
  1 | Negotiation basics | 2026-04-10 |    20`}
            outputKind="runtime"
            note="The existing row got seats = 20 from the DEFAULT, so NOT NULL was safe to add. The same title on another date would be allowed: the key is the pair."
          />
        }
      >
        <p>
          Add a <code>seats</code> column (a small whole number, required, 20 by default) and a rule that the same title can't
          be held twice on the same day. Show that the rule works by inserting "Negotiation basics" on 10 April again.
        </p>
      </Exercise>
      <Exercise
        title="Write it · which inserts fail? (on paper first)"
        hint={<>Check each value against its column: is the department real, is the fee negative, is a required column empty? Remember what a CHECK does with NULL.</>}
        solution={
          <Code
            id="ex-t3"
            file="psql"
            code={`\\set VERBOSITY terse
INSERT INTO trainings (title, dept_id, fee, held_on) VALUES ('SQL for HR', 3, NULL, '2026-05-01');
INSERT INTO trainings (title, dept_id, fee, held_on) VALUES ('Lunch talk', 9, 0, '2026-05-02');
INSERT INTO trainings (title, dept_id, fee, held_on) VALUES ('Refund', 1, -1, '2026-05-03');
INSERT INTO trainings (title, dept_id, fee, held_on) VALUES (NULL, 1, 0, '2026-05-04');
INSERT INTO trainings (title, dept_id, fee, held_on) VALUES ('Excel tips', 2, 500, '2026-05-05');
SELECT id, title, dept_id, fee FROM trainings ORDER BY id;`}
            output={`INSERT 0 1
ERROR:  insert or update on table "trainings" violates foreign key constraint "trainings_dept_id_fkey"
ERROR:  new row for relation "trainings" violates check constraint "trainings_fee_check"
ERROR:  null value in column "title" of relation "trainings" violates not-null constraint
INSERT 0 1
 id |       title        | dept_id |   fee
----+--------------------+---------+---------
  1 | Negotiation basics |       2 | 4999.50
  3 | SQL for HR         |       3 |
  7 | Excel tips         |       2 |  500.00`}
            outputKind="runtime"
            note="The NULL fee passes: NULL >= 0 is unknown, and CHECK only rejects false. The ids jump (3, then 7) because every attempt, failed or not, took a number: the duplicate from the last exercise took 2, the three failures took 4, 5 and 6."
          />
        }
      >
        <p>
          Run these five inserts in order after the last exercise. Before running, write down which ones fail and why, and
          predict the ids of the rows that succeed.
        </p>
        <Code
          id="ex-t3q"
          file="inserts.sql"
          code={`('SQL for HR', 3, NULL, '2026-05-01')   -- title, dept_id, fee, held_on
('Lunch talk', 9, 0,    '2026-05-02')
('Refund',     1, -1,   '2026-05-03')
(NULL,         1, 0,    '2026-05-04')
('Excel tips', 2, 500,  '2026-05-05')`}
        />
      </Exercise>

      <Callout kind="do" title="Practice (about 30 minutes)">
        <p>
          Solve the three "Write it" exercises without opening the solutions. Then, from memory, write the type table's
          "Pick it for" column for CHAR, VARCHAR, NUMERIC, DATE and TIMESTAMPTZ. MCQs 1–10 and 16–20 in the{" "}
          <a href="#/sql/sql-mcq">MCQ drill</a> test this lesson; do them when you get there.
        </p>
      </Callout>

      <Recap
        items={[
          <>DDL = structure, DML = rows, DCL = permissions, TCL = transactions. TRUNCATE is DDL.</>,
          <>Pick types by meaning: NUMERIC for money, DATE for days, TIMESTAMPTZ for real moments, CHAR only for truly fixed codes.</>,
          <>A new column is NULL in old rows unless it has a DEFAULT; changing a DEFAULT only affects future inserts.</>,
          <>IDENTITY ALWAYS refuses hand-typed ids; serial accepts them and later collides. Failed inserts still use up numbers.</>,
          <>PRIMARY KEY = unique + not NULL, one per table; CHECK lets NULL through; UNIQUE's NULL rule differs between engines.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain DELETE vs TRUNCATE vs DROP (<a href="#/sql/modify">Changing data</a>) and UNION vs UNION ALL (<a href="#/sql/nulls-subqueries">NULLs and subqueries</a>), each with an example.</>,
          <>You can sort any statement into DDL, DML, DCL or TCL, and say why TRUNCATE is DDL.</>,
          <>You can write a CREATE TABLE with the right types and constraints, and explain IDENTITY vs SERIAL vs AUTO_INCREMENT.</>,
          <>You wrote the three "Write it" exercises above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 2 · Views, triggers and procedures                           */
/* ================================================================== */

function ViewsBody() {
  return (
    <>
      <Scenario
        title="The online assessment, part 2: objects on top of tables"
        cast={[
          ["dept_payroll", "a view (always fresh) and its materialized twin dept_payroll_mv (a stored snapshot)"],
          ["salary_audit", "a log table that a trigger fills every time a salary changes"],
          ["Dev", "gets a raise to 100000; watch which objects notice"],
          ["intern", "a role that may see names and teams, but not salaries"],
        ]}
      >
        <p>
          The next block of MCQs asks about views vs materialized views, triggers, procedures and permissions. These are
          objects you store in the database next to your tables. This lesson builds each one on the company tables so you have
          seen it run, with the same names in every example.
        </p>
      </Scenario>
      <Reset what={<>This lesson changes salaries and adds views, a trigger, functions, a procedure and a role.</>} />

      <h2>Views: a saved query</h2>
      <p>
        A <strong>view</strong> is a named SELECT. It stores no rows; every time you read it, the database runs the query
        underneath. Finance reads <code>dept_payroll</code> instead of rewriting a LEFT JOIN + GROUP BY each time:
      </p>
      <Code
        id="view"
        file="psql"
        code={VIEW_SQL}
        output={`CREATE VIEW
    dept     | people | payroll
-------------+--------+---------
 Engineering |      3 |  390000
 Sales       |      2 |  160000
 HR          |      1 |   65000
 Legal       |      0 |       0`}
      />
      <p>
        Simple views (one table, no GROUP BY, DISTINCT, aggregates or set operators) are <strong>updatable</strong>: writes go
        through to the base table. Views with GROUP BY are not:
      </p>
      <Compare>
        <Side kind="good" title="Simple view: UPDATE passes through">
          <Code
            id="viewupd"
            file="psql"
            code={`CREATE VIEW engineering AS
SELECT id, name, salary
FROM employees WHERE dept_id = 1;

UPDATE engineering
SET salary = salary + 1000
WHERE name = 'Ravi';

SELECT name, salary FROM employees
WHERE name = 'Ravi';`}
            output={`CREATE VIEW
UPDATE 1
 name | salary
------+--------
 Ravi | 121000`}
          />
        </Side>
        <Side kind="bad" title="Aggregate view: refused">
          <Code
            id="viewagg"
            file="psql"
            code={`UPDATE dept_payroll
SET payroll = 0
WHERE dept = 'HR';`}
            output={`ERROR:  cannot update view "dept_payroll"
DETAIL:  Views containing GROUP BY are not automatically updatable.
HINT:  To enable updating the view, provide an INSTEAD OF UPDATE trigger or an unconditional ON UPDATE DO INSTEAD rule.`}
            outputKind="runtime"
          />
        </Side>
      </Compare>
      <Callout kind="tip" title="Views for security">
        <p>
          A view can expose only some columns or rows: grant the intern access to a view of <code>id, name, dept_id</code>{" "}
          and never to the table. Add <code>WITH CHECK OPTION</code> to an updatable view to stop writes that would create
          rows the view can't see (for example, moving someone out of Engineering through the <code>engineering</code> view).
        </p>
      </Callout>

      <h2>Materialized views: a saved result</h2>
      <p>
        A <strong>materialized view</strong> runs its query once and stores the rows, like a table. Reads are fast, but the
        rows go stale until you <code>REFRESH</code> them. Step through Dev's raise:
      </p>
      <Stepper code="mv" after={<Code id="mv" file="mv.sql" code={MV_SQL} output={`SELECT 4
UPDATE 1
 dept | payroll
------+---------
 HR   |  100000

 dept | payroll
------+---------
 HR   |   65000

REFRESH MATERIALIZED VIEW
 dept | payroll
------+---------
 HR   |  100000`} />}>
        <Step line="1-2" caption={<><b>CREATE MATERIALIZED VIEW</b> runs the query now and stores its 4 rows (psql says <code>SELECT 4</code>). The view and the snapshot agree: HR = 65000.</>}>
          <Compare>
            <Side title="dept_payroll (view)">
              <Rows head={["dept", "payroll"]} rows={[["HR", 65000]]} />
            </Side>
            <Side title="dept_payroll_mv (stored)">
              <Rows head={["dept", "payroll"]} rows={[["HR", 65000]]} />
            </Side>
          </Compare>
        </Step>
        <Step line="4-7" caption={<><b>Dev gets a raise to 100000.</b> The view re-runs its query on every read, so it shows 100000. The materialized view still holds the old snapshot: 65000.</>}>
          <Compare>
            <Side title="dept_payroll (view)">
              <Rows head={["dept", "payroll"]} rows={[["HR", 100000]]} hl={[1]} />
            </Side>
            <Side title="dept_payroll_mv (stored)">
              <Rows head={["dept", "payroll"]} rows={[["HR", 65000]]} dim={[1]} note="stale" />
            </Side>
          </Compare>
        </Step>
        <Step line="9-10" caption={<><b>REFRESH MATERIALIZED VIEW</b> re-runs the query and replaces the stored rows. Now both say 100000.</>}>
          <Compare>
            <Side title="dept_payroll (view)">
              <Rows head={["dept", "payroll"]} rows={[["HR", 100000]]} />
            </Side>
            <Side title="dept_payroll_mv (stored)">
              <Rows head={["dept", "payroll"]} rows={[["HR", 100000]]} hl={[1]} />
            </Side>
          </Compare>
        </Step>
      </Stepper>
      <Table
        head={["", "CTE", "View", "Materialized view"]}
        rows={[
          ["Defined", "inside one statement (WITH …)", "CREATE VIEW, stored in the schema", "CREATE MATERIALIZED VIEW"],
          ["Stores rows", "✗", "✗", "✓"],
          ["Always up to date", "✓", "✓", "✗ until REFRESH"],
          ["Read speed", "as fast as its query", "as fast as its query", "table-fast; can be indexed"],
          ["Reusable across queries", "✗", "✓", "✓"],
          ["MySQL 8", "✓", "✓", "✗ (no materialized views)"],
        ]}
      />
      <Callout kind="modern" title="REFRESH without blocking readers">
        <p>
          A plain REFRESH locks the materialized view against reads while it rebuilds.{" "}
          <code>REFRESH MATERIALIZED VIEW CONCURRENTLY dept_payroll_mv</code> lets readers keep using the old rows during the
          rebuild, but requires a UNIQUE index on the materialized view (for example on <code>dept</code>). Typical setup: a
          nightly job refreshes the reporting views.
        </p>
      </Callout>

      <h2>Triggers: run code when rows change</h2>
      <p>
        A <strong>trigger</strong> runs a function automatically before or after INSERT, UPDATE or DELETE. Classic use: an
        audit log. Every salary change on <code>employees</code> should be recorded with old and new values, no matter which
        program made it.
      </p>
      <Code id="trg" file="audit_trigger.sql" code={TRIGGER_SQL} hl="18-21" />
      <p>
        Three parts. The <strong>log table</strong> <code>salary_audit</code> (its <code>changed_at</code> fills itself with{" "}
        <code>now()</code>). The <strong>function</strong> holds the code to run; in Postgres a trigger always calls a
        function. It is written in PL/pgSQL, Postgres's built-in procedural language (SQL plus BEGIN/END blocks and
        variables), and the body sits between <code>$$ … $$</code>, which is just a way to quote a long string. Inside it,{" "}
        <code>OLD</code> is the row before the update and <code>NEW</code> the row after. The <strong>trigger</strong>{" "}
        attaches the function to <code>employees</code>: after any UPDATE that touches salary, once per changed row, but only
        when the salary really changed.
      </p>
      <Code
        id="trgfire"
        file="psql"
        code={`UPDATE employees SET salary = salary + 5000 WHERE dept_id = 2;  -- Kabir, Zoya
UPDATE employees SET salary = 60000 WHERE name = 'Nina';        -- NULL → 60000
UPDATE employees SET salary = salary WHERE name = 'Asha';       -- no real change

SELECT emp_id, old_salary, new_salary FROM salary_audit ORDER BY emp_id;`}
        output={`UPDATE 2
UPDATE 1
UPDATE 1
 emp_id | old_salary | new_salary
--------+------------+------------
      4 |      90000 |      95000
      5 |      70000 |      75000
      7 |            |      60000`}
        note="4 rows updated, 3 logged: Asha's update didn't change her salary, so the WHEN clause skipped it."
      />
      <Flow
        caption={<>What happens for Nina's update, row by row.</>}
        chart={`sequenceDiagram
  participant App
  participant E as employees
  participant T as salary_audit_trg
  participant A as salary_audit
  App->>E: UPDATE … SET salary = 60000 WHERE name = 'Nina'
  E->>E: row 7 changes: salary NULL → 60000
  E->>T: AFTER UPDATE OF salary, FOR EACH ROW
  T->>T: WHEN OLD.salary IS DISTINCT FROM NEW.salary → true
  T->>A: INSERT (7, NULL, 60000)
  E-->>App: UPDATE 1`}
      />
      <Callout kind="trap" title="Why IS DISTINCT FROM, not <>">
        <p>
          With <code>WHEN (OLD.salary &lt;&gt; NEW.salary)</code>, Nina's update is <em>not</em> logged:{" "}
          <code>NULL &lt;&gt; 60000</code> is unknown, so the trigger doesn't fire (we ran it: <code>salary_audit</code> stayed
          at 0 rows). <code>IS DISTINCT FROM</code> treats NULL as a normal value: NULL vs 60000 is "distinct", NULL vs NULL
          is "not distinct".
        </p>
      </Callout>
      <Table
        head={["Choice", "Options", "Use"]}
        rows={[
          ["Timing", "BEFORE / AFTER / INSTEAD OF (views)", "BEFORE can change NEW (fill a column, normalise); AFTER sees the final row (audit, notify)"],
          ["Granularity", "FOR EACH ROW / FOR EACH STATEMENT", "row: once per changed row; statement: once per UPDATE, even if 0 rows (MySQL has row triggers only, per the MySQL 8 manual)"],
          ["Return value (row, BEFORE)", "NEW / modified NEW / NULL", "returning NULL silently skips that row's change"],
        ]}
      />
      <Callout kind="warn" title="The cost of triggers">
        <p>
          Triggers are invisible: someone reading <code>UPDATE employees …</code> can't see that it also writes another table.
          They run inside the same transaction (if the trigger fails, the UPDATE fails), add work to every row, and chained
          triggers are hard to debug. Use them for things that must happen for every writer (audit, integrity), and keep
          business logic in application code.
        </p>
      </Callout>

      <h2>Stored functions and procedures (briefly)</h2>
      <p>
        Both are code stored in the database. A <strong>function</strong> returns a value and is called inside a query. A{" "}
        <strong>procedure</strong> (Postgres 11+) is called with <code>CALL</code>, returns nothing by default, and may run
        COMMIT/ROLLBACK inside.
      </p>
      <Compare>
        <Side title="Function: use it in SELECT">
          <Code
            id="func"
            file="psql"
            code={`CREATE FUNCTION dept_headcount(p_dept int)
RETURNS bigint
LANGUAGE sql AS $$
  SELECT count(*) FROM employees
  WHERE dept_id = p_dept
$$;

SELECT name, dept_headcount(id) AS people
FROM departments ORDER BY id;`}
            output={`CREATE FUNCTION
    name     | people
-------------+--------
 Engineering |      3
 Sales       |      2
 HR          |      1
 Legal       |      0`}
          />
        </Side>
        <Side title="Procedure: CALL it">
          <Code
            id="proc"
            file="psql"
            code={`CREATE PROCEDURE give_raise(p_dept int,
                            p_pct numeric)
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE employees
  SET salary = salary * (1 + p_pct / 100)
  WHERE dept_id = p_dept;
END;
$$;

CALL give_raise(3, 10);
SELECT name, salary FROM employees
WHERE dept_id = 3;
SELECT give_raise(3, 10);`}
            output={`CREATE PROCEDURE
CALL
 name | salary
------+--------
 Dev  |  71500
ERROR:  give_raise(integer, integer) is a procedure
LINE 1: SELECT give_raise(3, 10);
               ^
HINT:  To call a procedure, use CALL.`}
            note="Run on freshly reset tables: Dev starts at 65000, so a 10% raise gives 71500."
          />
        </Side>
      </Compare>
      <Table
        head={["", "Function", "Procedure"]}
        rows={[
          ["Called by", "inside SQL: SELECT f(x)", "CALL p(x)"],
          ["Returns", "a value, row or set", "nothing (or OUT parameters)"],
          ["Transaction control inside", "✗", "✓ COMMIT / ROLLBACK allowed"],
          ["Typical use", "reusable calculation, trigger body", "batch job, multi-step maintenance"],
        ]}
      />
      <p>
        Trade-off in one line: logic in the database is close to the data and shared by every app, but it is harder to
        version, test and debug than application code, and it ties you to one database's dialect.
      </p>

      <h2>GRANT and REVOKE</h2>
      <p>
        Permissions are given to <strong>roles</strong> (a user is a role that can log in). The intern may see names and
        teams but not salaries, so grant SELECT on three columns only:
      </p>
      <Code
        id="grant"
        file="psql"
        code={`CREATE ROLE intern NOLOGIN;
GRANT SELECT (id, name, dept_id) ON employees TO intern;

SET ROLE intern;                                   -- act as the intern
SELECT name, dept_id FROM employees WHERE id = 2;  -- allowed
SELECT name, salary FROM employees WHERE id = 2;   -- salary not granted
UPDATE employees SET dept_id = 2 WHERE id = 2;     -- no UPDATE right
RESET ROLE;

REVOKE SELECT (id, name, dept_id) ON employees FROM intern;`}
        output={`CREATE ROLE
GRANT
SET
 name | dept_id
------+---------
 Ravi |       1
ERROR:  permission denied for table employees
ERROR:  permission denied for table employees
RESET
REVOKE`}
        note="Run as a superuser (the default on a local install). Afterwards the intern's SELECT on name fails too. Clean up with DROP ROLE intern;"
      />
      <Callout kind="tip" title="Least privilege">
        <p>
          Apps should connect as a role that can only do what the app needs (often SELECT/INSERT/UPDATE/DELETE on its own
          tables, no DDL). Then a SQL-injection bug can't <code>DROP TABLE</code>. <code>GRANT … WITH GRANT OPTION</code>{" "}
          lets the receiver pass the right on; <code>REVOKE … CASCADE</code> takes it back from them too.
        </p>
      </Callout>

      <h2>Interview questions</h2>
      <QA level="basic" q="View vs materialized view vs CTE?">
        <p>
          <strong>Definition:</strong> a view is a stored query; a materialized view is a stored result; a CTE is a named
          query inside one statement.
        </p>
        <p>
          <strong>Mechanism:</strong> reading a view re-runs its query (Dev's raise shows instantly); a materialized view
          returns its stored rows until <code>REFRESH MATERIALIZED VIEW</code> (it showed 65000 until refreshed); a CTE exists
          only while its statement runs.
        </p>
        <p>
          <strong>Trade-off:</strong> view: always fresh, no speed-up; materialized view: fast and indexable but stale, and
          refresh costs a full re-run; CTE: readability, no reuse.
        </p>
        <p>
          <strong>Real system:</strong> dashboards read materialized views refreshed on a schedule; views hide columns from
          less-privileged roles; MySQL has no materialized views (per the MySQL 8 manual), so people emulate them with a
          table plus a scheduled job.
        </p>
      </QA>
      <QA level="mid" q="What is a trigger, and when would you avoid one?">
        <p>
          <strong>Definition:</strong> code the database runs automatically before/after INSERT, UPDATE or DELETE, per row or
          per statement.
        </p>
        <p>
          <strong>Mechanism:</strong> our audit trigger runs <code>AFTER UPDATE OF salary … FOR EACH ROW WHEN (OLD.salary IS
          DISTINCT FROM NEW.salary)</code> and inserts into salary_audit inside the same transaction.
        </p>
        <p>
          <strong>Trade-off:</strong> it can't be bypassed by any app (good for audit and integrity), but it is hidden logic,
          slows every write, and cascading triggers are hard to debug. Avoid for business rules that belong in code.
        </p>
        <p>
          <strong>Real system:</strong> audit tables, keeping an <code>updated_at</code> column current (BEFORE UPDATE), and
          change-data-capture before logical replication existed.
        </p>
      </QA>
      <QA level="mid" q="Stored procedure vs function?">
        <p>
          <strong>Definition:</strong> a function returns a value and is used inside SQL; a procedure is invoked with CALL
          and performs actions.
        </p>
        <p>
          <strong>Mechanism:</strong> <code>SELECT dept_headcount(id) FROM departments</code> works;{" "}
          <code>SELECT give_raise(3, 10)</code> fails with "is a procedure … use CALL". In Postgres only procedures may COMMIT
          inside.
        </p>
        <p>
          <strong>Trade-off:</strong> fewer network round trips and logic shared by all apps, versus harder testing,
          versioning and a dialect lock-in.
        </p>
        <p>
          <strong>Real system:</strong> banks and legacy enterprise systems keep a lot of logic in procedures; most modern
          web backends keep it in the application and use functions mainly for triggers.
        </p>
      </QA>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · a view that stays fresh"
        hint={<>A view is just <code>CREATE VIEW name AS SELECT …</code>. Read it, change the data, read it again.</>}
        solution={
          <Code
            id="ex-v1"
            file="psql"
            code={`CREATE VIEW no_salary AS
SELECT id, name FROM employees WHERE salary IS NULL;

SELECT * FROM no_salary;
UPDATE employees SET salary = 60000 WHERE name = 'Nina';
SELECT * FROM no_salary;`}
            output={`CREATE VIEW
 id | name
----+------
  7 | Nina

UPDATE 1
 id | name
----+------
(0 rows)`}
            note="Run on freshly reset tables. The view stores no rows. Reading it re-runs the SELECT, so Nina disappears the moment her salary is set."
          />
        }
      >
        <p>
          HR keeps asking "who still has no salary?". Save that question as a view called <code>no_salary</code> (id and
          name). Read it, give Nina a salary of 60000, and read it again. Predict both results first.
        </p>
      </Exercise>
      <Exercise
        title="Write it · a function you can use in SELECT"
        hint={<>Same shape as <code>dept_headcount</code>, with <code>COALESCE(SUM(salary), 0)</code> so Legal gets 0, not NULL.</>}
        solution={
          <Code
            id="ex-v2"
            file="psql"
            code={`CREATE FUNCTION dept_total(p_dept int)
RETURNS bigint
LANGUAGE sql AS $$
  SELECT COALESCE(SUM(salary), 0) FROM employees
  WHERE dept_id = p_dept
$$;

SELECT name, dept_total(id) AS payroll
FROM departments ORDER BY id;`}
            output={`CREATE FUNCTION
    name     | payroll
-------------+---------
 Engineering |  390000
 Sales       |  160000
 HR          |   65000
 Legal       |       0`}
            note="SUM over zero rows is NULL, so without COALESCE Legal would show an empty cell. Run on freshly reset tables."
          />
        }
      >
        <p>
          Write a function <code>dept_total(p_dept int)</code> that returns a department's total salary, 0 for a department
          with nobody. Use it to list every department with its payroll.
        </p>
      </Exercise>
      <Exercise
        title="Write it · log everyone who leaves"
        hint={<>Like the audit trigger, but <code>AFTER DELETE</code>, and only <code>OLD</code> exists (there is no new row). Test inside BEGIN … ROLLBACK.</>}
        solution={
          <Code
            id="ex-v3"
            file="psql"
            code={`CREATE TABLE left_company (
  emp_id  int,
  name    text,
  left_at timestamptz DEFAULT now()
);

CREATE FUNCTION log_leaver() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO left_company (emp_id, name) VALUES (OLD.id, OLD.name);
  RETURN OLD;
END;
$$;

CREATE TRIGGER log_leaver_trg
AFTER DELETE ON employees
FOR EACH ROW
EXECUTE FUNCTION log_leaver();

BEGIN;
DELETE FROM employees WHERE name = 'Dev';
SELECT emp_id, name FROM left_company;
ROLLBACK;
SELECT count(*) AS rows_after_rollback FROM left_company;`}
            output={`CREATE TABLE
CREATE FUNCTION
CREATE TRIGGER
BEGIN
DELETE 1
 emp_id | name
--------+------
      6 | Dev

ROLLBACK
 rows_after_rollback
---------------------
                   0`}
            note="The ROLLBACK undid the delete and the log row together: a trigger runs inside the same transaction as the statement that fired it."
          />
        }
      >
        <p>
          HR wants a record of everyone who leaves. Create a table <code>left_company (emp_id, name, left_at)</code> and a
          trigger that adds a row to it whenever an employee is deleted. Test it by deleting Dev inside{" "}
          <code>BEGIN … ROLLBACK</code>, and predict what <code>left_company</code> holds after the ROLLBACK.
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (about 1 hour)">
        <p>
          Solve the three "Write it" exercises without opening the solutions. Then rebuild the salary audit trigger from memory
          with <code>WHEN (OLD.salary &lt;&gt; NEW.salary)</code>, update Nina, see that nothing is logged, and fix it with IS
          DISTINCT FROM.
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): <a href="https://cs50.harvard.edu/sql/">CS50 SQL</a>{" "}
          lectures 3–4 (views, triggers, stored procedures, statement types, cascades).
        </p>
      </Callout>

      <Recap
        items={[
          <>View = stored query (fresh, not faster); materialized view = stored rows (fast, stale until REFRESH); CTE = one statement.</>,
          <>Simple one-table views are updatable; views with GROUP BY are not.</>,
          <>Triggers run per row or statement, before or after a change, inside the same transaction; use IS DISTINCT FROM in WHEN to catch NULL changes.</>,
          <>Function → SELECT f(); procedure → CALL p(), may COMMIT inside.</>,
          <>GRANT/REVOKE on tables or single columns; apps should run with least privilege.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain view vs materialized view vs CTE, and say why the materialized view showed HR at 65000 after Dev's raise.</>,
          <>You built the salary audit trigger, fired it, and can explain why it uses IS DISTINCT FROM.</>,
          <>You can say when to write a function and when a procedure, and why <code>SELECT give_raise(3, 10)</code> fails.</>,
          <>You can write the column-level GRANT for the intern and say what least privilege protects against.</>,
          <>You wrote the three "Write it" exercises above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 3 · MySQL, Oracle and the MCQ drill                          */
/* ================================================================== */

function McqBody() {
  return (
    <>
      <Scenario
        title="The online assessment, part 3: other dialects, then the clock"
        cast={[
          ["MySQL 8", "the dialect LeetCode and many assessment platforms default to"],
          ["Oracle", "the dialect many campus MCQ papers are written in"],
          ["20 MCQs", "the full drill: aim for 16 or more"],
          ["the paper set", "5 queries in 45 minutes, with Nina, Legal and the Ravi/Meera tie as the edge cases"],
        ]}
      >
        <p>
          The query part of the assessment often runs on MySQL, and the MCQs often quote Oracle. Both punish anyone who only
          knows Postgres. This lesson lists the differences that change answers, then gives you the 20-question MCQ drill and a
          timed paper set on the company tables.
        </p>
      </Scenario>
      <Reset what={<>Coming from the previous lesson? Dev's raise and the audit trigger are still there.</>} />

      <h2>MySQL 8 vs PostgreSQL: what changes in an assessment</h2>
      <p>
        MySQL wasn't run for this course; every MySQL cell below is per the MySQL 8 manual. The Postgres cells were checked
        on PostgreSQL 18.
      </p>
      <Table
        head={["Topic", "PostgreSQL", "MySQL 8 (per the MySQL 8 manual)"]}
        rows={[
          ["FULL OUTER JOIN", "✓", "✗ not supported: LEFT JOIN … UNION ALL right-only rows"],
          ["NULL fallback", "COALESCE(a, b)", "COALESCE(a, b) or IFNULL(a, b)"],
          ["LIMIT", "LIMIT 10 OFFSET 20", "same, plus LIMIT 20, 10 (offset first!)"],
          ["String concat", "a || b (NULL if either is NULL); concat() skips NULLs", "CONCAT(a, b) (NULL if any is NULL); || means OR unless PIPES_AS_CONCAT"],
          ["Today / now", "CURRENT_DATE, now()", "CURDATE(), NOW()"],
          ["Add time", "d + INTERVAL '1 day'", "DATE_ADD(d, INTERVAL 1 DAY)"],
          ["Days between", "d2 - d1 (an integer)", "DATEDIFF(d2, d1)"],
          ["Month bucket", "date_trunc('month', d)", "DATE_FORMAT(d, '%Y-%m-01')"],
          ["Year of a date", "EXTRACT(YEAR FROM d)", "YEAR(d) or EXTRACT(YEAR FROM d)"],
          ["NULL sort order", "NULL is largest: last in ASC, first in DESC; NULLS FIRST/LAST", "NULL is smallest: first in ASC, last in DESC; no NULLS LAST, use ORDER BY col IS NULL, col"],
          ["GROUP BY strictness", "rejects ungrouped columns (allows those dependent on a grouped PK)", "ONLY_FULL_GROUP_BY on by default, same idea; ANY_VALUE(col) to opt out"],
          ["Auto-increment key", "id int GENERATED ALWAYS AS IDENTITY (or serial)", "id INT AUTO_INCREMENT PRIMARY KEY"],
          ["Get the new id", "INSERT … RETURNING id", "no RETURNING: SELECT LAST_INSERT_ID()"],
          ["Upsert", "ON CONFLICT (col) DO UPDATE / DO NOTHING", "ON DUPLICATE KEY UPDATE; INSERT IGNORE"],
          ["7 / 2", "3 (integer division)", "3.5000; use 7 DIV 2 for 3"],
          ["'asha' = 'Asha'", "false (case-sensitive)", "true with the default utf8mb4_0900_ai_ci collation"],
          ["Quoting names", "\"double quotes\"", "`backticks`"],
          ["INTERSECT / EXCEPT", "✓", "✓ from 8.0.31"],
          ["Materialized views", "✓", "✗"],
          ["generate_series", "✓", "✗ use WITH RECURSIVE"],
          ["UPDATE with a join", "UPDATE t … FROM other WHERE …", "UPDATE t JOIN other ON … SET …"],
          ["DDL / TRUNCATE in a transaction", "transactional, can roll back", "implicit commit, can't roll back"],
          ["DELETE/UPDATE t with a subquery on t", "allowed", "ERROR 1093: You can't specify target table 't' for update in FROM clause"],
        ]}
      />
      <p>Three of the Postgres rows, run for real:</p>
      <Code
        id="pgchecks"
        file="psql"
        code={`SELECT 'Nina: ' || salary AS pipes, concat('Nina: ', salary) AS concat_fn
FROM employees WHERE name = 'Nina';
SELECT 7 / 2 AS int_div, 7 / 2.0 AS dec_div;
SELECT 'asha' = 'Asha' AS same;`}
        output={` pipes | concat_fn
-------+-----------
       | Nina:

 int_div |      dec_div
---------+--------------------
       3 | 3.5000000000000000

 same
------
 f`}
        note="Nina's salary is NULL: || gives NULL, concat() skips it."
      />
      <Callout kind="trap" title="MySQL error 1093 (the LeetCode 196 gotcha)">
        <p>
          "Delete duplicate rows, keep the lowest id" is often written with a subquery on the same table. Postgres runs it
          (inside BEGIN … ROLLBACK here, so Meera, the second 120000, is deleted and then put back):
        </p>
        <Code
          id="e1093"
          file="psql"
          code={`BEGIN;
DELETE FROM employees
WHERE id NOT IN (SELECT MIN(id) FROM employees GROUP BY salary)
RETURNING id, name;
ROLLBACK;`}
          output={`BEGIN
 id | name
----+-------
  3 | Meera
(1 row)

DELETE 1
ROLLBACK`}
          note="ROLLBACK undoes the delete, so Meera is back and the later outputs in this lesson still hold."
        />
        <p>
          Per the MySQL 8 manual, MySQL refuses to modify a table that a subquery in the same statement reads from, with{" "}
          <code>ERROR 1093 (HY000): You can't specify target table 'employees' for update in FROM clause</code>. Fixes: a
          self-join delete (<code>DELETE e FROM employees e JOIN employees f ON e.salary = f.salary AND e.id &gt; f.id</code>),
          or wrap the subquery in a derived table (<code>… NOT IN (SELECT id FROM (SELECT MIN(id) AS id FROM employees GROUP
          BY salary) AS keep)</code>), which MySQL materialises first. The Postgres equivalent of the self-join form is{" "}
          <code>DELETE FROM employees e USING employees f WHERE e.salary = f.salary AND e.id &gt; f.id</code> (also deletes
          only Meera).
        </p>
      </Callout>
      <Callout kind="tip" title="Write portable SQL in assessments">
        <p>
          COALESCE (not IFNULL), CASE (not IF()), explicit <code>LIMIT n OFFSET m</code>, <code>ORDER BY col IS NULL, col</code>{" "}
          if NULL placement matters, <code>CAST(x AS DECIMAL) / y</code> when you need decimals, and LEFT JOIN + UNION ALL
          instead of FULL OUTER JOIN. These run on both engines.
        </p>
      </Callout>

      <h2>Oracle and MySQL habits that MCQ rounds use</h2>
      <p>
        Many campus MCQ papers are written by people who learned on Oracle. You won't run Oracle, but you must read it.
        Oracle and MySQL weren't run for this course: those cells are from their manuals. Postgres equivalents were checked
        on PostgreSQL 18.
      </p>
      <Table
        head={["You'll see", "Where", "Means", "PostgreSQL"]}
        rows={[
          ["NVL(salary, 0)", "Oracle", "salary, or 0 if NULL", "COALESCE(salary, 0)"],
          ["IFNULL(salary, 0)", "MySQL", "same", "COALESCE(salary, 0)"],
          ["SELECT SYSDATE FROM DUAL", "Oracle", "DUAL is a one-row dummy table; Oracle needs a FROM even for a plain expression", "SELECT current_date; (no FROM needed)"],
          ["WHERE ROWNUM <= 3", "Oracle", "the first 3 rows read, numbered before ORDER BY runs", "LIMIT 3"],
          ["FETCH FIRST 3 ROWS ONLY", "Oracle 12c+, standard SQL", "top 3 after ORDER BY", "same (Postgres supports it), or LIMIT 3"],
          ["MINUS", "Oracle", "rows in the first query, not in the second", "EXCEPT"],
          ["DECODE(dept_id, 1, 'Eng', 'Other')", "Oracle", "a compact CASE", "CASE dept_id WHEN 1 THEN 'Eng' ELSE 'Other' END"],
          ["VARCHAR2(40), NUMBER(12,2)", "Oracle", "string and number types", "varchar(40), numeric(12,2)"],
          ["AUTO_INCREMENT", "MySQL", "auto-numbered key", "GENERATED … AS IDENTITY (or serial)"],
          ["SELECT TOP 3 …", "SQL Server", "first 3 rows", "LIMIT 3"],
        ]}
      />
      <Callout kind="trap" title="Trap: ROWNUM with ORDER BY">
        <p>
          Per the Oracle manual, <code>SELECT name FROM employees WHERE ROWNUM &lt;= 3 ORDER BY salary DESC</code> picks any 3
          rows first and sorts only those, so it is <em>not</em> the top 3 earners. The classic fix sorts in a subquery:{" "}
          <code>SELECT * FROM (SELECT name, salary FROM employees ORDER BY salary DESC NULLS LAST) WHERE ROWNUM &lt;= 3</code>.
          The NULLS LAST matters: Oracle, like Postgres, sorts NULL first in a DESC order (per the manual), so without it
          Nina's empty salary would take the first place. In Postgres the order is the one you learned: ORDER BY runs before
          LIMIT or FETCH FIRST, and the same NULL rule applies (checked on PostgreSQL 18).
        </p>
      </Callout>
      <p>
        On our 7 employees, the DESC version hides the bug: the first three rows happen to be the top three earners. Ask for
        the three <em>lowest</em> earners instead (<code>WHERE ROWNUM &lt;= 3 ORDER BY salary</code>) and it shows. The
        Oracle steps below follow the Oracle manual (not run here), assuming Oracle reads the rows in id order; the right-hand
        answer was run on PostgreSQL 18.
      </p>
      <Compare>
        <Side title="Oracle: ROWNUM first, then ORDER BY">
          <Rows
            title="Step 1 · ROWNUM numbers rows as they are read; ROWNUM <= 3 keeps three"
            head={["ROWNUM", "name", "salary"]}
            rows={[[1, "Asha", 150000], [2, "Ravi", 120000], [3, "Meera", 120000], [4, "Kabir", 90000], [5, "Zoya", 70000], [6, "Dev", 65000], [7, "Nina", null]]}
            hl={[1, 2, 3]}
            dim={[4, 5, 6, 7]}
          />
          <Rows
            title="Step 2 · ORDER BY salary sorts only those three"
            head={["name", "salary"]}
            rows={[["Ravi", 120000], ["Meera", 120000], ["Asha", 150000]]}
            note="Wrong: these are the three highest-paid people, not the lowest."
          />
        </Side>
        <Side title="What was wanted: sort first, then keep 3">
          <Rows
            title="ORDER BY salary LIMIT 3 (Postgres)"
            head={["name", "salary"]}
            rows={[["Dev", 65000], ["Zoya", 70000], ["Kabir", 90000]]}
            hl={[1, 2, 3]}
            note="In Oracle, the subquery fix from the box above, with ORDER BY salary, gives these same three (NULL sorts last in an ascending order, per the manual)."
          />
        </Side>
      </Compare>
      <Code
        id="fetchfirst"
        file="psql"
        code={`SELECT name, salary FROM employees
ORDER BY salary DESC NULLS LAST
FETCH FIRST 3 ROWS ONLY;`}
        output={` name  | salary
-------+--------
 Asha  | 150000
 Meera | 120000
 Ravi  | 120000`}
        note="The standard spelling of LIMIT 3. Meera before Ravi is not guaranteed: they tie."
      />

      <h2>Three comparisons every MCQ round asks</h2>
      <Table
        head={["Pair", "One-line answer", "Taught in"]}
        rows={[
          ["DELETE vs TRUNCATE vs DROP", "rows by WHERE (logged, triggers) · all rows, fast (DDL) · the table itself", <a key="m" href="#/sql/modify">Changing data</a>],
          ["UNION vs UNION ALL", "de-duplicates (extra sort/hash) · keeps every row (cheaper)", <a key="n" href="#/sql/nulls-subqueries">NULLs, COUNT and subqueries</a>],
          ["View vs materialized view vs CTE", "stored query, always fresh · stored rows, stale until REFRESH · one statement only", <a key="v" href="#/sql/views-triggers">Views, triggers and procedures</a>],
        ]}
      />

      <h2>MCQ drill: 20 questions</h2>
      <p>
        Pick an answer for each before opening the solution. Aim for 16 or more. Questions marked (manual) are about MySQL or
        Oracle and were checked against their manuals; the rest were run on PostgreSQL 18.
      </p>
      {MCQS.map((m, i) => (
        <Exercise
          key={i}
          title={`MCQ ${i + 1}`}
          solution={
            <p>
              <strong>{m.answer}</strong> {m.why}
            </p>
          }
        >
          <p>{m.q}</p>
          <ol type="a">
            {m.options.map((o, j) => (
              <li key={j}>{o}</li>
            ))}
          </ol>
        </Exercise>
      ))}

      <h2>Paper set: 5 problems in 45 minutes</h2>
      <Callout kind="do" title="Rules">
        <p>
          Paper and pen, a 45-minute timer, the company tables from memory. Write each answer in full, then open the cards
          and run your answers in psql. Score yourself: correct rows <em>and</em> correct handling of Nina, Legal, Asha and
          the Ravi/Meera tie.
        </p>
      </Callout>
      <Trap n={1} title="Second-highest distinct salary" tag="LC 176" q="Return the second-highest distinct salary as second_highest; return NULL (one row) if there isn't one.">
        <Code
          id="p1"
          file="psql"
          code={`SELECT MAX(salary) AS second_highest
FROM employees
WHERE salary < (SELECT MAX(salary) FROM employees);`}
          output={` second_highest
----------------
         120000`}
          note="MAX over zero rows is NULL, so when no second value exists you still get one row containing NULL, which is what LeetCode 176 wants. LIMIT 1 OFFSET 1 would return zero rows instead."
        />
      </Trap>
      <Trap n={2} title="Employees who earn more than their manager" tag="LC 181" q="Return the names of employees whose salary is higher than their manager's salary.">
        <Code
          id="p2"
          file="psql"
          code={`SELECT e.name AS employee
FROM employees e
JOIN employees m ON m.id = e.manager_id
WHERE e.salary > m.salary;`}
          output={` employee
----------
(0 rows)`}
          note="Zero rows is the right answer: Ravi and Meera (120000) and Kabir and Dev earn less than Asha (150000), Zoya (70000) less than Kabir (90000), and Nina's NULL makes her test unknown. Graded on: self-join on manager_id = id, and not 'fixing' a correct query because it returned nothing."
        />
      </Trap>
      <Trap n={3} title="Managers with at least two direct reports" tag="LC 570" q="Return each manager's name and number of direct reports, only for managers with 2 or more.">
        <Code
          id="p3"
          file="psql"
          code={`SELECT m.name AS manager, COUNT(*) AS reports
FROM employees e
JOIN employees m ON m.id = e.manager_id
GROUP BY m.id, m.name
HAVING COUNT(*) >= 2;`}
          output={` manager | reports
---------+---------
 Asha    |       5`}
          note="Kabir has 1 report (Zoya), so HAVING drops him. Grouping by m.id as well as m.name keeps two managers with the same name apart."
        />
      </Trap>
      <Trap n={4} title="Departments paid above the company average" tag="HAVING + subquery" q="List departments (by name) whose average salary is higher than the average salary of the whole company, with that department average.">
        <Code
          id="p4"
          file="psql"
          code={`SELECT d.name AS dept, ROUND(AVG(e.salary)) AS avg_salary
FROM departments d
JOIN employees e ON e.dept_id = d.id
GROUP BY d.id, d.name
HAVING AVG(e.salary) > (SELECT AVG(salary) FROM employees);`}
          output={`    dept     | avg_salary
-------------+------------
 Engineering |     130000`}
          note="The company average is 102500 (AVG skips Nina's NULL). Sales (80000) and HR (65000) fail; Legal has no employees, so it has no average to compare. Graded on: the comparison is in HAVING (it uses an aggregate), and the right-hand side is a scalar subquery."
        />
      </Trap>
      <Trap n={5} title="Managed from another department" tag="NULL" q="List employees whose manager works in a different department than they do (an employee with no department counts as different).">
        <Code
          id="p5"
          file="psql"
          code={`SELECT e.name AS employee, m.name AS manager
FROM employees e
JOIN employees m ON m.id = e.manager_id
WHERE e.dept_id IS DISTINCT FROM m.dept_id
ORDER BY e.id;`}
          output={` employee | manager
----------+---------
 Kabir    | Asha
 Dev      | Asha
 Nina     | Asha`}
          note="With e.dept_id <> m.dept_id you get only Kabir and Dev: Nina's NULL makes the test unknown. In MySQL write NOT (e.dept_id <=> m.dept_id); <=> is MySQL's NULL-safe equals (per the MySQL 8 manual)."
        />
      </Trap>

      <h2>Interview questions</h2>
      <QA level="mid" q="Name differences between MySQL 8 and PostgreSQL that affect a query.">
        <p>
          <strong>Definition:</strong> both implement standard SQL with different extensions and defaults.
        </p>
        <p>
          <strong>Mechanism:</strong> per the MySQL 8 manual: no FULL OUTER JOIN, IFNULL, CONCAT instead of <code>||</code>,
          DATE_ADD/DATEDIFF, NULLs sort first in ASC, <code>/</code> returns decimals, case-insensitive default collation,
          ON DUPLICATE KEY UPDATE, no RETURNING.
        </p>
        <p>
          <strong>Trade-off:</strong> writing portable SQL (COALESCE, CASE, explicit NULL ordering) avoids most surprises;
          dialect features (RETURNING, FILTER, DISTINCT ON) are shorter but don't port.
        </p>
        <p>
          <strong>Real system:</strong> LeetCode defaults to MySQL: a Postgres habit like <code>date1 - date2</code> or{" "}
          <code>||</code> silently means something else there.
        </p>
      </QA>


      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · FULL OUTER JOIN without FULL OUTER JOIN"
        hint={<>A LEFT JOIN gives every employee. Add, with UNION ALL, the departments nobody matched: a RIGHT JOIN filtered to <code>e.id IS NULL</code>.</>}
        solution={
          <Code
            id="ex-m1"
            file="psql"
            code={`SELECT e.name, d.name AS dept
FROM employees e
LEFT JOIN departments d ON d.id = e.dept_id
UNION ALL
SELECT e.name, d.name
FROM employees e
RIGHT JOIN departments d ON d.id = e.dept_id
WHERE e.id IS NULL
ORDER BY dept, name;`}
            output={` name  |    dept
-------+-------------
 Asha  | Engineering
 Meera | Engineering
 Ravi  | Engineering
 Dev   | HR
       | Legal
 Kabir | Sales
 Zoya  | Sales
 Nina  |`}
            note="8 rows, the same as FULL OUTER JOIN: Nina (no team) from the LEFT JOIN, Legal (no people) from the second half. Run on PostgreSQL 18; per the MySQL 8 manual the same query runs on MySQL, where NULL sorts first, so Nina's row would come first."
          />
        }
      >
        <p>
          MySQL has no FULL OUTER JOIN. Write "every employee with their team, plus every team with nobody" without it, sorted
          by team then name. Run it in Postgres and check you get the same 8 rows as FULL OUTER JOIN.
        </p>
      </Exercise>
      <Exercise
        title="Write it · translate an Oracle MCQ into Postgres"
        hint={<>NVL → COALESCE, MINUS → EXCEPT. The query finds people who manage nobody.</>}
        solution={
          <Code
            id="ex-m2"
            file="psql"
            code={`SELECT name, COALESCE(salary, 0) AS pay
FROM employees
WHERE id IN (SELECT id FROM employees
             EXCEPT
             SELECT manager_id FROM employees)
ORDER BY pay DESC, name;`}
            output={` name  |  pay
-------+--------
 Meera | 120000
 Ravi  | 120000
 Zoya  |  70000
 Dev   |  65000
 Nina  |      0`}
            note="Asha (id 1) and Kabir (id 4) appear as someone's manager_id, so EXCEPT removes them. Nina's NULL salary shows as 0."
          />
        }
      >
        <p>An MCQ shows this Oracle query. Rewrite it for Postgres, predict the rows, then run it:</p>
        <Code
          id="ex-m2q"
          file="oracle.sql"
          code={`SELECT name, NVL(salary, 0) AS pay
FROM employees
WHERE id IN (SELECT id FROM employees
             MINUS
             SELECT manager_id FROM employees)
ORDER BY pay DESC, name;`}
        />
      </Exercise>
      <Exercise
        title="Write it · a query that runs on both engines"
        hint={<>Replace <code>||</code> with CONCAT (with COALESCE inside for the NULL), and NULLS LAST with <code>ORDER BY salary IS NULL, salary DESC</code>.</>}
        solution={
          <Code
            id="ex-m3"
            file="psql"
            code={`SELECT CONCAT(name, ' (', COALESCE(dept_id::text, 'no team'), ')') AS label
FROM employees
ORDER BY salary IS NULL, salary DESC, id
LIMIT 3;`}
            output={`   label
-----------
 Asha (1)
 Ravi (1)
 Meera (1)`}
            note="Run on PostgreSQL 18, where it gives the same rows as the original. salary IS NULL is false (sorted first) for known salaries, so unknowns go last on both engines. On MySQL, write CAST(dept_id AS CHAR) instead of dept_id::text (per the MySQL 8 manual; not run here)."
          />
        }
      >
        <p>This Postgres query uses two habits MySQL reads differently. Rewrite it so it runs on both:</p>
        <Code
          id="ex-m3q"
          file="postgres.sql"
          code={`SELECT name || ' (' || COALESCE(dept_id::text, 'no team') || ')' AS label
FROM employees
ORDER BY salary DESC NULLS LAST, id
LIMIT 3;`}
        />
      </Exercise>

      <Callout kind="do" title="Practice (about 1.5 hours)">
        <p>
          1. The MCQ drill and the paper set above, timed. 2. Solve the three "Write it" exercises without opening the
          solutions. 3. A week later, make your own set of 5 paper problems on the company tables and do it again.
        </p>
        <p>
          <strong>Optional extra</strong> (outside sites, not needed to finish): redo 10 LeetCode SQL 50 problems you've already
          solved, this time in MySQL 8, using the table above (the <a href="#/sql/sql50-plan">SQL 50 practice plan</a> has a
          MySQL second pass that picks them); 2 hours of <a href="https://www.hackerrank.com/domains/sql">HackerRank SQL</a>{" "}
          (Advanced Select, Advanced Join).
        </p>
      </Callout>

      <Recap
        items={[
          <>MySQL: no FULL JOIN, IFNULL, CONCAT, DATE_ADD, NULLs first in ASC, 7/2 = 3.5, case-insensitive compares, implicit commit on DDL, error 1093.</>,
          <>Oracle: NVL = COALESCE, DUAL = one-row dummy table, MINUS = EXCEPT, ROWNUM numbers rows before ORDER BY.</>,
          <>Portable SQL: COALESCE, CASE, LIMIT n OFFSET m, <code>ORDER BY col IS NULL, col</code>, LEFT JOIN + UNION ALL for FULL JOIN.</>,
          <>Every paper problem has an edge case: Nina's NULLs, empty Legal, the Ravi/Meera tie.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can list five MySQL 8 vs PostgreSQL differences and rewrite a Postgres query to run on MySQL.</>,
          <>You can read Oracle's NVL, DUAL, ROWNUM, MINUS and DECODE, and explain the ROWNUM + ORDER BY trap.</>,
          <>You scored 16+ on the 20-question MCQ drill.</>,
          <>You solved the 5-problem paper set in 45 minutes with every edge case (Nina, Legal, the tie) handled.</>,
          <>You wrote the three "Write it" exercises above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

export const SQL_THEORY: CoreLesson[] = [
  {
    id: "theory",
    title: "DDL and data types",
    module: "SQL-5 · Theory & MySQL",
    step: "SQL-5",
    tier: 1,
    lede: "Statement families (DDL, DML, DCL, TCL), CREATE TABLE with the right types, ALTER TABLE, auto-numbered keys and constraints, each run on the company tables.",
    Body: TheoryBody,
  },
  {
    id: "views-triggers",
    title: "Views, triggers and procedures",
    module: "SQL-5 · Theory & MySQL",
    step: "SQL-5",
    tier: 1,
    lede: "Views vs materialized views, an audit trigger, stored functions and procedures, and GRANT/REVOKE, built on the company tables.",
    Body: ViewsBody,
  },
  {
    id: "sql-mcq",
    title: "MySQL, Oracle and the MCQ drill",
    module: "SQL-5 · Theory & MySQL",
    step: "SQL-5",
    tier: 1,
    lede: "The MySQL 8 and Oracle habits that change answers, a 20-question MCQ drill and a timed 5-problem paper set.",
    Body: McqBody,
  },
];
