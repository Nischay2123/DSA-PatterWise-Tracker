import type { ReactNode } from "react";
import { Callout, Code, Compare, Exercise, Flow, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";
import { COMPANY_SQL, DEPT_HEAD, DEPT_ROWS, EMP_HEAD, EMP_ROWS } from "./data";
import { PATTERNS_SQL } from "./patterns-data";

// Revision · SQL: a stand-alone 4-day SQL kit (days 1–3 = days 9–11 of the
// Study plan's Final revision table for students also revising DBMS and OS). Every query was run on
// PostgreSQL 18 against COMPANY_SQL; outputs and plans are real.

/** A model answer in the four layers interviewers probe: definition → mechanism → trade-off → real system. */
function Layers({ d, m, t, r }: { d: ReactNode; m: ReactNode; t: ReactNode; r: ReactNode }) {
  return (
    <>
      <p><strong>Definition.</strong> {d}</p>
      <p><strong>Mechanism.</strong> {m}</p>
      <p><strong>Trade-off.</strong> {t}</p>
      <p><strong>Real system.</strong> {r}</p>
    </>
  );
}

// Optional extra: the 30 LeetCode redo problems, 10 a day. Every problem on the roadmap's SQL must-answer list is here,
// plus three extra mediums (1070, 585, 1907) to make 30. The in-page redos (REDO_IN below) are the required ones.
const REDO: ReactNode[][] = [
  ["1", "176", "Second Highest Salary", "M", "#2 Nth highest", "Scalar subquery: SELECT (SELECT DISTINCT salary … ORDER BY salary DESC LIMIT 1 OFFSET 1), so 'none' comes back as NULL"],
  ["1", "177", "Nth Highest Salary (3 ways)", "M", "#2 Nth highest", "LIMIT 1 OFFSET N-1 on DISTINCT · correlated COUNT(DISTINCT s2.salary) WHERE s2 > s1 = N-1 · DENSE_RANK() = N; all return NULL when N is too big"],
  ["1", "178", "Rank Scores", "M", "#2 ranking", "DENSE_RANK() OVER (ORDER BY score DESC): ties share a rank, no gaps"],
  ["1", "184", "Department Highest Salary", "M", "#2 top-N per group", "DENSE_RANK() (or RANK()) OVER (PARTITION BY dept ORDER BY salary DESC) = 1 keeps every tied top earner"],
  ["1", "185", "Department Top Three Salaries", "H", "#2 top-N per group", "DENSE_RANK per department ≤ 3 (three distinct salaries, any number of people)"],
  ["1", "196", "Delete Duplicate Emails (+ no-PK)", "E", "#3 dedup", "DELETE FROM person p USING person q WHERE p.email = q.email AND p.id > q.id; no primary key → same with ctid in Postgres"],
  ["1", "181", "Employees Earning More Than Managers", "E", "#5 self-join", "JOIN employee m ON e.managerId = m.id WHERE e.salary > m.salary"],
  ["1", "182", "Duplicate Emails", "E", "#3 dedup (detect)", "GROUP BY email HAVING COUNT(*) > 1"],
  ["1", "183", "Customers Who Never Order", "E", "#4 anti-join", "NOT EXISTS (or LEFT JOIN … WHERE o.id IS NULL); never NOT IN on a nullable column"],
  ["1", "570", "Managers with at Least 5 Direct Reports", "M", "#5 self-join + HAVING", "GROUP BY managerId HAVING COUNT(*) >= 5, then join back to employee for the name"],
  ["2", "180", "Consecutive Numbers", "M", "#8 gaps & islands", "num = LAG(num) AND num = LAG(num, 2), ordered by id (or id − ROW_NUMBER per num, island size ≥ 3); SELECT DISTINCT"],
  ["2", "197", "Rising Temperature", "E", "#5 self-join / #6", "Self-join on w.recordDate = y.recordDate + 1; plain LAG is wrong when a day is missing"],
  ["2", "601", "Human Traffic of Stadium", "H", "#8 gaps & islands", "Keep people ≥ 100, island key id − ROW_NUMBER(), keep islands with COUNT(*) OVER ≥ 3"],
  ["2", "626", "Exchange Seats", "M", "#6 LAG / LEAD", "CASE odd id → COALESCE(LEAD(student), student), even id → LAG(student)"],
  ["2", "1204", "Last Person to Fit in the Bus", "M", "#7 running total", "SUM(weight) OVER (ORDER BY turn) ≤ 1000, take the last row by turn"],
  ["2", "1321", "Restaurant Growth", "M", "#7 moving average", "Total per day first, then SUM/AVG OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW), drop the first 6 days"],
  ["2", "550", "Game Play Analysis IV", "M", "#10 first event / retention", "MIN(event_date) per player, count players with a login on first day + 1 (EXISTS, so duplicate rows can't count twice), divide by all players as numeric"],
  ["2", "1174", "Immediate Food Delivery II", "M", "#10 first event", "First order per customer (MIN date or ROW_NUMBER = 1), then 100 × AVG(CASE WHEN order_date = pref_date THEN 1.0 ELSE 0 END); Postgres has no AVG of a boolean (that's MySQL)"],
  ["2", "1164", "Product Price at a Given Date", "M", "#3 latest per group", "Latest change on or before 2019-08-16 per product (ROW_NUMBER desc), LEFT JOIN from all products, COALESCE(price, 10)"],
  ["2", "—", "Month-over-month growth", "—", "#6 LAG / LEAD", "monthly_sales is already one row per month: LAG(revenue) in a CTE over all months, filter to 2026 outside; January's prev is December 2025 (redo R14)"],
  ["3", "1193", "Monthly Transactions I", "M", "#1 conditional aggregation", "GROUP BY month, country; COUNT(*), COUNT(*) FILTER (WHERE state = 'approved'), SUM(amount) and SUM … FILTER"],
  ["3", "1934", "Confirmation Rate", "M", "#1 conditional aggregation", "signups LEFT JOIN confirmations; ROUND(AVG(CASE WHEN action = 'confirmed' THEN 1.0 ELSE 0 END), 2)"],
  ["3", "262", "Trips and Users", "H", "#1 conditional aggregation", "Keep trips whose client AND driver are unbanned, in the date range; per day ROUND(AVG(CASE WHEN status <> 'completed' THEN 1.0 ELSE 0 END), 2)"],
  ["3", "1280", "Students and Examinations", "E", "#11 cartesian fill", "students CROSS JOIN subjects LEFT JOIN exams; COUNT(e.subject_name) so missing pairs show 0"],
  ["3", "1907", "Count Salary Categories", "M", "#11 cartesian fill", "VALUES list of the 3 categories LEFT JOIN the bucketed accounts, so an empty bucket still shows 0"],
  ["3", "1045", "Customers Who Bought All Products", "M", "#12 relational division", "GROUP BY customer HAVING COUNT(DISTINCT product_key) = (SELECT COUNT(*) FROM product)"],
  ["3", "585", "Investments in 2016", "M", "#3 duplicates via window", "COUNT(*) OVER (PARTITION BY tiv_2015) > 1 AND COUNT(*) OVER (PARTITION BY lat, lon) = 1, then SUM(tiv_2016)"],
  ["3", "1070", "Product Sales Analysis III", "M", "#10 first event", "MIN(year) per product, join back to keep every sale of that first year"],
  ["3", "—", "Recursive org chart", "—", "#13 hierarchy", "WITH RECURSIVE: anchor manager_id IS NULL, step joins e.manager_id = chain.id, carry depth + 1 and path"],
  ["3", "—", "Median salary", "—", "#14 median", "PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY salary); window way: drop NULLs, ROW_NUMBER() and COUNT(*) OVER (), keep rn IN ((n + 1) / 2, (n + 2) / 2), AVG them (105000)"],
];

type Redo = { id: string; day: number; lc: string; title: string; pattern: string; task: string; hint: string; note: string; code: string; output: string };

// The 18 in-page redos. Every query was run on PostgreSQL 18 against COMPANY_SQL + PATTERNS_SQL.
const REDO_IN: Redo[] = [
  { id: "R1", day: 1, lc: "176", title: "Second-highest salary", pattern: "#2 Nth highest",
    task: "The second-highest distinct salary in employees, as one value. If there were no second salary it must come back as NULL, not as no row.",
    hint: "Wrap the LIMIT … OFFSET query in an outer SELECT ( … ), so an empty result becomes NULL.",
    note: "DISTINCT matters when the top salary is shared: if two people both earned 150000, OFFSET 1 without DISTINCT would return 150000 again.",
    code: "SELECT (SELECT DISTINCT salary\n        FROM employees\n        WHERE salary IS NOT NULL\n        ORDER BY salary DESC\n        LIMIT 1 OFFSET 1) AS second_highest;",
    output: " second_highest\n----------------\n         120000" },
  { id: "R2", day: 1, lc: "177", title: "Nth highest salary (N = 3 and N = 6)", pattern: "#2 Nth highest",
    task: "The 3rd-highest and the 6th-highest distinct salary, side by side. There are only 5 distinct salaries, so the 6th must be NULL.",
    hint: "The same wrapped query twice, with OFFSET N − 1.",
    note: "Distinct salaries: 150000, 120000, 90000, 70000, 65000. The empty cell is NULL: the 6th doesn't exist. In LeetCode's version N is a function parameter; Ranking & comparison shows that function.",
    code: "SELECT (SELECT DISTINCT salary FROM employees\n        WHERE salary IS NOT NULL\n        ORDER BY salary DESC\n        LIMIT 1 OFFSET 3 - 1) AS third_highest,\n       (SELECT DISTINCT salary FROM employees\n        WHERE salary IS NOT NULL\n        ORDER BY salary DESC\n        LIMIT 1 OFFSET 6 - 1) AS sixth_highest;",
    output: " third_highest | sixth_highest\n---------------+---------------\n         90000 |" },
  { id: "R3", day: 1, lc: "178", title: "Rank the salaries", pattern: "#2 ranking",
    task: "Rank everyone who has a salary from highest to lowest. Ties share a rank and the next rank has no gap.",
    hint: "DENSE_RANK() OVER (ORDER BY salary DESC). Leave Nina out: her salary is NULL.",
    note: "Ravi and Meera share rank 2 and Kabir is 3. RANK() would give Kabir 4.",
    code: "SELECT name, salary,\n       DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk\nFROM employees\nWHERE salary IS NOT NULL\nORDER BY rnk, name;",
    output: " name  | salary | rnk\n-------+--------+-----\n Asha  | 150000 |   1\n Meera | 120000 |   2\n Ravi  | 120000 |   2\n Kabir |  90000 |   3\n Zoya  |  70000 |   4\n Dev   |  65000 |   5" },
  { id: "R4", day: 1, lc: "184", title: "Top earner in each department", pattern: "#2 top-N per group",
    task: "For each department, the person (or people, if tied) with the highest salary: department, name, salary.",
    hint: "DENSE_RANK per department in a CTE, keep rank 1 outside.",
    note: "Legal has nobody, so it has no row. A tie for first place would show both people.",
    code: "WITH ranked AS (\n  SELECT d.name AS department, e.name, e.salary,\n         DENSE_RANK() OVER (PARTITION BY e.dept_id\n                            ORDER BY e.salary DESC) AS rnk\n  FROM employees e\n  JOIN departments d ON d.id = e.dept_id\n  WHERE e.salary IS NOT NULL\n)\nSELECT department, name, salary\nFROM ranked\nWHERE rnk = 1\nORDER BY department;",
    output: " department  | name  | salary\n-------------+-------+--------\n Engineering | Asha  | 150000\n HR          | Dev   |  65000\n Sales       | Kabir |  90000" },
  { id: "R5", day: 1, lc: "185", title: "Top three salaries in each department", pattern: "#2 top-N per group",
    task: "For each department, everyone whose salary is among the department's three highest distinct salaries. Show the rank too.",
    hint: "The same CTE as R4, with rnk <= 3.",
    note: "Engineering has only two distinct salaries, so its 'top three' is three people with ranks 1, 2, 2. ROW_NUMBER would have cut one of the tied pair.",
    code: "WITH ranked AS (\n  SELECT d.name AS department, e.name, e.salary,\n         DENSE_RANK() OVER (PARTITION BY e.dept_id\n                            ORDER BY e.salary DESC) AS rnk\n  FROM employees e\n  JOIN departments d ON d.id = e.dept_id\n  WHERE e.salary IS NOT NULL\n)\nSELECT department, name, salary, rnk\nFROM ranked\nWHERE rnk <= 3\nORDER BY department, rnk, name;",
    output: " department  | name  | salary | rnk\n-------------+-------+--------+-----\n Engineering | Asha  | 150000 |   1\n Engineering | Meera | 120000 |   2\n Engineering | Ravi  | 120000 |   2\n HR          | Dev   |  65000 |   1\n Sales       | Kabir |  90000 |   1\n Sales       | Zoya  |  70000 |   2" },
  { id: "R6", day: 1, lc: "181", title: "Earning more than 60% of the manager", pattern: "#5 self-join",
    task: "List each person whose salary is more than 60% of their manager's salary, with the manager's name and salary.",
    hint: "Join employees to itself: e for the person, m for the manager, ON m.id = e.manager_id.",
    note: "LeetCode 181 asks for 'more than the manager'. On our rows nobody does (try it: 0 rows), so this version uses 60%. Kabir earns exactly 60% of Asha's salary, so he is not 'more than'. Asha has no manager, so the inner join drops her.",
    code: "SELECT e.name, e.salary, m.name AS manager, m.salary AS manager_salary\nFROM employees e\nJOIN employees m ON m.id = e.manager_id\nWHERE e.salary > 0.6 * m.salary\nORDER BY e.id;",
    output: " name  | salary | manager | manager_salary\n-------+--------+---------+----------------\n Ravi  | 120000 | Asha    |         150000\n Meera | 120000 | Asha    |         150000\n Zoya  |  70000 | Kabir   |          90000" },
  { id: "R7", day: 1, lc: "183", title: "Not anyone's manager", pattern: "#4 anti-join",
    task: "List the people who manage nobody: no one's manager_id points at them.",
    hint: "NOT EXISTS (SELECT 1 FROM employees r WHERE r.manager_id = e.id). Then try NOT IN and see what happens.",
    note: "Only Asha and Kabir manage anyone. NOT IN (SELECT manager_id FROM employees) returns 0 rows, because Asha's manager_id is NULL: the same NULL trap as the self-test.",
    code: "SELECT e.name\nFROM employees e\nWHERE NOT EXISTS (SELECT 1 FROM employees r\n                  WHERE r.manager_id = e.id)\nORDER BY e.id;",
    output: " name\n-------\n Ravi\n Meera\n Zoya\n Dev\n Nina" },
  { id: "R8", day: 1, lc: "570", title: "Managers with at least 5 direct reports", pattern: "#5 self-join + HAVING",
    task: "Show each manager who has at least 5 direct reports, with the count.",
    hint: "Join each person to their manager, GROUP BY the manager, HAVING COUNT(*) >= 5.",
    note: "Asha manages Ravi, Meera, Kabir, Dev and Nina. Group by m.id as well as m.name, in case two managers share a name.",
    code: "SELECT m.name, COUNT(*) AS direct_reports\nFROM employees e\nJOIN employees m ON m.id = e.manager_id\nGROUP BY m.id, m.name\nHAVING COUNT(*) >= 5;",
    output: " name | direct_reports\n------+----------------\n Asha |              5" },
  { id: "R9", day: 2, lc: "180", title: "Three days in a row", pattern: "#8 gaps & islands",
    task: "Which customers logged in on at least 3 consecutive days?",
    hint: "Dedupe to one row per (user, day), then login_date − ROW_NUMBER() is the same for every day in a run.",
    note: "Arjun's duplicate 2 March login is removed first; without that the numbering would break his run. Bela's two days are not consecutive.",
    code: "WITH days AS (\n  SELECT DISTINCT user_id, login_date FROM logins\n), islands AS (\n  SELECT user_id, login_date,\n         login_date - ROW_NUMBER() OVER (PARTITION BY user_id\n                                         ORDER BY login_date)::int AS grp\n  FROM days\n)\nSELECT DISTINCT c.name\nFROM islands i\nJOIN customers c ON c.id = i.user_id\nGROUP BY c.name, i.grp\nHAVING COUNT(*) >= 3\nORDER BY c.name;",
    output: "  name\n--------\n Arjun\n Chirag" },
  { id: "R10", day: 2, lc: "601", title: "Every day inside a 3-day streak", pattern: "#8 gaps & islands",
    task: "List every (user_id, login_date) that belongs to a run of 3 or more consecutive login days, each day once.",
    hint: "Same islands as R9, then COUNT(*) OVER (PARTITION BY user_id, grp) gives each day its run length; keep run length >= 3.",
    note: "Arjun's 5 and 6 March form a run of only 2, so they are left out. A window count keeps the rows; GROUP BY would have squashed them.",
    code: "WITH days AS (\n  SELECT DISTINCT user_id, login_date FROM logins\n), islands AS (\n  SELECT user_id, login_date,\n         login_date - ROW_NUMBER() OVER (PARTITION BY user_id\n                                         ORDER BY login_date)::int AS grp\n  FROM days\n), sized AS (\n  SELECT user_id, login_date,\n         COUNT(*) OVER (PARTITION BY user_id, grp) AS run_len\n  FROM islands\n)\nSELECT user_id, login_date\nFROM sized\nWHERE run_len >= 3\nORDER BY user_id, login_date;",
    output: " user_id | login_date\n---------+------------\n       1 | 2026-03-01\n       1 | 2026-03-02\n       1 | 2026-03-03\n       3 | 2026-03-02\n       3 | 2026-03-03\n       3 | 2026-03-04\n       3 | 2026-03-05" },
  { id: "R11", day: 2, lc: "1204", title: "Last order inside the budget", pattern: "#7 running total",
    task: "Take orders in date order (id breaks ties). Spending stops once the running total would pass 2500. Which is the last order that still fits?",
    hint: "SUM(amount) OVER (ORDER BY ordered_at, id) in a CTE; keep rows with spent <= 2500; take the latest one.",
    note: "Running totals: 400, 1000, 1500, 2200, 2500, 3700, … Order 5 brings the total to exactly 2500, so it still fits.",
    code: "WITH running AS (\n  SELECT id, ordered_at, amount,\n         SUM(amount) OVER (ORDER BY ordered_at, id) AS spent\n  FROM orders\n)\nSELECT id, ordered_at, amount, spent\nFROM running\nWHERE spent <= 2500\nORDER BY ordered_at DESC, id DESC\nLIMIT 1;",
    output: " id | ordered_at | amount | spent\n----+------------+--------+-------\n  5 | 2026-02-25 |    300 |  2500" },
  { id: "R12", day: 2, lc: "1321", title: "3-month moving average, full windows only", pattern: "#7 moving window",
    task: "For each month from October 2025 in monthly_sales, the average revenue over that month and the two before it, rounded to 1 decimal.",
    hint: "Name the window once: ROWS BETWEEN 2 PRECEDING AND CURRENT ROW. Compute it in a CTE over all months, then filter outside.",
    note: "Filtering in the outer query matters: a WHERE inside the CTE would run before the window and cut October's two earlier months out of its average.",
    code: "WITH m AS (\n  SELECT month, revenue,\n         ROUND(AVG(revenue) OVER w, 1) AS avg_3m,\n         COUNT(*) OVER w AS months_in_window\n  FROM monthly_sales\n  WINDOW w AS (ORDER BY month ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)\n)\nSELECT month, revenue, avg_3m\nFROM m\nWHERE months_in_window = 3 AND month >= DATE '2025-10-01'\nORDER BY month;",
    output: "   month    | revenue | avg_3m\n------------+---------+--------\n 2025-10-01 |    1400 | 1316.7\n 2025-11-01 |    1600 | 1416.7\n 2025-12-01 |    2000 | 1666.7\n 2026-01-01 |    1000 | 1533.3\n 2026-02-01 |    1500 | 1500.0\n 2026-03-01 |    1200 | 1233.3\n 2026-04-01 |    1800 | 1500.0" },
  { id: "R13", day: 2, lc: "550", title: "Back the next day", pattern: "#10 first event / retention",
    task: "What fraction of the customers who ever logged in came back on the day after their first login? Round to 2 decimals.",
    hint: "MIN(login_date) per user; count users with EXISTS a login on first_day + 1; divide as numeric.",
    note: "Arjun (1 → 2 March) and Chirag (2 → 3 March) came back; Bela (1 March, then 4 March) didn't. 2 / 3 = 0.67. Diya never logged in, so she is not counted.",
    code: "WITH firsts AS (\n  SELECT user_id, MIN(login_date) AS first_day\n  FROM logins\n  GROUP BY user_id\n)\nSELECT ROUND(COUNT(*) FILTER (WHERE EXISTS (\n                SELECT 1 FROM logins l\n                WHERE l.user_id = f.user_id\n                  AND l.login_date = f.first_day + 1))::numeric\n             / COUNT(*), 2) AS fraction\nFROM firsts f;",
    output: " fraction\n----------\n     0.67" },
  { id: "R14", day: 2, lc: "—", title: "Month-over-month growth in 2026", pattern: "#6 LAG / LEAD",
    task: "For each month of 2026 in monthly_sales: revenue, the previous month's revenue (January's is December 2025), and the growth in percent (1 decimal).",
    hint: "Compute LAG(revenue) OVER (ORDER BY month) in a CTE over all months, then filter to 2026 outside. Multiply by 100.0 before dividing.",
    note: "WHERE runs before window functions. Put the 2026 filter in the same SELECT as LAG and December 2025 is gone before LAG looks for it, so January's prev and growth come out NULL. The CTE computes LAG first and filters after.",
    code: "WITH g AS (\n  SELECT month, revenue,\n         LAG(revenue) OVER (ORDER BY month) AS prev\n  FROM monthly_sales\n)\nSELECT month, revenue, prev,\n       ROUND(100.0 * (revenue - prev) / prev, 1) AS growth_pct\nFROM g\nWHERE month >= DATE '2026-01-01'\nORDER BY month;",
    output: "   month    | revenue | prev | growth_pct\n------------+---------+------+------------\n 2026-01-01 |    1000 | 2000 |      -50.0\n 2026-02-01 |    1500 | 1000 |       50.0\n 2026-03-01 |    1200 | 1500 |      -20.0\n 2026-04-01 |    1800 | 1200 |       50.0" },
  { id: "R15", day: 3, lc: "1193", title: "Monthly orders, with big orders split out", pattern: "#1 conditional aggregation",
    task: "Per month: number of orders, total revenue, number of orders of 700 or more, and their revenue.",
    hint: "GROUP BY the month; COUNT(*) FILTER (WHERE amount >= 700) and SUM(amount) FILTER (…).",
    note: "SUM over no rows is NULL, so January's big revenue needs COALESCE to show 0.",
    code: "SELECT to_char(ordered_at, 'YYYY-MM') AS month,\n       COUNT(*) AS orders,\n       SUM(amount) AS revenue,\n       COUNT(*) FILTER (WHERE amount >= 700) AS big_orders,\n       COALESCE(SUM(amount) FILTER (WHERE amount >= 700), 0) AS big_revenue\nFROM orders\nGROUP BY 1\nORDER BY 1;",
    output: "  month  | orders | revenue | big_orders | big_revenue\n---------+--------+---------+------------+-------------\n 2026-01 |      2 |    1000 |          0 |           0\n 2026-02 |      3 |    1500 |          1 |         700\n 2026-03 |      1 |    1200 |          1 |        1200\n 2026-04 |      2 |    1800 |          2 |        1800" },
  { id: "R16", day: 3, lc: "1045", title: "Did every kind of event", pattern: "#12 relational division",
    task: "Which customers did every kind of event that appears in events?",
    hint: "GROUP BY customer, HAVING COUNT(DISTINCT event) = (SELECT COUNT(DISTINCT event) FROM events).",
    note: "Bela never bought and Diya only viewed. Without DISTINCT, Arjun's two 'buy' rows would be counted twice.",
    code: "SELECT c.name\nFROM events e\nJOIN customers c ON c.id = e.user_id\nGROUP BY c.id, c.name\nHAVING COUNT(DISTINCT e.event) = (SELECT COUNT(DISTINCT event) FROM events)\nORDER BY c.name;",
    output: "  name\n--------\n Arjun\n Chirag" },
  { id: "R17", day: 3, lc: "—", title: "The org chart", pattern: "#13 hierarchy",
    task: "Print everyone with their depth below the CEO and their reporting path, like 'Asha > Kabir > Zoya'.",
    hint: "WITH RECURSIVE: the anchor is manager_id IS NULL; each step joins e.manager_id = chart.id and adds 1 to depth.",
    note: "Sorting by path puts each manager right before the people under them.",
    code: "WITH RECURSIVE chart AS (\n  SELECT id, name, 0 AS depth, name AS path\n  FROM employees\n  WHERE manager_id IS NULL\n  UNION ALL\n  SELECT e.id, e.name, c.depth + 1, c.path || ' > ' || e.name\n  FROM employees e\n  JOIN chart c ON e.manager_id = c.id\n)\nSELECT name, depth, path\nFROM chart\nORDER BY path;",
    output: " name  | depth |        path\n-------+-------+---------------------\n Asha  |     0 | Asha\n Dev   |     1 | Asha > Dev\n Kabir |     1 | Asha > Kabir\n Zoya  |     2 | Asha > Kabir > Zoya\n Meera |     1 | Asha > Meera\n Nina  |     1 | Asha > Nina\n Ravi  |     1 | Asha > Ravi" },
  { id: "R18", day: 3, lc: "—", title: "Median salary", pattern: "#14 median",
    task: "The median salary of the company.",
    hint: "PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY salary). Then say what happens to Nina.",
    note: "Six salaries (Nina's NULL is skipped): the middle two are 120000 and 90000, so the median is 105000.",
    code: "SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY salary) AS median_salary\nFROM employees;",
    output: " median_salary\n---------------\n        105000" },
];

// The 15-pattern catalog on one page; each row matches that pattern's card in the SQL-4 lessons.
const PATTERNS15: ReactNode[][] = [
  ["1", "Conditional aggregation / pivot", "one column per…, count of X and of Y, rate, % of", <>GROUP BY the row key; one <code>SUM(CASE WHEN … THEN x END)</code> or <code>COUNT(*) FILTER (WHERE …)</code> per output column; a rate is <code>AVG</code> of a 1/0 flag</>, <><code>COUNT(CASE … ELSE 0 END)</code> counts every row</>],
  ["2", "Top-N per group, Nth highest", "top 3 per…, highest in each, Nth highest", <><code>DENSE_RANK() OVER (PARTITION BY g ORDER BY x DESC)</code> in a CTE, filter outside; Nth highest wrapped so a miss is NULL</>, "NULL sorts first in DESC (Postgres); ROW_NUMBER cuts a tie in half"],
  ["3", "Dedup, keep latest", "duplicate, latest / current / most recent per…", <><code>ROW_NUMBER() OVER (PARTITION BY key ORDER BY ts DESC, id DESC) = 1</code>; delete with a self-join on <code>a.id &gt; b.id</code> (<code>a.ctid &gt; b.ctid</code> with no key)</>, "no unique tie-breaker: the 'latest' row is arbitrary"],
  ["4", "Anti-join", "never, without, has no…, didn't", <><code>NOT EXISTS</code>, or <code>LEFT JOIN … WHERE right.key IS NULL</code></>, "NOT IN over a column with one NULL returns 0 rows"],
  ["5", "Self-join comparison", "than their manager, than yesterday, pairs", "join t to t under two aliases: relation in ON, comparison in WHERE; a.id < b.id for pairs", "a.id <> b.id lists every pair twice; LAG is not 'yesterday' when a day is missing"],
  ["6", "Previous / next row, growth", "previous, change, MoM, YoY", <><code>LAG(x) OVER (ORDER BY period)</code>, then <code>100.0 * (x − prev) / NULLIF(prev, 0)</code></>, "integer division gives 0; a missing period shifts LAG"],
  ["7", "Running total / moving average", "cumulative, so far, to date, rolling", <><code>SUM(x) OVER (ORDER BY t, id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)</code>; <code>n PRECEDING</code> for a moving window</>, "the default RANGE frame gives tied rows one total"],
  ["8", "Gaps & islands / streaks", "consecutive, in a row, streak", <>dedupe to one row per day; <code>day − ROW_NUMBER()</code> per user is constant inside a run; GROUP BY it</>, "a duplicate day pushes the numbering ahead and merges streaks"],
  ["9", "Sessionization", "session, visit, idle more than 30 min", "flag 1 when the LAG gap exceeds the timeout (or there is no previous row); running SUM of the flags = session number", "no PARTITION BY user: different users' clicks interleave"],
  ["10", "First event / funnel / retention", "first, came back, cohort, funnel, conversion", "MIN(date) per user, then join back; COUNT(DISTINCT user) FILTER per step; EXISTS a row at first day + k", "counting events, not users; a LEFT JOIN onto duplicates inflates retention"],
  ["11", "Cartesian fill", "every X for every Y, include zeros", "CROSS JOIN (or generate_series) builds the grid; LEFT JOIN the facts with the match in ON; COUNT a facts column; COALESCE", "COUNT(*) counts an empty cell as 1; the match in WHERE deletes the zeros"],
  ["12", "Relational division / set difference", "all, every one of, only, but not", <><code>HAVING COUNT(DISTINCT item) = (SELECT COUNT(*) FROM items)</code>; "A but not B" is <code>EXCEPT</code></>, "COUNT without DISTINCT counts repeats"],
  ["13", "Hierarchy", "manager chain, everyone under, depth, path", <><code>WITH RECURSIVE</code>: anchor (the roots) UNION ALL children joined to the previous round</>, "a cycle never ends: CYCLE clause or a depth cap"],
  ["14", "Median / percentile", "median, middle value, p90", <><code>PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY x)</code>; or ROW_NUMBER + <code>COUNT(*) OVER ()</code>, rows (n + 1) / 2 and (n + 2) / 2, AVG</>, "NULLs left in the count move the middle"],
  ["15", "Interval overlap", "overlap, clash, double booking", <><code>a.start &lt; b.end AND b.start &lt; a.end</code> (and a.id &lt; b.id)</>, "BETWEEN misses a swallowed interval and flags touching ones"],
];

