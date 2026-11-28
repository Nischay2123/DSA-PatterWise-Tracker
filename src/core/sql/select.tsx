import { Callout, Code, Compare, Deep, Exercise, Flow, OSTabs, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";
import { COMPANY_SQL, DEPT_HEAD, DEPT_ROWS, EMP_HEAD, EMP_ROWS } from "./data";

// SQL-1, lesson 1: reading one table. Every query here was run on PostgreSQL 18
// against COMPANY_SQL; the result tables are its real output.

const MAIN = `SELECT name, salary            -- 3. keep only these columns
FROM employees                 -- 1. start with every row of the table
WHERE salary > 100000          -- 2. throw away rows that fail the test
ORDER BY salary DESC, name     -- 4. sort what is left
LIMIT 2;                       -- 5. keep the first 2`;


function SelectBody() {
  return (
    <>
      <Scenario
        title="Your first week at a 7-person startup"
        cast={[
          ["employees", "one row per person: who they are, their team, their manager, their salary"],
          ["departments", "the four teams; Legal has nobody yet"],
          ["Nina", "joined last week: no team and no salary entered yet (NULL)"],
          ["Ravi & Meera", "same salary, 120000: watch what happens when we sort"],
        ]}
      >
        <p>
          HR hands you the company database and keeps asking questions: <em>who earns more than 1 lakh a month?</em>,{" "}
          <em>who are the top two earners?</em>, <em>who hasn't got a salary yet?</em> Every question in this lesson is
          answered with one <code>SELECT</code> on these two tables. Later lessons reuse the same seven people, so learn
          them once.
        </p>
      </Scenario>

      <h2>Tables, rows, columns, keys</h2>
      <p>
        A <strong>table</strong> is a grid. Each <strong>row</strong> is one thing (one employee); each{" "}
        <strong>column</strong> is one fact about it (their salary). The <strong>primary key</strong> (<code>id</code>) is
        the column that is unique for every row, so you can always point at exactly one person. A{" "}
        <strong>foreign key</strong> (<code>dept_id</code>) holds another table's primary key: it says "this employee
        belongs to department 1". <code>manager_id</code> points back into the same table: Ravi's manager is employee 1,
        Asha.
      </p>
      <Compare>
        <Side title="employees">
          <Rows head={EMP_HEAD} rows={EMP_ROWS} hl={[7]} note="Row 7 (Nina): dept_id and salary are NULL, meaning 'unknown / not filled yet'." />
        </Side>
        <Side title="departments">
          <Rows head={DEPT_HEAD} rows={DEPT_ROWS} note="Legal (id 4): no employee points at it." />
        </Side>
      </Compare>
      <Flow
        caption={<>How the two tables point at each other. Arrows follow the foreign keys: each employee's <code>dept_id</code> names a department, each <code>manager_id</code> names another employee.</>}
        chart={`flowchart LR
  E["employees<br/>id · name · salary"] -- "dept_id → id" --> D["departments<br/>id · name"]
  E -- "manager_id → id" --> E`}
      />

      <h2>Set up once (about 15 minutes)</h2>
      <p>
        You need two things: <strong>PostgreSQL</strong> (the database server, which stores the tables) and{" "}
        <strong>psql</strong> (a terminal program where you type SQL and see results). Pick your operating system:
      </p>
      <OSTabs
        title="Install PostgreSQL and open psql"
        mac={
          <>
            <p>
              <strong>Option A, Postgres.app (easiest):</strong> download it from <a href="https://postgresapp.com">postgresapp.com</a>,
              drag it to Applications, open it and click <em>Initialize</em>. Then make the <code>psql</code> command available
              in Terminal:
            </p>
            <Code id="mac-app" file="terminal" code={`sudo mkdir -p /etc/paths.d
echo /Applications/Postgres.app/Contents/Versions/latest/bin | sudo tee /etc/paths.d/postgresapp
# close Terminal, open a new one, then:
psql`} />
            <p>
              <strong>Option B, Homebrew:</strong>
            </p>
            <Code id="mac-brew" file="terminal" code={`brew install postgresql@18
brew services start postgresql@18
echo 'export PATH="$(brew --prefix postgresql@18)/bin:$PATH"' >> ~/.zshrc
# open a new Terminal, then:
psql postgres`} />
          </>
        }
        windows={
          <>
            <p>
              Download the <strong>EDB installer</strong> from <a href="https://www.postgresql.org/download/windows/">postgresql.org/download/windows</a>{" "}
              and run it. Keep the default port 5432, and choose a password for the <code>postgres</code> user (write it
              down: psql asks for it). You can untick Stack Builder.
            </p>
            <p>
              Put psql on your PATH so any terminal can find it: Start → type <em>environment variables</em> → Edit the
              system environment variables → Environment Variables → under "User variables" select <code>Path</code> → Edit
              → New → <code>C:\Program Files\PostgreSQL\18\bin</code> → OK. Open a <em>new</em> PowerShell window:
            </p>
            <Code id="win-psql" file="terminal (PowerShell)" code={`psql -U postgres
# type the password you chose during install`} />
            <p>
              No luck with PATH? The installer also adds <em>SQL Shell (psql)</em> to the Start menu; press Enter at each
              prompt and type your password.
            </p>
          </>
        }
        linux={
          <>
            <p>
              On Ubuntu or Debian (also inside WSL2 on Windows):
            </p>
            <Code id="linux-apt" file="terminal" code={`sudo apt update
sudo apt install postgresql
sudo service postgresql start          # needed on WSL2; systemd starts it on a normal install
sudo -u postgres createuser --superuser "$USER"
createdb "$USER"
psql`} />
            <p>
              The <code>createuser</code> line makes a database user with your login name, so plain <code>psql</code> works
              without switching users.
            </p>
          </>
        }
      />
      <p>
        <strong>Load the company dataset.</strong> Click <em>Copy</em> on the script below, save it as{" "}
        <code>company.sql</code> in the folder where you start psql, and load it with <code>\i company.sql</code> (on
        Windows give the full path with forward slashes, like <code>\i C:/Users/you/company.sql</code>). Pasting the script
        straight into psql works too. Every query in the SQL course runs on it, and re-running it resets the tables.
      </p>
      <Code id="setup" file="company.sql" code={COMPANY_SQL} />
      <p>
        Check it worked: <code>SELECT count(*) FROM employees;</code> should print <code>7</code>. Type <code>\q</code> to
        leave psql.
      </p>

      <h2>Reading columns: SELECT … FROM</h2>
      <p>
        <code>SELECT</code> names the columns you want; <code>FROM</code> names the table. <code>*</code> means every
        column. You can also compute new columns and rename them with <code>AS</code>.
      </p>
      <Code
        id="yearly"
        file="psql"
        code={`SELECT name, salary * 12 AS yearly
FROM employees
WHERE dept_id = 2;`}
        output={` name  | yearly
-------+---------
 Kabir | 1080000
 Zoya  |  840000`}
      />
      <Callout kind="trap" title="Trap: integer division">
        <p>
          <code>salary</code> is an <code>int</code>, so <code>salary / 12</code> throws away the remainder: Zoya's 70000 /
          12 gives <code>5833</code>, not 5833.33. Write <code>salary / 12.0</code> (or <code>salary::numeric / 12</code>) when
          you want decimals. <code>::</code> is Postgres shorthand for "convert to this type": <code>salary::numeric</code> turns
          the whole number into a decimal number first. You'll see it again, for example <code>::int</code> to turn a decimal
          back into a whole number.
        </p>
      </Callout>

      <h2>Filtering rows: WHERE</h2>
      <p>
        <code>WHERE</code> keeps a row only if its test is <strong>true</strong>. Tests use <code>=</code>,{" "}
        <code>&lt;&gt;</code> (not equal), <code>&lt;</code>, <code>&gt;=</code>…, combined with <code>AND</code>,{" "}
        <code>OR</code>, <code>NOT</code>, plus a few shortcuts:
      </p>
      <Points>
        <li>
          <code>dept_id IN (2, 3)</code> is <code>dept_id = 2 OR dept_id = 3</code> → Kabir, Zoya, Dev.
        </li>
        <li>
          <code>hired_on BETWEEN '2020-01-01' AND '2021-12-31'</code> includes both ends → Ravi, Kabir, Meera. Fine for a{" "}
          <code>date</code> column, but see the warning below for date-and-time columns.
        </li>
        <li>
          <code>name LIKE '%a'</code>: <code>%</code> is "any characters", <code>_</code> is "exactly one" → names ending in
          a: Asha, Meera, Zoya, Nina.
        </li>
      </Points>
      <Callout kind="warn" title="Dates with a time: use a half-open range">
        <p>
          A <code>timestamp</code> column stores a date <em>and</em> a time, like <code>2021-12-31 15:30</code>. The
          literal <code>'2021-12-31'</code> means midnight at the very start of that day, so{" "}
          <code>BETWEEN '2020-01-01' AND '2021-12-31'</code> silently skips everything later on 31 December:
        </p>
        <Code
          id="betweents"
          file="psql"
          code={`SELECT TIMESTAMP '2021-12-31 15:30'
       BETWEEN '2020-01-01' AND '2021-12-31' AS between_says;`}
          output={` between_says
--------------
 f`}
        />
        <p>
          The safe habit is a <strong>half-open range</strong>: "from the start, up to but not including the next start".
          It works the same for <code>date</code> and <code>timestamp</code> columns:
        </p>
        <Code
          id="halfopen"
          file="psql"
          code={`SELECT name, hired_on
FROM employees
WHERE hired_on >= '2020-01-01'
  AND hired_on <  '2022-01-01'
ORDER BY hired_on;`}
          output={` name  |  hired_on
-------+------------
 Ravi  | 2020-07-15
 Kabir | 2020-11-01
 Meera | 2021-01-10`}
        />
      </Callout>

      <h2>The one query to understand everything</h2>
      <p>
        "Who are the top two earners above 1 lakh?" You <em>write</em> the clauses in the order SELECT, FROM, WHERE, ORDER BY,
        LIMIT, but the database <em>runs</em> them in a different order. The numbers in the comments give the real order. Step
        through it and watch the rows change.
      </p>
      <Stepper code="main" after={<Code id="main" file="top_earners.sql" code={MAIN} />}>
        <Step line={2} caption={<><b>FROM employees</b>: start with all 7 rows and all 6 columns. Nothing is filtered yet.</>}>
          <Rows title="after FROM" head={EMP_HEAD} rows={EMP_ROWS} />
        </Step>
        <Step line={3} caption={<><b>WHERE salary &gt; 100000</b> tests each row. Kabir, Zoya and Dev fail. Nina's salary is NULL, so the test is <em>unknown</em>, and unknown is not true, so Nina goes too.</>}>
          <Rows title="after WHERE" head={EMP_HEAD} rows={EMP_ROWS} dim={[4, 5, 6, 7]} />
        </Step>
        <Step line={1} caption={<><b>SELECT name, salary</b> keeps just these two of the six columns from the 3 surviving rows. id, dept_id, manager_id and hired_on disappear from the output.</>}>
          <Rows title="after SELECT" head={["name", "salary"]} rows={[["Asha", 150000], ["Ravi", 120000], ["Meera", 120000]]} />
        </Step>
        <Step line={4} caption={<><b>ORDER BY salary DESC, name</b>: highest salary first. Ravi and Meera tie on salary, so the second key, <code>name</code>, breaks the tie: M before R.</>}>
          <Rows title="after ORDER BY" head={["name", "salary"]} rows={[["Asha", 150000], ["Meera", 120000], ["Ravi", 120000]]} />
        </Step>
        <Step line={5} caption={<><b>LIMIT 2</b> keeps the first two rows of the sorted result. That's the answer.</>}>
          <Rows title="result" head={["name", "salary"]} rows={[["Asha", 150000], ["Meera", 120000], ["Ravi", 120000]]} hl={[1, 2]} dim={[3]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>The order a database logically runs these clauses. Remember it: it explains why you can't use a SELECT alias inside WHERE (WHERE runs before SELECT names it), but you can use a bare alias in ORDER BY. The full order, which later lessons fill in, is FROM → WHERE → GROUP BY → HAVING → window functions → SELECT → DISTINCT → ORDER BY → LIMIT.</>}
        chart={`flowchart LR
  F["1 · FROM employees<br/>7 rows"] --> W["2 · WHERE salary > 100000<br/>3 rows"]
  W --> S["3 · SELECT name, salary<br/>2 columns"]
  S --> O["4 · ORDER BY salary DESC, name"]
  O --> L["5 · LIMIT 2<br/>Asha, Meera"]`}
      />

      <h3>What ORDER BY can see</h3>
      <p>
        ORDER BY runs after SELECT, but it is not limited to the selected columns. It can sort by any column of the FROM
        table, plus the names (aliases) that SELECT gave. Here we sort by <code>hired_on</code>, which is not in the output:
      </p>
      <Code
        id="orderhidden"
        file="psql"
        code={`SELECT name, salary
FROM employees
WHERE salary > 100000
ORDER BY hired_on;`}
        output={` name  | salary
-------+--------
 Asha  | 150000
 Ravi  | 120000
 Meera | 120000`}
        note="Asha joined in 2019, Ravi in 2020, Meera in 2021. The hired_on column is used for sorting, then hidden."
      />
      <p>
        One catch with aliases: ORDER BY accepts an alias only on its own. Put the alias inside a calculation and Postgres
        no longer recognises it:
      </p>
      <Compare>
        <Side kind="good" title="Bare alias: works">
          <Code
            id="aliasok"
            file="psql"
            code={`SELECT name, salary * 12 AS yearly
FROM employees
WHERE dept_id = 2
ORDER BY yearly;`}
            output={` name  | yearly
-------+---------
 Zoya  |  840000
 Kabir | 1080000`}
          />
        </Side>
        <Side kind="bad" title="Alias inside an expression: error">
          <Code
            id="aliasexpr"
            file="psql"
            code={`SELECT name, salary * 12 AS yearly
FROM employees
WHERE dept_id = 2
ORDER BY yearly + 1;`}
            output={`ERROR:  column "yearly" does not exist
LINE 4: ORDER BY yearly + 1;
                 ^`}
            outputKind="compile"
          />
        </Side>
      </Compare>
      <p>
        Fix: repeat the expression (<code>ORDER BY salary * 12 + 1</code>). The rule in one line: ORDER BY sees the FROM
        columns plus bare output aliases. Only <code>SELECT DISTINCT</code> limits it to the selected columns (you'll see why
        in the DISTINCT section below).
      </p>

      <h2>NULL: the value that isn't a value</h2>
      <p>
        <code>NULL</code> marks a missing value. It has two everyday readings: <em>unknown</em> (Nina has a salary, HR
        just hasn't entered it) or <em>not applicable</em> (Asha has no manager at all, so her <code>manager_id</code> is
        NULL). SQL treats both the same way, as unknown.
      </p>
      <p>
        Comparing anything with unknown gives <em>unknown</em>, never true or false.{" "}
        <code>WHERE</code> keeps only rows whose test is <em>true</em>, so unknown rows silently disappear. That causes more
        wrong answers in interviews than any other SQL rule.
      </p>
      <Compare>
        <Side kind="bad" title="Looks right, returns nothing">
          <Code id="eqnull" file="psql" code={`SELECT name FROM employees
WHERE salary = NULL;`} output={` name
------
(0 rows)`} />
        </Side>
        <Side kind="good" title="The only way to test for NULL">
          <Code id="isnull" file="psql" code={`SELECT name FROM employees
WHERE salary IS NULL;`} output={` name
------
 Nina`} />
        </Side>
      </Compare>
      <Flow
        caption={<>What WHERE does with each row, using Nina (salary NULL) and Ravi (120000) against <code>salary &lt;&gt; 120000</code>. Nina isn't 120000, but she still disappears.</>}
        chart={`flowchart TD
  R["row: Ravi, salary 120000"] --> T1{"120000 <> 120000 ?"}
  T1 -- "false" --> X1["dropped"]
  N["row: Nina, salary NULL"] --> T2{"NULL <> 120000 ?"}
  T2 -- "unknown" --> X2["dropped too<br/>unknown is not true"]
  K["row: Kabir, salary 90000"] --> T3{"90000 <> 120000 ?"}
  T3 -- "true" --> OK["kept"]`}
      />
      <Points>
        <li>
          <code>COALESCE(salary, 0)</code> returns the first non-NULL argument: Nina's salary shows as 0 in reports.
        </li>
        <li>
          <code>NULL + 5</code> is NULL. Any arithmetic with NULL is NULL.
        </li>
        <li>
          To include unknowns on purpose, say so: <code>WHERE salary &lt;&gt; 120000 OR salary IS NULL</code>.
        </li>
      </Points>

      <h2>Sorting and paging: ORDER BY, LIMIT, OFFSET</h2>
      <p>
        Without <code>ORDER BY</code>, a database may return rows in any order, and the order can change between runs. Sort
        by one or more columns; <code>DESC</code> means high to low. <code>LIMIT n</code> keeps n rows, and{" "}
        <code>OFFSET k</code> skips k rows first (page 2 of size 2 is <code>LIMIT 2 OFFSET 2</code>).
      </p>
      <Compare>
        <Side kind="bad" title="Top 3 salaries? Nina wins">
          <Code id="nullsfirst" file="psql" code={`SELECT name, salary FROM employees
ORDER BY salary DESC
LIMIT 3;`} output={` name  | salary
-------+--------
 Nina  |
 Asha  | 150000
 Meera | 120000`} />
        </Side>
        <Side kind="good" title="Put the unknowns last">
          <Code id="nullslast" file="psql" code={`SELECT name, salary FROM employees
ORDER BY salary DESC NULLS LAST
LIMIT 3;`} output={` name  | salary
-------+--------
 Asha  | 150000
 Meera | 120000
 Ravi  | 120000`} />
        </Side>
      </Compare>
      <Callout kind="warn" title="Two sorting rules that bite">
        <p>
          <strong>PostgreSQL sorts NULL as larger than every value</strong>, so <code>DESC</code> puts Nina first. MySQL does
          the opposite. Write <code>NULLS LAST</code> or filter with <code>IS NOT NULL</code>.
        </p>
        <p>
          <strong>Ties have no order.</strong> In the right-hand query Meera came before Ravi, but nothing guarantees that. Add a
          tie-breaker (<code>ORDER BY salary DESC, id</code>) whenever LIMIT or paging depends on it.
        </p>
      </Callout>

      <p>
        That is all you need for now: <code>LIMIT</code> picks how many rows, <code>OFFSET</code> how many to skip, and
        ORDER BY with a tie-breaker makes the pages stable.
      </p>
      <Deep title="Paging a big table: why OFFSET gets slow, and the keyset fix">
        <p>
          An app that shows salaries 3 at a time could ask for page 2 with <code>LIMIT 3 OFFSET 3</code>. The catch: OFFSET
          does not jump. The database still finds, sorts and counts the 3 skipped rows, then throws them away. Page 1000
          reads 3000 rows to show 3, and a row inserted meanwhile shifts every later page by one.
        </p>
        <p>
          <strong>Keyset paging</strong> remembers where the last page ended and asks for "the rows after that". Sort by{" "}
          <code>salary DESC, id DESC</code> (id breaks the Ravi/Meera tie). Page 1 ends at Ravi: salary 120000, id 2.
        </p>
        <Compare>
          <Side title="Page 1">
            <Code
              id="keyset1"
              file="psql"
              code={`SELECT id, name, salary
FROM employees
WHERE salary IS NOT NULL
ORDER BY salary DESC, id DESC
LIMIT 3;`}
              output={` id | name  | salary
----+-------+--------
  1 | Asha  | 150000
  3 | Meera | 120000
  2 | Ravi  | 120000`}
            />
          </Side>
          <Side kind="good" title="Page 2: start after (120000, 2)">
            <Code
              id="keyset2"
              file="psql"
              code={`SELECT id, name, salary
FROM employees
WHERE salary IS NOT NULL
  AND (salary, id) < (120000, 2)
ORDER BY salary DESC, id DESC
LIMIT 3;`}
              hl="4"
              output={` id | name  | salary
----+-------+--------
  4 | Kabir |  90000
  5 | Zoya  |  70000
  6 | Dev   |  65000`}
            />
          </Side>
        </Compare>
        <p>
          <code>(salary, id) &lt; (120000, 2)</code> compares like words in a dictionary: salary first, and id only when the
          salaries are equal. So it means "salary below 120000, or salary 120000 with an id below 2". In an app, the two
          numbers come from the last row of the previous page; in code they are parameters, written <code>$1</code> and{" "}
          <code>$2</code>: <code>WHERE (salary, id) &lt; ($1, $2)</code>.
        </p>
        <p>
          With an index on <code>(salary, id)</code> (an index is a sorted copy of those columns, taught in{" "}
          <a href="#/dbms/btree">B-tree indexes</a>), the database jumps straight to the first row after (120000, 2) and
          reads only the next 3. Page 1000 costs the same as page 1. OFFSET still has to walk past every skipped row, so its
          cost grows with the page number.
        </p>
        <p>
          The price: no "jump to page 57" button, only next/previous. That is why feeds and infinite scroll use keyset
          paging, while small admin tables often stay on OFFSET.
        </p>
      </Deep>

      <h2>DISTINCT and CASE</h2>
      <p>
        <code>SELECT DISTINCT</code> removes duplicate rows from the <em>output</em>. Seven employees have only three
        different teams, plus Nina's NULL; DISTINCT treats all NULLs as one group. It runs after SELECT has picked the
        columns, so it compares only the columns you asked for.
      </p>
      <p>
        That is also why <code>SELECT DISTINCT dept_id … ORDER BY hired_on</code> fails with{" "}
        <em>for SELECT DISTINCT, ORDER BY expressions must appear in select list</em>: after the three Engineering rows
        collapse into one, there are three different <code>hired_on</code> values and no single one to sort by.
      </p>
      <Code
        id="distinct"
        file="psql"
        code={`SELECT DISTINCT dept_id
FROM employees
ORDER BY dept_id;`}
        output={` dept_id
---------
       1
       2
       3
        `}
        note="4 rows from 7: the three 1s (Asha, Ravi, Meera) and two 2s (Kabir, Zoya) collapse; the empty last row is Nina's NULL."
      />
      <p>
        <code>CASE</code> is SQL's if/else, evaluated top to bottom:
      </p>
      <Code
        id="case"
        file="psql"
        code={`SELECT name, salary,
       CASE WHEN salary >= 120000 THEN 'senior'
            WHEN salary >= 80000  THEN 'mid'
            ELSE 'junior'
       END AS band
FROM employees
ORDER BY id;`}
        output={` name  | salary |  band
-------+--------+--------
 Asha  | 150000 | senior
 Ravi  | 120000 | senior
 Meera | 120000 | senior
 Kabir |  90000 | mid
 Zoya  |  70000 | junior
 Dev   |  65000 | junior
 Nina  |        | junior`}
        note="Nina has no salary, yet she is labelled junior: both WHEN tests are unknown, so CASE falls through to ELSE. Fix: add WHEN salary IS NULL THEN 'not set' as the first branch."
      />
      <Flow
        caption={<>The CASE above as a decision flow, traced for Kabir (90000) and Nina (NULL).</>}
        chart={`flowchart TD
  S["salary"] --> A{"salary >= 120000 ?"}
  A -- "true" --> SR["'senior'"]
  A -- "false / unknown" --> B{"salary >= 80000 ?"}
  B -- "true · Kabir 90000" --> MID["'mid'"]
  B -- "false / unknown · Nina NULL" --> J["ELSE 'junior'"]`}
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="NOT equal, but missing" tag="NULL" code={`SELECT count(*) FROM employees
WHERE dept_id <> 1;`}>
        <p>
          <code>3</code>: Kabir, Zoya, Dev. Nina's <code>dept_id</code> is NULL, so <code>NULL &lt;&gt; 1</code> is unknown and
          she is dropped, even though she clearly isn't in Engineering.
        </p>
      </Trap>
      <Trap n={2} title="An alias in WHERE" tag="logical order" code={`SELECT name, salary * 12 AS yearly
FROM employees
WHERE yearly > 1000000;`} output={`ERROR:  column "yearly" does not exist`} outputKind="compile">
        <p>
          WHERE runs before SELECT, so the alias doesn't exist yet. Repeat the expression (<code>WHERE salary * 12 &gt; 1000000</code>)
          or wrap the query in a <a href="#/sql/nulls-subqueries">subquery</a> (SQL-2) or a{" "}
          <a href="#/sql/ctes">CTE</a> (SQL-3).
        </p>
      </Trap>
      <Trap n={3} title="Page 2" tag="ORDER BY" code={`SELECT name FROM employees
ORDER BY name
LIMIT 2 OFFSET 2;`} output={` name
-------
 Kabir
 Meera`}>
        <p>
          Sorted by name: Asha, Dev, Kabir, Meera, Nina, Ravi, Zoya. Skip 2, keep 2. Names are unique here, so this page is
          stable; with ties it wouldn't be.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q={<>Why does <code>WHERE salary = NULL</code> return no rows?</>}>
        <p>
          <strong>Definition.</strong> NULL means "unknown", not zero or empty. SQL uses three-valued logic: a test can be true,
          false or unknown.
        </p>
        <p>
          <strong>Mechanism.</strong> Any comparison with NULL, even <code>NULL = NULL</code>, is unknown. WHERE keeps a row only
          when its test is true, so every row is dropped. <code>IS NULL</code> is a separate operator that asks "is this value
          missing?" and returns plain true or false.
        </p>
        <p>
          <strong>Trade-off.</strong> The rule also hides rows you didn't mean to lose: <code>dept_id &lt;&gt; 1</code> skips Nina.
          When unknowns matter, say so: <code>OR dept_id IS NULL</code>, or <code>COALESCE(dept_id, 0) &lt;&gt; 1</code>.
        </p>
        <p>
          <strong>Example.</strong> On our table <code>salary = NULL</code> returns 0 rows and <code>salary IS NULL</code> returns
          Nina.
        </p>
      </QA>
      <QA level="basic" q="In what order does a SELECT query execute?">
        <p>
          <strong>Definition.</strong> SQL is written in one order and logically evaluated in another: FROM (and JOINs) → WHERE →
          GROUP BY → HAVING → window functions → SELECT → DISTINCT → ORDER BY → LIMIT/OFFSET.
        </p>
        <p>
          <strong>Mechanism.</strong> Each step works on the output of the previous one: WHERE filters single rows before any
          grouping, HAVING filters whole groups after it, and SELECT computes and names the output columns near the end.
        </p>
        <p>
          <strong>Trade-off / consequence.</strong> An alias made in SELECT doesn't exist yet in WHERE (error) but does in ORDER BY,
          as long as it stands alone: <code>ORDER BY yearly</code> works, <code>ORDER BY yearly + 1</code> errors in Postgres.
          This is the <em>logical</em> order; the real engine may reorder work (use an index, push filters down) as long as the
          result is the same.
        </p>
        <p>
          <strong>Example.</strong> <code>WHERE yearly &gt; 1000000</code> fails with "column yearly does not exist", while{" "}
          <code>ORDER BY yearly</code> works.
        </p>
      </QA>
      <QA level="mid" q="Is the order of rows guaranteed without ORDER BY? With ORDER BY on a column that has ties?">
        <p>
          <strong>Definition.</strong> A SQL table is a <em>bag</em> (a multiset): a collection with no built-in order that,
          unlike a mathematical set, may hold duplicate rows. Only ORDER BY promises an order.
        </p>
        <p>
          <strong>Mechanism.</strong> Without ORDER BY you get whatever order the database happens to read the rows in:
          insertion order today, something else after an UPDATE moves a row. With ORDER BY, rows that compare equal (Ravi and
          Meera at 120000) can still come out either way.
        </p>
        <Deep title="Other things that change the order underneath">
          <p>
            In Postgres, <code>VACUUM</code> (the background clean-up that frees space left by deleted and updated rows) lets new
            rows land in old gaps, and a <em>parallel scan</em> (several worker processes reading parts of the table at once)
            returns rows in whatever order the workers finish. Neither changes the result set, only its order.
          </p>
        </Deep>
        <p>
          <strong>Trade-off.</strong> A unique tie-breaker (usually the primary key) costs nothing and makes LIMIT, OFFSET paging
          and "first row per group" deterministic.
        </p>
        <p>
          <strong>Example.</strong> <code>ORDER BY salary DESC NULLS LAST LIMIT 2</code> may return Asha + Ravi or Asha +
          Meera; <code>ORDER BY salary DESC NULLS LAST, id LIMIT 2</code> always returns Asha + Ravi (Ravi's id 2 beats Meera's
          3). Without <code>NULLS LAST</code>, Nina would come first.
        </p>
      </QA>

      <h2>Write it yourself</h2>
      <p>Write each query on paper or in psql first, then open the solution and compare the rows.</p>
      <Exercise
        hint={<>Two conditions joined with AND. Sort with DESC.</>}
        solution={
          <Code id="ex1" file="psql" code={`SELECT name, salary
FROM employees
WHERE dept_id = 1 AND salary < 150000
ORDER BY salary DESC, name;`} output={` name  | salary
-------+--------
 Meera | 120000
 Ravi  | 120000`} />
        }
      >
        <p>Engineering (dept_id 1) people earning less than 150000, highest first, ties broken by name.</p>
      </Exercise>
      <Exercise
        hint={<>Half-open range on hired_on. Remember Nina's salary is NULL.</>}
        solution={
          <Code id="ex2" file="psql" code={`SELECT name, hired_on, COALESCE(salary, 0) AS salary
FROM employees
WHERE hired_on >= '2022-01-01'
  AND hired_on <  '2025-01-01'
ORDER BY hired_on;`} output={` name |  hired_on  | salary
------+------------+--------
 Zoya | 2022-02-20 |  70000
 Dev  | 2023-05-05 |  65000
 Nina | 2024-01-08 |      0`} />
        }
      >
        <p>Everyone hired from 2022 to 2024 inclusive, oldest hire first, showing a missing salary as 0.</p>
      </Exercise>
      <Exercise
        hint={<>Exclude NULLs before sorting, and add a unique tie-breaker.</>}
        solution={
          <Code id="ex3" file="psql" code={`SELECT name, salary
FROM employees
WHERE salary IS NOT NULL
ORDER BY salary DESC, id
LIMIT 3;`} output={` name  | salary
-------+--------
 Asha  | 150000
 Ravi  | 120000
 Meera | 120000`} />
        }
      >
        <p>The top 3 salaries, unknowns excluded, ties broken by id.</p>
      </Exercise>
      <Exercise
        hint={<>A CASE with the IS NULL branch first. <code>dept_id &lt;&gt; 1</code> alone drops Nina, so add an IS NULL test.</>}
        solution={
          <Code id="ex4" file="psql" code={`SELECT name,
       CASE WHEN manager_id IS NULL THEN 'no manager'
            WHEN manager_id = 1     THEN 'reports to Asha'
            ELSE 'other'
       END AS reports
FROM employees
WHERE dept_id <> 1 OR dept_id IS NULL
ORDER BY id;`} output={` name  |     reports
-------+-----------------
 Kabir | reports to Asha
 Zoya  | other
 Dev   | reports to Asha
 Nina  | reports to Asha`} />
        }
      >
        <p>
          Everyone <em>not</em> in Engineering, including people with no team, with a column saying "no manager",
          "reports to Asha" or "other".
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          Solve the four "Write it" exercises above without opening the solutions, then re-run every query on this page from
          memory. Next: <a href="#/sql/joins">JOINs</a>.
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): SQLBolt lessons 1–5 (SELECT, constraints, filtering
          and sorting), 8 (NULLs) and 9 (expressions). Then pgexercises "Basic" up to "Removing duplicates, and ordering
          results". Leave its last three questions for later: "Combining results from multiple queries" needs UNION (
          <a href="#/sql/nulls-subqueries">NULLs and subqueries</a>) and the two aggregation questions need MAX (
          <a href="#/sql/group-by">GROUP BY</a>).
        </p>
      </Callout>

      <Recap
        items={[
          <>Logical order: FROM → WHERE → SELECT → ORDER BY → LIMIT. Aliases exist only after SELECT; ORDER BY takes a bare alias, not one inside an expression.</>,
          <>Dates with times: filter with <code>&gt;= start AND &lt; next start</code>, not BETWEEN.</>,
          <>NULL means unknown. <code>= NULL</code> never matches; use <code>IS NULL</code>. Rows whose test is unknown are dropped.</>,
          <>Postgres sorts NULL as largest: <code>DESC</code> puts it first unless you write <code>NULLS LAST</code>.</>,
          <>Ties have no order: add a unique tie-breaker before LIMIT or paging.</>,
          <><code>int / int</code> drops the remainder. CASE falls through to ELSE on NULL.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can recite the logical order FROM → WHERE → SELECT → ORDER BY → LIMIT and explain why an alias fails in WHERE. (GROUP BY and HAVING slot in after WHERE: <a href="#/sql/group-by">GROUP BY lesson</a>.)</>,
          <>Without running it, you can say which of the 7 employees each query on this page returns, including Nina.</>,
          <>You can write "top 3 salaries, unknowns excluded, ties broken by id" from memory.</>,
          <>You solved this lesson's four "Write it" exercises without opening the solutions.</>,
        ]}
      />
    </>
  );
}

export const SQL_SELECT: CoreLesson[] = [
  {
    id: "select",
    title: "SELECT, WHERE, ORDER BY",
    module: "SQL-1 · Basics",
    step: "SQL-1",
    tier: 1,
    lede: "Read one table: pick columns, filter rows, sort them, and survive NULL, the single biggest source of wrong answers in SQL.",
    Body: SelectBody,
  },
];
