import { Callout, Code, Compare, Deep, Exercise, Flow, Later, OSTabs, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";
import { DEPT_HEAD, DEPT_ROWS, EMP_HEAD, EMP_ROWS } from "./data";

// SQL-1, lessons 2 and 3: combining tables (JOIN) and summarising them
// (GROUP BY). Every query was run on PostgreSQL 18 against COMPANY_SQL; the
// result tables are its real output.

/* ------------------------------------------------------------------ */
/* Lesson: JOINs                                                       */
/* ------------------------------------------------------------------ */

const JOIN_MAIN = `SELECT e.name, d.name AS dept
FROM employees e
LEFT JOIN departments d        -- swap to INNER JOIN and compare
  ON e.dept_id = d.id
ORDER BY e.id;`;

// The ON test for every (employee, department) pair: 7 x 4 = 28 tests.
const GRID_HEAD = ["employee", "dept_id", "1 Engineering", "2 Sales", "3 HR", "4 Legal"];
const GRID = EMP_ROWS.map((r) => {
  const dept = r[2];
  const cells = [1, 2, 3, 4].map((d) => (dept === null ? "unknown" : dept === d ? "✓ match" : "·"));
  return [r[1], dept, ...cells];
});

const MATCHED = [
  ["Asha", "Engineering"],
  ["Ravi", "Engineering"],
  ["Meera", "Engineering"],
  ["Kabir", "Sales"],
  ["Zoya", "Sales"],
  ["Dev", "HR"],
];

const ON_WHERE = `SELECT d.name AS dept, e.name
FROM departments d
LEFT JOIN employees e
  ON e.dept_id = d.id
WHERE e.salary > 100000;       -- the filter that breaks it`;

const LEFT_WITH_SAL = [
  ["Engineering", "Asha", 150000],
  ["Engineering", "Ravi", 120000],
  ["Engineering", "Meera", 120000],
  ["Sales", "Kabir", 90000],
  ["Sales", "Zoya", 70000],
  ["HR", "Dev", 65000],
  ["Legal", null, null],
];

function JoinsBody() {
  return (
    <>
      <Scenario
        title="HR wants names, not numbers"
        cast={[
          ["employees", "stores dept_id = 1, not the word 'Engineering'"],
          ["departments", "the only place a team's name is written down"],
          ["Nina", "dept_id is NULL: she matches no department"],
          ["Legal", "department 4: no employee points at it"],
          ["Asha", "manager_id is NULL: the boss, with no manager above her"],
        ]}
      >
        <p>
          HR asks for a simple list: <em>every employee with their team's name</em>. The employees table only has a number
          in <code>dept_id</code>. The name lives in another table. A <strong>JOIN</strong> glues rows from two tables
          together, side by side, whenever a condition you write is true. This lesson shows every kind of join on the same
          7 people and 4 teams, and the two quirky rows, Nina and Legal, tell the join types apart.
        </p>
      </Scenario>

      <h2>Why the data is split in the first place</h2>
      <p>
        You could store the team name on every employee row: <code>Asha, Engineering</code>, <code>Ravi, Engineering</code>,
        and so on. Then renaming "Engineering" to "Platform" means editing three rows, and one typo ("Enginering") silently
        creates a fourth team. Good schemas store each fact <strong>once</strong>. This is called{" "}
        <strong>normalisation</strong> (you study it properly in <a href="#/dbms/fds-keys">DB-1</a>). The cost: answering a question often needs facts from
        two tables, so you join them back together at read time.
      </p>
      <Compare>
        <Side title="employees (the facts about people)">
          <Rows head={EMP_HEAD} rows={EMP_ROWS} hl={[7]} note="Nina (row 7) has dept_id NULL." />
        </Side>
        <Side title="departments (the facts about teams)">
          <Rows head={DEPT_HEAD} rows={DEPT_ROWS} hl={[4]} note="Legal (id 4) is never mentioned in employees.dept_id." />
        </Side>
      </Compare>
      <Callout kind="analogy" title="Think of it as a lookup">
        <p>
          In Java you would keep a <code>Map&lt;Integer, String&gt;</code> of department id to name, and for each employee
          call <code>map.get(e.deptId)</code>. A join does that lookup for every row at once, and lets you choose what happens
          when the lookup finds nothing.
        </p>
      </Callout>

      <h2>INNER JOIN: keep only the pairs that match</h2>
      <p>
        <code>JOIN</code> (same as <code>INNER JOIN</code>) pairs each row on the left with each row on the right and keeps a
        pair only when the <code>ON</code> condition is <strong>true</strong>. Rows that match nothing simply vanish.
      </p>
      <Code
        id="inner"
        file="psql"
        code={`SELECT e.name, d.name AS dept
FROM employees e
JOIN departments d ON e.dept_id = d.id
ORDER BY e.id;`}
        output={` name  |    dept
-------+-------------
 Asha  | Engineering
 Ravi  | Engineering
 Meera | Engineering
 Kabir | Sales
 Zoya  | Sales
 Dev   | HR`}
        note="6 rows. Nina is missing (NULL = 1 is unknown, not true) and so is Legal (no employee row points at 4)."
      />
      <p>
        <code>e</code> and <code>d</code> are <strong>table aliases</strong>: short nicknames given in FROM. Once a table has
        an alias, you write <code>e.name</code> and <code>d.name</code>. Both tables have a column called <code>name</code>,
        so without the prefix the database can't tell which one you mean:
      </p>
      <Code
        id="ambig"
        file="psql"
        code={`SELECT name FROM employees JOIN departments ON dept_id = departments.id;`}
        output={`ERROR:  column reference "name" is ambiguous
LINE 1: SELECT name FROM employees JOIN departments ON dept_id = dep...
               ^`}
        outputKind="compile"
      />
      <Callout kind="tip" title="Habit that saves interviews">
        <p>
          In any query with two or more tables, prefix <em>every</em> column with its alias, even unambiguous ones. It makes
          the query readable and it never breaks when someone later adds a column with the same name.
        </p>
      </Callout>

      <h2>How a join builds its rows, step by step</h2>
      <p>
        Logically (the real engine is smarter, see the interview section), a join tests the ON condition for{" "}
        <em>every</em> pair: 7 employees × 4 departments = 28 tests. Step through the query below. It is a LEFT JOIN; step 4
        shows where an INNER JOIN would stop.
      </p>
      <Stepper code="jmain" after={<Code id="jmain" file="emp_with_dept.sql" code={JOIN_MAIN} />}>
        <Step line={2} caption={<><b>FROM employees e</b>: the left side. All 7 employees start here.</>}>
          <Rows title="left side: employees" head={["name", "dept_id"]} rows={EMP_ROWS.map((r) => [r[1], r[2]])} />
        </Step>
        <Step line={4} caption={<><b>ON e.dept_id = d.id</b> is tested for all 28 pairs. Each of the first six employees matches exactly one department. Nina's <code>NULL = 1</code>, <code>NULL = 2</code>… are all <em>unknown</em>, so she matches nothing. Nobody matches column 4, Legal.</>}>
          <Rows title="28 ON tests (rows = employees, columns = departments)" head={GRID_HEAD} rows={GRID} hl={[1, 2, 3, 4, 5, 6]} />
        </Step>
        <Step line={4} caption={<>Keep only the pairs whose test was <b>true</b>. That gives 6 joined rows.</>}>
          <Rows title="matched pairs" head={["e.name", "d.name"]} rows={MATCHED} />
        </Step>
        <Step line={3} caption={<><b>INNER JOIN stops here</b>: 6 rows. A <b>LEFT JOIN</b> goes one step further: any <em>left</em> row that matched nothing (Nina) is added back once, with NULL in every right-side column.</>}>
          <Rows title="after LEFT JOIN" head={["e.name", "d.name"]} rows={[...MATCHED, ["Nina", null]]} hl={[7]} />
        </Step>
        <Step line="1,5" caption={<><b>SELECT … ORDER BY e.id</b>: name the columns and sort. Legal is still absent: it is on the <em>right</em> side, and LEFT JOIN only rescues left rows.</>}>
          <Rows title="result: 7 rows" head={["name", "dept"]} rows={[...MATCHED, ["Nina", null]]} />
        </Step>
      </Stepper>

      <h2>LEFT JOIN: keep every row of the left table</h2>
      <p>
        <code>A LEFT JOIN B</code> returns every row of A. Where B has a match you get the match (or several, one row per
        match); where B has none you get one row with NULLs on B's side. Which table is "left" decides who is protected:
      </p>
      <Compare>
        <Side title="employees LEFT JOIN departments">
          <Code
            id="lemp"
            file="psql"
            code={`SELECT e.name, d.name AS dept
FROM employees e
LEFT JOIN departments d
  ON e.dept_id = d.id
ORDER BY e.id;`}
            output={` name  |    dept
-------+-------------
 Asha  | Engineering
 Ravi  | Engineering
 Meera | Engineering
 Kabir | Sales
 Zoya  | Sales
 Dev   | HR
 Nina  |`}
            note="Every employee appears. Nina's dept is NULL."
          />
        </Side>
        <Side title="departments LEFT JOIN employees">
          <Code
            id="ldept"
            file="psql"
            code={`SELECT d.name AS dept, e.name
FROM departments d
LEFT JOIN employees e
  ON e.dept_id = d.id
ORDER BY d.id, e.id;`}
            output={`    dept     | name
-------------+-------
 Engineering | Asha
 Engineering | Ravi
 Engineering | Meera
 Sales       | Kabir
 Sales       | Zoya
 HR          | Dev
 Legal       |`}
            note="Every department appears. Legal has no one, so e.name is NULL."
          />
        </Side>
      </Compare>
      <p>
        The second form answers a very common interview question: <em>which departments have no employees?</em> Keep only
        the padded rows by testing a right-side column that can never be NULL in a real match, like its primary key. This is
        called an <strong>anti-join</strong>:
      </p>
      <Code
        id="anti"
        file="psql"
        code={`SELECT d.name
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
WHERE e.id IS NULL;`}
        output={` name
-------
 Legal`}
      />
      <p>
        The anti-join is pattern 4 of the interview catalog; the{" "}
        <a href="#/sql/patterns-rank">ranking &amp; comparison patterns</a> lesson turns it into a reusable card.
      </p>

      <h2>RIGHT JOIN, FULL OUTER JOIN, CROSS JOIN</h2>
      <Points>
        <li>
          <strong>RIGHT JOIN</strong> keeps every row of the <em>right</em> table. <code>employees e RIGHT JOIN departments d</code>{" "}
          returns exactly the 7 rows of <code>departments d LEFT JOIN employees e</code> (Legal with NULL). Most people only
          write LEFT JOIN and put the protected table first.
        </li>
        <li>
          <strong>FULL OUTER JOIN</strong> keeps unmatched rows from <em>both</em> sides: 6 matches + Nina + Legal = 8 rows.
        </li>
        <li>
          <strong>CROSS JOIN</strong> has no ON at all: every left row with every right row, 7 × 4 = 28 rows. Useful when you
          really want all combinations (every team × every month for a report with zero-filled gaps: pattern 11,
          "Cartesian fill", in the <a href="#/sql/patterns-shape">shaping patterns</a>).
        </li>
      </Points>
      <Code
        id="right"
        file="psql"
        code={`SELECT e.name, d.name
FROM employees e
RIGHT JOIN departments d ON e.dept_id = d.id
ORDER BY d.id, e.id;`}
        output={` name  |    name
-------+-------------
 Asha  | Engineering
 Ravi  | Engineering
 Meera | Engineering
 Kabir | Sales
 Zoya  | Sales
 Dev   | HR
       | Legal`}
        note="7 rows: every department is kept, so Legal appears with a NULL employee; Nina (left side, no match) is gone. Both columns are called name: alias them (AS dept) in real code."
      />
      <Compare>
        <Side title="FULL OUTER JOIN">
          <Code
            id="full"
            file="psql"
            code={`SELECT e.name, d.name AS dept
FROM employees e
FULL OUTER JOIN departments d
  ON e.dept_id = d.id
ORDER BY e.id, d.id;`}
            output={` name  |    dept
-------+-------------
 Asha  | Engineering
 Ravi  | Engineering
 Meera | Engineering
 Kabir | Sales
 Zoya  | Sales
 Dev   | HR
 Nina  |
       | Legal`}
          />
        </Side>
        <Side title="CROSS JOIN (Asha's 4 of the 28)">
          <Code
            id="cross"
            file="psql"
            code={`SELECT e.name, d.name AS dept
FROM employees e
CROSS JOIN departments d
WHERE e.name = 'Asha'
ORDER BY d.id;`}
            output={` name |    dept
------+-------------
 Asha | Engineering
 Asha | Sales
 Asha | HR
 Asha | Legal`}
            note="SELECT count(*) FROM employees CROSS JOIN departments returns 28."
          />
        </Side>
      </Compare>
      <Flow
        caption={<>The four join types, drawn with our rows. Every join starts from the 6 matched pairs; outer joins add the leftovers from the side(s) they protect. Think of it as a Venn diagram: Nina is the left-only part, Legal the right-only part.</>}
        chart={`flowchart TD
  N["left only<br/>Nina (dept_id NULL)"]
  M["matched: 6 pairs<br/>Asha, Ravi, Meera → Engineering<br/>Kabir, Zoya → Sales · Dev → HR"]
  L["right only<br/>Legal (nobody)"]
  IJ["INNER JOIN<br/>6 rows"]
  LJ["employees LEFT JOIN departments<br/>7 rows"]
  RJ["employees RIGHT JOIN departments<br/>7 rows"]
  FJ["FULL OUTER JOIN<br/>8 rows"]
  M --> IJ
  M --> LJ
  N --> LJ
  M --> RJ
  L --> RJ
  N --> FJ
  M --> FJ
  L --> FJ`}
      />
      <Callout kind="modern" title="MySQL has no FULL OUTER JOIN">
        <p>
          Per the MySQL 8 manual, MySQL supports LEFT, RIGHT, INNER and CROSS joins but not FULL OUTER JOIN. The usual
          workaround is <code>A LEFT JOIN B … UNION ALL</code> the right-only rows (<code>A RIGHT JOIN B … WHERE A.id IS NULL</code>).
          The <a href="#/sql/sql-mcq">MySQL, Oracle and MCQ lesson</a> lists the other MySQL differences.
        </p>
      </Callout>

      <h2>Self-join: a table joined to itself</h2>
      <p>
        <code>manager_id</code> points at another row of the <em>same</em> table. To print "employee → manager name", use the
        table twice with two aliases: <code>e</code> plays the employee, <code>m</code> plays the manager. It is still an
        ordinary join; the two copies just happen to be the same data. (Comparing a row with another row of the same
        table, like "earns more than their manager", is pattern 5 in the{" "}
        <a href="#/sql/patterns-rank">ranking &amp; comparison patterns</a>.)
      </p>
      <Flow
        caption={<>The reporting lines stored in <code>manager_id</code>. Asha is at the top (her manager_id is NULL); Zoya reports to Kabir.</>}
        chart={`flowchart TD
  A["Asha (id 1)<br/>manager_id NULL"] --> R["Ravi"]
  A --> M["Meera"]
  A --> K["Kabir (id 4)"]
  A --> D["Dev"]
  A --> N["Nina"]
  K --> Z["Zoya"]`}
      />
      <Compare>
        <Side kind="good" title="LEFT: Asha stays">
          <Code
            id="self"
            file="psql"
            code={`SELECT e.name AS employee,
       m.name AS manager
FROM employees e
LEFT JOIN employees m
  ON e.manager_id = m.id
ORDER BY e.id;`}
            output={` employee | manager
----------+---------
 Asha     |
 Ravi     | Asha
 Meera    | Asha
 Kabir    | Asha
 Zoya     | Kabir
 Dev      | Asha
 Nina     | Asha`}
          />
        </Side>
        <Side kind="bad" title="INNER: the CEO disappears">
          <Code
            id="selfin"
            file="psql"
            code={`SELECT e.name AS employee,
       m.name AS manager
FROM employees e
JOIN employees m
  ON e.manager_id = m.id
ORDER BY e.id;`}
            output={` employee | manager
----------+---------
 Ravi     | Asha
 Meera    | Asha
 Kabir    | Asha
 Zoya     | Kabir
 Dev      | Asha
 Nina     | Asha`}
            note="6 rows: Asha's manager_id is NULL, so she matches no one."
          />
        </Side>
      </Compare>

      <h2>Joining on more than one condition</h2>
      <p>
        ON can hold any true/false expression, joined with <code>AND</code> / <code>OR</code>. Example: list every pair of
        teammates (same department). Joining on <code>dept_id</code> alone gives 14 rows: each person paired with themselves,
        and every pair twice (Asha–Ravi and Ravi–Asha). A second condition, <code>a.id &lt; b.id</code>, keeps each pair once.
        A join condition that uses something other than <code>=</code> (like <code>a.id &lt; b.id</code>, or{" "}
        <code>salary BETWEEN band.low AND band.high</code>) is called a <strong>non-equi join</strong>. On big tables,
        keep at least one <code>=</code> in the ON clause when you can: the database has fast ways to match equal values,
        and a join made only of ranges can't use them.
      </p>
      <Code
        id="pairs"
        file="psql"
        code={`SELECT a.name AS person, b.name AS teammate, a.dept_id
FROM employees a
JOIN employees b
  ON a.dept_id = b.dept_id
 AND a.id < b.id
ORDER BY a.id, b.id;`}
        hl="5"
        output={` person | teammate | dept_id
--------+----------+---------
 Asha   | Ravi     |       1
 Asha   | Meera    |       1
 Ravi   | Meera    |       1
 Kabir  | Zoya     |       2`}
      />
      <Flow
        caption={<>Where the 14 rows of the plain <code>dept_id</code> self-join come from, and what <code>a.id &lt; b.id</code> keeps. Nina (NULL) never joins, not even with herself.</>}
        chart={`flowchart LR
  E["Engineering: 3 people<br/>3 × 3 = 9 pairs"] --> S["14 rows on<br/>a.dept_id = b.dept_id"]
  Sa["Sales: 2 × 2 = 4"] --> S
  H["HR: 1 × 1 = 1"] --> S
  Ni["Nina: NULL = NULL is unknown<br/>0 pairs"] --> S
  S -- "AND a.id < b.id<br/>drop self-pairs and mirrors" --> R["4 rows<br/>Asha-Ravi, Asha-Meera,<br/>Ravi-Meera, Kabir-Zoya"]`}
      />
      <Deep title="How Postgres runs equality and range joins">
        <p>
          Postgres has three ways to run a join. A <em>nested loop</em> takes each row of one side and looks for matches on
          the other, ideally through an index (a sorted lookup structure, taught in{" "}
          <a href="#/dbms/btree">B-tree indexes</a>). A <em>hash join</em> puts one side into a hash table keyed on the join
          column and probes it with the other side. A <em>merge join</em> sorts both sides on the key and walks them
          together. Hash and merge joins need an equality condition; a join with only range conditions always runs as a
          nested loop.
        </p>
        <p>
          The teammates query above is <em>not</em> a pair-by-pair loop: it has an <code>=</code> on dept_id, so Postgres
          hash-joins on that and checks <code>a.id &lt; b.id</code> as a filter on each matched pair (PostgreSQL 18, after{" "}
          <code>ANALYZE employees</code>):
        </p>
        <Code
          id="pairsplan"
          file="psql"
          code={`EXPLAIN (COSTS OFF)
SELECT a.name, b.name
FROM employees a
JOIN employees b ON a.dept_id = b.dept_id AND a.id < b.id;`}
          output={`              QUERY PLAN
--------------------------------------
 Hash Join
   Hash Cond: (a.dept_id = b.dept_id)
   Join Filter: (a.id < b.id)
   ->  Seq Scan on employees a
   ->  Hash
         ->  Seq Scan on employees b`}
        />
        <p>
          A range-only join, such as matching salaries to a small <code>bands</code> table, has no <code>=</code> to hash on,
          so it becomes a nested loop. Here <code>bands</code> is tiny and has no index, so each employee is tested against
          every band; on a big table with an index on the range column, each outer row would probe the index instead.
        </p>
        <Code
          id="bandsplan"
          file="psql"
          code={`CREATE TABLE bands (band text, low int, high int);
INSERT INTO bands VALUES ('junior', 0, 79999),
  ('mid', 80000, 119999), ('senior', 120000, 1000000);
ANALYZE bands;

EXPLAIN (COSTS OFF)
SELECT e.name, b.band
FROM employees e
JOIN bands b ON e.salary BETWEEN b.low AND b.high;`}
          output={`CREATE TABLE
INSERT 0 3
ANALYZE
                          QUERY PLAN
---------------------------------------------------------------
 Nested Loop
   Join Filter: ((e.salary >= b.low) AND (e.salary <= b.high))
   ->  Seq Scan on employees e
   ->  Materialize
         ->  Seq Scan on bands b`}
          note="Run DROP TABLE bands; afterwards. Materialize just keeps the 3 band rows in memory so the loop doesn't re-read the table."
        />
      </Deep>

      <h2>The classic trap: filtering a LEFT JOIN in WHERE</h2>
      <p>
        HR now asks: <em>list every department, with its employees earning over 1 lakh (show the department even if it has
        none)</em>. The natural first attempt puts the salary test in WHERE. Step through what happens.
      </p>
      <Stepper code="onwhere" after={<Code id="onwhere" file="rich_by_dept.sql" code={ON_WHERE} />}>
        <Step line="2-4" caption={<><b>departments LEFT JOIN employees</b> runs first: 7 rows, Legal padded with NULLs. So far, so good.</>}>
          <Rows title="after the LEFT JOIN" head={["dept", "e.name", "e.salary"]} rows={LEFT_WITH_SAL} />
        </Step>
        <Step line={5} caption={<><b>WHERE e.salary &gt; 100000</b> runs <em>after</em> the join, on every row. Kabir, Zoya and Dev fail. Legal's padded row has salary NULL, so <code>NULL &gt; 100000</code> is unknown and it is dropped too.</>}>
          <Rows title="WHERE filters the joined rows" head={["dept", "e.name", "e.salary"]} rows={LEFT_WITH_SAL} dim={[4, 5, 6, 7]} />
        </Step>
        <Step line={5} caption={<>Result: 3 rows, only Engineering. Sales, HR and Legal are gone. The LEFT JOIN has quietly become an <b>INNER JOIN</b>: a WHERE test on a right-side column throws away exactly the NULL-padded rows the LEFT JOIN added.</>}>
          <Rows title="result: 3 rows" head={["dept", "name"]} rows={[["Engineering", "Asha"], ["Engineering", "Ravi"], ["Engineering", "Meera"]]} />
        </Step>
        <Step line={4} caption={<><b>The fix</b>: move the test into ON (<code>ON e.dept_id = d.id AND e.salary &gt; 100000</code>). Now it decides which employees <em>match</em> a department. Sales, HR and Legal match nobody, so the LEFT JOIN keeps them with NULL.</>}>
          <Rows title="test inside ON: 6 rows" head={["dept", "name"]} rows={[["Engineering", "Asha"], ["Engineering", "Ravi"], ["Engineering", "Meera"], ["Sales", null], ["HR", null], ["Legal", null]]} hl={[4, 5, 6]} />
        </Step>
      </Stepper>
      <Compare>
        <Side kind="bad" title="Test in WHERE: 3 rows">
          <Code
            id="where3"
            file="psql"
            code={`SELECT d.name AS dept, e.name
FROM departments d
LEFT JOIN employees e
  ON e.dept_id = d.id
WHERE e.salary > 100000
ORDER BY d.id, e.id;`}
            output={`    dept     | name
-------------+-------
 Engineering | Asha
 Engineering | Ravi
 Engineering | Meera`}
          />
        </Side>
        <Side kind="good" title="Test in ON: 6 rows">
          <Code
            id="on6"
            file="psql"
            code={`SELECT d.name AS dept, e.name
FROM departments d
LEFT JOIN employees e
  ON e.dept_id = d.id
 AND e.salary > 100000
ORDER BY d.id, e.id;`}
            output={`    dept     | name
-------------+-------
 Engineering | Asha
 Engineering | Ravi
 Engineering | Meera
 Sales       |
 HR          |
 Legal       |`}
          />
        </Side>
      </Compare>
      <Callout kind="rule" title="The rule">
        <p>
          For an <strong>INNER</strong> join, ON and WHERE give the same rows; put join keys in ON and filters in WHERE for
          readability. For a <strong>LEFT</strong> join they differ: a condition on the <em>right</em> table belongs in ON
          (it limits what matches); a condition on the <em>left</em> table belongs in WHERE (it limits which left rows you
          want). The one right-table test that belongs in WHERE is <code>IS NULL</code>, for an anti-join.
        </p>
      </Callout>

      <h2>Chaining joins</h2>
      <p>
        Real queries join three or more tables. Each join takes the result so far as its left side. Here every employee
        gets a team name and a manager name, and both joins are LEFT so nobody is lost:
      </p>
      <Code
        id="chain"
        file="psql"
        code={`SELECT e.name, d.name AS dept, m.name AS manager
FROM employees e
LEFT JOIN departments d ON d.id = e.dept_id
LEFT JOIN employees  m ON m.id = e.manager_id
ORDER BY e.id;`}
        output={` name  |    dept     | manager
-------+-------------+---------
 Asha  | Engineering |
 Ravi  | Engineering | Asha
 Meera | Engineering | Asha
 Kabir | Sales       | Asha
 Zoya  | Sales       | Kabir
 Dev   | HR          | Asha
 Nina  |             | Asha`}
        note="7 rows. Nina keeps her manager, Asha keeps her department."
      />

      <Table
        head={["Join", "Rows here", "Keeps unmatched", "Typical use"]}
        rows={[
          ["INNER JOIN", "6", "neither side", "facts that must exist on both sides"],
          ["LEFT JOIN", "7", "left (Nina)", "everything from A, details from B if any; anti-join"],
          ["RIGHT JOIN", "7", "right (Legal)", "same as LEFT with tables swapped"],
          ["FULL OUTER JOIN", "8", "both", "reconcile two lists: what is only in A, only in B"],
          ["CROSS JOIN", "28", "n/a (no ON)", "all combinations, calendars, zero-filled grids"],
          ["self-join", "6 / 7", "depends on INNER / LEFT", "hierarchies, comparing rows of one table"],
        ]}
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="NATURAL JOIN looks so convenient" tag="NATURAL" code={`SELECT count(*)
FROM employees NATURAL JOIN departments;`} output={` count
-------
     0`}>
        <p>
          NATURAL JOIN joins on <em>every</em> column the two tables share by name. Both have <code>id</code> and{" "}
          <code>name</code>, so it tests <code>employees.id = departments.id AND employees.name = departments.name</code>.
          No person is called "Engineering", so 0 rows. Never use NATURAL JOIN in real code: adding a column can silently
          change every query.
        </p>
      </Trap>
      <Trap n={2} title="USING the wrong column" tag="USING" code={`SELECT e.name, d.name AS dept
FROM employees e
JOIN departments d USING (id)
ORDER BY e.id;`} output={` name  |    dept
-------+-------------
 Asha  | Engineering
 Ravi  | Sales
 Meera | HR
 Kabir | Legal`}>
        <p>
          <code>USING (id)</code> means <code>e.id = d.id</code>: employee 2 is paired with department 2. It runs fine and
          is completely wrong. <code>USING (col)</code> only fits when both tables name the join key the same, for example{" "}
          <code>dept_id</code> on both sides. Here the correct ON is <code>e.dept_id = d.id</code>.
        </p>
      </Trap>
      <Trap n={3} title="A LEFT JOIN followed by an INNER JOIN" tag="chain" code={`SELECT e.name, d.name AS dept, m.name AS manager
FROM employees e
LEFT JOIN departments d ON d.id = e.dept_id
JOIN employees m ON m.id = e.manager_id
ORDER BY e.id;`} output={` name  |    dept     | manager
-------+-------------+---------
 Ravi  | Engineering | Asha
 Meera | Engineering | Asha
 Kabir | Sales       | Asha
 Zoya  | Sales       | Kabir
 Dev   | HR          | Asha
 Nina  |             | Asha`}>
        <p>
          6 rows: Asha is gone. Nina survived the first (LEFT) join, but the second join is INNER, and Asha has no manager
          to match. Any INNER JOIN later in the chain can drop rows an earlier LEFT JOIN protected. Keep the chain LEFT all
          the way, or think hard about each one.
        </p>
      </Trap>
      <Trap n={4} title="The 'fix' with OR IS NULL" tag="ON vs WHERE" code={`SELECT d.name AS dept, e.name
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
WHERE e.salary > 100000 OR e.id IS NULL
ORDER BY d.id, e.id;`} output={`    dept     | name
-------------+-------
 Engineering | Asha
 Engineering | Ravi
 Engineering | Meera
 Legal       |`}>
        <p>
          4 rows. Legal comes back (its padded row has <code>e.id</code> NULL) but Sales and HR are still missing: they had
          employees, just not rich ones, so they have no padded row to rescue. The only correct version puts{" "}
          <code>e.salary &gt; 100000</code> in ON.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is the difference between INNER JOIN and LEFT JOIN?">
        <p>
          <strong>Definition:</strong> INNER JOIN returns only pairs of rows where the ON condition is true. LEFT JOIN returns
          those pairs plus every left row that matched nothing, padded with NULLs.
        </p>
        <p>
          <strong>Mechanism:</strong> logically both test ON for every pair; LEFT JOIN then adds back each unmatched left row
          once. On our data INNER gives 6 rows, <code>employees LEFT JOIN departments</code> gives 7 (Nina with NULL dept).
        </p>
        <p>
          <strong>Trade-off:</strong> LEFT JOIN protects you from losing rows with missing data, but you must handle the NULLs
          it produces (COALESCE, COUNT(col) instead of COUNT(*)), and a WHERE filter on the right table turns it back into an
          inner join.
        </p>
        <p>
          <strong>Real system:</strong> "orders with their customer" is an INNER join if every order must have a customer;
          "customers with their latest order, including customers who never ordered" is a LEFT join.
        </p>
      </QA>
      <QA level="basic" q="How do you find rows in A that have no match in B?">
        <p>
          <strong>Definition:</strong> that is an anti-join.
        </p>
        <p>
          <strong>Mechanism:</strong> <code>A LEFT JOIN B ON … WHERE B.pk IS NULL</code> keeps only the padded rows; or{" "}
          <code>WHERE NOT EXISTS (SELECT 1 FROM B WHERE B.fk = A.id)</code>, a subquery form you'll learn in SQL-2. On our
          data both return Legal.
        </p>
        <p>
          <strong>Trade-off:</strong> test a column that is never NULL in a real match (the primary key). Avoid{" "}
          <code>NOT IN (subquery)</code>: if the subquery returns a NULL it returns nothing at all (the{" "}
          <a href="#/sql/nulls-subqueries">NULLs and subqueries lesson</a> shows why).
        </p>
        <p>
          <strong>Real system:</strong> both return the same rows, but NOT EXISTS says "has no match" directly, and the
          database can stop looking at a department's employees as soon as it finds one. You can see how Postgres runs each
          version with a tool called EXPLAIN:{" "}
          <Later href="#/dbms/explain" lesson="Reading EXPLAIN">EXPLAIN (it prints the database's step-by-step plan)</Later>.
          LeetCode 183 (Customers Who Never Order) is exactly this.
        </p>
        <Deep title="What the PostgreSQL 18 plan says">
          <p>
            Our NOT EXISTS version plans as a "Hash Right Anti Join" (it stops at the first match), while the LEFT JOIN
            version plans as a hash join followed by <code>Filter: (e.id IS NULL)</code>.
          </p>
        </Deep>
      </QA>
      <QA level="mid" q="Does a filter go in ON or in WHERE?">
        <p>
          <strong>Definition:</strong> ON decides which rows <em>match</em>; WHERE decides which rows of the joined result{" "}
          <em>survive</em>.
        </p>
        <p>
          <strong>Mechanism:</strong> for INNER JOIN the two are equivalent. For LEFT JOIN, WHERE runs after the NULL padding,
          so <code>WHERE e.salary &gt; 100000</code> deletes the padded rows (3 rows on our data), while the same test in ON keeps
          every department (6 rows).
        </p>
        <p>
          <strong>Trade-off:</strong> right-table conditions in ON, left-table conditions in WHERE. The exception is{" "}
          <code>WHERE right.pk IS NULL</code>, which is how you ask for the unmatched rows on purpose.
        </p>
        <p>
          <strong>Real system:</strong> ORMs hit this too: adding a filter on a joined relation in Hibernate or Django often
          generates a WHERE and silently converts an outer join into an inner one.
        </p>
      </QA>
      <QA level="mid" q="How many rows can a join return?">
        <p>
          <strong>Definition:</strong> anywhere from 0 to |A| × |B|.
        </p>
        <p>
          <strong>Mechanism:</strong> for each key value, the inner join produces (rows with that key in A) × (rows with that
          key in B). NULL keys never match. A LEFT JOIN adds one row per unmatched left row. Our <code>dept_id</code>{" "}
          self-join: 3×3 + 2×2 + 1×1 = 14.
        </p>
        <p>
          <strong>Trade-off:</strong> joining on a non-unique column multiplies rows, which then inflates SUM and COUNT.
          Always ask "is the join key unique on at least one side?"
        </p>
        <p>
          <strong>Real system:</strong> joining orders to order_items and to payments in the same query is the classic
          "fan-out" bug: an order with 3 items and 2 payments shows 6 rows and its total is counted 6 times.
        </p>
      </QA>
      <QA level="adv" q="How does a database actually execute a join?">
        <p>
          <strong>Definition:</strong> the planner picks a physical algorithm; the 28-pair grid is only the logical meaning.
        </p>
        <p>
          <strong>Mechanism:</strong> <em>nested loop</em> (for each outer row, look up matches, ideally through an index),{" "}
          <em>hash join</em> (build a hash table on the smaller side, probe it with the other: O(n + m), equality only),{" "}
          <em>merge join</em> (sort both sides on the key, walk them together; great if already sorted by an index).
        </p>
        <p>
          <strong>Trade-off:</strong> nested loop wins for few outer rows with an index; hash join for big unsorted equality
          joins (needs memory, <code>work_mem</code> in Postgres); merge join for big inputs already sorted on the key. In
          Postgres both hash and merge joins need an <code>=</code> condition. A join with only range conditions runs as a
          nested loop, ideally probing an index on the inner side; a mixed condition (<code>=</code> plus a range) can still
          hash on the <code>=</code> part and check the range as a filter.
        </p>
        <p>
          <strong>Real system:</strong> our inner join on PostgreSQL 18 (after <code>ANALYZE</code>) plans as a hash join:
        </p>
        <Code
          id="explain"
          file="psql"
          code={`EXPLAIN (COSTS OFF)
SELECT e.name, d.name AS dept
FROM employees e
JOIN departments d ON e.dept_id = d.id;`}
          output={`              QUERY PLAN
---------------------------------------
 Hash Join
   Hash Cond: (e.dept_id = d.id)
   ->  Seq Scan on employees e
   ->  Hash
         ->  Seq Scan on departments d`}
          note="Plan shape on PG18 with fresh statistics; with other data sizes the planner may choose differently. DB-2 teaches reading plans."
        />
      </QA>

      <h2>Write it yourself</h2>
      <p>Write each query first, predict how many rows it returns, then open the solution.</p>
      <Exercise
        hint={<>Which join keeps an employee who has no department? Then replace the NULL.</>}
        solution={
          <Code id="jex1" file="psql" code={`SELECT e.name, COALESCE(d.name, 'no team') AS team
FROM employees e
LEFT JOIN departments d ON d.id = e.dept_id
ORDER BY e.id;`} output={` name  |    team
-------+-------------
 Asha  | Engineering
 Ravi  | Engineering
 Meera | Engineering
 Kabir | Sales
 Zoya  | Sales
 Dev   | HR
 Nina  | no team`} />
        }
      >
        <p>Every employee with their team's name; Nina must appear, with the team shown as "no team".</p>
      </Exercise>
      <Exercise
        hint={<>LEFT JOIN from departments, then keep only the rows where the employee side is padded.</>}
        solution={
          <Code id="jex2" file="psql" code={`SELECT d.name
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
WHERE e.id IS NULL;`} output={` name
-------
 Legal`} />
        }
      >
        <p>Departments that have nobody in them.</p>
      </Exercise>
      <Exercise
        hint={<>Self-join: <code>e</code> is the employee, <code>m</code> the manager. Compare their dept_id values. What happens to Nina?</>}
        solution={
          <>
            <Code id="jex3" file="psql" code={`SELECT e.name AS employee, m.name AS manager
FROM employees e
JOIN employees m ON m.id = e.manager_id
WHERE e.dept_id <> m.dept_id
ORDER BY e.id;`} output={` employee | manager
----------+---------
 Kabir    | Asha
 Dev      | Asha`} />
            <p>
              Nina reports to Asha and has no team, but <code>NULL &lt;&gt; 1</code> is unknown, so she is dropped. Whether
              she should count is a question to ask the interviewer.
            </p>
          </>
        }
      >
        <p>Employees whose manager works in a different department, with the manager's name.</p>
      </Exercise>
      <Exercise
        hint={<>Filter on the department <em>name</em>, which lives in the other table.</>}
        solution={
          <Code id="jex4" file="psql" code={`SELECT d.name AS team, e.name
FROM employees e
JOIN departments d ON d.id = e.dept_id
WHERE d.name IN ('Sales', 'HR')
ORDER BY d.name, e.name;`} output={` team  | name
-------+-------
 HR    | Dev
 Sales | Kabir
 Sales | Zoya`} />
        }
      >
        <p>Everyone in Sales or HR, picking the teams by name (not by id), sorted by team then name.</p>
      </Exercise>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          Solve the four "Write it" exercises above without opening the solutions, and answer "Predict the output" before
          revealing each result. That finishes the lesson.
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): 1.{" "}
          <a href="https://mystery.knightlab.com">SQL Murder Mystery</a>: solve it; it needs several joins and is the
          roadmap's "day 1 win". 2. <a href="https://sqlbolt.com">SQLBolt</a> lessons 6 (multi-table queries with JOINs) and 7
          (OUTER JOINs). 3. Install the <a href="https://pgexercises.com">pgexercises</a> clubdata database locally (steps
          below) and run <code>SELECT count(*) FROM cd.bookings;</code>. 4. pgexercises "Joins and Subqueries" #1–6 now, in
          your local psql, before checking the answer on the site. (#5 and #6 print full names with{" "}
          <code>firstname || ' ' || surname</code>: <code>||</code> glues strings together.) #7–8 need subqueries: do them
          after the <a href="#/sql/nulls-subqueries">NULLs and subqueries lesson</a>.
        </p>
      </Callout>
      <OSTabs
        title="Optional: install the pgexercises database (clubdata)"
        mac={
          <Code id="pgx-mac" file="terminal" code={`curl -O https://pgexercises.com/dbfiles/clubdata.sql
psql -d postgres -q -f clubdata.sql     # creates a database called exercises
psql -d exercises -c "SELECT count(*) FROM cd.bookings;"`} />
        }
        windows={
          <>
            <Code id="pgx-win" file="terminal (PowerShell)" code={`curl.exe -O https://pgexercises.com/dbfiles/clubdata.sql
psql -U postgres -d postgres -q -f clubdata.sql
psql -U postgres -d exercises -c "SELECT count(*) FROM cd.bookings;"`} />
            <p>
              Type <code>curl.exe</code>, not <code>curl</code>: in PowerShell plain <code>curl</code> is a different
              command. Or download the file in your browser and run psql from your Downloads folder.
            </p>
          </>
        }
        linux={
          <Code id="pgx-linux" file="terminal" code={`wget https://pgexercises.com/dbfiles/clubdata.sql
psql -d postgres -q -f clubdata.sql     # creates a database called exercises
psql -d exercises -c "SELECT count(*) FROM cd.bookings;"`} />
        }
      />
      <p>
        The last command should print one count. Later, connect with <code>psql -d exercises</code> (add{" "}
        <code>-U postgres</code> on Windows). Can't install anything right now? Every pgexercises question also runs in the
        browser on <a href="https://pgexercises.com">pgexercises.com</a>; do them there instead.
      </p>

      <Recap
        items={[
          <>Data is split across tables so each fact is stored once; JOIN puts it back together at read time.</>,
          <>INNER keeps matches only (6); LEFT keeps every left row (7, Nina with NULL); FULL keeps both sides (8); CROSS pairs everything (28).</>,
          <>NULL never matches anything in ON, not even another NULL.</>,
          <>A self-join is one table under two aliases: employee <code>e</code>, manager <code>m</code>. Use LEFT to keep Asha.</>,
          <>On a LEFT JOIN, a right-table filter in WHERE turns it into an inner join. Put it in ON. <code>WHERE right.pk IS NULL</code> is the anti-join.</>,
          <>Alias every table, prefix every column; avoid NATURAL JOIN and check what USING really compares.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Without running them, you can say how many rows INNER, LEFT, RIGHT, FULL and CROSS joins of employees and departments return, and name the extra rows.</>,
          <>You can write "employee, team name, manager name" for all 7 people from memory.</>,
          <>You can explain, with the Legal example, why a right-table filter in WHERE breaks a LEFT JOIN, and fix it.</>,
          <>You solved this lesson's four "Write it" exercises without opening the solutions.</>,
          <>You predicted every "Predict the output" answer on this page before revealing it.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson: GROUP BY & HAVING                                           */
/* ------------------------------------------------------------------ */

const GROUP_MAIN = `SELECT dept_id, COUNT(*) AS people, SUM(salary) AS payroll  -- 5
FROM employees                                             -- 1
WHERE hired_on >= '2020-01-01'                             -- 2
GROUP BY dept_id                                           -- 3
HAVING COUNT(*) >= 2                                       -- 4
ORDER BY payroll DESC                                      -- 6
LIMIT 1;                                                   -- 7`;

const G_ALL = EMP_ROWS.map((r) => [r[1], r[2], r[4], r[5]]);
// Rows that pass WHERE, sorted into their dept_id buckets.
const BUCKETS = [
  [1, "Ravi", 120000],
  [1, "Meera", 120000],
  [2, "Kabir", 90000],
  [2, "Zoya", 70000],
  [3, "Dev", 65000],
  [null, "Nina", null],
];
const PER_BUCKET = [
  [1, 2, 240000],
  [2, 2, 160000],
  [3, 1, 65000],
  [null, 1, null],
];

function GroupByBody() {
  return (
    <>
      <Scenario
        title="The finance team wants totals, not lists"
        cast={[
          ["employees", "the same 7 rows; now we squash them into one row per team"],
          ["Nina", "salary NULL and dept NULL: how do COUNT, SUM and AVG treat her?"],
          ["Legal", "no employees: should show 0 in a headcount, and doesn't by default"],
          ["Ravi & Meera", "same salary: COUNT(DISTINCT salary) counts them once"],
        ]}
      >
        <p>
          Finance doesn't want 7 rows; it wants <em>one number per team</em>: headcount, payroll, highest salary. It also
          wants "only teams with at least two people" and "every team, including empty ones". That is{" "}
          <strong>aggregation</strong>: <code>GROUP BY</code> puts rows into buckets, aggregate functions boil each bucket
          down to one value, and <code>HAVING</code> filters the buckets.
        </p>
      </Scenario>

      <h2>Aggregate functions, and what they do with NULL</h2>
      <p>
        An <strong>aggregate</strong> takes many rows and returns one value. Without GROUP BY, the whole table is one bucket:
      </p>
      <Code
        id="aggs"
        file="psql"
        code={`SELECT COUNT(*)      AS rows,
       COUNT(salary) AS with_salary,
       SUM(salary)   AS total,
       AVG(salary)   AS average,
       MIN(salary)   AS lowest,
       MAX(salary)   AS highest
FROM employees;`}
        output={` rows | with_salary | total  |       average       | lowest | highest
------+-------------+--------+---------------------+--------+---------
    7 |           6 | 615000 | 102500.000000000000 |  65000 |  150000`}
      />
      <Points>
        <li>
          <code>COUNT(*)</code> counts <strong>rows</strong>: 7. It never looks at values, so NULLs count.
        </li>
        <li>
          <code>COUNT(salary)</code> counts rows where salary is <strong>not NULL</strong>: 6 (Nina skipped).
        </li>
        <li>
          <code>SUM</code>, <code>AVG</code>, <code>MIN</code>, <code>MAX</code> <strong>ignore NULLs</strong>. So{" "}
          <code>AVG(salary)</code> is 615000 / 6 = 102500, not 615000 / 7.
        </li>
      </Points>
      <Code
        id="avgnull"
        file="psql"
        code={`SELECT AVG(salary)              AS avg_known,
       AVG(COALESCE(salary, 0)) AS avg_as_zero,
       SUM(salary) / COUNT(*)   AS int_div
FROM employees;`}
        output={`      avg_known      |    avg_as_zero     | int_div
---------------------+--------------------+---------
 102500.000000000000 | 87857.142857142857 |   87857`}
        note="Which average is 'right' is a business question: is Nina's salary unknown (skip her) or zero (count her)? The third column also shows int / int dropping the decimals."
      />
      <Flow
        caption={<>What each aggregate sees when it reads the salary column, Nina included.</>}
        chart={`flowchart LR
  V["salary column<br/>150000, 120000, 120000,<br/>90000, 70000, 65000, NULL"] --> C1["COUNT(*)<br/>counts rows → 7"]
  V --> C2["COUNT(salary)<br/>skips NULL → 6"]
  V --> S["SUM(salary)<br/>skips NULL → 615000"]
  V --> A["AVG(salary)<br/>615000 / 6 → 102500"]
  V --> CD["COUNT(DISTINCT salary)<br/>skips NULL, 120000 once → 5"]`}
      />
      <Callout kind="trap" title="Trap: aggregates over zero rows">
        <p>
          <code>SELECT COUNT(*), SUM(salary), MAX(salary) FROM employees WHERE dept_id = 4</code> (Legal) returns one row:{" "}
          <code>0</code>, NULL, NULL. COUNT of nothing is 0; SUM and MAX of nothing are NULL, not 0. Wrap with{" "}
          <code>COALESCE(SUM(salary), 0)</code> when a report must show 0.
        </p>
      </Callout>

      <h2>GROUP BY: rows → buckets → one row per bucket</h2>
      <p>
        <code>GROUP BY dept_id</code> puts rows with the same <code>dept_id</code> into the same bucket. Every aggregate then
        runs once <em>per bucket</em>, and each bucket becomes one output row. All NULL keys share one bucket, so Nina gets a
        bucket of her own.
      </p>
      <Code
        id="groupby"
        file="psql"
        code={`SELECT dept_id,
       COUNT(*)    AS people,
       SUM(salary) AS payroll,
       MAX(salary) AS top
FROM employees
GROUP BY dept_id
ORDER BY dept_id;`}
        output={` dept_id | people | payroll |  top
---------+--------+---------+--------
       1 |      3 |  390000 | 150000
       2 |      2 |  160000 |  90000
       3 |      1 |   65000 |  65000
         |      1 |         |`}
        note="Nina's bucket: one person, payroll NULL (her only salary is NULL). Legal is absent: no employee row has dept_id 4, so there is no bucket for it."
      />
      <h3>Grouping by several columns, or by an expression</h3>
      <p>
        <code>GROUP BY a, b</code> makes one bucket per <em>combination</em> of values. You can also group by an expression,
        here the hire year. <code>EXTRACT(YEAR FROM hired_on)</code> pulls the year out of a date; it returns a decimal
        (2020 shows as <code>2020</code> but has type numeric), so <code>::int</code> converts it to a whole number. Postgres
        lets GROUP BY use a SELECT alias (<code>yr</code>), which is an extension: the standard (and many engines) want the
        expression repeated.
      </p>
      <Code
        id="multigroup"
        file="psql"
        code={`SELECT EXTRACT(YEAR FROM hired_on)::int AS yr, dept_id, COUNT(*) AS hires
FROM employees
GROUP BY yr, dept_id
ORDER BY yr, dept_id;`}
        output={`  yr  | dept_id | hires
------+---------+-------
 2019 |       1 |     1
 2020 |       1 |     1
 2020 |       2 |     1
 2021 |       1 |     1
 2022 |       2 |     1
 2023 |       3 |     1
 2024 |         |     1`}
        note="2020 has two buckets: (2020, Engineering) for Ravi and (2020, Sales) for Kabir."
      />

      <h2>The full logical order, one query</h2>
      <p>
        Finance's real question: <em>among people hired since 2020, which team with at least 2 such hires has the biggest
        payroll?</em> This query uses every clause. The comments give the order the database logically runs them in. Step
        through it and watch 7 rows become 1.
      </p>
      <Stepper code="gmain" after={<Code id="gmain" file="biggest_new_team.sql" code={GROUP_MAIN} />}>
        <Step line={2} caption={<><b>1 · FROM employees</b>: all 7 rows.</>}>
          <Rows title="after FROM" head={["name", "dept_id", "salary", "hired_on"]} rows={G_ALL} />
        </Step>
        <Step line={3} caption={<><b>2 · WHERE hired_on &gt;= '2020-01-01'</b> tests each row, one at a time. Only Asha (hired 2019) fails. WHERE can't use COUNT or SUM: buckets don't exist yet.</>}>
          <Rows title="after WHERE" head={["name", "dept_id", "salary", "hired_on"]} rows={G_ALL} dim={[1]} />
        </Step>
        <Step line={4} caption={<><b>3 · GROUP BY dept_id</b> sorts the 6 survivors into 4 buckets: 1 = Ravi, Meera; 2 = Kabir, Zoya; 3 = Dev; NULL = Nina.</>}>
          <Rows title="buckets" head={["bucket (dept_id)", "name", "salary"]} rows={BUCKETS} hl={[1, 2, 5]} note="Highlighting alternates bucket by bucket." />
        </Step>
        <Step line={5} caption={<><b>4 · HAVING COUNT(*) &gt;= 2</b> tests each <em>bucket</em>. HR (1 person) and Nina's bucket (1 person) fail.</>}>
          <Rows title="HAVING filters buckets" head={["dept_id", "COUNT(*)", "SUM(salary)"]} rows={PER_BUCKET} dim={[3, 4]} />
        </Step>
        <Step line={1} caption={<><b>5 · SELECT</b> builds one output row per surviving bucket and names the columns <code>people</code> and <code>payroll</code>. Aliases exist only from here on.</>}>
          <Rows title="after SELECT" head={["dept_id", "people", "payroll"]} rows={[[1, 2, 240000], [2, 2, 160000]]} />
        </Step>
        <Step line={6} caption={<><b>6 · ORDER BY payroll DESC</b>: ORDER BY runs after SELECT, so it may use the alias.</>}>
          <Rows title="after ORDER BY" head={["dept_id", "people", "payroll"]} rows={[[1, 2, 240000], [2, 2, 160000]]} />
        </Step>
        <Step line={7} caption={<><b>7 · LIMIT 1</b>: keep the first row. Engineering (dept 1) wins with 240000 from Ravi and Meera.</>}>
          <Rows title="result" head={["dept_id", "people", "payroll"]} rows={[[1, 2, 240000], [2, 2, 160000]]} hl={[1]} dim={[2]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>The full logical order to recite in interviews, with what each step did to our rows. Our query uses 7 of the 9 steps: window functions (the <a href="#/sql/ranking">ranking lesson</a>) and DISTINCT also slot in after HAVING. Row-level filters happen before grouping; group-level filters after.</>}
        chart={`flowchart LR
  F["FROM<br/>7 rows"] --> W["WHERE<br/>6 rows<br/>(row test)"]
  W --> G["GROUP BY<br/>4 buckets"]
  G --> H["HAVING<br/>2 buckets<br/>(bucket test)"]
  H --> WF["window functions<br/>(none here)"]
  WF --> S["SELECT<br/>aliases born"]
  S --> DI["DISTINCT<br/>(none here)"]
  DI --> O["ORDER BY"]
  O --> L["LIMIT<br/>1 row"]`}
      />

      <h2>WHERE vs HAVING</h2>
      <p>
        <strong>WHERE</strong> filters <em>rows</em> before grouping, so it can only see one row's columns.{" "}
        <strong>HAVING</strong> filters <em>buckets</em> after grouping, so it can use aggregates. Same words, very different
        questions:
      </p>
      <Compare>
        <Side title="WHERE: count only the well-paid">
          <Code
            id="wh"
            file="psql"
            code={`SELECT dept_id, COUNT(*) AS people
FROM employees
WHERE salary > 80000
GROUP BY dept_id
ORDER BY dept_id;`}
            output={` dept_id | people
---------+--------
       1 |      3
       2 |      1`}
            note="Per team, how many people earn over 80000? Zoya and Dev are removed before counting."
          />
        </Side>
        <Side title="HAVING: keep teams with a high average">
          <Code
            id="hv"
            file="psql"
            code={`SELECT dept_id, AVG(salary)::int AS avg_salary
FROM employees
GROUP BY dept_id
HAVING AVG(salary) > 80000
ORDER BY dept_id;`}
            output={` dept_id | avg_salary
---------+------------
       1 |     130000`}
            note="Which teams average over 80000? Sales averages exactly 80000, so it fails; Nina's bucket averages NULL."
          />
        </Side>
      </Compare>
      <Code
        id="whereagg"
        file="psql"
        code={`SELECT dept_id, COUNT(*)
FROM employees
WHERE COUNT(*) > 1
GROUP BY dept_id;`}
        output={`ERROR:  aggregate functions are not allowed in WHERE
LINE 3: WHERE COUNT(*) > 1
              ^`}
        outputKind="compile"
      />
      <Flow
        caption={<>Which clause does a filter belong in? Ask what it tests.</>}
        chart={`flowchart TD
  Q{"Does the test use<br/>COUNT / SUM / AVG / MIN / MAX?"}
  Q -- "no: one row's columns<br/>salary > 80000" --> W["WHERE<br/>runs before GROUP BY,<br/>also makes grouping cheaper"]
  Q -- "yes: a whole bucket<br/>COUNT(*) >= 2" --> H["HAVING<br/>runs after GROUP BY"]`}
      />
      <Callout kind="tip" title="Put row filters in WHERE even when HAVING would work">
        <p>
          <code>HAVING dept_id &lt;&gt; 3</code> works, but it groups HR first and throws the bucket away afterwards. In WHERE
          the rows are dropped before any grouping work is done. Same answer, less work, and the intent is clearer.
        </p>
      </Callout>

      <h2>"must appear in the GROUP BY clause"</h2>
      <p>
        After grouping, each output row stands for a whole bucket. A plain column like <code>name</code> has several values
        per bucket (Asha, Ravi, Meera), so which one should the database print? It refuses to guess:
      </p>
      <Code
        id="badgroup"
        file="psql"
        code={`SELECT dept_id, name, COUNT(*)
FROM employees
GROUP BY dept_id;`}
        output={`ERROR:  column "employees.name" must appear in the GROUP BY clause or be used in an aggregate function
LINE 1: SELECT dept_id, name, COUNT(*)
                        ^`}
        outputKind="compile"
      />
      <p>
        The rule: every column in SELECT is either <strong>in GROUP BY</strong> or <strong>inside an aggregate</strong>. If
        you want the names, aggregate them: <code>string_agg(col, ', ')</code> glues a bucket's values into one
        comma-separated string (its <code>ORDER BY</code> sorts them first).
      </p>
      <Code
        id="stringagg"
        file="psql"
        code={`SELECT d.name AS dept,
       COUNT(*) AS people,
       string_agg(e.name, ', ' ORDER BY e.name) AS who
FROM employees e
JOIN departments d ON d.id = e.dept_id
GROUP BY d.name
ORDER BY people DESC;`}
        output={`    dept     | people |        who
-------------+--------+-------------------
 Engineering |      3 | Asha, Meera, Ravi
 Sales       |      2 | Kabir, Zoya
 HR          |      1 | Dev`}
      />
      <Deep title="Grouping by a primary key (functional dependency)">
        <p>
          PostgreSQL knows that if you <code>GROUP BY d.id</code> (the primary key), every other column of <code>d</code> has
          one value per bucket, so <code>SELECT d.id, d.name, COUNT(*) … GROUP BY d.id</code> is allowed. This is called{" "}
          <em>functional dependency</em>. MySQL 8's default <code>ONLY_FULL_GROUP_BY</code> mode does the same check (per the
          MySQL 8 manual); with that mode switched off, old MySQL silently returned an arbitrary name per bucket.
        </p>
      </Deep>

      <h2>COUNT(DISTINCT …)</h2>
      <Code
        id="distinct"
        file="psql"
        code={`SELECT COUNT(salary)           AS salaries,
       COUNT(DISTINCT salary)  AS different_salaries,
       COUNT(DISTINCT dept_id) AS teams_used
FROM employees;`}
        output={` salaries | different_salaries | teams_used
----------+--------------------+------------
        6 |                  5 |          3`}
        note="Ravi and Meera share 120000, so 6 salaries but 5 different values. DISTINCT also skips NULL: Nina's dept doesn't count as a team."
      />

      <h2>Grouping a LEFT JOIN: Legal must show 0</h2>
      <p>
        Finance wants headcount for <em>every</em> department, empty ones included. You know from the <a href="#/sql/joins">joins lesson</a> that{" "}
        <code>departments LEFT JOIN employees</code> keeps Legal as one padded row. Now count:
      </p>
      <Code
        id="legal"
        file="psql"
        code={`SELECT d.name AS dept,
       COUNT(*)    AS wrong,
       COUNT(e.id) AS correct
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
GROUP BY d.id, d.name
ORDER BY d.id;`}
        hl="2-3"
        output={`    dept     | wrong | correct
-------------+-------+---------
 Engineering |     3 |       3
 Sales       |     2 |       2
 HR          |     1 |       1
 Legal       |     1 |       0`}
      />
      <Flow
        caption={<>Why Legal shows 1 with <code>COUNT(*)</code>: the LEFT JOIN made one padded row for it, and COUNT(*) counts rows. COUNT(e.id) counts non-NULL employee ids, and the padded row has none.</>}
        chart={`flowchart LR
  LJ["departments LEFT JOIN employees<br/>Legal → 1 padded row<br/>(e.id NULL, e.name NULL)"] --> B["bucket 'Legal'<br/>1 row"]
  B --> C1["COUNT(*)<br/>1 row → 1  ✗"]
  B --> C2["COUNT(e.id)<br/>0 non-NULL ids → 0  ✓"]`}
      />
      <Callout kind="trap" title="Same trap with SUM">
        <p>
          <code>SUM(e.salary)</code> for Legal is NULL, not 0 (there is nothing to add). Write{" "}
          <code>COALESCE(SUM(e.salary), 0)</code> for a payroll report.
        </p>
      </Callout>

      <Deep title="Optional: conditional counts (FILTER) and subtotals (ROLLUP)">
      <h3>Conditional counts: FILTER and SUM(CASE)</h3>
      <p>
        "Per team: total people and how many earn at least 1 lakh" needs two different counts in one pass. Postgres has{" "}
        <code>FILTER</code>; the portable version is <code>SUM(CASE …)</code>. (This is pattern 1, conditional aggregation, of the{" "}
        <a href="#/sql/patterns-shape">shaping patterns</a>.)
      </p>
      <Code
        id="filter"
        file="psql"
        code={`SELECT dept_id,
       COUNT(*) AS people,
       COUNT(*) FILTER (WHERE salary >= 100000) AS seniors,
       SUM(CASE WHEN salary >= 100000 THEN 1 ELSE 0 END) AS seniors_case
FROM employees
GROUP BY dept_id
ORDER BY dept_id;`}
        output={` dept_id | people | seniors | seniors_case
---------+--------+---------+--------------
       1 |      3 |       3 |            3
       2 |      2 |       0 |            0
       3 |      1 |       0 |            0
         |      1 |       0 |            0`}
      />

      <h3>Subtotals and a grand total: ROLLUP</h3>
      <p>
        Finance also wants a "Total" line under the per-team rows. <code>GROUP BY ROLLUP (dept_id)</code> produces the normal
        buckets <em>plus</em> one extra row that groups everything. In that extra row, <code>dept_id</code> is NULL because it
        stands for "all departments". <code>GROUPING(dept_id)</code> returns 1 on such a summary row and 0 on normal rows.
      </p>
      <Code
        id="rollup"
        file="psql"
        code={`SELECT dept_id,
       COUNT(*)    AS people,
       SUM(salary) AS payroll,
       GROUPING(dept_id) AS is_total
FROM employees
GROUP BY ROLLUP (dept_id)
ORDER BY is_total, dept_id;`}
        hl="4,6"
        output={` dept_id | people | payroll | is_total
---------+--------+---------+----------
       1 |      3 |  390000 |        0
       2 |      2 |  160000 |        0
       3 |      1 |   65000 |        0
         |      1 |         |        0
         |      7 |  615000 |        1`}
        note="Two rows have dept_id NULL: Nina's real bucket (is_total 0) and the grand total (is_total 1). ROLLUP (a, b) gives subtotals per a and a grand total; CUBE and GROUPING SETS give other combinations. pgexercises Aggregates #12 needs this."
      />
      <p>
        Predict before you look: without <code>GROUPING()</code>, which of the two NULL rows below is the total?
      </p>
      <Code
        id="rollupnull"
        file="psql"
        code={`SELECT dept_id, COUNT(*) AS people, SUM(salary) AS payroll
FROM employees
GROUP BY ROLLUP (dept_id)
ORDER BY dept_id;`}
        output={` dept_id | people | payroll
---------+--------+---------
       1 |      3 |  390000
       2 |      2 |  160000
       3 |      1 |   65000
         |      7 |  615000
         |      1 |`}
        note={<>Both last rows show dept_id NULL: one is Nina's bucket (1 person), the other is the grand total (7). Their order among the NULLs is not guaranteed, and a report that labels "NULL = Total" would mislabel Nina. Label with <code>CASE WHEN GROUPING(dept_id) = 1 THEN 'Total' …</code>.</>}
      />
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Drop the HAVING" tag="NULL sort" q="Remove the HAVING and LIMIT lines from the stepper query. Which row comes first, so what would LIMIT 1 have returned?" code={`SELECT dept_id, COUNT(*) AS people, SUM(salary) AS payroll
FROM employees
WHERE hired_on >= '2020-01-01'
GROUP BY dept_id
ORDER BY payroll DESC;`} output={` dept_id | people | payroll
---------+--------+---------
         |      1 |
       1 |      2 |  240000
       2 |      2 |  160000
       3 |      1 |   65000`}>
        <p>
          Nina's bucket has payroll NULL, and Postgres sorts NULL as the largest value, so DESC puts it first. LIMIT 1 would
          return an empty-looking row. Write <code>ORDER BY payroll DESC NULLS LAST</code>.
        </p>
      </Trap>
      <Trap n={2} title="An alias in HAVING" tag="logical order" code={`SELECT dept_id, COUNT(*) AS people
FROM employees
GROUP BY dept_id
HAVING people > 1;`} output={`ERROR:  column "people" does not exist
LINE 4: HAVING people > 1;
               ^`} outputKind="compile">
        <p>
          HAVING runs before SELECT, so the alias doesn't exist yet. Repeat the aggregate: <code>HAVING COUNT(*) &gt; 1</code>.
          (MySQL does accept aliases in HAVING, per the MySQL 8 manual, which is why this surprises people.)
        </p>
      </Trap>
      <Trap n={3} title="COUNT of a NULL column" tag="COUNT" code={`SELECT COUNT(dept_id), COUNT(*)
FROM employees
WHERE dept_id IS NULL;`} output={` count | count
-------+-------
     0 |     1`}>
        <p>
          One row survives (Nina). <code>COUNT(*)</code> counts it; <code>COUNT(dept_id)</code> counts non-NULL values of
          dept_id, and there are none.
        </p>
      </Trap>
      <Trap n={4} title="Average per department, all departments" tag="LEFT JOIN" code={`SELECT d.name AS dept, ROUND(AVG(e.salary), 2) AS avg_salary
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
GROUP BY d.id, d.name
ORDER BY d.id;`} output={`    dept     | avg_salary
-------------+------------
 Engineering |  130000.00
 Sales       |   80000.00
 HR          |   65000.00
 Legal       |`}>
        <p>
          Legal's bucket holds one padded row whose salary is NULL; AVG ignores it, has nothing left, and returns NULL.
          Nina doesn't appear at all: she has no department row to hang from.
        </p>
      </Trap>


      <h2>Interview questions</h2>
      <QA level="basic" q="What is the difference between WHERE and HAVING?">
        <p>
          <strong>Definition:</strong> WHERE filters individual rows; HAVING filters groups.
        </p>
        <p>
          <strong>Mechanism:</strong> WHERE runs before GROUP BY, so it can't see aggregates; HAVING runs after, so it can.{" "}
          <code>WHERE salary &gt; 80000</code> removes Zoya and Dev before counting; <code>HAVING AVG(salary) &gt; 80000</code>{" "}
          removes whole teams after averaging.
        </p>
        <p>
          <strong>Trade-off:</strong> anything that doesn't need an aggregate should go in WHERE: fewer rows reach the
          grouping step and indexes can help.
        </p>
        <p>
          <strong>Real system:</strong> "customers with more than 5 orders in 2025" is <code>WHERE order_date in 2025 … GROUP
          BY customer_id HAVING COUNT(*) &gt; 5</code>: both clauses in one query.
        </p>
      </QA>
      <QA level="basic" q="COUNT(*) vs COUNT(column) vs COUNT(DISTINCT column)?">
        <p>
          <strong>Definition:</strong> COUNT(*) counts rows; COUNT(col) counts non-NULL values; COUNT(DISTINCT col) counts
          different non-NULL values.
        </p>
        <p>
          <strong>Mechanism:</strong> on employees: 7, <code>COUNT(salary)</code> = 6 (Nina skipped),{" "}
          <code>COUNT(DISTINCT salary)</code> = 5 (Ravi and Meera's 120000 once).
        </p>
        <p>
          <strong>Trade-off:</strong> after a LEFT JOIN, COUNT(*) counts padded rows: Legal shows 1 employee. Count a
          right-side primary key instead. COUNT(DISTINCT) needs a sort or hash, so it is costlier on big tables.
        </p>
        <p>
          <strong>Real system:</strong> "daily active users" is <code>COUNT(DISTINCT user_id)</code> over events; COUNT(*)
          would count events, not users.
        </p>
      </QA>
      <QA level="mid" q="Why do you get 'column must appear in the GROUP BY clause'?">
        <p>
          <strong>Definition:</strong> after GROUP BY, each output row represents a bucket, so every selected expression must
          have one value per bucket.
        </p>
        <p>
          <strong>Mechanism:</strong> grouped columns (one value by definition), aggregates (one value by construction), and
          columns functionally dependent on a grouped primary key are allowed. <code>name</code> grouped by{" "}
          <code>dept_id</code> has three values in Engineering, so it is rejected.
        </p>
        <p>
          <strong>Trade-off:</strong> add the column to GROUP BY (changes the buckets), aggregate it (<code>MAX</code>,{" "}
          <code>string_agg</code>), or use a window function if you want every row kept (see{" "}
          <a href="#/sql/ranking">window functions</a>).
        </p>
        <p>
          <strong>Real system:</strong> MySQL before 5.7 allowed it and returned an arbitrary value, a source of silent bugs.
          MySQL 8 enables <code>ONLY_FULL_GROUP_BY</code> by default (per the MySQL 8 manual).
        </p>
      </QA>
      <QA level="mid" q="Give the logical order of a query and use it to explain two errors.">
        <p>
          <strong>Definition:</strong> FROM/JOIN → WHERE → GROUP BY → HAVING → window functions → SELECT → DISTINCT → ORDER
          BY → LIMIT.
        </p>
        <p>
          <strong>Mechanism:</strong> each clause sees only what earlier clauses produced. So an aggregate in WHERE fails
          (buckets don't exist yet), and a SELECT alias in WHERE or HAVING fails in Postgres (the alias is born at the SELECT
          step), but works in ORDER BY on its own. Inside an expression it fails again: <code>ORDER BY people + 0</code>{" "}
          gives "column people does not exist".
        </p>
        <p>
          <strong>Trade-off:</strong> this is the <em>logical</em> order. The optimizer may physically reorder work (push
          filters into joins, use an index to skip sorting) as long as the result is the same.
        </p>
        <p>
          <strong>Real system:</strong> EXPLAIN in Postgres often shows the WHERE condition as a "Filter" inside the scan
          node, below the "HashAggregate" node that does GROUP BY: the plan mirrors the logical order.
        </p>
      </QA>

      <h2>Write it yourself</h2>
      <p>Write each query first, predict the rows, then open the solution.</p>
      <Exercise
        hint={<>Group by dept_id; the "at least 2" test is on a count, so it goes in HAVING.</>}
        solution={
          <Code id="gex1" file="psql" code={`SELECT dept_id, COUNT(*) AS people, MAX(salary) AS top_salary
FROM employees
GROUP BY dept_id
HAVING COUNT(*) >= 2
ORDER BY dept_id;`} output={` dept_id | people | top_salary
---------+--------+------------
       1 |      3 |     150000
       2 |      2 |      90000`} />
        }
      >
        <p>For each team with at least two people: its dept_id, headcount and highest salary.</p>
      </Exercise>
      <Exercise
        hint={<>LEFT JOIN from departments. Put the date test in ON (why not WHERE?), and count an employee column.</>}
        solution={
          <>
            <Code id="gex2" file="psql" code={`SELECT d.name AS team, COUNT(e.id) AS recent_hires
FROM departments d
LEFT JOIN employees e
  ON e.dept_id = d.id
 AND e.hired_on >= '2020-01-01'
GROUP BY d.id, d.name
ORDER BY d.id;`} output={`    team     | recent_hires
-------------+--------------
 Engineering |            2
 Sales       |            2
 HR          |            1
 Legal       |            0`} />
            <p>With the date test in WHERE, Legal's padded row (hired_on NULL) would be filtered out and Legal would vanish.</p>
          </>
        }
      >
        <p>For every department, Legal included: how many people joined on or after 1 January 2020.</p>
      </Exercise>
      <Exercise
        hint={<>No GROUP BY needed: one row for the whole filtered table. COUNT(*) and COUNT(salary) differ by the NULLs.</>}
        solution={
          <Code id="gex3" file="psql" code={`SELECT COUNT(*) AS reports,
       SUM(salary) AS payroll,
       COUNT(*) - COUNT(salary) AS missing_salary
FROM employees
WHERE manager_id = 1;`} output={` reports | payroll | missing_salary
---------+---------+----------------
       5 |  395000 |              1`} />
        }
      >
        <p>For Asha's direct reports (manager_id 1): how many there are, their total payroll, and how many have no salary yet.</p>
      </Exercise>
      <Exercise
        hint={<>Group by the salary itself.</>}
        solution={
          <Code id="gex4" file="psql" code={`SELECT salary, COUNT(*) AS people
FROM employees
GROUP BY salary
HAVING COUNT(*) > 1;`} output={` salary | people
--------+--------
 120000 |      2`} />
        }
      >
        <p>Salary values that more than one person earns, with how many earn each.</p>
      </Exercise>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          Solve the four "Write it" exercises above without opening the solutions. Then rewrite the stepper query from memory
          and say what each clause does to the 7 rows.
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): 1. <a href="https://sqlbolt.com">SQLBolt</a> lessons 9–12 (expressions, aggregates I and II, order of execution),
          then skim 13–18. (SQLBolt's extra "Subqueries" and "Unions" lessons come after the{" "}
          <a href="#/sql/nulls-subqueries">NULLs and subqueries lesson</a>, which teaches both.) 2.{" "}
          <a href="https://pgexercises.com">pgexercises</a> "Basic": the two aggregation questions you skipped. Then
          "Aggregates" questions #1–14, in local psql first (#12 needs ROLLUP, from the optional section above).
        </p>
      </Callout>

      <Recap
        items={[
          <>COUNT(*) counts rows; COUNT(col) skips NULLs; SUM/AVG/MIN/MAX skip NULLs; over zero rows SUM is NULL, COUNT is 0.</>,
          <>GROUP BY makes buckets (all NULL keys share one); each bucket becomes one output row.</>,
          <>WHERE filters rows before grouping; HAVING filters buckets after. Aggregates can't go in WHERE.</>,
          <>Every SELECT column must be grouped or aggregated (or depend on a grouped primary key).</>,
          <>Headcount per department including empty ones: LEFT JOIN + <code>COUNT(e.id)</code>, never COUNT(*).</>,
          <>Optional: <code>FILTER</code> counts a subset per bucket; <code>GROUP BY ROLLUP (dept_id)</code> adds a grand-total row, and <code>GROUPING(dept_id)</code> tells it apart from Nina's real NULL bucket.</>,
          <>FROM → WHERE → GROUP BY → HAVING → window functions → SELECT → DISTINCT → ORDER BY → LIMIT.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can recite FROM → WHERE → GROUP BY → HAVING → window functions → SELECT → DISTINCT → ORDER BY → LIMIT and walk the 7 employees through the stepper query by hand.</>,
          <>You can write "headcount and payroll for every department, Legal = 0" unaided, and explain why COUNT(*) gives 1.</>,
          <>Given any filter, you can say whether it belongs in WHERE or HAVING, and why.</>,
          <>You can state what COUNT(*), COUNT(salary), AVG(salary) and COUNT(DISTINCT salary) return on employees, and why.</>,
          <>You solved this lesson's four "Write it" exercises without opening the solutions.</>,
        ]}
      />
    </>
  );
}

export const SQL_JOINS: CoreLesson[] = [
  {
    id: "joins",
    title: "JOINs",
    module: "SQL-1 · Basics",
    step: "SQL-1",
    tier: 1,
    lede: "Put split-up tables back together: inner, outer, cross and self-joins on the same 7 people, and the ON-vs-WHERE trap that silently loses rows.",
    Body: JoinsBody,
  },
  {
    id: "group-by",
    title: "GROUP BY & HAVING",
    module: "SQL-1 · Basics",
    step: "SQL-1",
    tier: 1,
    lede: "Turn rows into totals: aggregates and NULL, buckets with GROUP BY, HAVING vs WHERE, and counting empty departments correctly.",
    Body: GroupByBody,
  },
];
