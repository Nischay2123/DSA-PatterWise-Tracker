import type { ReactNode } from "react";
import {
  Arrow,
  Box,
  Callout,
  Code,
  Compare,
  Deep,
  Exercise,
  Figure,
  Flow,
  Gantt,
  Later,
  Points,
  QA,
  Recap,
  Rows,
  Scenario,
  Side,
  Step,
  Stepper,
  Svg,
  T,
  Table,
  Trap,
} from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";
import { EMP_HEAD, EMP_ROWS } from "./data";
import {
  CAB_HEAD,
  CAB_ROWS,
  CUST_HEAD,
  CUST_ROWS,
  EVENT_HEAD,
  EVENT_ROWS,
  LOGIN_HEAD,
  LOGIN_ROWS,
  MEET_HEAD,
  MEET_ROWS,
  ORDER_HEAD,
  ORDER_ROWS,
  PATTERNS_SQL,
  TRIP_HEAD,
  TRIP_ROWS,
  WEATHER_HEAD,
  WEATHER_ROWS,
} from "./patterns-data";

// SQL-4: the 15-pattern catalog. Every query was run on PostgreSQL 18 against
// COMPANY_SQL + PATTERNS_SQL; result tables are its real output.

/** One pattern on one card: how to spot it, the one-line idea, the template, the trap, the practice. */
function Card({
  n,
  name,
  signals,
  idea,
  template,
  trap,
  lc,
}: {
  n: number | string;
  name: string;
  signals: ReactNode;
  idea: ReactNode;
  template: string;
  trap: ReactNode;
  lc: ReactNode;
}) {
  return (
    <Callout kind="rule" title={`Pattern card #${n} · ${name}`}>
      <p>
        <strong>Signal words:</strong> {signals}
      </p>
      <p>
        <strong>Core idea:</strong> {idea}
      </p>
      <Code id={`card-${n}`} file="template.sql" code={template} />
      <p>
        <strong>Trap:</strong> {trap}
      </p>
      <p>
        <strong>Practice:</strong> {lc}
      </p>
    </Callout>
  );
}

function ShopSetup() {
  return (
    <>
      <Callout kind="do" title="Set up the shop tables (once)">
        <p>
          These lessons add a small online shop to the company database: four customers, their orders, their logins and
          their clicks, plus a monthly sales summary, a meeting-room calendar, a week of weather, a row of seats and a tiny
          cab service. Paste the script into <code>psql</code> after the company script from lesson 1. It drops and recreates
          only its own ten tables.
        </p>
      </Callout>
      <Code id="setup" file="shop.sql" code={PATTERNS_SQL} />
    </>
  );
}

/* ================================================================== */
/* Lesson 1 · How to solve any SQL problem                            */
/* ================================================================== */

const METHOD = `WITH ranked AS (
  SELECT dept_id, name, salary,
         DENSE_RANK() OVER (PARTITION BY dept_id
                            ORDER BY salary DESC) AS dr
  FROM employees
  WHERE salary IS NOT NULL
)
SELECT d.name AS department, r.name, r.salary
FROM departments d
LEFT JOIN ranked r ON r.dept_id = d.id AND r.dr = 2
ORDER BY d.name, r.name;`;

const METHOD_OUT = ` department  | name  | salary
-------------+-------+--------
 Engineering | Meera | 120000
 Engineering | Ravi  | 120000
 HR          |       |
 Legal       |       |
 Sales       | Zoya  |  70000`;

const CATALOG: ReactNode[][] = [
  ["1", "Conditional aggregation / pivot", "one column per…, count of X and of Y, rate, percentage of", <code>SUM(CASE…)</code>, "Shaping"],
  ["2", "Top-N per group, Nth highest", "top 3 per…, highest in each, Nth highest, second most", <code>DENSE_RANK</code>, "Ranking"],
  ["3", "Dedup, keep latest", "duplicate, remove copies, latest / current / most recent per…", <code>ROW_NUMBER() = 1</code>, "Ranking"],
  ["4", "Anti-join", "never, without, no…, didn't, missing", <code>NOT EXISTS</code>, "Ranking"],
  ["5", "Self-join comparison", "than their manager, than yesterday, pairs, same… as another", "join t to t", "Ranking"],
  ["6", "Previous / next row, growth", "previous, next, change, growth, MoM, YoY", <code>LAG / LEAD</code>, "Time"],
  ["7", "Running total / moving average", "cumulative, so far, to date, rolling, last 7 days", "window frame", "Time"],
  ["8", "Gaps & islands / streaks", "consecutive, in a row, streak, continuous ranges", <code>date − ROW_NUMBER</code>, "Time"],
  ["9", "Sessionization", "session, visit, idle more than 30 min", "LAG flag → running SUM", "Time"],
  ["10", "First event / funnel / retention", "first, came back, retention, cohort, funnel, conversion", "MIN + join back", "Time"],
  ["11", "Cartesian fill", "every X for every Y, include zeros, months with no sales", "CROSS JOIN + LEFT JOIN", "Shaping"],
  ["12", "Relational division / set difference", "all, every one of, only, but not", <code>HAVING COUNT = total</code>, "Shaping"],
  ["13", "Hierarchy", "manager chain, all reports under, tree, depth, path", <code>WITH RECURSIVE</code>, "Shaping"],
  ["14", "Median / percentile", "median, middle value, p90, quartile", <code>PERCENTILE_CONT</code>, "Shaping"],
  ["15", "Interval overlap", "overlap, clash, double booking, at the same time", <code>a.s &lt; b.e AND b.s &lt; a.e</code>, "Shaping"],
];

