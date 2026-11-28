import { Callout, Code, Compare, Deep, Exercise, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// SQL-3: window functions (ranking; LAG/LEAD and frames) and CTEs including
// recursive ones. Every query was run on PostgreSQL 18 against COMPANY_SQL;
// the result tables are its real output.

/* ------------------------------------------------------------------ */
/* Lesson: Window functions: ranking                                   */
/* ------------------------------------------------------------------ */

const WIN_MAIN = `SELECT name, dept_id, salary,
       AVG(salary) OVER (PARTITION BY dept_id)::int AS dept_avg
FROM employees
ORDER BY dept_id, id;`;

const WIN_BASE: (string | number | null)[][] = [
  ["Asha", 1, 150000],
  ["Ravi", 1, 120000],
  ["Meera", 1, 120000],
  ["Kabir", 2, 90000],
  ["Zoya", 2, 70000],
  ["Dev", 3, 65000],
  ["Nina", null, null],
];
const AVG_OF: Record<string, number | null> = { "1": 130000, "2": 80000, "3": 65000, null: null };

const RANKS = `SELECT name, salary,
       ROW_NUMBER() OVER (ORDER BY salary DESC, id) AS row_number,
       RANK()       OVER (ORDER BY salary DESC)     AS rank,
       DENSE_RANK() OVER (ORDER BY salary DESC)     AS dense_rank
FROM employees
WHERE salary IS NOT NULL
ORDER BY row_number;`;

function RankingBody() {
  return (
    <>
      <Scenario
        title="Appraisal season: rank people without losing them"
        cast={[
          ["employees", "7 rows we want to rank, compare and total, while keeping every row"],
          ["Ravi & Meera", "tie at 120000: ROW_NUMBER, RANK and DENSE_RANK disagree about them"],
          ["Nina", "salary NULL: Postgres sorts her first in DESC order unless you say otherwise"],
          ["dept_id", "the partition key: each department is ranked on its own"],
        ]}
      >
        <p>
          HR wants a sheet with every employee on it plus, on each row, their department's average, their rank in the
          company, their rank in their team, and their share of the team's payroll. GROUP BY can't do it: it squashes each
          team to one row. <strong>Window functions</strong> compute across a set of rows and write the answer next to{" "}
          <em>each</em> row, so nobody disappears.
        </p>
      </Scenario>

      <h2>GROUP BY collapses rows; a window keeps them</h2>
      <Compare>
        <Side title="GROUP BY: 4 rows">
          <Code
            id="gb"
            file="psql"
            code={`SELECT dept_id, AVG(salary)::int AS dept_avg
FROM employees
GROUP BY dept_id
ORDER BY dept_id;`}
            output={` dept_id | dept_avg
---------+----------
       1 |   130000
       2 |    80000
       3 |    65000
         |`}
            note="One row per team. The names are gone."
          />
        </Side>
        <Side title="Window: 7 rows">
          <Code
            id="win"
            file="psql"
            code={WIN_MAIN}
            output={` name  | dept_id | salary | dept_avg
-------+---------+--------+----------
 Asha  |       1 | 150000 |   130000
 Ravi  |       1 | 120000 |   130000
 Meera |       1 | 120000 |   130000
 Kabir |       2 |  90000 |    80000
 Zoya  |       2 |  70000 |    80000
 Dev   |       3 |  65000 |    65000
 Nina  |         |        |`}
            note="Every person stays; the team average is written next to each."
          />
        </Side>
      </Compare>
      <p>
        The magic word is <code>OVER (…)</code>. It turns an aggregate like <code>AVG</code> into a window function. Inside
        the parentheses, <code>PARTITION BY</code> says which rows belong together. Step through how Postgres builds the
        right-hand result.
      </p>
      <Stepper code="wmain" after={<Code id="wmain" file="dept_avg_window.sql" code={WIN_MAIN} />}>
        <Step line={3} caption={<><b>FROM employees</b>: 7 rows. Any WHERE, GROUP BY and HAVING would run here, before any window function.</>}>
          <Rows title="input rows" head={["name", "dept_id", "salary"]} rows={WIN_BASE} />
        </Step>
        <Step line={2} caption={<><b>PARTITION BY dept_id</b> splits the rows into 4 partitions: Engineering (3), Sales (2), HR (1), and Nina's NULL partition (1). Unlike GROUP BY, the rows are <em>not</em> merged.</>}>
          <Rows title="partitions (highlight alternates)" head={["partition", "name", "salary"]} rows={WIN_BASE.map((r) => [r[1], r[0], r[2]])} hl={[1, 2, 3, 6]} />
        </Step>
        <Step line={2} caption={<><b>AVG(salary)</b> is computed once per partition: 130000, 80000, 65000, and NULL for Nina's partition (her only salary is NULL).</>}>
          <Rows title="one value per partition" head={["partition", "rows", "AVG(salary)"]} rows={[[1, 3, 130000], [2, 2, 80000], [3, 1, 65000], [null, 1, null]]} />
        </Step>
        <Step line="1-2" caption={<>Each row gets its own partition's value in a new column. <b>7 rows in, 7 rows out.</b> Then ORDER BY sorts the final result.</>}>
          <Rows title="result" head={["name", "dept_id", "salary", "dept_avg"]} rows={WIN_BASE.map((r) => [...r, AVG_OF[String(r[1])]])} />
        </Step>
      </Stepper>

      <h2>OVER (): the whole table is one window</h2>
      <p>
        Empty parentheses mean "one partition containing every row". Handy for "share of the total" columns:
      </p>
      <Code
        id="overempty"
        file="psql"
        code={`SELECT name, salary,
       SUM(salary) OVER () AS company_total,
       COUNT(*)    OVER () AS headcount
FROM employees
ORDER BY id;`}
        output={` name  | salary | company_total | headcount
-------+--------+---------------+-----------
 Asha  | 150000 |        615000 |         7
 Ravi  | 120000 |        615000 |         7
 Meera | 120000 |        615000 |         7
 Kabir |  90000 |        615000 |         7
 Zoya  |  70000 |        615000 |         7
 Dev   |  65000 |        615000 |         7
 Nina  |        |        615000 |         7`}
      />

      <h2>ORDER BY inside OVER: ranking</h2>
      <p>
        Ranking functions need an order: <code>OVER (ORDER BY salary DESC)</code> means "number the rows from highest
        salary down". This ORDER BY is only for the window; the final output order still comes from the query's own ORDER BY.
        First trap: Nina.
      </p>
      <Code
        id="rnnull"
        file="psql"
        code={`SELECT name, salary,
       ROW_NUMBER() OVER (ORDER BY salary DESC) AS rn
FROM employees;`}
        output={` name  | salary | rn
-------+--------+----
 Nina  |        |  1
 Asha  | 150000 |  2
 Ravi  | 120000 |  3
 Meera | 120000 |  4
 Kabir |  90000 |  5
 Zoya  |  70000 |  6
 Dev   |  65000 |  7`}
        note="Postgres sorts NULL as larger than any value, so DESC puts Nina at number 1. Use ORDER BY salary DESC NULLS LAST, or filter salary IS NOT NULL. (Ravi 3 and Meera 4 could just as well come out swapped: nothing breaks their tie.)"
      />

      <h2>ROW_NUMBER vs RANK vs DENSE_RANK</h2>
      <p>
        The three ranking functions differ only in how they treat <strong>ties</strong>, so Ravi and Meera are the whole
        story:
      </p>
      <Points>
        <li>
          <code>ROW_NUMBER()</code>: 1, 2, 3, 4… always unique. Tied rows get different numbers, in an order the database
          picks unless you add a tie-breaker (here <code>id</code>, so Ravi gets 2).
        </li>
        <li>
          <code>RANK()</code>: ties share a number, then it <em>skips</em>: 1, 2, 2, 4. "Kabir is 4th because three people
          are ahead of him."
        </li>
        <li>
          <code>DENSE_RANK()</code>: ties share a number, no gap: 1, 2, 2, 3. "Kabir has the 3rd-highest salary value."
        </li>
      </Points>
      <Code
        id="ranks"
        file="psql"
        code={RANKS}
        output={` name  | salary | row_number | rank | dense_rank
-------+--------+------------+------+------------
 Asha  | 150000 |          1 |    1 |          1
 Ravi  | 120000 |          2 |    2 |          2
 Meera | 120000 |          3 |    2 |          2
 Kabir |  90000 |          4 |    4 |          3
 Zoya  |  70000 |          5 |    5 |          4
 Dev   |  65000 |          6 |    6 |          5`}
      />
      <Flow
        caption={<>How each function numbers the same sorted list. The tie at 120000 is where they split; everything after the tie shows the difference.</>}
        chart={`flowchart LR
  A["Asha 150000"] --> T["Ravi 120000<br/>Meera 120000<br/>(tie)"]
  T --> K["Kabir 90000"]
  T -.->|"ROW_NUMBER"| R1["Ravi 2, Meera 3<br/>Kabir 4"]
  T -.->|"RANK"| R2["Ravi 2, Meera 2<br/>Kabir 4 (gap)"]
  T -.->|"DENSE_RANK"| R3["Ravi 2, Meera 2<br/>Kabir 3 (no gap)"]`}
      />
      <Callout kind="tip" title="Which one does the interviewer want?">
        <p>
          "Nth highest <em>salary</em>" means distinct values: DENSE_RANK. "Top N <em>employees</em>, exactly N rows":
          ROW_NUMBER with a tie-breaker. "Olympic-style position (two golds, no silver)": RANK. Say out loud how you are
          treating ties before you write the query; it's often the point of the question.
        </p>
      </Callout>

      <h2>PARTITION BY + ORDER BY: rank within each team</h2>
      <Code
        id="prank"
        file="psql"
        code={`SELECT name, dept_id, salary,
       RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rank_in_dept
FROM employees
WHERE dept_id IS NOT NULL
ORDER BY dept_id, rank_in_dept, name;`}
        output={` name  | dept_id | salary | rank_in_dept
-------+---------+--------+--------------
 Asha  |       1 | 150000 |            1
 Meera |       1 | 120000 |            2
 Ravi  |       1 | 120000 |            2
 Kabir |       2 |  90000 |            1
 Zoya  |       2 |  70000 |            2
 Dev   |       3 |  65000 |            1`}
        note="Numbering restarts at 1 in each department."
      />
      <Deep title="NTILE: split rows into equal bands">
      <Code
        id="ntile"
        file="psql"
        code={`SELECT name, salary,
       NTILE(3) OVER (ORDER BY salary DESC, id) AS band
FROM employees
WHERE salary IS NOT NULL
ORDER BY salary DESC, id;`}
        output={` name  | salary | band
-------+--------+------
 Asha  | 150000 |    1
 Ravi  | 120000 |    1
 Meera | 120000 |    2
 Kabir |  90000 |    2
 Zoya  |  70000 |    3
 Dev   |  65000 |    3`}
        note="6 rows into 3 bands of 2. NTILE cuts by row count, not by value: Ravi and Meera earn the same but land in different bands."
      />
      </Deep>

      <h2>Top-N per group: top 2 salaries in each department</h2>
      <p>
        One of the most-asked SQL questions (LeetCode 185 asks for the top three; it is pattern 2 in the{" "}
        <a href="#/sql/patterns-rank">ranking &amp; comparison patterns</a>). Rank inside each department, then keep
        ranks ≤ 2. The rank has to be computed in an inner query because you can't filter on a window function in the same
        SELECT (next section).
      </p>
      <p>
        The query below writes that inner query as a <strong>CTE</strong>: <code>WITH ranked AS (…)</code> gives the inner
        query a name, and the main query underneath reads <code>ranked</code> as if it were a table. It is the derived table
        from the <a href="#/sql/nulls-subqueries">subqueries lesson</a>, moved to the top instead of nested inside FROM.
        The <a href="#/sql/ctes">CTEs lesson</a> covers WITH fully.
      </p>
      <Code
        id="topn"
        file="psql"
        code={`WITH ranked AS (
  SELECT d.name AS dept, e.name, e.salary,
         DENSE_RANK() OVER (PARTITION BY e.dept_id
                            ORDER BY e.salary DESC) AS rnk
  FROM employees e
  JOIN departments d ON d.id = e.dept_id
)
SELECT dept, name, salary, rnk
FROM ranked
WHERE rnk <= 2
ORDER BY dept, rnk, name;`}
        hl="3-4,10"
        output={`    dept     | name  | salary | rnk
-------------+-------+--------+-----
 Engineering | Asha  | 150000 |   1
 Engineering | Meera | 120000 |   2
 Engineering | Ravi  | 120000 |   2
 HR          | Dev   |  65000 |   1
 Sales       | Kabir |  90000 |   1
 Sales       | Zoya  |  70000 |   2`}
        note="Engineering returns 3 people for 'top 2 salaries', because two people share the 2nd-highest salary. With ROW_NUMBER (tie-broken by id) you'd get exactly Asha and Ravi. The inner JOIN drops Nina, who has no department."
      />
      <Flow
        caption={<>The top-N-per-group template, traced for Engineering.</>}
        chart={`flowchart LR
  P["partition dept 1<br/>Asha 150000, Ravi 120000,<br/>Meera 120000"] --> R["DENSE_RANK by salary DESC<br/>Asha 1, Ravi 2, Meera 2"]
  R --> C["CTE 'ranked'<br/>(window is computed)"]
  C --> W["outer WHERE rnk <= 2<br/>(now it's just a column)"]
  W --> O["Asha, Meera, Ravi"]`}
      />

      <h2>Window aggregates: totals and percentages next to each row</h2>
      <Code
        id="pct"
        file="psql"
        code={`SELECT name, dept_id, salary,
       SUM(salary) OVER (PARTITION BY dept_id) AS dept_total,
       ROUND(100.0 * salary / SUM(salary) OVER (PARTITION BY dept_id), 1) AS pct_of_dept
FROM employees
ORDER BY dept_id, salary DESC, id;`}
        output={` name  | dept_id | salary | dept_total | pct_of_dept
-------+---------+--------+------------+-------------
 Asha  |       1 | 150000 |     390000 |        38.5
 Ravi  |       1 | 120000 |     390000 |        30.8
 Meera |       1 | 120000 |     390000 |        30.8
 Kabir |       2 |  90000 |     160000 |        56.3
 Zoya  |       2 |  70000 |     160000 |        43.8
 Dev   |       3 |  65000 |      65000 |       100.0
 Nina  |         |        |            |`}
        note="100.0 (not 100) forces decimal division; with 100 * salary / total the int division would drop the fraction."
      />
      <Deep title="A window over GROUP BY: rank whole departments">
      <p>
        Window functions can even run over the result of GROUP BY: rank departments by payroll in one query. The window
        sees the grouped rows, so <code>SUM(salary)</code> inside OVER is the group's sum.
      </p>
      <Code
        id="rankgroups"
        file="psql"
        code={`SELECT dept_id, SUM(salary) AS payroll,
       RANK() OVER (ORDER BY SUM(salary) DESC) AS payroll_rank
FROM employees
WHERE dept_id IS NOT NULL
GROUP BY dept_id
ORDER BY payroll_rank;`}
        output={` dept_id | payroll | payroll_rank
---------+---------+--------------
       1 |  390000 |            1
       2 |  160000 |            2
       3 |   65000 |            3`}
      />
      </Deep>

      <h2>Why a window function can't go in WHERE</h2>
      <Code
        id="wherewin"
        file="psql"
        code={`SELECT name, salary
FROM employees
WHERE RANK() OVER (ORDER BY salary DESC) <= 2;`}
        output={`ERROR:  window functions are not allowed in WHERE
LINE 3: WHERE RANK() OVER (ORDER BY salary DESC) <= 2;
              ^`}
        outputKind="compile"
      />
      <Flow
        caption={<>Window functions run late: after WHERE, GROUP BY and HAVING have decided which rows exist, and before DISTINCT, ORDER BY and LIMIT (the same order as in the <a href="#/sql/group-by">GROUP BY lesson</a>). A rank can't filter the rows it is computed from, so wrap the query and filter outside.</>}
        chart={`flowchart LR
  F["FROM / JOIN"] --> W["WHERE"]
  W --> G["GROUP BY"]
  G --> H["HAVING"]
  H --> WF["window functions<br/>RANK() OVER …"]
  WF --> S["SELECT list"]
  S --> DI["DISTINCT"]
  DI --> O["ORDER BY"]
  O --> L["LIMIT"]
  WF -.->|"to filter on a rank:<br/>subquery / CTE, then WHERE"| W`}
      />
      <Code
        id="wherefix"
        file="psql"
        code={`SELECT name, salary
FROM (
  SELECT name, salary,
         RANK() OVER (ORDER BY salary DESC) AS rnk
  FROM employees
  WHERE salary IS NOT NULL
) t
WHERE rnk <= 2
ORDER BY rnk, name;`}
        output={` name  | salary
-------+--------
 Asha  | 150000
 Meera | 120000
 Ravi  | 120000`}
      />
      <Deep title="QUALIFY: other engines filter on windows directly">
        <p>
          Some engines (Snowflake, BigQuery, DuckDB, Databricks) add a <code>QUALIFY</code> clause that filters on window
          results directly: <code>… QUALIFY RANK() OVER (…) &lt;= 2</code>. PostgreSQL and MySQL don't have it; use the
          subquery or CTE.
        </p>
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Rank everyone, NULL included" tag="NULL sort" code={`SELECT name, salary, RANK() OVER (ORDER BY salary DESC) AS rnk
FROM employees
ORDER BY rnk, name;`} output={` name  | salary | rnk
-------+--------+-----
 Nina  |        |   1
 Asha  | 150000 |   2
 Meera | 120000 |   3
 Ravi  | 120000 |   3
 Kabir |  90000 |   5
 Zoya  |  70000 |   6
 Dev   |  65000 |   7`}>
        <p>
          Nina is "number 1" because NULL sorts first in DESC. Ravi and Meera share 3, and Kabir jumps to 5. Add{" "}
          <code>NULLS LAST</code> inside the OVER.
        </p>
      </Trap>
      <Trap n={2} title="Second-highest salary" tag="DENSE_RANK" code={`WITH r AS (
  SELECT DISTINCT salary,
         DENSE_RANK() OVER (ORDER BY salary DESC) AS dr
  FROM employees
  WHERE salary IS NOT NULL
)
SELECT salary FROM r WHERE dr = 2;`} output={` salary
--------
 120000`}>
        <p>
          DENSE_RANK makes "2nd" mean the 2nd distinct value. With ROW_NUMBER, row 2 would also say 120000 here, but row 3
          would say 120000 again instead of 90000. This works because DISTINCT runs <em>after</em> window functions:
          DENSE_RANK numbers all 6 salaries, then DISTINCT collapses the two (120000, 2) rows into one. (LeetCode 176/177;
          the <a href="#/sql/patterns-rank">ranking patterns lesson</a> adds the "return NULL if it doesn't exist" part.)
        </p>
      </Trap>
      <Trap n={3} title="Filter in HAVING instead?" tag="logical order" code={`SELECT name, salary, RANK() OVER (ORDER BY salary DESC) AS rnk
FROM employees
HAVING RANK() OVER (ORDER BY salary DESC) <= 2;`} output={`ERROR:  window functions are not allowed in HAVING
LINE 3: HAVING RANK() OVER (ORDER BY salary DESC) <= 2;
               ^`} outputKind="compile">
        <p>HAVING also runs before window functions. Only an outer query can filter on them.</p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="ROW_NUMBER vs RANK vs DENSE_RANK?">
        <p>
          <strong>Definition:</strong> all number rows in window order; they differ on ties. ROW_NUMBER is always unique;
          RANK gives ties the same number and leaves a gap; DENSE_RANK gives ties the same number with no gap.
        </p>
        <p>
          <strong>Mechanism:</strong> on salaries 150000, 120000, 120000, 90000: ROW_NUMBER 1, 2, 3, 4; RANK 1, 2, 2, 4;
          DENSE_RANK 1, 2, 2, 3. RANK = 1 + number of rows strictly ahead; DENSE_RANK = 1 + number of distinct values ahead.
        </p>
        <p>
          <strong>Trade-off:</strong> ROW_NUMBER is non-deterministic on ties unless you add a unique tie-breaker; DENSE_RANK
          can return more than N rows for "top N".
        </p>
        <p>
          <strong>Real system:</strong> "dedupe, keep the latest row per user" uses <code>ROW_NUMBER() … = 1</code>{" "}
          (exactly one row each; pattern 3 in the <a href="#/sql/patterns-rank">ranking patterns</a>); "Nth highest
          salary" uses DENSE_RANK; leaderboards with shared positions use RANK.
        </p>
      </QA>
      <QA level="basic" q="What is the difference between GROUP BY and a window function?">
        <p>
          <strong>Definition:</strong> GROUP BY returns one row per group; a window function returns one value per input row,
          computed over a related set of rows.
        </p>
        <p>
          <strong>Mechanism:</strong> <code>AVG(salary) … GROUP BY dept_id</code> gives 4 rows;{" "}
          <code>AVG(salary) OVER (PARTITION BY dept_id)</code> gives 7, each carrying its team's average.
        </p>
        <p>
          <strong>Trade-off:</strong> windows let you compare a row with its group (salary vs team average) without a
          self-join or correlated subquery; but they can't reduce rows, so for pure totals GROUP BY is simpler.
        </p>
        <p>
          <strong>Real system:</strong> the "earns more than their department average" query from the <a href="#/sql/nulls-subqueries">subqueries lesson</a>, rewritten with a
          window, reads the table once instead of running a subquery per row.
        </p>
      </QA>
      <QA level="mid" q="How do you get the top N rows per group?">
        <p>
          <strong>Definition:</strong> rank within each group, then filter on the rank in an outer query.
        </p>
        <p>
          <strong>Mechanism:</strong> CTE with <code>DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC)</code>,
          then <code>WHERE rnk &lt;= N</code>. Engineering's top 2 salaries return 3 people because of the tie.
        </p>
        <p>
          <strong>Trade-off:</strong> choose the function by the tie rule the question wants. On big tables the window sorts
          each partition; an index on <code>(dept_id, salary DESC)</code> can provide that order.
        </p>
        <p>
          <strong>Real system:</strong> "latest 3 orders per customer" in Postgres can also be written with a{" "}
          <code>LATERAL</code> subquery with <code>ORDER BY … LIMIT 3</code>, which with the right index reads only 3 rows per
          customer instead of ranking all of them.
        </p>
      </QA>
      <QA level="mid" q="Why can't you use a window function in WHERE?">
        <p>
          <strong>Definition:</strong> window functions are evaluated after WHERE, GROUP BY and HAVING.
        </p>
        <p>
          <strong>Mechanism:</strong> the window's input is the set of rows that survived filtering; letting WHERE depend on
          a rank would make the rank depend on itself. Postgres raises "window functions are not allowed in WHERE".
        </p>
        <p>
          <strong>Trade-off:</strong> wrap in a subquery or CTE (one extra level), or use QUALIFY where supported.
        </p>
        <p>
          <strong>Real system:</strong> the CTE costs nothing extra in Postgres 12+: a CTE referenced once is inlined into
          the outer query by the planner.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          Solve the three "Write it" exercises below without opening the solutions. Then, from memory, rewrite this lesson's
          ROW_NUMBER, RANK and DENSE_RANK queries on the 7 employees and predict Ravi's and Meera's numbers before running
          each one. That finishes the lesson.
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): 1.{" "}
          <a href="https://datalemur.com/sql-tutorial">DataLemur SQL tutorial</a>: skim 201–212, then do 301 (intro), 303
          (window functions) and 304 (ranking). 2.{" "}
          <a href="https://www.postgresql.org/docs/current/tutorial-window.html">Postgres docs §3.5 Window Functions</a> (15
          minutes). 3. <a href="https://pgexercises.com">pgexercises</a> Aggregates #15–22: the counting and ranking ones.
          4. techTFQ's window functions video, part 1.
        </p>
      </Callout>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · number hires inside each department"
        hint={<>ROW_NUMBER with <code>PARTITION BY dept_id ORDER BY hired_on</code>.</>}
        solution={
          <Code
            id="ex-w1"
            file="psql"
            code={`SELECT name, dept_id, hired_on,
       ROW_NUMBER() OVER (PARTITION BY dept_id
                          ORDER BY hired_on) AS hire_no
FROM employees
WHERE dept_id IS NOT NULL
ORDER BY dept_id, hire_no;`}
            output={` name  | dept_id |  hired_on  | hire_no
-------+---------+------------+---------
 Asha  |       1 | 2019-03-01 |       1
 Ravi  |       1 | 2020-07-15 |       2
 Meera |       1 | 2021-01-10 |       3
 Kabir |       2 | 2020-11-01 |       1
 Zoya  |       2 | 2022-02-20 |       2
 Dev   |       3 | 2023-05-05 |       1`}
            note="Every hire date is different, so ROW_NUMBER, RANK and DENSE_RANK would all agree here."
          />
        }
      >
        <p>Number the people in each department in the order they were hired (first hire = 1). Leave out Nina, who has no department.</p>
      </Exercise>
      <Exercise
        title="Write it · share of company payroll"
        hint={<>An empty window, <code>SUM(salary) OVER ()</code>, is the company total on every row. Multiply by <code>100.0</code> first.</>}
        solution={
          <Code
            id="ex-w2"
            file="psql"
            code={`SELECT name, salary,
       ROUND(100.0 * salary / SUM(salary) OVER (), 1) AS pct_of_payroll
FROM employees
WHERE salary IS NOT NULL
ORDER BY salary DESC, id;`}
            output={` name  | salary | pct_of_payroll
-------+--------+----------------
 Asha  | 150000 |           24.4
 Ravi  | 120000 |           19.5
 Meera | 120000 |           19.5
 Kabir |  90000 |           14.6
 Zoya  |  70000 |           11.4
 Dev   |  65000 |           10.6`}
            note="The total is 615000; Asha's 150000 / 615000 = 24.4%."
          />
        }
      >
        <p>Next to each salary, show that person's percentage of the whole company's payroll, rounded to 1 decimal. Skip Nina.</p>
      </Exercise>
      <Exercise
        title="Write it · newest hire in each department"
        hint={<>Rank by <code>hired_on DESC</code> inside each department in a CTE, then keep rank 1 outside it.</>}
        solution={
          <Code
            id="ex-w3"
            file="psql"
            code={`WITH r AS (
  SELECT d.name AS dept, e.name, e.hired_on,
         ROW_NUMBER() OVER (PARTITION BY e.dept_id
                            ORDER BY e.hired_on DESC) AS rn
  FROM employees e
  JOIN departments d ON d.id = e.dept_id
)
SELECT dept, name, hired_on
FROM r
WHERE rn = 1
ORDER BY dept;`}
            output={`    dept     | name  |  hired_on
-------------+-------+------------
 Engineering | Meera | 2021-01-10
 HR          | Dev   | 2023-05-05
 Sales       | Zoya  | 2022-02-20`}
            note="The filter on rn has to be outside the CTE: a window function can't go in WHERE."
          />
        }
      >
        <p>Show the most recently hired person in each department, with the department name.</p>
      </Exercise>

      <Recap
        items={[
          <>GROUP BY: one row per group. <code>OVER (…)</code>: one value per row; nobody disappears.</>,
          <><code>OVER ()</code> = whole table; <code>PARTITION BY</code> = per group; <code>ORDER BY</code> inside OVER = order for ranking.</>,
          <>Ties: ROW_NUMBER 2, 3 · RANK 2, 2, then 4 · DENSE_RANK 2, 2, then 3.</>,
          <>Top-N per group: rank in a CTE, filter outside. Say how ties are treated.</>,
          <>Window functions run after WHERE/GROUP BY/HAVING, so they can't be filtered there.</>,
          <>NULL sorts first in DESC in Postgres: add NULLS LAST inside OVER.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can show ROW_NUMBER vs RANK vs DENSE_RANK on the Ravi/Meera tie and predict Kabir's number under each.</>,
          <>You can write "top 2 salaries per department" with DENSE_RANK in a CTE from memory, and say why Engineering returns 3 rows.</>,
          <>You can add a "% of department payroll" column with a window aggregate.</>,
          <>You can explain why a window function fails in WHERE and fix it.</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson: LAG/LEAD, running totals and frames                         */
/* ------------------------------------------------------------------ */

const BY_SALARY: (string | number)[][] = [
  ["Dev", 65000],
  ["Zoya", 70000],
  ["Kabir", 90000],
  ["Ravi", 120000],
  ["Meera", 120000],
  ["Asha", 150000],
];

const RANGE_TRAP = `SELECT name, salary,
       SUM(salary) OVER (ORDER BY salary) AS default_range,
       SUM(salary) OVER (ORDER BY salary, id
                         ROWS BETWEEN UNBOUNDED PRECEDING
                                  AND CURRENT ROW) AS rows_frame
FROM employees
WHERE salary IS NOT NULL
ORDER BY salary, id;`;

function LagFramesBody() {
  return (
    <>
      <Scenario
        title="The payroll timeline"
        cast={[
          ["hired_on", "every hire has a different date, so ordering by it is clean"],
          ["Ravi & Meera", "same salary: when salary is the ORDER BY, they are 'peers' and the default frame treats them as one"],
          ["Nina", "salary NULL: running totals and moving averages skip her value"],
          ["the frame", "which rows around the current row a window function looks at"],
        ]}
      >
        <p>
          Finance lines the company up by hire date and asks: <em>what did the previous hire earn?</em>{" "}
          <em>How did total payroll grow with each hire?</em> <em>What's the 3-hire moving average?</em> These all look at
          neighbouring rows. That needs two ideas on top of the <a href="#/sql/ranking">last lesson</a>: offset functions (LAG/LEAD) and the{" "}
          <strong>frame</strong>, the slice of the partition a window function actually sees from the current row.
        </p>
      </Scenario>

      <h2>LAG and LEAD: look at the previous or next row</h2>
      <p>
        <code>LAG(col)</code> returns <code>col</code> from the row before the current one in window order;{" "}
        <code>LEAD(col)</code> from the row after. The first row has no previous row, so LAG gives NULL there.
      </p>
      <Code
        id="lag"
        file="psql"
        code={`SELECT name, hired_on, salary,
       LAG(name)   OVER (ORDER BY hired_on) AS prev_hire,
       LAG(salary) OVER (ORDER BY hired_on) AS prev_salary,
       LEAD(name)  OVER (ORDER BY hired_on) AS next_hire
FROM employees
ORDER BY hired_on;`}
        output={` name  |  hired_on  | salary | prev_hire | prev_salary | next_hire
-------+------------+--------+-----------+-------------+-----------
 Asha  | 2019-03-01 | 150000 |           |             | Ravi
 Ravi  | 2020-07-15 | 120000 | Asha      |      150000 | Kabir
 Kabir | 2020-11-01 |  90000 | Ravi      |      120000 | Meera
 Meera | 2021-01-10 | 120000 | Kabir     |       90000 | Zoya
 Zoya  | 2022-02-20 |  70000 | Meera     |      120000 | Dev
 Dev   | 2023-05-05 |  65000 | Zoya      |       70000 | Nina
 Nina  | 2024-01-08 |        | Dev       |       65000 |`}
      />
      <p>
        The usual reason to fetch the previous row is to subtract it. <code>LAG(col, offset, default)</code> lets you pick how
        far back and what to return when there is no such row:
      </p>
      <Code
        id="lagdiff"
        file="psql"
        code={`SELECT name, hired_on,
       hired_on - LAG(hired_on) OVER (ORDER BY hired_on) AS days_since_prev,
       salary - LAG(salary, 1, 0) OVER (ORDER BY hired_on) AS change_vs_prev
FROM employees
ORDER BY hired_on;`}
        output={` name  |  hired_on  | days_since_prev | change_vs_prev
-------+------------+-----------------+----------------
 Asha  | 2019-03-01 |                 |         150000
 Ravi  | 2020-07-15 |             502 |         -30000
 Kabir | 2020-11-01 |             109 |         -30000
 Meera | 2021-01-10 |              70 |          30000
 Zoya  | 2022-02-20 |             406 |         -50000
 Dev   | 2023-05-05 |             439 |          -5000
 Nina  | 2024-01-08 |             248 |`}
        note="date - date is a number of days in Postgres. Asha's change is 150000 because the default 0 stood in for 'no previous row'; Nina's is NULL because her own salary is NULL."
      />
      <Callout kind="analogy" title="Like arr[i - 1] in a loop">
        <p>
          In Java you'd loop over a sorted list and read <code>list.get(i - 1)</code>, guarding <code>i == 0</code>. LAG is
          that loop, with the guard built in (the default value).
        </p>
      </Callout>
      <p>
        <strong>Percent change vs the previous row</strong> is the same idea as month-over-month growth (taught as a pattern
        in the <a href="#/sql/patterns-time">time patterns lesson</a>). Watch the division: salary is an int, so{" "}
        <code>(salary - LAG(salary)) / LAG(salary)</code> is integer division and returns 0 on every row. Multiply by{" "}
        <code>100.0</code> first. The query needs <code>LAG(salary)</code> over the same window twice, so it names the
        window once at the bottom with <code>WINDOW w AS (ORDER BY hired_on)</code> and writes <code>OVER w</code> in both
        places:
      </p>
      <Code
        id="pctchange"
        file="psql"
        code={`SELECT name, hired_on, salary,
       ROUND(100.0 * (salary - LAG(salary) OVER w) / LAG(salary) OVER w, 1) AS pct_vs_prev
FROM employees
WINDOW w AS (ORDER BY hired_on)
ORDER BY hired_on;`}
        output={` name  |  hired_on  | salary | pct_vs_prev
-------+------------+--------+-------------
 Asha  | 2019-03-01 | 150000 |
 Ravi  | 2020-07-15 | 120000 |       -20.0
 Kabir | 2020-11-01 |  90000 |       -25.0
 Meera | 2021-01-10 | 120000 |        33.3
 Zoya  | 2022-02-20 |  70000 |       -41.7
 Dev   | 2023-05-05 |  65000 |        -7.1
 Nina  | 2024-01-08 |        |`}
        note="Asha has no previous row and Nina has no salary, so both are NULL. Without the 100.0 the same query returns 0 for every other row."
      />

      <h2>Running totals</h2>
      <p>
        Put <code>ORDER BY</code> inside the OVER of an aggregate and it becomes cumulative: each row sees the rows from the
        start of its <strong>partition</strong> up to itself. (A partition is the group of rows that <code>PARTITION BY</code>{" "}
        puts together; with no PARTITION BY, the whole result is one partition. The rows a row "sees" are its{" "}
        <strong>frame</strong>, explained two sections down.) (Running totals and moving averages are pattern 7 in the{" "}
        <a href="#/sql/patterns-time">time-series patterns</a>.)
      </p>
      <Code
        id="running"
        file="psql"
        code={`SELECT name, hired_on, salary,
       SUM(salary) OVER (ORDER BY hired_on) AS payroll_so_far
FROM employees
ORDER BY hired_on;`}
        output={` name  |  hired_on  | salary | payroll_so_far
-------+------------+--------+----------------
 Asha  | 2019-03-01 | 150000 |         150000
 Ravi  | 2020-07-15 | 120000 |         270000
 Kabir | 2020-11-01 |  90000 |         360000
 Meera | 2021-01-10 | 120000 |         480000
 Zoya  | 2022-02-20 |  70000 |         550000
 Dev   | 2023-05-05 |  65000 |         615000
 Nina  | 2024-01-08 |        |         615000`}
        note="Nina adds nothing: SUM skips NULL."
      />
      <Code
        id="runningdept"
        file="psql"
        code={`SELECT name, dept_id, hired_on, salary,
       SUM(salary) OVER (PARTITION BY dept_id ORDER BY hired_on) AS dept_so_far
FROM employees
WHERE dept_id IS NOT NULL
ORDER BY dept_id, hired_on;`}
        output={` name  | dept_id |  hired_on  | salary | dept_so_far
-------+---------+------------+--------+-------------
 Asha  |       1 | 2019-03-01 | 150000 |      150000
 Ravi  |       1 | 2020-07-15 | 120000 |      270000
 Meera |       1 | 2021-01-10 | 120000 |      390000
 Kabir |       2 | 2020-11-01 |  90000 |       90000
 Zoya  |       2 | 2022-02-20 |  70000 |      160000
 Dev   |       3 | 2023-05-05 |  65000 |       65000`}
        note="With PARTITION BY, the running total restarts for each department."
      />

      <h2>Frames: which rows does the window see?</h2>
      <p>
        A <strong>frame</strong> is the part of the partition visible from the current row. You write it as{" "}
        <code>ROWS BETWEEN start AND end</code> (or RANGE / GROUPS), where start and end are things like{" "}
        <code>UNBOUNDED PRECEDING</code> (first row), <code>2 PRECEDING</code>, <code>CURRENT ROW</code>,{" "}
        <code>1 FOLLOWING</code>, <code>UNBOUNDED FOLLOWING</code> (last row).
      </p>
      <Flow
        caption={<>The boundary names, seen from Meera's row in hire order. <code>ROWS BETWEEN 2 PRECEDING AND CURRENT ROW</code> is Ravi, Kabir, Meera: the frame the moving average below uses for her (110000).</>}
        chart={`flowchart LR
  A["Asha<br/>UNBOUNDED PRECEDING"] --> R["Ravi<br/>2 PRECEDING"]
  R --> K["Kabir<br/>1 PRECEDING"]
  K --> M["Meera<br/>CURRENT ROW"]
  M --> Z["Zoya<br/>1 FOLLOWING"]
  Z --> D["Dev<br/>2 FOLLOWING"]
  D --> N["Nina<br/>UNBOUNDED FOLLOWING"]`}
      />
      <p>If you don't write a frame, you get a default:</p>
      <Table
        head={["OVER (…) has", "Default frame", "Effect"]}
        rows={[
          ["no ORDER BY", "the whole partition", "SUM is the partition total on every row"],
          ["ORDER BY", "RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW", "running total, but rows that tie on the ORDER BY are included together"],
        ]}
      />
      <p>
        <strong>ROWS</strong> counts physical rows: "up to and including this row". <strong>RANGE</strong> works on values:
        "up to and including every row whose ORDER BY value equals mine". Those rows are called <strong>peers</strong>. When
        the ORDER BY has ties, the two differ. Order by salary and watch Ravi and Meera:
      </p>
      <Stepper code="rangetrap" after={<Code id="rangetrap" file="range_trap.sql" code={RANGE_TRAP} output={` name  | salary | default_range | rows_frame
-------+--------+---------------+------------
 Dev   |  65000 |         65000 |      65000
 Zoya  |  70000 |        135000 |     135000
 Kabir |  90000 |        225000 |     225000
 Ravi  | 120000 |        465000 |     345000
 Meera | 120000 |        465000 |     465000
 Asha  | 150000 |        615000 |     615000`} />}>
        <Step line="2-5" caption={<>Rows sorted by salary (Nina filtered out). Current row: <b>Dev</b>. Both frames hold just Dev: 65000.</>}>
          <Rows title="current row = Dev" head={["name", "salary"]} rows={BY_SALARY} hl={[1]} />
        </Step>
        <Step line="2-5" caption={<>Current row: <b>Kabir</b>. No ties yet, so ROWS and RANGE agree: Dev + Zoya + Kabir = 225000.</>}>
          <Rows title="current row = Kabir" head={["name", "salary"]} rows={BY_SALARY} hl={[1, 2, 3]} />
        </Step>
        <Step line="2-5" caption={<>Current row: <b>Ravi</b>. ROWS stops at Ravi: 345000. RANGE goes up to the last row with salary 120000, which includes Meera, who comes <em>after</em> Ravi: 465000. Ravi is before Meera only because the ROWS window adds <code>id</code> as a tie-breaker; with <code>ORDER BY salary</code> alone, which of the two gets 345000 is up to the engine.</>}>
          <Compare>
            <Side title="ROWS frame: 345000">
              <Rows head={["name", "salary"]} rows={BY_SALARY} hl={[1, 2, 3, 4]} />
            </Side>
            <Side title="RANGE frame (default): 465000">
              <Rows head={["name", "salary"]} rows={BY_SALARY} hl={[1, 2, 3, 4, 5]} />
            </Side>
          </Compare>
        </Step>
        <Step line="2-5" caption={<>Current row: <b>Meera</b>. Both frames now cover Dev to Meera: 465000. Under RANGE, Ravi and Meera show the <em>same</em> running total; the "running" total jumped by two salaries at once.</>}>
          <Rows title="current row = Meera" head={["name", "salary"]} rows={BY_SALARY} hl={[1, 2, 3, 4, 5]} />
        </Step>
        <Step line="1-8" caption={<>Final result: the RANGE column repeats 465000; the ROWS column climbs one row at a time. Same thing happens with a real time series when two orders share a timestamp.</>} />
      </Stepper>
      <Callout kind="trap" title="The default-RANGE trap: write ROWS and a tie-breaker">
        <p>
          A running total with <code>OVER (ORDER BY x)</code> silently uses RANGE, so rows that tie on x get the same total.
          Write both fixes: <code>ORDER BY salary, id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW</code>. Either alone is
          incomplete: ROWS alone climbs one row at a time, but which of Ravi and Meera gets 345000 can change between runs; a
          unique tie-breaker alone works only as long as the ORDER BY really is unique, and doesn't state your intent.
          Interviewers ask for the ROWS frame and the reason.
        </p>
      </Callout>

      <h2>Moving average: a sliding 3-row frame</h2>
      <Code
        id="moving"
        file="psql"
        code={`SELECT name, hired_on, salary,
       ROUND(AVG(salary) OVER (ORDER BY hired_on
                               ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)) AS moving_avg_3
FROM employees
ORDER BY hired_on;`}
        output={` name  |  hired_on  | salary | moving_avg_3
-------+------------+--------+--------------
 Asha  | 2019-03-01 | 150000 |       150000
 Ravi  | 2020-07-15 | 120000 |       135000
 Kabir | 2020-11-01 |  90000 |       120000
 Meera | 2021-01-10 | 120000 |       110000
 Zoya  | 2022-02-20 |  70000 |        93333
 Dev   | 2023-05-05 |  65000 |        85000
 Nina  | 2024-01-08 |        |        67500`}
      />
      <Flow
        caption={<>The frame slides one hire at a time. The first rows have fewer than 3 rows to average; at Nina, AVG skips her NULL and averages only 2 values.</>}
        chart={`flowchart LR
  A["Asha<br/>frame: Asha<br/>150000"] --> R["Ravi<br/>frame: Asha, Ravi<br/>(150000+120000)/2 = 135000"]
  R --> K["Kabir<br/>frame: Asha, Ravi, Kabir<br/>360000/3 = 120000"]
  K --> M["Meera<br/>frame: Ravi, Kabir, Meera<br/>330000/3 = 110000"]
  M --> Z["Zoya<br/>frame: Kabir, Meera, Zoya<br/>280000/3 = 93333"]
  Z --> D["Dev<br/>frame: Meera, Zoya, Dev<br/>255000/3 = 85000"]
  D --> N["Nina<br/>frame: Zoya, Dev, Nina<br/>(70000+65000)/2 = 67500"]`}
      />
      <Deep title="RANGE with an interval: 'in the last 365 days'">
        <p>
          RANGE is the right tool when the window is a <em>distance in value</em>, not a count of rows.{" "}
          <code>COUNT(*) OVER (ORDER BY hired_on RANGE BETWEEN INTERVAL '365 days' PRECEDING AND CURRENT ROW)</code> counts
          hires in the year up to each hire (Postgres 11+). On our data Meera gets 3 (Ravi, Kabir and herself) and Nina gets 2
          (Dev and herself).
        </p>
      </Deep>

      <h2>FIRST_VALUE and LAST_VALUE</h2>
      <p>
        <code>FIRST_VALUE(col)</code> and <code>LAST_VALUE(col)</code> return the value from the first and last row of the{" "}
        <em>frame</em>. Rank each team by salary and ask for the top and bottom earner:
      </p>
      <Compare>
        <Side kind="bad" title="Default frame: LAST_VALUE = me">
          <Code
            id="lastbad"
            file="psql"
            code={`SELECT name, dept_id, salary,
  FIRST_VALUE(name) OVER w AS top_earner,
  LAST_VALUE(name)  OVER w AS last_value
FROM employees
WHERE dept_id IS NOT NULL
WINDOW w AS (PARTITION BY dept_id
             ORDER BY salary DESC, id)
ORDER BY dept_id, salary DESC, id;`}
            output={` name  | dept_id | salary | top_earner | last_value
-------+---------+--------+------------+------------
 Asha  |       1 | 150000 | Asha       | Asha
 Ravi  |       1 | 120000 | Asha       | Ravi
 Meera |       1 | 120000 | Asha       | Meera
 Kabir |       2 |  90000 | Kabir      | Kabir
 Zoya  |       2 |  70000 | Kabir      | Zoya
 Dev   |       3 |  65000 | Dev        | Dev`}
          />
        </Side>
        <Side kind="good" title="Whole-partition frame">
          <Code
            id="lastgood"
            file="psql"
            code={`SELECT name, dept_id, salary,
  FIRST_VALUE(name) OVER w AS top_earner,
  LAST_VALUE(name)  OVER w AS lowest_earner
FROM employees
WHERE dept_id IS NOT NULL
WINDOW w AS (PARTITION BY dept_id
             ORDER BY salary DESC, id
  ROWS BETWEEN UNBOUNDED PRECEDING
           AND UNBOUNDED FOLLOWING)
ORDER BY dept_id, salary DESC, id;`}
            output={` name  | dept_id | salary | top_earner | lowest_earner
-------+---------+--------+------------+---------------
 Asha  |       1 | 150000 | Asha       | Meera
 Ravi  |       1 | 120000 | Asha       | Meera
 Meera |       1 | 120000 | Asha       | Meera
 Kabir |       2 |  90000 | Kabir      | Zoya
 Zoya  |       2 |  70000 | Kabir      | Zoya
 Dev   |       3 |  65000 | Dev        | Dev`}
          />
        </Side>
      </Compare>
      <p>
        With the default frame (start of partition → current row), the last row of the frame is the current row itself, so
        LAST_VALUE just echoes each name. FIRST_VALUE looks fine only because the frame always starts at the top. Extend the
        frame to <code>UNBOUNDED FOLLOWING</code>. (Both queries share one named window, <code>WINDOW w AS (…)</code>, as in
        the percent-change query.)
      </p>

      <h2>Predict the output</h2>
      <Trap n={1} title="LAST_VALUE with peers" tag="RANGE" code={`SELECT name, salary,
       LAST_VALUE(name) OVER (ORDER BY salary DESC) AS lv
FROM employees
WHERE salary IS NOT NULL
ORDER BY salary DESC, id;`} output={` name  | salary |  lv
-------+--------+-------
 Asha  | 150000 | Asha
 Ravi  | 120000 | Meera
 Meera | 120000 | Meera
 Kabir |  90000 | Kabir
 Zoya  |  70000 | Zoya
 Dev   |  65000 | Dev`}>
        <p>
          Default RANGE frame: for Ravi it extends to his last peer, so both tied rows show the same name (on our run Meera;
          it could be either peer, since nothing orders the tie). Everyone without a tie just gets themselves. Two traps in
          one result.
        </p>
      </Trap>
      <Trap n={2} title="SUM with and without ORDER BY" tag="default frame" code={`SELECT name, salary,
       SUM(salary) OVER () AS s,
       SUM(salary) OVER (ORDER BY id) AS run
FROM employees
ORDER BY id;`} output={` name  | salary |   s    |  run
-------+--------+--------+--------
 Asha  | 150000 | 615000 | 150000
 Ravi  | 120000 | 615000 | 270000
 Meera | 120000 | 615000 | 390000
 Kabir |  90000 | 615000 | 480000
 Zoya  |  70000 | 615000 | 550000
 Dev   |  65000 | 615000 | 615000
 Nina  |        | 615000 | 615000`}>
        <p>
          Adding ORDER BY inside OVER changes the frame from "whole partition" to "start up to the current row". Same
          function, different meaning. (<code>id</code> is unique, so RANGE and ROWS agree here.)
        </p>
      </Trap>
      <Trap n={3} title="Count of salaries in the moving window" tag="NULL" code={`SELECT name, salary,
       COUNT(salary) OVER (ORDER BY hired_on
                           ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS n_used
FROM employees
ORDER BY hired_on;`} output={` name  | salary | n_used
-------+--------+--------
 Asha  | 150000 |      1
 Ravi  | 120000 |      2
 Kabir |  90000 |      3
 Meera | 120000 |      3
 Zoya  |  70000 |      3
 Dev   |  65000 |      3
 Nina  |        |      2`}>
        <p>
          The first two rows have short frames, and Nina's frame has 3 rows but only 2 salaries. That's why her moving
          average is 67500. If a missing salary should count as 0, use <code>AVG(COALESCE(salary, 0))</code>.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="How do you compute a running total in SQL?">
        <p>
          <strong>Definition:</strong> a cumulative sum in some order: each row shows the sum of all rows up to it.
        </p>
        <p>
          <strong>Mechanism:</strong>{" "}
          <code>SUM(x) OVER (PARTITION BY g ORDER BY t ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)</code>. Payroll by
          hire date: 150000, 270000, 360000, …, 615000.
        </p>
        <p>
          <strong>Trade-off:</strong> without an explicit ROWS frame the default is RANGE, which gives tied rows the same
          total. The old way (correlated subquery or self-join summing earlier rows) is O(n²).
        </p>
        <p>
          <strong>Real system:</strong> account balance after each transaction, cumulative signups per day (LeetCode 1204
          "Last Person to Fit in the Bus" is a running total with a cutoff).
        </p>
      </QA>
      <QA level="mid" q="What is the difference between ROWS and RANGE frames?">
        <p>
          <strong>Definition:</strong> ROWS counts physical rows; RANGE uses the ORDER BY value, so all peers (rows with an
          equal value) are in or out together.
        </p>
        <p>
          <strong>Mechanism:</strong> ordered by salary, at Ravi the ROWS frame ends at Ravi (345000) while the RANGE frame
          also includes Meera (465000). The default frame with ORDER BY is RANGE … CURRENT ROW.
        </p>
        <p>
          <strong>Trade-off:</strong> RANGE is right for value distances (<code>INTERVAL '7 days' PRECEDING</code>); ROWS is
          right for "previous N rows". Ambiguous ORDER BY plus default RANGE gives surprising totals.
        </p>
        <p>
          <strong>Real system:</strong> Postgres also has GROUPS frames (count groups of peers) and EXCLUDE options; MySQL
          8 supports ROWS and RANGE (per the MySQL 8 manual).
        </p>
      </QA>
      <QA level="mid" q="Why does LAST_VALUE return the current row?">
        <p>
          <strong>Definition:</strong> LAST_VALUE returns the last row of the frame, not of the partition.
        </p>
        <p>
          <strong>Mechanism:</strong> with ORDER BY and no frame clause, the frame ends at the current row (or its last peer),
          so LAST_VALUE echoes the row itself, or its last tie (Ravi → Meera).
        </p>
        <p>
          <strong>Trade-off:</strong> add <code>ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING</code>, or flip the
          sort and use FIRST_VALUE.
        </p>
        <p>
          <strong>Real system:</strong> "each order with the customer's most recent order date" is usually written as{" "}
          <code>MAX(order_date) OVER (PARTITION BY customer_id)</code>, which has no frame trap at all.
        </p>
      </QA>
      <QA level="adv" q="How does the database evaluate window functions, and what does it cost?">
        <p>
          <strong>Definition:</strong> a WindowAgg step that runs after filtering and grouping.
        </p>
        <p>
          <strong>Mechanism:</strong> Postgres sorts the rows by (PARTITION BY, ORDER BY), then streams through them,
          keeping running state for the frame; windows with the same specification share one sort.
        </p>
        <p>
          <strong>Trade-off:</strong> the sort is O(n log n) and may spill to disk beyond <code>work_mem</code>; an index
          matching the partition and order columns can remove it. Sliding frames over aggregates without an inverse (like
          MAX) cost more per row than SUM/COUNT, which can be updated incrementally.
        </p>
        <p>
          <strong>Real system:</strong> <code>EXPLAIN</code> shows a <code>WindowAgg</code> node above a{" "}
          <code>Sort</code>; different window specifications in one query mean extra sorts.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          Solve the three "Write it" exercises below without opening the solutions. Then re-run the range-trap query and
          change it (ROWS instead of RANGE, a different ORDER BY) until you can predict every number. That finishes the
          lesson.
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): 1.{" "}
          <a href="https://datalemur.com/sql-tutorial">DataLemur</a> 305 (LEAD and LAG). 2. Finish{" "}
          <a href="https://pgexercises.com">pgexercises</a> Aggregates #15–22 (the rolling-average and payback questions use
          frames). 3. techTFQ's window functions video, part 2 (frames).
        </p>
      </Callout>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · the next hire's salary"
        hint={<>LEAD looks one row forward: <code>LEAD(salary) OVER (ORDER BY hired_on) - salary</code>.</>}
        solution={
          <Code
            id="ex-l1"
            file="psql"
            code={`SELECT name, hired_on, salary,
       LEAD(name)   OVER (ORDER BY hired_on) AS next_hire,
       LEAD(salary) OVER (ORDER BY hired_on) - salary AS next_minus_mine
FROM employees
ORDER BY hired_on;`}
            output={` name  |  hired_on  | salary | next_hire | next_minus_mine
-------+------------+--------+-----------+-----------------
 Asha  | 2019-03-01 | 150000 | Ravi      |          -30000
 Ravi  | 2020-07-15 | 120000 | Kabir     |          -30000
 Kabir | 2020-11-01 |  90000 | Meera     |           30000
 Meera | 2021-01-10 | 120000 | Zoya      |          -50000
 Zoya  | 2022-02-20 |  70000 | Dev       |           -5000
 Dev   | 2023-05-05 |  65000 | Nina      |
 Nina  | 2024-01-08 |        |           |`}
            note="Dev's difference is NULL because Nina's salary is NULL; Nina has no next hire at all."
          />
        }
      >
        <p>In hire order, show each person's salary, the name of the next person hired, and how much more (or less) that next hire earns.</p>
      </Exercise>
      <Exercise
        title="Write it · running headcount"
        hint={<>COUNT(*) with a ROWS frame from the first row to the current row.</>}
        solution={
          <Code
            id="ex-l2"
            file="psql"
            code={`SELECT name, hired_on,
       COUNT(*) OVER (ORDER BY hired_on
                      ROWS BETWEEN UNBOUNDED PRECEDING
                               AND CURRENT ROW) AS headcount
FROM employees
ORDER BY hired_on;`}
            output={` name  |  hired_on  | headcount
-------+------------+-----------
 Asha  | 2019-03-01 |         1
 Ravi  | 2020-07-15 |         2
 Kabir | 2020-11-01 |         3
 Meera | 2021-01-10 |         4
 Zoya  | 2022-02-20 |         5
 Dev   | 2023-05-05 |         6
 Nina  | 2024-01-08 |         7`}
            note="COUNT(*) counts rows, so Nina counts even though her salary is NULL."
          />
        }
      >
        <p>In hire order, show how many people the company had right after each hire.</p>
      </Exercise>
      <Exercise
        title="Write it · lowest salary so far"
        hint={<>Any aggregate works with a frame: <code>MIN(salary) OVER (ORDER BY hired_on ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)</code>.</>}
        solution={
          <Code
            id="ex-l3"
            file="psql"
            code={`SELECT name, hired_on, salary,
       MIN(salary) OVER (ORDER BY hired_on
                         ROWS BETWEEN UNBOUNDED PRECEDING
                                  AND CURRENT ROW) AS lowest_so_far
FROM employees
ORDER BY hired_on;`}
            output={` name  |  hired_on  | salary | lowest_so_far
-------+------------+--------+---------------
 Asha  | 2019-03-01 | 150000 |        150000
 Ravi  | 2020-07-15 | 120000 |        120000
 Kabir | 2020-11-01 |  90000 |         90000
 Meera | 2021-01-10 | 120000 |         90000
 Zoya  | 2022-02-20 |  70000 |         70000
 Dev   | 2023-05-05 |  65000 |         65000
 Nina  | 2024-01-08 |        |         65000`}
            note="MIN skips Nina's NULL, so her row keeps 65000."
          />
        }
      >
        <p>In hire order, show the lowest salary the company had paid anyone up to and including each hire.</p>
      </Exercise>

      <Recap
        items={[
          <>LAG/LEAD read the previous/next row in window order; <code>LAG(x, 1, default)</code> replaces the first row's NULL.</>,
          <><code>SUM(x) OVER (ORDER BY t)</code> is a running total; add PARTITION BY to restart per group.</>,
          <>No ORDER BY → frame = whole partition. ORDER BY → default frame RANGE UNBOUNDED PRECEDING … CURRENT ROW.</>,
          <>RANGE includes peers (ties): Ravi and Meera share 465000. Write ROWS explicitly for running totals.</>,
          <>Moving average: <code>ROWS BETWEEN 2 PRECEDING AND CURRENT ROW</code>; AVG skips NULLs.</>,
          <>LAST_VALUE needs <code>… AND UNBOUNDED FOLLOWING</code>, or it returns the current row.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can write a running total with an explicit <code>ROWS</code> frame and explain the default-RANGE trap using Ravi and Meera.</>,
          <>You can write "salary of the previous hire" and "days since the previous hire" with LAG.</>,
          <>You can write a 3-row moving average and predict its value at each row, including Nina.</>,
          <>You can explain why LAST_VALUE "looks wrong" and fix it.</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson: CTEs and recursive queries                                  */
/* ------------------------------------------------------------------ */

const ORG = `WITH RECURSIVE org AS (
  SELECT id, name, 1 AS level, name AS path        -- anchor: the boss
  FROM employees
  WHERE manager_id IS NULL
  UNION ALL
  SELECT e.id, e.name, o.level + 1,                -- recursive step:
         o.path || ' > ' || e.name                 -- people whose manager
  FROM employees e                                 -- was found in the
  JOIN org o ON e.manager_id = o.id                -- previous round
)
SELECT level, name, path
FROM org
ORDER BY path;`;

const ORG_HEAD = ["id", "name", "level", "path"];
const IT0 = [[1, "Asha", 1, "Asha"]];
const IT1 = [
  [2, "Ravi", 2, "Asha > Ravi"],
  [3, "Meera", 2, "Asha > Meera"],
  [4, "Kabir", 2, "Asha > Kabir"],
  [6, "Dev", 2, "Asha > Dev"],
  [7, "Nina", 2, "Asha > Nina"],
];
const IT2 = [[5, "Zoya", 3, "Asha > Kabir > Zoya"]];

function CtesBody() {
  return (
    <>
      <Scenario
        title="Drawing the org chart"
        cast={[
          ["WITH (a CTE)", "a named, temporary result you define at the top of a query and use below it"],
          ["Asha", "manager_id NULL: the anchor, where the recursion starts"],
          ["Ravi, Meera, Kabir, Dev, Nina", "report to Asha: found in round 1"],
          ["Zoya", "reports to Kabir: found in round 2, the deepest level"],
          ["generate_series", "makes rows out of thin air: numbers, days, quarters"],
        ]}
      >
        <p>
          Two requests land together. Finance's queries have grown into nests of subqueries nobody can read. And HR wants the
          org chart: everyone, their level, and their chain of managers, however deep it goes. A self-join gets one level; you
          don't know how many levels there are. <strong>Common Table Expressions</strong> (CTEs) fix the first problem;{" "}
          <strong>recursive</strong> CTEs fix the second.
        </p>
      </Scenario>

      <h2>WITH: name a step, then use it</h2>
      <p>
        A CTE is <code>WITH name AS (query)</code> in front of your main query. Inside the main query, <code>name</code>{" "}
        behaves like a table. It changes nothing about the result; it lets you read the query top to bottom. Here is the{" "}
        <a href="#/sql/nulls-subqueries">subqueries lesson</a>'s
        "earns more than their department's average", first as a nested subquery, then as a CTE:
      </p>
      <Compare>
        <Side kind="bad" title="Nested: read inside-out">
          <Code
            id="nested"
            file="psql"
            code={`SELECT e.name, e.salary, d.avg_sal
FROM employees e
JOIN (SELECT dept_id,
             ROUND(AVG(salary)) AS avg_sal
      FROM employees
      GROUP BY dept_id) d
  ON d.dept_id = e.dept_id
WHERE e.salary > d.avg_sal
ORDER BY e.id;`}
            output={` name  | salary | avg_sal
-------+--------+---------
 Asha  | 150000 |  130000
 Kabir |  90000 |   80000`}
          />
        </Side>
        <Side kind="good" title="CTE: read top-down">
          <Code
            id="cte"
            file="psql"
            code={`WITH dept_avg AS (
  SELECT dept_id,
         ROUND(AVG(salary)) AS avg_sal
  FROM employees
  GROUP BY dept_id
)
SELECT e.name, e.salary, d.avg_sal
FROM employees e
JOIN dept_avg d ON d.dept_id = e.dept_id
WHERE e.salary > d.avg_sal
ORDER BY e.id;`}
            output={` name  | salary | avg_sal
-------+--------+---------
 Asha  | 150000 |  130000
 Kabir |  90000 |   80000`}
          />
        </Side>
      </Compare>
      <p>
        Several CTEs are separated by commas, and a later one can use an earlier one. Which departments have a payroll above
        the average department payroll (Legal counted as 0)?
      </p>
      <Code
        id="multi"
        file="psql"
        code={`WITH dept_pay AS (
  SELECT d.name, COALESCE(SUM(e.salary), 0) AS payroll
  FROM departments d
  LEFT JOIN employees e ON e.dept_id = d.id
  GROUP BY d.id, d.name
),
avg_pay AS (
  SELECT AVG(payroll) AS avg_payroll FROM dept_pay   -- uses the first CTE
)
SELECT p.name, p.payroll, ROUND(a.avg_payroll) AS avg_payroll
FROM dept_pay p
CROSS JOIN avg_pay a
WHERE p.payroll > a.avg_payroll
ORDER BY p.payroll DESC;`}
        hl="8"
        output={`    name     | payroll | avg_payroll
-------------+---------+-------------
 Engineering |  390000 |      153750
 Sales       |  160000 |      153750`}
        note="Average of 390000, 160000, 65000 and 0 is 153750. avg_pay has one row, so CROSS JOIN just attaches it to every row."
      />
      <Flow
        caption={<>The query above as a pipeline. Each CTE is a named step; the final SELECT reads from them like tables.</>}
        chart={`flowchart LR
  T["departments<br/>LEFT JOIN employees"] --> P["dept_pay<br/>Engineering 390000 · Sales 160000<br/>HR 65000 · Legal 0"]
  P --> A["avg_pay<br/>153750"]
  P --> F["final SELECT<br/>payroll > avg_payroll"]
  A --> F
  F --> R["Engineering, Sales"]`}
      />
      <Deep title="CTE vs view vs materialized view vs temp table">
      <p>
        A CTE is one of several ways to give a query (or its result) a name. The others outlive a single statement: a{" "}
        <strong>view</strong> saves the query in the database, a <strong>materialized view</strong> saves its result rows,
        and a <strong>temp table</strong> holds rows until you disconnect. The <a href="#/sql/views-triggers">views and triggers lesson</a>{" "}
        builds the first two on our tables. How they compare:
      </p>
      <Table
        head={["", "Subquery / CTE", "View", "Materialized view", "Temp table"]}
        rows={[
          ["Lives for", "one statement", "until dropped", "until dropped", "the session"],
          ["Stores rows", "✗ (usually)", "✗", "✓ (until REFRESH)", "✓"],
          ["Always fresh", "✓", "✓", "✗", "✗"],
          ["Can be indexed", "✗", "✗", "✓", "✓"],
          ["Use for", "readability in one query", "reusing a query everywhere", "expensive reports read often", "multi-step scripts"],
        ]}
      />
      </Deep>
      <Deep title="Is a CTE computed once? (Postgres 12+)">
        <p>
          Before Postgres 12, every CTE was computed separately and stored (an "optimisation fence"). Since 12, a
          non-recursive CTE that is used once and has no side effects is <em>inlined</em>, so filters can be pushed into it.
          On PG18, <code>WITH eng AS (SELECT * FROM employees WHERE dept_id = 1) SELECT name FROM eng WHERE salary &gt; 100000</code>{" "}
          plans as a single scan with <code>Filter: ((salary &gt; 100000) AND (dept_id = 1))</code>. Write{" "}
          <code>AS MATERIALIZED</code> to force the old behaviour (a <code>CTE Scan</code>), or <code>NOT MATERIALIZED</code>{" "}
          to force inlining.
        </p>
      </Deep>

      <h2>Recursive CTEs: the org chart</h2>
      <p>
        <code>WITH RECURSIVE</code> lets a CTE refer to itself. It has two parts joined by <code>UNION ALL</code>:
      </p>
      <Points>
        <li>
          The <strong>anchor</strong> (non-recursive term) runs once: here, the person with no manager, Asha.
        </li>
        <li>
          The <strong>recursive term</strong> runs again and again. Each round it sees only the rows found in the{" "}
          <em>previous</em> round (the "working table") and finds their direct reports.
        </li>
        <li>
          It stops when a round finds <strong>no new rows</strong>. The result is everything found in all rounds.
        </li>
      </Points>
      <p>
        In the query below, <code>||</code> joins strings together: <code>o.path || ' &gt; ' || e.name</code> turns Asha's
        path <code>'Asha'</code> into <code>'Asha &gt; Ravi'</code> for Ravi. Walking a tree like this is pattern 13,
        "Hierarchy", in <a href="#/sql/patterns-shape-2">Shaping patterns II</a>.
      </p>
      <Stepper code="org" after={<Code id="org" file="org_chart.sql" code={ORG} output={` level | name  |        path
-------+-------+---------------------
     1 | Asha  | Asha
     2 | Dev   | Asha > Dev
     2 | Kabir | Asha > Kabir
     3 | Zoya  | Asha > Kabir > Zoya
     2 | Meera | Asha > Meera
     2 | Nina  | Asha > Nina
     2 | Ravi  | Asha > Ravi`} />}>
        <Step line="2-4" caption={<><b>Round 0, anchor</b>: <code>WHERE manager_id IS NULL</code> finds Asha. She is level 1 and her path is just her name. She becomes the working table.</>}>
          <Compare>
            <Side title="working table">
              <Rows head={ORG_HEAD} rows={IT0} hl={[1]} />
            </Side>
            <Side title="result so far: 1 row">
              <Rows head={ORG_HEAD} rows={IT0} />
            </Side>
          </Compare>
        </Step>
        <Step line="6-9" caption={<><b>Round 1</b>: join employees to the working table on <code>e.manager_id = o.id</code>, i.e. "whose manager is Asha?". Five people. Each gets level 1 + 1 = 2 and path "Asha &gt; name". These five become the new working table.</>}>
          <Compare>
            <Side title="working table (new rows)">
              <Rows head={ORG_HEAD} rows={IT1} hl={[1, 2, 3, 4, 5]} />
            </Side>
            <Side title="result so far: 6 rows">
              <Rows head={ORG_HEAD} rows={[...IT0, ...IT1]} />
            </Side>
          </Compare>
        </Step>
        <Step line="6-9" caption={<><b>Round 2</b>: whose manager is Ravi, Meera, Kabir, Dev or Nina? Only Zoya (manager_id 4, Kabir). Level 3, path built from Kabir's path.</>}>
          <Compare>
            <Side title="working table">
              <Rows head={ORG_HEAD} rows={IT2} hl={[1]} />
            </Side>
            <Side title="result so far: 7 rows">
              <Rows head={ORG_HEAD} rows={[...IT0, ...IT1, ...IT2]} />
            </Side>
          </Compare>
        </Step>
        <Step line="6-9" caption={<><b>Round 3</b>: whose manager is Zoya? Nobody. The round returns 0 rows, so the recursion stops.</>}>
          <Rows title="working table: empty → stop" head={ORG_HEAD} rows={[]} note="No row has manager_id = 5." />
        </Step>
        <Step line="11-13" caption={<>The final SELECT reads all 7 rows. <code>ORDER BY path</code> puts each person right under their manager, which is exactly an org chart.</>}>
          <Rows title="all rounds together" head={ORG_HEAD} rows={[...IT0, ...IT1, ...IT2]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>The same recursion as a picture: each arrow is one round of the recursive term.</>}
        chart={`flowchart TD
  A["round 0 (anchor)<br/>Asha · level 1"] --> R1["round 1<br/>Ravi, Meera, Kabir, Dev, Nina · level 2"]
  R1 --> R2["round 2<br/>Zoya (under Kabir) · level 3"]
  R2 --> R3["round 3<br/>no rows → stop"]`}
      />
      <Code
        id="indent"
        file="psql"
        code={`-- the same CTE as above, repeated so this runs on its own
WITH RECURSIVE org AS (
  SELECT id, name, 1 AS level, name AS path
  FROM employees
  WHERE manager_id IS NULL
  UNION ALL
  SELECT e.id, e.name, o.level + 1, o.path || ' > ' || e.name
  FROM employees e
  JOIN org o ON e.manager_id = o.id
)
-- a different final SELECT: indent by level
SELECT repeat('    ', level - 1) || name AS org_chart
FROM org
ORDER BY path;`}
        output={`  org_chart
--------------
 Asha
     Dev
     Kabir
         Zoya
     Meera
     Nina
     Ravi`}
      />
      <h3>Walking up instead of down</h3>
      <p>
        Swap the join direction to climb from one person to the top: "Zoya's chain of command".
      </p>
      <Code
        id="up"
        file="psql"
        code={`WITH RECURSIVE chain AS (
  SELECT id, name, manager_id, 0 AS steps_up
  FROM employees
  WHERE name = 'Zoya'
  UNION ALL
  SELECT m.id, m.name, m.manager_id, c.steps_up + 1
  FROM employees m
  JOIN chain c ON m.id = c.manager_id      -- my manager's row
)
SELECT steps_up, name FROM chain ORDER BY steps_up;`}
        hl="8"
        output={` steps_up | name
----------+-------
        0 | Zoya
        1 | Kabir
        2 | Asha`}
      />
      <Deep title="Cycles: the query that never ends">
        <p>
          If the data has a loop (Kabir reports to Zoya, Zoya reports to Kabir), a recursive CTE with UNION ALL runs
          forever. Guards: a depth limit in the recursive WHERE (<code>WHERE o.level &lt; 20</code>), or Postgres 14's{" "}
          <code>CYCLE id SET is_cycle USING visited</code> clause, which marks the row where a loop closes and stops there. We
          tried it inside a transaction (making Kabir report to Zoya, then rolling back): walking up from Zoya returned Zoya,
          Kabir, then Zoya again with <code>is_cycle = t</code>, and stopped.
        </p>
      </Deep>

      <h2>generate_series: rows for calendars and gaps</h2>
      <p>
        Reports often need a row for every day, month or quarter, including the empty ones. Your data has no row for a
        quarter with no hires, so you generate the calendar and LEFT JOIN the facts onto it (pattern 11, "Cartesian fill", in the{" "}
        <a href="#/sql/patterns-shape">shaping patterns</a>).
      </p>
      <p>
        <code>generate_series(start, stop, step)</code> is a function that returns one row per step, so it can sit in FROM
        like a table. With dates and <code>INTERVAL '3 months'</code> (a length of time) as the step, it returns one row per
        quarter start. Those rows come out as timestamps, so <code>q::date</code> turns each back into a plain date.
      </p>
      <Code
        id="calendar"
        file="psql"
        code={`SELECT q::date AS quarter_start, COUNT(e.id) AS hires
FROM generate_series(DATE '2020-01-01', DATE '2021-10-01',
                     INTERVAL '3 months') AS q
LEFT JOIN employees e
  ON e.hired_on >= q AND e.hired_on < q + INTERVAL '3 months'
GROUP BY q
ORDER BY q;`}
        output={` quarter_start | hires
---------------+-------
 2020-01-01    |     0
 2020-04-01    |     0
 2020-07-01    |     1
 2020-10-01    |     1
 2021-01-01    |     1
 2021-04-01    |     0
 2021-07-01    |     0
 2021-10-01    |     0`}
        note={<>Ravi (Jul 2020), Kabir (Nov 2020), Meera (Jan 2021). COUNT(e.id), not COUNT(*), so empty quarters show 0: the same trap as Legal in the <a href="#/sql/group-by">GROUP BY lesson</a>.</>}
      />
      <p>
        MySQL has no <code>generate_series</code>. The portable trick is a tiny recursive CTE (MySQL 8 supports{" "}
        <code>WITH RECURSIVE</code>, per the MySQL 8 manual):
      </p>
      <Compare>
        <Side title="Postgres">
          <Code
            id="series"
            file="psql"
            code={`SELECT n FROM generate_series(1, 5) AS n;`}
            output={` n
---
 1
 2
 3
 4
 5`}
          />
        </Side>
        <Side title="Portable recursive version">
          <Code
            id="recseries"
            file="psql"
            code={`WITH RECURSIVE nums AS (
  SELECT 1 AS n
  UNION ALL
  SELECT n + 1 FROM nums WHERE n < 5
)
SELECT n FROM nums;`}
            output={` n
---
 1
 2
 3
 4
 5`}
            note="WHERE n < 5 is the stop condition. Forget it and the query never ends."
          />
        </Side>
      </Compare>

      <h2>Predict the output</h2>
      <Trap n={1} title="Everyone under Kabir" tag="recursive" code={`WITH RECURSIVE under AS (
  SELECT id FROM employees WHERE manager_id = 4
  UNION ALL
  SELECT e.id FROM employees e JOIN under u ON e.manager_id = u.id
)
SELECT count(*) FROM under;`} output={` count
-------
     1`}>
        <p>
          The anchor finds Zoya (Kabir's only report); round 1 finds nobody under Zoya. Kabir himself isn't counted: the
          anchor starts one level below him.
        </p>
      </Trap>
      <Trap n={2} title="No ORDER BY on the recursive result" tag="order" q="Same org CTE, but the last line is SELECT level, name FROM org; (no ORDER BY). What order do you get?" output={` level | name
-------+-------
     1 | Asha
     2 | Ravi
     2 | Meera
     2 | Kabir
     2 | Dev
     2 | Nina
     3 | Zoya`}>
        <p>
          On our run, round by round (breadth-first), because that's how rows were produced. Nothing guarantees it: always
          ORDER BY level, or by path for a tree layout.
        </p>
      </Trap>
      <Trap n={3} title="A path column that doesn't fit" tag="types" code={`WITH RECURSIVE t AS (
  SELECT 1 AS n, 'a'::varchar(1) AS s
  UNION ALL
  SELECT n + 1, s || 'b' FROM t WHERE n < 3
)
SELECT * FROM t;`} output={`ERROR:  recursive query "t" column 2 has type character varying(1) in non-recursive term but type character varying overall
LINE 2:   SELECT 1 AS n, 'a'::varchar(1) AS s
                         ^
HINT:  Cast the output of the non-recursive term to the correct type.`} outputKind="compile">
        <p>
          The anchor fixes each column's type, and the recursive term must produce the same type. Postgres refuses; per the
          MySQL 8 manual, MySQL also takes column types from the anchor alone, so a growing path can be truncated or fail
          with "Data too long". Cast the anchor wide: <code>CAST(name AS text)</code> in Postgres,{" "}
          <code>CAST(name AS CHAR(200))</code> in MySQL.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="CTE vs subquery vs view vs materialized view?">
        <p>
          <strong>Definition:</strong> a CTE or subquery is a named/inline query that exists for one statement; a view is a
          stored query definition; a materialized view stores the query's result rows.
        </p>
        <p>
          <strong>Mechanism:</strong> CTEs and views are expanded into the query that uses them (Postgres 12+ inlines
          single-use CTEs); a materialized view is read like a table and changes only on <code>REFRESH MATERIALIZED VIEW</code>.
        </p>
        <p>
          <strong>Trade-off:</strong> CTE: readability, no reuse across queries. View: reuse and access control, no speed-up.
          Materialized view: fast reads, stale data, refresh cost.
        </p>
        <p>
          <strong>Real system:</strong> a dashboard's daily revenue rollup is a materialized view refreshed nightly; a
          "current_employees" view hides terminated rows from every app query. The{" "}
          <a href="#/sql/views-triggers">views and triggers lesson</a> builds both.
        </p>
      </QA>
      <QA level="mid" q="How does a recursive CTE execute?">
        <p>
          <strong>Definition:</strong> an anchor query plus a recursive query that references the CTE, combined with UNION
          (ALL).
        </p>
        <p>
          <strong>Mechanism:</strong> run the anchor into a working table; repeatedly run the recursive term against only the
          working table's rows, append the output to the result and make it the new working table; stop when a round returns
          nothing. Our org chart: Asha → 5 people → Zoya → empty.
        </p>
        <p>
          <strong>Trade-off:</strong> it's iteration, not true recursion: breadth-first by default. Cycles loop forever with
          UNION ALL; guard with a depth limit, UNION (drops exact duplicate rows, but a growing path column makes rows
          distinct), or the CYCLE clause.
        </p>
        <p>
          <strong>Real system:</strong> category trees, bill of materials (parts made of parts), friend-of-friend
          reachability, and the "manager chain" checks in approval workflows.
        </p>
      </QA>
      <QA level="mid" q="Write a query that shows each employee's level in the hierarchy.">
        <p>
          <strong>Definition:</strong> level = number of manager hops to the top + 1.
        </p>
        <p>
          <strong>Mechanism:</strong> anchor <code>WHERE manager_id IS NULL</code> with <code>1 AS level</code>; recursive
          term joins <code>e.manager_id = o.id</code> and selects <code>o.level + 1</code>. Asha 1; Ravi, Meera, Kabir, Dev,
          Nina 2; Zoya 3.
        </p>
        <p>
          <strong>Trade-off:</strong> a fixed number of self-joins only works if you know the depth; the recursive CTE works
          for any depth. For very large, read-heavy trees, storing a materialized path or using the ltree extension avoids
          recursion at read time.
        </p>
        <p>
          <strong>Real system:</strong> pgexercises "Recursive" asks for exactly these up and down walks on its members'
          recommendation chain.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 2 hours)">
        <p>
          From memory, write the org chart query with level and path, then the "walk up from Zoya" version. Then solve the
          three "Write it" exercises below without opening the solutions.
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): 1.{" "}
          <a href="https://datalemur.com/sql-tutorial">DataLemur</a> 302 (CTE vs subquery). 2.{" "}
          <a href="https://pgexercises.com">pgexercises</a> "Recursive" (all) and "Dates" (all; generate_series appears
          there). 3. DataLemur 306–312 as review of SQL-1 to SQL-3 (self-joins, UNION, clean SQL, execution order, pivoting, string
          functions, and a case study).
        </p>
      </Callout>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · two CTEs: departments above the company average"
        hint={<>One CTE for the average per department, one for the company average (one row), then CROSS JOIN them.</>}
        solution={
          <Code
            id="ex-c1"
            file="psql"
            code={`WITH dept_avg AS (
  SELECT dept_id, AVG(salary) AS avg_sal
  FROM employees
  WHERE dept_id IS NOT NULL
  GROUP BY dept_id
), company AS (
  SELECT AVG(salary) AS avg_sal FROM employees
)
SELECT d.name, ROUND(a.avg_sal) AS dept_avg,
       ROUND(c.avg_sal) AS company_avg
FROM dept_avg a
JOIN departments d ON d.id = a.dept_id
CROSS JOIN company c
WHERE a.avg_sal > c.avg_sal
ORDER BY d.name;`}
            output={`    name     | dept_avg | company_avg
-------------+----------+-------------
 Engineering |   130000 |      102500`}
            note="The company average skips Nina's NULL: 615000 / 6 = 102500. Sales (80000) and HR (65000) are below it."
          />
        }
      >
        <p>Which departments have an average salary above the company-wide average salary? Use one CTE per step.</p>
      </Exercise>
      <Exercise
        title="Write it · a recursive calendar"
        hint={<>Anchor: <code>SELECT DATE '2026-03-01' AS day</code>. Step: <code>day + 1</code>, with a stop condition in WHERE.</>}
        solution={
          <Code
            id="ex-c2"
            file="psql"
            code={`WITH RECURSIVE days AS (
  SELECT DATE '2026-03-01' AS day
  UNION ALL
  SELECT day + 1 FROM days WHERE day < DATE '2026-03-07'
)
SELECT day FROM days;`}
            output={`    day
------------
 2026-03-01
 2026-03-02
 2026-03-03
 2026-03-04
 2026-03-05
 2026-03-06
 2026-03-07`}
            note="The WHERE stops the step once 7 March is produced. This is how you build a calendar in MySQL, which has no generate_series."
          />
        }
      >
        <p>Without generate_series, list the dates from 1 March to 7 March 2026 with a recursive CTE.</p>
      </Exercise>
      <Exercise
        title="Write it · hires per year, zero years included"
        hint={<>generate_series with <code>INTERVAL '1 year'</code>, LEFT JOIN employees on a half-open range, COUNT(e.id).</>}
        solution={
          <Code
            id="ex-c3"
            file="psql"
            code={`SELECT EXTRACT(YEAR FROM y)::int AS year, COUNT(e.id) AS hires
FROM generate_series(DATE '2018-01-01', DATE '2025-01-01',
                     INTERVAL '1 year') AS y
LEFT JOIN employees e
  ON e.hired_on >= y AND e.hired_on < y + INTERVAL '1 year'
GROUP BY y
ORDER BY y;`}
            output={` year | hires
------+-------
 2018 |     0
 2019 |     1
 2020 |     2
 2021 |     1
 2022 |     1
 2023 |     1
 2024 |     1
 2025 |     0`}
            note="COUNT(e.id) gives 0 for 2018 and 2025; COUNT(*) would wrongly give 1."
          />
        }
      >
        <p>Show the number of hires in every year from 2018 to 2025, including years with no hires.</p>
      </Exercise>

      <Recap
        items={[
          <>A CTE (<code>WITH name AS (…)</code>) names a step; later CTEs and the main query use it like a table.</>,
          <>Postgres 12+ inlines single-use CTEs; <code>MATERIALIZED</code> forces computing it once.</>,
          <>Recursive CTE = anchor UNION ALL recursive term; each round sees only the previous round's rows; stops on an empty round.</>,
          <>Org chart: anchor <code>manager_id IS NULL</code>, join <code>e.manager_id = o.id</code>, carry <code>level + 1</code> and <code>path || ' &gt; ' || name</code>.</>,
          <>Guard against cycles (depth limit or CYCLE). Cast the anchor's path column wide.</>,
          <>generate_series (or a recursive counter) + LEFT JOIN + COUNT(col) fills calendar gaps with 0.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can write a recursive org chart query with level and path from memory, and trace its rounds by hand.</>,
          <>You can rewrite a nested subquery as one or more CTEs.</>,
          <>You can produce "hires per quarter including zero quarters" with generate_series.</>,
          <>You predicted every "Predict the output" answer on this page before revealing it.</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

export const SQL_WINDOWS: CoreLesson[] = [
  {
    id: "ranking",
    title: "Window functions: ranking",
    module: "SQL-3 · Window functions & CTEs",
    step: "SQL-3",
    tier: 1,
    lede: "Compute across rows without losing them: OVER, PARTITION BY, ROW_NUMBER vs RANK vs DENSE_RANK on a tie, and top-N per group.",
    Body: RankingBody,
  },
  {
    id: "lag-frames",
    title: "LAG/LEAD, running totals and frames",
    module: "SQL-3 · Window functions & CTEs",
    step: "SQL-3",
    tier: 1,
    lede: "Look at neighbouring rows: LAG/LEAD, running totals, moving averages, and the default-RANGE frame trap that interviewers love.",
    Body: LagFramesBody,
  },
  {
    id: "ctes",
    title: "CTEs and recursive queries",
    module: "SQL-3 · Window functions & CTEs",
    step: "SQL-3",
    tier: 1,
    lede: "Make long queries readable with WITH, walk a hierarchy of any depth with WITH RECURSIVE, and generate calendar rows.",
    Body: CtesBody,
  },
];