const FULL_ROWS = [
  ["Asha", "Engineering"], ["Ravi", "Engineering"], ["Meera", "Engineering"], ["Kabir", "Sales"],
  ["Zoya", "Sales"], ["Dev", "HR"], ["Nina", null], [null, "Legal"],
];

const JOINS = `SELECT
  (SELECT count(*) FROM employees e JOIN departments d ON d.id = e.dept_id)       AS inner_join,
  (SELECT count(*) FROM employees e LEFT JOIN departments d ON d.id = e.dept_id)  AS left_join,
  (SELECT count(*) FROM employees e RIGHT JOIN departments d ON d.id = e.dept_id) AS right_join,
  (SELECT count(*) FROM employees e FULL JOIN departments d ON d.id = e.dept_id)  AS full_join,
  (SELECT count(*) FROM employees CROSS JOIN departments)                         AS cross_join;`;

const NOTIN = `SELECT name FROM departments
WHERE id NOT IN (SELECT dept_id
                 FROM employees);`;

function RevisionBody() {
  return (
    <>
      <Scenario
        title="Four days of SQL revision before the interview"
        cast={[
          ["employees / departments", "the same 7-person company from lesson 1: every concept answer below is checked on these rows"],
          ["Nina", "NULL department and salary: the trap inside half the must-answer questions"],
          ["Legal", "the department with nobody: anti-join and RIGHT / FULL JOIN row counts"],
          ["Ravi & Meera", "tied at 120000: the ranking-function question"],
          ["redo list", "18 problems on the company and shop tables, each with a hidden solution, done against the clock"],
          ["traffic-light sheet", "one line per question or problem, marked red / yellow / green"],
        ]}
      >
        <p>
          This kit is four days of SQL revision and needs nothing outside the SQL course. Days 1–3 drill SQL; day 4 redoes
          whatever is still red and ends with a mock interview. You will not learn new patterns now: you will
          prove, with a timer, that the ones you know come out fast and correct, and that you can explain every core concept out
          loud in two minutes. The one resource is your own work: your pattern cards from{" "}
          <a href="#/sql/pattern-method">the pattern lessons</a>, plus the one-page pattern sheet and the redo list below. Load the company tables
          and the shop tables (both scripts are below) once more; every concept
          answer and every redo in this lesson runs on them.
        </p>
        <p>
          Revising DBMS and OS too? The Study plan's <a href="#/plan/last-2-weeks">Final revision</a> table puts SQL after the{" "}
          <a href="#/dbms/dbms-revision">DBMS revision kit</a> and the{" "}
          <a href="#/os/os-revision">OS revision kit</a>: do days 1–3 here in its SQL days, and day 4 becomes its mixed-mock day.
          Nothing below depends on them.
        </p>
      </Scenario>
      <Compare>
        <Side title="employees">
          <Rows head={EMP_HEAD} rows={EMP_ROWS} hl={[7]} note="Nina (row 7): dept_id and salary are NULL." />
        </Side>
        <Side title="departments">
          <Rows head={DEPT_HEAD} rows={DEPT_ROWS} hl={[4]} note="Legal: nobody points at it." />
        </Side>
      </Compare>
      <Code id="setup" file="company.sql" code={COMPANY_SQL} />
      <Code id="shop-setup" file="shop.sql" code={PATTERNS_SQL} note="The shop tables (customers, orders, logins, events, monthly_sales and more) for redos R9–R16." />

      <h2>The four days at a glance</h2>
      <p>
        Days 1–3 have the same shape: a <strong>paper set</strong> first, while your head is cold (5 problems, 45 minutes, pen
        only), then <strong>the day's redo problems</strong> (8, 6 and 4 of them) typed into psql and timed, then <strong>about 4 concept questions</strong> answered
        aloud. Roughly 2 hours 15 minutes a day. The days follow the pattern families, so one day's problems reinforce each
        other.
      </p>
      <Flow
        caption={<>The four days. Day 4 is for reds and a mock with a friend (20 minutes of SQL: one problem, two concept questions); the evening before the interview is cheat sheets only.</>}
        chart={`flowchart LR
  D1["Day 1 · ranking and comparison<br/>paper set 1 · redo R1–R8 · concepts 1–4"] --> D2["Day 2 · time series<br/>paper set 2 · redo R9–R14 · concepts 5–8"]
  D2 --> D3["Day 3 · shaping<br/>paper set 3 · redo R15–R18 · concepts 9–11"]
  D3 --> D4["Day 4 · reds only<br/>then a mock"]
  D4 --> E["Evening before · cheat sheets"]`}
      />
      <Flow
        caption={<>One SQL day, in order. The paper set comes first on purpose: syntax you can only recall while staring at an editor is syntax you will fumble in a live round.</>}
        chart={`flowchart TD
  P["Paper set · 5 problems · 45 min<br/>pen only, no autocomplete"] --> C1["Type your paper answers into psql<br/>mark each red / yellow / green"]
  C1 --> R["Redo the day's problems in psql<br/>timer on: 15 min each, 25 for R5 and R10"]
  R --> Q["Concept questions aloud<br/>2 min each, recorded"]
  Q --> S["Update the traffic-light sheet<br/>reds go to day 4"]`}
      />

      <h2>The 15 patterns on one page</h2>
      <p>
        The redo table below names a pattern for every problem. If a number doesn't instantly bring back its move, this sheet
        does: signal words → core move → the trap that costs marks. It is the short form of the pattern cards in{" "}
        <a href="#/sql/patterns-rank">Ranking &amp; comparison</a>, Time-series (<a href="#/sql/patterns-time">I</a>,{" "}
        <a href="#/sql/patterns-time-2">II</a>) and Shaping (<a href="#/sql/patterns-shape">I</a>,{" "}
        <a href="#/sql/patterns-shape-2">II</a>). Cover the last two columns and recite them from the first three.
      </p>
      <Table head={["#", "Pattern", "Signal words", "Core move", "Trap"]} rows={PATTERNS15} />

      <h2>The 18 redo problems</h2>
      <p>
        These are the core interview problems, rewritten for our tables, so you can check every answer in psql. Read the
        task, name the pattern, write the query, run it, and only then open the solution and compare the output. The LC
        number is the same problem's LeetCode version; doing it there too is optional.
      </p>
      {[1, 2, 3].map((day) => (
        <div key={day}>
          <h3>Day {day}</h3>
          {REDO_IN.filter((r) => r.day === day).map((r) => (
            <Exercise
              key={r.id}
              title={`${r.id} · ${r.title} (${r.pattern}${r.lc === "—" ? "" : `, LC ${r.lc}`})`}
              hint={<>{r.hint}</>}
              solution={<Code id={`redo-${r.id}`} file="psql" code={r.code} output={r.output} note={r.note} />}
            >
              <p>{r.task}</p>
            </Exercise>
          ))}
        </div>
      ))}

      <h2>Optional extra: the 30 LeetCode redos</h2>
      <p>
        Not needed to finish this kit. If you also practised on LeetCode, this is the roadmap's SQL must-answer list, plus
        three extra mediums: open each by number and solve it in PostgreSQL. The three without a number are R14, R17 and R18
        above. The pattern column uses the 15-pattern catalog from{" "}
        <a href="#/sql/pattern-method">How to solve any SQL problem</a>; the full SQL 50 mapping is in{" "}
        <a href="#/sql/sql50-plan">the practice plan</a>.
      </p>
      <Table head={["Day", "LC", "Problem", "Level", "Pattern", "One-line approach"]} rows={REDO} />
      <Callout kind="rule" title="Time boxes">
        <p>
          The roadmap's bar is <strong>mediums in 15 minutes or less</strong>. Use easy ≤ 8 and hard ≤ 25 minutes as the matching
          guide. These are redos, so most should come in well under the box; if a redo takes longer than the first solve did, the
          pattern hasn't stuck yet, mark it red.
        </p>
      </Callout>

      <h2>The three paper sets</h2>
      <p>
        Five problems, 45 minutes, pen and paper. Each set mixes five different patterns so you must <em>recognise</em> the
        pattern, not just recall the last one you did. The problems are redos from the list above, always from the other
        days, so a set never repeats that day's own redos: read only the task, write
        full, runnable SQL (commas, aliases, GROUP BY lists, the lot), then type it into psql unchanged and compare with the
        hidden solution.
      </p>
      <Table
        head={["Set", "When", "Problems (pattern)", "Pass mark"]}
        rows={[
          ["1", "Day 1, first thing", "R15 (#1) · R11 (#7) · R9 (#8) · R14 (#6) · R17 (#13)", "4 of 5 run first time in psql"],
          ["2", "Day 2, first thing", "R5 (#2) · R8 (#5) · R16 (#12) · R18 (#14) · R7 (#4)", "4 of 5"],
          ["3", "Day 3, first thing", "R6 (#5) · R3 (#2) · R13 (#10) · R12 (#7) · R10 (#8)", "4 of 5"],
        ]}
      />

      <h2>The self-test method</h2>
      <p>
        For every concept question: start a 2-minute timer, answer <strong>out loud</strong>, record yourself. Three parts, in this
        order: <strong>why</strong> (what it is and why anyone cares), <strong>how</strong> (the mechanism, on a concrete example)
        and <strong>trade-off</strong> (when you'd choose otherwise, and what a real database does). The model answers below use
        the same idea in four labelled layers: definition → mechanism → trade-off → real system.
      </p>
      <Table
        head={["Colour", "Concept question", "Problem"]}
        rows={[
          ["Green", "All three parts, under 2 minutes, with a concrete example", "Output matches the solution on the first run, inside the time box"],
          ["Yellow", "Right, but over 2 minutes, or the trade-off was missing", "Correct, but over the box or after one wrong run"],
          ["Red", "Wrong, blank, or you needed notes", "Needed a hint or the solution, or took over twice the box"],
        ]}
      />
      <p>
        When the redos happen: before day 1, a 20-minute cold pass over the 11 concepts seeds the sheet; each day's reds are
        redone at the start of the next day, and every red and yellow once more on day 4, before the mock. It's a compressed version of the plan's 3-days / 1-week rule, because this kit is only 4 days.
      </p>
      <Flow
        caption={<>The traffic-light loop: every answer gets a colour, and the colour decides when you see it again.</>}
        chart={`flowchart TD
  Q["Ask the question aloud<br/>2-minute timer, recording on"] --> A["Answer: why → how → trade-off"]
  A --> M{"Play it back"}
  M -- "all 3 parts, under 2 min" --> G["GREEN<br/>glance at it the evening before"]
  M -- "right but slow / no trade-off" --> Y["YELLOW<br/>re-read the model answer, redo on day 4"]
  M -- "wrong or blank" --> R["RED<br/>redo the next morning and on day 4"]
  Y --> Q
  R --> Q`}
      />
      <p>Here is one 2-minute answer, walked on the company rows: "Why does NOT IN sometimes return nothing?"</p>
      <Stepper code="notin" after={<Code id="notin" file="notin.sql" code={NOTIN} output={` name\n------\n(0 rows)`} />}>
        <Step line="2-3" caption={<><b>Why (0:00–0:30).</b> "We want departments nobody works in: the answer should be Legal. The subquery gives every employee's dept_id: 1, 1, 1, 2, 2, 3 and Nina's NULL."</>}>
          <Rows title="SELECT dept_id FROM employees" head={["name", "dept_id"]} rows={EMP_ROWS.map((r) => [r[1], r[2]])} hl={[7]} />
        </Step>
        <Step line={2} caption={<><b>How (0:30–1:15).</b> "<code>4 NOT IN (…)</code> means 4 differs from every element: a chain of ANDs. The last test is <code>4 &lt;&gt; NULL</code>, which is unknown. true AND unknown is unknown, and WHERE keeps only true, so Legal is dropped. Engineering, Sales and HR are dropped because they match."</>}>
          <Rows title="evaluating Legal (id 4)" head={["test", "result"]} rows={[["4 <> 1", "true"], ["4 <> 2", "true"], ["4 <> 3", "true"], ["4 <> NULL", "unknown"], ["AND of all", "unknown → dropped"]]} hl={[4, 5]} />
        </Step>
        <Step line="1-3" caption={<><b>Trade-off (1:15–2:00).</b> "Use NOT EXISTS: a NULL simply never matches, so Legal comes back. It's also faster in Postgres: NOT EXISTS becomes an anti-join, while NOT IN can't, because of exactly this NULL rule. NOT IN is safe only on a NOT NULL column."</>}>
          <Rows title="NOT EXISTS version" head={["name"]} rows={[["Legal"]]} hl={[1]} />
        </Step>
      </Stepper>

      <h2>The must-answer concepts</h2>
      <p>
        The roadmap's SQL concept list, in order. Each one has a query on the company rows with real PostgreSQL 18 output, then a
        model answer to hide and self-test against. Days 1, 2 and 3 take concepts 1–4, 5–8 and 9–11.
      </p>

      <h3>1–2 · Logical execution order, and WHERE vs HAVING</h3>
      <Code
        id="order"
        file="psql"
        code={`SELECT dept_id, count(*) AS n
FROM employees
WHERE salary > 60000
GROUP BY dept_id
HAVING count(*) > 1
ORDER BY n DESC;`}
        output={` dept_id | n
---------+---
       1 | 3
       2 | 2`}
      />
      <Flow
        caption={<>The query above, clause by clause, with the company row counts. Nina leaves at WHERE (NULL &gt; 60000 is unknown); HR leaves at HAVING (one person).</>}
        chart={`flowchart LR
  F["1 · FROM employees<br/>7 rows"] --> W["2 · WHERE salary > 60000<br/>6 rows"]
  W --> G["3 · GROUP BY dept_id<br/>3 groups"]
  G --> H["4 · HAVING count(*) > 1<br/>2 groups"]
  H --> S["5 · SELECT … AS n<br/>alias born here"]
  S --> O["6 · ORDER BY n DESC"]
  O --> L["7 · LIMIT (none)"]`}
      />
      <QA level="basic" q="In what order does a SELECT run, and why does it matter?">
        <Layers
          d={<>The logical order is FROM / JOIN → WHERE → GROUP BY → HAVING → window functions → SELECT → DISTINCT → ORDER BY → LIMIT / OFFSET. Each clause works on the result of the one before.</>}
          m={<>In the query above: 7 rows → WHERE leaves 6 → 3 groups → HAVING keeps 2 → SELECT names the count <code>n</code> → ORDER BY can use <code>n</code>. An alias doesn't exist before SELECT, so <code>HAVING n &gt; 1</code> fails in Postgres; a window function can't be filtered in WHERE, so you wrap it in a CTE.</>}
          t={<>It is logical, not physical: the planner may push filters down, read an index to avoid sorting, or stop early for LIMIT. It only promises the result is the same as if this order ran.</>}
          r={<>Postgres rejects aliases in WHERE and HAVING (<code>column "n" does not exist</code>). MySQL 8 accepts an alias in HAVING as an extension (per the MySQL 8 manual), which is why a LeetCode MySQL answer can break when you paste it into Postgres.</>}
        />
      </QA>
      <Code id="whereagg" file="psql" code={`SELECT dept_id FROM employees WHERE count(*) > 1 GROUP BY dept_id;`} output={`ERROR:  aggregate functions are not allowed in WHERE`} outputKind="compile" />
      <QA level="basic" q="WHERE vs HAVING?">
        <Layers
          d={<>WHERE filters <em>rows</em> before grouping; HAVING filters <em>groups</em> after the aggregates are computed.</>}
          m={<>WHERE can't hold an aggregate (the error above): when it runs, no groups exist yet. In our query WHERE removes Nina before counting; HAVING then removes HR, whose group has one row.</>}
          t={<>Put every condition that doesn't need an aggregate in WHERE: fewer rows reach GROUP BY, and an index on the column can be used. The same condition in HAVING gives the same answer, just later.</>}
          r={<>Postgres quietly moves an aggregate-free HAVING condition into WHERE: <code>EXPLAIN</code> of <code>… GROUP BY dept_id HAVING dept_id &gt; 1</code> shows <code>Filter: (dept_id &gt; 1)</code> on the scan, below the HashAggregate. Don't rely on every engine doing that.</>}
        />
      </QA>

      <h3>3 · Join row counts</h3>
      <p>One query, five joins, the same two tables. Predict each number, then step through.</p>
      <Stepper code="joins" after={<Code id="joins" file="join_counts.sql" code={JOINS} output={` inner_join | left_join | right_join | full_join | cross_join
------------+-----------+------------+-----------+------------
          6 |         7 |          7 |         8 |         28`} />}>
        <Step line={2} caption={<><b>INNER: 6.</b> Only matching pairs. Nina (dept NULL) matches nothing: NULL = anything is unknown. Legal matches nobody.</>}>
          <Rows head={["employee", "department"]} rows={FULL_ROWS} dim={[7, 8]} />
        </Step>
        <Step line={3} caption={<><b>LEFT: 7.</b> Every employee, matched or not. Nina comes back with a NULL department.</>}>
          <Rows head={["employee", "department"]} rows={FULL_ROWS} hl={[7]} dim={[8]} />
        </Step>
        <Step line={4} caption={<><b>RIGHT: 7.</b> Every department. Legal comes back with a NULL employee; Nina is gone again.</>}>
          <Rows head={["employee", "department"]} rows={FULL_ROWS} hl={[8]} dim={[7]} />
        </Step>
        <Step line={5} caption={<><b>FULL: 8.</b> The 6 matches + unmatched left (Nina) + unmatched right (Legal).</>}>
          <Rows head={["employee", "department"]} rows={FULL_ROWS} hl={[7, 8]} />
        </Step>
        <Step line={6} caption={<><b>CROSS: 28.</b> Every employee with every department, no condition: 7 × 4. Here are Asha's 4 rows; the other 6 people get 4 each.</>}>
          <Rows head={["employee", "department"]} rows={[["Asha", "Engineering"], ["Asha", "Sales"], ["Asha", "HR"], ["Asha", "Legal"]]} note="… 24 more rows" />
        </Step>
      </Stepper>
      <QA level="mid" q="How many rows does a join return when keys repeat or are NULL?">
        <Layers
          d={<>INNER keeps matching pairs; LEFT adds unmatched left rows (NULL-padded); RIGHT adds unmatched right rows; FULL adds both; CROSS is every pair, m × n.</>}
          m={<>For each key value, the join produces (left rows with that key) × (right rows with that key). NULL keys match nothing. Join employees to itself on <code>dept_id</code>: Engineering 3 × 3 + Sales 2 × 2 + HR 1 × 1 = 14 rows, and Nina contributes none.</>}
          t={<>A duplicate on the side you thought was "one" silently multiplies rows and inflates every SUM after it (fan-out). Count rows before and after a join, or aggregate first and join the totals.</>}
          r={<>The classic production bug: <code>orders JOIN order_items</code> then <code>SUM(orders.amount)</code> counts each order once per item. MySQL has no FULL OUTER JOIN (per the MySQL 8 manual): emulate it with a LEFT JOIN UNION ALL the RIGHT JOIN rows whose left key IS NULL.</>}
        />
      </QA>

      <h3>4 · COUNT variants</h3>
      <Code
        id="counts"
        file="psql"
        code={`SELECT count(*) AS all_rows, count(dept_id) AS with_dept,
       count(DISTINCT dept_id) AS depts, count(salary) AS with_salary,
       avg(salary) AS avg_salary
FROM employees;`}
        output={` all_rows | with_dept | depts | with_salary |     avg_salary
----------+-----------+-------+-------------+---------------------
        7 |         6 |     3 |           6 | 102500.000000000000`}
      />
      <QA level="basic" q="COUNT(*) vs COUNT(col) vs COUNT(DISTINCT col)?">
        <Layers
          d={<><code>COUNT(*)</code> counts rows. <code>COUNT(col)</code> counts non-NULL values of col. <code>COUNT(DISTINCT col)</code> counts different non-NULL values. <code>COUNT(1)</code> is the same as <code>COUNT(*)</code>.</>}
          m={<>7 rows, 6 with a department (Nina's NULL skipped), 3 different departments, 6 salaries. Every aggregate except COUNT(*) skips NULLs: the average is 615000 / 6 = 102500, not / 7.</>}
          t={<>Pick on purpose. After a LEFT JOIN, <code>COUNT(e.id)</code> gives Legal 0 while <code>COUNT(*)</code> gives it 1 (the NULL-padded row). For AVG, decide whether unknown means "exclude" (default) or "zero" (<code>COALESCE(salary, 0)</code>).</>}
          r={<>Postgres has no stored row count: under MVCC each transaction may see a different number of rows, so <code>COUNT(*)</code> on a big table must scan the table or an index. For a fast estimate read <code>pg_class.reltuples</code>. InnoDB doesn't keep a row count either, for the same reason (per the MySQL 8 manual).</>}
        />
      </QA>

      <h3>5 · NOT IN vs NOT EXISTS with NULL</h3>
      <Compare>
        <Side kind="bad" title="NOT IN: hashed SubPlan">
          <Code id="planin" file="psql" code={`EXPLAIN (COSTS OFF) SELECT name FROM departments
WHERE id NOT IN (SELECT dept_id FROM employees);`} output={`                      QUERY PLAN
------------------------------------------------------
 Seq Scan on departments
   Filter: (NOT (ANY (id = (hashed SubPlan 1).col1)))
   SubPlan 1
     ->  Seq Scan on employees`} />
        </Side>
        <Side kind="good" title="NOT EXISTS: anti-join">
          <Code id="planex" file="psql" code={`EXPLAIN (COSTS OFF) SELECT name FROM departments d
WHERE NOT EXISTS (SELECT 1 FROM employees e
                  WHERE e.dept_id = d.id);`} output={`              QUERY PLAN
---------------------------------------
 Hash Right Anti Join
   Hash Cond: (e.dept_id = d.id)
   ->  Seq Scan on employees e
   ->  Hash
         ->  Seq Scan on departments d`} note="This one returns Legal. Plans are from PG18 on 7 rows; on big tables the join method may change." />
        </Side>
      </Compare>
      <QA level="mid" q="Why does NOT IN return no rows when the subquery has a NULL? What do you use instead?">
        <Layers
          d={<><code>x NOT IN (list)</code> is true only if x differs from every element. <code>NOT EXISTS (subquery)</code> is true if the subquery finds no matching row.</>}
          m={<>NOT IN expands to <code>4 &lt;&gt; 1 AND … AND 4 &lt;&gt; NULL</code>; the last test is unknown, so the whole AND is never true and every department is dropped. In NOT EXISTS, Nina's NULL just fails to match, so Legal survives.</>}
          t={<>NOT EXISTS is correct by default and plans as an anti-join. NOT IN is fine only on a NOT NULL column, or with <code>WHERE dept_id IS NOT NULL</code> inside the subquery. LEFT JOIN … IS NULL is the third, equally correct form.</>}
          r={<>Postgres can't turn NOT IN into an anti-join because of this NULL rule, so it uses a hashed SubPlan; if the planner thinks the hash won't fit in <code>work_mem</code>, it plans a plain SubPlan that rescans the subquery for every outer row. That's how a NOT IN query goes from milliseconds to minutes as a table grows.</>}
        />
      </QA>

      <h3>6 · UNION vs UNION ALL</h3>
      <Code
        id="union"
        file="psql"
        code={`SELECT
  (SELECT count(*) FROM (SELECT dept_id FROM employees UNION ALL SELECT id FROM departments) t) AS union_all,
  (SELECT count(*) FROM (SELECT dept_id FROM employees UNION     SELECT id FROM departments) t) AS union_;`}
        output={` union_all | union_
-----------+--------
        11 |      5`}
      />
      <QA level="basic" q="UNION vs UNION ALL?">
        <Layers
          d={<>Both stack the rows of two queries with the same number of columns and compatible types. UNION ALL keeps everything; UNION then removes duplicate rows.</>}
          m={<>7 employee dept_ids + 4 department ids = 11 rows. UNION leaves 5: 1, 2, 3, 4 and one NULL. For de-duplication NULLs count as equal to each other, unlike with <code>=</code>.</>}
          t={<>UNION has to sort or hash every row to find duplicates. Use UNION ALL whenever the branches can't overlap or duplicates are fine; reach for UNION only when you truly need distinct rows. Column names come from the first branch.</>}
          r={<>In Postgres, <code>EXPLAIN</code> of the UNION shows a <code>HashAggregate</code> on top of the <code>Append</code>; UNION ALL is the bare <code>Append</code>. On millions of rows that extra node is the whole cost difference.</>}
        />
      </QA>

      <h3>7 · DELETE vs TRUNCATE vs DROP</h3>
      <Compare>
        <Side title="TRUNCATE is blocked by a foreign key">
          <Code id="trfk" file="psql" code={`TRUNCATE departments;`} outputKind="compile" output={`ERROR:  cannot truncate a table referenced in a foreign key constraint
DETAIL:  Table "employees" references "departments".
HINT:  Truncate table "employees" at the same time, or use TRUNCATE ... CASCADE.`} />
        </Side>
        <Side title="…and is transactional in Postgres">
          <Code id="trtx" file="psql" code={`BEGIN;
DELETE FROM employees WHERE dept_id = 3;
TRUNCATE employees;
SELECT count(*) FROM employees;
ROLLBACK;
SELECT count(*) FROM employees;`} output={`BEGIN
DELETE 1
TRUNCATE TABLE
 count
-------
     0

ROLLBACK
 count
-------
     7`} />
        </Side>
      </Compare>
      <QA level="basic" q="DELETE vs TRUNCATE vs DROP?">
        <Layers
          d={<>DELETE removes the rows you choose (it takes a WHERE). TRUNCATE removes all rows at once. DROP removes the table itself: data, definition, indexes, grants.</>}
          m={<>DELETE works row by row: fires row triggers, checks foreign keys, and in Postgres leaves each deleted row as a dead version for VACUUM. TRUNCATE skips per-row work and gives the table fresh empty storage; it refuses if another table references it, unless CASCADE. DROP deletes the catalog entry and the files.</>}
          t={<>DELETE: selective, slow on huge tables, light row locks. TRUNCATE: instant, but takes an ACCESS EXCLUSIVE lock (blocks even readers), no WHERE, no row triggers. DROP: you must recreate the table and its grants.</>}
          r={<>In Postgres all three are transactional: the demo rolls back a TRUNCATE (add <code>RESTART IDENTITY</code> to reset sequences). In MySQL, TRUNCATE and DROP cause an implicit commit and can't be rolled back (per the MySQL 8 manual). So "TRUNCATE can't be rolled back" is a MySQL / Oracle answer, not a universal one; say which engine you mean.</>}
        />
      </QA>

      <h3>8 · Ranking functions</h3>
      <Code
        id="rank"
        file="psql"
        code={`SELECT name, salary,
       ROW_NUMBER() OVER w AS row_number,
       RANK()       OVER w AS rank,
       DENSE_RANK() OVER w AS dense_rank
FROM employees
WHERE salary IS NOT NULL
WINDOW w AS (ORDER BY salary DESC)
ORDER BY row_number;`}
        output={` name  | salary | row_number | rank | dense_rank
-------+--------+------------+------+------------
 Asha  | 150000 |          1 |    1 |          1
 Ravi  | 120000 |          2 |    2 |          2
 Meera | 120000 |          3 |    2 |          2
 Kabir |  90000 |          4 |    4 |          3
 Zoya  |  70000 |          5 |    5 |          4
 Dev   |  65000 |          6 |    6 |          5`}
        note="Ravi got 2 and Meera 3 this time; nothing guarantees it. ROW_NUMBER on a tie is arbitrary unless the window has a tie-breaker."
      />
      <QA level="basic" q="ROW_NUMBER vs RANK vs DENSE_RANK?">
        <Layers
          d={<>All three number rows in a window's order. ROW_NUMBER gives 1, 2, 3… with no ties. RANK lets ties share and then skips (1, 2, 2, 4). DENSE_RANK lets ties share without skipping (1, 2, 2, 3).</>}
          m={<>Ravi and Meera tie at 120000: RANK gives both 2 and Kabir 4; DENSE_RANK gives both 2 and Kabir 3. So "third-highest salary" is Kabir by DENSE_RANK = 3, but nobody has RANK = 3.</>}
          t={<>Choose by the question: Nth highest <em>distinct</em> value → DENSE_RANK; exactly N rows (dedup, keep latest) → ROW_NUMBER plus a unique tie-breaker; competition ranking → RANK. Window functions run after WHERE, so filtering on them needs a subquery or CTE.</>}
          r={<>LC 178 is DENSE_RANK, LC 185 is DENSE_RANK ≤ 3 per department, LC 196's keep-one-per-email is ROW_NUMBER = 1. Postgres computes all three from one sort when they share a window, which is what the <code>WINDOW w</code> clause expresses.</>}
        />
      </QA>

      <h3>9 · Correlated subqueries</h3>
      <Compare>
        <Side title="Correlated: re-run per employee">
          <Code id="corr" file="psql" code={`SELECT e.name, e.dept_id, e.salary
FROM employees e
WHERE e.salary > (SELECT avg(x.salary)
                  FROM employees x
                  WHERE x.dept_id = e.dept_id);`} output={` name  | dept_id | salary
-------+---------+--------
 Asha  |       1 | 150000
 Kabir |       2 |  90000`} />
        </Side>
        <Side title="Its plan: SubPlan inside the filter">
          <Code id="corrplan" file="psql" code={`EXPLAIN (COSTS OFF)
SELECT e.name, e.dept_id, e.salary
FROM employees e
WHERE e.salary > (SELECT avg(x.salary)
                  FROM employees x
                  WHERE x.dept_id = e.dept_id);`} output={`                  QUERY PLAN
-----------------------------------------------
 Seq Scan on employees e
   Filter: ((salary)::numeric > (SubPlan 1))
   SubPlan 1
     ->  Aggregate
           ->  Seq Scan on employees x
                 Filter: (dept_id = e.dept_id)`} />
        </Side>
      </Compare>
      <QA level="mid" q="What is a correlated subquery, and when would you rewrite one?">
        <Layers
          d={<>A subquery that uses a column of the outer query, so logically it is re-evaluated for each outer row.</>}
          m={<>For Asha it averages Engineering (130000), for Kabir Sales (80000). Dev's 65000 isn't above HR's 65000. Nina's dept is NULL, so <code>x.dept_id = NULL</code> matches nothing, the average is NULL, the comparison is unknown, and she's dropped.</>}
          t={<>Clear to read, but can cost outer rows × inner rows. Rewrite as a join to a grouped CTE, or a window: <code>avg(salary) OVER (PARTITION BY dept_id)</code> in a subquery, then filter. Both gave the same two rows here in one pass.</>}
          r={<>The plan's <code>SubPlan 1</code> inside the Filter is Postgres running the aggregate once per outer row. Postgres does turn correlated EXISTS / NOT EXISTS into semi- and anti-joins, but not a scalar aggregate like this one, so the rewrite is on you.</>}
        />
      </QA>

      <h3>10 · CTE vs view vs materialized view</h3>
      <p>New hire Isha (id 8, 80000) joins Legal. A live view sees her at once; a materialized view doesn't until it's refreshed.</p>
      <Code
        id="matview"
        file="psql"
        code={`BEGIN;
CREATE MATERIALIZED VIEW dept_pay AS
  SELECT d.name, count(e.id) AS headcount, sum(e.salary) AS payroll
  FROM departments d LEFT JOIN employees e ON e.dept_id = d.id
  GROUP BY d.name;
CREATE VIEW dept_pay_live AS
  SELECT d.name, count(e.id) AS headcount, sum(e.salary) AS payroll
  FROM departments d LEFT JOIN employees e ON e.dept_id = d.id
  GROUP BY d.name;
INSERT INTO employees VALUES (8, 'Isha', 4, 1, 80000, '2024-06-01');
SELECT 'view' AS source, * FROM dept_pay_live WHERE name = 'Legal'
UNION ALL
SELECT 'matview', * FROM dept_pay WHERE name = 'Legal';
REFRESH MATERIALIZED VIEW dept_pay;
SELECT 'matview' AS source, * FROM dept_pay WHERE name = 'Legal';
ROLLBACK;`}
        hl="11-13"
        output={`BEGIN
SELECT 4
CREATE VIEW
INSERT 0 1
 source  | name  | headcount | payroll
---------+-------+-----------+---------
 view    | Legal |         1 |   80000
 matview | Legal |         0 |

REFRESH MATERIALIZED VIEW
 source  | name  | headcount | payroll
---------+-------+-----------+---------
 matview | Legal |         1 |   80000

ROLLBACK`}
      />
      <QA level="mid" q="CTE vs view vs materialized view?">
        <Layers
          d={<>A CTE (<code>WITH x AS (…)</code>) is a named subquery that lives for one statement. A view is a saved query: a name in the catalog, no data. A materialized view saves the query's <em>result rows</em> on disk.</>}
          m={<>The view re-runs its query every time, so it saw Isha immediately (1, 80000). The materialized view is a snapshot from creation time and showed 0 until <code>REFRESH</code> re-ran the query.</>}
          t={<>CTE: readability and recursion, one query only. View: reuse and security (grant SELECT on the view, not the base table), but no speed-up by itself. Materialized view: fast reads of an expensive query, paid for with stale data and refresh cost; plain REFRESH blocks readers, <code>REFRESH … CONCURRENTLY</code> doesn't but needs a unique index.</>}
          r={<>Since Postgres 12 a non-recursive CTE that is referenced once is inlined into the main query; before 12 every CTE was an optimisation fence. Force either behaviour with <code>AS MATERIALIZED</code> / <code>NOT MATERIALIZED</code>. MySQL 8 has CTEs (recursive too) but no materialized views (per the MySQL 8 manual); teams use summary tables refreshed by a job.</>}
        />
      </QA>

      <h3>11 · Keys and cascades</h3>
      <Compare>
        <Side kind="bad" title="Default (NO ACTION): delete refused">
          <Code id="fkdel" file="psql" code={`DELETE FROM departments WHERE id = 1;`} outputKind="compile" output={`ERROR:  update or delete on table "departments" violates foreign key constraint "employees_dept_id_fkey" on table "employees"
DETAIL:  Key (id)=(1) is still referenced from table "employees".`} />
        </Side>
        <Side kind="good" title="ON DELETE SET NULL">
          <Code id="setnull" file="psql" code={`BEGIN;
ALTER TABLE employees
  DROP CONSTRAINT employees_dept_id_fkey,
  ADD FOREIGN KEY (dept_id) REFERENCES departments(id) ON DELETE SET NULL;
DELETE FROM departments WHERE id = 3;
SELECT name, dept_id FROM employees WHERE name = 'Dev';
ROLLBACK;`} output={`BEGIN
ALTER TABLE
DELETE 1
 name | dept_id
------+---------
 Dev  |

ROLLBACK`} />
        </Side>
      </Compare>
      <QA level="basic" q="Primary key, candidate key, foreign key, and what do the cascade options do?">
        <Layers
          d={<>A candidate key is any minimal set of columns that is unique for every row; the primary key is the one you pick (unique + NOT NULL). A foreign key is a column whose value must exist as a key in another (or the same) table. The ON DELETE / ON UPDATE action says what happens to child rows when the parent changes: NO ACTION / RESTRICT (refuse, the default), CASCADE (delete or update the children too), SET NULL, SET DEFAULT.</>}
          m={<>Deleting Engineering is refused because Asha, Ravi and Meera point at it. With ON DELETE SET NULL, deleting HR keeps Dev but sets his <code>dept_id</code> to NULL. <code>manager_id</code> is a foreign key into the same table: that's what makes the org chart a self-join.</>}
          t={<>CASCADE is convenient but one DELETE can silently wipe a whole tree of rows; SET NULL keeps rows but loses meaning; RESTRICT forces cleanup to be explicit and is the safe default. Surrogate keys (ids) never change; natural keys (email) are meaningful but can change and cascade updates.</>}
          r={<>Postgres does <em>not</em> index the referencing column for you: every parent delete then scans the child table, so add an index on <code>employees(dept_id)</code>. InnoDB requires an index on a foreign key column and creates one if missing (per the MySQL 8 manual).</>}
        />
      </QA>

      <h3>The two custom must-answers you can run here</h3>
      <Compare>
        <Side title="Recursive org chart (#13)">
          <Code id="org" file="psql" code={`WITH RECURSIVE chain AS (
  SELECT id, name, manager_id, 0 AS depth, name::text AS path
  FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.id, e.name, e.manager_id, c.depth + 1, c.path || ' > ' || e.name
  FROM employees e JOIN chain c ON e.manager_id = c.id
)
SELECT depth, path FROM chain ORDER BY path;`} output={` depth |        path
-------+---------------------
     0 | Asha
     1 | Asha > Dev
     1 | Asha > Kabir
     2 | Asha > Kabir > Zoya
     1 | Asha > Meera
     1 | Asha > Nina
     1 | Asha > Ravi`} />
        </Side>
        <Side title="Median (#14)">
          <Code id="median" file="psql" code={`SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY salary) AS median,
       percentile_disc(0.5) WITHIN GROUP (ORDER BY salary) AS median_disc
FROM employees;`} output={` median | median_disc
--------+-------------
 105000 |       90000`} note="Six salaries; the middle two are 90000 and 120000. CONT averages them; DISC returns a real value from the column. Nina's NULL is ignored." />
        </Side>
      </Compare>
      <p>
        Month-over-month growth runs on <code>monthly_sales</code>: it is redo R14 above.
      </p>

      <h2>Predict the output</h2>
      <Trap n={1} title="Join a table to itself" tag="join row counts" code={`SELECT count(*) FROM employees a
JOIN employees b ON a.dept_id = b.dept_id;`} output={` count
-------
    14`}>
        <p>
          Each department pairs every member with every member: Engineering 3 × 3 = 9, Sales 2 × 2 = 4, HR 1 × 1 = 1. Nina's NULL
          matches nobody, not even herself. 9 + 4 + 1 = 14.
        </p>
      </Trap>
      <Trap n={2} title="An alias in HAVING" tag="logical order" code={`SELECT dept_id, count(*) AS n
FROM employees
GROUP BY dept_id
HAVING n > 1;`} output={`ERROR:  column "n" does not exist
LINE 4: HAVING n > 1;
               ^`} outputKind="compile">
        <p>HAVING runs before SELECT names <code>n</code>. Repeat the aggregate: <code>HAVING count(*) &gt; 1</code>. (MySQL 8 would accept the alias.)</p>
      </Trap>
      <Trap n={3} title="UNION and NULL" tag="UNION" code={`SELECT dept_id FROM employees
UNION
SELECT id FROM departments
ORDER BY 1;`} output={` dept_id
---------
       1
       2
       3
       4
        `}>
        <p>
          Five rows: 1, 2, 3, 4 and one NULL (shown blank, sorted last). UNION treats NULLs as duplicates of each other, even
          though <code>NULL = NULL</code> is unknown.
        </p>
      </Trap>
      <Trap n={4} title="Three aggregates, one table" tag="COUNT" code={`SELECT count(*), count(salary), avg(salary) FROM employees;`} output={` count | count |         avg
-------+-------+---------------------
     7 |     6 | 102500.000000000000`}>
        <p>COUNT(*) counts Nina; COUNT(salary) and AVG skip her NULL. The average divides by 6. AVG of an int column returns numeric, hence the long decimals.</p>
      </Trap>

      <Callout kind="do" title="Practice (about 8 hours over 4 days)">
        <p>
          Days 1–3: one paper set (45 min), the day's redo problems in psql (timed), and that day's concept questions aloud (concepts
          1–4, 5–8, 9–11). Day 4: every red and yellow again, problems and concepts, then a mock. Keep the traffic-light sheet
          as a single page: problem or question, colour, time, one-line reason. If a whole pattern family comes out red, go back to
          its card in <a href="#/sql/patterns-rank">Ranking & comparison</a>,{" "}
          Time-series (<a href="#/sql/patterns-time">I</a>, <a href="#/sql/patterns-time-2">II</a>) or Shaping (
          <a href="#/sql/patterns-shape">I</a>, <a href="#/sql/patterns-shape-2">II</a>) before redoing.
        </p>
      </Callout>

      <h2>Write it yourself: three 2-minute queries</h2>
      <p>Type each from memory in psql as a warm-up on day 1, then again on day 4. Each one hides a NULL or empty-group trap.</p>
      <Exercise
        title="Write it · headcount per department, Legal included"
        hint={<>Departments drive a LEFT JOIN; count a column from employees, not <code>*</code>.</>}
        solution={
          <Code
            id="ex-v1"
            file="psql"
            code={`SELECT d.name, COUNT(e.id) AS people
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
GROUP BY d.id, d.name
ORDER BY d.id;`}
            output={`    name     | people
-------------+--------
 Engineering |      3
 Sales       |      2
 HR          |      1
 Legal       |      0`}
            note="COUNT(*) would give Legal 1, counting its all-NULL joined row. Nina has no department, so she is in no row."
          />
        }
      >
        <p>Show every department with the number of people in it.</p>
      </Exercise>
      <Exercise
        title="Write it · above the company average"
        hint={<>A scalar subquery in WHERE: <code>salary &gt; (SELECT AVG(salary) FROM employees)</code>.</>}
        solution={
          <Code
            id="ex-v2"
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
            note="AVG skips Nina's NULL: 615000 / 6 = 102500. Nina herself is not compared at all, since NULL > 102500 is unknown."
          />
        }
      >
        <p>List the people who earn more than the company's average salary.</p>
      </Exercise>
      <Exercise
        title="Write it · fix the NOT IN query"
        hint={<>Rewrite with NOT EXISTS, matching on <code>e.dept_id = d.id</code>.</>}
        solution={
          <Code
            id="ex-v3"
            file="psql"
            code={`SELECT d.name
FROM departments d
WHERE NOT EXISTS (SELECT 1 FROM employees e
                  WHERE e.dept_id = d.id);`}
            output={` name
-------
 Legal`}
            note="Nina's NULL dept_id never equals any id, so it simply never matches; with NOT IN it made every test unknown."
          />
        }
      >
        <p>The NOT IN query from the self-test section returns 0 rows. Rewrite it so it returns Legal, the department nobody works in.</p>
      </Exercise>

      <Recap
        items={[
          <>Days 1–3: paper set first (5 in 45 min), then the day's timed redos in psql (15 min each), then concepts aloud. Day 4: reds, then a mock.</>,
          <>Self-test: 2 minutes, out loud, recorded: why → how → trade-off. Mark red / yellow / green; reds come back the next morning and on day 4.</>,
          <>NULL drives half the answers: NOT IN with a NULL returns nothing, COUNT(col) and AVG skip NULLs, NULL keys never join, UNION merges NULLs.</>,
          <>Row counts: INNER 6, LEFT 7, RIGHT 7, FULL 8, CROSS 28 on the company tables; duplicate keys multiply (self-join gives 14).</>,
          <>Engine-specific answers are where interviews dig: Postgres TRUNCATE rolls back, MySQL's doesn't; Postgres rejects aliases in HAVING, MySQL accepts them; Postgres doesn't index foreign keys for you.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>All 18 redo problems (R1–R18) are green: output matching the solution on the first run, each in 15 minutes or less (25 for R5 and R10).</>,
          <>You scored at least 4 of 5 on each of the three paper sets in 45 minutes, and the answers ran in psql unchanged.</>,
          <>You answered all 11 must-answer concepts aloud in under 2 minutes each, with why, how and trade-off, and no reds are left after day 4.</>,
          <>Without running anything, you can give the row counts of the five joins and the three COUNTs on the company tables, and explain the 0 rows from NOT IN.</>,
          <>You can name the pattern of any redo problem (R1–R18) from its title alone in under a minute.</>,
          <>You typed the three "Write it" queries from memory, each correct on the first run.</>,
        ]}
      />
    </>
  );
}

export const SQL_REVISION: CoreLesson[] = [
  {
    id: "sql-revision",
    title: "SQL revision kit",
    module: "Revision · SQL",
    tier: "rev",
    lede: "Four stand-alone days of SQL revision: 18 timed redos on the course tables, three paper sets, and every SQL must-answer concept with a model answer you can say in two minutes.",
    Body: RevisionBody,
  },
];