function MethodBody() {
  return (
    <>
      <Scenario
        title="HR asks the hardest question yet"
        cast={[
          ["employees", "the 7 people from lesson 1; the facts every answer is built from"],
          ["departments", "the 4 teams; every one of them must appear in the answer"],
          ["Ravi & Meera", "both earn 120000, both are second in Engineering: a tie"],
          ["Dev", "alone in HR, so HR has no second earner: an empty group"],
          ["Legal", "has nobody at all: another empty group"],
          ["Nina", "no team and no salary (NULL): she must not break anything"],
        ]}
      >
        <p>
          HR's message: <em>"For every department, who earns the second-highest salary there? List every department, even if
          nobody qualifies."</em> You have seen every piece of this before (ranking, joins, NULL), but it still feels hard,
          because nothing tells you which piece goes where. This lesson gives you a fixed 5-step method that turns any SQL
          question into a query, and a map from the <em>words</em> in a question to the 15 patterns in the next three lessons.
        </p>
      </Scenario>

      <Rows title="employees (from lesson 1)" head={EMP_HEAD} rows={EMP_ROWS} hl={[2, 3]} note="Departments: 1 Engineering, 2 Sales, 3 HR, 4 Legal. Ravi and Meera (rows 2–3) tie." />

      <h2>Why a method beats memorising queries</h2>
      <p>
        Interviewers change the story (salaries, logins, trips, seats) but reuse a small number of shapes. If you memorise
        answers you need hundreds; if you learn to <strong>restate</strong> the question and <strong>name the shape</strong>,
        you need about fifteen. Every pattern lesson in this module uses the same five steps, so practise them on an easy
        question until they are automatic.
      </p>

      <h2>The 5-step method</h2>
      <Points>
        <li>
          <strong>1 · Restate the output grain.</strong> Finish the sentence "the answer has <em>one row per ___</em>". Write
          the answer's column headers before any SQL. Here: one row per department, plus extra rows when people tie.
        </li>
        <li>
          <strong>2 · Find the source rows.</strong> Which tables hold the facts? Which table holds <em>every</em> row the
          answer must show? That one drives the query; the others join to it. Here: every department must appear, so{" "}
          <code>departments</code> drives and <code>employees</code> is LEFT JOINed.
        </li>
        <li>
          <strong>3 · Filter.</strong> Which rows can never matter? Decide what NULL means. Here: Nina has no salary, so she
          can't have a rank; drop her before ranking.
        </li>
        <li>
          <strong>4 · Shape.</strong> If the answer has <em>fewer rows</em> than the input (one per group), use{" "}
          <code>GROUP BY</code>. If it keeps the rows and adds a number (a rank, a running total, the previous value), use a{" "}
          <strong>window function</strong>. If you must filter on that window value, wrap it in a CTE first.
        </li>
        <li>
          <strong>5 · Verify on edge cases.</strong> Run the query in your head on the tiny table: a <em>tie</em> (Ravi &amp;
          Meera), a <em>NULL</em> (Nina), an <em>empty group</em> (HR, Legal), duplicates, a single row.
        </li>
      </Points>
      <Flow
        caption={<>The five steps as a pipeline. The first two happen on paper, before you type any SQL; most wrong answers come from skipping them.</>}
        chart={`flowchart LR
  S1["1 · Grain<br/>one row per department"] --> S2["2 · Sources<br/>departments LEFT JOIN employees"]
  S2 --> S3["3 · Filter<br/>drop Nina: salary NULL"]
  S3 --> S4["4 · Shape<br/>DENSE_RANK per department"]
  S4 --> S5["5 · Verify<br/>tie · NULL · empty group"]`}
      />

      <h2>The method on HR's question</h2>
      <p>
        Step through it. Each step lights up the part of the final query it produced. Notice that the query is written in a
        different order from the steps: you <em>think</em> grain → sources → filter → shape, then you assemble.
      </p>
      <Stepper code="method" after={<Code id="method" file="second_per_dept.sql" code={METHOD} output={METHOD_OUT} />}>
        <Step line={8} caption={<><b>1 · Grain.</b> One row per department, so the SELECT list is department, name, salary. Sketch the answer first, with question marks. Four departments, so at least four rows.</>}>
          <Rows title="the answer we want (sketch)" head={["department", "name", "salary"]} rows={[["Engineering", "?", "?"], ["HR", "?", "?"], ["Legal", "?", "?"], ["Sales", "?", "?"]]} />
        </Step>
        <Step line="5,9" caption={<><b>2 · Sources.</b> The people and salaries live in <code>employees</code>. But Legal has no employees, and it must still appear, so <code>departments</code> drives the query (line 9) and the people are joined to it.</>}>
          <Rows title="employees (the facts)" head={["name", "dept_id", "salary"]} rows={EMP_ROWS.map((r) => [r[1], r[2], r[4]])} />
        </Step>
        <Step line={6} caption={<><b>3 · Filter.</b> Nina's salary is NULL. A NULL can't be "second highest", and Postgres would sort it <em>first</em> in a DESC ranking, so drop her before ranking.</>}>
          <Rows title="after WHERE salary IS NOT NULL" head={["name", "dept_id", "salary"]} rows={EMP_ROWS.map((r) => [r[1], r[2], r[4]])} dim={[7]} />
        </Step>
        <Step line="2-4" caption={<><b>4 · Shape.</b> We need names, so GROUP BY (which collapses rows) is wrong. A window function keeps every row and adds a rank inside each department. DENSE_RANK gives tied salaries the same number, so Ravi and Meera are both 2.</>}>
          <Rows title="ranked (the CTE)" head={["dept_id", "name", "salary", "dr"]} rows={[[1, "Asha", 150000, 1], [1, "Meera", 120000, 2], [1, "Ravi", 120000, 2], [2, "Kabir", 90000, 1], [2, "Zoya", 70000, 2], [3, "Dev", 65000, 1]]} hl={[2, 3, 5]} />
        </Step>
        <Step line={10} caption={<><b>5 · Assemble and verify.</b> Every department LEFT JOINs to its rank-2 people. Tie: both Ravi and Meera appear. Empty group: HR (only Dev, rank 1) and Legal (nobody) still appear with NULLs. NULL: Nina is nowhere. All three edge cases pass.</>}>
          <Rows title="result" head={["department", "name", "salary"]} rows={[["Engineering", "Meera", 120000], ["Engineering", "Ravi", 120000], ["HR", null, null], ["Legal", null, null], ["Sales", "Zoya", 70000]]} hl={[1, 2, 3, 4]} />
        </Step>
      </Stepper>

      <Compare>
        <Side kind="bad" title="Rank filter in WHERE: HR and Legal vanish">
          <Code
            id="wrongwhere"
            file="psql"
            code={`... FROM departments d
LEFT JOIN ranked r ON r.dept_id = d.id
WHERE r.dr = 2
ORDER BY d.name, r.name;`}
            output={` department  | name  | salary
-------------+-------+--------
 Engineering | Meera | 120000
 Engineering | Ravi  | 120000
 Sales       | Zoya  |  70000`}
          />
        </Side>
        <Side kind="good" title="Rank filter in ON: every department stays">
          <Code
            id="rightwhere"
            file="psql"
            code={`... FROM departments d
LEFT JOIN ranked r ON r.dept_id = d.id
                  AND r.dr = 2
ORDER BY d.name, r.name;`}
            output={METHOD_OUT}
          />
        </Side>
      </Compare>
      <Callout kind="trap" title="Trap: a LEFT JOIN quietly becoming an INNER JOIN">
        <p>
          The LEFT JOIN gives Legal a row whose right side is all NULL. <code>WHERE r.dr = 2</code> then tests{" "}
          <code>NULL = 2</code>, which is unknown, so the row is dropped, exactly like an inner join. Conditions on the{" "}
          <em>optional</em> side of a LEFT JOIN belong in <code>ON</code>. Conditions on the driving side belong in{" "}
          <code>WHERE</code>. (First met in <a href="#/sql/joins">JOINs</a>.)
        </p>
      </Callout>

      <h2>Step 2 starts with a look at the data</h2>
      <p>
        Before writing, spend 30 seconds finding the edge cases that will be in the test data. One query tells you how many
        NULLs and ties to expect:
      </p>
      <Code
        id="profile"
        file="psql"
        code={`SELECT COUNT(*)                  AS rows,
       COUNT(*) - COUNT(salary)  AS null_salaries,
       COUNT(*) - COUNT(dept_id) AS null_depts,
       COUNT(DISTINCT salary)    AS distinct_salaries
FROM employees;`}
        output={` rows | null_salaries | null_depts | distinct_salaries
------+---------------+------------+-------------------
    7 |             1 |          1 |                 5`}
        note="7 rows but only 5 distinct salaries among the 6 non-NULL ones: there is a tie. One NULL salary and one NULL department: there is a Nina."
      />
      <Table
        head={["Edge case", "What it breaks", "How to check in your head"]}
        rows={[
          ["Ties", "ROW_NUMBER picks an arbitrary one of the tied rows (plan-dependent, can change between runs); LIMIT cuts a tie in half", "Ravi & Meera: are both in or both out?"],
          ["NULL", "= and <> are unknown; NOT IN returns nothing; DESC sorts NULL first in Postgres", "Where does Nina end up?"],
          ["Empty group", "INNER JOIN drops it; COUNT(*) says 1 instead of 0", "Does Legal appear with 0 / NULL?"],
          ["Duplicates", "COUNT and SUM double; streaks and joins inflate", "Is there a row that appears twice?"],
          ["Gaps in time", "LAG compares with the previous row, not the previous day", "Is a date or month missing?"],
          ["One row / no rows", "\"second highest\" must return NULL, not an empty result", "What if the table had one employee?"],
        ]}
      />

      <h2>Which pattern? Read the signal words</h2>
      <p>
        The 15 patterns fall into three families. A few words in the question usually give the family away, and then one
        phrase names the pattern. The table is the whole catalog; the charts below are the same thing as a decision path.
      </p>
      <Table head={["#", "Pattern", "Signal words", "Core trick", "Lesson"]} rows={CATALOG} />
      <Flow
        caption={<>First decision: which family? Ask what the answer compares or reshapes.</>}
        chart={`flowchart TD
  Q["Read the problem.<br/>Finish: one row per ___"] --> F1{"Words like top, highest, Nth,<br/>latest, duplicate, never,<br/>than their manager?"}
  F1 -- "yes" --> R["Ranking and comparison<br/>patterns 2 · 3 · 4 · 5"]
  F1 -- "no" --> F2{"Rows in time order: previous,<br/>growth, running, consecutive,<br/>session, first, retention?"}
  F2 -- "yes" --> TS["Time series<br/>patterns 6 · 7 · 8 · 9 · 10"]
  F2 -- "no" --> F3{"Answer shaped unlike the tables:<br/>one column per, every, all,<br/>tree, median, overlap?"}
  F3 -- "yes" --> SH["Shaping<br/>patterns 1 · 11 · 12 · 13 · 14 · 15"]
  F3 -- "no" --> B["Plain JOIN + GROUP BY<br/>SQL-1 and SQL-2"]`}
      />
      <Flow
        caption={<>Inside the ranking family. HR's question hits the first box: "second-highest in each department".</>}
        chart={`flowchart TD
  R0["Ranking and comparison"] --> R1{"top N per group,<br/>Nth highest?"}
  R1 -- "yes" --> P2["2 · DENSE_RANK in a CTE"]
  R1 -- "no" --> R2{"duplicates, latest<br/>or current row per key?"}
  R2 -- "yes" --> P3["3 · ROW_NUMBER = 1"]
  R2 -- "no" --> R3{"never, without,<br/>has no matching row?"}
  R3 -- "yes" --> P4["4 · NOT EXISTS"]
  R3 -- "no" --> R4{"compare a row with<br/>a related row?"}
  R4 -- "yes" --> P5["5 · self-join"]`}
      />
      <Flow
        caption={<>Inside the time family. The question is always: what does each row need to see? The row before it, all rows before it, its run, its session, or the user's first row.</>}
        chart={`flowchart TD
  T0["Time series"] --> T1{"previous / next value,<br/>growth %?"}
  T1 -- "yes" --> P6["6 · LAG / LEAD"]
  T1 -- "no" --> T2{"cumulative, so far,<br/>rolling average?"}
  T2 -- "yes" --> P7["7 · window frame"]
  T2 -- "no" --> T3{"consecutive days,<br/>streak, in a row?"}
  T3 -- "yes" --> P8["8 · date minus ROW_NUMBER"]
  T3 -- "no" --> T4{"split by idle time,<br/>sessions?"}
  T4 -- "yes" --> P9["9 · LAG flag + running SUM"]
  T4 -- "no" --> T5{"first time, came back,<br/>funnel, cohort?"}
  T5 -- "yes" --> P10["10 · MIN + join back"]`}
      />
      <Flow
        caption={<>Inside the shaping family. These change the shape of the answer: rows into columns, holes filled, sets compared, trees walked, middles found, intervals matched.</>}
        chart={`flowchart TD
  H0["Shaping"] --> H1{"one column per value,<br/>rate per group?"}
  H1 -- "yes" --> P1["1 · SUM CASE / FILTER"]
  H1 -- "no" --> H2{"every X for every Y,<br/>zeros included?"}
  H2 -- "yes" --> P11["11 · CROSS JOIN + LEFT JOIN"]
  H2 -- "no" --> H3{"did all of, every one,<br/>A but not B?"}
  H3 -- "yes" --> P12["12 · HAVING COUNT = total"]
  H3 -- "no" --> H4{"chain, tree,<br/>depth, path?"}
  H4 -- "yes" --> P13["13 · WITH RECURSIVE"]
  H4 -- "no" --> H5{"median,<br/>percentile?"}
  H5 -- "yes" --> P14["14 · PERCENTILE_CONT"]
  H5 -- "no" --> P15["15 · overlap test"]`}
      />
      <Callout kind="tip" title="Interview tip: say the pattern out loud">
        <p>
          Before typing, say: "This is top-N per group, so I'll rank inside each department with DENSE_RANK in a CTE and keep
          rank 2; I'm using DENSE_RANK because of ties, and a LEFT JOIN so empty departments still show." That one sentence
          shows the interviewer your method, and it's where most of the marks are.
        </p>
      </Callout>

      <h2>The logical order, and why patterns need CTEs</h2>
      <p>
        The database runs the clauses in a fixed order. Window functions run late: after <code>WHERE</code>,{" "}
        <code>GROUP BY</code> and <code>HAVING</code>, just before <code>SELECT</code> names the columns. That single fact
        explains why so many patterns are written as "compute in a CTE, filter outside".
      </p>
      <Flow
        caption={<>Logical order of a query with a window function. A window value doesn't exist yet when WHERE runs, so you can't filter on it there.</>}
        chart={`flowchart LR
  A["FROM / JOIN"] --> B["WHERE"]
  B --> C["GROUP BY"]
  C --> D["HAVING"]
  D --> E["window functions<br/>DENSE_RANK, LAG, SUM OVER"]
  E --> F["SELECT"]
  F --> G["DISTINCT"]
  G --> H["ORDER BY"]
  H --> I["LIMIT"]`}
      />
      <Code
        id="winwhere"
        file="psql"
        code={`SELECT name FROM employees
WHERE DENSE_RANK() OVER (ORDER BY salary DESC) = 2;`}
        output={`ERROR:  window functions are not allowed in WHERE
LINE 2: WHERE DENSE_RANK() OVER (ORDER BY salary DESC) = 2;
              ^`}
        outputKind="compile"
        note="The fix is what HR's query does: compute the rank inside a CTE (or subquery), then filter it in the outer query, where it is just a column."
      />
      <p>
        Window functions themselves (PARTITION BY, ORDER BY inside OVER, the three ranking functions) are taught in{" "}
        <a href="#/sql/ranking">Window functions: ranking</a>; this lesson only uses them.
      </p>
      <Points>
        <li>
          Aggregates can feed a window: <code>RANK() OVER (ORDER BY SUM(amount) DESC)</code> works, because GROUP BY has
          already run when the window is computed.
        </li>
        <li>
          A <code>SELECT</code> alias exists only from <code>ORDER BY</code> onwards. Repeat the expression in{" "}
          <code>WHERE</code>/<code>HAVING</code>, or wrap the query.
        </li>
      </Points>

      <h2>Predict the output</h2>
      <Trap n={1} title="Names from a GROUP BY" tag="shape" code={`SELECT dept_id, name, MAX(salary)
FROM employees
GROUP BY dept_id;`} output={`ERROR:  column "employees.name" must appear in the GROUP BY clause or be used in an aggregate function`} outputKind="compile">
        <p>
          GROUP BY makes one row per department, but each department has several names, so Postgres refuses to guess which
          one. Wanting a name <em>next to</em> a group's maximum is the signal for a window function (pattern #2), not GROUP BY.
        </p>
      </Trap>
      <Trap n={2} title="How many rows?" tag="LEFT JOIN" q="HR's query, but the rank filter moved from ON to WHERE. How many rows, and which departments disappear?">
        <p>
          3 rows: Meera, Ravi, Zoya. HR and Legal disappear because their joined rows have <code>dr</code> = NULL, and{" "}
          <code>NULL = 2</code> is unknown.
        </p>
      </Trap>
      <Trap n={3} title="ROW_NUMBER instead of DENSE_RANK" tag="ties" q="Replace DENSE_RANK with ROW_NUMBER in HR's query. What changes for Engineering?">
        <p>
          Ravi and Meera get 2 and 3 in some order the database chooses, so only one of them is reported as "second", and
          which one can change between runs. Ties are the reason HR's query uses DENSE_RANK.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="How do you approach a SQL problem you have never seen before?">
        <p>
          <strong>Definition:</strong> I restate the output grain, find the source rows, filter, shape, and verify on edge
          cases. <strong>Mechanism:</strong> grain decides GROUP BY vs window; "must show every X" decides which table drives
          a LEFT JOIN; the edge cases (ties, NULL, empty groups) decide DENSE_RANK vs ROW_NUMBER and ON vs WHERE.{" "}
          <strong>Trade-off:</strong> 2 minutes of planning feels slow in a live round, but rewriting a wrong query costs
          more. <strong>Example:</strong> "second-highest per department, all departments shown" is DENSE_RANK in a CTE plus{" "}
          <code>departments LEFT JOIN … ON … AND dr = 2</code>.
        </p>
      </QA>
      <QA level="basic" q="GROUP BY or a window function: how do you choose?">
        <p>
          <strong>Definition:</strong> GROUP BY collapses each group to one row; a window function computes over a group but
          keeps every row. <strong>Mechanism:</strong> windows run after GROUP BY/HAVING, on the rows that survive, and add a
          column. <strong>Trade-off:</strong> if you need detail columns (names) next to a group value (max, rank, share of
          total), GROUP BY can't do it without joining back; a window can. <strong>Example:</strong>{" "}
          <code>salary - AVG(salary) OVER (PARTITION BY dept_id)</code> shows each person's gap from their team average in one
          pass.
        </p>
      </QA>
      <QA level="mid" q="Why can't a window function appear in WHERE, and what do you do instead?">
        <p>
          <strong>Definition:</strong> WHERE filters input rows; window values are computed later in the logical order.{" "}
          <strong>Mechanism:</strong> FROM → WHERE → GROUP BY → HAVING → window functions → SELECT → DISTINCT → ORDER BY → LIMIT, so at WHERE time
          the rank doesn't exist. <strong>Trade-off:</strong> a CTE or subquery adds a level of nesting but makes the steps
          readable; Postgres inlines simple CTEs (since version 12) so it costs nothing. <strong>Example:</strong> Snowflake,
          BigQuery and DuckDB added a <code>QUALIFY</code> clause that filters on windows directly; Postgres and MySQL don't
          have it, so interviews expect the CTE.
        </p>
      </QA>
      <QA level="mid" q="Why does a LEFT JOIN followed by WHERE on the right table act like an INNER JOIN?">
        <p>
          <strong>Definition:</strong> LEFT JOIN keeps unmatched left rows by filling the right side with NULL.{" "}
          <strong>Mechanism:</strong> a WHERE test on a right-side column is unknown for those NULLs, so the rows are dropped
          after the join. <strong>Trade-off:</strong> put "which right rows may match" in ON, and "which result rows to keep"
          in WHERE. <strong>Example:</strong> moving <code>r.dr = 2</code> from ON to WHERE drops HR and Legal.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 1 hour, plus optional extras)">
        <p>
          The practice for this lesson is the three "Write it" tasks below: do each on paper or in psql before opening its
          solution. For every one, write the grain sentence, the answer's column headers and the driving table first (steps
          1–2), and name the pattern in under a minute using the charts above.
        </p>
        <p>
          <strong>Optional extra</strong> (not needed to finish this lesson): Darshil Parmar's "12 SQL Patterns" video (1 h)
          as a second map, Olga Braginskaya's "Patterns over Queries" article, and steps 1–2 on paper for five LeetCode SQL 50
          problems (176, 185, 197, 1193, 1280), which you'll solve in the <a href="#/sql/sql50-plan">practice plan</a>.
        </p>
      </Callout>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · the method on a new question"
        hint={<>It is HR's query with two changes: sort salaries upward, and keep rank 1.</>}
        solution={
          <Code
            id="ex-m1"
            file="psql"
            code={`WITH ranked AS (
  SELECT dept_id, name, salary,
         DENSE_RANK() OVER (PARTITION BY dept_id
                            ORDER BY salary) AS dr
  FROM employees
  WHERE salary IS NOT NULL
)
SELECT d.name AS department, r.name, r.salary
FROM departments d
LEFT JOIN ranked r ON r.dept_id = d.id AND r.dr = 1
ORDER BY d.name, r.name;`}
            output={` department  | name  | salary
-------------+-------+--------
 Engineering | Meera | 120000
 Engineering | Ravi  | 120000
 HR          | Dev   |  65000
 Legal       |       |
 Sales       | Zoya  |  70000`}
            note="Grain: one row per department, or one per tied person. Ravi and Meera tie for lowest in Engineering, so both appear; Legal appears with NULLs because the rank filter sits in ON."
          />
        }
      >
        <p>
          "For every department, who earns the <em>lowest</em> salary there? List every department." Write the grain sentence
          first, then the query.
        </p>
      </Exercise>
      <Exercise
        title="Write it · a filter that must go in ON"
        hint={<>Departments drive the query (every one must appear). Put <code>e.salary &gt; 100000</code> in the LEFT JOIN's ON, and COUNT a column from employees.</>}
        solution={
          <Code
            id="ex-m2"
            file="psql"
            code={`SELECT d.name AS department, COUNT(e.id) AS high_earners
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
                     AND e.salary > 100000
GROUP BY d.id, d.name
ORDER BY d.name;`}
            output={` department  | high_earners
-------------+--------------
 Engineering |            3
 HR          |            0
 Legal       |            0
 Sales       |            0`}
            note="Move the salary test to WHERE and HR, Legal and Sales vanish: their joined rows fail the test (or are NULL) and are dropped after the join."
          />
        }
      >
        <p>For every department, count the people earning more than 100000. Departments with nobody like that must show 0.</p>
      </Exercise>
      <Exercise
        title="Write it · name the pattern (paper, 3 minutes)"
        solution={
          <ol>
            <li><strong>#10, first event</strong>: MIN(ordered_at) per customer, then join back for the amount.</li>
            <li><strong>#6, previous row / growth</strong>: monthly totals, then LAG(revenue) and keep rows where revenue &lt; prev.</li>
            <li><strong>#4, anti-join</strong>: customers with NOT EXISTS a login.</li>
          </ol>
        }
      >
        <p>For each question, write the pattern number and its key move in one line. No SQL.</p>
        <ol>
          <li>"Each customer's first order and its amount."</li>
          <li>"Months in which revenue fell compared with the month before."</li>
          <li>"Customers who have never logged in."</li>
        </ol>
      </Exercise>

      <Recap
        items={[
          <>Five steps: grain → sources → filter → shape → verify. Steps 1–2 happen before any SQL.</>,
          <>"Every X must appear" means X's table drives a LEFT JOIN, and filters on the other side go in ON.</>,
          <>Fewer rows than input → GROUP BY. Same rows plus a number → window. Filter on a window → wrap it in a CTE.</>,
          <>Always check ties, NULL, empty groups, duplicates and gaps in time on the tiny table.</>,
          <>Signal words name the family, then the pattern: ranking (2–5), time (6–10), shaping (1, 11–15).</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can say the 5 steps from memory and apply them aloud to HR's question in under 2 minutes.</>,
          <>Given any problem statement from this module, you name its family and pattern in under 1 minute.</>,
          <>You can explain, with the Legal row, why a filter on the optional side of a LEFT JOIN belongs in ON.</>,
          <>You can recite the logical order including where window functions run, and fix a "window in WHERE" error.</>,
          <>You wrote the three "Write it" tasks above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 2 · Ranking & comparison patterns (#2–#5)                    */
/* ================================================================== */

const TOP1 = `WITH ranked AS (
  SELECT d.name AS department, e.name, e.salary,
         DENSE_RANK() OVER (PARTITION BY e.dept_id
                            ORDER BY e.salary DESC) AS dr
  FROM employees e
  JOIN departments d ON d.id = e.dept_id
)
SELECT department, name, salary
FROM ranked
WHERE dr = 1
ORDER BY department;`;

const CORR = `SELECT MAX(salary) AS second_highest
FROM employees e
WHERE 1 = (SELECT COUNT(DISTINCT x.salary)
           FROM employees x
           WHERE x.salary > e.salary);`;

const WAY2_ROWS: (string | number | null)[][] = [
  ["Asha", 150000, 0],
  ["Ravi", 120000, 1],
  ["Meera", 120000, 1],
  ["Kabir", 90000, 2],
  ["Zoya", 70000, 3],
  ["Dev", 65000, 4],
  ["Nina", null, 0],
];

const LATEST = `WITH ranked AS (
  SELECT user_id, event, ts,
         ROW_NUMBER() OVER (PARTITION BY user_id
                            ORDER BY ts DESC, id DESC) AS rn
  FROM events
)
SELECT user_id, event, ts::time AS at
FROM ranked
WHERE rn = 1
ORDER BY user_id;`;

const ANTI = `SELECT d.name
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
WHERE e.dept_id IS NULL;`;

const RISING = `SELECT t.day, y.temp AS yesterday, t.temp AS today
FROM weather t
JOIN weather y ON y.day = t.day - 1
WHERE t.temp > y.temp
ORDER BY t.day;`;

function RankBody() {
  return (
    <>
      <Scenario
        title="Leaderboards, duplicates and the missing ones"
        cast={[
          ["employees", "the company's 7 people: ranking, Nth highest, anti-join, managers"],
          ["Ravi & Meera", "tie at 120000: the reason DENSE_RANK exists"],
          ["Nina", "NULL salary and NULL department: breaks DESC sorts and NOT IN"],
          ["Legal", "the department nobody works in: the anti-join answer"],
          ["events", "the shop's click log; event 4 is a retry copy of event 3"],
          ["logins", "a table with no primary key and one exact duplicate row"],
          ["weather", "5 days of temperature; 4 March is missing"],
        ]}
      >
        <p>
          Four patterns, one family: they all <strong>compare rows with other rows</strong>. Who is first in each team? Which
          rows are copies of an earlier row? Which department has no matching employee? Is today warmer than yesterday? The
          company tables answer the people questions; the shop tables (set up below) answer the rest.
        </p>
      </Scenario>
      <ShopSetup />

      {/* ---------------- #2 ---------------- */}
      <h2>#2 · Top-N per group and Nth highest</h2>
      <Card
        n={2}
        name="Top-N per group, Nth highest"
        signals={<>"top 3 per…", "highest in each…", "Nth highest", "second most", "rank", "leaderboard".</>}
        idea={<>Number the rows inside each group with DENSE_RANK in a CTE, then keep the numbers you want outside it.</>}
        template={`WITH ranked AS (
  SELECT *,
         DENSE_RANK() OVER (PARTITION BY group_col
                            ORDER BY score DESC) AS dr
  FROM t
  WHERE score IS NOT NULL
)
SELECT * FROM ranked WHERE dr <= 3;`}
        trap={<>Postgres sorts NULL <em>first</em> in DESC, so a NULL score becomes rank 1. Filter NULLs or write <code>NULLS LAST</code>.</>}
        lc={<>LC 176, 177, 178, 184, 185.</>}
      />
      <p>
        Three numbering functions, three behaviours on ties (taught in full in{" "}
        <a href="#/sql/ranking">Window functions: ranking</a>). Here they are on Engineering, where Ravi and Meera tie:
      </p>
      <Code
        id="ranks"
        file="psql"
        code={`SELECT dept_id, name, salary,
       ROW_NUMBER() OVER w AS rn,
       RANK()       OVER w AS rnk,
       DENSE_RANK() OVER w AS drnk
FROM employees
WHERE dept_id = 1
WINDOW w AS (ORDER BY salary DESC);`}
        output={` dept_id | name  | salary | rn | rnk | drnk
---------+-------+--------+----+-----+------
       1 | Asha  | 150000 |  1 |   1 |    1
       1 | Ravi  | 120000 |  2 |   2 |    2
       1 | Meera | 120000 |  3 |   2 |    2`}
        note="ROW_NUMBER gave Ravi 2 and Meera 3, but that's arbitrary: nothing in the query decides between them. If a fourth person earned 90000, RANK would give them 4 (it skips a number after a tie) and DENSE_RANK would give 3."
      />
      <Table
        head={["Question says", "Use", "Why"]}
        rows={[
          ["top 3 salaries (amounts), Nth highest salary", "DENSE_RANK", "tied amounts count once; no gaps"],
          ["exactly 3 people / one row per group", "ROW_NUMBER + a unique tie-breaker", "always distinct numbers"],
          ["competition ranking (1, 2, 2, 4)", "RANK", "skips after ties, like sports tables"],
        ]}
      />
      <p>
        The highest earner in each department (LC 184), step by step:
      </p>
      <Stepper code="top1" after={<Code id="top1" file="dept_highest.sql" code={TOP1} output={` department  | name  | salary
-------------+-------+--------
 Engineering | Asha  | 150000
 HR          | Dev   |  65000
 Sales       | Kabir |  90000`} />}>
        <Step line="5-6" caption={<><b>FROM + JOIN.</b> The inner join to departments drops Nina (dept NULL matches nothing). 6 rows remain.</>}>
          <Rows title="employees ⋈ departments" head={["department", "name", "salary"]} rows={[["Engineering", "Asha", 150000], ["Engineering", "Ravi", 120000], ["Engineering", "Meera", 120000], ["Sales", "Kabir", 90000], ["Sales", "Zoya", 70000], ["HR", "Dev", 65000]]} />
        </Step>
        <Step line={3} caption={<><b>PARTITION BY e.dept_id</b> splits the rows into one group per department. Each group is numbered on its own; numbering restarts at 1 in every group.</>}>
          <Rows title="three partitions" head={["department", "name", "salary"]} rows={[["Engineering", "Asha", 150000], ["Engineering", "Meera", 120000], ["Engineering", "Ravi", 120000], ["HR", "Dev", 65000], ["Sales", "Kabir", 90000], ["Sales", "Zoya", 70000]]} />
        </Step>
        <Step line="3-4" caption={<><b>ORDER BY e.salary DESC</b> inside each group, then DENSE_RANK numbers them. Ravi and Meera share 2.</>}>
          <Rows title="ranked (the CTE)" head={["department", "name", "salary", "dr"]} rows={[["Engineering", "Asha", 150000, 1], ["Engineering", "Meera", 120000, 2], ["Engineering", "Ravi", 120000, 2], ["HR", "Dev", 65000, 1], ["Sales", "Kabir", 90000, 1], ["Sales", "Zoya", 70000, 2]]} />
        </Step>
        <Step line={10} caption={<><b>WHERE dr = 1</b> runs in the outer query, where dr is an ordinary column. Change it to <code>dr &lt;= 2</code> and all 6 rows survive, with both Ravi and Meera as Engineering's second (LC 185 is this with 3).</>}>
          <Rows title="result" head={["department", "name", "salary", "dr"]} rows={[["Engineering", "Asha", 150000, 1], ["Engineering", "Meera", 120000, 2], ["Engineering", "Ravi", 120000, 2], ["HR", "Dev", 65000, 1], ["Sales", "Kabir", 90000, 1], ["Sales", "Zoya", 70000, 2]]} hl={[1, 4, 5]} dim={[2, 3, 6]} />
        </Step>
      </Stepper>
      <Compare>
        <Side kind="bad" title="ROW_NUMBER for top 2: half a tie">
          <Code
            id="rn2"
            file="psql"
            code={`SELECT name, salary
FROM (SELECT name, salary,
             ROW_NUMBER() OVER (ORDER BY salary DESC) AS rn
      FROM employees
      WHERE dept_id = 1) t
WHERE rn <= 2;`}
            output={` name | salary
------+--------
 Asha | 150000
 Ravi | 120000`}
          />
        </Side>
        <Side kind="good" title="DENSE_RANK for top 2 salaries: the whole tie">
          <Rows head={["name", "salary", "dr"]} rows={[["Asha", 150000, 1], ["Meera", 120000, 2], ["Ravi", 120000, 2]]} note="Engineering rows of the dr <= 2 version. Meera earns exactly what Ravi earns, so dropping her is a wrong answer." />
        </Side>
      </Compare>

      <h3>Nth highest salary, three ways (LC 176, 177)</h3>
      <p>
        The second-highest <em>distinct</em> salary is 120000 (Ravi and Meera count once). The question also demands{" "}
        <strong>NULL when it doesn't exist</strong>, which is where most attempts fail: a query that returns <em>no row</em> is
        not the same as a row containing NULL.
      </p>
      <Code
        id="way1"
        file="psql"
        code={`-- Way 1: sort distinct salaries, skip N-1, take 1
SELECT (SELECT DISTINCT salary
        FROM employees
        WHERE salary IS NOT NULL
        ORDER BY salary DESC
        LIMIT 1 OFFSET 1) AS second_highest;`}
        output={` second_highest
----------------
         120000`}
        note="The outer SELECT around a scalar subquery is the NULL trick: a scalar subquery with no rows evaluates to NULL, so the answer is always exactly one row."
      />
      <Stepper
        code="way2"
        after={
          <Code
            id="way2"
            file="psql"
            code={`-- Way 2: a salary is Nth highest when exactly N-1 distinct salaries beat it
${CORR}`}
            output={` second_highest
----------------
         120000`}
            note="MAX() over zero rows is NULL, so this also returns NULL when there is no Nth salary. Correlated: the inner query re-runs for every outer row, O(n²) without an index."
          />
        }
      >
        <Step line="4-6" caption={<>For <b>each employee</b> (the outer row <code>e</code>), the inner query counts the <b>distinct salaries above theirs</b>. Ravi and Meera both see one (150000). Nina's NULL: <code>x.salary &gt; NULL</code> is unknown for every x, so she counts 0 higher.</>}>
          <Rows title="each employee → distinct salaries above them" head={["name", "salary", "higher"]} rows={WAY2_ROWS} />
        </Step>
        <Step line={4} caption={<><b>WHERE 1 = …</b> keeps employees with exactly 1 distinct salary above them (N−1 for N = 2): Ravi <em>and</em> Meera, two rows. Nina's 0 doesn't match 1.</>}>
          <Rows title="kept" head={["name", "salary", "higher"]} rows={WAY2_ROWS} hl={[2, 3]} dim={[1, 4, 5, 6, 7]} />
        </Step>
        <Step line={2} caption={<><b>MAX(salary)</b> folds Ravi's and Meera's two rows, both 120000, into one value, and turns "no row" into NULL.</>}>
          <Rows title="result" head={["second_highest"]} rows={[[120000]]} />
        </Step>
      </Stepper>
      <Code
        id="way3"
        file="psql"
        code={`-- Way 3: DENSE_RANK, then pick rank N
WITH ranked AS (
  SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS dr
  FROM employees
  WHERE salary IS NOT NULL
)
SELECT MAX(salary) AS second_highest
FROM ranked
WHERE dr = 2;`}
        output={` second_highest
----------------
         120000`}
      />
      <Flow
        caption={<>The three ways side by side, all reaching 120000. Pick DENSE_RANK in interviews (clear, handles ties, extends to "per department"); know the other two because interviewers ask for "another way".</>}
        chart={`flowchart LR
  E["employees<br/>6 known salaries"] --> W1["LIMIT 1 OFFSET N-1<br/>on DISTINCT, sorted DESC"]
  E --> W2["correlated COUNT DISTINCT<br/>exactly N-1 above"]
  E --> W3["DENSE_RANK<br/>keep dr = N"]
  W1 --> R["120000<br/>wrapped so a miss is NULL"]
  W2 --> R
  W3 --> R`}
      />
      <Deep title="LC 177: the same query as a function">
        <p>
          LC 177 asks for a <Later href="#/sql/views-triggers" lesson="Views, triggers and procedures">function (a saved
          query you call by name, like a Java method)</Later>. In Postgres a SQL function whose SELECT returns no row returns
          NULL, so the "doesn't exist" case is free:
        </p>
      <Code
        id="nth"
        file="psql"
        code={`CREATE OR REPLACE FUNCTION nth_highest(n int) RETURNS int
LANGUAGE sql AS $$
  SELECT DISTINCT salary
  FROM employees
  WHERE salary IS NOT NULL
  ORDER BY salary DESC
  LIMIT 1 OFFSET n - 1
$$;

SELECT nth_highest(2) AS n2, nth_highest(5) AS n5, nth_highest(6) AS n6;`}
        output={`   n2   |  n5   | n6
--------+-------+----
 120000 | 65000 |`}
        note="Only 5 distinct salaries exist, so n6 is NULL. nth_highest(0) fails with 'ERROR: OFFSET must not be negative': guard with CASE WHEN n < 1 if the caller can pass 0."
      />
      </Deep>

      {/* ---------------- #3 ---------------- */}
      <h2>#3 · Dedup, keep latest</h2>
      <Card
        n={3}
        name="Dedup, keep latest"
        signals={<>"duplicate", "remove copies", "keep the latest / first", "current status", "most recent per…", "one row per…".</>}
        idea={<>Number the copies inside each key with ROW_NUMBER, ordered so the keeper comes first, and keep (or delete everything but) row 1.</>}
        template={`WITH ranked AS (
  SELECT *,
         ROW_NUMBER() OVER (PARTITION BY key_cols
                            ORDER BY ts DESC, id DESC) AS rn
  FROM t
)
SELECT * FROM ranked WHERE rn = 1;`}
        trap={<>A tie in the ORDER BY (two rows with the same ts) makes "the latest" arbitrary (plan-dependent, can change between runs). Always end the ORDER BY with a unique column.</>}
        lc={<>LC 196, 182, 1070; plus "delete duplicates from a table with no primary key".</>}
      />
      <Rows title="events (all on 10 March)" head={EVENT_HEAD} rows={EVENT_ROWS} hl={[3, 4]} note="Arjun's phone retried the purchase: events 3 and 4 are identical except for id." />
      <p>
        First, <em>find</em> the copies. Group by every column except the id; any group with more than one row is a
        duplicate (this alone is LC 182):
      </p>
      <Code
        id="dupfind"
        file="psql"
        code={`SELECT user_id, event, ts, COUNT(*) AS copies,
       array_agg(id ORDER BY id) AS ids
FROM events
GROUP BY user_id, event, ts
HAVING COUNT(*) > 1;`}
        output={` user_id | event |         ts          | copies |  ids
---------+-------+---------------------+--------+-------
       1 | buy   | 2026-03-10 09:20:00 |      2 | {3,4}`}
        note="array_agg collects each group's ids into one array, like string_agg from the GROUP BY lesson but without turning them into text."
      />
      <p>
        To <em>delete</em> them keeping the smallest id (LC 196), join the table to itself: a row dies when an older twin
        exists. Run it inside a transaction and roll back, so your data stays intact for later lessons:
      </p>
      <Code
        id="del196"
        file="psql"
        code={`BEGIN;
DELETE FROM events a
USING events b
WHERE a.user_id = b.user_id
  AND a.event   = b.event
  AND a.ts      = b.ts
  AND a.id      > b.id
RETURNING a.id, a.event, a.ts;
ROLLBACK;`}
        output={` id | event |         ts
----+-------+---------------------
  4 | buy   | 2026-03-10 09:20:00`}
        note="RETURNING shows what was deleted. Event 3 survives because no twin has a smaller id."
      />
      <p>
        "Keep latest" is the same idea with a different order: each user's <strong>current</strong> state is their newest
        event.
      </p>
      <Stepper code="latest" after={<Code id="latest" file="latest_event.sql" code={LATEST} output={` user_id | event |    at
---------+-------+----------
       1 | view  | 10:30:00
       2 | cart  | 10:00:00
       3 | buy   | 11:25:00
       4 | view  | 12:00:00`} />}>
        <Step line={3} caption={<><b>PARTITION BY user_id</b>: one group per user. Each group will be numbered separately.</>}>
          <Rows head={["user_id", "id", "event", "at"]} rows={[[1, 1, "view", "09:00"], [1, 2, "cart", "09:10"], [1, 3, "buy", "09:20"], [1, 4, "buy", "09:20"], [1, 5, "view", "10:30"], [2, 6, "view", "09:05"], [2, 7, "view", "09:50"], [2, 8, "cart", "10:00"], [3, 9, "view", "11:00"], [3, 10, "cart", "11:15"], [3, 11, "buy", "11:25"], [4, 12, "view", "12:00"]]} />
        </Step>
        <Step line="3-4" caption={<><b>ORDER BY ts DESC, id DESC</b> puts the newest first and numbers it 1. Events 3 and 4 share 09:20; the <code>id DESC</code> tie-breaker decides (4 before 3), so the numbering is repeatable.</>}>
          <Rows head={["user_id", "id", "event", "at", "rn"]} rows={[[1, 5, "view", "10:30", 1], [1, 4, "buy", "09:20", 2], [1, 3, "buy", "09:20", 3], [1, 2, "cart", "09:10", 4], [1, 1, "view", "09:00", 5], [2, 8, "cart", "10:00", 1], [2, 7, "view", "09:50", 2], [2, 6, "view", "09:05", 3], [3, 11, "buy", "11:25", 1], [3, 10, "cart", "11:15", 2], [3, 9, "view", "11:00", 3], [4, 12, "view", "12:00", 1]]} hl={[1, 6, 9, 12]} />
        </Step>
        <Step line={9} caption={<><b>WHERE rn = 1</b> keeps one row per user: Arjun's 10:30 view, Bela's cart, Chirag's buy, Diya's view.</>}>
          <Rows title="result" head={["user_id", "event", "at"]} rows={[[1, "view", "10:30"], [2, "cart", "10:00"], [3, "buy", "11:25"], [4, "view", "12:00"]]} />
        </Step>
      </Stepper>
      <Deep title="Postgres shortcut: DISTINCT ON">
        <p>
          <code>SELECT DISTINCT ON (user_id) user_id, event, ts::time AS at FROM events ORDER BY user_id, ts DESC, id DESC;</code>{" "}
          returns the same four rows: it keeps the first row of each <code>user_id</code> in the ORDER BY. It's Postgres-only
          and limited to one row per group; ROW_NUMBER works everywhere (MySQL 8 included) and extends to "latest 2".
        </p>
      </Deep>

      <h3>Deleting duplicates when there is no primary key</h3>
      <p>
        The <code>logins</code> table has no id at all, and Arjun's 2 March login is stored twice. The two rows are identical
        in every column, so <code>a.id &gt; b.id</code> has nothing to compare. Postgres has a hidden column for exactly this:{" "}
        <code>ctid</code>, the row's physical address as (page, slot).
      </p>
      <Rows title="logins" head={LOGIN_HEAD} rows={LOGIN_ROWS} hl={[2, 3]} />
      <Code
        id="ctid"
        file="psql"
        code={`SELECT ctid, user_id, login_date
FROM logins
WHERE user_id = 1;`}
        output={` ctid  | user_id | login_date
-------+---------+------------
 (0,1) |       1 | 2026-03-01
 (0,2) |       1 | 2026-03-02
 (0,3) |       1 | 2026-03-02
 (0,4) |       1 | 2026-03-03
 (0,5) |       1 | 2026-03-05
 (0,6) |       1 | 2026-03-06`}
      />
      <Code
        id="ctiddel"
        file="psql"
        code={`BEGIN;
DELETE FROM logins a
USING logins b
WHERE a.user_id    = b.user_id
  AND a.login_date = b.login_date
  AND a.ctid       > b.ctid
RETURNING a.ctid, a.user_id, a.login_date;
SELECT count(*) AS rows_left FROM logins;
ROLLBACK;`}
        output={` ctid  | user_id | login_date
-------+---------+------------
 (0,3) |       1 | 2026-03-02

 rows_left
-----------
        11`}
        note="Same self-join as LC 196, with ctid standing in for the missing id. ctid changes when a row is updated or the table is rewritten (VACUUM FULL), so use it only inside one statement, never store it."
      />
      <Flow
        caption={<>Choosing a delete-duplicates method. In MySQL (per the MySQL 8 manual) there is no ctid, so you add a key or rebuild the table.</>}
        chart={`flowchart TD
  Q{"Does the table have<br/>a unique id?"} -- "yes" --> A["DELETE … USING self-join<br/>a.id > b.id · LC 196"]
  Q -- "no key, Postgres" --> C["same self-join on<br/>a.ctid > b.ctid"]
  Q -- "no key, MySQL" --> M["add an AUTO_INCREMENT id,<br/>then the LC 196 delete"]
  Q -- "no key, any engine" --> R["CREATE TABLE copy AS<br/>SELECT DISTINCT …, swap names"]`}
      />

      {/* ---------------- #4 ---------------- */}
      <h2>#4 · Anti-join: rows with no match</h2>
      <Card
        n={4}
        name="Anti-join"
        signals={<>"never", "without", "has no…", "didn't", "not in", "missing", "who has not".</>}
        idea={<>Keep a left row only when <em>no</em> matching right row exists: NOT EXISTS, or LEFT JOIN and keep the rows where the right side is NULL.</>}
        template={`SELECT a.*
FROM a
WHERE NOT EXISTS (SELECT 1 FROM b WHERE b.a_id = a.id);

-- same answer:
SELECT a.*
FROM a
LEFT JOIN b ON b.a_id = a.id
WHERE b.a_id IS NULL;   -- test the join key, never a nullable column`}
        trap={<><code>NOT IN (subquery)</code> returns nothing if the subquery contains a single NULL.</>}
        lc={<>LC 183, 1581, 1978.</>}
      />
      <p>Which department has nobody? Watch the LEFT JOIN version keep exactly the unmatched row:</p>
      <Stepper code="anti" after={<Code id="anti" file="empty_dept.sql" code={ANTI} output={` name
-------
 Legal`} />}>
        <Step line="2-3" caption={<><b>LEFT JOIN</b> pairs each department with its employees. Legal matches nobody, so it gets one row with NULLs on the employee side. Nina matches no department and isn't in the result at all (she's on the right side).</>}>
          <Rows head={["department", "emp_id", "employee"]} rows={[["Engineering", 1, "Asha"], ["Engineering", 2, "Ravi"], ["Engineering", 3, "Meera"], ["Sales", 4, "Kabir"], ["Sales", 5, "Zoya"], ["HR", 6, "Dev"], ["Legal", null, null]]} hl={[7]} />
        </Step>
        <Step line={4} caption={<><b>WHERE e.dept_id IS NULL</b>. <code>e.dept_id</code> is the join key: on a matched row it equals <code>d.id</code>, so it can be NULL only on the padded row. Only Legal survives.</>}>
          <Rows head={["department", "emp_id", "employee"]} rows={[["Engineering", 1, "Asha"], ["Engineering", 2, "Ravi"], ["Engineering", 3, "Meera"], ["Sales", 4, "Kabir"], ["Sales", 5, "Zoya"], ["HR", 6, "Dev"], ["Legal", null, null]]} dim={[1, 2, 3, 4, 5, 6]} hl={[7]} />
        </Step>
      </Stepper>
      <Compare>
        <Side kind="good" title="NOT EXISTS">
          <Code
            id="notexists"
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
        <Side kind="bad" title="NOT IN: zero rows">
          <Code
            id="notin"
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
      </Compare>
      <Flow
        caption={<>Why NOT IN returns nothing. The subquery's list is 1, 1, 1, 2, 2, 3 and Nina's NULL. For Legal (id 4), NOT IN means "4 differs from every item", and one of those tests is unknown.</>}
        chart={`flowchart TD
  L["Legal, id 4"] --> A["4 <> 1 → true"]
  A --> B["4 <> 2 → true"]
  B --> C["4 <> 3 → true"]
  C --> D["4 <> NULL → unknown"]
  D --> E{"true AND true AND true<br/>AND unknown"}
  E -- "unknown" --> X["dropped: WHERE keeps only true"]`}
      />
      <p>
        Fix NOT IN with <code>WHERE dept_id IS NOT NULL</code> inside the subquery (it then returns Legal), or just use NOT
        EXISTS, which compares row by row and never sees the NULL as "maybe equal" (the NULL rules behind this are in{" "}
        <a href="#/sql/nulls-subqueries">NULLs, COUNT and subqueries</a>). The same pattern answers LC 183 on the shop
        tables:
      </p>
      <Code
        id="never"
        file="psql"
        code={`SELECT c.name
FROM customers c
WHERE NOT EXISTS (SELECT 1
                  FROM orders o
                  WHERE o.customer_id = c.id);`}
        output={` name
------
 Diya`}
      />

      {/* ---------------- #5 ---------------- */}
      <h2>#5 · Self-join comparison</h2>
      <Card
        n={5}
        name="Self-join comparison"
        signals={<>"than their manager", "than yesterday / the previous day", "pairs of…", "same … as another …".</>}
        idea={<>Join the table to itself under two aliases; the ON clause states how the two rows are related, WHERE compares them.</>}
        template={`SELECT t.*, y.value AS other_value
FROM t
JOIN t AS y ON y.day = t.day - 1      -- or y.id = t.manager_id
WHERE t.value > y.value;

-- unordered pairs: a.id < b.id, never a.id <> b.id`}
        trap={<><code>a.id &lt;&gt; b.id</code> returns every pair twice (A,B and B,A). Use <code>a.id &lt; b.id</code>.</>}
        lc={<>LC 181, 197, 1731, 570.</>}
      />
      <Rows title="weather" head={WEATHER_HEAD} rows={WEATHER_ROWS} note="No reading for 4 March." />
      <p>Which days were warmer than the day before (LC 197)?</p>
      <Stepper code="rising" after={<Code id="rising" file="rising.sql" code={RISING} output={`    day     | yesterday | today
------------+-----------+-------
 2026-03-02 |        30 |    32
 2026-03-06 |        33 |    35`} />}>
        <Step line="2-3" caption={<><b>Two copies of one table.</b> <code>t</code> is "today", <code>y</code> is "yesterday". The ON clause pairs each day with the row dated one day earlier. 1 March has no 28 February; 5 March has no 4 March. Shown with LEFT JOIN so you can see the misses; the real query's inner join drops them.</>}>
          <Rows head={["t.day", "y.day", "yesterday", "today"]} rows={[["2026-03-01", null, null, 30], ["2026-03-02", "2026-03-01", 30, 32], ["2026-03-03", "2026-03-02", 32, 31], ["2026-03-05", null, null, 33], ["2026-03-06", "2026-03-05", 33, 35]]} dim={[1, 4]} />
        </Step>
        <Step line={4} caption={<><b>WHERE t.temp &gt; y.temp</b> compares the two halves of each pair. 3 March was cooler (31 &lt; 32). Two days remain.</>}>
          <Rows head={["t.day", "yesterday", "today"]} rows={[["2026-03-02", 30, 32], ["2026-03-03", 32, 31], ["2026-03-06", 33, 35]]} hl={[1, 3]} dim={[2]} />
        </Step>
      </Stepper>
      <Compare>
        <Side kind="bad" title="LAG compares with the previous ROW">
          <Code
            id="lagwrong"
            file="psql"
            code={`SELECT day, temp, prev_temp
FROM (SELECT day, temp,
             LAG(temp) OVER (ORDER BY day) AS prev_temp
      FROM weather) t
WHERE temp > prev_temp
ORDER BY day;`}
            output={`    day     | temp | prev_temp
------------+------+-----------
 2026-03-02 |   32 |        30
 2026-03-05 |   33 |        31
 2026-03-06 |   35 |        33`}
          />
        </Side>
        <Side kind="good" title="The self-join compares with the previous DAY">
          <p>
            5 March isn't "warmer than yesterday": there is no reading for yesterday. LAG silently compared it with 3 March.
            When the question says <em>yesterday</em>, join on the date; use LAG (pattern #6) only when every period is
            present, or after filling the gaps (#11).
          </p>
        </Side>
      </Compare>
      <p>
        The same move compares people with their managers (LC 181; self-joins were introduced in{" "}
        <a href="#/sql/joins">JOINs</a>). <code>e</code> is the employee, <code>m</code> the manager
        row reached through <code>manager_id</code>:
      </p>
      <Code
        id="mgr"
        file="psql"
        code={`SELECT e.name AS employee, e.salary,
       m.name AS manager, m.salary AS manager_salary
FROM employees e
JOIN employees m ON m.id = e.manager_id
ORDER BY e.id;`}
        output={` employee | salary | manager | manager_salary
----------+--------+---------+----------------
 Ravi     | 120000 | Asha    |         150000
 Meera    | 120000 | Asha    |         150000
 Kabir    |  90000 | Asha    |         150000
 Zoya     |  70000 | Kabir   |          90000
 Dev      |  65000 | Asha    |         150000
 Nina     |        | Asha    |         150000`}
        note="Asha has no manager, so the inner join drops her. Adding WHERE e.salary > m.salary returns (0 rows): nobody out-earns their manager here, and Nina's NULL can't."
      />
      <Code
        id="pairs"
        file="psql"
        code={`SELECT a.name, b.name AS same_pay_as, a.salary
FROM employees a
JOIN employees b ON a.salary = b.salary
                AND a.id < b.id;`}
        output={` name | same_pay_as | salary
------+-------------+--------
 Ravi | Meera       | 120000`}
        note="a.id < b.id removes self-pairs (Ravi, Ravi) and mirrored pairs (Meera, Ravi). Nina's NULL salary equals nothing, not even another NULL."
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="Who is the top earner?" tag="#2 NULL" code={`SELECT name, salary
FROM (SELECT name, salary,
             DENSE_RANK() OVER (ORDER BY salary DESC) AS dr
      FROM employees) t
WHERE dr = 1;`} output={` name | salary
------+--------
 Nina |`}>
        <p>
          Nina, with no salary. Postgres treats NULL as larger than every value, so DESC puts it first. Add{" "}
          <code>WHERE salary IS NOT NULL</code> or <code>ORDER BY salary DESC NULLS LAST</code>.
        </p>
      </Trap>
      <Trap n={2} title="OFFSET without the NULL filter" tag="#2 NULL" code={`SELECT DISTINCT salary
FROM employees
ORDER BY salary DESC
LIMIT 1 OFFSET 1;`} output={` salary
--------
 150000`}>
        <p>
          150000, the <em>highest</em> salary. NULL took first place in the DESC sort, so OFFSET 1 skipped it and landed on
          Asha. Way 1 above filters <code>salary IS NOT NULL</code> for this reason.
        </p>
      </Trap>
      <Trap n={3} title="Testing the wrong column" tag="#4" code={`SELECT d.name
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
WHERE e.manager_id IS NULL;`} output={`    name
-------------
 Engineering
 Legal`}>
        <p>
          Engineering sneaks in because Asha really has no manager: her real, matched row has <code>manager_id</code> NULL. In
          an anti-join, test a column that is NULL <em>only</em> on padded rows: the join key (best: Postgres then plans an anti
          join) or the right table's primary key.
        </p>
      </Trap>
      <Trap n={4} title="NOT IN a list with NULL" tag="#4" code={`SELECT 4 NOT IN (1, 2, 3, NULL) AS answer;`} output={` answer
--------
`}>
        <p>
          NULL (the blank), not true. <code>4 &lt;&gt; NULL</code> is unknown, and true AND unknown is unknown.
        </p>
      </Trap>
      <Trap n={5} title="Same pay, twice" tag="#5" code={`SELECT a.name, b.name AS same_pay_as, a.salary
FROM employees a
JOIN employees b ON a.salary = b.salary
                AND a.id <> b.id;`} output={` name  | same_pay_as | salary
-------+-------------+--------
 Meera | Ravi        | 120000
 Ravi  | Meera       | 120000`}>
        <p>
          Two rows for one pair: (Ravi, Meera) and (Meera, Ravi). <code>a.id &lt; b.id</code> keeps one.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Find the Nth highest salary. Give three ways, and say which you'd use.">
        <p>
          <strong>Definition:</strong> the Nth largest <em>distinct</em> salary, NULL if there are fewer than N.{" "}
          <strong>Mechanism:</strong> (1) <code>DISTINCT … ORDER BY salary DESC LIMIT 1 OFFSET N-1</code> wrapped in a scalar
          subquery; (2) a correlated subquery keeping the salary with exactly N−1 distinct salaries above it; (3)
          DENSE_RANK in a CTE, <code>MAX(salary) WHERE dr = N</code>. <strong>Trade-off:</strong> OFFSET is short but can't
          do "per department"; the correlated version is O(n²) without an index; DENSE_RANK is one sort and extends to
          groups. Filter NULLs in all three. <strong>Example:</strong> on our table N = 2 gives 120000 for all three, and N = 6
          gives NULL.
        </p>
      </QA>
      <QA level="basic" q="ROW_NUMBER vs RANK vs DENSE_RANK?">
        <p>
          <strong>Definition:</strong> all number rows in window order. <strong>Mechanism:</strong> on the tie Ravi/Meera
          after Asha: ROW_NUMBER 1, 2, 3 (arbitrary between the tied); RANK 1, 2, 2 and the next would be 4; DENSE_RANK 1, 2,
          2 and the next would be 3. <strong>Trade-off:</strong> ROW_NUMBER for exactly-k rows or dedup (add a unique
          tie-breaker), DENSE_RANK for "top amounts", RANK for competition standings. <strong>Example:</strong> LC 185 (top
          three salaries per department) needs DENSE_RANK; LC 196-style dedup needs ROW_NUMBER.
        </p>
      </QA>
      <QA level="mid" q="Delete duplicate rows from a table that has no primary key.">
        <p>
          <strong>Definition:</strong> rows identical in every column; no column distinguishes the copies.{" "}
          <strong>Mechanism:</strong> in Postgres, self-join on all columns and delete where <code>a.ctid &gt; b.ctid</code>;
          ctid is the physical row address. Anywhere: build <code>CREATE TABLE t2 AS SELECT DISTINCT * FROM t</code> and swap,
          or add a surrogate id and use the LC 196 delete. <strong>Trade-off:</strong> ctid is fast but unstable across
          updates and table rewrites; the rebuild needs a lock or a quiet moment and recreating indexes. The real fix is a
          UNIQUE constraint so it can't happen again. <strong>Example:</strong> the logins table: the delete removes ctid (0,3)
          and 11 rows remain.
        </p>
      </QA>
      <QA level="mid" q="NOT IN vs NOT EXISTS vs LEFT JOIN … IS NULL: which and why?">
        <p>
          <strong>Definition:</strong> all three express "no matching row". <strong>Mechanism:</strong> NOT IN is a chain of{" "}
          <code>&lt;&gt;</code> tests, so one NULL makes every result unknown; NOT EXISTS asks "does any row match?" and is
          never unknown. <strong>Trade-off:</strong> NOT EXISTS always becomes an anti join; LEFT JOIN … IS NULL becomes one
          only when the IS NULL column is the join key (the planner can prove it is NULL only on padded rows); NOT IN never
          does, because of the NULL rule, so it runs as a filter with a hashed subplan, or, if the planner estimates the result won't fit in
          memory, a plain per-row subplan (decided when the plan is made). <strong>Example:</strong> <code>EXPLAIN (COSTS OFF)</code>{" "}
          prints <code>Hash Right Anti Join</code> for NOT EXISTS and for the join-key test, a plain{" "}
          <code>Hash Right Join</code> plus <code>Filter: (e.id IS NULL)</code> for the primary-key test, and{" "}
          <code>Filter: (NOT (ANY (id = (hashed SubPlan 1).col1)))</code> for NOT IN. The plans are below.
        </p>
        <Code
          id="antiplans"
          file="psql"
          code={`EXPLAIN (COSTS OFF)
SELECT d.name FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
WHERE e.dept_id IS NULL;

EXPLAIN (COSTS OFF)
SELECT d.name FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
WHERE e.id IS NULL;`}
          output={`              QUERY PLAN
---------------------------------------
 Hash Right Anti Join
   Hash Cond: (e.dept_id = d.id)
   ->  Seq Scan on employees e
   ->  Hash
         ->  Seq Scan on departments d

              QUERY PLAN
---------------------------------------
 Hash Right Join
   Hash Cond: (e.dept_id = d.id)
   Filter: (e.id IS NULL)
   ->  Seq Scan on employees e
   ->  Hash
         ->  Seq Scan on departments d`}
          note="Same answer (Legal) either way. The anti join can stop probing as soon as it finds one match; the outer join builds every joined row first and filters afterwards. NOT EXISTS gives the same Hash Right Anti Join as the first plan."
        />
        <Code
          id="notinplan"
          file="psql"
          code={`EXPLAIN (COSTS OFF)
SELECT name FROM departments
WHERE id NOT IN (SELECT dept_id FROM employees);`}
          output={`                      QUERY PLAN
------------------------------------------------------
 Seq Scan on departments
   Filter: (NOT (ANY (id = (hashed SubPlan 1).col1)))
   SubPlan 1
     ->  Seq Scan on employees`}
        />
      </QA>
      <QA level="adv" q="For 'warmer than yesterday', self-join or LAG?">
        <p>
          <strong>Definition:</strong> both put two rows side by side. <strong>Mechanism:</strong> the self-join matches on a
          computed key (<code>day - 1</code>), so a missing day simply has no partner; LAG takes the previous row in sort
          order, whatever its date. <strong>Trade-off:</strong> LAG is one pass and simpler; the self-join is correct with
          gaps and can use an index on <code>day</code>. <strong>Example:</strong> our weather has no 4 March; LAG wrongly
          reports 5 March, the self-join doesn't. Real event pipelines have gaps, so say this in the interview.
        </p>
      </QA>

      <Callout kind="do" title="Practice (round 2 of the SQL 50 plan)">
        <p>
          <strong>Optional extra</strong> (not needed to finish this lesson): the LeetCode problems are round 2 of the{" "}
          <a href="#/sql/sql50-plan">SQL 50 plan</a>, and their time is counted there.{" "}
          <strong>#2:</strong> LC 176, 177 (all three ways, plus N = 0 and N larger than the count), 178, 184, 185.{" "}
          <strong>#3:</strong> LC 182, 196, then the no-primary-key delete on <code>logins</code> from memory.{" "}
          <strong>#4:</strong> LC 183, 1581, 1978; write each with NOT EXISTS <em>and</em> LEFT JOIN … IS NULL.{" "}
          <strong>#5:</strong> LC 181, 197, 1731, 570. Write the pattern card for each pattern the first time you meet it.
        </p>
      </Callout>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · #3 latest order per customer"
        hint={<>ROW_NUMBER per customer, newest first, with <code>id DESC</code> as the tie-breaker; keep rn = 1.</>}
        solution={
          <Code
            id="ex-r1"
            file="psql"
            code={`WITH ranked AS (
  SELECT customer_id, id, amount, ordered_at,
         ROW_NUMBER() OVER (PARTITION BY customer_id
                            ORDER BY ordered_at DESC, id DESC) AS rn
  FROM orders
)
SELECT c.name, r.id AS order_id, r.ordered_at, r.amount
FROM ranked r
JOIN customers c ON c.id = r.customer_id
WHERE r.rn = 1
ORDER BY c.name;`}
            output={`  name  | order_id | ordered_at | amount
--------+----------+------------+--------
 Arjun  |        7 | 2026-04-02 |    800
 Bela   |        8 | 2026-04-15 |   1000
 Chirag |        6 | 2026-03-10 |   1200`}
          />
        }
      >
        <p>Show each customer's most recent order: its id, date and amount. Exactly one row per customer who has ordered.</p>
      </Exercise>
      <Exercise
        title="Write it · #4 no order in March"
        hint={<>NOT EXISTS an order from that customer with <code>ordered_at &gt;= '2026-03-01'</code> and <code>&lt; '2026-04-01'</code>.</>}
        solution={
          <Code
            id="ex-r2"
            file="psql"
            code={`SELECT c.name
FROM customers c
WHERE NOT EXISTS (
        SELECT 1 FROM orders o
        WHERE o.customer_id = c.id
          AND o.ordered_at >= DATE '2026-03-01'
          AND o.ordered_at <  DATE '2026-04-01')
ORDER BY c.name;`}
            output={` name
-------
 Arjun
 Bela
 Diya`}
            note="Only Chirag ordered in March. Diya, who never ordered at all, is included: NOT EXISTS is true when there is nothing to find."
          />
        }
      >
        <p>List the customers who placed no order in March 2026.</p>
      </Exercise>
      <Exercise
        title="Write it · #5 who out-earns a teammate?"
        hint={<>Join employees to itself on the same <code>dept_id</code>; the comparison goes in WHERE.</>}
        solution={
          <Code
            id="ex-r3"
            file="psql"
            code={`SELECT a.name AS earns_more, b.name AS than,
       a.salary - b.salary AS diff
FROM employees a
JOIN employees b ON a.dept_id = b.dept_id
WHERE a.salary > b.salary
ORDER BY a.name, b.name;`}
            output={` earns_more | than  | diff
------------+-------+-------
 Asha       | Meera | 30000
 Asha       | Ravi  | 30000
 Kabir      | Zoya  | 20000`}
            note="Ravi and Meera earn the same, so neither pair passes the strict >. Nina has no department and joins nobody."
          />
        }
      >
        <p>List every pair of people in the same department where the first earns strictly more than the second, with the difference.</p>
      </Exercise>

      <Recap
        items={[
          <>Top-N per group: DENSE_RANK in a CTE, filter outside. Filter NULLs first; Postgres sorts them first in DESC.</>,
          <>Nth highest: OFFSET, correlated COUNT(DISTINCT), DENSE_RANK; wrap so a miss returns NULL, not no row.</>,
          <>Dedup: ROW_NUMBER with a unique tie-breaker, keep rn = 1. Delete with a self-join on <code>a.id &gt; b.id</code>, or <code>a.ctid &gt; b.ctid</code> without a key.</>,
          <>Anti-join: NOT EXISTS or LEFT JOIN … WHERE key IS NULL. Never NOT IN over a column that can be NULL.</>,
          <>Self-join: two aliases, relation in ON, comparison in WHERE; <code>a.id &lt; b.id</code> for pairs; join on the date when days can be missing.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You write the Nth highest salary three ways from memory, each returning NULL for N = 6 on the company table.</>,
          <>You can show ROW_NUMBER, RANK and DENSE_RANK on Ravi and Meera and say which LC 185 needs.</>,
          <>You delete duplicates from <code>logins</code> (no primary key) with ctid, and explain why ctid is unsafe to store.</>,
          <>You can explain, with Nina's NULL, why the NOT IN query returns 0 rows, and fix it two ways.</>,
          <>You predicted every "Predict the output" answer on this page before revealing it.</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 3 · Time-series patterns (#6–#10)                            */
/* ================================================================== */

const MOM = `WITH monthly AS (
  SELECT date_trunc('month', ordered_at)::date AS month,
         SUM(amount) AS revenue
  FROM orders
  GROUP BY 1
), with_prev AS (
  SELECT month, revenue,
         LAG(revenue) OVER (ORDER BY month) AS prev
  FROM monthly
)
SELECT month, revenue, prev,
       ROUND(100.0 * (revenue - prev) / NULLIF(prev, 0), 1) AS growth_pct
FROM with_prev
ORDER BY month;`;

const RUNNING = `SELECT id, ordered_at, amount,
       SUM(amount) OVER (ORDER BY ordered_at) AS default_total,
       SUM(amount) OVER (ORDER BY ordered_at, id
                         ROWS BETWEEN UNBOUNDED PRECEDING
                                  AND CURRENT ROW) AS rows_total
FROM orders
ORDER BY ordered_at, id;`;

const ISLANDS = `WITH days AS (
  SELECT DISTINCT user_id, login_date
  FROM logins
), marked AS (
  SELECT user_id, login_date,
         login_date - ROW_NUMBER() OVER (PARTITION BY user_id
                                         ORDER BY login_date)::int AS grp
  FROM days
)
SELECT user_id,
       MIN(login_date) AS streak_start,
       MAX(login_date) AS streak_end,
       COUNT(*)        AS days
FROM marked
GROUP BY user_id, grp
ORDER BY user_id, streak_start;`;

const SESS = `WITH gaps AS (
  SELECT id, user_id, event, ts,
         ts - LAG(ts) OVER (PARTITION BY user_id ORDER BY ts, id) AS gap
  FROM events
), flagged AS (
  SELECT *,
         CASE WHEN gap IS NULL OR gap > INTERVAL '30 minutes'
              THEN 1 ELSE 0 END AS new_session
  FROM gaps
)
SELECT user_id, id, event, ts::time AS at, gap, new_session,
       SUM(new_session) OVER (PARTITION BY user_id
                              ORDER BY ts, id) AS session_no
FROM flagged
ORDER BY user_id, ts, id;`;

const RETAIN = `WITH firsts AS (
  SELECT user_id, MIN(login_date) AS first_day
  FROM logins
  GROUP BY user_id
)
SELECT ROUND(COUNT(*) FILTER (WHERE EXISTS (
                SELECT 1 FROM logins l
                WHERE l.user_id = f.user_id
                  AND l.login_date = f.first_day + 1))::numeric
             / COUNT(*), 2) AS day1_retention
FROM firsts f;`;

const FUNNEL = `WITH steps AS (
  SELECT user_id,
         MIN(ts) FILTER (WHERE event = 'view') AS viewed_at,
         MIN(ts) FILTER (WHERE event = 'cart') AS carted_at,
         MIN(ts) FILTER (WHERE event = 'buy')  AS bought_at
  FROM events
  GROUP BY user_id
), counts AS (
  SELECT COUNT(viewed_at) AS viewed,
         COUNT(*) FILTER (WHERE carted_at > viewed_at) AS carted,
         COUNT(*) FILTER (WHERE bought_at > carted_at
                            AND carted_at > viewed_at) AS bought
  FROM steps
)
SELECT viewed, carted, bought,
       ROUND(100.0 * carted / viewed, 1) AS view_to_cart_pct,
       ROUND(100.0 * bought / carted, 1) AS cart_to_buy_pct,
       ROUND(100.0 * bought / viewed, 1) AS conversion_pct
FROM counts;`;

const COHORT = `WITH days AS (
  SELECT DISTINCT user_id, login_date FROM logins
), firsts AS (
  SELECT user_id, MIN(login_date) AS cohort
  FROM days
  GROUP BY user_id
), offsets AS (
  SELECT f.cohort, d.user_id, d.login_date - f.cohort AS day_offset
  FROM firsts f
  JOIN days d ON d.user_id = f.user_id
)
SELECT cohort,
       COUNT(DISTINCT user_id) AS users,
       ROUND(100.0 * COUNT(DISTINCT user_id) FILTER (WHERE day_offset = 1)
             / COUNT(DISTINCT user_id)) AS day1_pct,
       ROUND(100.0 * COUNT(DISTINCT user_id) FILTER (WHERE day_offset = 2)
             / COUNT(DISTINCT user_id)) AS day2_pct,
       ROUND(100.0 * COUNT(DISTINCT user_id) FILTER (WHERE day_offset = 3)
             / COUNT(DISTINCT user_id)) AS day3_pct
FROM offsets
GROUP BY cohort
ORDER BY cohort;`;

const MONTH_OF = (d: string) => `${d.slice(0, 7)}-01`;

const SESS_ROWS: (string | number | null)[][] = [
  [1, 1, "view", "09:00", null, 1, 1],
  [1, 2, "cart", "09:10", "00:10", 0, 1],
  [1, 3, "buy", "09:20", "00:10", 0, 1],
  [1, 4, "buy", "09:20", "00:00", 0, 1],
  [1, 5, "view", "10:30", "01:10", 1, 2],
  [2, 6, "view", "09:05", null, 1, 1],
  [2, 7, "view", "09:50", "00:45", 1, 2],
  [2, 8, "cart", "10:00", "00:10", 0, 2],
  [3, 9, "view", "11:00", null, 1, 1],
  [3, 10, "cart", "11:15", "00:15", 0, 1],
  [3, 11, "buy", "11:25", "00:10", 0, 1],
  [4, 12, "view", "12:00", null, 1, 1],
];

const ISLAND_ROWS: (string | number)[][] = [
  [1, "2026-03-01", 1, "2026-02-28"],
  [1, "2026-03-02", 2, "2026-02-28"],
  [1, "2026-03-03", 3, "2026-02-28"],
  [1, "2026-03-05", 4, "2026-03-01"],
  [1, "2026-03-06", 5, "2026-03-01"],
  [2, "2026-03-01", 1, "2026-02-28"],
  [2, "2026-03-04", 2, "2026-03-02"],
  [3, "2026-03-02", 1, "2026-03-01"],
  [3, "2026-03-03", 2, "2026-03-01"],
  [3, "2026-03-04", 3, "2026-03-01"],
  [3, "2026-03-05", 4, "2026-03-01"],
];

function TimeBody() {
  return (
    <>
      <Scenario
        title="The shop's first four months"
        cast={[
          ["orders", "8 orders, January to April: growth, running totals, moving averages, first orders"],
          ["monthly_sales", "one row per month since January 2025: year-over-year growth"],
          ["seats", "5 students in a row: swapping neighbours with LEAD and LAG"],
          ["logins", "one week of March logins: login streaks; Arjun's 2 March login is stored twice"],
          ["Arjun, Bela, Chirag, Diya", "the four customers (user_id 1–4)"],
          ["orders 3 & 4", "placed on the same day, 3 February: the ROWS vs RANGE trap"],
        ]}
      >
        <p>
          The founders want a dashboard: <em>how much did revenue grow each month?</em>, <em>what is the running total?</em>,{" "}
          <em>who has a login streak?</em> Every one of these needs each row to see <strong>other rows in time order</strong>,
          which is what window functions are for. This lesson covers three patterns (#6, #7, #8); sessions, funnels and
          retention follow in <a href="#/sql/patterns-time-2">Time-series patterns II</a>.
        </p>
      </Scenario>
      <ShopSetup />

      {/* ---------------- #6 ---------------- */}
      <h2>#6 · Previous row and growth: LAG / LEAD</h2>
      <Card
        n={6}
        name="Previous / next row, growth"
        signals={<>"previous", "next", "compared to last month", "change", "growth", "MoM" (month-over-month), "YoY" (year-over-year), "difference from".</>}
        idea={<>LAG(x) OVER (ORDER BY time) puts the previous row's value beside the current row; then it's plain arithmetic.</>}
        template={`WITH series AS (
  SELECT period, SUM(x) AS total
  FROM t
  GROUP BY period
), with_prev AS (
  SELECT period, total,
         LAG(total) OVER (ORDER BY period) AS prev
  FROM series
)
SELECT period, total, prev,
       ROUND(100.0 * (total - prev) / NULLIF(prev, 0), 1) AS pct
FROM with_prev;`}
        trap={<>Integer division (<code>(1500 - 1000) / 1000</code> is 0), and a missing period: LAG takes the previous <em>row</em>, not the previous month.</>}
        lc={<>LC 197 (and its gap trap), 626, 180; month-over-month growth on <code>orders</code>, year-over-year on <code>monthly_sales</code>.</>}
      />
      <Rows title="orders" head={ORDER_HEAD} rows={ORDER_ROWS} hl={[3, 4]} note="Orders 3 and 4 share a date. Customer 4 (Diya) never orders." />
      <Stepper code="mom" after={<Code id="mom" file="mom_growth.sql" code={MOM} output={`   month    | revenue | prev | growth_pct
------------+---------+------+------------
 2026-01-01 |    1000 |      |
 2026-02-01 |    1500 | 1000 |       50.0
 2026-03-01 |    1200 | 1500 |      -20.0
 2026-04-01 |    1800 | 1200 |       50.0`} />}>
        <Step line={2} caption={<><b>Bucket each order into its month.</b> <code>date_trunc('month', …)</code> rounds every date down to the 1st.</>}>
          <Rows head={["id", "ordered_at", "amount", "month"]} rows={ORDER_ROWS.map((r) => [r[0], r[3], r[2], MONTH_OF(String(r[3]))])} />
        </Step>
        <Step line="1-5" caption={<><b>GROUP BY month</b> collapses the 8 orders into 4 monthly totals. This is the series LAG will walk. (<code>GROUP BY 1</code> is shorthand for "group by the first column of the SELECT list", here <code>month</code>; you'll see it again below.)</>}>
          <Rows title="monthly" head={["month", "revenue"]} rows={[["2026-01-01", 1000], ["2026-02-01", 1500], ["2026-03-01", 1200], ["2026-04-01", 1800]]} />
        </Step>
        <Step line={8} caption={<><b>LAG(revenue) OVER (ORDER BY month)</b> copies the previous row's revenue into a new column. January has no previous row, so it gets NULL.</>}>
          <Rows title="with_prev" head={["month", "revenue", "prev"]} rows={[["2026-01-01", 1000, null], ["2026-02-01", 1500, 1000], ["2026-03-01", 1200, 1500], ["2026-04-01", 1800, 1200]]} />
        </Step>
        <Step line={12} caption={<><b>Growth = (revenue − prev) / prev × 100.</b> <code>100.0</code> makes it decimal arithmetic; <code>NULLIF(prev, 0)</code> turns a zero month into NULL instead of a division-by-zero error.</>}>
          <Rows title="result" head={["month", "revenue", "prev", "growth_pct"]} rows={[["2026-01-01", 1000, null, null], ["2026-02-01", 1500, 1000, "50.0"], ["2026-03-01", 1200, 1500, "-20.0"], ["2026-04-01", 1800, 1200, "50.0"]]} hl={[3]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>LAG walks the monthly series left to right; each arrow is one growth figure from the result.</>}
        chart={`flowchart LR
  J["Jan · 1000"] -- "+50.0%" --> F["Feb · 1500"]
  F -- "-20.0%" --> M["Mar · 1200"]
  M -- "+50.0%" --> A["Apr · 1800"]`}
      />
      <Code
        id="lead"
        file="psql"
        code={`WITH monthly AS (
  SELECT date_trunc('month', ordered_at)::date AS month,
         SUM(amount) AS revenue
  FROM orders
  GROUP BY 1
)
SELECT month, revenue,
       LAG(revenue)     OVER (ORDER BY month) AS prev,
       LEAD(revenue)    OVER (ORDER BY month) AS next,
       LAG(revenue, 2)  OVER (ORDER BY month) AS two_back
FROM monthly
ORDER BY month;`}
        output={`   month    | revenue | prev | next | two_back
------------+---------+------+------+----------
 2026-01-01 |    1000 |      | 1500 |
 2026-02-01 |    1500 | 1000 | 1200 |
 2026-03-01 |    1200 | 1500 | 1800 |     1000
 2026-04-01 |    1800 | 1200 |      |     1500`}
        note="LEAD looks forward. The second argument is the offset: LAG(revenue, 2) reaches two rows back, so LAG(revenue, 12) on a monthly series is 'the same month last year', as long as every month is present."
      />

      <h3>Year-over-year growth</h3>
      <p>
        Month-over-month is noisy (festive months, short months); finance also wants <strong>year-over-year</strong>: this
        month against the same month last year. Our orders start in January 2026, so the shop keeps a monthly summary,{" "}
        <code>monthly_sales</code>, with one row per month from January 2025. Its 2026 rows are the monthly totals of{" "}
        <code>orders</code>.
      </p>
      <Rows
        title="monthly_sales, one column per year"
        head={["month", "2025", "2026"]}
        rows={[["Jan", 800, 1000], ["Feb", 1200, 1500], ["Mar", 1500, 1200], ["Apr", 1200, 1800], ["May", 900, null], ["Jun", 1100, null], ["Jul", 1000, null], ["Aug", 1300, null], ["Sep", 1250, null], ["Oct", 1400, null], ["Nov", 1600, null], ["Dec", 2000, null]]}
        hl={[1, 2, 3, 4]}
        note="16 rows in the table (month, revenue), drawn here as a grid. The highlighted months have a 'last year' to compare with."
      />
      <Compare>
        <Side title="LAG 12 rows back">
          <Code
            id="yoylag"
            file="psql"
            code={`WITH y AS (
  SELECT month, revenue,
         LAG(revenue, 12) OVER (ORDER BY month) AS last_year
  FROM monthly_sales
)
SELECT month, revenue, last_year,
       ROUND(100.0 * (revenue - last_year) / NULLIF(last_year, 0), 1) AS yoy_pct
FROM y
WHERE month >= '2026-01-01'
ORDER BY month;`}
            output={`   month    | revenue | last_year | yoy_pct
------------+---------+-----------+---------
 2026-01-01 |    1000 |       800 |    25.0
 2026-02-01 |    1500 |      1200 |    25.0
 2026-03-01 |    1200 |      1500 |   -20.0
 2026-04-01 |    1800 |      1200 |    50.0`}
            note="The WHERE runs in the outer query, after LAG has seen all 16 rows. Filtering 2026 inside the CTE would leave LAG nothing to look back at."
          />
        </Side>
        <Side title="Self-join on the calendar">
          <Code
            id="yoyjoin"
            file="psql"
            code={`SELECT t.month, t.revenue, ly.revenue AS last_year,
       ROUND(100.0 * (t.revenue - ly.revenue) / ly.revenue, 1) AS yoy_pct
FROM monthly_sales t
JOIN monthly_sales ly ON ly.month = t.month - INTERVAL '1 year'
ORDER BY t.month;`}
            output={`   month    | revenue | last_year | yoy_pct
------------+---------+-----------+---------
 2026-01-01 |    1000 |       800 |    25.0
 2026-02-01 |    1500 |      1200 |    25.0
 2026-03-01 |    1200 |      1500 |   -20.0
 2026-04-01 |    1800 |      1200 |    50.0`}
            note="Same answer. The join matches on the date itself, so it stays right when a month is missing (pattern #5's rule: join on the calendar, not on row position)."
          />
        </Side>
      </Compare>
      <Callout kind="trap" title="Trap: one missing month shifts every LAG(…, 12)">
        <p>Delete June 2025 (say the export failed) and LAG silently compares with the wrong months:</p>
        <Code
          id="yoygap"
          file="psql"
          code={`BEGIN;
DELETE FROM monthly_sales WHERE month = '2025-06-01';
WITH y AS (
  SELECT month, revenue,
         LAG(revenue, 12) OVER (ORDER BY month) AS last_year
  FROM monthly_sales
)
SELECT month, revenue, last_year
FROM y
WHERE month >= '2026-01-01'
ORDER BY month;
ROLLBACK;`}
          output={`   month    | revenue | last_year
------------+---------+-----------
 2026-01-01 |    1000 |
 2026-02-01 |    1500 |       800
 2026-03-01 |    1200 |      1200
 2026-04-01 |    1800 |      1500`}
          note="February 2026 is now compared with January 2025, March with February, April with March. The self-join is unaffected, apart from the one month that really has no partner. Fill missing months first (pattern #11) or join on the date."
        />
      </Callout>

      <h3>LEAD and LAG together: swap neighbours (LC 626)</h3>
      <p>
        Swap every pair of adjacent seats (1↔2, 3↔4, …); with an odd count the last student stays. Odd ids take the next
        row's student, even ids the previous row's:
      </p>
      <Rows title="seats, with both neighbours" head={["id", "student", "prev (LAG)", "next (LEAD)"]} rows={[[1, "Arjun", null, "Bela"], [2, "Bela", "Arjun", "Chirag"], [3, "Chirag", "Bela", "Diya"], [4, "Diya", "Chirag", "Esha"], [5, "Esha", "Diya", null]]} note="Esha (id 5) is odd and has no next row: LEAD is NULL, so COALESCE keeps her where she is." />
      <Code
        id="seats"
        file="psql"
        code={`SELECT id,
       CASE WHEN id % 2 = 1
            THEN COALESCE(LEAD(student) OVER (ORDER BY id), student)
            ELSE LAG(student) OVER (ORDER BY id)
       END AS student
FROM seats
ORDER BY id;`}
        output={` id | student
----+---------
  1 | Bela
  2 | Arjun
  3 | Diya
  4 | Chirag
  5 | Esha`}
      />

      {/* ---------------- #7 ---------------- */}
      <h2>#7 · Running totals and moving averages: window frames</h2>
      <p>
        Frames (ROWS vs RANGE, PRECEDING / FOLLOWING) and LAG/LEAD are taught from scratch in{" "}
        <a href="#/sql/lag-frames">LAG/LEAD, running totals and frames</a>. Here they are used as interview patterns.
      </p>
      <Card
        n={7}
        name="Running total / moving average"
        signals={<>"running total", "cumulative", "so far", "to date", "rolling / moving average", "last 7 days", "until the limit".</>}
        idea={<>An aggregate with <code>OVER (ORDER BY …)</code> adds up a <em>frame</em> of rows that slides with the current row; you choose the frame.</>}
        template={`SELECT day, x,
       SUM(x) OVER (ORDER BY day, id
                    ROWS BETWEEN UNBOUNDED PRECEDING
                             AND CURRENT ROW) AS running,
       AVG(x) OVER (ORDER BY day
                    ROWS BETWEEN 6 PRECEDING
                             AND CURRENT ROW) AS avg_7
FROM t;`}
        trap={<>With ORDER BY and no frame, the default is <code>RANGE … CURRENT ROW</code>: rows that tie on the sort key (orders 3 and 4) share one total.</>}
        lc={<>LC 1204, 1321.</>}
      />
      <Stepper code="running" after={<Code id="running" file="running_total.sql" code={RUNNING} output={` id | ordered_at | amount | default_total | rows_total
----+------------+--------+---------------+------------
  1 | 2026-01-05 |    400 |           400 |        400
  2 | 2026-01-20 |    600 |          1000 |       1000
  3 | 2026-02-03 |    500 |          2200 |       1500
  4 | 2026-02-03 |    700 |          2200 |       2200
  5 | 2026-02-25 |    300 |          2500 |       2500
  6 | 2026-03-10 |   1200 |          3700 |       3700
  7 | 2026-04-02 |    800 |          4500 |       4500
  8 | 2026-04-15 |   1000 |          5500 |       5500`} />}>
        <Step line={3} caption={<><b>Sort</b> by date, then id. Orders 3 and 4 tie on date; id breaks the tie.</>}>
          <Rows head={ORDER_HEAD} rows={ORDER_ROWS} />
        </Step>
        <Step line="3-5" caption={<><b>ROWS frame, at order 3:</b> "from the first row up to <em>this row</em>". Physical rows 1, 2, 3: 400 + 600 + 500 = <b>1500</b>.</>}>
          <Rows title="frame of order 3 (ROWS)" head={ORDER_HEAD} rows={ORDER_ROWS} hl={[1, 2, 3]} />
        </Step>
        <Step line={2} caption={<><b>Default frame, at order 3:</b> RANGE means "up to the current row <em>and its peers</em>", where peers are rows with the same ORDER BY value. Order 4 has the same date, so it is in the frame: 400 + 600 + 500 + 700 = <b>2200</b>.</>}>
          <Rows title="frame of order 3 (default RANGE)" head={ORDER_HEAD} rows={ORDER_ROWS} hl={[1, 2, 3, 4]} />
        </Step>
        <Step line="1-5" caption={<><b>Result.</b> The two columns differ only on the tied rows. A running total that jumps by 1200 at once on 3 February is the default-RANGE trap.</>}>
          <Rows head={["id", "amount", "default_total", "rows_total"]} rows={[[1, 400, 400, 400], [2, 600, 1000, 1000], [3, 500, 2200, 1500], [4, 700, 2200, 2200], [5, 300, 2500, 2500], [6, 1200, 3700, 3700], [7, 800, 4500, 4500], [8, 1000, 5500, 5500]]} hl={[3]} />
        </Step>
      </Stepper>
      <p>
        Add <code>PARTITION BY</code> to restart the total for each customer:
      </p>
      <Code
        id="percust"
        file="psql"
        code={`SELECT customer_id, ordered_at, amount,
       SUM(amount) OVER (PARTITION BY customer_id
                         ORDER BY ordered_at, id) AS customer_total
FROM orders
ORDER BY customer_id, ordered_at;`}
        output={` customer_id | ordered_at | amount | customer_total
-------------+------------+--------+----------------
           1 | 2026-01-05 |    400 |            400
           1 | 2026-02-03 |    500 |            900
           1 | 2026-04-02 |    800 |           1700
           2 | 2026-01-20 |    600 |            600
           2 | 2026-02-25 |    300 |            900
           2 | 2026-04-15 |   1000 |           1900
           3 | 2026-02-03 |    700 |            700
           3 | 2026-03-10 |   1200 |           1900`}
        note="Here the default RANGE frame is harmless: (ordered_at, id) is unique, so no row has a peer."
      />
      <p>
        A <strong>moving average</strong> is the same thing with a fixed-size frame. A 3-month average uses the current month
        and the 2 before it:
      </p>
      <Code
        id="moving"
        file="psql"
        code={`WITH monthly AS (
  SELECT date_trunc('month', ordered_at)::date AS month,
         SUM(amount) AS revenue
  FROM orders
  GROUP BY 1
)
SELECT month, revenue,
       ROUND(AVG(revenue) OVER w, 2) AS avg_3m,
       COUNT(*) OVER w              AS months_used
FROM monthly
WINDOW w AS (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)
ORDER BY month;`}
        output={`   month    | revenue | avg_3m  | months_used
------------+---------+---------+-------------
 2026-01-01 |    1000 | 1000.00 |           1
 2026-02-01 |    1500 | 1250.00 |           2
 2026-03-01 |    1200 | 1233.33 |           3
 2026-04-01 |    1800 | 1500.00 |           3`}
        note="January and February average fewer than 3 months. LC 1321 wants only full windows: keep rows whose months_used = 3 (or whose ROW_NUMBER ≥ 3), which leaves March 1233.33 and April 1500.00."
      />
      <p>
        Running totals also answer "how far can we go before a limit?" (LC 1204's bus). The courier van is insured for 2500
        of goods and loads orders in date order. Which order is the last one that fits?
      </p>
      <Code
        id="van"
        file="psql"
        code={`SELECT id, amount, loaded
FROM (SELECT id, amount,
             SUM(amount) OVER (ORDER BY ordered_at, id) AS loaded
      FROM orders) t
WHERE loaded <= 2500
ORDER BY loaded DESC
LIMIT 1;`}
        output={` id | amount | loaded
----+--------+--------
  5 |    300 |   2500`}
      />
      <Deep title="Frames by time, not by row count">
        <p>
          <code>ROWS BETWEEN 6 PRECEDING</code> means 6 <em>rows</em>, which is 6 days only if no day is missing.{" "}
          <code>RANGE BETWEEN INTERVAL '6 days' PRECEDING AND CURRENT ROW</code> means 6 calendar days, gaps or not
          (Postgres 11+). MySQL 8 supports the same frame but spells the interval without quotes:{" "}
          <code>RANGE BETWEEN INTERVAL 6 DAY PRECEDING AND CURRENT ROW</code> (per the MySQL 8 manual). For LC 1321 either
          frame works, because the problem guarantees one row per day after grouping.
        </p>
      </Deep>

      {/* ---------------- #8 ---------------- */}
      <h2>#8 · Gaps and islands: streaks</h2>
      <Card
        n={8}
        name="Gaps & islands"
        signals={<>"consecutive", "in a row", "streak", "N days running", "continuous ranges", "find the gaps".</>}
        idea={<>Inside a run of consecutive dates, <code>date − ROW_NUMBER()</code> is the same value; group by that value and each group is one streak.</>}
        template={`WITH d AS (
  SELECT DISTINCT user_id, day FROM t          -- duplicates break it
), marked AS (
  SELECT user_id, day,
         day - ROW_NUMBER() OVER (PARTITION BY user_id
                                  ORDER BY day)::int AS grp
  FROM d
)
SELECT user_id, MIN(day) AS start, MAX(day) AS finish, COUNT(*) AS len
FROM marked
GROUP BY user_id, grp;`}
        trap={<>A duplicate date makes ROW_NUMBER run ahead of the calendar and merges separate streaks. Remove duplicates first, or use DENSE_RANK.</>}
        lc={<>LC 180, 601; the Red Gate "Introduction to gaps and islands" article.</>}
      />
      <Rows title="logins" head={LOGIN_HEAD} rows={LOGIN_ROWS} hl={[2, 3]} note="Arjun (1) logged in twice on 2 March." />
      <p>
        Question: list every login streak per user, with its first day, last day and length. Step through it: the columns
        that appear are exactly the trick.
      </p>
      <Stepper code="islands" after={<Code id="islands" file="streaks.sql" code={ISLANDS} output={` user_id | streak_start | streak_end | days
---------+--------------+------------+------
       1 | 2026-03-01   | 2026-03-03 |    3
       1 | 2026-03-05   | 2026-03-06 |    2
       2 | 2026-03-01   | 2026-03-01 |    1
       2 | 2026-03-04   | 2026-03-04 |    1
       3 | 2026-03-02   | 2026-03-05 |    4`} />}>
        <Step line="1-3" caption={<><b>Start from logins.</b> 12 rows, one of them (Arjun, 2 March) a duplicate.</>}>
          <Rows head={LOGIN_HEAD} rows={LOGIN_ROWS} hl={[3]} />
        </Step>
        <Step line={2} caption={<><b>DISTINCT</b> keeps one row per user per day. 11 rows. A streak is about days, not about how many times you logged in that day.</>}>
          <Rows title="days" head={LOGIN_HEAD} rows={LOGIN_ROWS} dim={[3]} />
        </Step>
        <Step line="6-7" caption={<><b>ROW_NUMBER per user, by date.</b> It counts 1, 2, 3… with no gaps, whatever the dates do.</>}>
          <Rows head={["user_id", "login_date", "rn"]} rows={ISLAND_ROWS.map((r) => [r[0], r[1], r[2]])} />
        </Step>
        <Step line="6-7" caption={<><b>grp = login_date − rn.</b> While dates go up by 1 per row, so does rn, so the difference stays put: Arjun's 1–3 March all give 28 Feb. 4 March is missing, so at 5 March the date jumps by 2 but rn by 1: grp moves to 1 March. Same grp = same island.</>}>
          <Rows title="marked" head={["user_id", "login_date", "rn", "grp"]} rows={ISLAND_ROWS} hl={[1, 2, 3, 8, 9, 10, 11]} />
        </Step>
        <Step line="10-15" caption={<><b>GROUP BY user_id, grp.</b> Each group is one streak: MIN is its start, MAX its end, COUNT its length. grp itself is meaningless as a date; it's only a label. Note Bela's and Arjun's first islands share the label 28 Feb, which is fine because we also group by user.</>}>
          <Rows title="result" head={["user_id", "streak_start", "streak_end", "days"]} rows={[[1, "2026-03-01", "2026-03-03", 3], [1, "2026-03-05", "2026-03-06", 2], [2, "2026-03-01", "2026-03-01", 1], [2, "2026-03-04", "2026-03-04", 1], [3, "2026-03-02", "2026-03-05", 4]]} hl={[1, 5]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>Why the difference is constant, on Arjun's five days. Two counters walk together inside an island; a missing day moves only one of them.</>}
        chart={`flowchart LR
  subgraph I1["island 1 · grp = 28 Feb"]
    A1["1 Mar − 1"] --> A2["2 Mar − 2"] --> A3["3 Mar − 3"]
  end
  subgraph I2["island 2 · grp = 1 Mar"]
    A5["5 Mar − 4"] --> A6["6 Mar − 5"]
  end
  A3 -- "4 Mar missing: date +2, row number +1" --> A5`}
      />
      <Compare>
        <Side kind="bad" title="Skip DISTINCT: Arjun's streaks merge">
          <Code
            id="dupisl"
            file="psql"
            code={`SELECT login_date,
       ROW_NUMBER() OVER (ORDER BY login_date) AS rn,
       login_date - ROW_NUMBER() OVER (ORDER BY login_date)::int AS grp
FROM logins
WHERE user_id = 1
ORDER BY login_date;`}
            output={` login_date | rn |    grp
------------+----+------------
 2026-03-01 |  1 | 2026-02-28
 2026-03-02 |  2 | 2026-02-28
 2026-03-02 |  3 | 2026-02-27
 2026-03-03 |  4 | 2026-02-27
 2026-03-05 |  5 | 2026-02-28
 2026-03-06 |  6 | 2026-02-28`}
            note="The duplicate pushes rn one ahead, so 1, 2, 5 and 6 March all land on 28 Feb: grouping reports a 4-day 'streak' from 1 to 6 March."
          />
        </Side>
        <Side kind="good" title="Or use DENSE_RANK: ties share a number">
          <Code
            id="denseisl"
            file="psql"
            code={`SELECT login_date,
       DENSE_RANK() OVER (ORDER BY login_date) AS dr,
       login_date - DENSE_RANK() OVER (ORDER BY login_date)::int AS grp
FROM logins
WHERE user_id = 1
ORDER BY login_date;`}
            output={` login_date | dr |    grp
------------+----+------------
 2026-03-01 |  1 | 2026-02-28
 2026-03-02 |  2 | 2026-02-28
 2026-03-02 |  2 | 2026-02-28
 2026-03-03 |  3 | 2026-02-28
 2026-03-05 |  4 | 2026-03-01
 2026-03-06 |  5 | 2026-03-01`}
            note="Correct islands, but COUNT(*) per island would count 2 March twice; use COUNT(DISTINCT login_date)."
          />
        </Side>
      </Compare>
      <Callout kind="warn" title="Why the ::int">
        <p>
          ROW_NUMBER returns <code>bigint</code>, and Postgres has <code>date - integer</code> but no <code>date - bigint</code>:
          without the cast you get <code>ERROR: operator does not exist: date - bigint</code>. For integer sequences (ids,
          seat numbers) no cast is needed: <code>id - ROW_NUMBER() OVER (…)</code> works directly.
        </p>
      </Callout>
      <p>
        "Users with a streak of at least 3 days" just adds a HAVING on top of the islands:
      </p>
      <Code
        id="streak3"
        file="psql"
        code={`WITH days AS (
  SELECT DISTINCT user_id, login_date FROM logins
), marked AS (
  SELECT user_id,
         login_date - ROW_NUMBER() OVER (PARTITION BY user_id
                                         ORDER BY login_date)::int AS grp
  FROM days
)
SELECT c.name, MAX(cnt) AS longest_streak
FROM (SELECT user_id, grp, COUNT(*) AS cnt
      FROM marked GROUP BY user_id, grp) s
JOIN customers c ON c.id = s.user_id
GROUP BY c.name
HAVING MAX(cnt) >= 3
ORDER BY c.name;`}
        output={`  name  | longest_streak
--------+----------------
 Arjun  |              3
 Chirag |              4`}
      />
      <Deep title="Mapping the LeetCode versions onto the template">
        <p>
          <strong>LC 180</strong> (a number appearing at least 3 times in a row, by id): the "date" is <code>id</code> and the
          group is the number, so <code>id - ROW_NUMBER() OVER (PARTITION BY num ORDER BY id)</code>, then{" "}
          <code>HAVING COUNT(*) &gt;= 3</code>. <strong>LC 601</strong> (3+ consecutive ids with at least 100 people): filter
          to <code>people &gt;= 100</code> <em>first</em>, then <code>id - ROW_NUMBER() OVER (ORDER BY id)</code>, keep groups
          with 3 or more rows, and return all their rows (a window <code>COUNT(*) OVER (PARTITION BY grp)</code> avoids joining
          back).
        </p>
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Growth with integers" tag="#6" code={`WITH monthly AS (
  SELECT date_trunc('month', ordered_at)::date AS month,
         SUM(amount) AS revenue
  FROM orders
  GROUP BY 1
)
SELECT month, revenue,
       (revenue - LAG(revenue) OVER (ORDER BY month))
         / LAG(revenue) OVER (ORDER BY month) * 100 AS growth_pct
FROM monthly
ORDER BY month;`} output={`   month    | revenue | growth_pct
------------+---------+------------
 2026-01-01 |    1000 |
 2026-02-01 |    1500 |          0
 2026-03-01 |    1200 |          0
 2026-04-01 |    1800 |          0`}>
        <p>
          All zeros. <code>SUM(int)</code> is <code>bigint</code>, so <code>500 / 1000</code> is integer division = 0, and{" "}
          <code>0 * 100</code> is 0. Multiply by <code>100.0</code> <em>first</em>.
        </p>
      </Trap>
      <Trap n={2} title="Same-day orders" tag="#7" q="With SUM(amount) OVER (ORDER BY ordered_at) and no frame, what running total do orders 3 and 4 show?">
        <p>
          Both show 2200. The default frame is RANGE, which includes all peers (same <code>ordered_at</code>), so order 3
          already counts order 4's 700. Use <code>ROWS</code> plus a unique tie-breaker to get 1500 then 2200.
        </p>
      </Trap>
      <Trap n={3} title="Islands without DISTINCT" tag="#8" code={`WITH marked AS (
  SELECT user_id, login_date,
         login_date - ROW_NUMBER() OVER (PARTITION BY user_id
                                         ORDER BY login_date)::int AS grp
  FROM logins
)
SELECT user_id, MIN(login_date) AS streak_start,
       MAX(login_date) AS streak_end, COUNT(*) AS days
FROM marked
WHERE user_id = 1
GROUP BY user_id, grp
ORDER BY streak_start;`} output={` user_id | streak_start | streak_end | days
---------+--------------+------------+------
       1 | 2026-03-01   | 2026-03-06 |    4
       1 | 2026-03-02   | 2026-03-03 |    2`}>
        <p>
          Nonsense: a "4-day streak" from 1 to 6 March (6 days, with 4 March missing) overlapping a second streak. The
          duplicate 2 March row shifted every later row number by one. Deduplicate first.
        </p>
      </Trap>
      <h2>Interview questions</h2>
      <QA level="basic" q="Write month-over-month revenue growth. What can go wrong?">
        <p>
          <strong>Definition:</strong> (this month − last month) / last month × 100. <strong>Mechanism:</strong> GROUP BY month
          in a CTE, LAG(revenue) OVER (ORDER BY month), then the arithmetic with <code>100.0</code> and{" "}
          <code>NULLIF(prev, 0)</code>. <strong>Trade-off:</strong> LAG means previous <em>row</em>; a month with no orders is
          missing, so the next month compares with two months ago; fill the calendar with generate_series first. Integer
          division silently gives 0. <strong>Example:</strong> our orders give +50.0, −20.0, +50.0.
        </p>
      </QA>
      <QA level="mid" q="What is the default window frame, and why does it matter for running totals?">
        <p>
          <strong>Definition:</strong> with ORDER BY and no frame clause, the frame is{" "}
          <code>RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW</code>. <strong>Mechanism:</strong> RANGE includes the current
          row's peers (rows equal on the ORDER BY keys), ROWS counts physical rows. <strong>Trade-off:</strong> RANGE gives
          tied rows the same total, which looks like a jump; ROWS with a unique tie-breaker gives a smooth, repeatable total.
          Without ORDER BY the frame is the whole partition. <strong>Example:</strong> orders 3 and 4 (same day) both show
          2200 by default, 1500 and 2200 with ROWS.
        </p>
      </QA>
      <QA level="mid" q="Find users who logged in on 3 or more consecutive days.">
        <p>
          <strong>Definition:</strong> gaps and islands: maximal runs of consecutive dates. <strong>Mechanism:</strong>{" "}
          deduplicate (user, day); compute <code>day - ROW_NUMBER() OVER (PARTITION BY user ORDER BY day)</code>, constant
          within a run; GROUP BY user and that key; <code>HAVING COUNT(*) &gt;= 3</code>. <strong>Trade-off:</strong> one sort
          per user, O(n log n), versus a triple self-join (d, d+1, d+2) that only works for a fixed N and gets slow; the LAG
          flag-and-sum version handles "gaps under k days" too. <strong>Example:</strong> Arjun (3) and Chirag (4) qualify;
          Bela's logins are isolated.
        </p>
      </QA>
      <Callout kind="do" title="Practice (round 3 of the SQL 50 plan, first half)">
        <p>
          <strong>Optional extra</strong> (not needed to finish this lesson): the LeetCode problems, videos and articles. The
          LeetCode ones are round 3 of the <a href="#/sql/sql50-plan">SQL 50 plan</a>, and their time is counted there.{" "}
          <strong>#6:</strong> LC 197 (solve with a self-join and with LAG; explain when they differ), 626; month-over-month
          growth on <code>orders</code> and year-over-year growth on <code>monthly_sales</code>, both ways. <strong>#7:</strong> LC 1204, 1321. <strong>#8:</strong> LC 180, 601,
          then read the Red Gate "Introduction to gaps and islands" article. Sessions, funnels and retention come in{" "}
          <a href="#/sql/patterns-time-2">Time-series patterns II</a>.
        </p>
      </Callout>

      <h2>Write it yourself</h2>
      <p>Three short tasks on the same shop tables. Write each query in psql first, then open the solution.</p>
      <Exercise
        title="Write it · #6 change from the previous order"
        hint={<>LAG over each customer's own orders: <code>PARTITION BY customer_id ORDER BY ordered_at, id</code>.</>}
        solution={
          <Code
            id="ex-t1"
            file="psql"
            code={`SELECT customer_id, ordered_at, amount,
       amount - LAG(amount) OVER (PARTITION BY customer_id
                                  ORDER BY ordered_at, id) AS change
FROM orders
ORDER BY customer_id, ordered_at, id;`}
            output={` customer_id | ordered_at | amount | change
-------------+------------+--------+--------
           1 | 2026-01-05 |    400 |
           1 | 2026-02-03 |    500 |    100
           1 | 2026-04-02 |    800 |    300
           2 | 2026-01-20 |    600 |
           2 | 2026-02-25 |    300 |   -300
           2 | 2026-04-15 |   1000 |    700
           3 | 2026-02-03 |    700 |
           3 | 2026-03-10 |   1200 |    500`}
            note="Each customer's first order has no previous one, so change is NULL. Without PARTITION BY, Bela's first order would be compared with Arjun's."
          />
        }
      >
        <p>
          For every order, show how much bigger or smaller it was than the <em>same customer's</em> previous order. A
          customer's first order should show an empty change.
        </p>
      </Exercise>
      <Exercise
        title="Write it · #7 a 3-month moving average, full windows only"
        hint={<>Name the window once (<code>WINDOW w AS (…)</code>) and use it for both AVG and COUNT(*); keep rows whose count is 3.</>}
        solution={
          <Code
            id="ex-t2"
            file="psql"
            code={`WITH m AS (
  SELECT month, revenue,
         ROUND(AVG(revenue) OVER w, 1) AS avg_3m,
         COUNT(*) OVER w AS months_used
  FROM monthly_sales
  WINDOW w AS (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)
)
SELECT month, revenue, avg_3m
FROM m
WHERE months_used = 3 AND month < '2025-07-01'
ORDER BY month;`}
            output={`   month    | revenue | avg_3m
------------+---------+--------
 2025-03-01 |    1500 | 1166.7
 2025-04-01 |    1200 | 1300.0
 2025-05-01 |     900 | 1200.0
 2025-06-01 |    1100 | 1066.7`}
            note="March 2025 is the first full window: (800 + 1200 + 1500) / 3 = 1166.7. The month filter sits in the outer query, after the window has seen every row."
          />
        }
      >
        <p>
          On <code>monthly_sales</code>, show the 3-month moving average (this month and the two before) for the first half of
          2025. Leave out months that don't have two months before them.
        </p>
      </Exercise>
      <Exercise
        title="Write it · #8 runs of recorded days in weather"
        hint={<>The weather table has one row per day already, so no DISTINCT is needed: <code>day - ROW_NUMBER() OVER (ORDER BY day)::int</code>.</>}
        solution={
          <Code
            id="ex-t3"
            file="psql"
            code={`WITH marked AS (
  SELECT day,
         day - ROW_NUMBER() OVER (ORDER BY day)::int AS grp
  FROM weather
)
SELECT MIN(day) AS run_start, MAX(day) AS run_end, COUNT(*) AS days
FROM marked
GROUP BY grp
ORDER BY run_start;`}
            output={` run_start  |  run_end   | days
------------+------------+------
 2026-03-01 | 2026-03-03 |    3
 2026-03-05 | 2026-03-06 |    2`}
            note="4 March is missing, so the readings split into two islands."
          />
        }
      >
        <p>
          The <code>weather</code> table is missing a day. List each run of consecutive recorded days with its first day, last
          day and length.
        </p>
      </Exercise>

      <Recap
        items={[
          <>LAG/LEAD put the neighbouring row's value beside the current row; growth needs <code>100.0</code> and <code>NULLIF</code>, and complete periods. Year-over-year: LAG(…, 12) only on a gap-free series, otherwise self-join on month − 1 year.</>,
          <>Running totals: SUM OVER (ORDER BY … ROWS …). The default RANGE frame merges ties.</>,
          <>Islands: dedupe, then <code>date − ROW_NUMBER()</code> is constant inside a run; group by it.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You write month-over-month growth on <code>orders</code> (+50.0, −20.0, +50.0) and year-over-year on <code>monthly_sales</code> both ways (+25.0, +25.0, −20.0, +50.0), and explain what a missing month does to LAG(…, 12).</>,
          <>You can explain, with orders 3 and 4, why the default frame gives 2200 twice, and write the ROWS version.</>,
          <>You can draw the date / rn / grp table for Arjun's logins by hand, including what the duplicate does.</>,
          <>You predicted every "Predict the output" answer on this page before revealing it.</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 3b · Time-series patterns II (#9, #10, #7b)                  */
/* ================================================================== */

function Time2Body() {
  return (
    <>
      <Scenario
        title="One day of clicks, one week of logins"
        cast={[
          ["events", "one day of clicks (view → cart → buy): sessions and the funnel"],
          ["logins", "one week of March logins: retention and daily active users; Arjun's 2 March login is stored twice"],
          ["orders", "8 orders: first orders, and 'did they buy again within N days?'"],
          ["Arjun, Bela, Chirag, Diya", "the four customers (user_id 1–4); Diya only ever views"],
          ["Arjun's two 09:20 buys", "the same purchase logged twice: count users, not events"],
        ]}
      >
        <p>
          The founders' dashboard needs four more numbers: <em>how many visits did each customer make?</em>,{" "}
          <em>how many viewers end up buying, and how fast?</em>, <em>do new users come back?</em>, and (optional){" "}
          <em>how many different people were active in the last few days?</em> Each answer is built from tools you met in{" "}
          <a href="#/sql/patterns-time">Time-series patterns I</a>: LAG (the previous row's value) and a running SUM. This
          lesson stacks them into four product-analytics patterns.
        </p>
      </Scenario>
      <ShopSetup />

      {/* ---------------- #9 ---------------- */}
      <h2>#9 · Sessionization</h2>
      <Card
        n={9}
        name="Sessionization"
        signals={<>"session", "visit", "inactive for more than 30 minutes", "burst", "group events close together in time".</>}
        idea={<>Flag a row 1 when the gap since the user's previous event exceeds the timeout (or there is no previous event); a running SUM of the flags is the session number.</>}
        template={`WITH g AS (
  SELECT *,
         ts - LAG(ts) OVER (PARTITION BY user_id
                            ORDER BY ts, id) AS gap  -- id breaks ties
  FROM events
)
SELECT *,
       SUM(CASE WHEN gap IS NULL OR gap > INTERVAL '30 minutes'
                THEN 1 ELSE 0 END)
         OVER (PARTITION BY user_id ORDER BY ts, id) AS session_no
FROM g;`}
        trap={<>Forgetting <code>PARTITION BY user_id</code> in LAG measures gaps between <em>different</em> users' clicks, so busy sites become one endless session. And order by <code>ts, id</code>, not <code>ts</code> alone: two clicks in the same second (Arjun's two 09:20 buys) need a tie-breaker, or the numbering can change between runs.</>}
        lc={<>No free LeetCode problem covers it; build it here, then the sessionization part of Darshil Parmar's video.</>}
      />
      <Rows title="events (all on 10 March)" head={EVENT_HEAD} rows={EVENT_ROWS} />
      <p>Rule: a new visit starts when a customer has been idle for more than 30 minutes.</p>
      <Stepper code="sess" after={<Code id="sess" file="sessions.sql" code={SESS} output={` user_id | id | event |    at    |   gap    | new_session | session_no
---------+----+-------+----------+----------+-------------+------------
       1 |  1 | view  | 09:00:00 |          |           1 |          1
       1 |  2 | cart  | 09:10:00 | 00:10:00 |           0 |          1
       1 |  3 | buy   | 09:20:00 | 00:10:00 |           0 |          1
       1 |  4 | buy   | 09:20:00 | 00:00:00 |           0 |          1
       1 |  5 | view  | 10:30:00 | 01:10:00 |           1 |          2
       2 |  6 | view  | 09:05:00 |          |           1 |          1
       2 |  7 | view  | 09:50:00 | 00:45:00 |           1 |          2
       2 |  8 | cart  | 10:00:00 | 00:10:00 |           0 |          2
       3 |  9 | view  | 11:00:00 |          |           1 |          1
       3 | 10 | cart  | 11:15:00 | 00:15:00 |           0 |          1
       3 | 11 | buy   | 11:25:00 | 00:10:00 |           0 |          1
       4 | 12 | view  | 12:00:00 |          |           1 |          1`} />}>
        <Step line={3} caption={<><b>gap = ts − LAG(ts)</b> within each user, in time order. Each user's first event has no previous one: NULL.</>}>
          <Rows head={["user_id", "id", "event", "at", "gap"]} rows={SESS_ROWS.map((r) => r.slice(0, 5))} />
        </Step>
        <Step line="7-8" caption={<><b>Flag new sessions.</b> 1 when the gap is NULL (first event) or over 30 minutes: Arjun's 10:30 (70 min idle), Bela's 09:50 (45 min).</>}>
          <Rows head={["user_id", "id", "at", "gap", "new_session"]} rows={SESS_ROWS.map((r) => [r[0], r[1], r[3], r[4], r[5]])} hl={[1, 5, 6, 7, 9, 12]} />
        </Step>
        <Step line="12-13" caption={<><b>Running SUM of the flags</b> per user. Every 1 bumps the counter, every 0 keeps it, so each row now carries its visit number. It's the counter you'd keep in a Java loop: <code>if (flag == 1) sessionNo++;</code>.</>}>
          <Rows head={["user_id", "id", "at", "new_session", "session_no"]} rows={SESS_ROWS.map((r) => [r[0], r[1], r[3], r[5], r[6]])} hl={[5, 7, 8]} />
        </Step>
        <Step caption={<><b>Then group by (user_id, session_no)</b> to get one row per visit: 6 visits in total. Arjun's first visit is 20 minutes and 4 events; Bela had two short visits.</>}>
          <Rows title="one row per session" head={["user_id", "session_no", "started", "ended", "events", "length"]} rows={[[1, 1, "09:00", "09:20", 4, "00:20"], [1, 2, "10:30", "10:30", 1, "00:00"], [2, 1, "09:05", "09:05", 1, "00:00"], [2, 2, "09:50", "10:00", 2, "00:10"], [3, 1, "11:00", "11:25", 3, "00:25"], [4, 1, "12:00", "12:00", 1, "00:00"]]} />
        </Step>
      </Stepper>
      <Code
        id="sessagg"
        file="psql"
        code={`WITH gaps AS (
  SELECT id, user_id, ts,
         ts - LAG(ts) OVER (PARTITION BY user_id ORDER BY ts, id) AS gap
  FROM events
), flagged AS (
  SELECT user_id, ts, id,
         SUM(CASE WHEN gap IS NULL OR gap > INTERVAL '30 minutes'
                  THEN 1 ELSE 0 END)
           OVER (PARTITION BY user_id ORDER BY ts, id) AS session_no
  FROM gaps
)
SELECT user_id, session_no,
       MIN(ts)::time AS started, MAX(ts)::time AS ended,
       COUNT(*) AS events, MAX(ts) - MIN(ts) AS length
FROM flagged
GROUP BY user_id, session_no
ORDER BY user_id, session_no;`}
        output={` user_id | session_no | started  |  ended   | events |  length
---------+------------+----------+----------+--------+----------
       1 |          1 | 09:00:00 | 09:20:00 |      4 | 00:20:00
       1 |          2 | 10:30:00 | 10:30:00 |      1 | 00:00:00
       2 |          1 | 09:05:00 | 09:05:00 |      1 | 00:00:00
       2 |          2 | 09:50:00 | 10:00:00 |      2 | 00:10:00
       3 |          1 | 11:00:00 | 11:25:00 |      3 | 00:25:00
       4 |          1 | 12:00:00 | 12:00:00 |      1 | 00:00:00`}
      />
      <Flow
        caption={<>Bela's morning as a timeline. The flag is the only decision; the running sum does the numbering.</>}
        chart={`flowchart LR
  B1["09:05 view<br/>no previous event<br/>flag 1 · session 1"] -- "idle 45 min > 30" --> B2["09:50 view<br/>flag 1 · session 2"]
  B2 -- "idle 10 min" --> B3["10:00 cart<br/>flag 0 · session 2"]`}
      />
      <Callout kind="analogy" title="Gaps & islands and sessions are cousins">
        <p>
          Both split an ordered list into runs. Islands use "consecutive" (the next value is exactly +1), so the ROW_NUMBER
          difference works. Sessions use "close enough" (the gap is under a threshold), which no subtraction can express, so
          you flag the breaks and count them with a running SUM. The flag-and-sum version also solves islands, so it's the
          more general tool.
        </p>
      </Callout>

      {/* ---------------- #10 ---------------- */}
      <h2>#10 · First event, funnel, retention</h2>
      <Card
        n={10}
        name="First event / funnel / retention"
        signals={<>"first", "earliest", "initial order", "came back", "returned the next day", "retention", "cohort", "funnel", "conversion", "drop-off".</>}
        idea={<>Find each user's first date with MIN and join it back; a funnel counts distinct users per step; retention asks whether a user has a row k days after their first; a cohort grid groups users by first day and counts them per day offset.</>}
        template={`-- 1 · first event: MIN, then join back
WITH firsts AS (
  SELECT user_id, MIN(ts) AS first_ts FROM t GROUP BY user_id
)
SELECT t.* FROM t
JOIN firsts f ON f.user_id = t.user_id AND f.first_ts = t.ts;

-- 2 · funnel: count USERS per step, not events
SELECT COUNT(DISTINCT user_id) FILTER (WHERE step = 'view') AS viewed,
       COUNT(DISTINCT user_id) FILTER (WHERE step = 'buy')  AS bought
FROM events;
-- strict order: per user, MIN(ts) FILTER (WHERE step = ...) for each step,
-- then COUNT(*) FILTER (WHERE bought_at > viewed_at)

-- 3 · day-k retention: EXISTS, so duplicate rows can't count twice
SELECT AVG(CASE WHEN EXISTS (SELECT 1 FROM t
                             WHERE t.user_id = f.user_id
                               AND t.day = f.first_day + 1)
                THEN 1.0 ELSE 0 END) AS day1
FROM (SELECT user_id, MIN(day) AS first_day FROM t GROUP BY user_id) f;

-- 4 · cohort grid: day_offset = day - cohort, divide by the cohort's size
SELECT cohort, COUNT(DISTINCT user_id) AS users,
       COUNT(DISTINCT user_id) FILTER (WHERE day_offset = 1) AS day1
FROM (SELECT t.user_id, f.cohort, t.day - f.cohort AS day_offset
      FROM t
      JOIN (SELECT user_id, MIN(day) AS cohort FROM t GROUP BY user_id) f
        USING (user_id)) x
GROUP BY cohort;`}
        trap={<>Counting <em>events</em> instead of users (Arjun's two buys count twice); dividing a cohort's cells by <em>all</em> users instead of that cohort's size; joining "firsts" back to a table with duplicates (Arjun's double login), which multiplies rows. Count DISTINCT users, divide per cohort, use EXISTS.</>}
        lc={<>LC 550, 1174, 1070; the funnel and retention parts of Darshil Parmar's video.</>}
      />
      <p>
        <strong>First order per customer.</strong> You can't just add <code>amount</code> next to <code>MIN(ordered_at)</code>:
        Postgres refuses (<code>column "orders.amount" must appear in the GROUP BY clause…</code>), because MIN finds a date,
        not a row. Find the date, then join back to fetch the row:
      </p>
      <Code
        id="first"
        file="psql"
        code={`WITH firsts AS (
  SELECT customer_id, MIN(ordered_at) AS first_day
  FROM orders
  GROUP BY customer_id
)
SELECT c.name, f.first_day, o.id AS order_id, o.amount
FROM firsts f
JOIN orders o    ON o.customer_id = f.customer_id
                AND o.ordered_at  = f.first_day
JOIN customers c ON c.id = f.customer_id
ORDER BY c.name;`}
        output={`  name  | first_day  | order_id | amount
--------+------------+----------+--------
 Arjun  | 2026-01-05 |        1 |    400
 Bela   | 2026-01-20 |        2 |    600
 Chirag | 2026-02-03 |        4 |    700`}
        note="If a customer placed two orders on their first day, both rows come back. That's usually right for 'first-day orders'; for exactly one row, use ROW_NUMBER (pattern #3)."
      />

      <h3>Funnel: how many get from step to step?</h3>
      <p>
        Marketing's question: of the customers who viewed something on 10 March, how many added to cart, and how many bought?
        The loose version counts <em>distinct users</em> per step with FILTER:
      </p>
      <Code
        id="funnel"
        file="psql"
        code={`SELECT COUNT(DISTINCT user_id) FILTER (WHERE event = 'view') AS viewed,
       COUNT(DISTINCT user_id) FILTER (WHERE event = 'cart') AS carted,
       COUNT(DISTINCT user_id) FILTER (WHERE event = 'buy')  AS bought
FROM events;`}
        output={` viewed | carted | bought
--------+--------+--------
      4 |      3 |      2`}
      />
      <Callout kind="trap" title="Trap: counting events instead of users">
        <p>
          Bela viewed twice and Arjun's purchase was logged twice. Count rows and the funnel is wrong at every step:
        </p>
        <Code
          id="funnelevents"
          file="psql"
          code={`SELECT COUNT(*) FILTER (WHERE event = 'view') AS view_events,
       COUNT(*) FILTER (WHERE event = 'buy')  AS buy_events,
       COUNT(DISTINCT user_id) FILTER (WHERE event = 'view') AS viewers,
       COUNT(DISTINCT user_id) FILTER (WHERE event = 'buy')  AS buyers
FROM events;`}
          output={` view_events | buy_events | viewers | buyers
-------------+------------+---------+--------
           6 |          3 |       4 |      2`}
          note="6 view events but 4 viewers; 3 buy events but 2 buyers. A funnel's unit is a person."
        />
      </Callout>
      <p>
        A <strong>strict funnel</strong> also checks the order: a cart only counts if it came after the view, a buy only if
        it came after the cart. Step through it; the last step gives the step-to-step percentages the chart below shows.
      </p>
      <Stepper code="funnelstrict" after={<Code id="funnelstrict" file="strict_funnel.sql" code={FUNNEL} output={` viewed | carted | bought | view_to_cart_pct | cart_to_buy_pct | conversion_pct
--------+--------+--------+------------------+-----------------+----------------
      4 |      3 |      2 |             75.0 |            66.7 |           50.0`} />}>
        <Step line={6} caption={<><b>Start from the click log:</b> 12 events from 4 customers.</>}>
          <Rows head={EVENT_HEAD} rows={EVENT_ROWS} />
        </Step>
        <Step line="2-7" caption={<><b>One row per user</b>, with the first time they reached each step (MIN … FILTER). A step never reached is NULL: Bela never bought, Diya never carted.</>}>
          <Rows title="steps" head={["user_id", "viewed_at", "carted_at", "bought_at"]} rows={[[1, "09:00", "09:10", "09:20"], [2, "09:05", "10:00", null], [3, "11:00", "11:15", "11:25"], [4, "12:00", null, null]]} />
        </Step>
        <Step line="10-12" caption={<><b>Did each step come after the previous one?</b> A comparison with NULL is NULL, and FILTER counts only true, so a missing step can never count.</>}>
          <Rows head={["user_id", "carted_in_order", "bought_in_order"]} rows={[[1, "t", "t"], [2, "t", null], [3, "t", "t"], [4, null, null]]} />
        </Step>
        <Step line="9-12" caption={<><b>Count per step:</b> 4 viewed (everyone has a view), 3 carted in order, 2 bought in order.</>}>
          <Rows title="counts" head={["viewed", "carted", "bought"]} rows={[[4, 3, 2]]} />
        </Step>
        <Step line="15-18" caption={<><b>Step-to-step rates:</b> 3 / 4 = 75.0% viewed → carted, 2 / 3 = 66.7% carted → bought, 2 / 4 = 50.0% overall. <code>100.0</code> keeps the division decimal.</>}>
          <Rows title="result" head={["viewed", "carted", "bought", "view_to_cart_pct", "cart_to_buy_pct", "conversion_pct"]} rows={[[4, 3, 2, "75.0", "66.7", "50.0"]]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>The funnel on 10 March: the percentages are the query's view_to_cart_pct and cart_to_buy_pct. Everyone here went in order, so the loose and strict funnels agree; a user who bought from a direct link without viewing would count in the loose one only.</>}
        chart={`flowchart LR
  V["view · 4 users<br/>Arjun, Bela, Chirag, Diya"] -- "75.0%" --> C["cart · 3 users<br/>Arjun, Bela, Chirag"]
  C -- "66.7%" --> B["buy · 2 users<br/>Arjun, Chirag"]
  V -.-> D1["left after viewing: Diya"]
  C -.-> D2["left a full cart: Bela"]`}
      />

      <h3>Time-limited funnel: "converted within N minutes (or days)"</h3>
      <p>
        Product teams rarely ask "did they ever buy?". They ask "did they buy <em>within 20 minutes</em> of their first
        view?", or "within 7 days of signing up?". A step only counts if it happens inside a time limit that starts at the
        user's first event.
      </p>
      <p>
        The recipe has two parts. First, find each user's start time with MIN. Then ask, per user, "is there a buy between the
        start and the start plus the limit?". That yes/no question is <code>EXISTS</code>, the same tool retention uses below.
      </p>
      <Code
        id="timedfunnel"
        file="psql"
        code={`WITH viewers AS (
  SELECT user_id, MIN(ts) AS viewed_at
  FROM events
  WHERE event = 'view'
  GROUP BY user_id
)
SELECT v.user_id, v.viewed_at::time AS viewed_at,
       EXISTS (SELECT 1 FROM events e
               WHERE e.user_id = v.user_id
                 AND e.event = 'buy'
                 AND e.ts >= v.viewed_at
                 AND e.ts <= v.viewed_at + INTERVAL '20 minutes') AS bought_in_20m
FROM viewers v
ORDER BY v.user_id;`}
        output={` user_id | viewed_at | bought_in_20m
---------+-----------+---------------
       1 | 09:00:00  | t
       2 | 09:05:00  | f
       3 | 11:00:00  | f
       4 | 12:00:00  | f`}
        note="Arjun bought at 09:20, exactly 20 minutes after his first view, and <= includes the edge. Chirag bought 25 minutes after his view, which is too late. Bela and Diya never bought."
      />
      <Rows
        title="the 20-minute window per viewer"
        head={["user", "first view", "window ends", "first buy", "inside?"]}
        rows={[["Arjun", "09:00", "09:20", "09:20", "yes"], ["Bela", "09:05", "09:25", null, "no buy"], ["Chirag", "11:00", "11:20", "11:25", "too late"], ["Diya", "12:00", "12:20", null, "no buy"]]}
        hl={[1]}
        note="2 of 4 viewers bought at some point; only 1 of 4 bought inside the window. Report both numbers: the limit changes the story."
      />

      <Deep title="Worked drill (optional): bought again within 7 days?">
      <p>
        This is drill card 4 from the <a href="#/sql/sql50-plan">practice plan</a>: <em>"What fraction of new customers bought
        again within 7 days of their first purchase?"</em> Grain: one number. Sources: <code>orders</code>. It's the same
        recipe, with dates instead of times. "Again" means strictly <em>after</em> the first day, so the range is{" "}
        <code>(first_day, first_day + 7]</code>. Look at the per-customer flags before dividing:
      </p>
      <Code
        id="againflags"
        file="psql"
        code={`WITH firsts AS (
  SELECT customer_id, MIN(ordered_at) AS first_day
  FROM orders
  GROUP BY customer_id
)
SELECT f.customer_id, f.first_day,
       (SELECT MIN(o.ordered_at) FROM orders o
        WHERE o.customer_id = f.customer_id
          AND o.ordered_at > f.first_day) AS next_order,
       EXISTS (SELECT 1 FROM orders o
               WHERE o.customer_id = f.customer_id
                 AND o.ordered_at >  f.first_day
                 AND o.ordered_at <= f.first_day + 7) AS again_7d,
       EXISTS (SELECT 1 FROM orders o
               WHERE o.customer_id = f.customer_id
                 AND o.ordered_at >  f.first_day
                 AND o.ordered_at <= f.first_day + 30) AS again_30d
FROM firsts f
ORDER BY f.customer_id;`}
        output={` customer_id | first_day  | next_order | again_7d | again_30d
-------------+------------+------------+----------+-----------
           1 | 2026-01-05 | 2026-02-03 | f        | t
           2 | 2026-01-20 | 2026-02-25 | f        | f
           3 | 2026-02-03 | 2026-03-10 | f        | f`}
        note="date + 7 is 7 days later in Postgres. Diya has no orders, so she isn't a 'new customer' here and isn't in the denominator."
      />
      <p>
        At 7 days the answer is 0: every second order came 29 or more days later. A zero is a result worth checking, not a
        bug, and the <code>next_order</code> column shows why in one glance. Widen the window to 30 days and only Arjun (29
        days) counts. The final number is the average of a 1/0 flag:
      </p>
      <Code
        id="again30"
        file="psql"
        code={`WITH firsts AS (
  SELECT customer_id, MIN(ordered_at) AS first_day
  FROM orders
  GROUP BY customer_id
)
SELECT ROUND(AVG(CASE WHEN EXISTS (
                   SELECT 1 FROM orders o
                   WHERE o.customer_id = f.customer_id
                     AND o.ordered_at >  f.first_day
                     AND o.ordered_at <= f.first_day + 30)
                 THEN 1.0 ELSE 0 END), 2) AS again_within_30d
FROM firsts f;`}
        output={` again_within_30d
------------------
             0.33`}
      />
        <p>
          <strong>Edge cases interviewers poke at.</strong> <strong>Two orders on the first day.</strong> With <code>&gt; first_day</code>, a second order placed the same day
          does not count as "again". If the business says it should, compare order ids instead of dates (a later id on or
          after the first day). <strong>Timestamps instead of dates.</strong> Write the limit as{" "}
          <code>first_ts + INTERVAL '7 days'</code>; that means 7 × 24 hours from the exact first moment, not "by the end of
          day 7". <strong>Users too new to judge.</strong> A customer who joined 2 days ago hasn't had 7 days yet; real
          dashboards leave them out of the denominator until their window has closed.
        </p>
      </Deep>

      <h3>Retention: do they come back?</h3>
      <p>
        <strong>Day-1 retention</strong> (LC 550): the share of users who logged in again the day after their first login.
      </p>
      <Stepper code="retain" after={<Code id="retain" file="day1_retention.sql" code={RETAIN} output={` day1_retention
----------------
           0.67`} />}>
        <Step line="1-5" caption={<><b>firsts:</b> each user's first login day, from MIN.</>}>
          <Rows head={["user_id", "first_day"]} rows={[[1, "2026-03-01"], [2, "2026-03-01"], [3, "2026-03-02"]]} />
        </Step>
        <Step line="6-9" caption={<><b>Did they come back on first_day + 1?</b> EXISTS asks yes/no per user, so Arjun's duplicate 2 March row can't count twice. Arjun yes, Bela no (her next login is 4 March), Chirag yes.</>}>
          <Rows head={["user_id", "first_day", "next_day", "came_back"]} rows={[[1, "2026-03-01", "2026-03-02", "t"], [2, "2026-03-01", "2026-03-02", "f"], [3, "2026-03-02", "2026-03-03", "t"]]} hl={[1, 3]} />
        </Step>
        <Step line="6-11" caption={<><b>2 of 3 users</b> came back: 0.67. The <code>::numeric</code> stops integer division (2 / 3 = 0).</>}>
          <Rows title="result" head={["day1_retention"]} rows={[["0.67"]]} />
        </Step>
      </Stepper>
      <p>
        A <strong>cohort grid</strong> is retention for every day at once: group users by their first day (their{" "}
        <em>cohort</em>), compute each login's <em>day offset</em> from that first day, and report each offset as a
        percentage of the cohort's size. Each column is a FILTER, so it's pattern #1 on top of pattern #10:
      </p>
      <Stepper code="cohort" after={<Code id="cohort" file="cohort_grid.sql" code={COHORT} output={`   cohort   | users | day1_pct | day2_pct | day3_pct
------------+-------+----------+----------+----------
 2026-03-01 |     2 |       50 |       50 |       50
 2026-03-02 |     1 |      100 |      100 |      100`} />}>
        <Step line={2} caption={<><b>days:</b> one row per user per day. Arjun's duplicate 2 March login goes, 11 rows remain.</>}>
          <Rows head={LOGIN_HEAD} rows={LOGIN_ROWS} dim={[3]} />
        </Step>
        <Step line="4-6" caption={<><b>firsts:</b> each user's cohort is their first day. Arjun and Bela form the 1 March cohort, Chirag the 2 March cohort.</>}>
          <Rows head={["user_id", "cohort"]} rows={[[1, "2026-03-01"], [2, "2026-03-01"], [3, "2026-03-02"]]} />
        </Step>
        <Step line="8-10" caption={<><b>offsets:</b> join each login to its user's cohort; <code>login_date - cohort</code> is an integer number of days. Offset 0 is the first day itself, so every user appears at least once.</>}>
          <Rows head={["cohort", "user_id", "login_date", "day_offset"]} rows={[["2026-03-01", 1, "2026-03-01", 0], ["2026-03-01", 1, "2026-03-02", 1], ["2026-03-01", 1, "2026-03-03", 2], ["2026-03-01", 1, "2026-03-05", 4], ["2026-03-01", 1, "2026-03-06", 5], ["2026-03-01", 2, "2026-03-01", 0], ["2026-03-01", 2, "2026-03-04", 3], ["2026-03-02", 3, "2026-03-02", 0], ["2026-03-02", 3, "2026-03-03", 1], ["2026-03-02", 3, "2026-03-04", 2], ["2026-03-02", 3, "2026-03-05", 3]]} hl={[2, 3, 7, 9, 10, 11]} />
        </Step>
        <Step line="12-14,16,18,20-21" caption={<><b>GROUP BY cohort</b>, one FILTER per offset: how many distinct users were active on day 1, 2, 3. <code>users</code> counts everyone with an offset-0 row: the cohort size.</>}>
          <Rows title="counts" head={["cohort", "users", "day1", "day2", "day3"]} rows={[["2026-03-01", 2, 1, 1, 1], ["2026-03-02", 1, 1, 1, 1]]} />
        </Step>
        <Step line="14-19" caption={<><b>Divide each cell by its own cohort's size.</b> 1 of 2 is 50%, 1 of 1 is 100%. That's the grid analysts read diagonally: does each new cohort keep users better than the last?</>}>
          <Rows title="cohort grid (% of cohort)" head={["cohort", "users", "day1_pct", "day2_pct", "day3_pct"]} rows={[["2026-03-01", 2, 50, 50, 50], ["2026-03-02", 1, 100, 100, 100]]} />
        </Step>
      </Stepper>
      <Callout kind="trap" title="Trap: the wrong denominator">
        <p>Divide by all users instead of the cohort's size and every cohort looks the same and too small:</p>
        <Code
          id="cohortwrong"
          file="psql"
          code={`WITH days AS (
  SELECT DISTINCT user_id, login_date FROM logins
), firsts AS (
  SELECT user_id, MIN(login_date) AS cohort
  FROM days
  GROUP BY user_id
)
SELECT f.cohort,
       ROUND(100.0 * COUNT(DISTINCT d.user_id) FILTER (WHERE d.login_date - f.cohort = 1)
             / (SELECT COUNT(*) FROM firsts)) AS day1_pct
FROM firsts f
JOIN days d ON d.user_id = f.user_id
GROUP BY f.cohort
ORDER BY f.cohort;`}
          output={`   cohort   | day1_pct
------------+----------
 2026-03-01 |       33
 2026-03-02 |       33`}
          note="Real day-1 retention is 50% and 100%. Dividing by all 3 users mixes the cohorts back together."
        />
      </Callout>

      {/* ---------------- #7b ---------------- */}
      <h2>#7b · Rolling distinct users (optional)</h2>
      <p>
        The most common product metric is "how many <em>different</em> people used the app?". It is one more step than the
        lesson needs, so the whole pattern is folded below. Open it when a role mentions product analytics or dashboards.
      </p>
      <Deep title="#7b · Rolling distinct users: DAU, WAU, MAU">
      <p>
        <strong>DAU</strong> (daily active users) counts distinct users per day. <strong>WAU</strong> and{" "}
        <strong>MAU</strong> do the same over a rolling 7 and 30 days: for each day, the distinct users active on that day or
        the days just before it. Our logins cover 6 days, so we use a 3-day window; WAU and MAU only change the number.
      </p>
      <p>
        Two words first. A <strong>date spine</strong> is a table with exactly one row per day, made with{" "}
        <code>generate_series</code> (taught in <a href="#/sql/ctes">CTEs and recursive queries</a>), so days with no logins
        still get a row. A <strong>range join</strong> is a join whose ON is a range test (<code>&gt;</code>,{" "}
        <code>&lt;=</code>) instead of an equality, so one day can match many logins.
      </p>
      <Card
        n="7b"
        name="Rolling distinct users"
        signals={<>"DAU", "WAU", "MAU", "active users in the last 7 days", "unique visitors per rolling week".</>}
        idea={<>Make one row per day (a <em>date spine</em>), LEFT JOIN every event whose date falls inside that day's window, then COUNT(DISTINCT user) per day.</>}
        template={`WITH days AS (
  SELECT d::date AS day
  FROM generate_series(DATE 'start', DATE 'end', INTERVAL '1 day') AS d
)
SELECT d.day, COUNT(DISTINCT e.user_id) AS active_7d
FROM days d
LEFT JOIN logins e
       ON e.login_date >  d.day - 7      -- the 7 days ending on d.day
      AND e.login_date <= d.day
GROUP BY d.day
ORDER BY d.day;`}
        trap={<>Adding up daily DAU counts a user once per day they were active. And <code>COUNT(DISTINCT …) OVER (…)</code> is an error in Postgres.</>}
        lc={<>LC 1141 (DAU per day); then a rolling 7-day count on <code>logins</code>.</>}
      />
      <p>
        DAU on its own is a plain GROUP BY. The duplicate 2 March login doesn't matter, because COUNT(DISTINCT) counts Arjun
        once:
      </p>
      <Code
        id="dau"
        file="psql"
        code={`SELECT login_date, COUNT(DISTINCT user_id) AS dau
FROM logins
GROUP BY login_date
ORDER BY login_date;`}
        output={` login_date | dau
------------+-----
 2026-03-01 |   2
 2026-03-02 |   2
 2026-03-03 |   2
 2026-03-04 |   2
 2026-03-05 |   2
 2026-03-06 |   1`}
      />
      <p>
        For the rolling version, the natural first try is a window frame of 3 days, exactly like the moving average in #7.
        Predict whether it runs:
      </p>
      <Code
        id="distinctover"
        file="psql"
        code={`SELECT login_date,
       COUNT(DISTINCT user_id) OVER (ORDER BY login_date
         RANGE BETWEEN INTERVAL '2 days' PRECEDING AND CURRENT ROW) AS active_3d
FROM logins;`}
        output={`ERROR:  DISTINCT is not implemented for window functions
LINE 2:        COUNT(DISTINCT user_id) OVER (ORDER BY login_date
               ^`}
        outputKind="compile"
      />
      <p>
        Postgres refuses: <code>COUNT(DISTINCT …)</code> can't be used as a window function. Two ways out look tempting;
        only the second is right.
      </p>
      <Compare>
        <Side kind="bad" title="Summing DAU: counts people twice">
          <Code
            id="sumdau"
            file="psql"
            code={`WITH daily AS (
  SELECT login_date, COUNT(DISTINCT user_id) AS dau
  FROM logins
  GROUP BY login_date
)
SELECT login_date, dau,
       SUM(dau) OVER (ORDER BY login_date
                      RANGE BETWEEN INTERVAL '2 days' PRECEDING
                                AND CURRENT ROW) AS summed_3d
FROM daily
ORDER BY login_date;`}
            output={` login_date | dau | summed_3d
------------+-----+-----------
 2026-03-01 |   2 |         2
 2026-03-02 |   2 |         4
 2026-03-03 |   2 |         6
 2026-03-04 |   2 |         6
 2026-03-05 |   2 |         6
 2026-03-06 |   1 |         5`}
            note="6 'active users' on 3 March, but the shop only has 3 customers who ever log in. Arjun logged in on 1, 2 and 3 March, so he is counted three times."
          />
        </Side>
        <Side kind="good" title="Date spine + range join">
          <Code
            id="spine"
            file="psql"
            code={`WITH days AS (
  SELECT d::date AS day
  FROM generate_series(DATE '2026-03-01', DATE '2026-03-06',
                       INTERVAL '1 day') AS d
)
SELECT d.day,
       COUNT(DISTINCT l.user_id) FILTER (WHERE l.login_date = d.day) AS dau,
       COUNT(DISTINCT l.user_id) AS active_3d
FROM days d
LEFT JOIN logins l
       ON l.login_date >  d.day - 3
      AND l.login_date <= d.day
GROUP BY d.day
ORDER BY d.day;`}
            output={`    day     | dau | active_3d
------------+-----+-----------
 2026-03-01 |   2 |         2
 2026-03-02 |   2 |         3
 2026-03-03 |   2 |         3
 2026-03-04 |   2 |         3
 2026-03-05 |   2 |         3
 2026-03-06 |   1 |         3`}
            note="Each day is joined to every login in its own 3-day window, so COUNT(DISTINCT) sees the whole window at once."
          />
        </Side>
      </Compare>
      <p>
        The spine gives one row per day, and the range join hands each day every login in its window. Here is what the join
        hands to the GROUP BY for 3 March:
      </p>
      <Rows
        title="logins joined to 3 March (window: 1, 2, 3 March)"
        head={["day", "user_id", "login_date"]}
        rows={[["2026-03-03", 1, "2026-03-01"], ["2026-03-03", 1, "2026-03-02"], ["2026-03-03", 1, "2026-03-02"], ["2026-03-03", 1, "2026-03-03"], ["2026-03-03", 2, "2026-03-01"], ["2026-03-03", 3, "2026-03-02"], ["2026-03-03", 3, "2026-03-03"]]}
        note="7 joined rows, 3 different user_ids: active_3d = 3. COUNT(DISTINCT) is what removes Arjun's repeats."
      />
      <Flow
        caption={<>The shape of the query. The spine fixes one output row per day; the range join copies each login into every window that contains it.</>}
        chart={`flowchart LR
  S["date spine<br/>6 days"] --> J["LEFT JOIN logins<br/>login_date in (day - 3, day]"]
  L["logins<br/>12 rows"] --> J
  J --> G["GROUP BY day<br/>COUNT(DISTINCT user_id)"]
  G --> R["active_3d<br/>2, 3, 3, 3, 3, 3"]`}
      />
        <p>
          <strong>Cost on real data, and the MySQL version.</strong> Each login is copied into up to 3 windows here, and into 30 for MAU, so the join can get large. On big tables,
          first reduce to one row per (user, day), as the duplicate-free <code>days</code> CTE in #8 does, and keep an index
          on the date column so each day's range is a quick index scan. MySQL 8 has no <code>generate_series</code>; build the
          spine with a recursive CTE (per the MySQL 8 manual, <code>WITH RECURSIVE</code> is supported) and write the range
          as <code>l.login_date &gt; d.day - INTERVAL 3 DAY</code>.
        </p>
      <Exercise
        title="Try it (optional) · #7b active users over 2 days"
        hint={<>Build the 6 days with generate_series, then LEFT JOIN logins whose date is in (day − 2, day].</>}
        solution={
          <Code
            id="ex-s3b"
            file="psql"
            code={`WITH days AS (
  SELECT d::date AS day
  FROM generate_series(DATE '2026-03-01', DATE '2026-03-06',
                       INTERVAL '1 day') AS d
)
SELECT d.day, COUNT(DISTINCT l.user_id) AS active_2d
FROM days d
LEFT JOIN logins l
       ON l.login_date >  d.day - 2
      AND l.login_date <= d.day
GROUP BY d.day
ORDER BY d.day;`}
            output={`    day     | active_2d
------------+-----------
 2026-03-01 |         2
 2026-03-02 |         3
 2026-03-03 |         2
 2026-03-04 |         3
 2026-03-05 |         3
 2026-03-06 |         2`}
            note="On 3 March only Arjun and Chirag logged in on 2 or 3 March; Bela's logins are on 1 and 4 March."
          />
        }
      >
        <p>
          For each day from 1 to 6 March, count the different users who logged in that day <em>or the day before</em>.
        </p>
      </Exercise>
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Sessions without PARTITION BY" tag="#9" code={`WITH gaps AS (
  SELECT user_id, ts,
         ts - LAG(ts) OVER (ORDER BY ts) AS gap
  FROM events
)
SELECT COUNT(*) FILTER (WHERE gap IS NULL
                           OR gap > INTERVAL '30 minutes') AS sessions
FROM gaps;`} output={` sessions
----------
        2`}>
        <p>
          2 instead of 6. Without <code>PARTITION BY user_id</code>, Arjun's 09:00 click is followed by Bela's 09:05 click,
          and so on: the clicks of all four customers interleave into almost no gaps.
        </p>
      </Trap>
      <Trap n={2} title="Retention with a LEFT JOIN" tag="#10" code={`WITH firsts AS (
  SELECT user_id, MIN(login_date) AS first_day
  FROM logins
  GROUP BY user_id
)
SELECT ROUND(COUNT(l.user_id)::numeric / COUNT(*), 2) AS day1_retention
FROM firsts f
LEFT JOIN logins l ON l.user_id = f.user_id
                  AND l.login_date = f.first_day + 1;`} output={` day1_retention
----------------
           0.75`}>
        <p>
          0.75, not 0.67. Arjun's two 2 March rows both match, so the join has 4 rows (3 retained matches) instead of 3. LC
          550's data has no duplicate days, so this passes there and fails in production. EXISTS or a deduplicated subquery
          fixes it.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="mid" q="Sessionize a click stream with a 30-minute timeout.">
        <p>
          <strong>Definition:</strong> a session is a run of a user's events where no gap exceeds 30 minutes.{" "}
          <strong>Mechanism:</strong> LAG(ts) per user → gap; flag = 1 if gap is NULL or &gt; 30 min; running SUM of flags per
          user = session number; GROUP BY (user, session) for start, end, count. <strong>Trade-off:</strong> one pass over
          sorted data, but a session that spans midnight or a partition boundary needs the full history; streaming systems
          (Flink, Spark) offer session windows natively. <strong>Example:</strong> our 12 events become 6 sessions; Bela's
          45-minute pause splits her morning in two.
        </p>
      </QA>
      <QA level="adv" q="Compute day-1 retention (LC 550) and explain where it can break.">
        <p>
          <strong>Definition:</strong> the fraction of users with a login on the day after their first login.{" "}
          <strong>Mechanism:</strong> MIN(login_date) per user, then EXISTS a login at <code>first_day + 1</code>, then count
          and divide as numeric. <strong>Trade-off:</strong> EXISTS is immune to duplicate rows; a LEFT JOIN counts duplicates
          and overstates retention; INNER JOIN loses the denominator. <strong>Example:</strong> 0.67 on our logins with EXISTS,
          0.75 with the naive LEFT JOIN because of Arjun's double login.
        </p>
      </QA>

      <Callout kind="do" title="Practice (round 3 of the SQL 50 plan, second half)">
        <p>
          <strong>Optional extra</strong> (not needed to finish this lesson): the LeetCode problems, videos and articles. The
          LeetCode ones are round 3 of the <a href="#/sql/sql50-plan">SQL 50 plan</a>, and their time is counted there.{" "}
          <strong>#9:</strong> rebuild the sessions query from a blank page with a 20-minute timeout and predict the new
          session count first. <strong>#10:</strong> LC 550, 1174, 1070. <strong>#7b (if you opened it):</strong> LC 1141 (daily
          active users) is the easy cousin; then compute a 7-day active-user count on <code>logins</code>. Re-watch the sessionization, funnel
          and retention parts of Darshil Parmar's video and check each against your own pattern cards.
        </p>
      </Callout>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · #9 sessions with a 12-minute timeout"
        hint={<>You don't need the running SUM to <em>count</em> sessions: every flag of 1 starts one. COUNT the rows whose gap is NULL or over 12 minutes.</>}
        solution={
          <Code
            id="ex-s1"
            file="psql"
            code={`WITH gaps AS (
  SELECT user_id, ts,
         ts - LAG(ts) OVER (PARTITION BY user_id ORDER BY ts, id) AS gap
  FROM events
)
SELECT user_id,
       COUNT(*) FILTER (WHERE gap IS NULL
                           OR gap > INTERVAL '12 minutes') AS sessions
FROM gaps
GROUP BY user_id
ORDER BY user_id;`}
            output={` user_id | sessions
---------+----------
       1 |        2
       2 |        2
       3 |        2
       4 |        1`}
            note="7 sessions instead of 6: Chirag's 15-minute pause between view and cart now splits his visit."
          />
        }
      >
        <p>
          Change the timeout to 12 minutes. Predict first: whose visits split? Then write a query that returns the number of
          sessions per user.
        </p>
      </Exercise>
      <Exercise
        title="Write it · #10 carted within 15 minutes of the first view"
        hint={<>Same shape as the 20-minute funnel: first view per user, then EXISTS a cart in [viewed_at, viewed_at + 15 minutes].</>}
        solution={
          <Code
            id="ex-s2"
            file="psql"
            code={`WITH viewers AS (
  SELECT user_id, MIN(ts) AS viewed_at
  FROM events
  WHERE event = 'view'
  GROUP BY user_id
)
SELECT COUNT(*) AS viewers,
       COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM events e
         WHERE e.user_id = v.user_id
           AND e.event = 'cart'
           AND e.ts >= v.viewed_at
           AND e.ts <= v.viewed_at + INTERVAL '15 minutes')) AS carted_in_15m
FROM viewers v;`}
            output={` viewers | carted_in_15m
---------+---------------
       4 |             2`}
            note="Arjun (10 minutes) and Chirag (exactly 15, and <= includes it) qualify. Bela's cart came 55 minutes after her first view."
          />
        }
      >
        <p>Of the 4 viewers, how many added something to the cart within 15 minutes of their first view?</p>
      </Exercise>
      <Exercise
        title="Write it · #10 day-4 retention"
        hint={<>Copy the day-1 retention query and change one number: <code>first_day + 4</code>. Check each user by hand first.</>}
        solution={
          <Code
            id="ex-s3"
            file="psql"
            code={`WITH firsts AS (
  SELECT user_id, MIN(login_date) AS first_day
  FROM logins
  GROUP BY user_id
)
SELECT ROUND(AVG(CASE WHEN EXISTS (SELECT 1 FROM logins l
                                   WHERE l.user_id = f.user_id
                                     AND l.login_date = f.first_day + 4)
                      THEN 1.0 ELSE 0 END), 2) AS day4_retention
FROM firsts f;`}
            output={` day4_retention
----------------
           0.33`}
            note="Arjun (first 1 March) logged in on 5 March: yes. Bela (1 March) did not log in on 5 March, and Chirag (2 March) did not on 6 March. 1 of 3 = 0.33."
          />
        }
      >
        <p>
          What share of users logged in exactly 4 days after their first login? Predict each user's yes/no from the logins
          table before you run it.
        </p>
      </Exercise>

      <Recap
        items={[
          <>Sessions: flag gaps over the timeout with LAG, number them with a running SUM, always PARTITION BY user and break ties with id.</>,
          <>First event: MIN, then join back. Funnel: COUNT(DISTINCT user) FILTER per step, strict order via MIN(ts) per step. Retention: EXISTS at first day + k. Cohort grid: day_offset = day − cohort, each cell ÷ that cohort's size.</>,
          <>Time-limited funnel: first event per user, then EXISTS the next step inside [start, start + N]; check a zero before you trust it.</>,
          <>Optional #7b, rolling distinct users: COUNT(DISTINCT) can't be a window function in Postgres. Build a date spine, LEFT JOIN the events inside each day's range, COUNT(DISTINCT user) per day.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You sessionize <code>events</code> into 6 sessions without looking, and say why PARTITION BY and the id tie-breaker matter.</>,
          <>You write the strict funnel (4 → 3 → 2, 75.0% and 66.7%) and the cohort grid (50/50/50, 100/100/100) from a blank page.</>,
          <>You write the 20-minute time-limited funnel and explain why only Arjun counts and Chirag is too late.</>,
          <>You predicted both "Predict the output" answers (2 sessions, 0.75) before revealing them, and can say what each query got wrong.</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 4 · Shaping patterns (#1, #11–#15)                           */
/* ================================================================== */

const PIVOT = `SELECT c.name,
       SUM(CASE WHEN date_trunc('month', o.ordered_at) = '2026-01-01' THEN o.amount END) AS jan,
       SUM(CASE WHEN date_trunc('month', o.ordered_at) = '2026-02-01' THEN o.amount END) AS feb,
       SUM(CASE WHEN date_trunc('month', o.ordered_at) = '2026-03-01' THEN o.amount END) AS mar,
       SUM(CASE WHEN date_trunc('month', o.ordered_at) = '2026-04-01' THEN o.amount END) AS apr,
       SUM(o.amount) AS total
FROM customers c
JOIN orders o ON o.customer_id = c.id
GROUP BY c.name
ORDER BY c.name;`;

const LC262 = `SELECT t.day,
       COUNT(*) AS trips,
       ROUND(AVG(CASE WHEN t.status <> 'completed' THEN 1.0 ELSE 0 END), 2)
         AS cancel_rate
FROM trips t
JOIN cab_users c ON c.id = t.client_id AND NOT c.banned
JOIN cab_users d ON d.id = t.driver_id AND NOT d.banned
GROUP BY t.day
ORDER BY t.day;`;

const TRIP_JOIN: (string | number)[][] = [
  [1, "2026-03-01", "Ira", "f", "Om", "f", "completed"],
  [2, "2026-03-01", "Jai", "t", "Pia", "f", "cancelled_by_driver"],
  [3, "2026-03-01", "Kiran", "f", "Raj", "t", "completed"],
  [4, "2026-03-01", "Kiran", "f", "Om", "f", "cancelled_by_client"],
  [5, "2026-03-02", "Ira", "f", "Pia", "f", "completed"],
  [6, "2026-03-02", "Kiran", "f", "Pia", "f", "cancelled_by_driver"],
  [7, "2026-03-02", "Ira", "f", "Om", "f", "completed"],
  [8, "2026-03-02", "Jai", "t", "Om", "f", "completed"],
];

const FILL = `SELECT c.name, m.month::date AS month,
       COUNT(o.id)               AS orders,
       COALESCE(SUM(o.amount), 0) AS revenue
FROM customers c
CROSS JOIN generate_series(date '2026-01-01', date '2026-04-01',
                           interval '1 month') AS m(month)
LEFT JOIN orders o ON o.customer_id = c.id
                  AND o.ordered_at >= m.month
                  AND o.ordered_at <  m.month + interval '1 month'
GROUP BY c.name, m.month
ORDER BY c.name, m.month;`;

const FILL_OUT = `  name  |   month    | orders | revenue
--------+------------+--------+---------
 Arjun  | 2026-01-01 |      1 |     400
 Arjun  | 2026-02-01 |      1 |     500
 Arjun  | 2026-03-01 |      0 |       0
 Arjun  | 2026-04-01 |      1 |     800
 Bela   | 2026-01-01 |      1 |     600
 Bela   | 2026-02-01 |      1 |     300
 Bela   | 2026-03-01 |      0 |       0
 Bela   | 2026-04-01 |      1 |    1000
 Chirag | 2026-01-01 |      0 |       0
 Chirag | 2026-02-01 |      1 |     700
 Chirag | 2026-03-01 |      1 |    1200
 Chirag | 2026-04-01 |      0 |       0
 Diya   | 2026-01-01 |      0 |       0
 Diya   | 2026-02-01 |      0 |       0
 Diya   | 2026-03-01 |      0 |       0
 Diya   | 2026-04-01 |      0 |       0`;

const DIV = `SELECT c.name
FROM events e
JOIN customers c ON c.id = e.user_id
GROUP BY c.name
HAVING COUNT(DISTINCT e.event) = (SELECT COUNT(DISTINCT event) FROM events)
ORDER BY c.name;`;

const TREE = `WITH RECURSIVE chart AS (
  SELECT id, name, 0 AS depth, name AS path
  FROM employees
  WHERE manager_id IS NULL
  UNION ALL
  SELECT e.id, e.name, c.depth + 1, c.path || ' > ' || e.name
  FROM employees e
  JOIN chart c ON e.manager_id = c.id
)
SELECT name, depth, path
FROM chart
ORDER BY path;`;

const MEDIAN = `WITH s AS (
  SELECT salary,
         ROW_NUMBER() OVER (ORDER BY salary) AS rn,
         COUNT(*)     OVER ()                AS n
  FROM employees
  WHERE salary IS NOT NULL
)
SELECT ROUND(AVG(salary), 1) AS median
FROM s
WHERE rn IN ((n + 1) / 2, (n + 2) / 2);`;

const OVERLAP = `SELECT a.room, a.title AS meeting, b.title AS clashes_with
FROM meetings a
JOIN meetings b ON a.room = b.room
               AND a.id < b.id
               AND a.starts < b.ends
               AND b.starts < a.ends
ORDER BY a.room, a.id, b.id;`;

const PAIRS: (string | number)[][] = [
  [1, 2, "Ganga", "09:00", "09:30", "09:15", "10:00", "t", "t"],
  [1, 3, "Ganga", "09:00", "09:30", "10:00", "11:00", "t", "f"],
  [1, 4, "Ganga", "09:00", "09:30", "10:30", "11:30", "t", "f"],
  [2, 3, "Ganga", "09:15", "10:00", "10:00", "11:00", "t", "f"],
  [2, 4, "Ganga", "09:15", "10:00", "10:30", "11:30", "t", "f"],
  [3, 4, "Ganga", "10:00", "11:00", "10:30", "11:30", "t", "t"],
  [5, 6, "Yamuna", "09:00", "09:30", "09:30", "10:00", "t", "f"],
  [5, 7, "Yamuna", "09:00", "09:30", "08:30", "11:00", "t", "t"],
  [6, 7, "Yamuna", "09:30", "10:00", "08:30", "11:00", "t", "t"],
];

const MERGE = `WITH ordered AS (
  SELECT id, room, starts, ends,
         MAX(ends) OVER (PARTITION BY room ORDER BY starts, id
                         ROWS BETWEEN UNBOUNDED PRECEDING
                                  AND 1 PRECEDING) AS busy_until
  FROM meetings
), flagged AS (
  SELECT *,
         CASE WHEN busy_until IS NULL OR starts >= busy_until
              THEN 1 ELSE 0 END AS new_block
  FROM ordered
), numbered AS (
  SELECT *,
         SUM(new_block) OVER (PARTITION BY room
                              ORDER BY starts, id) AS block
  FROM flagged
)
SELECT room, block,
       MIN(starts)::time AS busy_from,
       MAX(ends)::time   AS busy_to,
       COUNT(*)          AS meetings
FROM numbered
GROUP BY room, block
ORDER BY room, block;`;

// [room, title, starts, ends, busy_until, new_block, block]: real output of the first three CTEs.
const MERGE_ROWS: (string | number | null)[][] = [
  ["Ganga", "standup", "09:00", "09:30", null, 1, 1],
  ["Ganga", "design review", "09:15", "10:00", "09:30", 0, 1],
  ["Ganga", "interview", "10:00", "11:00", "10:00", 1, 2],
  ["Ganga", "lunch talk", "10:30", "11:30", "11:00", 0, 2],
  ["Yamuna", "all hands", "08:30", "11:00", null, 1, 1],
  ["Yamuna", "standup", "09:00", "09:30", "11:00", 0, 1],
  ["Yamuna", "one-on-one", "09:30", "10:00", "11:00", 0, 1],
];

// x position of a time on the meeting timeline: 08:30 → 100, 3 px per minute.
const X = (hhmm: string) => 100 + 3 * (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) - 510);

function MeetingTimeline() {
  const lanes: [string, string, string, number, "blue" | "green"][] = [
    ["standup", "09:00", "09:30", 34, "blue"],
    ["interview", "10:00", "11:00", 34, "blue"],
    ["design review", "09:15", "10:00", 76, "blue"],
    ["lunch talk", "10:30", "11:30", 76, "blue"],
    ["standup", "09:00", "09:30", 140, "green"],
    ["one-on-one", "09:30", "10:00", 140, "green"],
    ["all hands", "08:30", "11:00", 182, "green"],
  ];
  return (
    <Figure caption={<>The meetings table as a timeline. Ganga has two clashes (standup / design review, interview / lunch talk). Yamuna's all-hands swallows both other meetings. The dashed lines mark meetings that only <em>touch</em> (one ends at 10:00 or 09:30 exactly when the next starts), which is not a clash.</>}>
      <Svg w={680} h={262} label="Meeting rooms timeline from 08:30 to 11:30">
        <T x={45} y={80} kind="t">Ganga</T>
        <T x={45} y={186} kind="t">Yamuna</T>
        <Arrow from={[20, 126]} to={[660, 126]} head="none" />
        {lanes.map(([title, s, e, y, tone], i) => (
          <Box key={i} x={X(s)} y={y} w={X(e) - X(s)} h={34} tone={tone} title={title} />
        ))}
        <Arrow from={[X("10:00"), 26]} to={[X("10:00"), 116]} head="none" dashed />
        <T x={X("10:00")} y={20} kind="sm">10:00 touch, not overlap</T>
        <Arrow from={[X("09:30"), 132]} to={[X("09:30"), 222]} head="none" dashed />
        {["08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30"].map((t) => (
          <T key={t} x={X(t)} y={250} kind="sm">
            {t}
          </T>
        ))}
      </Svg>
    </Figure>
  );
}

function ShapeBody() {
  return (
    <>
      <Scenario
        title="Reports for finance, HR and the office manager"
        cast={[
          ["orders + customers", "finance wants a customer × month grid, zeros included, Diya too"],
          ["events", "marketing wants users who did every step, and viewers who never bought"],
          ["trips + cab_users", "a tiny LC 262: cancellation rate per day, banned riders and drivers excluded"],
        ]}
      >
        <p>
          The answers in this lesson have a different <strong>shape</strong> from the tables: months become columns, missing
          combinations become zero rows, and a whole set has to be matched. Three patterns (#1, #11, #12), three reports.
          Trees, medians and time intervals follow in <a href="#/sql/patterns-shape-2">Shaping patterns II</a>.
        </p>
      </Scenario>
      <ShopSetup />

      {/* ---------------- #1 ---------------- */}
      <h2>#1 · Conditional aggregation and pivot</h2>
      <Card
        n={1}
        name="Conditional aggregation / pivot"
        signals={<>"one column per…", "pivot", "cross-tab", "count of X and count of Y in one row", "rate", "percentage of", "approved vs total".</>}
        idea={<>One GROUP BY, many aggregates; each aggregate only looks at the rows its own CASE (or FILTER) lets through.</>}
        template={`SELECT grp,
       COUNT(*)                                  AS total,
       COUNT(*) FILTER (WHERE status = 'ok')     AS ok_count,
       SUM(CASE WHEN status = 'ok' THEN amt END) AS ok_amount,
       ROUND(AVG(CASE WHEN status = 'ok' THEN 1.0 ELSE 0 END), 2) AS ok_rate
FROM t
GROUP BY grp;`}
        trap={<><code>COUNT(CASE WHEN … THEN 1 ELSE 0 END)</code> counts every row, because 0 is not NULL. COUNT the CASE without ELSE, or SUM it with ELSE 0.</>}
        lc={<>LC 1193, 1934, 1211, 262.</>}
      />
      <p>Finance wants one row per customer and one column per month:</p>
      <Stepper code="pivot" after={<Code id="pivot" file="pivot.sql" code={PIVOT} output={`  name  | jan | feb | mar  | apr  | total
--------+-----+-----+------+------+-------
 Arjun  | 400 | 500 |      |  800 |  1700
 Bela   | 600 | 300 |      | 1000 |  1900
 Chirag |     | 700 | 1200 |      |  1900`} />}>
        <Step line="7-8" caption={<><b>Join</b> customers to orders: 8 rows, one per order. Diya has no orders, so the inner join drops her (pattern #11 brings her back).</>}>
          <Rows head={["name", "ordered_at", "amount"]} rows={[["Arjun", "2026-01-05", 400], ["Arjun", "2026-02-03", 500], ["Arjun", "2026-04-02", 800], ["Bela", "2026-01-20", 600], ["Bela", "2026-02-25", 300], ["Bela", "2026-04-15", 1000], ["Chirag", "2026-02-03", 700], ["Chirag", "2026-03-10", 1200]]} />
        </Step>
        <Step line="2-5" caption={<><b>One CASE per future column</b>, evaluated on every row. <code>date_trunc('month', o.ordered_at)</code> rounds the date down to the 1st of its month, so 3 Feb 2026 becomes 2026-02-01. A row's amount lands in the column of its month; every other column gets NULL (no ELSE). Compare the whole month <em>with its year</em>: testing only the month number (<code>EXTRACT(MONTH …) = 1</code>) would add January 2025 and January 2026 into one column as soon as the data spans two years.</>}>
          <Rows head={["name", "amount", "jan", "feb", "mar", "apr"]} rows={[["Arjun", 400, 400, null, null, null], ["Arjun", 500, null, 500, null, null], ["Arjun", 800, null, null, null, 800], ["Bela", 600, 600, null, null, null], ["Bela", 300, null, 300, null, null], ["Bela", 1000, null, null, null, 1000], ["Chirag", 700, null, 700, null, null], ["Chirag", 1200, null, null, 1200, null]]} />
        </Step>
        <Step line="9" caption={<><b>GROUP BY name</b> collapses each customer's rows; SUM adds each column, ignoring NULLs. A column with only NULLs stays NULL: nobody ordered in March except Chirag.</>}>
          <Rows title="result" head={["name", "jan", "feb", "mar", "apr", "total"]} rows={[["Arjun", 400, 500, null, 800, 1700], ["Bela", 600, 300, null, 1000, 1900], ["Chirag", null, 700, 1200, null, 1900]]} />
        </Step>
      </Stepper>
      <p>
        Postgres's <code>FILTER</code> clause (first met in <a href="#/sql/group-by">GROUP BY &amp; HAVING</a>) says the
        same thing more cleanly. Here is LC 1193's shape on our orders: per month, all orders and the "big" ones (700 or
        more):
      </p>
      <Code
        id="filter"
        file="psql"
        code={`SELECT to_char(ordered_at, 'YYYY-MM') AS month,
       COUNT(*)                                  AS orders,
       SUM(amount)                               AS revenue,
       COUNT(*) FILTER (WHERE amount >= 700)     AS big_orders,
       COALESCE(SUM(amount) FILTER (WHERE amount >= 700), 0) AS big_revenue
FROM orders
GROUP BY 1
ORDER BY 1;`}
        output={`  month  | orders | revenue | big_orders | big_revenue
---------+--------+---------+------------+-------------
 2026-01 |      2 |    1000 |          0 |           0
 2026-02 |      3 |    1500 |          1 |         700
 2026-03 |      1 |    1200 |          1 |        1200
 2026-04 |      2 |    1800 |          2 |        1800`}
        note="to_char(ordered_at, 'YYYY-MM') formats the date as text like 2026-02; GROUP BY 1 and ORDER BY 1 mean 'the first SELECT column'. COUNT … FILTER gives 0 for an empty group; SUM … FILTER gives NULL, hence the COALESCE. MySQL has no FILTER (per the MySQL 8 manual): write SUM(CASE WHEN … THEN 1 ELSE 0 END)."
      />
      <p>
        A <strong>rate</strong> is the average of a 1/0 flag (LC 1934, 1211): the average of 1, 0, 0 is 1/3, exactly the
        share of rows that are 1. Share of senior people (salary ≥ 100000) per department, departments with nobody included:
      </p>
      <Code
        id="rate"
        file="psql"
        code={`SELECT d.name AS department,
       COUNT(e.id) AS people,
       ROUND(AVG(CASE WHEN e.salary >= 100000 THEN 1.0 ELSE 0 END), 2)
         AS senior_rate
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
GROUP BY d.id, d.name
ORDER BY d.id;`}
        output={` department  | people | senior_rate
-------------+--------+-------------
 Engineering |      3 |        1.00
 Sales       |      2 |        0.00
 HR          |      1 |        0.00
 Legal       |      0 |        0.00`}
        note="Legal's LEFT JOIN row is all NULL, the CASE turns it into 0, so the rate is 0.00. LC 1934 wants exactly that (0 for users with no requests); if your report wants NULL for 'no data', drop the ELSE and use COUNT(e.id) to spot empty groups."
      />

      <h3>The hard one in this shape: LC 262</h3>
      <p>
        LC 262 (Trips and Users) is rated Hard, but it is pattern #1 plus one extra join. Cancellation rate per day, counting
        only trips where <em>neither</em> the client nor the driver is banned. A tiny version:
      </p>
      <Compare>
        <Side title="cab_users">
          <Rows head={CAB_HEAD} rows={CAB_ROWS} hl={[2, 6]} note="Jai (client) and Raj (driver) are banned." />
        </Side>
        <Side title="trips">
          <Rows head={TRIP_HEAD} rows={TRIP_ROWS} />
        </Side>
      </Compare>
      <Stepper code="lc262" after={<Code id="lc262" file="cancel_rate.sql" code={LC262} output={`    day     | trips | cancel_rate
------------+-------+-------------
 2026-03-01 |     2 |        0.50
 2026-03-02 |     3 |        0.33`} />}>
        <Step line="5-7" caption={<><b>Join cab_users twice</b>, under two aliases: <code>c</code> is the trip's client, <code>d</code> its driver. Each trip now carries both people's banned flag.</>}>
          <Rows head={["id", "day", "client", "c_banned", "driver", "d_banned", "status"]} rows={TRIP_JOIN} />
        </Step>
        <Step line="6-7" caption={<><b>NOT banned on both sides.</b> Trips 2 and 8 go (client Jai), trip 3 goes (driver Raj). 5 trips remain: 2 on 1 March, 3 on 2 March.</>}>
          <Rows head={["id", "day", "client", "c_banned", "driver", "d_banned", "status"]} rows={TRIP_JOIN} dim={[2, 3, 8]} />
        </Step>
        <Step line="3" caption={<><b>Flag each trip:</b> 1.0 if it wasn't completed (cancelled by either side), else 0.</>}>
          <Rows head={["id", "day", "status", "cancelled"]} rows={[[1, "2026-03-01", "completed", 0], [4, "2026-03-01", "cancelled_by_client", 1], [5, "2026-03-02", "completed", 0], [6, "2026-03-02", "cancelled_by_driver", 1], [7, "2026-03-02", "completed", 0]]} hl={[2, 4]} />
        </Step>
        <Step line="1-4,8" caption={<><b>AVG of the flag per day</b> is the rate: 1 of 2 = 0.50, 1 of 3 = 0.33.</>}>
          <Rows title="result" head={["day", "trips", "cancel_rate"]} rows={[["2026-03-01", 2, "0.50"], ["2026-03-02", 3, "0.33"]]} />
        </Step>
      </Stepper>
      <Code
        id="lc262half"
        file="psql"
        code={`SELECT t.day,
       COUNT(*) AS trips,
       ROUND(AVG(CASE WHEN t.status <> 'completed' THEN 1.0 ELSE 0 END), 2)
         AS cancel_rate
FROM trips t
JOIN cab_users c ON c.id = t.client_id AND NOT c.banned
GROUP BY t.day
ORDER BY t.day;`}
        output={`    day     | trips | cancel_rate
------------+-------+-------------
 2026-03-01 |     3 |        0.33
 2026-03-02 |     3 |        0.33`}
        note="The common wrong answer: only the client's ban is checked, so Raj's trip 3 stays in and 1 March drops from 0.50 to 0.33. The real problem also limits the date range; add it to the WHERE."
      />

      {/* ---------------- #11 ---------------- */}
      <h2>#11 · Cartesian fill: every combination, zeros included</h2>
      <Card
        n={11}
        name="Cartesian fill"
        signals={<>"for every X and every Y", "including zero", "months with no sales", "all combinations", "each student for each subject".</>}
        idea={<>Build the full grid first (CROSS JOIN, or generate_series for dates), then LEFT JOIN the facts into it and turn the holes into 0.</>}
        template={`SELECT a.id, b.id, COUNT(f.a_id) AS n        -- COUNT a column from f
FROM a
CROSS JOIN b
LEFT JOIN facts f ON f.a_id = a.id
                 AND f.b_id = b.id                -- match in ON, not WHERE
GROUP BY a.id, b.id;`}
        trap={<><code>COUNT(*)</code> counts the empty grid row as 1. Count a column from the facts table instead. And a match condition in WHERE deletes the zero rows again.</>}
        lc={<>LC 1280, 1907.</>}
      />
      <Stepper code="fill" after={<Code id="fill" file="customer_months.sql" code={FILL} output={FILL_OUT} />}>
        <Step line="4-6" caption={<><b>The two axes.</b> 4 customers, and 4 months made by <code>generate_series</code>, which counts from 1 January to 1 April in steps of one month (see <a href="#/sql/ctes">CTEs and recursive queries</a>). <code>AS m(month)</code> names that generated table <code>m</code> and its one column <code>month</code>. No table stores "all months"; we make them.</>}>
          <Compare>
            <Side title="customers">
              <Rows head={CUST_HEAD} rows={CUST_ROWS} />
            </Side>
            <Side title="m(month)">
              <Rows head={["month"]} rows={[["2026-01-01"], ["2026-02-01"], ["2026-03-01"], ["2026-04-01"]]} />
            </Side>
          </Compare>
        </Step>
        <Step line="5-6" caption={<><b>CROSS JOIN</b> pairs every customer with every month: 4 × 4 = 16 cells. This grid is the answer's grain, decided before looking at a single order.</>}>
          <Rows title="the grid: 16 cells" head={["name", "Jan", "Feb", "Mar", "Apr"]} rows={[["Arjun", "·", "·", "·", "·"], ["Bela", "·", "·", "·", "·"], ["Chirag", "·", "·", "·", "·"], ["Diya", "·", "·", "·", "·"]]} />
        </Step>
        <Step line="7-9" caption={<><b>LEFT JOIN orders</b> into the grid, matching customer <em>and</em> month in ON. "In this month" is written as a half-open range: on or after the 1st, and before the 1st of the next month. Comparing the raw <code>ordered_at</code> column (instead of <code>date_trunc(…) = m.month</code>) lets an index on <code>ordered_at</code> be used later. 8 cells find an order; the other 8 keep NULL. Diya's whole row is NULL, but it's still there.</>}>
          <Rows title="matched order amount per cell" head={["name", "Jan", "Feb", "Mar", "Apr"]} rows={[["Arjun", 400, 500, null, 800], ["Bela", 600, 300, null, 1000], ["Chirag", null, 700, 1200, null], ["Diya", null, null, null, null]]} hl={[4]} />
        </Step>
        <Step line="1-3,10" caption={<><b>GROUP BY the grid cell</b> and fill the holes: <code>COUNT(o.id)</code> counts only real orders (0 for empty cells), <code>COALESCE(SUM(…), 0)</code> turns NULL into 0. 16 rows, Diya included.</>}>
          <Rows title="result (first and last customer)" head={["name", "month", "orders", "revenue"]} rows={[["Arjun", "2026-01-01", 1, 400], ["Arjun", "2026-02-01", 1, 500], ["Arjun", "2026-03-01", 0, 0], ["Arjun", "2026-04-01", 1, 800], ["Diya", "2026-01-01", 0, 0], ["Diya", "2026-02-01", 0, 0], ["Diya", "2026-03-01", 0, 0], ["Diya", "2026-04-01", 0, 0]]} hl={[3, 5, 6, 7, 8]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>The row counts through the query. The grid fixes the answer at 16 rows; the facts only fill values in.</>}
        chart={`flowchart LR
  C["customers · 4"] --> X["CROSS JOIN · 16 cells"]
  M["generate_series · 4 months"] --> X
  X --> L["LEFT JOIN orders · 8<br/>8 cells filled, 8 NULL"]
  L --> G["GROUP BY + COALESCE<br/>16 rows, zeros included"]`}
      />
      <Compare>
        <Side kind="bad" title="COUNT(*) counts the hole">
          <Code
            id="fillcount"
            file="psql"
            code={`SELECT c.name, COUNT(*) AS wrong, COUNT(o.id) AS right_count
FROM customers c
CROSS JOIN generate_series(date '2026-01-01', date '2026-04-01',
                           interval '1 month') AS m(month)
LEFT JOIN orders o ON o.customer_id = c.id
                  AND o.ordered_at >= m.month
                  AND o.ordered_at <  m.month + interval '1 month'
WHERE c.name = 'Diya'
GROUP BY c.name;`}
            output={` name | wrong | right_count
------+-------+-------------
 Diya |     4 |           0`}
          />
        </Side>
        <Side kind="plain" title="What generate_series returns">
          <Code
            id="gs"
            file="psql"
            code={`SELECT m.month, pg_typeof(m.month)
FROM generate_series(date '2026-01-01', date '2026-04-01',
                     interval '1 month') AS m(month);`}
            output={`           month           |        pg_typeof
---------------------------+--------------------------
 2026-01-01 00:00:00+05:30 | timestamp with time zone
 2026-02-01 00:00:00+05:30 | timestamp with time zone
 2026-03-01 00:00:00+05:30 | timestamp with time zone
 2026-04-01 00:00:00+05:30 | timestamp with time zone`}
            note="Dates plus an interval give timestamps, shown in the session's time zone (here India, +05:30). That's why the main query prints m.month::date."
          />
        </Side>
      </Compare>

      {/* ---------------- #12 ---------------- */}
      <h2>#12 · Relational division and set difference</h2>
      <Card
        n={12}
        name="Relational division / set difference"
        signals={<>"all", "every", "each of the", "bought all products", "attended every…", "only", "but not", "except".</>}
        idea={<>Count each candidate's <em>distinct</em> matches and keep those whose count equals the size of the full set. For "A but not B", subtract sets with EXCEPT.</>}
        template={`SELECT who
FROM facts
GROUP BY who
HAVING COUNT(DISTINCT item) = (SELECT COUNT(*) FROM items);

-- A but not B
SELECT who FROM facts WHERE item = 'A'
EXCEPT
SELECT who FROM facts WHERE item = 'B';`}
        trap={<><code>COUNT(item)</code> without DISTINCT counts repeats: three views look like "three different steps".</>}
        lc={<>LC 1045; LC 1581 for the "but not" side.</>}
      />
      <p>Marketing: which customers did <em>every</em> kind of event (view, cart and buy)?</p>
      <p>
        <strong>Why counting works.</strong> Think of a checklist with 3 boxes (view, cart, buy). Each of a customer's events
        ticks one box; a repeat ticks a box that is already ticked. <code>COUNT(DISTINCT e.event)</code> is the number of
        ticked boxes, so "did everything" is "ticked boxes = boxes on the list". This assumes every fact is on the
        checklist: if the facts could hold kinds outside the set, filter to the set first (<code>WHERE e.event IN (…)</code>),
        or an extra kind could make up for a missing one.
      </p>
      <Stepper code="div" after={<Code id="div" file="did_everything.sql" code={DIV} output={`  name
--------
 Arjun
 Chirag`} />}>
        <Step line={5} caption={<><b>The divisor:</b> how many different event kinds exist? <code>SELECT COUNT(DISTINCT event) FROM events</code> = 3 (view, cart, buy). Computing it, instead of typing 3, keeps the query right when a new kind appears.</>}>
          <Rows head={["total_kinds"]} rows={[[3]]} />
        </Step>
        <Step line={4} caption={<><b>GROUP BY customer:</b> how many rows, and how many <em>distinct</em> kinds, does each have? Arjun has 5 rows but 3 kinds; Bela 3 rows but 2 kinds.</>}>
          <Rows head={["user_id", "event_rows", "kinds", "which"]} rows={[[1, 5, 3, "buy,cart,view"], [2, 3, 2, "cart,view"], [3, 3, 3, "buy,cart,view"], [4, 1, 1, "view"]]} />
        </Step>
        <Step line={5} caption={<><b>HAVING kinds = 3</b> keeps the customers who cover the whole set.</>}>
          <Rows head={["user_id", "event_rows", "kinds", "which"]} rows={[[1, 5, 3, "buy,cart,view"], [2, 3, 2, "cart,view"], [3, 3, 3, "buy,cart,view"], [4, 1, 1, "view"]]} hl={[1, 3]} dim={[2, 4]} />
        </Step>
      </Stepper>
      <p>
        The textbook form of division is a double NOT EXISTS: "customers for whom there is no event kind they haven't done".
        It reads backwards, but it's the version that works when the set to match changes per candidate:
      </p>
      <Code
        id="div2"
        file="psql"
        code={`SELECT c.name
FROM customers c
WHERE NOT EXISTS (
        SELECT 1
        FROM (SELECT DISTINCT event FROM events) k
        WHERE NOT EXISTS (
                SELECT 1 FROM events e
                WHERE e.user_id = c.id
                  AND e.event = k.event))
ORDER BY c.name;`}
        output={`  name
--------
 Arjun
 Chirag`}
      />
      <p>
        The opposite question, "viewed but never bought", is a <strong>set difference</strong>. <code>EXCEPT</code> returns
        the rows of the first query that are not in the second, removing duplicates (set operators sit next to subqueries
        in <a href="#/sql/nulls-subqueries">NULLs, COUNT and subqueries</a>):
      </p>
      <Code
        id="except"
        file="psql"
        code={`SELECT user_id FROM events WHERE event = 'view'
EXCEPT
SELECT user_id FROM events WHERE event = 'buy'
ORDER BY user_id;`}
        output={` user_id
---------
       2
       4`}
        note="EXCEPT ALL keeps multiplicity instead: Arjun's events (view, cart, buy, buy, view) EXCEPT ALL Chirag's (view, cart, buy) leaves one buy and one view."
      />
      <Flow
        caption={<>EXCEPT as sets: viewers minus buyers. Bela (2) and Diya (4) viewed but never bought.</>}
        chart={`flowchart LR
  V["viewers<br/>1 · 2 · 3 · 4"] --> E{"EXCEPT"}
  B["buyers<br/>1 · 3"] --> E
  E --> R["2 · 4<br/>Bela, Diya"]`}
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="Counting big orders" tag="#1" code={`SELECT COUNT(CASE WHEN amount >= 700 THEN 1 ELSE 0 END) AS wrong,
       COUNT(CASE WHEN amount >= 700 THEN 1 END)        AS right_count,
       SUM(CASE WHEN amount >= 700 THEN 1 ELSE 0 END)   AS also_right
FROM orders;`} output={` wrong | right_count | also_right
-------+-------------+------------
     8 |           4 |          4`}>
        <p>
          COUNT counts non-NULL values, and 0 is a value, so the first column counts all 8 orders. Either COUNT a CASE with no
          ELSE (non-matches become NULL) or SUM 1s and 0s.
        </p>
      </Trap>
      <Trap n={2} title="Match condition in WHERE" tag="#11" code={`SELECT c.name, m.month::date AS month, COALESCE(SUM(o.amount), 0) AS revenue
FROM customers c
CROSS JOIN generate_series(date '2026-01-01', date '2026-04-01',
                           interval '1 month') AS m(month)
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.ordered_at >= m.month
  AND o.ordered_at <  m.month + interval '1 month'
GROUP BY c.name, m.month
ORDER BY c.name, m.month;`} output={`  name  |   month    | revenue
--------+------------+---------
 Arjun  | 2026-01-01 |     400
 Arjun  | 2026-02-01 |     500
 Arjun  | 2026-04-01 |     800
 Bela   | 2026-01-01 |     600
 Bela   | 2026-02-01 |     300
 Bela   | 2026-04-01 |    1000
 Chirag | 2026-02-01 |     700
 Chirag | 2026-03-01 |    1200`}>
        <p>
          8 rows, no zeros, no Diya: the COALESCE never gets a chance. WHERE runs after the join and drops every row whose{" "}
          <code>o.ordered_at</code> is NULL. The month match must be part of the LEFT JOIN's ON.
        </p>
      </Trap>
      <Trap n={3} title="Division without DISTINCT" tag="#12" code={`SELECT c.name
FROM events e
JOIN customers c ON c.id = e.user_id
GROUP BY c.name
HAVING COUNT(e.event) = 3
ORDER BY c.name;`} output={`  name
--------
 Bela
 Chirag`}>
        <p>
          Bela sneaks in with view, view, cart (3 rows, 2 kinds) and Arjun, who did everything, drops out with 5 rows. Count{" "}
          <code>DISTINCT e.event</code>.
        </p>
      </Trap>
      <h2>Interview questions</h2>
      <QA level="basic" q="How do you pivot rows into columns in SQL?">
        <p>
          <strong>Definition:</strong> turn values of one column (months) into separate output columns.{" "}
          <strong>Mechanism:</strong> GROUP BY the row key, and one conditional aggregate per output column:{" "}
          <code>SUM(CASE WHEN date_trunc('month', d) = '2026-01-01' THEN amount END)</code> or <code>SUM(amount) FILTER (WHERE …)</code>; bucket by year and month together, never by month number alone.{" "}
          <strong>Trade-off:</strong> the column list is fixed in the query; a dynamic set of columns needs generated SQL or{" "}
          <code>crosstab()</code> from the tablefunc extension, or doing it in the application. <strong>Example:</strong>{" "}
          customer × month revenue: Arjun 400, 500, NULL, 800.
        </p>
      </QA>
      <QA level="basic" q="Show every student for every subject with their exam count, zeros included (LC 1280).">
        <p>
          <strong>Definition:</strong> a cartesian fill. <strong>Mechanism:</strong> students CROSS JOIN subjects builds the
          grid; LEFT JOIN exams ON both keys; GROUP BY the grid; <code>COUNT(e.subject_name)</code>, not COUNT(*).{" "}
          <strong>Trade-off:</strong> the grid can be large (m × n rows), so filter the axes first; with dates,
          generate_series builds the axis. <strong>Example:</strong> our customers × months grid has 16 rows, 8 of them zeros,
          and Diya appears even though she never ordered.
        </p>
      </QA>
      <QA level="mid" q="Customers who bought all products (LC 1045): two ways.">
        <p>
          <strong>Definition:</strong> relational division: candidates related to every member of a set.{" "}
          <strong>Mechanism:</strong> (1) GROUP BY customer, <code>HAVING COUNT(DISTINCT product) = (SELECT COUNT(*) FROM
          product)</code>; (2) double NOT EXISTS: no product exists that this customer didn't buy. <strong>Trade-off:</strong>{" "}
          the count version is shorter and one pass, but breaks if purchases can reference products not in the catalog (it
          counts them); NOT EXISTS is exact and handles a per-candidate set. <strong>Example:</strong> Arjun and Chirag did
          all three event kinds; both forms return them.
        </p>
      </QA>
      <Callout kind="do" title="Practice (round 4 of the SQL 50 plan, first half)">
        <p>
          <strong>Optional extra</strong> (not needed to finish this lesson): the LeetCode problems, videos and articles. The
          LeetCode ones are round 4 of the <a href="#/sql/sql50-plan">SQL 50 plan</a>, and their time is counted there.{" "}
          <strong>#1:</strong> LC 1193, 1934, 1211, then 262 (Trips and Users: conditional aggregation after filtering banned
          users). <strong>#11:</strong> LC 1280, 1907. <strong>#12:</strong> LC 1045, both ways. Trees, medians and intervals
          come in <a href="#/sql/patterns-shape-2">Shaping patterns II</a>.
        </p>
      </Callout>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · #1 orders per customer per month, as columns"
        hint={<>LEFT JOIN from customers so Diya stays; one <code>COUNT(o.id) FILTER (WHERE date_trunc('month', o.ordered_at) = '2026-01-01')</code> per month.</>}
        solution={
          <Code
            id="ex-p1"
            file="psql"
            code={`SELECT c.name,
       COUNT(o.id) FILTER (WHERE date_trunc('month', o.ordered_at) = '2026-01-01') AS jan,
       COUNT(o.id) FILTER (WHERE date_trunc('month', o.ordered_at) = '2026-02-01') AS feb,
       COUNT(o.id) FILTER (WHERE date_trunc('month', o.ordered_at) = '2026-03-01') AS mar,
       COUNT(o.id) FILTER (WHERE date_trunc('month', o.ordered_at) = '2026-04-01') AS apr
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;`}
            output={`  name  | jan | feb | mar | apr
--------+-----+-----+-----+-----
 Arjun  |   1 |   1 |   0 |   1
 Bela   |   1 |   1 |   0 |   1
 Chirag |   0 |   1 |   1 |   0
 Diya   |   0 |   0 |   0 |   0`}
            note="COUNT … FILTER gives 0, not NULL, for an empty cell. Diya's LEFT JOIN row has o.id NULL, so all her counts are 0."
          />
        }
      >
        <p>
          One row per customer (Diya included) and one column per month from January to April 2026, showing the{" "}
          <em>number</em> of orders in that month.
        </p>
      </Exercise>
      <Exercise
        title="Write it · #11 every customer × every event kind"
        hint={<>The event kinds can come from a tiny inline table: <code>(VALUES ('view'), ('cart'), ('buy')) AS k(event)</code>. CROSS JOIN it with customers, then LEFT JOIN events on both keys.</>}
        solution={
          <Code
            id="ex-p2"
            file="psql"
            code={`SELECT c.name, k.event, COUNT(e.id) AS times
FROM customers c
CROSS JOIN (VALUES ('view'), ('cart'), ('buy')) AS k(event)
LEFT JOIN events e ON e.user_id = c.id AND e.event = k.event
GROUP BY c.id, c.name, k.event
ORDER BY c.id, k.event;`}
            output={`  name  | event | times
--------+-------+-------
 Arjun  | buy   |     2
 Arjun  | cart  |     1
 Arjun  | view  |     2
 Bela   | buy   |     0
 Bela   | cart  |     1
 Bela   | view  |     2
 Chirag | buy   |     1
 Chirag | cart  |     1
 Chirag | view  |     1
 Diya   | buy   |     0
 Diya   | cart  |     0
 Diya   | view  |     1`}
            note="4 × 3 = 12 rows, zeros included. Arjun's 2 buys are the logged-twice purchase."
          />
        }
      >
        <p>
          Show how many times each customer did each kind of event (view, cart, buy). Every customer must appear with all three
          kinds, with 0 where they never did it.
        </p>
      </Exercise>
      <Exercise
        title="Write it · #12 ordered in both January and February"
        hint={<>Keep only January and February orders in WHERE, then <code>HAVING COUNT(DISTINCT date_trunc('month', ordered_at)) = 2</code>.</>}
        solution={
          <Code
            id="ex-p3"
            file="psql"
            code={`SELECT c.name
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.ordered_at >= DATE '2026-01-01'
  AND o.ordered_at <  DATE '2026-03-01'
GROUP BY c.name
HAVING COUNT(DISTINCT date_trunc('month', o.ordered_at)) = 2
ORDER BY c.name;`}
            output={` name
-------
 Arjun
 Bela`}
            note="The set to match is {January, February}, so the target count is 2. Chirag ordered in February only."
          />
        }
      >
        <p>Which customers placed orders in <em>both</em> January and February 2026?</p>
      </Exercise>

      <Recap
        items={[
          <>Pivot: GROUP BY + one <code>SUM(CASE…)</code> or <code>FILTER</code> per column; bucket by year and month; COUNT a CASE without ELSE.</>,
          <>Fill: build the grid (CROSS JOIN / generate_series), LEFT JOIN facts with the match in ON (a half-open date range), COUNT a facts column, COALESCE.</>,
          <>Division: <code>HAVING COUNT(DISTINCT x) = total</code>, or double NOT EXISTS; "A but not B" is EXCEPT.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You write the customer × month pivot and the 16-row filled grid from memory, Diya included.</>,
          <>You solve "did every event kind" two ways (COUNT DISTINCT and double NOT EXISTS) and explain why COUNT without DISTINCT is wrong, using Bela.</>,
          <>You can explain why the pivot compares whole months (with the year) and why the fill joins on a date range.</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 4b · Shaping patterns II (#13, #14, #15, #15b)               */
/* ================================================================== */

function Shape2Body() {
  return (
    <>
      <Scenario
        title="Reports for HR and the office manager"
        cast={[
          ["employees", "HR wants the org chart with levels, and the median salary"],
          ["meetings", "the office manager wants every double booking in Ganga and Yamuna, and each room's busy hours"],
          ["Nina", "her NULL salary must not move the median"],
          ["all hands", "08:30–11:00 in Yamuna: swallows two meetings, fooling naive overlap checks"],
        ]}
      >
        <p>
          Three more answers whose <strong>shape</strong> differs from the tables: a tree has to be walked level by level, a
          middle value found in a sorted list, and time intervals compared and merged. The org chart and salaries come from the
          company tables of lesson 1; the meetings come from the shop script.
        </p>
      </Scenario>
      <ShopSetup />

      {/* ---------------- #13 ---------------- */}
      <h2>#13 · Hierarchy with a recursive CTE</h2>
      <p>
        <code>WITH RECURSIVE</code> itself is taught in <a href="#/sql/ctes">CTEs and recursive queries</a>; this section
        is the interview pattern built on it.
      </p>
      <Card
        n={13}
        name="Hierarchy"
        signals={<>"manager chain", "everyone under…", "org chart", "level / depth", "ancestors", "category tree", "path".</>}
        idea={<>Start from the roots (anchor), then repeatedly join the table to the rows found in the previous round, until a round finds nothing.</>}
        template={`WITH RECURSIVE tree AS (
  SELECT id, name, 0 AS depth          -- anchor: the roots
  FROM t
  WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, c.name, p.depth + 1     -- step: children of the last round
  FROM t c
  JOIN tree p ON c.parent_id = p.id
)
SELECT * FROM tree;`}
        trap={<>A cycle in the data (A manages B manages A) never runs out of new rows. Use Postgres's <code>CYCLE</code> clause or a depth limit.</>}
        lc={<>pgexercises "Recursive" (all 3); LeetCode's hierarchy problems are mostly Premium.</>}
      />
      <Flow
        caption={<>The company's org chart from <code>manager_id</code>. Asha has no manager, so she is the root; Zoya is the only person two levels down.</>}
        chart={`flowchart TD
  A["Asha<br/>depth 0"] --> R["Ravi"]
  A --> M["Meera"]
  A --> K["Kabir"]
  A --> D["Dev"]
  A --> N["Nina"]
  K --> Z["Zoya<br/>depth 2"]`}
      />
      <Stepper code="tree" after={<Code id="tree" file="org_chart.sql" code={TREE} output={` name  | depth |        path
-------+-------+---------------------
 Asha  |     0 | Asha
 Dev   |     1 | Asha > Dev
 Kabir |     1 | Asha > Kabir
 Zoya  |     2 | Asha > Kabir > Zoya
 Meera |     1 | Asha > Meera
 Nina  |     1 | Asha > Nina
 Ravi  |     1 | Asha > Ravi`} />}>
        <Step line="2-4" caption={<><b>Anchor.</b> Runs once: people with no manager. Only Asha. These rows are the result so far <em>and</em> the "working set" for the next round.</>}>
          <Rows title="round 0" head={["id", "name", "depth", "path"]} rows={[[1, "Asha", 0, "Asha"]]} />
        </Step>
        <Step line="6-8" caption={<><b>Round 1.</b> Join employees to the working set {"{"}Asha{"}"}: everyone whose manager_id is 1. Five people, depth 0 + 1, path extended.</>}>
          <Rows title="round 1" head={["id", "name", "depth", "path"]} rows={[[2, "Ravi", 1, "Asha > Ravi"], [3, "Meera", 1, "Asha > Meera"], [4, "Kabir", 1, "Asha > Kabir"], [6, "Dev", 1, "Asha > Dev"], [7, "Nina", 1, "Asha > Nina"]]} />
        </Step>
        <Step line="6-8" caption={<><b>Round 2.</b> The working set is now only round 1's rows. Whose manager is among them? Zoya (manager Kabir).</>}>
          <Rows title="round 2" head={["id", "name", "depth", "path"]} rows={[[5, "Zoya", 2, "Asha > Kabir > Zoya"]]} />
        </Step>
        <Step line="6-8" caption={<><b>Round 3.</b> Nobody reports to Zoya, so the join returns nothing and the recursion stops.</>}>
          <Rows title="round 3" head={["id", "name", "depth", "path"]} rows={[]} note="(0 rows): done" />
        </Step>
        <Step line="10-12" caption={<><b>The CTE is the UNION ALL of all rounds</b>: 1 + 5 + 1 = 7 rows. Sorting by path prints the tree in reading order, each person under their manager.</>}>
          <Rows title="result" head={["name", "depth", "path"]} rows={[["Asha", 0, "Asha"], ["Dev", 1, "Asha > Dev"], ["Kabir", 1, "Asha > Kabir"], ["Zoya", 2, "Asha > Kabir > Zoya"], ["Meera", 1, "Asha > Meera"], ["Nina", 1, "Asha > Nina"], ["Ravi", 1, "Asha > Ravi"]]} hl={[4]} />
        </Step>
      </Stepper>
      <p>Two variations interviewers like: walk <em>up</em> from one person, and count everyone <em>below</em> each manager.</p>
      <Compare>
        <Side title="Zoya's chain of managers">
          <Code
            id="up"
            file="psql"
            code={`WITH RECURSIVE up AS (
  SELECT id, name, manager_id, 0 AS hops
  FROM employees
  WHERE name = 'Zoya'
  UNION ALL
  SELECT m.id, m.name, m.manager_id, u.hops + 1
  FROM employees m
  JOIN up u ON m.id = u.manager_id
)
SELECT name, hops FROM up ORDER BY hops;`}
            output={` name  | hops
-------+------
 Zoya  |    0
 Kabir |    1
 Asha  |    2`}
          />
        </Side>
        <Side title="People below each manager">
          <Code
            id="subtree"
            file="psql"
            code={`WITH RECURSIVE under AS (
  SELECT id AS boss, id AS person FROM employees
  UNION ALL
  SELECT u.boss, e.id
  FROM under u
  JOIN employees e ON e.manager_id = u.person
)
SELECT b.name AS boss, COUNT(*) - 1 AS people_below
FROM under u
JOIN employees b ON b.id = u.boss
GROUP BY b.name
HAVING COUNT(*) > 1
ORDER BY people_below DESC;`}
            output={` boss  | people_below
-------+--------------
 Asha  |            6
 Kabir |            1`}
          />
        </Side>
      </Compare>
      <Deep title="Cycles: what if the data has a loop?">
      <Code
        id="cycle"
        file="psql"
        code={`BEGIN;
UPDATE employees SET manager_id = 5 WHERE id = 1;   -- Asha now reports to Zoya: a loop
WITH RECURSIVE chain AS (
  SELECT id, name, manager_id FROM employees WHERE id = 5
  UNION ALL
  SELECT m.id, m.name, m.manager_id
  FROM employees m JOIN chain c ON m.id = c.manager_id
) CYCLE id SET is_cycle USING visited
SELECT name, is_cycle FROM chain;
ROLLBACK;`}
        output={` name  | is_cycle
-------+----------
 Zoya  | f
 Kabir | f
 Asha  | f
 Zoya  | t`}
        note="Without the CYCLE clause this query never ends (Zoya → Kabir → Asha → Zoya → …). CYCLE (Postgres 14+) remembers the ids visited on each path and stops when one repeats, marking that row. On older versions, carry an array of visited ids yourself, or stop at depth < 50."
      />
      </Deep>
      <Deep title="MySQL 8 and the anchor's column types">
        <p>
          MySQL supports <code>WITH RECURSIVE</code> since 8.0 (per the MySQL 8 manual). In both engines the anchor decides
          each column's type. In Postgres <code>name</code> is <code>text</code>, so the growing path fits; in MySQL a{" "}
          <code>VARCHAR(20)</code> anchor truncates or errors as the path grows, so write{" "}
          <code>CAST(name AS CHAR(200))</code> in the anchor.
        </p>
      </Deep>

      {/* ---------------- #14 ---------------- */}
      <h2>#14 · Median and percentiles</h2>
      <Card
        n={14}
        name="Median / percentile"
        signals={<>"median", "middle value", "percentile", "p90 / p95 / p99", "quartile".</>}
        idea={<>Sort the values and take the middle one, or the average of the two middle ones: <code>PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY x)</code>.</>}
        template={`SELECT grp,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY x) AS median
FROM t
GROUP BY grp;

-- no PERCENTILE_CONT (MySQL): number the rows, keep the middle 1 or 2
-- rn IN ((n + 1) / 2, (n + 2) / 2), then AVG`}
        trap={<>In the window version, a NULL counted in <code>COUNT(*) OVER ()</code> shifts the middle. Filter NULLs first.</>}
        lc={<>DataLemur's median questions; LeetCode's median problems (569, 571) are Premium.</>}
      />
      <p>
        "Middle value" only means something once the values are sorted, so these functions take their sort order in a
        separate clause: <code>WITHIN GROUP (ORDER BY salary)</code> says "line the salaries up in this order, then find the
        point 50% of the way along". The <code>0.5</code> is that fraction; <code>0.9</code> would be p90. Like any
        aggregate, they skip NULLs and work per group with GROUP BY.
      </p>
      <Code
        id="median"
        file="psql"
        code={`SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY salary) AS median_cont,
       PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY salary) AS median_disc,
       ROUND(AVG(salary))                                  AS mean
FROM employees;`}
        output={` median_cont | median_disc |  mean
-------------+-------------+--------
      105000 |       90000 | 102500`}
        note="Six known salaries: 65000, 70000, 90000, 120000, 120000, 150000. CONT interpolates between the two middle values (90000 and 120000 → 105000); DISC returns an actual value from the data (the first one at or past the 50% mark: 90000). Both ignore Nina's NULL. The mean is pulled by Asha's 150000; the median is not."
      />
      <p>Without PERCENTILE_CONT (MySQL, or "do it another way"), number the rows and pick the middle:</p>
      <Stepper code="med" after={<Code id="med" file="median_window.sql" code={MEDIAN} output={`  median
----------
 105000.0`} />}>
        <Step line={6} caption={<><b>Drop NULLs</b> first. Nina's salary isn't a value; counting her would make n = 7 and move the middle.</>}>
          <Rows head={["name", "salary"]} rows={EMP_ROWS.map((r) => [r[1], r[4]])} dim={[7]} />
        </Step>
        <Step line="3-4" caption={<><b>Number the rows</b> in salary order and attach the total count to every row. <code>COUNT(*) OVER ()</code> with an empty window is "all rows".</>}>
          <Rows head={["name", "salary", "rn", "n"]} rows={[["Dev", 65000, 1, 6], ["Zoya", 70000, 2, 6], ["Kabir", 90000, 3, 6], ["Ravi", 120000, 4, 6], ["Meera", 120000, 5, 6], ["Asha", 150000, 6, 6]]} />
        </Step>
        <Step line={10} caption={<><b>The middle positions.</b> With integer division, (6 + 1) / 2 = 3 and (6 + 2) / 2 = 4: rows 3 and 4. For an odd n, say 5, both give 3: the single middle row. One formula, both cases.</>}>
          <Rows head={["name", "salary", "rn", "n"]} rows={[["Dev", 65000, 1, 6], ["Zoya", 70000, 2, 6], ["Kabir", 90000, 3, 6], ["Ravi", 120000, 4, 6], ["Meera", 120000, 5, 6], ["Asha", 150000, 6, 6]]} hl={[3, 4]} dim={[1, 2, 5, 6]} />
        </Step>
        <Step line={8} caption={<><b>AVG of the kept rows:</b> (90000 + 120000) / 2 = 105000.0, matching PERCENTILE_CONT.</>}>
          <Rows title="result" head={["median"]} rows={[["105000.0"]]} />
        </Step>
      </Stepper>
      <Compare>
        <Side title="Median per department">
          <Code
            id="meddept"
            file="psql"
            code={`SELECT d.name AS department,
       PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY e.salary) AS median
FROM employees e
JOIN departments d ON d.id = e.dept_id
GROUP BY d.name
ORDER BY d.name;`}
            output={` department  | median
-------------+--------
 Engineering | 120000
 HR          |  65000
 Sales       |  80000`}
            note="Sales: 70000 and 90000 → 80000, a salary nobody earns. That's CONT."
          />
        </Side>
        <Side title="Several percentiles at once">
          <Code
            id="pct"
            file="psql"
            code={`SELECT PERCENTILE_CONT(ARRAY[0.25, 0.5, 0.9])
         WITHIN GROUP (ORDER BY salary) AS p25_p50_p90
FROM employees;`}
            output={`      p25_p50_p90
-----------------------
 {75000,105000,135000}`}
            note="p90 is how latency is reported in production (p99 too): 'most requests are faster than this'."
          />
        </Side>
      </Compare>

      {/* ---------------- #15 ---------------- */}
      <h2>#15 · Interval overlap</h2>
      <Card
        n={15}
        name="Interval overlap"
        signals={<>"overlap", "double booking", "clash", "conflict", "concurrent", "at the same time", "busy during".</>}
        idea={<>Two intervals overlap exactly when each starts before the other ends: <code>a.start &lt; b.end AND b.start &lt; a.end</code>.</>}
        template={`SELECT a.id, b.id
FROM bookings a
JOIN bookings b ON a.resource = b.resource
               AND a.id < b.id
               AND a.starts < b.ends
               AND b.starts < a.ends;`}
        trap={<>BETWEEN-based tests ("does b start or end inside a?") miss an interval that swallows another, and flag intervals that merely touch.</>}
        lc={<>The interval section of Olga Braginskaya's article; LC 1251 (a date inside a price period) is the point-in-interval cousin.</>}
      />
      <Rows title="meetings (all on 10 March)" head={MEET_HEAD} rows={MEET_ROWS} />
      <MeetingTimeline />
      <p>
        <strong>Why the test works.</strong> "Overlap" has many shapes (partly over, swallowed whole, identical), but
        "no overlap" has only two: <em>a</em> finishes before <em>b</em> starts (<code>a.ends &lt;= b.starts</code>), or{" "}
        <em>b</em> finishes before <em>a</em> starts (<code>b.ends &lt;= a.starts</code>). Overlap is "neither of those".
        Negate the OR with De Morgan's law, <code>!(x || y) == (!x &amp;&amp; !y)</code>, and you get{" "}
        <code>a.starts &lt; b.ends AND b.starts &lt; a.ends</code>. The all-hands that swallows the standup passes, because it
        is neither before nor after it.
      </p>
      <Stepper code="overlap" after={<Code id="overlap" file="double_bookings.sql" code={OVERLAP} output={`  room  |  meeting   | clashes_with
--------+------------+---------------
 Ganga  | standup    | design review
 Ganga  | interview  | lunch talk
 Yamuna | standup    | all hands
 Yamuna | one-on-one | all hands`} />}>
        <Step line="3-4" caption={<><b>All pairs in the same room</b>, each pair once (<code>a.id &lt; b.id</code>). Ganga has 4 meetings → 6 pairs; Yamuna 3 → 3 pairs.</>}>
          <Rows head={["a", "b", "room", "a_starts", "a_ends", "b_starts", "b_ends"]} rows={PAIRS.map((r) => r.slice(0, 7))} />
        </Step>
        <Step line={5} caption={<><b>Test 1: a starts before b ends.</b> True for every pair here. On its own it proves nothing: a 09:00 standup also "starts before" an 11:30 meeting ends.</>}>
          <Rows head={["a", "b", "a_starts", "b_ends", "test1"]} rows={PAIRS.map((r) => [r[0], r[1], r[3], r[6], r[7]])} />
        </Step>
        <Step line={6} caption={<><b>Test 2: b starts before a ends.</b> This is where the touching pairs fail: the interview starts at 10:00, exactly when design review ends, and <code>10:00 &lt; 10:00</code> is false. Same for one-on-one at 09:30.</>}>
          <Rows head={["a", "b", "b_starts", "a_ends", "test2"]} rows={PAIRS.map((r) => [r[0], r[1], r[5], r[4], r[8]])} hl={[4, 7]} />
        </Step>
        <Step line="1,7" caption={<><b>Both true</b> = overlap. Four double bookings, including both meetings swallowed by the all-hands.</>}>
          <Rows head={["a", "b", "room", "test1", "test2"]} rows={PAIRS.map((r) => [r[0], r[1], r[2], r[7], r[8]])} hl={[1, 6, 8, 9]} dim={[2, 3, 4, 5, 7]} />
        </Step>
      </Stepper>
      <Compare>
        <Side kind="bad" title="'Starts or ends inside': wrong twice">
          <Code
            id="naive"
            file="psql"
            code={`SELECT a.room, a.title AS meeting, b.title AS clashes_with
FROM meetings a
JOIN meetings b ON a.room = b.room
               AND a.id < b.id
               AND (b.starts BETWEEN a.starts AND a.ends
                    OR b.ends BETWEEN a.starts AND a.ends)
ORDER BY a.room, a.id, b.id;`}
            output={`  room  |    meeting    | clashes_with
--------+---------------+---------------
 Ganga  | standup       | design review
 Ganga  | design review | interview
 Ganga  | interview     | lunch talk
 Yamuna | standup       | one-on-one`}
            note="It flags two touching pairs (BETWEEN includes the end point) and misses both all-hands clashes: the all-hands neither starts nor ends inside the standup, it contains it."
          />
        </Side>
        <Side kind="good" title="Range types say it directly">
          <Code
            id="range"
            file="psql"
            code={`SELECT a.title AS meeting, b.title AS clashes_with
FROM meetings a
JOIN meetings b ON a.room = b.room
               AND a.id < b.id
               AND tsrange(a.starts, a.ends) && tsrange(b.starts, b.ends)
ORDER BY a.id, b.id;`}
            output={`  meeting   | clashes_with
------------+---------------
 standup    | design review
 interview  | lunch talk
 standup    | all hands
 one-on-one | all hands`}
            note="tsrange(s, e) is half-open [s, e), so touching ranges don't overlap. && is the overlap operator, and it can use a GiST index."
          />
        </Side>
      </Compare>
      <Deep title="Stop double bookings at write time: an exclusion constraint">
        <p>
          Finding clashes after the fact is a report; preventing them is a constraint. Postgres can reject any insert whose
          range overlaps an existing one in the same room. On our table it refuses to be created, because clashes already
          exist:
        </p>
        <Code
          id="exclude"
          file="psql"
          code={`CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE meetings
  ADD CONSTRAINT no_double_booking
  EXCLUDE USING gist (room WITH =, tsrange(starts, ends) WITH &&);`}
          output={`ERROR:  could not create exclusion constraint "no_double_booking"
DETAIL:  Key (room, tsrange(starts, ends))=(Ganga, ["2026-03-10 09:00:00","2026-03-10 09:30:00")) conflicts with key (room, tsrange(starts, ends))=(Ganga, ["2026-03-10 09:15:00","2026-03-10 10:00:00")).`}
          outputKind="runtime"
          note="btree_gist lets a GiST index handle the plain equality on room. This is the database-level answer to the BookMyShow double-booking question in DB-4."
        />
      </Deep>

      {/* ---------------- #15b ---------------- */}
      <h2>#15b · Merging overlapping intervals</h2>
      <p>
        #15 finds <em>pairs</em> that clash. The next question is usually "when is each room busy?": glue every chain of
        overlapping meetings into one <strong>busy block</strong>. Ganga's standup (09:00–09:30) and design review
        (09:15–10:00) become one block 09:00–10:00. This is LeetCode's "merge intervals" array problem, done in SQL.
      </p>
      <Card
        n="15b"
        name="Merge overlapping intervals"
        signals={<>"merge", "busy periods", "total time covered", "combine overlapping ranges", "continuous coverage".</>}
        idea={<>Sort by start. A meeting starts a new block when it starts at or after the latest end seen so far (a running MAX). A running SUM of those 1/0 flags numbers the blocks; GROUP BY the block number.</>}
        template={`WITH o AS (
  SELECT *,
         MAX(ends) OVER (PARTITION BY room ORDER BY starts, id
                         ROWS BETWEEN UNBOUNDED PRECEDING
                                  AND 1 PRECEDING) AS busy_until
  FROM t
), b AS (
  SELECT *,
         SUM(CASE WHEN busy_until IS NULL OR starts >= busy_until
                  THEN 1 ELSE 0 END)
           OVER (PARTITION BY room ORDER BY starts, id) AS block
  FROM o
)
SELECT room, block, MIN(starts), MAX(ends)
FROM b
GROUP BY room, block;`}
        trap={<>Comparing with only the <em>previous</em> meeting's end (LAG) breaks when an earlier, longer meeting is still running: the all-hands.</>}
        lc={<>LC 56 "Merge Intervals" (the array version) in Java first; then this query on <code>meetings</code>.</>}
      />
      <p>
        It is the sessions trick from <a href="#/sql/patterns-time-2">Time-series patterns II</a> with one change. Sessions
        compared each click with the previous click. Here a meeting must be compared with the{" "}
        <strong>latest end of all earlier meetings</strong>, because a long meeting can still be running. The frame{" "}
        <code>ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING</code> means "every earlier row in the room, but not this one".
        We keep #15's rule that touching is not overlapping, so a meeting starting exactly when the block ends opens a new block.
      </p>
      <Stepper code="merge" after={<Code id="merge" file="busy_blocks.sql" code={MERGE} output={`  room  | block | busy_from | busy_to  | meetings
--------+-------+-----------+----------+----------
 Ganga  |     1 | 09:00:00  | 10:00:00 |        2
 Ganga  |     2 | 10:00:00  | 11:30:00 |        2
 Yamuna |     1 | 08:30:00  | 11:00:00 |        3`} />}>
        <Step line="1-6" caption={<><b>Sort each room by start, and carry busy_until</b>: the latest end among the meetings before this one. The first meeting in a room has none (NULL).</>}>
          <Rows head={["room", "title", "starts", "ends", "busy_until"]} rows={MERGE_ROWS.map((r) => r.slice(0, 5))} />
        </Step>
        <Step line="7-11" caption={<><b>Flag a new block</b> when there is no earlier meeting, or this one starts at or after busy_until. Ganga's interview starts at 10:00, exactly when the room becomes free: new block. Yamuna's one-on-one (09:30) starts after the standup ended, but the all-hands keeps the room busy until 11:00, so no new block.</>}>
          <Rows head={["room", "title", "starts", "busy_until", "new_block"]} rows={MERGE_ROWS.map((r) => [r[0], r[1], r[2], r[4], r[5]])} hl={[1, 3, 5]} />
        </Step>
        <Step line="12-16" caption={<><b>Running SUM of the flags</b> per room numbers the blocks, exactly like session numbers.</>}>
          <Rows head={["room", "title", "new_block", "block"]} rows={MERGE_ROWS.map((r) => [r[0], r[1], r[5], r[6]])} />
        </Step>
        <Step line="18-24" caption={<><b>GROUP BY room, block</b>: the earliest start and latest end of each block. Ganga is busy 09:00–10:00 and 10:00–11:30; Yamuna 08:30–11:00.</>}>
          <Rows title="result" head={["room", "block", "busy_from", "busy_to", "meetings"]} rows={[["Ganga", 1, "09:00", "10:00", 2], ["Ganga", 2, "10:00", "11:30", 2], ["Yamuna", 1, "08:30", "11:00", 3]]} />
        </Step>
      </Stepper>
      <Compare>
        <Side kind="bad" title="LAG(ends): only the previous meeting">
          <Code
            id="mergelag"
            file="psql"
            code={`WITH flagged AS (
  SELECT id, room, starts, ends,
         CASE WHEN LAG(ends) OVER w IS NULL
                OR starts >= LAG(ends) OVER w
              THEN 1 ELSE 0 END AS new_block
  FROM meetings
  WINDOW w AS (PARTITION BY room ORDER BY starts, id)
), numbered AS (
  SELECT *, SUM(new_block) OVER (PARTITION BY room
                                 ORDER BY starts, id) AS block
  FROM flagged
)
SELECT room, block, MIN(starts)::time AS busy_from,
       MAX(ends)::time AS busy_to, COUNT(*) AS meetings
FROM numbered
WHERE room = 'Yamuna'
GROUP BY room, block
ORDER BY room, block;`}
            output={`  room  | block | busy_from | busy_to  | meetings
--------+-------+-----------+----------+----------
 Yamuna |     1 | 08:30:00  | 11:00:00 |        2
 Yamuna |     2 | 09:30:00  | 10:00:00 |        1`}
            note="The one-on-one only looks at the standup (ended 09:30) and starts a 'new' block, which lies inside the first one."
          />
        </Side>
        <Side kind="plain" title="Next to #15: two questions, two tools">
          <Table
            head={["Question", "Tool"]}
            rows={[
              ["Which pairs clash?", "self-join, a.starts < b.ends AND b.starts < a.ends"],
              ["When is the room busy?", "running MAX(ends) → flag → running SUM → GROUP BY"],
              ["Is the room ever double-booked?", "the clash self-join, or MAX meetings at once (practice plan, round 7, problem 16)"],
            ]}
          />
        </Side>
      </Compare>

      <h2>Predict the output</h2>
      <Trap n={1} title="Median with Nina" tag="#14" code={`WITH s AS (
  SELECT salary,
         ROW_NUMBER() OVER (ORDER BY salary) AS rn,
         COUNT(*)     OVER ()                AS n
  FROM employees
)
SELECT ROUND(AVG(salary), 1) AS median
FROM s
WHERE rn IN ((n + 1) / 2, (n + 2) / 2);`} output={`  median
----------
 120000.0`}>
        <p>
          120000.0, wrong. Nina's NULL sorts last (rn 7), n becomes 7, and both formulas pick row 4 (Ravi, 120000). Filter{" "}
          <code>salary IS NOT NULL</code> before numbering.
        </p>
      </Trap>
      <Trap n={2} title="Touching meetings" tag="#15" q="Do the design review (09:15–10:00) and the interview (10:00–11:00) in Ganga clash under the correct test? Under the BETWEEN test?">
        <p>
          Correct test: no. <code>10:00 &lt; 10:00</code> is false, so test 2 fails; the room is free the instant the review
          ends. BETWEEN test: yes, because BETWEEN includes both ends, which is why it flags this pair wrongly.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="mid" q="How does a recursive CTE execute, and how do you stop it looping forever?">
        <p>
          <strong>Definition:</strong> a CTE that refers to itself: an anchor query UNION ALL a recursive query.{" "}
          <strong>Mechanism:</strong> run the anchor into a working table; repeatedly run the recursive part against only the
          previous round's rows, appending results; stop when a round returns nothing. <strong>Trade-off:</strong> elegant for
          trees of unknown depth; cycles never terminate, so use <code>CYCLE</code> (Postgres 14+), a visited-ids array, or a
          depth cap; very deep trees may be better served by a stored path (ltree) or closure table. <strong>Example:</strong>{" "}
          the org chart takes rounds of 1, 5 and 1 rows and stops at round 3.
        </p>
      </QA>
      <QA level="mid" q="Compute a median with and without PERCENTILE_CONT.">
        <p>
          <strong>Definition:</strong> the middle value of the sorted data (average of the two middles for an even count).{" "}
          <strong>Mechanism:</strong> <code>PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY x)</code>; or ROW_NUMBER and COUNT(*)
          OVER (), keep <code>rn IN ((n+1)/2, (n+2)/2)</code>, AVG. <strong>Trade-off:</strong> both sort all values, O(n log
          n); on huge tables use approximate quantile sketches (BigQuery APPROX_QUANTILES, t-digest).{" "}
          <strong>Example:</strong> 105000 for our salaries; DISC gives 90000; including Nina's NULL wrongly gives 120000.
        </p>
      </QA>
      <QA level="adv" q="Find double bookings, then prevent them.">
        <p>
          <strong>Definition:</strong> two bookings of one resource whose time intervals overlap. <strong>Mechanism:</strong>{" "}
          self-join on resource with <code>a.id &lt; b.id AND a.start &lt; b.end AND b.start &lt; a.end</code>; or{" "}
          <code>tsrange(a) &amp;&amp; tsrange(b)</code>. <strong>Trade-off:</strong> a report finds clashes after they happen;
          an exclusion constraint (<code>EXCLUDE USING gist (room WITH =, tsrange(starts, ends) WITH &amp;&amp;)</code>)
          checks and inserts in one step, so two bookings made at the same moment can't both get in; an application-level
          check-then-insert can let both through.{" "}
          <strong>Example:</strong> our calendar has 4 clashes; the constraint refuses to be created until they're fixed.
        </p>
      </QA>

      <Callout kind="do" title="Practice (round 4 of the SQL 50 plan, second half)">
        <p>
          <strong>Optional extra</strong> (not needed to finish this lesson): the outside sites and articles below.{" "}
          <strong>#13:</strong> pgexercises "Recursive" (3 questions). <strong>#14:</strong> two DataLemur median questions,
          both ways. <strong>#15:</strong> the interval section of Olga Braginskaya's article, and LC 1251 (in SQL 50); then add
          a meeting to our table that clashes with nothing and one that only touches, and predict the result before running.{" "}
          <strong>#15b:</strong> LC 56 in Java, then the busy-blocks query from a blank page.
        </p>
      </Callout>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · #13 people at each level"
        hint={<>Carry only <code>id</code> and <code>depth</code> through the recursion, then GROUP BY depth outside it.</>}
        solution={
          <Code
            id="ex-q1"
            file="psql"
            code={`WITH RECURSIVE tree AS (
  SELECT id, 0 AS depth
  FROM employees
  WHERE manager_id IS NULL
  UNION ALL
  SELECT e.id, t.depth + 1
  FROM employees e
  JOIN tree t ON e.manager_id = t.id
)
SELECT depth, COUNT(*) AS people
FROM tree
GROUP BY depth
ORDER BY depth;`}
            output={` depth | people
-------+--------
     0 |      1
     1 |      5
     2 |      1`}
            note="The same rounds as the stepper: 1, 5, 1."
          />
        }
      >
        <p>How many people are at each depth of the org chart (Asha at depth 0)?</p>
      </Exercise>
      <Exercise
        title="Write it · #14 median order amount, two ways"
        hint={<>The 8 amounts sorted: 300, 400, 500, 600, 700, 800, 1000, 1200. Work out the answer on paper first.</>}
        solution={
          <>
            <Code
              id="ex-q2"
              file="psql"
              code={`SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY amount) AS median_cont,
       PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY amount) AS median_disc
FROM orders;`}
              output={` median_cont | median_disc
-------------+-------------
         650 |         600`}
            />
            <Code
              id="ex-q2b"
              file="psql"
              code={`WITH s AS (
  SELECT amount,
         ROW_NUMBER() OVER (ORDER BY amount) AS rn,
         COUNT(*)     OVER ()                AS n
  FROM orders
)
SELECT AVG(amount) AS median
FROM s
WHERE rn IN ((n + 1) / 2, (n + 2) / 2);`}
              output={`        median
----------------------
 650.0000000000000000`}
              note="n = 8, so rows 4 and 5 (600 and 700) are the middle; their average is 650. DISC returns the real value at the 50% mark, 600."
            />
          </>
        }
      >
        <p>
          Find the median order amount with <code>PERCENTILE_CONT</code>, then again without it (ROW_NUMBER and COUNT). Also
          say what <code>PERCENTILE_DISC</code> returns and why.
        </p>
      </Exercise>
      <Exercise
        title="Write it · #15b merge touching meetings too"
        hint={<>Only one character changes in the flag.</>}
        solution={
          <Code
            id="ex-q3"
            file="psql"
            code={`WITH ordered AS (
  SELECT id, room, starts, ends,
         MAX(ends) OVER (PARTITION BY room ORDER BY starts, id
                         ROWS BETWEEN UNBOUNDED PRECEDING
                                  AND 1 PRECEDING) AS busy_until
  FROM meetings
), numbered AS (
  SELECT *,
         SUM(CASE WHEN busy_until IS NULL OR starts > busy_until
                  THEN 1 ELSE 0 END)
           OVER (PARTITION BY room ORDER BY starts, id) AS block
  FROM ordered
)
SELECT room, block, MIN(starts)::time AS busy_from,
       MAX(ends)::time AS busy_to, COUNT(*) AS meetings
FROM numbered
GROUP BY room, block
ORDER BY room, block;`}
            output={`  room  | block | busy_from | busy_to  | meetings
--------+-------+-----------+----------+----------
 Ganga  |     1 | 09:00:00  | 11:30:00 |        4
 Yamuna |     1 | 08:30:00  | 11:00:00 |        3`}
            note="With > instead of >=, a meeting that starts exactly when the room frees up joins the current block, so Ganga becomes one block 09:00–11:30."
          />
        }
      >
        <p>
          The facilities team wants back-to-back meetings shown as one busy stretch (the interview starts at 10:00, right when
          design review ends). Change the busy-blocks query so that touching meetings merge.
        </p>
      </Exercise>

      <Recap
        items={[
          <>Hierarchy: anchor + recursive step, one round per level; protect against cycles.</>,
          <>Median: PERCENTILE_CONT (interpolates) vs DISC (real value); window version needs NULLs filtered.</>,
          <>Overlap: <code>a.start &lt; b.end AND b.start &lt; a.end</code>; touching is not overlapping; prevent with an exclusion constraint.</>,
          <>Merge: running MAX(end) over earlier rows → new-block flag → running SUM → GROUP BY the block.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You write the recursive org chart with depth and path, and trace its rounds (1, 5, 1, 0) by hand.</>,
          <>You compute the median of the company salaries both ways and explain 105000 vs 90000.</>,
          <>You find the 4 double bookings and explain why the BETWEEN version finds a different 4.</>,
          <>You write the busy-blocks query (Ganga 2 blocks, Yamuna 1) and explain why LAG(ends) gets Yamuna wrong.</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 5 · Practice plan: SQL 50 by pattern                         */
/* ================================================================== */

type Lvl = "Easy" | "Medium" | "Hard";
// [round, LC, title, level, pattern, key move]
const SQL50: [number, number, string, Lvl, string, string][] = [
  [1, 1757, "Recyclable and Low Fat Products", "Easy", "basics", "WHERE with two flags ANDed"],
  [1, 584, "Find Customer Referee", "Easy", "basics · NULL", "referee_id <> 2 OR referee_id IS NULL"],
  [1, 595, "Big Countries", "Easy", "basics", "WHERE … OR …"],
  [1, 1148, "Article Views I", "Easy", "basics", "DISTINCT author where author = viewer, sorted"],
  [1, 1683, "Invalid Tweets", "Easy", "basics", "LENGTH(content) > 15"],
  [1, 1378, "Replace Employee ID With The Unique Identifier", "Easy", "basics · LEFT JOIN", "LEFT JOIN keeps people with no unique id"],
  [1, 1068, "Product Sales Analysis I", "Easy", "basics · JOIN", "plain JOIN on product_id"],
  [1, 577, "Employee Bonus", "Easy", "basics · NULL", "LEFT JOIN + bonus < 1000 OR bonus IS NULL"],
  [1, 620, "Not Boring Movies", "Easy", "basics", "odd id, description <> 'boring', sort by rating"],
  [1, 610, "Triangle Judgement", "Easy", "basics · CASE", "CASE on the triangle inequality, all three sides"],
  [1, 1075, "Project Employees I", "Easy", "basics · GROUP BY", "JOIN, AVG per project, ROUND to 2"],
  [1, 2356, "Number of Unique Subjects Taught by Each Teacher", "Easy", "basics · GROUP BY", "COUNT(DISTINCT subject_id) per teacher"],
  [1, 596, "Classes More Than 5 Students", "Easy", "basics · HAVING", "GROUP BY class HAVING COUNT(*) >= 5"],
  [1, 1729, "Find Followers Count", "Easy", "basics · GROUP BY", "COUNT per user, sorted by user"],
  [2, 176, "Second Highest Salary", "Medium", "#2", "scalar subquery around DISTINCT … OFFSET 1, NULL if missing"],
  [2, 185, "Department Top Three Salaries", "Hard", "#2", "DENSE_RANK per department in a CTE, keep ≤ 3"],
  [2, 1341, "Movie Rating", "Medium", "#2", "two top-1 queries with name tie-breaks, UNION ALL"],
  [2, 196, "Delete Duplicate Emails", "Easy", "#3", "DELETE … USING self-join, a.id > b.id"],
  [2, 1789, "Primary Department for Each Employee", "Easy", "#3", "flag = 'Y' OR COUNT(*) OVER (PARTITION BY employee) = 1"],
  [2, 585, "Investments in 2016", "Medium", "#3", "COUNT(*) OVER per value and per location, then filter"],
  [2, 1164, "Product Price at a Given Date", "Medium", "#3", "latest change on or before the date, else the default 10"],
  [2, 1581, "Customer Who Visited but Did Not Make Any Transactions", "Easy", "#4", "LEFT JOIN transactions … IS NULL, count per customer"],
  [2, 1978, "Employees Whose Manager Left the Company", "Easy", "#4", "manager id not in employees (NOT EXISTS is NULL-safe)"],
  [2, 197, "Rising Temperature", "Easy", "#5", "self-join on date = previous date + 1"],
  [2, 570, "Managers with at Least 5 Direct Reports", "Medium", "#5", "GROUP BY manager HAVING COUNT ≥ 5, join back for names"],
  [2, 1731, "The Number of Employees Which Report to Each Employee", "Easy", "#5", "self-join report → manager, COUNT and ROUND(AVG(age))"],
  [3, 626, "Exchange Seats", "Medium", "#6", "LAG / LEAD chosen by id parity; last odd seat stays"],
  [3, 1204, "Last Person to Fit in the Bus", "Medium", "#7", "running SUM(weight) by turn, last row ≤ 1000"],
  [3, 1321, "Restaurant Growth", "Medium", "#7", "7-row window over daily totals, only full windows"],
  [3, 180, "Consecutive Numbers", "Medium", "#8", "LAG/LEAD, or id − ROW_NUMBER per number, 3 in a row"],
  [3, 550, "Game Play Analysis IV", "Medium", "#10", "first login per player, EXISTS a login the next day"],
  [3, 1174, "Immediate Food Delivery II", "Medium", "#10", "first order per customer, share delivered same day"],
  [3, 1070, "Product Sales Analysis III", "Medium", "#10", "first year per product, join back for its rows"],
  [4, 1193, "Monthly Transactions I", "Medium", "#1", "GROUP BY month, country; COUNT/SUM with CASE approved"],
  [4, 1934, "Confirmation Rate", "Medium", "#1", "LEFT JOIN, ROUND(AVG of a confirmed 1/0 flag), 0 for none"],
  [4, 1211, "Queries Quality and Percentage", "Easy", "#1", "AVG(rating / position), AVG(rating < 3 as 1/0) × 100"],
  [4, 1661, "Average Time of Process per Machine", "Easy", "#1 (or #5)", "pair start/end rows: SUM(CASE ± timestamp) or self-join"],
  [4, 1280, "Students and Examinations", "Easy", "#11", "students × subjects, LEFT JOIN exams, COUNT a column"],
  [4, 1907, "Count Salary Categories", "Medium", "#11", "the 3 categories as rows, LEFT JOIN the counts, zeros kept"],
  [4, 1045, "Customers Who Bought All Products", "Medium", "#12", "HAVING COUNT(DISTINCT product) = product count"],
  [4, 1251, "Average Selling Price", "Easy", "#15", "join sales into the price period by date range, weighted AVG"],
  [5, 1633, "Percentage of Users Attended a Contest", "Easy", "basics · ratio", "COUNT per contest ÷ total users × 100"],
  [5, 1141, "User Activity for the Past 30 Days I", "Easy", "basics · dates", "30-day window, COUNT(DISTINCT user) per day"],
  [5, 619, "Biggest Single Number", "Easy", "basics · NULL", "numbers seen once, then MAX (NULL if none)"],
  [5, 1667, "Fix Names in a Table", "Easy", "strings", "UPPER(first letter) || LOWER(rest)"],
  [5, 1527, "Patients With a Condition", "Easy", "strings", "LIKE 'DIAB1%' OR LIKE '% DIAB1%'"],
  [5, 1517, "Find Users With Valid E-Mails", "Easy", "strings · regex", "anchored regex ending in @leetcode.com"],
  [5, 1484, "Group Sold Products By The Date", "Easy", "strings · agg", "COUNT(DISTINCT), STRING_AGG(DISTINCT … ORDER BY …)"],
  [5, 1327, "List the Products Ordered in a Period", "Easy", "basics · HAVING", "one month's orders, HAVING SUM(unit) ≥ 100"],
  [5, 602, "Friend Requests II: Who Has the Most Friends", "Medium", "basics · UNION ALL", "UNION ALL both id columns, count, top 1"],
];

const CLASSICS: ReactNode[][] = [
  ["177", "Nth Highest Salary", "Medium", "#2", "function with OFFSET N−1 (or DENSE_RANK), NULL when missing"],
  ["178", "Rank Scores", "Medium", "#2", "DENSE_RANK() OVER (ORDER BY score DESC)"],
  ["181", "Employees Earning More Than Their Managers", "Easy", "#5", "self-join on manager id, compare salaries"],
  ["182", "Duplicate Emails", "Easy", "#3", "GROUP BY email HAVING COUNT(*) > 1"],
  ["183", "Customers Who Never Order", "Easy", "#4", "NOT EXISTS"],
  ["184", "Department Highest Salary", "Medium", "#2", "DENSE_RANK = 1 per department, ties kept"],
  ["262", "Trips and Users", "Hard", "#1", "drop banned users on both sides, AVG(cancelled 1/0) per day"],
  ["601", "Human Traffic of Stadium", "Hard", "#8", "filter ≥ 100 first, id − ROW_NUMBER, runs of 3+"],
];

const P176 = `SELECT (SELECT DISTINCT salary
        FROM employees
        WHERE salary IS NOT NULL
        ORDER BY salary DESC
        LIMIT 1 OFFSET 1) AS "SecondHighestSalary";`;

// Round 7: 18 harder product-analytics problems written for this course, on the
// shop and company tables. Every solution and output was run on PostgreSQL 18.
type HardProblem = { n: number; lvl: "Medium" | "Hard"; title: string; task: string; hint: string; note: string; code: string; output: string };
const HARD: HardProblem[] = [
  { n: 1, lvl: "Medium", title: "Share of revenue, everyone ranked",
    task: "For each customer (Diya included) show total revenue, their percentage of all revenue, and their rank. Ties share a rank.",
    hint: "GROUP BY customer with a LEFT JOIN, then window functions over the grouped rows: SUM(SUM(o.amount)) OVER () is the grand total.",
    note: "A window can sit on top of GROUP BY: the inner SUM is per customer, the outer SUM … OVER () adds those up. Bela and Chirag tie, so RANK gives 1, 1, 3.",
    code: "SELECT c.name,\n       COALESCE(SUM(o.amount), 0) AS revenue,\n       ROUND(100.0 * COALESCE(SUM(o.amount), 0) / SUM(SUM(o.amount)) OVER (), 1) AS pct_of_total,\n       RANK() OVER (ORDER BY COALESCE(SUM(o.amount), 0) DESC) AS rnk\nFROM customers c\nLEFT JOIN orders o ON o.customer_id = c.id\nGROUP BY c.id, c.name\nORDER BY rnk, c.name;",
    output: "  name  | revenue | pct_of_total | rnk\n--------+---------+--------------+-----\n Bela   |    1900 |         34.5 |   1\n Chirag |    1900 |         34.5 |   1\n Arjun  |    1700 |         30.9 |   3\n Diya   |       0 |          0.0 |   4" },
  { n: 2, lvl: "Medium", title: "Months where revenue fell",
    task: "On monthly_sales, list every month whose revenue was lower than the month before, with the previous value and the change.",
    hint: "LAG in a CTE, then filter in the outer query (a window can't go in WHERE).",
    note: "January 2026 compares with December 2025: the series crosses the year boundary without any special handling, because every month is present.",
    code: "WITH m AS (\n  SELECT month, revenue, LAG(revenue) OVER (ORDER BY month) AS prev\n  FROM monthly_sales\n)\nSELECT month, prev, revenue, revenue - prev AS change\nFROM m\nWHERE revenue < prev\nORDER BY month;",
    output: "   month    | prev | revenue | change\n------------+------+---------+--------\n 2025-04-01 | 1500 |    1200 |   -300\n 2025-05-01 | 1200 |     900 |   -300\n 2025-07-01 | 1100 |    1000 |   -100\n 2025-09-01 | 1300 |    1250 |    -50\n 2026-01-01 | 2000 |    1000 |  -1000\n 2026-03-01 | 1500 |    1200 |   -300" },
  { n: 3, lvl: "Medium", title: "Average gap between a customer's orders",
    task: "For each customer with at least two orders, the number of gaps between consecutive orders and the average gap in days.",
    hint: "LAG(ordered_at) per customer; date − date is a number of days. COUNT(gap_days) skips each customer's first NULL.",
    note: "Arjun: 29 and 58 days, average 43.5. Diya has no orders and drops out at the JOIN; HAVING removes anyone with only one order.",
    code: "WITH g AS (\n  SELECT customer_id, ordered_at,\n         ordered_at - LAG(ordered_at) OVER (PARTITION BY customer_id ORDER BY ordered_at, id) AS gap_days\n  FROM orders\n)\nSELECT c.name, COUNT(gap_days) AS gaps, ROUND(AVG(gap_days), 1) AS avg_gap_days\nFROM g JOIN customers c ON c.id = g.customer_id\nGROUP BY c.name\nHAVING COUNT(gap_days) > 0\nORDER BY avg_gap_days;",
    output: "  name  | gaps | avg_gap_days\n--------+------+--------------\n Chirag |    1 |         35.0\n Bela   |    2 |         42.5\n Arjun  |    2 |         43.5" },
  { n: 4, lvl: "Medium", title: "Best month of each year",
    task: "On monthly_sales, the highest-revenue month of each year (show ties if any).",
    hint: "RANK partitioned by the year: EXTRACT(YEAR FROM month).",
    note: "Top-1 per group (#2) where the group is computed, not stored.",
    code: "WITH r AS (\n  SELECT EXTRACT(YEAR FROM month)::int AS yr, month, revenue,\n         RANK() OVER (PARTITION BY EXTRACT(YEAR FROM month) ORDER BY revenue DESC) AS rnk\n  FROM monthly_sales\n)\nSELECT yr, month, revenue FROM r WHERE rnk = 1 ORDER BY yr;",
    output: "  yr  |   month    | revenue\n------+------------+---------\n 2025 | 2025-12-01 |    2000\n 2026 | 2026-04-01 |    1800" },
  { n: 5, lvl: "Medium", title: "Minutes from first view to first buy",
    task: "For each customer who bought, the minutes between their first view and their first buy.",
    hint: "MIN(ts) FILTER per event kind, then subtract. EXTRACT(EPOCH FROM interval) gives seconds.",
    note: "Arjun 20, Chirag 25. Bela and Diya never bought, so bought_at is NULL and the WHERE drops them.",
    code: "WITH s AS (\n  SELECT user_id,\n         MIN(ts) FILTER (WHERE event = 'view') AS viewed_at,\n         MIN(ts) FILTER (WHERE event = 'buy')  AS bought_at\n  FROM events GROUP BY user_id\n)\nSELECT c.name,\n       (EXTRACT(EPOCH FROM bought_at - viewed_at) / 60)::int AS minutes_to_buy\nFROM s JOIN customers c ON c.id = s.user_id\nWHERE bought_at IS NOT NULL\nORDER BY c.name;",
    output: "  name  | minutes_to_buy\n--------+----------------\n Arjun  |             20\n Chirag |             25" },
  { n: 6, lvl: "Medium", title: "Gap between the top two salary levels",
    task: "For each department, how much more the top salary is than the second-highest distinct salary (empty if there is only one level).",
    hint: "DENSE_RANK per department, then MAX(salary) FILTER (WHERE dr = 1) minus the same for dr = 2.",
    note: "HR has one person, so the dr = 2 value is NULL and so is the difference. Engineering's tie at 120000 counts as one level.",
    code: "WITH r AS (\n  SELECT dept_id, salary,\n         DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS dr\n  FROM employees\n  WHERE salary IS NOT NULL AND dept_id IS NOT NULL\n)\nSELECT d.name,\n       MAX(salary) FILTER (WHERE dr = 1) - MAX(salary) FILTER (WHERE dr = 2) AS gap\nFROM r JOIN departments d ON d.id = r.dept_id\nGROUP BY d.name\nORDER BY d.name;",
    output: "    name     |  gap\n-------------+-------\n Engineering | 30000\n HR          |\n Sales       | 20000" },
  { n: 7, lvl: "Medium", title: "Driver completion rate",
    task: "On the cab tables: for each driver with at least 2 trips, the share of trips completed. Ignore any trip whose client or driver is banned.",
    hint: "LC 262's double join to cab_users, then AVG of a 1/0 flag, HAVING COUNT(*) >= 2.",
    note: "Raj is banned, and Jai's trips are dropped for both Pia and Om. Om: 2 of 3 completed.",
    code: "SELECT d.name AS driver,\n       COUNT(*) AS trips,\n       ROUND(AVG(CASE WHEN t.status = 'completed' THEN 1.0 ELSE 0 END), 2) AS completion_rate\nFROM trips t\nJOIN cab_users c ON c.id = t.client_id AND NOT c.banned\nJOIN cab_users d ON d.id = t.driver_id AND NOT d.banned\nGROUP BY d.name\nHAVING COUNT(*) >= 2\nORDER BY completion_rate DESC, d.name;",
    output: " driver | trips | completion_rate\n--------+-------+-----------------\n Om     |     3 |            0.67\n Pia    |     2 |            0.50" },
  { n: 8, lvl: "Medium", title: "Revenue from first orders vs repeat orders",
    task: "For each month, revenue from customers' first-ever orders and revenue from their later orders.",
    hint: "ROW_NUMBER per customer by date marks the first order (nth = 1); then pivot with two FILTERs.",
    note: "Classic growth question: is revenue coming from new customers or returning ones? From March on, all of it is repeat business.",
    code: "WITH o AS (\n  SELECT date_trunc('month', ordered_at)::date AS month, amount,\n         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY ordered_at, id) AS nth\n  FROM orders\n)\nSELECT month,\n       COALESCE(SUM(amount) FILTER (WHERE nth = 1), 0) AS first_order_revenue,\n       COALESCE(SUM(amount) FILTER (WHERE nth > 1), 0) AS repeat_revenue\nFROM o\nGROUP BY month\nORDER BY month;",
    output: "   month    | first_order_revenue | repeat_revenue\n------------+---------------------+----------------\n 2026-01-01 |                1000 |              0\n 2026-02-01 |                 700 |            800\n 2026-03-01 |                   0 |           1200\n 2026-04-01 |                   0 |           1800" },
  { n: 9, lvl: "Medium", title: "Top customer of each month and their share",
    task: "For each month, the customer who spent the most (ties kept) and what percentage of that month's revenue they made up.",
    hint: "Group to (month, customer) first, then two windows partitioned by month: SUM for the share and RANK for the top.",
    note: "March has one order, so Chirag is 100% of it.",
    code: "WITH cm AS (\n  SELECT date_trunc('month', o.ordered_at)::date AS month, c.name, SUM(o.amount) AS spent\n  FROM orders o JOIN customers c ON c.id = o.customer_id\n  GROUP BY 1, c.name\n), r AS (\n  SELECT month, name, spent,\n         ROUND(100.0 * spent / SUM(spent) OVER (PARTITION BY month), 1) AS share_pct,\n         RANK() OVER (PARTITION BY month ORDER BY spent DESC) AS rnk\n  FROM cm\n)\nSELECT month, name, spent, share_pct FROM r WHERE rnk = 1 ORDER BY month, name;",
    output: "   month    |  name  | spent | share_pct\n------------+--------+-------+-----------\n 2026-01-01 | Bela   |   600 |      60.0\n 2026-02-01 | Chirag |   700 |      46.7\n 2026-03-01 | Chirag |  1200 |     100.0\n 2026-04-01 | Bela   |  1000 |      55.6" },
  { n: 10, lvl: "Hard", title: "The months that make half of 2025's revenue",
    task: "Sort 2025's months from biggest revenue down. Return the smallest set of top months whose revenue adds up to at least half of the year.",
    hint: "A running total in descending order, plus the year total as SUM() OVER (). Keep a row while the total before it was still under half.",
    note: "The 2025 total is 15250, so half is 7625. After the first four months in the sorted list (December, November, March, October) the running total is 6500, still short; adding August reaches 7800, so these five months are the answer. The test running − revenue < total / 2.0 means 'the total before this row was still short'.",
    code: "WITH y AS (\n  SELECT month, revenue,\n         SUM(revenue) OVER (ORDER BY revenue DESC, month\n                            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running,\n         SUM(revenue) OVER () AS total\n  FROM monthly_sales\n  WHERE month >= '2025-01-01' AND month < '2026-01-01'\n)\nSELECT month, revenue, running, ROUND(100.0 * running / total, 1) AS running_pct\nFROM y\nWHERE running - revenue < total / 2.0\nORDER BY revenue DESC, month;",
    output: "   month    | revenue | running | running_pct\n------------+---------+---------+-------------\n 2025-12-01 |    2000 |    2000 |        13.1\n 2025-11-01 |    1600 |    3600 |        23.6\n 2025-03-01 |    1500 |    5100 |        33.4\n 2025-10-01 |    1400 |    6500 |        42.6\n 2025-08-01 |    1300 |    7800 |        51.1" },
  { n: 11, lvl: "Hard", title: "Longest login streak, everyone included",
    task: "Each customer's longest streak of consecutive login days; customers with no logins show 0.",
    hint: "Islands (#8) per user in a CTE, then customers LEFT JOIN that and COALESCE(MAX(len), 0).",
    note: "Diya never logs in. The duplicate 2 March row is removed by DISTINCT before numbering.",
    code: "WITH days AS (\n  SELECT DISTINCT user_id, login_date FROM logins\n), islands AS (\n  SELECT user_id, COUNT(*) AS len\n  FROM (SELECT user_id,\n               login_date - ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY login_date)::int AS grp\n        FROM days) t\n  GROUP BY user_id, grp\n)\nSELECT c.name, COALESCE(MAX(i.len), 0) AS longest_streak\nFROM customers c\nLEFT JOIN islands i ON i.user_id = c.id\nGROUP BY c.id, c.name\nORDER BY longest_streak DESC, c.name;",
    output: "  name  | longest_streak\n--------+----------------\n Chirag |              4\n Arjun  |              3\n Bela   |              1\n Diya   |              0" },
  { n: 12, lvl: "Hard", title: "New vs returning users per day",
    task: "For each login day, how many users logged in for the first time and how many had logged in before.",
    hint: "One row per (user, day), each user's first day from MIN, then two FILTERed counts per day.",
    note: "The two columns of every product's 'new vs returning' chart. Arjun's duplicate login must not count twice, hence the DISTINCT.",
    code: "WITH days AS (\n  SELECT DISTINCT user_id, login_date FROM logins\n), firsts AS (\n  SELECT user_id, MIN(login_date) AS first_day FROM days GROUP BY user_id\n)\nSELECT d.login_date,\n       COUNT(*) FILTER (WHERE d.login_date = f.first_day) AS new_users,\n       COUNT(*) FILTER (WHERE d.login_date > f.first_day) AS returning_users\nFROM days d\nJOIN firsts f ON f.user_id = d.user_id\nGROUP BY d.login_date\nORDER BY d.login_date;",
    output: " login_date | new_users | returning_users\n------------+-----------+-----------------\n 2026-03-01 |         2 |               0\n 2026-03-02 |         1 |               1\n 2026-03-03 |         0 |               2\n 2026-03-04 |         0 |               2\n 2026-03-05 |         0 |               2\n 2026-03-06 |         0 |               1" },
  { n: 13, lvl: "Hard", title: "Session conversion rate",
    task: "Split events into sessions (30-minute timeout). What percentage of sessions contained a buy?",
    hint: "Sessions (#9) first, then one row per session with BOOL_OR(event = 'buy'), then count. BOOL_OR(x) is an aggregate: true if x is true for any row in the group.",
    note: "6 sessions, 2 with a buy. BOOL_OR is true if any row in the group is true.",
    code: "WITH gaps AS (\n  SELECT user_id, event, ts,\n         ts - LAG(ts) OVER (PARTITION BY user_id ORDER BY ts, id) AS gap,\n         id\n  FROM events\n), s AS (\n  SELECT user_id, event,\n         SUM(CASE WHEN gap IS NULL OR gap > INTERVAL '30 minutes' THEN 1 ELSE 0 END)\n           OVER (PARTITION BY user_id ORDER BY ts, id) AS session_no\n  FROM gaps\n), per_session AS (\n  SELECT user_id, session_no, BOOL_OR(event = 'buy') AS has_buy\n  FROM s GROUP BY user_id, session_no\n)\nSELECT COUNT(*) AS sessions,\n       COUNT(*) FILTER (WHERE has_buy) AS sessions_with_buy,\n       ROUND(100.0 * COUNT(*) FILTER (WHERE has_buy) / COUNT(*), 1) AS conversion_pct\nFROM per_session;",
    output: " sessions | sessions_with_buy | conversion_pct\n----------+-------------------+----------------\n        6 |                 2 |           33.3" },
  { n: 14, lvl: "Hard", title: "Every order bigger than the last",
    task: "Customers with at least two orders where each order was strictly larger than their previous one.",
    hint: "LAG per customer; a customer qualifies when no row has amount <= prev.",
    note: "'Every' becomes 'no counter-example': COUNT(*) FILTER (WHERE amount <= prev) = 0. The first order's prev is NULL, and NULL <= x is unknown, so it never counts as a counter-example.",
    code: "WITH o AS (\n  SELECT customer_id, amount,\n         LAG(amount) OVER (PARTITION BY customer_id ORDER BY ordered_at, id) AS prev\n  FROM orders\n)\nSELECT c.name\nFROM o JOIN customers c ON c.id = o.customer_id\nGROUP BY c.name\nHAVING COUNT(*) >= 2\n   AND COUNT(*) FILTER (WHERE amount <= prev) = 0\nORDER BY c.name;",
    output: "  name\n--------\n Arjun\n Chirag" },
  { n: 15, lvl: "Hard", title: "Earning more than the rest of the team",
    task: "Employees who earn more than the average of the other people in their department (themselves excluded).",
    hint: "Team total minus my salary, divided by team count minus 1. NULLIF stops a division by zero for one-person teams.",
    note: "Ravi earns 120000, but the others average (150000 + 120000) / 2 = 135000. Dev is alone in HR, so 'the others' don't exist and his row is NULL, not true.",
    code: "WITH s AS (\n  SELECT name, dept_id, salary,\n         (SUM(salary) OVER (PARTITION BY dept_id) - salary)::numeric\n           / NULLIF(COUNT(salary) OVER (PARTITION BY dept_id) - 1, 0) AS others_avg\n  FROM employees\n  WHERE dept_id IS NOT NULL AND salary IS NOT NULL\n)\nSELECT name, salary, ROUND(others_avg) AS others_avg\nFROM s\nWHERE salary > others_avg\nORDER BY name;",
    output: " name  | salary | others_avg\n-------+--------+------------\n Asha  | 150000 |     120000\n Kabir |  90000 |      70000" },
  { n: 16, lvl: "Hard", title: "Most meetings at once in each room",
    task: "For each room, the largest number of meetings running at the same moment. A meeting that ends exactly when another starts doesn't overlap it.",
    hint: "Turn each meeting into two events: +1 at its start and −1 at its end. A running SUM of those is 'meetings in progress'. At equal times, process ends before starts.",
    note: "Ordering by (at, delta) puts −1 before +1 at the same moment. Sort the other way (delta DESC) and Yamuna wrongly peaks at 3 at 09:30, when the standup's end and the one-on-one's start coincide.",
    code: "WITH edges AS (\n  SELECT room, starts AS at, +1 AS delta FROM meetings\n  UNION ALL\n  SELECT room, ends   AS at, -1 AS delta FROM meetings\n), running AS (\n  SELECT room, at, delta,\n         SUM(delta) OVER (PARTITION BY room ORDER BY at, delta\n                          ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS in_progress\n  FROM edges\n)\nSELECT room, MAX(in_progress) AS peak FROM running GROUP BY room ORDER BY room;",
    output: "  room  | peak\n--------+------\n Ganga  |    2\n Yamuna |    2" },
  { n: 17, lvl: "Hard", title: "A full cart left behind",
    task: "Find sessions (30-minute timeout) that had a cart event but no buy.",
    hint: "Sessions (#9), then GROUP BY session with HAVING BOOL_OR(event = 'cart') AND NOT BOOL_OR(event = 'buy'). BOOL_OR(x) is an aggregate: true if x is true for any row in the group.",
    note: "Bela's second visit: she carted at 10:00 and left. An abandoned-cart email list is exactly this query.",
    code: "WITH gaps AS (\n  SELECT id, user_id, event, ts,\n         ts - LAG(ts) OVER (PARTITION BY user_id ORDER BY ts, id) AS gap\n  FROM events\n), s AS (\n  SELECT user_id, event,\n         SUM(CASE WHEN gap IS NULL OR gap > INTERVAL '30 minutes' THEN 1 ELSE 0 END)\n           OVER (PARTITION BY user_id ORDER BY ts, id) AS session_no\n  FROM gaps\n)\nSELECT c.name, s.session_no\nFROM s JOIN customers c ON c.id = s.user_id\nGROUP BY c.name, s.session_no\nHAVING BOOL_OR(s.event = 'cart') AND NOT BOOL_OR(s.event = 'buy')\nORDER BY c.name, s.session_no;",
    output: " name | session_no\n------+------------\n Bela |          2" },
  { n: 18, lvl: "Hard", title: "Year-to-date revenue vs last year",
    task: "For each month of 2026, revenue from 1 January up to that month (year-to-date), the same figure for 2025, and the growth.",
    hint: "Running SUM partitioned by the year, then join the result to itself on month − 1 year.",
    note: "Year-to-date smooths out a bad month: March alone fell 20% year on year, but the year so far is still up 5.7%.",
    code: "WITH ytd AS (\n  SELECT month, revenue,\n         SUM(revenue) OVER (PARTITION BY date_trunc('year', month)\n                            ORDER BY month\n                            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS ytd\n  FROM monthly_sales\n)\nSELECT t.month, t.ytd, ly.ytd AS last_year_ytd,\n       ROUND(100.0 * (t.ytd - ly.ytd) / ly.ytd, 1) AS ytd_growth_pct\nFROM ytd t\nJOIN ytd ly ON ly.month = t.month - INTERVAL '1 year'\nORDER BY t.month;",
    output: "   month    | ytd  | last_year_ytd | ytd_growth_pct\n------------+------+---------------+----------------\n 2026-01-01 | 1000 |           800 |           25.0\n 2026-02-01 | 2500 |          2000 |           25.0\n 2026-03-01 | 3700 |          3500 |            5.7\n 2026-04-01 | 5500 |          4700 |           17.0" },
];

function PlanBody() {
  const rounds = [1, 2, 3, 4, 5].map((r) => SQL50.filter((p) => p[0] === r).length);
  const mediums = SQL50.filter((p) => p[3] !== "Easy").length;
  return (
    <>
      <Scenario
        title="Drill cards, paper problems, 18 hard problems, one notebook"
        cast={[
          ["the in-page practice", "the 7 drill cards, the 10 paper problems (plus their MySQL rewrites) and the 18 Round 7 problems, all on our tables with solutions"],
          ["LeetCode SQL 50", "optional extra: the Top SQL 50 study plan, all free; choose PostgreSQL in the editor's language menu"],
          ["pattern cards", "one page per pattern (signal words, template, trap), written the first time you meet it"],
          ["the log", "one line per attempt: minutes taken, first-try or not, which edge case you missed"],
          ["the timer", "15 minutes per medium; the target is 80% of mediums inside it"],
          ["the company tables", "your offline sandbox: re-solve each problem's idea on employees before submitting"],
        ]}
      >
        <p>
          The previous six lessons taught the 15 patterns on tiny tables. This lesson is the training plan that makes them
          automatic. The required part is all on this page: the 7 drill cards, 10 problems written on paper (each one worked
          on our tables in a pattern lesson) and rewritten in MySQL syntax, and the 18 harder Round 7 problems with hidden
          solutions. Budget <strong>about 6 hours</strong> for it.
        </p>
        <p>
          The optional extra is LeetCode SQL 50 (rounds 1–5): every problem tagged with its pattern, solved{" "}
          <em>grouped by pattern</em> (not in LeetCode's order), plus the classics outside the list. That is about 10 more
          hours. The pattern lessons' optional practice boxes point at the same problems (they are rounds 2–4 here), so that
          time is counted once, in this plan. If you do it, the roadmap's pace is one problem a day in weeks 5–8, then three
          a week.
        </p>
      </Scenario>

      <h2>The plan at a glance</h2>
      <Flow
        caption={<>Rounds 1–5 (optional, on LeetCode) go through the 50 problems one family at a time, so you meet a pattern several times in a row while its card is fresh. Rounds 6 and 7 are the required part, on this page.</>}
        chart={`flowchart LR
  R1["Round 1 · ${rounds[0]} problems<br/>basics warm-up"] --> R2["Round 2 · ${rounds[1]}<br/>ranking 2–5<br/>+ 177 178 181 182 183 184"]
  R2 --> R3["Round 3 · ${rounds[2]}<br/>time 6–10<br/>+ 601"]
  R3 --> R4["Round 4 · ${rounds[3]}<br/>shaping 1 · 11 · 12 · 15<br/>+ 262"]
  R4 --> R5["Round 5 · ${rounds[4]}<br/>aggregates, strings, regex"]
  R5 --> R6["Round 6 · required<br/>drill cards · 10 on paper<br/>MySQL rewrites"]
  R6 --> R7["Round 7 · required<br/>18 problems on our tables<br/>timed"]`}
      />
      <Table
        head={["Round", "Focus", "Problems", "Hours"]}
        rows={[
          ["1 (optional)", "Basics: WHERE, JOIN, GROUP BY, NULL traps", `${rounds[0]} from SQL 50`, "1.5"],
          ["2 (optional)", "#2 top-N · #3 dedup · #4 anti-join · #5 self-join", `${rounds[1]} + 6 classics`, "3"],
          ["3 (optional)", "#6 LAG · #7 frames · #8 islands · #10 first/retention", `${rounds[2]} + 601`, "2.5"],
          ["4 (optional)", "#1 pivot · #11 fill · #12 division · #15 intervals", `${rounds[3]} + 262`, "2"],
          ["5 (optional)", "Ratios, dates, strings, regex", `${rounds[4]} from SQL 50`, "1"],
          ["6", "Drill cards, paper drill, MySQL rewrites, redo of misses", "7 + 10 + 10 + redo list", "2"],
          ["7", "Harder product-analytics problems on the shop tables", "18 written for this course", "4"],
        ]}
      />

      <h2>All 50, tagged by pattern</h2>
      <p>
        This is SQL 50 in solving order. "basics" means no named pattern, just SQL-1/SQL-2 skills; #9 (sessions), #13
        (hierarchy) and #14 (median) have no SQL 50 problem, which is why the pattern lessons practise them on our own tables.
        Of the 50, {mediums} are Medium or Hard.
      </p>
      <Table
        head={["Round", "LC", "Problem", "Level", "Pattern", "Key move"]}
        rows={SQL50.map(([r, n, t, l, p, k]) => [r, n, t, l, p, k])}
      />
      <Callout kind="tip" title="If the live list changes">
        <p>
          LeetCode occasionally swaps a problem or relabels a difficulty. Trust the live page; the pattern tag and key move
          still apply to any problem with the same shape.
        </p>
      </Callout>

      <h2>The classics outside SQL 50</h2>
      <p>
        These eight are asked so often that the roadmap adds them. They slot into rounds 2–4 next to their pattern.
      </p>
      <Table head={["LC", "Problem", "Level", "Pattern", "Key move"]} rows={CLASSICS} />
      <Points>
        <li>
          <strong>Nth highest salary, three ways</strong> (LIMIT/OFFSET, correlated COUNT(DISTINCT), DENSE_RANK), each
          returning NULL when N is too big: see <a href="#/sql/patterns-rank">Ranking &amp; comparison</a>.
        </li>
        <li>
          <strong>Delete duplicates from a table with no primary key</strong> (ctid in Postgres, or rebuild with DISTINCT):
          same lesson.
        </li>
      </Points>

      <h2>The loop for every problem</h2>
      <Flow
        caption={<>One problem, start to finish. The first box is the skill the interview tests most: naming the pattern in under a minute.</>}
        chart={`flowchart TD
  A["Read the statement once"] --> B["Name the pattern aloud<br/>under 1 minute"]
  B --> C["Grain + sources on paper<br/>one row per ___"]
  C --> D["Write the query<br/>no autocomplete"]
  D --> E["Run in PostgreSQL, submit"]
  E --> F{"Accepted, under 15 min?"}
  F -- "yes" --> G["Log it · next problem"]
  F -- "no" --> H["Which edge case?<br/>tie · NULL · empty · duplicate · gap"]
  H --> I["Fix the pattern card,<br/>add to the redo list"]
  I --> G`}
      />
      <Gantt
        title="A 15-minute medium, minute by minute"
        slots={[
          { label: "name it", from: 0, to: 1 },
          { label: "grain + sources", from: 1, to: 3 },
          { label: "write", from: 3, to: 10 },
          { label: "verify edge cases", from: 10, to: 13 },
          { label: "spare", from: 13, to: 15 },
        ]}
        note="If 'write' runs past minute 10, stop and re-check the grain: a query that keeps growing usually has the wrong driving table."
      />
      <p>Here's the loop on LC 176, re-solved on the company table before submitting:</p>
      <Stepper code="p176" after={<Code id="p176" file="lc176.sql" code={P176} output={` SecondHighestSalary
---------------------
              120000`} />}>
        <Step caption={<><b>Name it (0:30).</b> "Second highest" → pattern #2, Nth highest. Cue the three ways; pick the shortest that returns NULL when missing.</>}>
          <Rows head={["signal", "pattern"]} rows={[["second highest salary", "#2 · Nth highest"]]} />
        </Step>
        <Step line="1,5" caption={<><b>Grain.</b> Exactly one row and one column, even when there is no second salary. That forces the outer <code>SELECT (…)</code> wrapper: a scalar subquery with no rows becomes NULL.</>}>
          <Rows head={["SecondHighestSalary"]} rows={[["one value, or NULL"]]} />
        </Step>
        <Step line="2-3" caption={<><b>Sources and filter.</b> employees; drop Nina's NULL, which Postgres would sort first in DESC.</>}>
          <Rows head={["name", "salary"]} rows={EMP_ROWS.map((r) => [r[1], r[4]])} dim={[7]} />
        </Step>
        <Step line="1,4" caption={<><b>Shape.</b> DISTINCT so the 120000 tie counts once; sort high to low.</>}>
          <Rows head={["salary"]} rows={[[150000], [120000], [90000], [70000], [65000]]} />
        </Step>
        <Step line={5} caption={<><b>Take it, then verify.</b> Skip 1, keep 1: 120000. Edge cases: a tie at the top would still give the next distinct value; a one-employee table gives NULL. Submit.</>}>
          <Rows head={["salary"]} rows={[[150000], [120000], [90000], [70000], [65000]]} hl={[2]} dim={[1, 3, 4, 5]} />
        </Step>
      </Stepper>

      <h2>Timing targets</h2>
      <Table
        head={["What", "Target", "How you know"]}
        rows={[
          ["Name the pattern", "under 1 minute", "the 'name the pattern' cards below: 7 in 7 minutes"],
          ["Easy", "under 8 minutes (a guide, not a roadmap rule)", "your log"],
          ["Medium", "80% or more in under 15 minutes", `at least ${Math.ceil(mediums * 0.8)} of the ${mediums} Medium/Hard problems in the log`],
          ["Hard", "under 30 minutes, unseen", "Tier 2: hard problems lesson"],
          ["Paper set", "5 problems in 45 minutes", "SQL-5 and the revision kit"],
        ]}
      />
      <Code
        id="log"
        file="sql50-log.txt"
        code={`date        LC    pattern  min  first-try  missed
2026-12-01  176   #2        9   no         NULL when missing (no outer SELECT)
2026-12-01  185   #2       14   yes        -
2026-12-02  197   #5        6   yes        -
2026-12-02  1321  #7       21   no         partial windows on the first 6 days`}
        note="A template, not output: one line per attempt. Anything over 15 minutes or not first-try goes on the redo list for round 6 and the revision kit."
      />

      <h2>Write 10 on paper first</h2>
      <p>
        Live rounds often use a plain editor or a shared doc with no autocomplete and no "Run". People who solve everything
        on LeetCode then fail on a missing comma. Before round 6, write these ten <em>by hand</em> (paper or a plain text
        file), then type them into psql unchanged and count the errors. Aim for zero by the tenth. Each one is a problem
        already worked in a pattern lesson on our tables, so you can check your paper answer against that lesson's query
        and output. The LeetCode number is the same problem's online version, if you want it (optional).
      </p>
      <Table
        head={["#", "Problem on our tables (solution in that lesson)", "Pattern it rehearses", "LC (optional)"]}
        rows={[
          ["1", <>Second-highest salary on <code>employees</code>, NULL if there is none (<a href="#/sql/patterns-rank">Ranking &amp; comparison</a>, way 1)</>, "#2 Nth highest with the NULL wrapper", "176"],
          ["2", <>Each department's top 3 salaries, ties kept (<a href="#/sql/patterns-rank">Ranking &amp; comparison</a>: the top-1 query with ≤ 3)</>, "#2 DENSE_RANK per group in a CTE", "185"],
          ["3", <>Delete Arjun's retried duplicate in <code>events</code>, inside BEGIN … ROLLBACK (<a href="#/sql/patterns-rank">Ranking &amp; comparison</a>)</>, "#3 DELETE … USING self-join", "196"],
          ["4", <>Days in <code>weather</code> warmer than the day before (<a href="#/sql/patterns-rank">Ranking &amp; comparison</a>)</>, "#5 self-join on date + 1", "197"],
          ["5", <>Users in <code>logins</code> with a streak of at least 3 days (<a href="#/sql/patterns-time">Time-series I</a>)</>, "#8 islands or LAG/LEAD", "180"],
          ["6", <>Each customer's order revenue per month, as columns (<a href="#/sql/patterns-shape">Shaping I</a>)</>, "#1 conditional aggregation", "1193"],
          ["7", <>Every customer × every month, with 0 where they ordered nothing (<a href="#/sql/patterns-shape">Shaping I</a>)</>, "#11 CROSS JOIN + LEFT JOIN", "1280"],
          ["8", <>Day-1 retention from <code>logins</code> (<a href="#/sql/patterns-time-2">Time-series II</a>)</>, "#10 first event + next-day check", "550"],
          ["9", <>Customers who did every kind of event (<a href="#/sql/patterns-shape">Shaping I</a>)</>, "#12 HAVING COUNT(DISTINCT) = total", "1045"],
          ["10", <>A 3-month moving average of revenue, full windows only (<a href="#/sql/patterns-time">Time-series I</a>, "Write it")</>, "#7 moving window, full windows only", "1321"],
        ]}
      />
      <Callout kind="trap" title="The paper mistakes that cost the most">
        <p>
          A non-aggregated column missing from GROUP BY. A SELECT alias used in WHERE. A window function in WHERE.{" "}
          <code>= NULL</code>. A missing <code>RECURSIVE</code>. <code>OVER ORDER BY x</code> without parentheses. A trailing
          comma before FROM. A LEFT JOIN filtered in WHERE. Integer division in a percentage. Check your sheet for each of
          these before you "run" it.
        </p>
      </Callout>

      <h2>The MySQL second pass</h2>
      <p>
        LeetCode's default engine is MySQL, and many online assessments only offer MySQL. After the paper drill, rewrite all
        ten paper answers in MySQL 8 syntax, on paper, using the table below (they were chosen because they hit the most
        dialect differences). Running them on a MySQL engine, such as LeetCode's, is optional. The general differences (FULL OUTER JOIN, NULL sort order, integer division, DATE_ADD and DATEDIFF,
        month buckets, generate_series, error 1093) are in the table in{" "}
        <a href="#/sql/sql-mcq">MySQL, Oracle and the MCQ drill</a>. These are the extra ones the patterns hit, per
        the MySQL 8 manual:
      </p>
      <Table
        head={["PostgreSQL", "MySQL 8"]}
        rows={[
          [<code>COUNT(*) FILTER (WHERE c)</code>, <><code>SUM(CASE WHEN c THEN 1 ELSE 0 END)</code>, or <code>SUM(c)</code> (a comparison is 1/0)</>],
          [<code>x::numeric</code>, <code>CAST(x AS DECIMAL(10,2))</code>],
          [<><code>d + 1</code> on a <code>date</code> is the next day</>, <><code>d + 1</code> turns the date into the number YYYYMMDD and adds 1: 2026-03-31 + 1 = 20260332, so a LC 197 join on <code>recordDate + 1</code> misses month ends. Use <code>DATE_ADD(d, INTERVAL 1 DAY)</code> or <code>DATEDIFF(a, b) = 1</code></>],
          [<code>DISTINCT ON (…)</code>, "ROW_NUMBER() = 1 in a CTE"],
          [<code>STRING_AGG(x, ',' ORDER BY x)</code>, <code>GROUP_CONCAT(x ORDER BY x SEPARATOR ',')</code>],
          [<code>DELETE FROM t a USING t b WHERE …</code>, <code>DELETE a FROM t a JOIN t b ON … WHERE …</code>],
          [<><code>ctid</code></>, "no equivalent: add an id column"],
          [<><code>~</code> regex, <code>ILIKE</code></>, <><code>REGEXP</code>; LIKE is case-insensitive under the default collation</>],
        ]}
      />
      <Compare>
        <Side title="Portable: runs on both (checked on Postgres)">
          <Code
            id="portable"
            file="psql"
            code={`SELECT to_char(ordered_at, 'YYYY-MM') AS month,
       COUNT(*) AS orders,
       SUM(CASE WHEN amount >= 700 THEN 1 ELSE 0 END) AS big_orders,
       SUM(CASE WHEN amount >= 700 THEN amount ELSE 0 END) AS big_revenue
FROM orders
GROUP BY 1
ORDER BY 1;`}
            output={`  month  | orders | big_orders | big_revenue
---------+--------+------------+-------------
 2026-01 |      2 |          0 |           0
 2026-02 |      3 |          1 |         700
 2026-03 |      1 |          1 |        1200
 2026-04 |      2 |          2 |        1800`}
            note="Only to_char is Postgres-specific here; the CASE sums are standard SQL."
          />
        </Side>
        <Side title="MySQL 8 version (not run here)">
          <Code
            id="mysql"
            file="mysql.sql"
            code={`SELECT DATE_FORMAT(ordered_at, '%Y-%m') AS month,
       COUNT(*) AS orders,
       SUM(amount >= 700) AS big_orders,
       SUM(CASE WHEN amount >= 700 THEN amount ELSE 0 END) AS big_revenue
FROM orders
GROUP BY month
ORDER BY month;`}
            note="Written from the MySQL 8 manual (DATE_FORMAT, boolean-as-integer, GROUP BY a SELECT alias); MySQL isn't installed here, so no output is shown. It should print the same four rows."
          />
        </Side>
      </Compare>

      <h2>Name the pattern (1 minute each)</h2>
      <p>Cover the answers. Read each statement once and say the pattern number and the key move.</p>
      <Trap n={1} title="Price on a date" tag="drill" q="For each product, its price on 1 March. Products whose price never changed before then cost the default 10.">
        <p>
          <strong>#3, latest as of a date</strong>: keep each product's newest change on or before 1 March (ROW_NUMBER, or MAX
          date and join back), then UNION / COALESCE the default for products with none. (Shape of LC 1164.)
        </p>
      </Trap>
      <Trap n={2} title="Five days running" tag="drill" q="Users who opened the app on at least 5 consecutive days.">
        <p>
          <strong>#8, gaps and islands</strong>: dedupe days, <code>day − ROW_NUMBER()</code> per user, HAVING COUNT(*) ≥ 5.
        </p>
      </Trap>
      <Trap n={3} title="Every store, every weekday" tag="drill" q="Number of sales for every store on every weekday, showing 0 where a store sold nothing.">
        <p>
          <strong>#11, cartesian fill</strong>: stores CROSS JOIN 7 weekdays, LEFT JOIN sales, COUNT a sales column.
        </p>
      </Trap>
      <Trap n={4} title="Second purchase" tag="drill" q="What fraction of new customers bought again within 7 days of their first purchase?">
        <p>
          <strong>#10, first event + retention</strong>: MIN(date) per customer, EXISTS a purchase in (first, first + 7], divide
          as numeric.
        </p>
      </Trap>
      <Trap n={5} title="Best paid, ties included" tag="drill" q="The best-paid person in each team; if two tie, show both.">
        <p>
          <strong>#2, top-N per group</strong>: DENSE_RANK (or RANK) per team = 1. Not ROW_NUMBER: it would drop one of the
          tied pair.
        </p>
      </Trap>
      <Trap n={6} title="Clashing bookings" tag="drill" q="Find pairs of bookings of the same car that overlap in time.">
        <p>
          <strong>#15, interval overlap</strong>: self-join on car, <code>a.id &lt; b.id AND a.start &lt; b.end AND b.start &lt; a.end</code>.
        </p>
      </Trap>
      <Trap n={7} title="Played everyone" tag="drill" q="Teams that have played against every other team in the league.">
        <p>
          <strong>#12, relational division</strong>: per team, COUNT(DISTINCT opponent) = (number of teams − 1).
        </p>
      </Trap>

      <h2>Round 7: 18 harder problems on the shop tables</h2>
      <p>
        SQL 50 stops at medium. Product-analytics interviews (the DataLemur and StrataScratch style) go one level up: two or
        three patterns stacked in one question. These 18 were written for this course on the shop and company tables, so you
        can check every answer in psql. Load the company script from lesson 1 and the shop script below first.
      </p>
      <ShopSetup />
      <Table
        head={["Level", "Problems", "Patterns they stack"]}
        rows={[
          ["Medium", "1–9", "window over GROUP BY, LAG, top-1 per group, conditional aggregation"],
          ["Hard", "10–18", "running totals with a stop rule, islands + anti-join, sessions + aggregation, event counting"],
        ]}
      />
      <p>
        Give yourself 15 minutes for a Medium and 25 for a Hard, the same boxes as the revision kit. Name the patterns before
        you type, write one CTE per step, and run each CTE alone. Open the hint only after 10 minutes stuck, the solution only
        after you have an answer.
      </p>
      {HARD.map((h) => (
        <Exercise
          key={h.n}
          title={`Problem ${h.n} · ${h.lvl} · ${h.title}`}
          hint={<>{h.hint}</>}
          solution={<Code id={`hard-${h.n}`} file={`problem_${h.n}.sql`} code={h.code} output={h.output} note={h.note} />}
        >
          <p>{h.task}</p>
        </Exercise>
      ))}

      <h2>Interview questions</h2>
      <QA level="basic" q="How did you prepare for SQL rounds?">
        <p>
          <strong>Definition:</strong> by pattern, not by problem count. <strong>Mechanism:</strong> I grouped LeetCode SQL 50
          and the classic problems into 15 patterns, wrote a card per pattern (signal words, template, trap), timed myself
          (mediums under 15 minutes) and redid every miss. <strong>Trade-off:</strong> fewer problems solved than grinding
          randomly, but I can recognise an unseen problem's shape. <strong>Example:</strong> "Nth highest" is DENSE_RANK in a
          CTE with a NULL-safe wrapper, and I can write it three ways.
        </p>
      </QA>
      <QA level="mid" q="You're stuck 10 minutes into a live SQL question. What do you do?">
        <p>
          <strong>Approach:</strong> fall back to the method. <strong>Mechanism:</strong> say the grain aloud ("one row per
          department"), sketch the expected output on 3–4 sample rows, and build the query in CTE steps you can run one at a
          time, checking each intermediate result. <strong>Trade-off:</strong> a correct multi-step CTE beats a clever
          one-liner you can't debug; you can tidy it afterwards. <strong>Example:</strong> for retention, first output each
          user's first day, then the came-back flag, then the ratio, exactly as the stepper in the time lesson does.
        </p>
      </QA>
      <QA level="mid" q="Name differences between PostgreSQL and MySQL that change how you write interview SQL.">
        <p>
          <strong>Definition:</strong> both are SQL, but dialects differ in functions, types and NULL ordering.{" "}
          <strong>Mechanism:</strong> Postgres has FILTER, <code>::</code> casts, DISTINCT ON, generate_series, FULL OUTER JOIN
          and integer division for int/int; MySQL (per its manual) uses SUM(CASE…), CAST, ROW_NUMBER, recursive CTEs, UNION of
          LEFT and RIGHT joins, and returns decimals for <code>/</code>. <strong>Trade-off:</strong> writing portable SQL (CASE,
          CAST, window functions) costs a little brevity but works in any assessment. <strong>Example:</strong> a percentage
          that's 0 on Postgres because of integer division is correct on MySQL, so always multiply by 100.0.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 6 hours required, plus about 10 optional)">
        <p>
          Everything needed to finish this lesson is on this page: the 7 drill cards, the 10 paper problems (then rewrite 10
          of them in MySQL syntax using the table above), and the 18 Round 7 problems on the shop and company tables, first
          untimed, then timed. Keep the log for all of it, and redo anything that took over 15 minutes.
        </p>
        <p>
          <strong>Optional extra</strong> (about 10 hours, recommended if you have the time, not needed to finish this lesson): rounds 1–5,
          all 50 problems of LeetCode SQL 50 (leetcode.com/studyplan/top-sql-50) in PostgreSQL in the round order above, plus
          the classics 177, 178, 181, 182, 183, 184, 262 and 601 in their rounds. Good targets there: all 50 accepted, and 80%
          of the Medium/Hard ones in under 15 minutes. You can also run your MySQL rewrites on LeetCode's MySQL engine.
        </p>
      </Callout>

      <Recap
        items={[
          <>The required work is on this page: 7 drill cards, 10 paper problems with MySQL rewrites, and the 18 Round 7 problems. LeetCode SQL 50 by pattern is the optional extra.</>,
          <>Every problem: name the pattern in under a minute, grain and sources on paper, then write.</>,
          <>Log minutes and misses; anything over 15 minutes goes on the redo list.</>,
          <>Write 10 on paper before live rounds; syntax, not logic, is what fails people there.</>,
          <>Do a MySQL pass: FILTER, casts, date functions, integer division and NULL ordering all differ.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Round 7: you solved all 18 problems in psql with outputs matching the solutions, at least 12 of them inside the time box (15 min Medium, 25 min Hard), each tagged with its pattern in your log.</>,
          <>You checked each of your 10 paper answers against the worked query in its pattern lesson, and fixed every mistake.</>,
          <>Your log has a line for every attempt (minutes, first try or not, edge case missed), and everything over 15 minutes was redone.</>,
          <>You name the pattern for all 7 drill cards above in under 7 minutes total.</>,
          <>You wrote the 10 paper problems with no syntax errors by the last one, and rewrote 10 in MySQL syntax using the table above.</>,
        ]}
      />
    </>
  );
}

export const SQL_PATTERNS: CoreLesson[] = [
  {
    id: "pattern-method",
    title: "How to solve any SQL problem",
    module: "SQL-4 · Patterns",
    step: "SQL-4",
    tier: 1,
    lede: "A 5-step method (grain, sources, filter, shape, verify) and a map from the words in a question to the 15 SQL patterns.",
    Body: MethodBody,
  },
  {
    id: "patterns-rank",
    title: "Ranking & comparison patterns",
    module: "SQL-4 · Patterns",
    step: "SQL-4",
    tier: 1,
    lede: "Top-N per group and Nth highest, dedup and keep-latest, anti-joins, and self-join comparisons, each as a pattern card with a worked example.",
    Body: RankBody,
  },
  {
    id: "patterns-time",
    title: "Time-series patterns I: growth, running totals, streaks",
    module: "SQL-4 · Patterns",
    step: "SQL-4",
    tier: 1,
    lede: "Growth with LAG, running totals and moving averages, and gaps & islands (streaks), step by step on real rows.",
    Body: TimeBody,
  },
  {
    id: "patterns-time-2",
    title: "Time-series patterns II: sessions, funnels, retention",
    module: "SQL-4 · Patterns",
    step: "SQL-4",
    tier: 1,
    lede: "Sessionization, first event, funnels (including 'converted within N days'), retention and cohorts, plus an optional deep dive on rolling distinct users (DAU/WAU/MAU).",
    Body: Time2Body,
  },
  {
    id: "patterns-shape",
    title: "Shaping patterns I: pivot, fill, division",
    module: "SQL-4 · Patterns",
    step: "SQL-4",
    tier: 1,
    lede: "Pivot (conditional aggregation), cartesian fill with zeros, and relational division: answers shaped differently from the tables.",
    Body: ShapeBody,
  },
  {
    id: "patterns-shape-2",
    title: "Shaping patterns II: trees, medians, intervals",
    module: "SQL-4 · Patterns",
    step: "SQL-4",
    tier: 1,
    lede: "Recursive hierarchies, median and percentiles, interval overlap, and merging overlapping intervals into busy blocks.",
    Body: Shape2Body,
  },
  {
    id: "sql50-plan",
    title: "Practice plan: SQL 50 by pattern",
    module: "SQL-4 · Patterns",
    step: "SQL-4",
    tier: 1,
    lede: "About 6 hours of practice on our own tables: 7 drill cards, 10 paper problems with MySQL rewrites, and 18 harder timed problems. LeetCode SQL 50, tagged by pattern, is the optional extra.",
    Body: PlanBody,
  },
];
