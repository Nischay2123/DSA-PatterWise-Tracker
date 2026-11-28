import { Callout, Code, Compare, Deep, Exercise, Flow, Later, Points, QA, Recap, Scenario, Side, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// SQL-2, lesson 3: built-in functions for text, dates and numbers. Every
// query was run on PostgreSQL 18 against COMPANY_SQL; outputs are real.
// Dates are measured from a fixed report date (2026-01-01) so the outputs
// don't change with the day you run them. MySQL and Oracle names are from
// their manuals and were not run.

function FunctionsBody() {
  return (
    <>
      <Scenario
        title="HR wants the data to look nice"
        cast={[
          ["employees", "the same 7 people; now we reshape their names, dates and salaries"],
          ["Meera", "our example for text: her name becomes an email, a code, a search hit"],
          ["Kabir & Zoya", "our example for dates and money: hire dates, tenure, monthly pay"],
          ["Nina", "NULL salary: watch what each function does with it"],
          ["2026-01-01", "the fixed report date, so your outputs match ours on any day"],
        ]}
      >
        <p>
          HR needs a staff directory: an email address for everyone, how long each person has been here, monthly pay rounded
          to rupees, and a list of names per team. The rows already hold the raw facts. <strong>Functions</strong> turn those
          facts into the shape the report needs, one row at a time.
        </p>
      </Scenario>

      <h2>What a function is</h2>
      <p>
        A SQL function works like a Java method: it takes values and returns a value. <code>LOWER('Meera')</code> returns{" "}
        <code>'meera'</code>. Used in SELECT, it runs once per row, so <code>LOWER(name)</code> gives one lowercase name for
        each employee.
      </p>
      <p>
        Functions can be nested and combined with operators. Almost all of them follow one NULL rule: give them NULL and
        they return NULL. The exceptions (<code>CONCAT</code>, <code>COALESCE</code>, aggregates) are pointed out below.
      </p>

      <h2>Text functions</h2>
      <p>
        HR wants an email for each person: their name in lowercase, followed by <code>@startup.in</code>. <code>||</code>{" "}
        glues two strings together (it is called <em>concatenation</em>).
      </p>
      <Code
        id="email"
        file="psql"
        code={`SELECT name,
       LOWER(name) || '@startup.in' AS email,
       UPPER(name)  AS shout,
       LENGTH(name) AS letters
FROM employees
WHERE dept_id = 1
ORDER BY id;`}
        output={` name  |      email       | shout | letters
-------+------------------+-------+---------
 Asha  | asha@startup.in  | ASHA  |       4
 Ravi  | ravi@startup.in  | RAVI  |       4
 Meera | meera@startup.in | MEERA |       5`}
      />
      <Flow
        caption={<>Meera's row through the email expression: the inner function runs first, then <code>||</code> joins its result to the fixed text.</>}
        chart={`flowchart LR
  N["name<br/>'Meera'"] --> L["LOWER(name)<br/>'meera'"]
  L --> C["|| '@startup.in'"]
  C --> E["email<br/>'meera@startup.in'"]`}
      />
      <p>
        Cutting and searching strings. Positions start at 1, not 0 as in Java. <code>POSITION</code> returns 0 when the
        text isn't found.
      </p>
      <Code
        id="substr"
        file="psql"
        code={`SELECT name,
       SUBSTRING(name FROM 1 FOR 3) AS first3,
       POSITION('e' IN name)        AS where_e
FROM employees
ORDER BY id;`}
        output={` name  | first3 | where_e
-------+--------+---------
 Asha  | Ash    |       0
 Ravi  | Rav    |       0
 Meera | Mee    |       2
 Kabir | Kab    |       0
 Zoya  | Zoy    |       0
 Dev   | Dev    |       2
 Nina  | Nin    |       0`}
        note="SUBSTRING(name FROM 1 FOR 3) means 'start at character 1, take 3'. POSITION is case-sensitive: the capital E is not searched for, and 'Asha' has no lowercase e."
      />
      <p>
        Cleaning up messy input. <code>TRIM</code> removes spaces at both ends (common in data typed into forms), and{" "}
        <code>REPLACE</code> swaps every copy of one piece of text for another.
      </p>
      <Code
        id="trim"
        file="psql"
        code={`SELECT TRIM('  Kabir  ')                 AS trimmed,
       LENGTH('  Kabir  ')               AS before,
       LENGTH(TRIM('  Kabir  '))         AS after,
       REPLACE('Human Resources', 'Human ', '') AS replaced;`}
        output={` trimmed | before | after | replaced
---------+--------+-------+-----------
 Kabir   |      9 |     5 | Resources`}
      />

      <h3>|| vs CONCAT, and NULL</h3>
      <p>
        <code>||</code> follows the NULL rule: anything joined to NULL is NULL. <code>CONCAT</code> is the exception: it
        treats NULL as empty text. Nina's salary is NULL, so the two give different answers for her:
      </p>
      <Code
        id="concat"
        file="psql"
        code={`SELECT name,
       name || ' earns ' || salary        AS with_pipes,
       CONCAT(name, ' earns ', salary)    AS with_concat
FROM employees
WHERE id IN (6, 7)
ORDER BY id;`}
        output={` name |   with_pipes    |   with_concat
------+-----------------+-----------------
 Dev  | Dev earns 65000 | Dev earns 65000
 Nina |                 | Nina earns`}
        note="Neither is 'right': with || the whole line vanishes; with CONCAT it says 'Nina earns' and stops. Usually you want COALESCE(salary::text, 'not set') inside."
      />

      <h3>Pattern matching: LIKE, ILIKE and a regex</h3>
      <p>
        You met <code>LIKE</code> in the first lesson: <code>%</code> is any run of characters, <code>_</code> is exactly
        one. <code>LIKE</code> is case-sensitive; <code>ILIKE</code> (Postgres only) ignores case.
      </p>
      <Compare>
        <Side kind="bad" title="LIKE: case matters">
          <Code id="like" file="psql" code={`SELECT name FROM employees
WHERE name LIKE 'a%';`} output={` name
------
(0 rows)`} />
        </Side>
        <Side kind="good" title="ILIKE: case ignored">
          <Code id="ilike" file="psql" code={`SELECT name FROM employees
WHERE name ILIKE 'a%';`} output={` name
------
 Asha`} />
        </Side>
      </Compare>
      <p>
        For patterns LIKE can't say, Postgres has <strong>regular expressions</strong> with the <code>~</code> operator.{" "}
        <code>^</code> means "at the start" and <code>[AEIOU]</code> means "any one of these letters". So this finds names
        that start with a capital vowel:
      </p>
      <Code
        id="regex"
        file="psql"
        code={`SELECT name FROM employees
WHERE name ~ '^[AEIOU]'
ORDER BY id;`}
        output={` name
------
 Asha`}
        note="~* is the case-insensitive version. You only need simple regexes for interviews; LIKE covers most real filters."
      />

      <h3>STRING_AGG: many rows into one string</h3>
      <p>
        Every function above works on one row. <code>STRING_AGG</code> is an <em>aggregate</em>, like COUNT: it squashes a
        whole GROUP BY bucket into one string, with a separator between names. You saw it in the{" "}
        <a href="#/sql/group-by">GROUP BY lesson</a>.
      </p>
      <Code
        id="stringagg"
        file="psql"
        code={`SELECT dept_id, STRING_AGG(name, ', ' ORDER BY name) AS team
FROM employees
GROUP BY dept_id
ORDER BY dept_id;`}
        output={` dept_id |       team
---------+-------------------
       1 | Asha, Meera, Ravi
       2 | Kabir, Zoya
       3 | Dev
         | Nina`}
      />

      <h2>Date functions</h2>
      <p>
        A <code>date</code> holds a day (<code>2020-11-01</code>). A <code>timestamp</code> holds a day and a time. An{" "}
        <code>interval</code> is a length of time, like <code>'1 year'</code> or <code>'90 days'</code>. The current day
        is <code>current_date</code>, and the current moment is <code>now()</code>.
      </p>
      <p>
        Date arithmetic: a date plus a whole number moves that many days; a date minus a date gives the number of days
        between them; a date plus an interval moves by that interval. We measure from 1 January 2026 instead of{" "}
        <code>current_date</code>, so the numbers match on any day you run it.
      </p>
      <Code
        id="datemath"
        file="psql"
        code={`SELECT name, hired_on,
       hired_on + 90                     AS probation_ends,
       hired_on + INTERVAL '1 year'      AS first_anniversary,
       DATE '2026-01-01' - hired_on      AS days_here
FROM employees
WHERE dept_id = 2
ORDER BY id;`}
        output={` name  |  hired_on  | probation_ends |  first_anniversary  | days_here
-------+------------+----------------+---------------------+-----------
 Kabir | 2020-11-01 | 2021-01-30     | 2021-11-01 00:00:00 |      1887
 Zoya  | 2022-02-20 | 2022-05-21     | 2023-02-20 00:00:00 |      1411`}
        note="Adding an interval turns the date into a timestamp, which is why first_anniversary shows 00:00:00. Write (hired_on + INTERVAL '1 year')::date to get a plain date back."
      />
      <p>
        Pulling a date apart. <code>AGE(later, earlier)</code> gives a readable gap in years, months and days.{" "}
        <code>EXTRACT(YEAR FROM d)</code> takes out one part of a date as a number.
      </p>
      <Code
        id="age"
        file="psql"
        code={`SELECT name, hired_on,
       AGE(DATE '2026-01-01', hired_on)   AS tenure,
       EXTRACT(YEAR FROM hired_on)         AS hire_year,
       EXTRACT(MONTH FROM hired_on)        AS hire_month
FROM employees
ORDER BY id;`}
        output={` name  |  hired_on  |         tenure          | hire_year | hire_month
-------+------------+-------------------------+-----------+------------
 Asha  | 2019-03-01 | 6 years 10 mons         |      2019 |          3
 Ravi  | 2020-07-15 | 5 years 5 mons 17 days  |      2020 |          7
 Meera | 2021-01-10 | 4 years 11 mons 22 days |      2021 |          1
 Kabir | 2020-11-01 | 5 years 2 mons          |      2020 |         11
 Zoya  | 2022-02-20 | 3 years 10 mons 9 days  |      2022 |          2
 Dev   | 2023-05-05 | 2 years 7 mons 27 days  |      2023 |          5
 Nina  | 2024-01-08 | 1 year 11 mons 24 days  |      2024 |          1`}
      />
      <p>
        <code>DATE_TRUNC('month', d)</code> rounds a date <em>down</em> to the first day of its month (or year, week…).
        Every date in July 2020 becomes 2020-07-01, so it is the standard way to make monthly buckets for GROUP BY.
      </p>
      <Code
        id="trunc"
        file="psql"
        code={`SELECT hired_on,
       DATE_TRUNC('month', hired_on)::date AS month_start,
       DATE_TRUNC('year',  hired_on)::date AS year_start
FROM employees
WHERE id IN (2, 5)
ORDER BY id;`}
        output={`  hired_on  | month_start | year_start
------------+-------------+------------
 2020-07-15 | 2020-07-01  | 2020-01-01
 2022-02-20 | 2022-02-01  | 2022-01-01`}
        note="DATE_TRUNC returns a timestamp; ::date turns it back into a plain date."
      />
      <Flow
        caption={<>Ravi's hire date through three date functions. Truncating keeps a date; EXTRACT and AGE give a number and an interval.</>}
        chart={`flowchart LR
  H["hired_on<br/>2020-07-15"] --> T["DATE_TRUNC('month', …)<br/>2020-07-01"]
  H --> X["EXTRACT(YEAR FROM …)<br/>2020"]
  H --> A["AGE('2026-01-01', …)<br/>5 years 5 mons 17 days"]`}
      />
      <p>Combined with GROUP BY: hires per year.</p>
      <Code
        id="peryear"
        file="psql"
        code={`SELECT EXTRACT(YEAR FROM hired_on) AS hire_year, COUNT(*) AS hires
FROM employees
GROUP BY EXTRACT(YEAR FROM hired_on)
ORDER BY hire_year;`}
        output={` hire_year | hires
-----------+-------
      2019 |     1
      2020 |     2
      2021 |     1
      2022 |     1
      2023 |     1
      2024 |     1`}
      />
      <Callout kind="warn" title="Filtering by month or year: use a range">
        <p>
          <code>WHERE EXTRACT(YEAR FROM hired_on) = 2020</code> gives the right rows, but it has to compute EXTRACT for
          every row. The half-open range from the <a href="#/sql/select">first lesson</a>,{" "}
          <code>hired_on &gt;= '2020-01-01' AND hired_on &lt; '2021-01-01'</code>, says the same thing and lets an{" "}
          <Later href="#/dbms/btree" lesson="How an index works">index (a sorted copy of a column, like a book's index)</Later>{" "}
          on <code>hired_on</code> help.
        </p>
      </Callout>

      <h2>Number functions</h2>
      <p>
        HR wants monthly pay. Remember the trap from the first lesson: an <code>int</code> divided by an <code>int</code>{" "}
        drops the remainder. Divide by <code>12.0</code> to keep decimals, then round:
      </p>
      <Code
        id="numbers"
        file="psql"
        code={`SELECT name, salary,
       salary / 12                  AS monthly_int,
       ROUND(salary / 12.0, 2)      AS monthly,
       CEIL(salary / 12.0)          AS up,
       FLOOR(salary / 12.0)         AS down,
       salary % 7                   AS rem7
FROM employees
WHERE dept_id = 2
ORDER BY id;`}
        output={` name  | salary | monthly_int | monthly |  up  | down | rem7
-------+--------+-------------+---------+------+------+------
 Kabir |  90000 |        7500 | 7500.00 | 7500 | 7500 |    1
 Zoya  |  70000 |        5833 | 5833.33 | 5834 | 5833 |    0`}
      />
      <Flow
        caption={<>Zoya's 70000 / 12 = 5833.33…, four ways. Only the integer division happens without you asking.</>}
        chart={`flowchart LR
  Z["70000 / 12.0<br/>5833.333…"] --> R["ROUND(…, 2)<br/>5833.33"]
  Z --> C["CEIL<br/>5834 (up)"]
  Z --> F["FLOOR<br/>5833 (down)"]
  I["70000 / 12<br/>int ÷ int"] --> D["5833<br/>remainder dropped"]`}
      />
      <Points>
        <li>
          <code>ROUND(x, n)</code> keeps n decimal places; a negative n rounds to tens, hundreds…:{" "}
          <code>ROUND(123456.789, -3)</code> is <code>123000</code>.
        </li>
        <li>
          <code>%</code> is the remainder, as in Java: <code>90000 % 7</code> is 1.
        </li>
      </Points>

      <h2>CAST: changing a value's type</h2>
      <p>
        <code>CAST(x AS type)</code> converts a value; <code>x::type</code> is the Postgres shorthand you have already seen.
        Common uses: text to a date, an integer to a decimal before dividing, a number to text before gluing it to a string.
      </p>
      <Code
        id="cast"
        file="psql"
        code={`SELECT CAST('2024-01-08' AS date)    AS d,
       CAST(salary AS numeric) / 12  AS m,
       '42'::int + 1                 AS n
FROM employees WHERE id = 5;

SELECT CAST('abc' AS int);`}
        output={`     d      |           m           | n
------------+-----------------------+----
 2024-01-08 | 5833.3333333333333333 | 43

ERROR:  invalid input syntax for type integer: "abc"
LINE 1: SELECT CAST('abc' AS int);
                    ^`}
        outputKind="runtime"
      />

      <h2>NULL helpers: COALESCE, NULLIF, and CASE again</h2>
      <p>
        <code>COALESCE(a, b, …)</code> returns the first argument that isn't NULL. <code>NULLIF(a, b)</code> does the
        opposite job: it returns NULL when <code>a = b</code>, otherwise <code>a</code>. Its classic use is avoiding a
        division-by-zero error, because dividing by NULL just gives NULL:
      </p>
      <Code
        id="nullif"
        file="psql"
        code={`SELECT d.name,
       COUNT(e.id) AS people,
       COALESCE(SUM(e.salary), 0) AS payroll,
       COALESCE(SUM(e.salary), 0) / NULLIF(COUNT(e.id), 0) AS avg_pay
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
GROUP BY d.id, d.name
ORDER BY d.id;`}
        hl="4"
        output={`    name     | people | payroll | avg_pay
-------------+--------+---------+---------
 Engineering |      3 |  390000 |  130000
 Sales       |      2 |  160000 |   80000
 HR          |      1 |   65000 |   65000
 Legal       |      0 |       0 |`}
        note="Legal has 0 people. NULLIF(0, 0) is NULL, and 0 / NULL is NULL instead of the error 'division by zero' that SELECT 1 / 0 gives."
      />
      <p>
        <code>CASE</code> (from the <a href="#/sql/select">first lesson</a>) is the general tool when the rule is more than
        "replace NULL". Put the NULL test first:
      </p>
      <Code
        id="case"
        file="psql"
        code={`SELECT name,
       CASE WHEN salary IS NULL     THEN 'not set'
            WHEN salary >= 100000   THEN 'six figures'
            ELSE 'five figures'
       END AS bracket
FROM employees
ORDER BY id;`}
        output={` name  |   bracket
-------+--------------
 Asha  | six figures
 Ravi  | six figures
 Meera | six figures
 Kabir | five figures
 Zoya  | five figures
 Dev   | five figures
 Nina  | not set`}
      />

      <h2>Same job, different name: MySQL and Oracle</h2>
      <p>
        Assessments are often in MySQL, and MCQ rounds love Oracle names. MySQL and Oracle were not run for this course:
        those columns are taken from the MySQL 8 and Oracle manuals. The PostgreSQL column was checked on PostgreSQL 18.
      </p>
      <Table
        head={["Job", "PostgreSQL", "MySQL 8 (per manual)", "Oracle (per manual)"]}
        rows={[
          ["NULL fallback", "COALESCE(a, b)", "IFNULL(a, b) or COALESCE", "NVL(a, b) or COALESCE"],
          ["Join strings", "a || b (NULL if either is NULL); CONCAT(a, b, …) skips NULL", "CONCAT(a, b, …): NULL if any is NULL; || means OR by default", "a || b (treats NULL as empty); CONCAT(a, b) takes exactly two"],
          ["Part of a string", "SUBSTRING(s FROM 1 FOR 3) or SUBSTR(s, 1, 3)", "SUBSTRING(s, 1, 3) or SUBSTR", "SUBSTR(s, 1, 3)"],
          ["Length in characters", "LENGTH(s)", "CHAR_LENGTH(s) (LENGTH counts bytes)", "LENGTH(s)"],
          ["Find text", "POSITION('e' IN s) or STRPOS(s, 'e')", "LOCATE('e', s) or INSTR(s, 'e')", "INSTR(s, 'e')"],
          ["Case-insensitive match", "ILIKE", "LIKE (default collation ignores case)", "UPPER(s) LIKE 'A%'"],
          ["Regex test", "s ~ 'pat'", "s REGEXP 'pat' or REGEXP_LIKE(s, 'pat')", "REGEXP_LIKE(s, 'pat')"],
          ["Names into one string", "STRING_AGG(name, ', ' ORDER BY name)", "GROUP_CONCAT(name ORDER BY name SEPARATOR ', ')", "LISTAGG(name, ', ') WITHIN GROUP (ORDER BY name)"],
          ["Format a date", "TO_CHAR(d, 'YYYY-MM')", "DATE_FORMAT(d, '%Y-%m')", "TO_CHAR(d, 'YYYY-MM')"],
          ["Month start", "DATE_TRUNC('month', d)", "DATE_FORMAT(d, '%Y-%m-01')", "TRUNC(d, 'MM')"],
          ["Today", "current_date", "CURDATE()", "TRUNC(SYSDATE) (SYSDATE has a time part)"],
          ["7 / 2", "3 (both ints)", "3.5000; 7 DIV 2 gives 3", "3.5; TRUNC(7 / 2) gives 3"],
          ["Is '' NULL?", "no", "no", "yes: an empty string is stored as NULL"],
        ]}
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="Glue a NULL" tag="||" code={`SELECT 'Salary: ' || salary AS line
FROM employees WHERE name = 'Nina';`} output={` line
------
 `}>
        <p>
          One row with an empty-looking value: it is NULL. <code>||</code> with NULL gives NULL. Use{" "}
          <code>COALESCE(salary::text, 'not set')</code> or <code>CONCAT</code>.
        </p>
      </Trap>
      <Trap n={2} title="Average in rupees" tag="integer division" code={`SELECT 70000 / 12 * 12 AS back_again;`} output={` back_again
------------
      69996`}>
        <p>
          <code>70000 / 12</code> is 5833 (int division), and 5833 × 12 is 69996. Four rupees lost. Write{" "}
          <code>70000 / 12.0</code> when you need the exact value.
        </p>
      </Trap>
      <Trap n={3} title="Where is the e?" tag="POSITION" code={`SELECT POSITION('e' IN 'Engineering') AS pos;`} output={` pos
-----
   6`}>
        <p>
          The capital E at position 1 doesn't match a lowercase <code>'e'</code>. The first lowercase e is the sixth
          character: E-n-g-i-n-<strong>e</strong>.
        </p>
      </Trap>

      <h2>Write it yourself</h2>
      <Exercise
        hint={<>SUBSTRING for the first three letters, UPPER, then <code>||</code> with a dash and the id.</>}
        solution={
          <Code id="fex1" file="psql" code={`SELECT name, UPPER(SUBSTRING(name FROM 1 FOR 3)) || '-' || id AS code
FROM employees
ORDER BY id;`} output={` name  | code
-------+-------
 Asha  | ASH-1
 Ravi  | RAV-2
 Meera | MEE-3
 Kabir | KAB-4
 Zoya  | ZOY-5
 Dev   | DEV-6
 Nina  | NIN-7`} />
        }
      >
        <p>Give every employee a badge code: the first three letters of their name in capitals, a dash, then their id (Meera → MEE-3).</p>
      </Exercise>
      <Exercise
        hint={<>AGE between the report date and hired_on, then EXTRACT the YEAR part.</>}
        solution={
          <Code id="fex2" file="psql" code={`SELECT name,
       EXTRACT(YEAR FROM AGE(DATE '2026-01-01', hired_on)) AS full_years
FROM employees
ORDER BY full_years DESC, name;`} output={` name  | full_years
-------+------------
 Asha  |          6
 Kabir |          5
 Ravi  |          5
 Meera |          4
 Zoya  |          3
 Dev   |          2
 Nina  |          1`} />
        }
      >
        <p>Each employee's completed years of service on 1 January 2026, longest first, ties by name.</p>
      </Exercise>
      <Exercise
        hint={<>Divide by 12.0, ROUND with a negative second argument, cast to text, and COALESCE.</>}
        solution={
          <Code id="fex3" file="psql" code={`SELECT name,
       COALESCE(ROUND(salary / 12.0, -2)::text, 'not set') AS monthly
FROM employees
ORDER BY id;`} output={` name  | monthly
-------+---------
 Asha  | 12500
 Ravi  | 10000
 Meera | 10000
 Kabir | 7500
 Zoya  | 5800
 Dev   | 5400
 Nina  | not set`} />
        }
      >
        <p>Monthly pay rounded to the nearest hundred, with "not set" for anyone without a salary.</p>
      </Exercise>
      <Exercise
        hint={<>LEFT JOIN from departments, STRING_AGG the names, and replace Legal's NULL.</>}
        solution={
          <Code id="fex4" file="psql" code={`SELECT d.name AS team,
       COALESCE(STRING_AGG(e.name, ', ' ORDER BY e.name), '(empty)') AS members
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
GROUP BY d.id, d.name
ORDER BY d.id;`} output={`    team     |      members
-------------+-------------------
 Engineering | Asha, Meera, Ravi
 Sales       | Kabir, Zoya
 HR          | Dev
 Legal       | (empty)`} />
        }
      >
        <p>For every department: its name and a comma-separated, alphabetical list of its members; Legal shows "(empty)".</p>
      </Exercise>
      <Exercise
        hint={<>Case-insensitive pattern with % on both sides.</>}
        solution={
          <Code id="fex5" file="psql" code={`SELECT name FROM employees
WHERE name ILIKE '%v%'
ORDER BY id;`} output={` name
------
 Ravi
 Dev`} />
        }
      >
        <p>Everyone whose name contains the letter v, in either case.</p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is the difference between COALESCE and NULLIF?">
        <p>
          <strong>Definition.</strong> <code>COALESCE(a, b, …)</code> returns the first non-NULL argument;{" "}
          <code>NULLIF(a, b)</code> returns NULL if a equals b, else a.
        </p>
        <p>
          <strong>Mechanism.</strong> COALESCE replaces missing values with a default; NULLIF turns a chosen value
          <em> into</em> NULL.
        </p>
        <p>
          <strong>Trade-off.</strong> They often appear together: <code>COALESCE(total / NULLIF(count, 0), 0)</code> avoids
          division by zero and then shows 0 instead of NULL.
        </p>
        <p>
          <strong>Example.</strong> Legal's average pay above: NULLIF makes the divisor NULL, so the average is NULL rather
          than an error. In Oracle you'd see <code>NVL</code> and in MySQL <code>IFNULL</code>, both two-argument versions of
          COALESCE (per their manuals).
        </p>
      </QA>
      <QA level="mid" q="How do you count sign-ups per month?">
        <p>
          <strong>Definition.</strong> Bucket each date to its month start, then group.
        </p>
        <p>
          <strong>Mechanism.</strong> <code>DATE_TRUNC('month', created_at)</code> maps every timestamp in a month to the
          same value, so <code>GROUP BY</code> on it gives one row per month.
        </p>
        <p>
          <strong>Trade-off.</strong> Months with no sign-ups produce no row at all. To show them as 0, join to a list of
          months (<code>generate_series</code>, in the <a href="#/sql/patterns-shape">shaping patterns</a>).
        </p>
        <p>
          <strong>Example.</strong> Hires per year on our data: <code>GROUP BY EXTRACT(YEAR FROM hired_on)</code> gives 2020 → 2
          and every other year → 1.
        </p>
      </QA>

      <Deep title="Rounding halves and time zones">
        <p>
          <code>ROUND</code> on a <code>numeric</code> value rounds halves away from zero: <code>ROUND(2.5)</code> is 3 and{" "}
          <code>ROUND(-2.5)</code> is -3. On <code>double precision</code> values the result can differ, because those
          are stored in binary and 2.5 may not be exactly 2.5.
        </p>
        <p>
          <code>timestamptz</code> (timestamp with time zone) stores an exact moment and shows it in your session's time
          zone; plain <code>timestamp</code> stores a wall-clock reading with no zone. For events that happen at a real
          moment (logins, orders), use <code>timestamptz</code>. The <a href="#/sql/theory">DDL and data types lesson</a> compares the
          types.
        </p>
      </Deep>

      <Callout kind="do" title="Practice (about 1.5 hours)">
        <p>
          Re-do the five "Write it" exercises above without looking at the solutions.
        </p>
        <p>
          <strong>Optional extra</strong> (more reps, not needed to finish): <a href="https://pgexercises.com">pgexercises</a>{" "}
          "String Operations" (all) and "Working with Timestamps" (the first half), in local psql first.
        </p>
      </Callout>

      <Recap
        items={[
          <>Functions run once per row; most return NULL when given NULL. CONCAT and COALESCE are the exceptions.</>,
          <>Text: LOWER/UPPER, LENGTH, TRIM, REPLACE, SUBSTRING (positions start at 1), POSITION (0 = not found), <code>||</code>, LIKE/ILIKE, <code>~</code>.</>,
          <>Dates: date ± int = days; date − date = days; + INTERVAL; AGE; EXTRACT; DATE_TRUNC for monthly buckets.</>,
          <>Numbers: int / int drops the remainder; ROUND, CEIL, FLOOR, %. CAST or :: to change type.</>,
          <>NULLIF(x, 0) guards a division. MySQL IFNULL and Oracle NVL are two-argument COALESCE.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can build an email, a badge code and a "name earns salary" line, and say what <code>||</code> and CONCAT each do with Nina.</>,
          <>You can compute tenure, hire year and a month bucket for every employee, and count hires per year.</>,
          <>You can explain 70000 / 12 vs 70000 / 12.0 and guard a division with NULLIF.</>,
          <>You can give the MySQL and Oracle names for COALESCE, SUBSTRING, STRING_AGG and date formatting.</>,
          <>You solved this lesson's five "Write it" exercises without opening the solutions.</>,
        ]}
      />
    </>
  );
}

export const SQL_FUNCTIONS: CoreLesson[] = [
  {
    id: "functions",
    title: "Functions: text, dates, numbers",
    module: "SQL-2 · Drill",
    step: "SQL-2",
    tier: 1,
    lede: "Reshape values row by row: build strings, measure dates, round money, convert types, and handle NULL with COALESCE and NULLIF, plus the MySQL and Oracle names.",
    Body: FunctionsBody,
  },
];
