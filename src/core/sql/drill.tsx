import { Callout, Code, Compare, Deep, Exercise, Flow, Later, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";
import { EMP_ROWS } from "./data";

// SQL-2: the drill step. Lesson 1 is NULL logic, COUNT and subqueries;
// lesson 2 is changing data safely. Every query was run on PostgreSQL 18
// against COMPANY_SQL (lesson 2 on the emp/dept copies made by COPY_SQL);
// the outputs are real.

/* ------------------------------------------------------------------ */
/* Lesson: NULLs, COUNT and subqueries                                 */
/* ------------------------------------------------------------------ */

const CORR = `SELECT e.name, e.dept_id, e.salary
FROM employees e
WHERE e.salary > (SELECT AVG(x.salary)          -- runs once
                  FROM employees x               -- per outer row
                  WHERE x.dept_id = e.dept_id)   -- e comes from outside
ORDER BY e.id;`;

const CORR_DATA: (string | number | null)[][] = [
  ["Asha", 1, 150000, 130000, "true → keep"],
  ["Ravi", 1, 120000, 130000, "false"],
  ["Meera", 1, 120000, 130000, "false"],
  ["Kabir", 2, 90000, 80000, "true → keep"],
  ["Zoya", 2, 70000, 80000, "false"],
  ["Dev", 3, 65000, 65000, "false (equal)"],
  ["Nina", null, null, null, "unknown → drop"],
];
const CORR_HEAD = ["e.name", "e.dept_id", "e.salary", "inner AVG for this dept", "salary > avg ?"];
// Rows up to `k` are evaluated; later ones still show "?".
const corrRows = (k: number) => CORR_DATA.map((r, i) => (i < k ? r : [r[0], r[1], r[2], "?", "?"]));

const AB_SQL = `CREATE TABLE a (k int);
CREATE TABLE b (k int);
INSERT INTO a VALUES (1), (1), (2), (NULL);
INSERT INTO b VALUES (1), (1), (1), (3), (NULL);`;

const AB_COUNTS = `SELECT
  (SELECT count(*) FROM a JOIN b ON a.k = b.k)       AS inner_join,
  (SELECT count(*) FROM a LEFT JOIN b ON a.k = b.k)  AS left_join,
  (SELECT count(*) FROM a RIGHT JOIN b ON a.k = b.k) AS right_join,
  (SELECT count(*) FROM a FULL JOIN b ON a.k = b.k)  AS full_join,
  (SELECT count(*) FROM a CROSS JOIN b)              AS cross_join;`;

const KEY_HEAD = ["key", "rows in a", "rows in b", "inner pairs", "LEFT adds", "RIGHT adds"];
const KEY_ROWS: (string | number)[][] = [
  [1, 2, 3, "2 × 3 = 6", 0, 0],
  [2, 1, 0, 0, "1 (a's 2)", 0],
  [3, 0, 1, 0, 0, "1 (b's 3)"],
  ["NULL", 1, 1, "0: never matches", "1 (a's NULL)", "1 (b's NULL)"],
];

function NullsBody() {
  return (
    <>
      <Scenario
        title="HR's trick questions"
        cast={[
          ["Asha", "manager_id NULL: one NULL in a list is enough to break NOT IN"],
          ["Nina", "dept_id NULL and salary NULL: she breaks a second NOT IN and every average"],
          ["Legal", "the department nobody works in: the right answer to 'which teams are empty?'"],
          ["a, b", "two one-column tables with duplicate and NULL keys, for predicting join row counts"],
        ]}
      >
        <p>
          The questions sound easy: <em>who is not a manager?</em> <em>Which departments are empty?</em> <em>Who earns more
          than their team's average?</em> Each has a one-line answer, and each has a version that runs without error and
          returns the wrong rows. They all come down to how SQL treats NULL and how a subquery is evaluated. These are the
          questions interviewers use to separate "wrote some SQL" from "understands SQL".
        </p>
      </Scenario>

      <h2>Three-valued logic: TRUE, FALSE and UNKNOWN</h2>
      <p>
        In Java a boolean is true or false. In SQL a condition can also be <strong>UNKNOWN</strong>, which is what you get
        whenever NULL is compared with anything (<code>NULL = 1</code>, <code>NULL &lt;&gt; 1</code>, even{" "}
        <code>NULL = NULL</code>). Postgres shows UNKNOWN as an empty cell. Here is every combination, produced by Postgres
        itself:
      </p>
      <Code
        id="tvl"
        file="psql"
        code={`SELECT a, b, a AND b AS "a AND b", a OR b AS "a OR b", NOT a AS "NOT a"
FROM (VALUES (true), (false), (NULL::boolean)) AS x(a)
CROSS JOIN (VALUES (true), (false), (NULL::boolean)) AS y(b);`}
        output={` a | b | a AND b | a OR b | NOT a
---+---+---------+--------+-------
 t | t | t       | t      | f
 t | f | f       | t      | f
 t |   |         | t      | f
 f | t | f       | t      | t
 f | f | f       | f      | t
 f |   | f       |        | t
   | t |         | t      |
   | f | f       |        |
   |   |         |        |`}
        note="Empty cell = NULL = UNKNOWN. VALUES (true), (false), (NULL) builds a tiny 3-row table on the spot, named x with one column a; NULL::boolean is a NULL of type boolean. The CROSS JOIN pairs every a with every b: 3 × 3 = 9 rows."
      />
      <Table
        head={["Rule", "Why", "Example"]}
        rows={[
          ["FALSE AND anything = FALSE", "one false makes AND false, whatever the unknown is", "f AND NULL → f"],
          ["TRUE OR anything = TRUE", "one true makes OR true", "t OR NULL → t"],
          ["otherwise, UNKNOWN in → UNKNOWN out", "the answer depends on the missing value", "t AND NULL → NULL"],
          ["NOT UNKNOWN = UNKNOWN", "not knowing, negated, is still not knowing", "NOT NULL::boolean → NULL"],
        ]}
      />
      <Callout kind="rule" title="Who keeps what">
        <p>
          <code>WHERE</code>, <code>ON</code> and <code>HAVING</code> keep a row only if the condition is{" "}
          <strong>TRUE</strong>: UNKNOWN is thrown away like FALSE. A <code>CHECK</code> constraint is the opposite: it
          rejects only <strong>FALSE</strong>, so UNKNOWN passes (the <a href="#/sql/modify">next lesson</a> shows a NULL salary sailing through{" "}
          <code>CHECK (salary &gt; 0)</code>).
        </p>
      </Callout>

      <h2>COUNT(*) vs COUNT(col) vs COUNT(DISTINCT col)</h2>
      <Code
        id="counts"
        file="psql"
        code={`SELECT COUNT(*)                   AS all_rows,
       COUNT(dept_id)             AS has_dept,
       COUNT(DISTINCT dept_id)    AS teams,
       COUNT(manager_id)          AS has_manager,
       COUNT(DISTINCT manager_id) AS managers
FROM employees;`}
        output={` all_rows | has_dept | teams | has_manager | managers
----------+----------+-------+-------------+----------
        7 |        6 |     3 |           6 |        2`}
      />
      <Points>
        <li>
          <code>COUNT(*)</code> = 7: counts rows, never looks inside them.
        </li>
        <li>
          <code>COUNT(dept_id)</code> = 6: counts non-NULL values (Nina skipped). <code>COUNT(manager_id)</code> = 6 (Asha
          skipped).
        </li>
        <li>
          <code>COUNT(DISTINCT dept_id)</code> = 3 (1, 2, 3); <code>COUNT(DISTINCT manager_id)</code> = 2: only Asha (1) and
          Kabir (4) manage anyone.
        </li>
      </Points>

      <h2>Subqueries: a query inside a query</h2>
      <p>
        A <strong>subquery</strong> is a SELECT in parentheses used inside another statement. A{" "}
        <strong>scalar subquery</strong> returns exactly one value, so you can use it anywhere a number fits. Who earns more
        than the company average (102500)?
      </p>
      <Code
        id="scalar"
        file="psql"
        code={`SELECT name, salary
FROM employees
WHERE salary > (SELECT AVG(salary) FROM employees)
ORDER BY salary DESC, name;`}
        output={` name  | salary
-------+--------
 Asha  | 150000
 Meera | 120000
 Ravi  | 120000`}
      />
      <p>
        The subquery runs first, gives one number, and the outer WHERE compares against it. If the "scalar" subquery returns
        more than one row, Postgres refuses at run time:
      </p>
      <Code
        id="scalarerr"
        file="psql"
        code={`SELECT name FROM employees
WHERE salary = (SELECT salary FROM employees WHERE dept_id = 1);`}
        output={`ERROR:  more than one row returned by a subquery used as an expression`}
        outputKind="runtime"
      />

      <h2>Subqueries in SELECT and in FROM</h2>
      <p>
        A scalar subquery can also sit in the <strong>SELECT list</strong>, where it is evaluated for each output row. Here
        it looks up each person's manager name. It returns the same 7 rows as the LEFT self-join in the{" "}
        <a href="#/sql/joins">joins lesson</a>: when the subquery finds no row (Asha has no manager), the value is NULL.
      </p>
      <Code
        id="selsub"
        file="psql"
        code={`SELECT e.name,
       (SELECT m.name FROM employees m WHERE m.id = e.manager_id) AS manager
FROM employees e
ORDER BY e.id;`}
        output={` name  | manager
-------+---------
 Asha  |
 Ravi  | Asha
 Meera | Asha
 Kabir | Asha
 Zoya  | Kabir
 Dev   | Asha
 Nina  | Asha`}
      />
      <p>
        A subquery in <strong>FROM</strong> is called a <strong>derived table</strong>: its result is treated as a temporary
        table for the outer query. This is how you filter on something computed by GROUP BY without HAVING, and how you
        build a query in stages:
      </p>
      <Code
        id="derived"
        file="psql"
        code={`SELECT t.dept_id, t.avg_sal
FROM (SELECT dept_id, ROUND(AVG(salary)) AS avg_sal
      FROM employees
      GROUP BY dept_id) AS t
WHERE t.avg_sal > 70000
ORDER BY t.dept_id;`}
        hl="4"
        output={` dept_id | avg_sal
---------+---------
       1 |  130000
       2 |   80000`}
        note="HR (65000) fails the test; Nina's bucket averages NULL, and NULL > 70000 is unknown."
      />
      <Callout kind="warn" title="Give every derived table an alias">
        <p>
          <code>AS t</code> is required in MySQL (it rejects a derived table without one: "Every derived table must have its
          own alias", per the MySQL 8 manual) and in PostgreSQL before version 16. PostgreSQL 16+ accepts it without an
          alias, but write one anyway: it is portable and you need it to refer to the columns.
        </p>
      </Callout>

      <h2>IN and the NOT IN + NULL trap</h2>
      <p>
        <code>x IN (subquery)</code> is true if x equals any value the subquery returns. Who manages someone?
      </p>
      <Code
        id="in"
        file="psql"
        code={`SELECT name
FROM employees
WHERE id IN (SELECT manager_id FROM employees)
ORDER BY id;`}
        output={` name
-------
 Asha
 Kabir`}
      />
      <p>
        So "who is <em>not</em> a manager?" should be the other five people. Flip IN to NOT IN:
      </p>
      <Code
        id="notin"
        file="psql"
        code={`SELECT name
FROM employees
WHERE id NOT IN (SELECT manager_id FROM employees);`}
        output={` name
------
(0 rows)`}
        note="Zero rows. Not an error, just silently wrong."
      />
      <p>
        The subquery returns <code>NULL, 1, 1, 1, 4, 1, 1</code>: Asha's manager_id is NULL. <code>x NOT IN (list)</code>{" "}
        means <code>x &lt;&gt; v1 AND x &lt;&gt; v2 AND …</code> for every value. One of those tests is{" "}
        <code>x &lt;&gt; NULL</code>, which is UNKNOWN, and an AND containing an UNKNOWN can never be TRUE. The same thing
        happens with departments, because Nina's dept_id is NULL:
      </p>
      <Flow
        caption={<>Evaluating <code>id NOT IN (SELECT dept_id FROM employees)</code> for Legal (id 4). The subquery returns 1, 1, 1, 2, 2, 3 and Nina's NULL.</>}
        chart={`flowchart TD
  Q["Legal: 4 NOT IN (1, 1, 1, 2, 2, 3, NULL)"] --> X["= 4 <> 1 AND 4 <> 1 AND … AND 4 <> 3<br/>AND 4 <> NULL"]
  X --> P["= TRUE AND TRUE AND … AND TRUE<br/>AND UNKNOWN"]
  P --> R["= UNKNOWN"]
  R --> D["WHERE keeps only TRUE<br/>→ Legal dropped"]
  E["Engineering: 1 NOT IN (…)"] --> F["1 <> 1 is FALSE<br/>→ FALSE, dropped (correctly)"]
  D --> Z["every department dropped<br/>→ 0 rows"]
  F --> Z`}
      />
      <Code
        id="innull"
        file="psql"
        code={`SELECT 4 NOT IN (1, 1, 1, 2, 2, 3, NULL) AS legal_test,
       1 NOT IN (1, 1, 1, 2, 2, 3, NULL) AS eng_test,
       4 IN (1, 2, 3, NULL)              AS in_test;`}
        output={` legal_test | eng_test | in_test
------------+----------+---------
            | f        |`}
        note="Legal's test is UNKNOWN (empty), never TRUE. Note IN has the same weakness, but it only matters for misses: 4 IN (…, NULL) is UNKNOWN instead of FALSE, which WHERE drops anyway."
      />
      <Compare>
        <Side kind="bad" title="NOT IN: 0 rows">
          <Code
            id="notindept"
            file="psql"
            code={`SELECT name
FROM departments
WHERE id NOT IN (SELECT dept_id
                 FROM employees);`}
            output={` name
------
(0 rows)`}
          />
        </Side>
        <Side kind="good" title="NOT EXISTS: Legal">
          <Code
            id="notexdept"
            file="psql"
            code={`SELECT d.name
FROM departments d
WHERE NOT EXISTS (SELECT 1
                  FROM employees e
                  WHERE e.dept_id = d.id);`}
            output={` name
-------
 Legal`}
          />
        </Side>
      </Compare>
      <Callout kind="trap" title="Fixes, best first">
        <p>
          1. Use <code>NOT EXISTS</code> (or <code>LEFT JOIN … WHERE e.id IS NULL</code>, the anti-join from the{" "}
          <a href="#/sql/joins">joins lesson</a>; pattern 4 in the{" "}
          <a href="#/sql/patterns-rank">ranking &amp; comparison patterns</a>). It asks "is there a matching row?",
          which is plain TRUE or FALSE. 2. If you must use NOT IN, filter the NULLs out:{" "}
          <code>NOT IN (SELECT dept_id FROM employees WHERE dept_id IS NOT NULL)</code> returns Legal. The danger is that the
          query works today and breaks the day someone inserts the first NULL.
        </p>
      </Callout>

      <h2>EXISTS and NOT EXISTS</h2>
      <p>
        <code>EXISTS (subquery)</code> is TRUE if the subquery returns at least one row, FALSE if it returns none. It never
        returns UNKNOWN, and it doesn't care what the subquery selects: <code>SELECT 1</code> is the convention. Which
        departments have someone earning over 1 lakh?
      </p>
      <Code
        id="exists"
        file="psql"
        code={`SELECT d.name
FROM departments d
WHERE EXISTS (SELECT 1 FROM employees e
              WHERE e.dept_id = d.id AND e.salary > 100000);`}
        output={`    name
-------------
 Engineering`}
      />
      <p>
        Notice <code>d.id</code> inside the subquery: it refers to the <em>outer</em> row. That makes it a correlated
        subquery.
      </p>

      <h2>Correlated subqueries, row by row</h2>
      <p>
        A <strong>correlated subquery</strong> uses a column from the outer query, so it has to be evaluated again for each
        outer row (logically). Question: <em>who earns more than their own department's average?</em> The inner AVG depends
        on whose row we are on. Step through the evaluation.
      </p>
      <Stepper code="corr" after={<Code id="corr" file="above_dept_avg.sql" code={CORR} output={` name  | dept_id | salary
-------+---------+--------
 Asha  |       1 | 150000
 Kabir |       2 |  90000`} />}>
        <Step line={2} caption={<>The outer query walks <b>employees e</b> one row at a time. For each row it must work out the inner query before it can test WHERE.</>}>
          <Rows title="outer rows waiting" head={CORR_HEAD} rows={corrRows(0)} />
        </Step>
        <Step line="3-5" caption={<><b>Asha</b> (dept 1): the inner query runs with <code>e.dept_id = 1</code> and averages Asha, Ravi and Meera: 130000. 150000 &gt; 130000 is true, keep her.</>}>
          <Rows title="row 1" head={CORR_HEAD} rows={corrRows(1)} hl={[1]} />
        </Step>
        <Step line="3-5" caption={<><b>Ravi</b> and <b>Meera</b> (dept 1): the inner query runs again for each (same answer, 130000). 120000 &gt; 130000 is false for both.</>}>
          <Rows title="rows 2-3" head={CORR_HEAD} rows={corrRows(3)} hl={[2, 3]} />
        </Step>
        <Step line="3-5" caption={<><b>Kabir</b> (dept 2): inner average of Kabir and Zoya is 80000. 90000 &gt; 80000, keep. <b>Zoya</b>: 70000 &gt; 80000 is false.</>}>
          <Rows title="rows 4-5" head={CORR_HEAD} rows={corrRows(5)} hl={[4, 5]} />
        </Step>
        <Step line="3-5" caption={<><b>Dev</b> (dept 3) is alone, so the average is his own salary: 65000 &gt; 65000 is false. <b>Nina</b>: the inner WHERE is <code>x.dept_id = NULL</code>, which matches nobody; AVG of no rows is NULL; <code>NULL &gt; NULL</code> is unknown, so she is dropped.</>}>
          <Rows title="rows 6-7" head={CORR_HEAD} rows={corrRows(7)} hl={[6, 7]} />
        </Step>
        <Step line={6} caption={<>Rows whose test was TRUE survive: <b>Asha</b> and <b>Kabir</b>. The inner query was (logically) run 7 times.</>}>
          <Rows title="result" head={CORR_HEAD} rows={corrRows(7)} hl={[1, 4]} dim={[2, 3, 5, 6, 7]} />
        </Step>
      </Stepper>
      <Callout kind="modern" title="Correlated means slow on big tables">
        <p>
          The inner AVG really is recomputed for each outer row. On 7 rows that's nothing; on a million rows it hurts. The
          fast rewrite computes all averages once and joins them: a derived table (below), a{" "}
          <a href="#/sql/ctes">CTE</a>, or a <a href="#/sql/ranking">window function</a>{" "}
          <code>AVG(salary) OVER (PARTITION BY dept_id)</code>.
        </p>
      </Callout>
      <Deep title="What the Postgres plan shows (EXPLAIN)">
        <p>
          <code>EXPLAIN</code> prints the plan Postgres chose (taught in <a href="#/dbms/explain">Reading EXPLAIN</a>). For
          the query above it shows <code>SubPlan 1</code> under a <code>Filter</code> on the outer scan: a sub-query that
          is re-run for each outer row.
        </p>
        <Code
          id="corrplan"
          file="psql"
          code={`EXPLAIN (COSTS OFF)
SELECT e.name, e.dept_id, e.salary
FROM employees e
WHERE e.salary > (SELECT AVG(x.salary) FROM employees x
                  WHERE x.dept_id = e.dept_id);`}
          output={`                  QUERY PLAN
-----------------------------------------------
 Seq Scan on employees e
   Filter: ((salary)::numeric > (SubPlan 1))
   SubPlan 1
     ->  Aggregate
           ->  Seq Scan on employees x
                 Filter: (dept_id = e.dept_id)`}
        />
        <p>
          Postgres <em>does</em> turn plain <code>IN</code> / <code>EXISTS</code> / <code>NOT EXISTS</code> subqueries into
          joins automatically: a <em>semi-join</em> (keep the outer row if it has at least one match) or an{" "}
          <em>anti-join</em> (keep it if it has none). It never does that for <code>NOT IN (subquery)</code>, because of the
          NULL rule above. That stays a filter. If the planner estimates that the subquery's result fits in{" "}
          <code>work_mem</code> (the memory one sort or hash may use), it builds a hash table once and shows a "hashed
          SubPlan"; if not, it picks a plain SubPlan that scans the subquery's (stored) result again for each outer row.
          This is decided once, when the plan is made, not switched on the fly while the query runs.
        </p>
      </Deep>
      <p>
        Here is that rewrite with the derived table you met above: compute every department's average once, join it to
        each employee, then compare. No subquery runs per row.
      </p>
      <Code
        id="corrjoin"
        file="psql"
        code={`SELECT e.name, e.dept_id, e.salary
FROM employees e
JOIN (SELECT dept_id, AVG(salary) AS avg_sal
      FROM employees
      GROUP BY dept_id) AS t ON t.dept_id = e.dept_id
WHERE e.salary > t.avg_sal
ORDER BY e.id;`}
        hl="3-5"
        output={` name  | dept_id | salary
-------+---------+--------
 Asha  |       1 | 150000
 Kabir |       2 |  90000`}
        note="Same two rows as the correlated version. Nina drops out at the JOIN: her dept_id is NULL, so she matches no average."
      />

      <h2>Predicting join row counts with duplicates and NULLs</h2>
      <p>
        Interviewers love this: "table A has keys 1, 1, 2, NULL; table B has 1, 1, 1, 3, NULL. How many rows does each join
        return?" Build the two tables and work it out key by key.
      </p>
      <Code id="ab" file="ab.sql" code={AB_SQL} />
      <Stepper code="abcounts" after={<Code id="abcounts" file="psql" code={AB_COUNTS} output={` inner_join | left_join | right_join | full_join | cross_join
------------+-----------+------------+-----------+------------
          6 |         8 |          8 |        10 |         20`} />}>
        <Step caption={<>The two tables. Group each side by key value: a has 1 ×2, 2 ×1, NULL ×1; b has 1 ×3, 3 ×1, NULL ×1.</>}>
          <Compare>
            <Side title="a">
              <Rows head={["k"]} rows={[[1], [1], [2], [null]]} />
            </Side>
            <Side title="b">
              <Rows head={["k"]} rows={[[1], [1], [1], [3], [null]]} />
            </Side>
          </Compare>
        </Step>
        <Step line={2} caption={<><b>Key 1</b>: every a-row with 1 pairs with every b-row with 1: 2 × 3 = <b>6</b> inner rows. This is where duplicates multiply.</>}>
          <Rows title="key by key" head={KEY_HEAD} rows={KEY_ROWS} hl={[1]} dim={[2, 3, 4]} />
        </Step>
        <Step line="3-4" caption={<><b>Keys 2 and 3</b> exist on one side only: 0 inner rows. LEFT JOIN adds a's 2 padded with NULL; RIGHT JOIN adds b's 3.</>}>
          <Rows title="key by key" head={KEY_HEAD} rows={KEY_ROWS} hl={[2, 3]} dim={[4]} />
        </Step>
        <Step line="2-5" caption={<><b>NULL</b>: <code>NULL = NULL</code> is unknown, so the two NULLs do <em>not</em> match each other. Each becomes an unmatched row on its own side.</>}>
          <Rows title="key by key" head={KEY_HEAD} rows={KEY_ROWS} hl={[4]} />
        </Step>
        <Step line="2-6" caption={<>Add up. INNER = 6. LEFT = 6 + 2 unmatched a-rows = <b>8</b>. RIGHT = 6 + 2 unmatched b-rows = <b>8</b>. FULL = 6 + 2 + 2 = <b>10</b>. CROSS ignores keys: 4 × 5 = <b>20</b>.</>}>
          <Rows title="totals" head={["join", "formula", "rows"]} rows={[["INNER", "Σ count_a(k) × count_b(k)", 6], ["LEFT", "inner + unmatched a", 8], ["RIGHT", "inner + unmatched b", 8], ["FULL", "inner + unmatched a + unmatched b", 10], ["CROSS", "|a| × |b|", 20]]} />
        </Step>
      </Stepper>
      <Code
        id="leftrows"
        file="psql"
        code={`SELECT a.k AS a_k, b.k AS b_k
FROM a LEFT JOIN b ON a.k = b.k
ORDER BY a.k, b.k;`}
        output={` a_k | b_k
-----+-----
   1 |   1
   1 |   1
   1 |   1
   1 |   1
   1 |   1
   1 |   1
   2 |
     |`}
        note="The 8 LEFT JOIN rows: six 1-1 pairs, then a's 2 and a's NULL, each padded with NULL."
      />

      <h3>Predict the count (exercise set)</h3>
      <p>Write your eight answers down before opening the cards.</p>
      <Trap n={1} title="Four more joins of a and b" tag="row count" code={`SELECT count(*) FROM a JOIN b ON a.k IS NOT DISTINCT FROM b.k;   -- (i)
SELECT count(*) FROM a JOIN (SELECT DISTINCT k FROM b) b ON a.k = b.k;  -- (ii)
SELECT count(*) FROM a WHERE a.k IN (SELECT k FROM b);           -- (iii)
SELECT count(*) FROM a WHERE NOT EXISTS
  (SELECT 1 FROM b WHERE b.k = a.k);                             -- (iv)`}>
        <p>
          <strong>(i) 7.</strong> <code>IS NOT DISTINCT FROM</code> is the NULL-safe equals: NULL matches NULL, adding 1 × 1
          to the 6. <strong>(ii) 2.</strong> De-duplicating b first leaves one 1, so each of a's two 1s matches once.{" "}
          <strong>(iii) 2.</strong> IN is a <em>semi-join</em>: each a-row appears at most once, however many b-rows match.{" "}
          <strong>(iv) 2.</strong> a's 2 and a's NULL have no match. (And <code>a.k NOT IN (SELECT k FROM b)</code>? 0,
          because b contains a NULL.)
        </p>
      </Trap>
      <Trap n={2} title="Company joins" tag="row count" code={`SELECT count(*) FROM employees x JOIN employees y ON x.dept_id = y.dept_id;       -- (v)
SELECT count(*) FROM employees x LEFT JOIN employees y ON x.dept_id = y.dept_id;  -- (vi)
SELECT count(*) FROM employees m LEFT JOIN employees e ON e.manager_id = m.id;    -- (vii)
SELECT count(*) FROM employees e CROSS JOIN departments d
WHERE e.dept_id = d.id;                                                          -- (viii)`}>
        <p>
          <strong>(v) 14</strong> = 3×3 + 2×2 + 1×1; Nina's NULL matches no one. <strong>(vi) 15</strong>: the same 14 plus
          Nina padded. <strong>(vii) 11</strong>: Asha has 5 reports (5 rows), Kabir has 1 (1 row), and the five people who
          manage nobody appear once each, padded. <strong>(viii) 6</strong>: a CROSS JOIN filtered by the join condition is
          just an inner join.
        </p>
      </Trap>
      <Callout kind="warn" title="Why this matters outside interviews: fan-out">
        <p>
          Join a department to its employees twice (two one-to-many joins in one query) and the rows multiply. Engineering's
          payroll should be 390000:
        </p>
      </Callout>
      <Code
        id="fanout"
        file="psql"
        code={`SELECT SUM(e.salary)
FROM departments d
JOIN employees e  ON e.dept_id  = d.id
JOIN employees e2 ON e2.dept_id = d.id
WHERE d.id = 1;`}
        output={`   sum
---------
 1170000`}
        note="Each of Engineering's 3 salaries is paired with all 3 e2 rows, so it is added 3 times: 3 × 390000. Whenever a SUM looks too big, check whether every join key is unique on at least one side, or aggregate before joining."
      />

      <h2>UNION, UNION ALL, INTERSECT, EXCEPT</h2>
      <p>
        Set operators stack the results of two queries <em>vertically</em> (joins glue them side by side). Both queries must
        return the same number of columns with compatible types; column names come from the first query. An ORDER BY
        at the end sorts the <em>combined</em> result; <code>ORDER BY 1</code> means "by the first output column", handy here
        because the two sides name it differently (dept_id and id).
      </p>
      <p>
        <strong>Sets vs bags.</strong> A <em>set</em> holds each value once; a <em>bag</em> (multiset) may hold the same
        value many times. SQL tables and query results are bags: three employees have dept_id 1. The plain operators{" "}
        (<code>UNION</code>, <code>INTERSECT</code>, <code>EXCEPT</code>) treat their inputs as sets and remove duplicates.
        Adding <code>ALL</code> keeps bag behaviour: duplicates are counted.
      </p>
      <Compare>
        <Side title="UNION: removes duplicates">
          <Code
            id="union"
            file="psql"
            code={`SELECT dept_id FROM employees
UNION
SELECT id FROM departments
ORDER BY 1;`}
            output={` dept_id
---------
       1
       2
       3
       4
        `}
            note="5 rows: 1, 2, 3, 4 and one NULL (set operators treat NULLs as equal to each other)."
          />
        </Side>
        <Side title="UNION ALL: keeps everything">
          <Code
            id="unionall"
            file="psql"
            code={`SELECT dept_id FROM employees
UNION ALL
SELECT id FROM departments
ORDER BY 1;`}
            output={` dept_id
---------
       1
       1
       1
       1
       2
       2
       2
       3
       3
       4
        `}
            note="11 rows = 7 + 4. No duplicate check, so it is cheaper."
          />
        </Side>
      </Compare>
      <Compare>
        <Side title="INTERSECT: in both">
          <Code
            id="intersect"
            file="psql"
            code={`SELECT id FROM departments
INTERSECT
SELECT dept_id FROM employees
ORDER BY 1;`}
            output={` id
----
  1
  2
  3`}
          />
        </Side>
        <Side title="EXCEPT: in the first, not the second">
          <Code
            id="except"
            file="psql"
            code={`SELECT id FROM departments
EXCEPT
SELECT dept_id FROM employees;`}
            output={` id
----
  4`}
            note={<>Legal's id. Unlike NOT IN, EXCEPT is not fooled by Nina's NULL. (Set difference with EXCEPT is pattern 12 in the <a href="#/sql/patterns-shape">shaping patterns</a>.)</>}
          />
        </Side>
      </Compare>
      <p>
        EXCEPT as a set vs EXCEPT ALL as a bag, on the employees' dept_ids (1, 1, 1, 2, 2, 3, NULL) minus the department
        ids (1, 2, 3, 4):
      </p>
      <Compare>
        <Side title="EXCEPT (set): each value once">
          <Code
            id="exceptset"
            file="psql"
            code={`SELECT dept_id FROM employees
EXCEPT
SELECT id FROM departments
ORDER BY 1;`}
            output={` dept_id
---------
        `}
            note="Distinct values 1, 2, 3, NULL; remove 1, 2, 3. Only Nina's NULL is left."
          />
        </Side>
        <Side title="EXCEPT ALL (bag): one-for-one">
          <Code
            id="exceptall"
            file="psql"
            code={`SELECT dept_id FROM employees
EXCEPT ALL
SELECT id FROM departments
ORDER BY 1;`}
            output={` dept_id
---------
       1
       1
       2
        `}
            note="Each department id cancels one matching copy: three 1s minus one leaves two, two 2s minus one leaves one, and NULL stays."
          />
        </Side>
      </Compare>
      <Flow
        caption={<>UNION is UNION ALL plus a de-duplication step (a sort or a hash over every row). If you know the two inputs can't overlap, UNION ALL gives the same rows for less work.</>}
        chart={`flowchart LR
  Q1["SELECT dept_id FROM employees<br/>7 rows"] --> UA["UNION ALL<br/>stack: 11 rows"]
  Q2["SELECT id FROM departments<br/>4 rows"] --> UA
  UA --> R1["result of UNION ALL<br/>11 rows"]
  UA --> DD["de-duplicate<br/>(sort or hash)"]
  DD --> R2["result of UNION<br/>5 rows: 1, 2, 3, 4, NULL"]`}
      />

      <h2>Predict the output</h2>
      <Trap n={3} title="Who isn't a manager, take two" tag="NOT IN" code={`SELECT name
FROM employees
WHERE id NOT IN (SELECT manager_id FROM employees
                 WHERE manager_id IS NOT NULL)
ORDER BY id;`} output={` name
-------
 Ravi
 Meera
 Zoya
 Dev
 Nina`}>
        <p>
          With the NULL filtered out, the list is 1, 1, 1, 4, 1, 1 and NOT IN behaves. Same rows as{" "}
          <code>NOT EXISTS (SELECT 1 FROM employees r WHERE r.manager_id = e.id)</code>.
        </p>
      </Trap>
      <Trap n={4} title="UNION with mismatched columns" tag="set ops" code={`SELECT name, salary FROM employees
UNION
SELECT name FROM departments;`} output={`ERROR:  each UNION query must have the same number of columns
LINE 3: SELECT name FROM departments;
               ^`} outputKind="compile">
        <p>
          Both sides need the same column count (and compatible types: <code>SELECT name … UNION SELECT id …</code> fails
          with "UNION types text and integer cannot be matched"). Pad with <code>NULL</code> or a constant if needed.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Why can NOT IN return no rows when NOT EXISTS returns some?">
        <p>
          <strong>Definition:</strong> <code>x NOT IN (list)</code> is true only if x is different from <em>every</em> value
          in the list; <code>NOT EXISTS</code> is true if no matching row exists.
        </p>
        <p>
          <strong>Mechanism:</strong> NOT IN expands to <code>x &lt;&gt; v1 AND x &lt;&gt; v2 AND …</code>. If any v is NULL,
          that term is UNKNOWN, so the whole AND is never TRUE and WHERE drops every row. On our data,{" "}
          <code>id NOT IN (SELECT dept_id FROM employees)</code> returns 0 rows because of Nina; NOT EXISTS returns Legal.
        </p>
        <p>
          <strong>Trade-off:</strong> NOT IN is fine over a literal list or a NOT NULL column. Over a nullable subquery, use
          NOT EXISTS, or filter <code>IS NOT NULL</code> inside.
        </p>
        <p>
          <strong>Real system:</strong> Postgres runs NOT EXISTS with a fast "has no match" join, but it cannot do that for
          NOT IN over a subquery, because of the NULL rule above. One more reason to prefer NOT EXISTS. You can see the
          difference with{" "}
          <Later href="#/dbms/explain" lesson="Reading EXPLAIN">EXPLAIN (it prints the database's step-by-step plan)</Later>.
        </p>
        <Deep title="What the PostgreSQL 18 plan says">
          <p>
            NOT EXISTS becomes a hash anti-join. <code>NOT IN (subquery)</code> is never converted, even when the column is a
            NOT NULL primary key: EXPLAIN on PG18 shows a "hashed SubPlan" filter. If the planner estimates the subquery's
            result won't fit in <code>work_mem</code> (the memory one sort or hash may use), it plans a plain per-row SubPlan
            instead, decided when the plan is made, not switched mid-query.
          </p>
        </Deep>
      </QA>
      <QA level="basic" q="UNION vs UNION ALL?">
        <p>
          <strong>Definition:</strong> both stack two results with the same columns; UNION removes duplicate rows, UNION ALL
          keeps them.
        </p>
        <p>
          <strong>Mechanism:</strong> UNION adds a sort or hash step over all rows to find duplicates. On our data: 5 rows vs
          11.
        </p>
        <p>
          <strong>Trade-off:</strong> UNION ALL is faster and preserves counts. Use UNION only when duplicates are possible
          and unwanted.
        </p>
        <p>
          <strong>Real system:</strong> combining this month's and last month's partitions for a report: UNION ALL, since a
          row can't be in both and you want every row counted.
        </p>
      </QA>
      <QA level="mid" q="What is a correlated subquery, and how would you make one faster?">
        <p>
          <strong>Definition:</strong> a subquery that references a column of the outer query, so its result depends on the
          current outer row.
        </p>
        <p>
          <strong>Mechanism:</strong> logically it re-runs per outer row; "earns more than their department's average" runs
          the AVG 7 times. Postgres's plan shows a <code>SubPlan</code> evaluated inside the outer scan's filter.
        </p>
        <p>
          <strong>Trade-off:</strong> it reads naturally and is fine for small outer sets or when an index makes each inner
          lookup cheap. For big tables, compute the per-group values once (GROUP BY in a derived table, then join, as in the
          rewrite above) or use a window function.
        </p>
        <p>
          <strong>Real system:</strong> LeetCode 184 (highest salary per department) is often first written correlated, then
          optimised to a join on <code>(dept_id, MAX(salary))</code> or <code>RANK() OVER (PARTITION BY …)</code>.
        </p>
      </QA>
      <QA level="mid" q="How do you predict the row count of a join?">
        <p>
          <strong>Definition:</strong> inner = Σ over key values of (count in A × count in B); NULL keys never match.
        </p>
        <p>
          <strong>Mechanism:</strong> LEFT adds unmatched A rows, RIGHT adds unmatched B rows, FULL adds both, CROSS is |A| ×
          |B|. For A = 1, 1, 2, NULL and B = 1, 1, 1, 3, NULL: 6, 8, 8, 10, 20.
        </p>
        <p>
          <strong>Trade-off:</strong> a join on a non-unique key multiplies rows and inflates SUM/COUNT; de-duplicate or
          aggregate one side first, or use EXISTS when you only need "has a match".
        </p>
        <p>
          <strong>Real system:</strong> the planner does exactly this estimate with column statistics (distinct counts,
          most-common values, null fraction); a bad estimate here is the usual cause of a bad plan (<a href="#/dbms/explain">DB-2</a> and Tier 2).
        </p>
      </QA>
      <QA level="adv" q="IN vs EXISTS vs JOIN: which should you use?">
        <p>
          <strong>Definition:</strong> IN and EXISTS are semi-joins (each outer row at most once); JOIN returns one row per
          matching pair.
        </p>
        <p>
          <strong>Mechanism:</strong> <code>employees WHERE id IN (SELECT manager_id …)</code> returns Asha once even though
          she manages five people; a JOIN would return her five times.
        </p>
        <p>
          <strong>Trade-off:</strong> use JOIN when you need columns from the other table; EXISTS/IN when you only test for
          a match (no duplicates, no DISTINCT needed); NOT EXISTS for "no match". Modern optimisers plan IN and EXISTS the same
          way, so pick for clarity, but never NOT IN over a nullable column.
        </p>
        <p>
          <strong>Real system:</strong> Postgres plans our IN query as a Hash Join over a HashAggregate of manager_ids: it
          de-duplicated the subquery itself to keep semi-join semantics.
        </p>
      </QA>

      <h2>Write it yourself</h2>
      <p>Write each query first, predict the rows (watch Nina), then open the solution.</p>
      <Exercise
        hint={<>A scalar subquery gives the average. What does Nina's NULL salary do in the comparison?</>}
        solution={
          <>
            <Code id="nex1" file="psql" code={`SELECT name, salary
FROM employees
WHERE salary < (SELECT AVG(salary) FROM employees)
ORDER BY salary DESC;`} output={` name  | salary
-------+--------
 Kabir |  90000
 Zoya  |  70000
 Dev   |  65000`} />
            <p>The average is 102500 (AVG skips Nina). Nina is dropped: <code>NULL &lt; 102500</code> is unknown.</p>
          </>
        }
      >
        <p>Everyone earning less than the company average salary.</p>
      </Exercise>
      <Exercise
        hint={<>NOT EXISTS with a correlated subquery on <code>d.id</code>.</>}
        solution={
          <Code id="nex2" file="psql" code={`SELECT d.name
FROM departments d
WHERE NOT EXISTS (SELECT 1 FROM employees e
                  WHERE e.dept_id = d.id AND e.salary > 100000)
ORDER BY d.id;`} output={` name
-------
 Sales
 HR
 Legal`} />
        }
      >
        <p>Departments where nobody earns more than 100000 (an empty department counts).</p>
      </Exercise>
      <Exercise
        hint={<>A subquery finds Kabir's dept_id; exclude Kabir himself.</>}
        solution={
          <Code id="nex3" file="psql" code={`SELECT name
FROM employees
WHERE dept_id = (SELECT dept_id FROM employees WHERE name = 'Kabir')
  AND name <> 'Kabir';`} output={` name
------
 Zoya`} />
        }
      >
        <p>Kabir's teammates, without typing his department's id.</p>
      </Exercise>
      <Exercise
        hint={<>A correlated scalar subquery in SELECT. What does COUNT return when no row matches?</>}
        solution={
          <>
            <Code id="nex4" file="psql" code={`SELECT e.name,
       (SELECT COUNT(*) FROM employees r WHERE r.manager_id = e.id) AS reports
FROM employees e
ORDER BY reports DESC, e.id;`} output={` name  | reports
-------+---------
 Asha  |       5
 Kabir |       1
 Ravi  |       0
 Meera |       0
 Zoya  |       0
 Dev   |       0
 Nina  |       0`} />
            <p>COUNT over zero rows is 0, not NULL, so nobody needs COALESCE here.</p>
          </>
        }
      >
        <p>Every employee with the number of people who report directly to them, most reports first.</p>
      </Exercise>

      <Callout kind="do" title="Practice (about 5 hours)">
        <p>
          1. Solve the four "Write it" exercises above without opening the solutions. 2. Re-do the eight predict-the-count
          questions on paper next week. 3. For every query you write this week that uses NOT IN, ask "can this column be
          NULL?".
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): <a href="https://sqlbolt.com">SQLBolt</a>'s extra
          lessons "Subqueries" and "Unions, Intersections &amp; Exceptions", plus pgexercises "Basic" question "Combining
          results from multiple queries" (UNION). Then <a href="https://pgexercises.com">pgexercises</a> "Joins and
          Subqueries": #7–8 for the first time, then all of it as a second pass, timed, without looking at your first answers;
          and pgexercises "Aggregates" #1–14, second pass.
        </p>
      </Callout>

      <Recap
        items={[
          <>Comparisons with NULL are UNKNOWN. WHERE/ON/HAVING keep only TRUE; CHECK rejects only FALSE.</>,
          <>COUNT(*) counts rows, COUNT(col) non-NULL values, COUNT(DISTINCT col) different non-NULL values: 7, 6, 3 for dept_id.</>,
          <>NOT IN over a subquery containing one NULL returns nothing. Use NOT EXISTS.</>,
          <>A correlated subquery re-runs per outer row; rewrite with GROUP BY + join or a window function when it's slow.</>,
          <>Join row count: Σ count_a × count_b per key, NULLs never match, outer joins add unmatched rows, CROSS = |a| × |b|.</>,
          <>UNION de-duplicates (extra work), UNION ALL doesn't. EXCEPT treats NULLs as equal.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain COUNT(*) vs COUNT(col) vs COUNT(DISTINCT col) using Nina and Asha.</>,
          <>You can explain, with the Legal example, why <code>NOT IN (subquery with a NULL)</code> returns nothing, and give two fixes.</>,
          <>Given two small key lists with duplicates and NULLs, you predict INNER, LEFT, RIGHT, FULL and CROSS row counts correctly on paper.</>,
          <>You can trace a correlated subquery row by row and rewrite it without one.</>,
          <>You solved this lesson's four "Write it" exercises without opening the solutions.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson: Changing data                                               */
/* ------------------------------------------------------------------ */

// Practice copies so the real tables stay intact. Re-run to reset.
const COPY_SQL = `DROP TABLE IF EXISTS emp, dept;
CREATE TABLE dept (LIKE departments INCLUDING ALL);
INSERT INTO dept SELECT * FROM departments;
CREATE TABLE emp (LIKE employees INCLUDING ALL);
INSERT INTO emp SELECT * FROM employees;
ALTER TABLE emp ADD FOREIGN KEY (dept_id) REFERENCES dept(id);`;

const OOPS = `BEGIN;
UPDATE emp SET salary = 0;                  -- meant: WHERE id = 5
SELECT name, salary FROM emp ORDER BY id;   -- everyone is on 0
ROLLBACK;                                   -- undo it all
SELECT name, salary FROM emp ORDER BY id;   -- back to normal`;

const SAL_ROWS = EMP_ROWS.map((r) => [r[1], r[4]]);

const FK_SQL = `-- swap the policy (run COPY_SQL first to reset)
ALTER TABLE emp
  DROP CONSTRAINT emp_dept_id_fkey,
  ADD CONSTRAINT emp_dept_id_fkey
      FOREIGN KEY (dept_id) REFERENCES dept(id)
      ON DELETE CASCADE;          -- or RESTRICT / SET NULL / (nothing)

DELETE FROM dept WHERE id = 3;    -- remove HR`;

const EMP_SHORT = EMP_ROWS.map((r) => [r[0], r[1], r[2]]);

function ModifyBody() {
  return (
    <>
      <Scenario
        title="Payroll day: change the data, break nothing"
        cast={[
          ["emp, dept", "practice copies of employees and departments: wreck them, then re-run the copy script"],
          ["Omar, Priya", "new hires to INSERT"],
          ["HR (dept 3) and Dev", "HR is shut down: what happens to Dev depends on the foreign key's ON DELETE rule"],
          ["BEGIN … ROLLBACK", "your undo button for every risky change"],
        ]}
      >
        <p>
          Up to now you only read data. Today HR wants changes: add two hires, give Sales a raise, remove an employee, close
          the HR department. Writes are where real damage happens: one missing WHERE updates every row. You will practise on
          copies, protect yourself with transactions, and let constraints reject bad data before it gets in.
        </p>
      </Scenario>

      <Callout kind="do" title="Make the practice copies (re-run to reset)">
        <p>
          <code>LIKE … INCLUDING ALL</code> copies the columns, NOT NULL, defaults, CHECKs and the primary key, but not foreign
          keys, so the script adds the department foreign key back. Every example below starts from a fresh copy.
        </p>
      </Callout>
      <Code id="copy" file="copy.sql" code={COPY_SQL} />

      <h2>INSERT: adding rows</h2>
      <p>
        Always name the columns you are filling; then adding a column to the table later doesn't break your INSERT. One
        statement can add many rows. <code>RETURNING</code> (Postgres) hands back the rows you just wrote, which saves a
        second query.
      </p>
      <Code
        id="ins"
        file="psql"
        code={`INSERT INTO emp (id, name, dept_id, manager_id, salary, hired_on)
VALUES (8, 'Omar',  2, 4, 60000, '2024-06-01'),
       (9, 'Priya', 4, 1, 95000, '2024-07-01')
RETURNING id, name, dept_id;`}
        output={` id | name  | dept_id
----+-------+---------
  8 | Omar  |       2
  9 | Priya |       4

INSERT 0 2`}
        note="psql's command tag INSERT 0 2 means 2 rows inserted (the 0 is a historical leftover). Legal finally has someone: Priya."
      />
      <p>
        <strong>INSERT … SELECT</strong> copies the result of a query into a table: here, a salary snapshot of Engineering.
      </p>
      <Code
        id="inssel"
        file="psql"
        code={`CREATE TABLE salary_history (emp_id int, salary int, noted_on date);

INSERT INTO salary_history (emp_id, salary, noted_on)
SELECT id, salary, DATE '2026-01-01'
FROM emp
WHERE dept_id = 1;

SELECT * FROM salary_history ORDER BY emp_id;`}
        output={`CREATE TABLE
INSERT 0 3
 emp_id | salary |  noted_on
--------+--------+------------
      1 | 150000 | 2026-01-01
      2 | 120000 | 2026-01-01
      3 | 120000 | 2026-01-01`}
      />

      <h2>UPDATE: changing rows (and the missing WHERE)</h2>
      <p>
        <code>UPDATE table SET col = expr WHERE condition</code> changes every row where the condition is TRUE. The right-hand
        side can use the old value. Sales gets a 10% raise:
      </p>
      <Code
        id="upd"
        file="psql"
        code={`UPDATE emp
SET salary = salary * 1.10
WHERE dept_id = 2
RETURNING name, salary;`}
        output={` name  | salary
-------+--------
 Kabir |  99000
 Zoya  |  77000

UPDATE 2`}
        note="salary * 1.10 is a numeric; storing it in an int column rounds it to a whole number."
      />
      <p>
        Leave out the WHERE and the condition is "every row". In autocommit mode (the default in psql) that change is
        permanent the moment you press Enter. Inside a transaction you can still take it back:
      </p>
      <Stepper code="oops" after={<Code id="oops" file="oops.sql" code={OOPS} />}>
        <Step line={1} caption={<><b>BEGIN</b> opens a transaction. Nothing you do until COMMIT is visible to anyone else, and all of it can be undone.</>}>
          <Rows title="emp (start)" head={["name", "salary"]} rows={SAL_ROWS} />
        </Step>
        <Step line={2} caption={<><b>UPDATE emp SET salary = 0</b> with no WHERE: psql reports <code>UPDATE 7</code>. That number is your alarm bell: you meant to change one row (Zoya, <code>WHERE id = 5</code>).</>}>
          <Rows title="inside the transaction" head={["name", "salary"]} rows={SAL_ROWS.map((r) => [r[0], 0])} hl={[1, 2, 3, 4, 5, 6, 7]} note="Even Nina's NULL became 0." />
        </Step>
        <Step line={4} caption={<><b>ROLLBACK</b> throws away every change since BEGIN.</>}>
          <Rows title="after ROLLBACK" head={["name", "salary"]} rows={SAL_ROWS} />
        </Step>
      </Stepper>
      <Code
        id="oopsout"
        file="psql"
        code={OOPS}
        output={`BEGIN
UPDATE 7
 name  | salary
-------+--------
 Asha  |      0
 Ravi  |      0
 Meera |      0
 Kabir |      0
 Zoya  |      0
 Dev   |      0
 Nina  |      0
ROLLBACK
 name  | salary
-------+--------
 Asha  | 150000
 Ravi  | 120000
 Meera | 120000
 Kabir |  90000
 Zoya  |  70000
 Dev   |  65000
 Nina  |`}
        note="Real psql output of the script above, run on a fresh copy."
      />
      <Callout kind="tip" title="A routine for every manual UPDATE or DELETE">
        <p>
          1. Write it as a <code>SELECT</code> with the same WHERE and check the rows. 2. <code>BEGIN;</code> 3. Run the
          UPDATE/DELETE and compare the row count with what you expected. 4. <code>COMMIT;</code> only if it matches, else{" "}
          <code>ROLLBACK;</code>. MySQL has a guard rail for this: with <code>sql_safe_updates</code> on, it refuses UPDATE or
          DELETE without a key in the WHERE or a LIMIT (per the MySQL 8 manual).
        </p>
      </Callout>
      <h3>UPDATE using another table</h3>
      <p>
        "Raise everyone in Engineering by 5000", but you only know the department's <em>name</em>. Postgres lets UPDATE join
        other tables with <code>FROM</code>:
      </p>
      <Code
        id="updfrom"
        file="psql"
        code={`UPDATE emp e
SET salary = e.salary + 5000
FROM dept d
WHERE e.dept_id = d.id
  AND d.name = 'Engineering'
RETURNING e.name, e.salary;`}
        output={` name  | salary
-------+--------
 Asha  | 155000
 Ravi  | 125000
 Meera | 125000

UPDATE 3`}
      />
      <p>
        The portable version uses a subquery: <code>WHERE dept_id = (SELECT id FROM dept WHERE name = 'Engineering')</code>.
        MySQL writes the join form as <code>UPDATE emp e JOIN dept d ON e.dept_id = d.id SET e.salary = e.salary + 5000 WHERE
        d.name = 'Engineering'</code> (per the MySQL 8 manual).
      </p>

      <h2>DELETE vs TRUNCATE vs DROP</h2>
      <Code
        id="del"
        file="psql"
        code={`DELETE FROM emp
WHERE salary IS NULL
RETURNING id, name;`}
        output={` id | name
----+------
  7 | Nina

DELETE 1`}
      />
      <p>
        The rows to delete often depend on another table. Two ways, each run on a fresh copy:
      </p>
      <Compare>
        <Side title="Subquery: orphans with no department row">
          <Code
            id="delnx"
            file="psql"
            code={`DELETE FROM emp e
WHERE NOT EXISTS (SELECT 1 FROM dept d
                  WHERE d.id = e.dept_id)
RETURNING e.id, e.name;`}
            output={` id | name
----+------
  7 | Nina

DELETE 1`}
            note="Nina's dept_id is NULL, so no department matches her."
          />
        </Side>
        <Side title="Postgres DELETE … USING: everyone in Sales">
          <Code
            id="delusing"
            file="psql"
            code={`DELETE FROM emp e
USING dept d
WHERE e.dept_id = d.id
  AND d.name = 'Sales'
RETURNING e.id, e.name;`}
            output={` id | name
----+-------
  4 | Kabir
  5 | Zoya

DELETE 2`}
            note="Portable form: WHERE dept_id IN (SELECT id FROM dept WHERE name = 'Sales'). MySQL writes DELETE e FROM emp e JOIN dept d ON … (per the MySQL 8 manual)."
          />
        </Side>
      </Compare>
      <Table
        head={["", "DELETE", "TRUNCATE", "DROP"]}
        rows={[
          ["Removes", "rows matching WHERE (all if none)", "all rows", "the table itself: rows, columns, indexes, grants"],
          ["Kind (DML = changes rows · DDL = changes table structure)", "DML", "DDL", "DDL"],
          ["WHERE / RETURNING", "✓", "✗", "✗"],
          ["Fires row triggers", "✓", "✗ (only TRUNCATE triggers)", "✗"],
          ["Speed on a big table", "slow: touches every row, writes each to the log", "fast: drops the data files", "fast"],
          ["Rollback in Postgres", "✓", "✓ (transactional)", "✓ (transactional)"],
          ["Rollback in MySQL InnoDB", "✓", "✗ implicit commit", "✗ implicit commit"],
          ["Resets the identity / AUTO_INCREMENT counter", "✗", "Postgres: only with RESTART IDENTITY · MySQL: ✓ always", "n/a (table is gone)"],
          ["Referenced by a foreign key", "allowed if no child rows break", "refused; … CASCADE also empties the child tables", "refused; … CASCADE drops only the FK constraint, child rows stay"],
        ]}
      />
      <Code
        id="trfk"
        file="psql"
        code={`TRUNCATE dept;`}
        output={`ERROR:  cannot truncate a table referenced in a foreign key constraint
DETAIL:  Table "emp" references "dept".
HINT:  Truncate table "emp" at the same time, or use TRUNCATE ... CASCADE.`}
        outputKind="runtime"
      />
      <Code
        id="trtx"
        file="psql"
        code={`BEGIN;
TRUNCATE emp;
SELECT count(*) FROM emp;
ROLLBACK;
SELECT count(*) FROM emp;`}
        output={`BEGIN
TRUNCATE TABLE
 count
-------
     0
ROLLBACK
 count
-------
     7`}
        note="In Postgres even TRUNCATE (and DROP) can be rolled back. In MySQL, TRUNCATE and DROP cause an implicit commit, so they can't (per the MySQL 8 manual)."
      />
      <p>
        The HINT above offers <code>CASCADE</code>. It means very different things for TRUNCATE and DROP. Each was run on a
        fresh copy:
      </p>
      <Compare>
        <Side kind="bad" title="TRUNCATE … CASCADE: emp is emptied too">
          <Code
            id="trcasc"
            file="psql"
            code={`TRUNCATE dept CASCADE;
SELECT count(*) AS emp_rows FROM emp;`}
            output={`NOTICE:  truncate cascades to table "emp"
TRUNCATE TABLE
 emp_rows
----------
        0`}
            note="All 7 employees are gone, not just the ones in some department."
          />
        </Side>
        <Side title="DROP TABLE … CASCADE: only the FK goes">
          <Code
            id="dropcasc"
            file="psql"
            code={`DROP TABLE dept CASCADE;
SELECT count(*) AS emp_rows FROM emp;`}
            output={`NOTICE:  drop cascades to constraint emp_dept_id_fkey on table emp
DROP TABLE
 emp_rows
----------
        7`}
            note="emp keeps its 7 rows; their dept_id values now point at nothing."
          />
        </Side>
      </Compare>
      <h3>Identity counters after TRUNCATE</h3>
      <Code
        id="identity"
        file="psql"
        code={`CREATE TABLE tickets (id int GENERATED ALWAYS AS IDENTITY, note text);
INSERT INTO tickets (note) VALUES ('a'), ('b');      -- ids 1, 2
TRUNCATE tickets;
INSERT INTO tickets (note) VALUES ('c') RETURNING id;
TRUNCATE tickets RESTART IDENTITY;
INSERT INTO tickets (note) VALUES ('d') RETURNING id;`}
        output={`CREATE TABLE
INSERT 0 2
TRUNCATE TABLE
 id
----
  3

INSERT 0 1
TRUNCATE TABLE
 id
----
  1

INSERT 0 1`}
        note="Postgres TRUNCATE keeps the counter going (next id 3) unless you add RESTART IDENTITY. MySQL's TRUNCATE always resets AUTO_INCREMENT to its start value (per the MySQL 8 manual); DELETE resets it in neither."
      />

      <h2>UPSERT: insert, or update if it already exists</h2>
      <p>
        A sync job sends "Dev, salary 70000". If Dev exists, update him; if not, insert him. A plain INSERT fails on the
        primary key:
      </p>
      <Code
        id="dup"
        file="psql"
        code={`INSERT INTO emp (id, name, dept_id, manager_id, salary, hired_on)
VALUES (6, 'Dev', 3, 1, 70000, '2023-05-05');`}
        output={`ERROR:  duplicate key value violates unique constraint "emp_pkey"
DETAIL:  Key (id)=(6) already exists.`}
        outputKind="runtime"
      />
      <Code
        id="upsert"
        file="psql"
        code={`INSERT INTO emp (id, name, dept_id, manager_id, salary, hired_on)
VALUES (6, 'Dev',  3, 1, 70000, '2023-05-05'),
       (8, 'Omar', 2, 4, 60000, '2024-06-01')
ON CONFLICT (id) DO UPDATE
SET salary = EXCLUDED.salary
RETURNING id, name, salary;`}
        hl="4-5"
        output={` id | name | salary
----+------+--------
  6 | Dev  |  70000
  8 | Omar |  60000

INSERT 0 2`}
        note="Dev existed, so his row was updated (65000 → 70000); Omar didn't, so he was inserted. EXCLUDED is the row you tried to insert."
      />
      <Flow
        caption={<>What <code>INSERT … ON CONFLICT (id) DO UPDATE</code> does for each incoming row. The database checks and inserts in one step, so two sessions can't both insert Omar.</>}
        chart={`flowchart TD
  R["incoming row<br/>(6, Dev, 70000)"] --> C{"a row with id 6<br/>already exists?"}
  C -- "no (Omar, id 8)" --> I["INSERT it"]
  C -- "yes (Dev)" --> P{"DO UPDATE or<br/>DO NOTHING?"}
  P -- "DO UPDATE" --> U["UPDATE existing row<br/>SET salary = EXCLUDED.salary"]
  P -- "DO NOTHING" --> S["skip silently<br/>(INSERT 0 0)"]`}
      />
      <Callout kind="modern" title="The MySQL version">
        <p>
          Per the MySQL 8 manual: <code>INSERT INTO emp (…) VALUES (…) AS new ON DUPLICATE KEY UPDATE salary = new.salary;</code>.
          The row alias form arrived in 8.0.19; older code writes <code>salary = VALUES(salary)</code>, now deprecated. It
          fires on a conflict with <em>any</em> unique key (you can't name one), and <code>INSERT IGNORE</code> is the rough
          equivalent of DO NOTHING (it also turns some other errors into warnings).
        </p>
      </Callout>
      <Callout kind="warn" title="Why not SELECT, then INSERT or UPDATE?">
        <p>
          Two sessions can both SELECT, both see "Omar doesn't exist", and both INSERT: one fails, or with no unique key you
          get two Omars. ON CONFLICT uses the unique key to check and insert in one step, so nothing can sneak in between.
          This "two sessions step on each other" problem comes back as a{" "}
          <Later href="#/dbms/acid" lesson="Transactions and ACID">race condition (two writers reach the same row at the same
          moment)</Later>, and again in <a href="#/dbms/seat-booking">seat booking</a>.
        </p>
      </Callout>

      <h2>Constraints: let the database say no</h2>
      <p>
        Application code has bugs; constraints are checked on every write from every program. Each one below rejected a bad
        write on our copy:
      </p>
      <Table
        head={["Constraint", "Rule", "Bad write it stops"]}
        rows={[
          ["PRIMARY KEY", "unique and NOT NULL; one per table", "a second employee with id 6; a department with id NULL"],
          ["NOT NULL", "value required", "an employee with no name"],
          ["UNIQUE", "no two rows equal (NULLs allowed, many)", "a second department called 'Sales'"],
          ["CHECK", "expression must not be FALSE", "salary = -5"],
          ["FOREIGN KEY", "value must exist in the parent table (or be NULL)", "dept_id = 9, which doesn't exist"],
        ]}
      />
      <Code
        id="cons"
        file="psql"
        code={`INSERT INTO emp (id, name, hired_on) VALUES (8, NULL, '2024-06-01');

ALTER TABLE emp ADD CONSTRAINT salary_positive CHECK (salary > 0);
UPDATE emp SET salary = -5 WHERE id = 6;

ALTER TABLE dept ADD CONSTRAINT dept_name_unique UNIQUE (name);
INSERT INTO dept VALUES (5, 'Sales');

INSERT INTO emp (id, name, dept_id, hired_on) VALUES (8, 'Omar', 9, '2024-06-01');`}
        output={`ERROR:  null value in column "name" of relation "emp" violates not-null constraint
DETAIL:  Failing row contains (8, null, null, null, null, 2024-06-01).
ALTER TABLE
ERROR:  new row for relation "emp" violates check constraint "salary_positive"
DETAIL:  Failing row contains (6, Dev, 3, 1, -5, 2023-05-05).
ALTER TABLE
ERROR:  duplicate key value violates unique constraint "dept_name_unique"
DETAIL:  Key (name)=(Sales) already exists.
ERROR:  insert or update on table "emp" violates foreign key constraint "emp_dept_id_fkey"
DETAIL:  Key (dept_id)=(9) is not present in table "dept".`}
        outputKind="runtime"
      />

      <h2>Foreign keys: what happens when the parent row goes?</h2>
      <p>
        HR (department 3) is being closed and Dev works there. A foreign key's <code>ON DELETE</code> rule decides what
        deleting the parent does to the children. Same DELETE, four outcomes:
      </p>
      <Stepper code="fk" after={<Code id="fk" file="close_hr.sql" code={FK_SQL} />}>
        <Step caption={<>Before: Dev (id 6) has <code>dept_id = 3</code>.</>}>
          <Rows title="emp (before)" head={["id", "name", "dept_id"]} rows={EMP_SHORT} hl={[6]} />
        </Step>
        <Step line={8} caption={<><b>No rule (NO ACTION, the default)</b> or <b>RESTRICT</b>: the DELETE fails, nothing changes. NO ACTION checks at the end of the statement (and can be deferred to COMMIT); RESTRICT checks immediately. The error text differs slightly.</>}>
          <Rows title="emp (unchanged)" head={["id", "name", "dept_id"]} rows={EMP_SHORT} hl={[6]} note={<>ERROR: update or delete on table "dept" violates foreign key constraint "emp_dept_id_fkey" on table "emp"<br />DETAIL: Key (id)=(3) is still referenced from table "emp".</>} />
        </Step>
        <Step line="6,8" caption={<><b>ON DELETE CASCADE</b>: deleting HR also deletes every employee in HR. Dev is gone. psql still says <code>DELETE 1</code>: the tag counts only the dept row.</>}>
          <Rows title="emp (after CASCADE)" head={["id", "name", "dept_id"]} rows={EMP_SHORT} dim={[6]} />
        </Step>
        <Step line="6,8" caption={<><b>ON DELETE SET NULL</b>: HR is deleted, Dev stays but now has <code>dept_id</code> NULL, just like Nina.</>}>
          <Rows title="emp (after SET NULL)" head={["id", "name", "dept_id"]} rows={EMP_SHORT.map((r) => (r[0] === 6 ? [6, "Dev", null] : r))} hl={[6]} />
        </Step>
      </Stepper>
      <Code
        id="fkout"
        file="psql"
        code={`-- 1. default rule (NO ACTION)
DELETE FROM dept WHERE id = 3;

-- 2. switch to RESTRICT and try again
ALTER TABLE emp
  DROP CONSTRAINT emp_dept_id_fkey,
  ADD CONSTRAINT emp_dept_id_fkey
      FOREIGN KEY (dept_id) REFERENCES dept(id) ON DELETE RESTRICT;
DELETE FROM dept WHERE id = 3;

-- 3. switch to CASCADE and try again
ALTER TABLE emp
  DROP CONSTRAINT emp_dept_id_fkey,
  ADD CONSTRAINT emp_dept_id_fkey
      FOREIGN KEY (dept_id) REFERENCES dept(id) ON DELETE CASCADE;
DELETE FROM dept WHERE id = 3;
SELECT id, name, dept_id FROM emp ORDER BY id;`}
        output={`ERROR:  update or delete on table "dept" violates foreign key constraint "emp_dept_id_fkey" on table "emp"
DETAIL:  Key (id)=(3) is still referenced from table "emp".
ALTER TABLE
ERROR:  update or delete on table "dept" violates RESTRICT setting of foreign key constraint "emp_dept_id_fkey" on table "emp"
DETAIL:  Key (id)=(3) is referenced from table "emp".
ALTER TABLE
DELETE 1
 id | name  | dept_id
----+-------+---------
  1 | Asha  |       1
  2 | Ravi  |       1
  3 | Meera |       1
  4 | Kabir |       2
  5 | Zoya  |       2
  7 | Nina  |`}
        outputKind="runtime"
      />
      <Table
        head={["Rule", "Deleting HR does", "Use when"]}
        rows={[
          ["NO ACTION (default) / RESTRICT", "refuses", "children must be dealt with deliberately (employees, orders, payments)"],
          ["CASCADE", "deletes Dev too", "children are part of the parent (order → order_items)"],
          ["SET NULL", "keeps Dev, dept_id NULL", "the link is optional (employee's team, a post's category)"],
          ["SET DEFAULT", "sets Dev's dept_id to the column default", "there is a sensible 'unassigned' parent row"],
        ]}
      />

      <h2>Transactions: all or nothing</h2>
      <p>
        A <strong>transaction</strong> groups statements so they succeed or fail together: <code>BEGIN</code> …{" "}
        <code>COMMIT</code> keeps them, <code>ROLLBACK</code> discards them. In Postgres, once any statement inside fails,
        the whole transaction is <em>aborted</em>: every later statement is refused until you ROLLBACK.
      </p>
      <Code
        id="abort"
        file="psql"
        code={`BEGIN;
UPDATE emp SET salary = 75000 WHERE id = 5;
INSERT INTO emp (id, name, hired_on) VALUES (5, 'Zoya', '2025-01-01');
SELECT salary FROM emp WHERE id = 5;
ROLLBACK;
SELECT salary FROM emp WHERE id = 5;`}
        output={`BEGIN
UPDATE 1
ERROR:  duplicate key value violates unique constraint "emp_pkey"
DETAIL:  Key (id)=(5) already exists.
ERROR:  current transaction is aborted, commands ignored until end of transaction block
ROLLBACK
 salary
--------
  70000`}
        note="Zoya's raise was rolled back with everything else."
      />
      <p>
        A <strong>SAVEPOINT</strong> is a bookmark inside a transaction: <code>ROLLBACK TO</code> it undoes only the work
        after the bookmark.
      </p>
      <Flow
        caption={<>Keep Zoya's raise, undo an accidental delete, commit. Real run: afterwards Kabir is 90000 and Zoya 75000.</>}
        chart={`sequenceDiagram
  participant You
  participant DB as Postgres
  You->>DB: BEGIN
  You->>DB: UPDATE emp SET salary = 75000 WHERE id = 5
  DB-->>You: UPDATE 1
  You->>DB: SAVEPOINT before_cleanup
  You->>DB: DELETE FROM emp WHERE dept_id = 2
  DB-->>You: DELETE 2 (oops: Kabir and Zoya)
  You->>DB: ROLLBACK TO SAVEPOINT before_cleanup
  Note over DB: the DELETE is undone, the raise is kept
  You->>DB: COMMIT
  DB-->>You: Zoya 75000 saved, Kabir untouched`}
      />
      <Code
        id="savepoint"
        file="psql"
        code={`BEGIN;
UPDATE emp SET salary = 75000 WHERE id = 5;
SAVEPOINT before_cleanup;
DELETE FROM emp WHERE dept_id = 2;           -- oops
ROLLBACK TO SAVEPOINT before_cleanup;
COMMIT;
SELECT name, salary FROM emp WHERE dept_id = 2 ORDER BY id;`}
        output={`BEGIN
UPDATE 1
SAVEPOINT
DELETE 2
ROLLBACK
COMMIT
 name  | salary
-------+--------
 Kabir |  90000
 Zoya  |  75000`}
        note="psql prints ROLLBACK for ROLLBACK TO SAVEPOINT. The transaction stayed usable and COMMIT kept the raise."
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="A NULL salary and a CHECK" tag="CHECK" q="With CHECK (salary > 0) in place, what does this do?" code={`UPDATE emp SET salary = NULL WHERE id = 6;`} output={`UPDATE 1`}>
        <p>
          It succeeds. <code>NULL &gt; 0</code> is UNKNOWN, and CHECK rejects only FALSE. If salary must be present, add{" "}
          <code>NOT NULL</code> as well.
        </p>
      </Trap>
      <Trap n={2} title="Delete everyone outside Engineering" tag="NULL" code={`DELETE FROM emp WHERE dept_id <> 1 RETURNING name;`} output={` name
-------
 Kabir
 Zoya
 Dev

DELETE 3`}>
        <p>
          Nina survives: <code>NULL &lt;&gt; 1</code> is unknown. If she should go too, write{" "}
          <code>WHERE dept_id IS DISTINCT FROM 1</code>.
        </p>
      </Trap>
      <Trap n={3} title="Fixing NULL salaries" tag="NULL" code={`UPDATE emp SET salary = 50000 WHERE salary = NULL;`} output={`UPDATE 0`}>
        <p>
          <code>= NULL</code> is never true, so nothing is updated. <code>WHERE salary IS NULL</code> updates Nina. The{" "}
          <code>UPDATE 0</code> tag is the clue: always read the count.
        </p>
      </Trap>
      <Trap n={4} title="UNIQUE and NULL" tag="UNIQUE" code={`CREATE TABLE badges (code text UNIQUE);
INSERT INTO badges VALUES (NULL), (NULL);
SELECT count(*) FROM badges;`} output={` count
-------
     2`}>
        <p>
          Both inserts succeed: NULLs are not equal to each other, so they don't collide. Postgres 15+ lets you say{" "}
          <code>UNIQUE NULLS NOT DISTINCT</code> if you want at most one NULL.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="DELETE vs TRUNCATE vs DROP?">
        <p>
          <strong>Definition:</strong> DELETE removes chosen rows (DML); TRUNCATE removes all rows but keeps the table (DDL);
          DROP removes the table itself (DDL).
        </p>
        <p>
          <strong>Mechanism:</strong> DELETE visits and logs every row, fires row triggers, supports WHERE and RETURNING.
          TRUNCATE swaps in empty data files, so it is near-instant on huge tables, and fires no row triggers. DROP removes
          the table definition, indexes and grants too.
        </p>
        <p>
          <strong>Trade-off:</strong> DELETE for selective removal; TRUNCATE to empty a staging table fast; both are refused while
          a foreign key points at the table. With CASCADE they differ sharply: <code>TRUNCATE dept CASCADE</code> empties
          emp too (all 7 rows), <code>DROP TABLE dept CASCADE</code> removes only the foreign-key constraint (emp keeps its
          rows). Postgres TRUNCATE keeps identity counters unless you add RESTART IDENTITY; MySQL's resets AUTO_INCREMENT.
        </p>
        <p>
          <strong>Real system:</strong> in Postgres all three can be rolled back inside a transaction (we rolled back a
          TRUNCATE of emp). In MySQL, TRUNCATE and DROP commit implicitly and can't be rolled back (per the MySQL 8 manual).
        </p>
      </QA>
      <QA level="mid" q="How do you implement an upsert, and why not check first?">
        <p>
          <strong>Definition:</strong> insert a row, or update it if a row with the same key already exists.
        </p>
        <p>
          <strong>Mechanism:</strong> Postgres <code>INSERT … ON CONFLICT (key) DO UPDATE SET col = EXCLUDED.col</code>;
          MySQL <code>INSERT … ON DUPLICATE KEY UPDATE</code>. The unique key lets the database check and insert in one step.
        </p>
        <p>
          <strong>Trade-off:</strong> SELECT-then-INSERT leaves a gap between the check and the insert, where two sessions can both insert. Upsert needs a
          unique constraint on the conflict column(s).
        </p>
        <p>
          <strong>Real system:</strong> idempotent APIs store a request id under a UNIQUE constraint and use DO NOTHING, so a
          retried payment request is recorded once.
        </p>
      </QA>
      <QA level="mid" q="When would you use ON DELETE CASCADE, SET NULL or RESTRICT?">
        <p>
          <strong>Definition:</strong> the rule a foreign key applies to child rows when the parent row is deleted.
        </p>
        <p>
          <strong>Mechanism:</strong> deleting HR (dept 3): RESTRICT / NO ACTION refuse; CASCADE also deletes Dev; SET NULL
          keeps Dev with dept_id NULL.
        </p>
        <p>
          <strong>Trade-off:</strong> CASCADE is convenient but one DELETE can silently remove thousands of rows down a chain.
          RESTRICT forces a deliberate decision. SET NULL keeps history but creates orphans you must handle in queries.
        </p>
        <p>
          <strong>Real system:</strong> order_items CASCADE from orders; orders RESTRICT on customers (money records must
          never vanish); many products avoid hard deletes entirely with a <code>deleted_at</code> column (soft delete).
        </p>
      </QA>
      <QA level="basic" q="What is a transaction, and how does it protect a manual data fix?">
        <p>
          <strong>Definition:</strong> a group of statements that commit together or not at all.
        </p>
        <p>
          <strong>Mechanism:</strong> BEGIN starts it; changes are invisible to others until COMMIT; ROLLBACK discards them.
          In Postgres an error aborts the whole transaction; SAVEPOINTs allow partial rollback.
        </p>
        <p>
          <strong>Trade-off:</strong> a long open transaction holds row locks and blocks other writers, so check, then
          COMMIT or ROLLBACK promptly.
        </p>
        <p>
          <strong>Real system:</strong> the "UPDATE 7 instead of UPDATE 1" moment: inside BEGIN it's a ROLLBACK; in
          autocommit it's a restore from backup. <a href="#/dbms/acid-internals">DB-3</a> explains how Postgres makes this work underneath.
        </p>
      </QA>

      <h2>Write it yourself</h2>
      <p>Run the copy script first, so these change <code>emp</code> and <code>dept</code>, not the real tables.</p>
      <Exercise
        hint={<>Name every column you fill, and use RETURNING to see the new row.</>}
        solution={
          <Code id="mex1" file="psql" code={`INSERT INTO emp (id, name, dept_id, manager_id, salary, hired_on)
VALUES (10, 'Arjun', 3, 6, 55000, '2025-03-01')
RETURNING id, name, dept_id;`} output={` id | name  | dept_id
----+-------+---------
 10 | Arjun |       3

INSERT 0 1`} />
        }
      >
        <p>Add Arjun (id 10) to HR, reporting to Dev, salary 55000, hired 1 March 2025, and show his id, name and team.</p>
      </Exercise>
      <Exercise
        hint={<>BEGIN first. One UPDATE with two conditions, RETURNING to check, then ROLLBACK.</>}
        solution={
          <Code id="mex2" file="psql" code={`BEGIN;
UPDATE emp SET salary = salary * 1.05
WHERE dept_id = 1 AND salary < 130000
RETURNING name, salary;
ROLLBACK;`} output={`BEGIN
 name  | salary
-------+--------
 Ravi  | 126000
 Meera | 126000

UPDATE 2
ROLLBACK`} />
        }
      >
        <p>
          Try a 5% raise for Engineering people earning under 130000, check who changed, then undo it. (Asha, at 150000,
          must not change.)
        </p>
      </Exercise>
      <Exercise
        hint={<>The test for a missing value is not <code>= NULL</code>.</>}
        solution={
          <Code id="mex3" file="psql" code={`DELETE FROM emp
WHERE salary IS NULL
RETURNING id, name;`} output={` id | name
----+------
  7 | Nina

DELETE 1`} />
        }
      >
        <p>Delete every employee who has no salary, and show who was removed.</p>
      </Exercise>
      <Exercise
        hint={<>INSERT … ON CONFLICT (id) DO UPDATE, using EXCLUDED.</>}
        solution={
          <Code id="mex4" file="psql" code={`INSERT INTO emp (id, name, dept_id, manager_id, salary, hired_on)
VALUES (5, 'Zoya', 2, 4, 75000, '2022-02-20')
ON CONFLICT (id) DO UPDATE
SET salary = EXCLUDED.salary
RETURNING id, name, salary;`} output={` id | name | salary
----+------+--------
  5 | Zoya |  75000

INSERT 0 1`} />
        }
      >
        <p>A sync job sends "Zoya, id 5, salary 75000". Write one statement that updates her if she exists, or inserts her if not.</p>
      </Exercise>

      <Callout kind="do" title="Practice (about 4 hours)">
        <p>
          1. Solve the four "Write it" exercises above without opening the solutions, each inside{" "}
          <code>BEGIN … ROLLBACK</code> first. 2. On the emp/dept copies, redo the HR deletion under all four ON DELETE rules
          from memory. 3. Write an upsert for "set Zoya's salary to 80000, insert her if missing".
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): <a href="https://pgexercises.com">pgexercises</a>{" "}
          "Modifying data" (all questions). Do each one inside <code>BEGIN … ROLLBACK</code> first, check the row count, then
          run it for real.
        </p>
      </Callout>

      <Recap
        items={[
          <>Name the columns in INSERT; use multi-row VALUES and INSERT … SELECT; RETURNING shows what you wrote.</>,
          <>Every manual UPDATE/DELETE: SELECT first, BEGIN, check the row count, then COMMIT or ROLLBACK.</>,
          <>DELETE = rows, logged, WHERE-able; TRUNCATE = all rows, fast; DROP = the table. Postgres can roll back all three.</>,
          <>Upsert with ON CONFLICT … DO UPDATE / DO NOTHING (MySQL: ON DUPLICATE KEY UPDATE), never SELECT-then-INSERT.</>,
          <>Constraints reject bad data from every program; CHECK lets NULL through, UNIQUE allows many NULLs.</>,
          <>ON DELETE: NO ACTION/RESTRICT refuse, CASCADE deletes children, SET NULL orphans them.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain DELETE vs TRUNCATE vs DROP, including rollback in Postgres vs MySQL.</>,
          <>You can say what deleting department 3 does under NO ACTION, RESTRICT, CASCADE and SET NULL, and show it on the copies.</>,
          <>You can write an upsert in Postgres syntax from memory and explain why it beats SELECT-then-INSERT.</>,
          <>You always wrap manual writes in BEGIN … ROLLBACK/COMMIT and read the row count.</>,
          <>You solved this lesson's four "Write it" exercises without opening the solutions.</>,
        ]}
      />
    </>
  );
}

export const SQL_DRILL: CoreLesson[] = [
  {
    id: "nulls-subqueries",
    title: "NULLs, COUNT and subqueries",
    module: "SQL-2 · Drill",
    step: "SQL-2",
    tier: 1,
    lede: "The questions that catch people: three-valued logic, COUNT variants, NOT IN with a NULL, correlated subqueries, and predicting join row counts.",
    Body: NullsBody,
  },
  {
    id: "modify",
    title: "Changing data: INSERT, UPDATE, DELETE",
    module: "SQL-2 · Drill",
    step: "SQL-2",
    tier: 1,
    lede: "Write data without wrecking it: INSERT, UPDATE, DELETE, upserts, constraints, foreign-key cascades, and transactions as your undo button.",
    Body: ModifyBody,
  },
];
