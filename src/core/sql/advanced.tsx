import { Callout, Code, Compare, Deep, Exercise, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// Tier 2 · T-10: hard interview problems and SQL antipatterns. The data is
// original and lives in this file. Every query was run on PostgreSQL 18 and
// every result table is its real output.

type Cell = string | number | null;

/* ================================================================
   Lesson 1 · Hard problems, step by step
   ================================================================ */

const MATCHES_SQL = `CREATE TABLE matches (
  id     int PRIMARY KEY,
  team_a text NOT NULL,
  team_b text NOT NULL,
  winner text            -- NULL = draw
);
INSERT INTO matches VALUES
  (1, 'Ganga',  'Yamuna',  'Ganga'),
  (2, 'Kaveri', 'Narmada', NULL),
  (3, 'Ganga',  'Kaveri',  'Kaveri'),
  (4, 'Yamuna', 'Narmada', 'Yamuna'),
  (5, 'Ganga',  'Narmada', NULL),
  (6, 'Yamuna', 'Kaveri',  'Kaveri');`;
const MATCH_ROWS: Cell[][] = [
  [1, "Ganga", "Yamuna", "Ganga"],
  [2, "Kaveri", "Narmada", null],
  [3, "Ganga", "Kaveri", "Kaveri"],
  [4, "Yamuna", "Narmada", "Yamuna"],
  [5, "Ganga", "Narmada", null],
  [6, "Yamuna", "Kaveri", "Kaveri"],
];
const P1 = `WITH per_team AS (                 -- one row per team per match
  SELECT team_a AS team,
         CASE WHEN winner = team_a THEN 'W'
              WHEN winner IS NULL  THEN 'D' ELSE 'L' END AS result
  FROM matches
  UNION ALL                          -- ALL: keep identical rows
  SELECT team_b,
         CASE WHEN winner = team_b THEN 'W'
              WHEN winner IS NULL  THEN 'D' ELSE 'L' END
  FROM matches
)
SELECT team,
       count(*)                             AS played,
       count(*) FILTER (WHERE result = 'W') AS won,
       count(*) FILTER (WHERE result = 'D') AS drawn,
       count(*) FILTER (WHERE result = 'L') AS lost,
       sum(CASE result WHEN 'W' THEN 3 WHEN 'D' THEN 1 ELSE 0 END) AS points
FROM per_team
GROUP BY team
ORDER BY points DESC, won DESC, team;`;
const P1_OUT = `  team   | played | won | drawn | lost | points
---------+--------+-----+-------+------+--------
 Kaveri  |      3 |   2 |     1 |    0 |      7
 Ganga   |      3 |   1 |     1 |    1 |      4
 Yamuna  |      3 |   1 |     0 |    2 |      3
 Narmada |      3 |   0 |     2 |    1 |      2`;

const LOGINS_SQL = `CREATE TABLE app_logins (
  user_name text      NOT NULL,
  login_at  timestamp NOT NULL
);
INSERT INTO app_logins VALUES
  ('Aarav',  '2026-11-01 09:00'), ('Aarav',  '2026-11-02 10:00'),
  ('Aarav',  '2026-11-03 08:30'), ('Aarav',  '2026-11-05 09:15'),
  ('Bhavna', '2026-11-01 10:00'), ('Bhavna', '2026-11-02 09:00'),
  ('Bhavna', '2026-11-02 18:00'), ('Bhavna', '2026-11-03 11:00'),
  ('Chirag', '2026-11-02 07:45'), ('Chirag', '2026-11-04 08:00'),
  ('Chirag', '2026-11-05 22:10'),
  ('Diya',   '2026-11-03 12:00'), ('Diya',   '2026-11-04 12:30'),
  ('Diya',   '2026-11-05 13:00'), ('Diya',   '2026-11-06 09:40');`;
const LOGIN_ROWS: Cell[][] = [
  ["Aarav", "2026-11-01 09:00"], ["Aarav", "2026-11-02 10:00"], ["Aarav", "2026-11-03 08:30"], ["Aarav", "2026-11-05 09:15"],
  ["Bhavna", "2026-11-01 10:00"], ["Bhavna", "2026-11-02 09:00"], ["Bhavna", "2026-11-02 18:00"], ["Bhavna", "2026-11-03 11:00"],
  ["Chirag", "2026-11-02 07:45"], ["Chirag", "2026-11-04 08:00"], ["Chirag", "2026-11-05 22:10"],
  ["Diya", "2026-11-03 12:00"], ["Diya", "2026-11-04 12:30"], ["Diya", "2026-11-05 13:00"], ["Diya", "2026-11-06 09:40"],
];
// [user, day, rn, grp] — real output of the "days + row_number" step
const LOGIN_GRP: Cell[][] = [
  ["Aarav", "2026-11-01", 1, "2026-10-31"], ["Aarav", "2026-11-02", 2, "2026-10-31"], ["Aarav", "2026-11-03", 3, "2026-10-31"], ["Aarav", "2026-11-05", 4, "2026-11-01"],
  ["Bhavna", "2026-11-01", 1, "2026-10-31"], ["Bhavna", "2026-11-02", 2, "2026-10-31"], ["Bhavna", "2026-11-03", 3, "2026-10-31"],
  ["Chirag", "2026-11-02", 1, "2026-11-01"], ["Chirag", "2026-11-04", 2, "2026-11-02"], ["Chirag", "2026-11-05", 3, "2026-11-02"],
  ["Diya", "2026-11-03", 1, "2026-11-02"], ["Diya", "2026-11-04", 2, "2026-11-02"], ["Diya", "2026-11-05", 3, "2026-11-02"], ["Diya", "2026-11-06", 4, "2026-11-02"],
];
const ISLANDS: Cell[][] = [
  ["Aarav", "2026-10-31", "2026-11-01", "2026-11-03", 3],
  ["Aarav", "2026-11-01", "2026-11-05", "2026-11-05", 1],
  ["Bhavna", "2026-10-31", "2026-11-01", "2026-11-03", 3],
  ["Chirag", "2026-11-01", "2026-11-02", "2026-11-02", 1],
  ["Chirag", "2026-11-02", "2026-11-04", "2026-11-05", 2],
  ["Diya", "2026-11-02", "2026-11-03", "2026-11-06", 4],
];
const P2 = `WITH days AS (                     -- one row per user per day
  SELECT DISTINCT user_name, login_at::date AS day
  FROM app_logins
), grouped AS (
  SELECT user_name, day,
         day - (row_number() OVER (PARTITION BY user_name
                                   ORDER BY day))::int AS grp
  FROM days
)
SELECT user_name,
       min(day) AS streak_start,
       max(day) AS streak_end,
       count(*) AS days
FROM grouped
GROUP BY user_name, grp
HAVING count(*) >= 3
ORDER BY user_name;`;

const ACT_SQL = `CREATE TABLE activities (
  user_name  text NOT NULL,
  activity   text NOT NULL,
  started_on date NOT NULL
);
INSERT INTO activities VALUES
  ('Aarav',  'Gym',     '2026-11-01'),
  ('Aarav',  'Library', '2026-11-05'),
  ('Aarav',  'Cricket', '2026-11-09'),
  ('Bhavna', 'Library', '2026-11-03'),
  ('Chirag', 'Music',   '2026-11-04'),
  ('Chirag', 'Gym',     '2026-11-08'),
  ('Diya',   'Dance',   '2026-11-02'),
  ('Diya',   'Chess',   '2026-11-06'),
  ('Diya',   'Debate',  '2026-11-10'),
  ('Diya',   'Gym',     '2026-11-12');`;
const ACT_RANKED: Cell[][] = [
  ["Aarav", "Cricket", "2026-11-09", 1, 3], ["Aarav", "Library", "2026-11-05", 2, 3], ["Aarav", "Gym", "2026-11-01", 3, 3],
  ["Bhavna", "Library", "2026-11-03", 1, 1],
  ["Chirag", "Gym", "2026-11-08", 1, 2], ["Chirag", "Music", "2026-11-04", 2, 2],
  ["Diya", "Gym", "2026-11-12", 1, 4], ["Diya", "Debate", "2026-11-10", 2, 4], ["Diya", "Chess", "2026-11-06", 3, 4], ["Diya", "Dance", "2026-11-02", 4, 4],
];
const P3 = `WITH ranked AS (
  SELECT user_name, activity, started_on,
         row_number() OVER (PARTITION BY user_name
                            ORDER BY started_on DESC) AS rn,
         count(*)     OVER (PARTITION BY user_name)   AS cnt
  FROM activities
)
SELECT user_name, activity, started_on
FROM ranked
WHERE rn = 2 OR cnt = 1            -- second latest, or the only one
ORDER BY user_name;`;

const MARKS_SQL = `CREATE TABLE marks (
  student text NOT NULL,
  subject text NOT NULL,
  score   int  NOT NULL
);
INSERT INTO marks VALUES
  ('Aarav',  'DBMS', 82), ('Aarav',  'OS', 75), ('Aarav',  'CN', 90),
  ('Bhavna', 'DBMS', 68), ('Bhavna', 'OS', 88), ('Bhavna', 'CN', 71),
  ('Chirag', 'DBMS', 91), ('Chirag', 'OS', 80), ('Chirag', 'CN', 85),
  ('Diya',   'DBMS', 77), ('Diya',   'OS', 64), ('Diya',   'CN', 60),
  ('Esha',   'DBMS', 95), ('Esha',   'OS', 92);   -- Esha skipped CN`;
// [student, subject, score, subj_avg, above] — real output
const FLAGGED: Cell[][] = [
  ["Aarav", "CN", 90, "76.5", "t"], ["Aarav", "DBMS", 82, "82.6", "f"], ["Aarav", "OS", 75, "79.8", "f"],
  ["Bhavna", "CN", 71, "76.5", "f"], ["Bhavna", "DBMS", 68, "82.6", "f"], ["Bhavna", "OS", 88, "79.8", "t"],
  ["Chirag", "CN", 85, "76.5", "t"], ["Chirag", "DBMS", 91, "82.6", "t"], ["Chirag", "OS", 80, "79.8", "t"],
  ["Diya", "CN", 60, "76.5", "f"], ["Diya", "DBMS", 77, "82.6", "f"], ["Diya", "OS", 64, "79.8", "f"],
  ["Esha", "DBMS", 95, "82.6", "t"], ["Esha", "OS", 92, "79.8", "t"],
];
const P4 = `WITH flagged AS (
  SELECT student, subject,
         score > avg(score) OVER (PARTITION BY subject) AS above
  FROM marks
)
SELECT student
FROM flagged
GROUP BY student
HAVING count(*) FILTER (WHERE above)
     = (SELECT count(DISTINCT subject) FROM marks);`;

const ORDERS_SQL = `CREATE TABLE canteen_orders (
  id         int PRIMARY KEY,
  ordered_at timestamp NOT NULL
);
INSERT INTO canteen_orders VALUES
  (1,  '2026-11-10 08:05'), (2,  '2026-11-10 08:40'),
  (3,  '2026-11-10 13:10'), (4,  '2026-11-10 13:15'),
  (5,  '2026-11-10 13:50'), (6,  '2026-11-10 19:30'),
  (7,  '2026-11-11 08:10'), (8,  '2026-11-11 08:20'),
  (9,  '2026-11-11 08:55'), (10, '2026-11-11 13:05'),
  (11, '2026-11-11 13:45'), (12, '2026-11-11 13:59'),
  (13, '2026-11-11 20:00');`;
const ORDER_ROWS: Cell[][] = [
  [1, "2026-11-10 08:05"], [2, "2026-11-10 08:40"], [3, "2026-11-10 13:10"], [4, "2026-11-10 13:15"], [5, "2026-11-10 13:50"], [6, "2026-11-10 19:30"],
  [7, "2026-11-11 08:10"], [8, "2026-11-11 08:20"], [9, "2026-11-11 08:55"], [10, "2026-11-11 13:05"], [11, "2026-11-11 13:45"], [12, "2026-11-11 13:59"], [13, "2026-11-11 20:00"],
];
const P5 = `WITH per_hour AS (
  SELECT ordered_at::date                   AS day,
         extract(hour FROM ordered_at)::int AS hour,
         count(*)                           AS orders
  FROM canteen_orders
  GROUP BY 1, 2
), ranked AS (
  SELECT *, rank() OVER (PARTITION BY day ORDER BY orders DESC) AS rnk
  FROM per_hour
)
SELECT day, hour, orders
FROM ranked
WHERE rnk = 1
ORDER BY day, hour;`;

const FRIENDS_SQL = `CREATE TABLE friendships (
  a text NOT NULL,
  b text NOT NULL,
  CHECK (a < b)          -- each pair stored once
);
INSERT INTO friendships VALUES
  ('Aarav',  'Bhavna'), ('Aarav',  'Chirag'),
  ('Bhavna', 'Diya'),   ('Chirag', 'Diya'),
  ('Chirag', 'Esha'),   ('Diya',   'Farhan');`;
const FRIEND_ROWS: Cell[][] = [
  ["Aarav", "Bhavna"], ["Aarav", "Chirag"], ["Bhavna", "Diya"], ["Chirag", "Diya"], ["Chirag", "Esha"], ["Diya", "Farhan"],
];
const BOTH_WAYS: Cell[][] = [
  ["Aarav", "Bhavna"], ["Aarav", "Chirag"], ["Bhavna", "Aarav"], ["Bhavna", "Diya"], ["Chirag", "Aarav"], ["Chirag", "Diya"],
  ["Chirag", "Esha"], ["Diya", "Bhavna"], ["Diya", "Chirag"], ["Diya", "Farhan"], ["Esha", "Chirag"], ["Farhan", "Diya"],
];
const P6 = `WITH f AS (                          -- store every pair both ways
  SELECT a AS person, b AS friend FROM friendships
  UNION ALL
  SELECT b, a FROM friendships
)
SELECT f1.person,
       f2.friend AS suggestion,
       count(*)  AS mutual_friends,
       string_agg(f1.friend, ', ' ORDER BY f1.friend) AS via
FROM f f1
JOIN f f2 ON f2.person = f1.friend   -- friend of my friend
WHERE f2.friend <> f1.person         -- not me
  AND NOT EXISTS (                   -- not already my friend
        SELECT 1 FROM f
        WHERE f.person = f1.person AND f.friend = f2.friend)
GROUP BY f1.person, f2.friend
ORDER BY f1.person, mutual_friends DESC, suggestion;`;
const P6_OUT = ` person | suggestion | mutual_friends |      via
--------+------------+----------------+----------------
 Aarav  | Diya       |              2 | Bhavna, Chirag
 Aarav  | Esha       |              1 | Chirag
 Bhavna | Chirag     |              2 | Aarav, Diya
 Bhavna | Farhan     |              1 | Diya
 Chirag | Bhavna     |              2 | Aarav, Diya
 Chirag | Farhan     |              1 | Diya
 Diya   | Aarav      |              2 | Bhavna, Chirag
 Diya   | Esha       |              1 | Chirag
 Esha   | Aarav      |              1 | Chirag
 Esha   | Diya       |              1 | Chirag
 Farhan | Bhavna     |              1 | Diya
 Farhan | Chirag     |              1 | Diya`;

function HardBody() {
  return (
    <>
      <Scenario
        title="Placement season: six hard questions about one campus app"
        cast={[
          ["Aarav, Bhavna, Chirag, Diya, Esha, Farhan", "six students; the same six names appear in every table below"],
          ["matches", "inter-hostel cricket: one row per game, winner NULL for a draw"],
          ["app_logins", "every app login, sometimes several on one day"],
          ["activities", "what each student signed up for, and when"],
          ["marks", "DBMS / OS / CN scores; Esha skipped the CN exam"],
          ["canteen_orders", "two days of canteen orders with timestamps"],
          ["friendships", "who is friends with whom, each pair stored once"],
        ]}
      >
        <p>
          You are the backend intern on <em>CampusHub</em>, the college app. The sports secretary, the product team, the exam cell
          and the canteen each send one question. None of them is a plain <code>GROUP BY</code>: each needs two or three of the
          SQL-4 patterns stacked together. That is exactly what a "hard" interview question is. Solve each one yourself before you
          open its stepper.
        </p>
      </Scenario>

      <h2>A method for a problem you have never seen</h2>
      <p>
        Hard questions feel hard because you try to write the whole query at once. Don't. Build it in layers, one{" "}
        <strong>CTE</strong> (a named sub-result, <code>WITH name AS (…)</code>) per idea, and run each layer on its own before you
        add the next. It is the 5-step method from <a href="#/sql/pattern-method">How to solve any SQL problem</a> with
        one change: a hard question needs several patterns, so the single "shape" step becomes "name the hard part, then one
        CTE per pattern", and "verify" happens after every CTE, not just at the end:
      </p>
      <Flow
        caption={<>The same five steps solve all six problems below. Step 4 is the one people skip, and it is where most wrong answers are caught.</>}
        chart={`flowchart TD
  Q["Read the question"] --> G["1 · Output grain<br/>one row per what?"]
  G --> H["2 · Name the hard part<br/>draws? streaks? ties? both directions?"]
  H --> C["3 · One CTE per transformation"]
  C --> R["4 · Run each CTE alone<br/>and check the rows"]
  R --> E["5 · Edge cases<br/>ties · NULL · duplicates · missing rows"]
  E --> F["Final query"]`}
      />
      <Table
        head={["#", "Question", "Patterns it combines", "The hard part"]}
        rows={[
          ["1", "Hostel points table", "unpivot (UNION ALL) + #1 conditional aggregation", "a team can be in either column; a draw has winner NULL"],
          ["2", "3 consecutive login days", "dedup + #8 gaps & islands", "several logins on one day"],
          ["3", "Second most recent activity", "#3-style ROW_NUMBER + a COUNT window", "users with only one activity"],
          ["4", "Above class average in every subject", "window AVG + #12 relational division", "a student who skipped a subject"],
          ["5", "Busiest hour per day", "bucketing + #2 top-1 per group", "two hours tie on one day"],
          ["6", "Friends-of-friends", "symmetric edges + #5 self-join + #4 anti-join", "pairs stored once; exclude me and existing friends"],
        ]}
      />

      {/* ---------------- Problem 1 ---------------- */}
      <h2>Problem 1 · Hostel cricket points table</h2>
      <p>
        <strong>Question.</strong> For each hostel, show matches played, won, drawn, lost and points (win = 3, draw = 1, loss = 0),
        best team first. Ties on points go to more wins, then the name.
      </p>
      <Rows title="matches" head={["id", "team_a", "team_b", "winner"]} rows={MATCH_ROWS} hl={[2, 5]} note="Matches 2 and 5 were draws: winner is NULL." />
      <Code id="p1-data" file="matches.sql" code={MATCHES_SQL} />
      <p>
        <strong>The hard part.</strong> Ganga appears in <code>team_a</code> for matches 1, 3 and 5, but a team could just as well
        be in <code>team_b</code>. You can't <code>GROUP BY</code> a team that lives in two columns. So first turn each match into{" "}
        <strong>two rows</strong>, one per team, each with that team's result. This is called <em>unpivoting</em>. After that it is
        plain conditional aggregation.
      </p>
      <Flow
        caption={<>Approach: split every match into one row per team, then count W / D / L per team.</>}
        chart={`flowchart LR
  M["matches<br/>6 rows · one per game"] --> A["team_a side<br/>W / D / L"]
  M --> B["team_b side<br/>W / D / L"]
  A --> U["UNION ALL<br/>12 rows · one per team per game"]
  B --> U
  U --> G["GROUP BY team<br/>count FILTER W / D / L"]
  G --> P["points = 3·W + 1·D<br/>Kaveri 7 · Ganga 4 · Yamuna 3 · Narmada 2"]`}
      />
      <Stepper code="p1" after={<Code id="p1" file="points_table.sql" code={P1} output={P1_OUT} />}>
        <Step line="2-5" caption={<><b>team_a side.</b> One row per match for the team in the first column. Match 2 has winner NULL, so <code>winner = team_a</code> is unknown and the <code>IS NULL</code> branch makes it a draw. (The match column is shown only so you can trace rows.)</>}>
          <Rows title="team_a side" head={["match", "team", "result"]} rows={[[1, "Ganga", "W"], [2, "Kaveri", "D"], [3, "Ganga", "L"], [4, "Yamuna", "W"], [5, "Ganga", "D"], [6, "Yamuna", "L"]]} hl={[2, 5]} />
        </Step>
        <Step line="7-10" caption={<><b>team_b side.</b> The same CASE, now for the second column. Narmada only ever appears here.</>}>
          <Rows title="team_b side" head={["match", "team", "result"]} rows={[[1, "Yamuna", "L"], [2, "Narmada", "D"], [3, "Kaveri", "W"], [4, "Narmada", "L"], [5, "Narmada", "D"], [6, "Kaveri", "W"]]} />
        </Step>
        <Step line="6" caption={<><b>UNION ALL</b> stacks both halves: 12 rows, exactly 2 per match. Look at Narmada: two identical <code>(Narmada, D)</code> rows. Plain <code>UNION</code> would merge them into one (trap #1).</>}>
          <Rows
            title="per_team (sorted by team)"
            head={["match", "team", "result"]}
            rows={[[1, "Ganga", "W"], [3, "Ganga", "L"], [5, "Ganga", "D"], [2, "Kaveri", "D"], [3, "Kaveri", "W"], [6, "Kaveri", "W"], [2, "Narmada", "D"], [4, "Narmada", "L"], [5, "Narmada", "D"], [1, "Yamuna", "L"], [4, "Yamuna", "W"], [6, "Yamuna", "L"]]}
            hl={[7, 9]}
          />
        </Step>
        <Step line="12-20" caption={<><b>GROUP BY team</b> with <code>count(*) FILTER (WHERE …)</code> per result, and a CASE that turns W/D/L into 3/1/0 points. Kaveri: 2 wins + 1 draw = 7.</>}>
          <Rows title="result" head={["team", "played", "won", "drawn", "lost", "points"]} rows={[["Kaveri", 3, 2, 1, 0, 7], ["Ganga", 3, 1, 1, 1, 4], ["Yamuna", 3, 1, 0, 2, 3], ["Narmada", 3, 0, 2, 1, 2]]} hl={[1]} />
        </Step>
      </Stepper>

      {/* ---------------- Problem 2 ---------------- */}
      <h2>Problem 2 · Users who logged in 3 days in a row</h2>
      <p>
        <strong>Question.</strong> Find every user with a streak of 3 or more consecutive login days. Show the streak's first day,
        last day and length.
      </p>
      <Rows title="app_logins" head={["user_name", "login_at"]} rows={LOGIN_ROWS} hl={[6, 7]} note="Bhavna logged in twice on 2 Nov. Duplicates inside a day are the trap." />
      <Code id="p2-data" file="app_logins.sql" code={LOGINS_SQL} />
      <p>
        <strong>The hard part.</strong> "Consecutive" compares a row with its neighbours. The classic trick (gaps and islands):
        number each user's days 1, 2, 3… with <code>ROW_NUMBER</code>, then compute <code>day − row_number</code>. While days are
        consecutive, both go up by 1, so the difference stays the same. A gap makes the day jump by more than 1, and the difference
        changes. Equal difference = same streak ("island"). But first collapse each user's logins to <strong>one row per day</strong>,
        or a second login on the same day adds a row number without adding a day. (The pattern itself, with its stepper, is
        pattern #8 in <a href="#/sql/patterns-time">Time-series patterns</a>.)
      </p>
      <Flow
        caption={<>Approach, traced for Aarav: 1 Nov − 1 = 31 Oct, 2 Nov − 2 = 31 Oct, 3 Nov − 3 = 31 Oct (one island of 3), then 5 Nov − 4 = 1 Nov (a new island).</>}
        chart={`flowchart LR
  L["app_logins<br/>15 rows"] --> D["DISTINCT user, date<br/>14 rows"]
  D --> R["ROW_NUMBER per user<br/>by day"]
  R --> K["grp = day − rn<br/>same grp = same streak"]
  K --> G["GROUP BY user, grp<br/>min · max · count"]
  G --> H["HAVING count ≥ 3<br/>Aarav · Bhavna · Diya"]`}
      />
      <Stepper code="p2" after={<Code id="p2" file="login_streaks.sql" code={P2} output={` user_name | streak_start | streak_end | days
-----------+--------------+------------+------
 Aarav     | 2026-11-01   | 2026-11-03 |    3
 Bhavna    | 2026-11-01   | 2026-11-03 |    3
 Diya      | 2026-11-03   | 2026-11-06 |    4`} />}>
        <Step line="2" caption={<><b>One row per user per day.</b> <code>login_at::date</code> drops the time; <code>DISTINCT</code> merges Bhavna's two logins on 2 Nov. 15 rows become 14.</>}>
          <Rows title="days" head={["user_name", "day"]} rows={LOGIN_GRP.map((r) => [r[0], r[1]])} hl={[6]} />
        </Step>
        <Step line="6-7" caption={<><b>day − row_number.</b> Aarav's first three days all give 31 Oct; his 5 Nov gives 1 Nov because 4 Nov is missing. Diya's four days all give 2 Nov.</>}>
          <Rows title="grouped" head={["user_name", "day", "rn", "grp"]} rows={LOGIN_GRP} hl={[1, 2, 3, 11, 12, 13, 14]} />
        </Step>
        <Step line="10-15" caption={<><b>GROUP BY user_name, grp.</b> Each group is one island; <code>min</code> and <code>max</code> give its first and last day, <code>count</code> its length.</>}>
          <Rows title="islands" head={["user_name", "grp", "streak_start", "streak_end", "days"]} rows={ISLANDS} />
        </Step>
        <Step line="16" caption={<><b>HAVING count(*) &gt;= 3</b> keeps islands of 3 or more days. Chirag's best streak is 2 (4–5 Nov), so he is out.</>}>
          <Rows title="islands" head={["user_name", "grp", "streak_start", "streak_end", "days"]} rows={ISLANDS} hl={[1, 3, 6]} dim={[2, 4, 5]} />
        </Step>
      </Stepper>
      <Deep title="Second way: LAG">
        <p>
          If the question only asks <em>who</em> (not the streak dates), a shorter answer works: on the deduplicated days,{" "}
          <code>lag(day, 2) OVER (PARTITION BY user_name ORDER BY day)</code> is the day two rows back. If{" "}
          <code>day − two_back = 2</code>, the three rows are consecutive. On this data it returns Aarav, Bhavna, Diya. It can't
          give the streak's length; the island method can, and generalises to "N days" by changing one number.
        </p>
      </Deep>

      {/* ---------------- Problem 3 ---------------- */}
      <h2>Problem 3 · Second most recent activity</h2>
      <p>
        <strong>Question.</strong> For each user, return their second most recent activity. If a user has only one activity,
        return that one.
      </p>
      <Rows title="activities" head={["user_name", "activity", "started_on"]} rows={ACT_RANKED.map((r) => [r[0], r[1], r[2]])} hl={[4]} note="Bhavna has only one activity: the special case." />
      <Code id="p3-data" file="activities.sql" code={ACT_SQL} />
      <p>
        <strong>The hard part.</strong> "Second most recent" is <code>ROW_NUMBER() … ORDER BY started_on DESC = 2</code>. The extra
        rule needs to know each user's total, on every row, without collapsing rows. That is a second window function:{" "}
        <code>count(*) OVER (PARTITION BY user_name)</code>. Window results can't be filtered in the same <code>WHERE</code> (they
        are computed after it), so they go in a CTE first.
      </p>
      <Flow
        caption={<>The rule per user. Bhavna takes the left branch; Aarav, Chirag and Diya take the right.</>}
        chart={`flowchart TD
  U["each user's activities<br/>newest first: rn = 1, 2, 3 …"] --> C{"cnt = 1 ?"}
  C -- "yes · Bhavna" --> O["return the only row<br/>Library"]
  C -- "no" --> R["return rn = 2<br/>Aarav → Library · Chirag → Music · Diya → Debate"]`}
      />
      <Stepper code="p3" after={<Code id="p3" file="second_recent.sql" code={P3} output={` user_name | activity | started_on
-----------+----------+------------
 Aarav     | Library  | 2026-11-05
 Bhavna    | Library  | 2026-11-03
 Chirag    | Music    | 2026-11-04
 Diya      | Debate   | 2026-11-10`} />}>
        <Step line="3-4" caption={<><b>ROW_NUMBER, newest first</b>, restarting for each user. Aarav's Cricket (9 Nov) gets 1, Library gets 2.</>}>
          <Rows title="ranked (rn only)" head={["user_name", "activity", "started_on", "rn"]} rows={ACT_RANKED.map((r) => r.slice(0, 4))} />
        </Step>
        <Step line="5" caption={<><b>count(*) OVER (PARTITION BY user_name)</b> writes each user's total on every one of their rows. Bhavna: 1.</>}>
          <Rows title="ranked" head={["user_name", "activity", "started_on", "rn", "cnt"]} rows={ACT_RANKED} hl={[4]} />
        </Step>
        <Step line="10" caption={<><b>WHERE rn = 2 OR cnt = 1</b> keeps the second row of users with 2+ activities, and the only row of users with 1.</>}>
          <Rows title="ranked" head={["user_name", "activity", "started_on", "rn", "cnt"]} rows={ACT_RANKED} hl={[2, 4, 6, 8]} dim={[1, 3, 5, 7, 9, 10]} />
        </Step>
      </Stepper>
      <Callout kind="warn" title="Ties on the date">
        <p>
          If Diya had two activities on 12 Nov, <code>ROW_NUMBER</code> would number them in an arbitrary order and the answer could
          change between runs. Say this out loud in an interview and add a tie-breaker (<code>ORDER BY started_on DESC, activity</code>).
        </p>
      </Callout>

      {/* ---------------- Problem 4 ---------------- */}
      <h2>Problem 4 · Above the class average in every subject</h2>
      <p>
        <strong>Question.</strong> The exam cell wants students who scored above the class average in <em>every</em> subject. A
        student who skipped a subject does not qualify.
      </p>
      <Rows title="marks" head={["student", "subject", "score"]} rows={FLAGGED.map((r) => [r[0], r[1], r[2]])} hl={[13, 14]} note="Esha took only DBMS and OS." />
      <Code id="p4-data" file="marks.sql" code={MARKS_SQL} />
      <p>
        <strong>The hard part.</strong> Two different groupings in one question: the average is per <em>subject</em>, the answer is
        per <em>student</em>. A window <code>AVG(score) OVER (PARTITION BY subject)</code> puts the subject average next to every
        score without collapsing rows. Then "in every subject" is <strong>relational division</strong>: count the subjects a
        student beat, and require it to equal the total number of subjects (3), not just "all the ones they took".
      </p>
      <Flow
        caption={<>Approach. Averages: DBMS 82.6, OS 79.8, CN 76.5. Only Chirag beats all three.</>}
        chart={`flowchart LR
  M["marks<br/>14 rows"] --> A["AVG OVER<br/>PARTITION BY subject"]
  A --> F["above = score > subject avg"]
  F --> G["GROUP BY student<br/>count FILTER above"]
  G --> D{"beat = 3 subjects ?"}
  D -- "Chirag 3" --> Y["answer"]
  D -- "Esha 2 · Aarav 1 · Bhavna 1 · Diya 0" --> N["out"]`}
      />
      <Stepper code="p4" after={<Code id="p4" file="above_average.sql" code={P4} output={` student
---------
 Chirag`} />}>
        <Step line="3" caption={<><b>Subject average beside every score.</b> Aarav's DBMS 82 is just below 82.6: false. Chirag's OS 80 just beats 79.8.</>}>
          <Rows title="flagged" head={["student", "subject", "score", "subj_avg", "above"]} rows={FLAGGED} hl={[7, 8, 9]} />
        </Step>
        <Step line="6-8" caption={<><b>GROUP BY student</b>: how many subjects each took and how many they beat. Esha beat both of hers, but she took only 2.</>}>
          <Rows title="per student" head={["student", "taken", "beat"]} rows={[["Aarav", 3, 1], ["Bhavna", 3, 1], ["Chirag", 3, 3], ["Diya", 3, 0], ["Esha", 2, 2]]} hl={[3, 5]} />
        </Step>
        <Step line="9-10" caption={<><b>HAVING beat = total subjects.</b> The subquery counts the distinct subjects in the table: 3. Esha's 2 is not 3.</>}>
          <Rows title="per student" head={["student", "taken", "beat"]} rows={[["Aarav", 3, 1], ["Bhavna", 3, 1], ["Chirag", 3, 3], ["Diya", 3, 0], ["Esha", 2, 2]]} hl={[3]} dim={[1, 2, 4, 5]} />
        </Step>
      </Stepper>
      <Callout kind="trap" title="Trap: bool_and only checks what exists">
        <p>
          <code>HAVING bool_and(above)</code> ("every row is true") returns <strong>Chirag and Esha</strong>: Esha has no CN row, so
          there is no false row to fail her. "For all" questions need the count compared with a fixed total.
        </p>
        <p>
          A second trap hides behind a correct-looking answer: compare every score with the <em>overall</em> average (79.9)
          instead of each subject's average. With the <code>count = 3</code> HAVING it still returns only Chirag: the right
          name for the wrong reason, because all three of his scores happen to beat 79.9 too. With <code>bool_and</code> it
          returns Chirag and Esha. The flags underneath are wrong: Aarav now "beats" 2 subjects (82 and 90 are above 79.9),
          though his DBMS 82 is below the DBMS average of 82.6. Check the intermediate rows, not just the final names.
        </p>
      </Callout>

      {/* ---------------- Problem 5 ---------------- */}
      <h2>Problem 5 · Busiest hour of each day</h2>
      <p>
        <strong>Question.</strong> For each day, which hour had the most canteen orders? If two hours tie, show both.
      </p>
      <Rows title="canteen_orders" head={["id", "ordered_at"]} rows={ORDER_ROWS} hl={[7, 8, 9, 10, 11, 12]} note="On 11 Nov, the 08:00 hour and the 13:00 hour each have 3 orders." />
      <Code id="p5-data" file="canteen_orders.sql" code={ORDERS_SQL} />
      <p>
        <strong>The hard part.</strong> Two levels of grouping again: first bucket orders into <code>(day, hour)</code> and count,
        then pick the top bucket <em>per day</em>. "Show ties" decides the ranking function: <code>RANK</code> gives tied rows the
        same number, so both 1s survive; <code>ROW_NUMBER</code> would keep an arbitrary one (plan-dependent, can change between runs).
      </p>
      <Flow
        caption={<>Approach. Grouping by hour alone would merge the two days into one 13:00 bucket of 6 orders.</>}
        chart={`flowchart LR
  O["canteen_orders<br/>13 rows"] --> B["bucket: day + hour<br/>count(*)"]
  B --> R["RANK per day<br/>by orders DESC"]
  R --> W["rnk = 1<br/>ties keep the same rank"]
  W --> A["10 Nov 13:00 · 11 Nov 08:00 and 13:00"]`}
      />
      <Stepper code="p5" after={<Code id="p5" file="busiest_hour.sql" code={P5} output={`    day     | hour | orders
------------+------+--------
 2026-11-10 |   13 |      3
 2026-11-11 |    8 |      3
 2026-11-11 |   13 |      3`} />}>
        <Step line="2-6" caption={<><b>Bucket and count.</b> <code>::date</code> gives the day, <code>extract(hour …)</code> the hour. <code>GROUP BY 1, 2</code> means "by the first two SELECT columns".</>}>
          <Rows title="per_hour" head={["day", "hour", "orders"]} rows={[["2026-11-10", 8, 2], ["2026-11-10", 13, 3], ["2026-11-10", 19, 1], ["2026-11-11", 8, 3], ["2026-11-11", 13, 3], ["2026-11-11", 20, 1]]} />
        </Step>
        <Step line="8" caption={<><b>RANK per day.</b> On 11 Nov, 08:00 and 13:00 both get rank 1; the next hour gets 3 (RANK leaves a gap).</>}>
          <Rows title="ranked" head={["day", "hour", "orders", "rnk"]} rows={[["2026-11-10", 13, 3, 1], ["2026-11-10", 8, 2, 2], ["2026-11-10", 19, 1, 3], ["2026-11-11", 8, 3, 1], ["2026-11-11", 13, 3, 1], ["2026-11-11", 20, 1, 3]]} hl={[1, 4, 5]} />
        </Step>
        <Step line="13" caption={<><b>WHERE rnk = 1</b>: one row for 10 Nov, two for 11 Nov.</>}>
          <Rows title="ranked" head={["day", "hour", "orders", "rnk"]} rows={[["2026-11-10", 13, 3, 1], ["2026-11-10", 8, 2, 2], ["2026-11-10", 19, 1, 3], ["2026-11-11", 8, 3, 1], ["2026-11-11", 13, 3, 1], ["2026-11-11", 20, 1, 3]]} hl={[1, 4, 5]} dim={[2, 3, 6]} />
        </Step>
      </Stepper>

      {/* ---------------- Problem 6 ---------------- */}
      <h2>Problem 6 · Friends-of-friends recommendations</h2>
      <p>
        <strong>Question.</strong> Suggest people each user may know: friends of their friends, who are not the user and not already
        a friend. Rank suggestions by the number of mutual friends.
      </p>
      <Compare>
        <Side title="friendships">
          <Rows head={["a", "b"]} rows={FRIEND_ROWS} note="Stored once per pair, with a < b alphabetically." />
        </Side>
        <Side title="the same data as a graph">
          <Flow
            chart={`flowchart LR
  Aarav["Aarav"] --- Bhavna["Bhavna"]
  Aarav --- Chirag["Chirag"]
  Bhavna --- Diya["Diya"]
  Chirag --- Diya
  Chirag --- Esha["Esha"]
  Diya --- Farhan["Farhan"]`}
          />
        </Side>
      </Compare>
      <Code id="p6-data" file="friendships.sql" code={FRIENDS_SQL} />
      <p>
        <strong>The hard part.</strong> Friendship goes both ways, but each pair is stored once. Esha is friends with Chirag, yet
        Esha never appears in column <code>a</code>. So first make the edges <strong>symmetric</strong> (each pair in both
        directions). Then a <strong>self-join</strong> walks two hops (me → friend → their friend), and an <strong>anti-join</strong>{" "}
        (<code>NOT EXISTS</code>) removes people I already know.
      </p>
      <Flow
        caption={<>Approach, traced for Aarav: via Bhavna he reaches Diya; via Chirag he reaches Diya and Esha. Diya has 2 mutual friends, Esha 1.</>}
        chart={`flowchart LR
  F["friendships<br/>6 pairs"] --> S["both directions<br/>12 rows"]
  S --> J["self-join: f2.person = f1.friend<br/>two hops"]
  J --> X["drop me<br/>drop existing friends (NOT EXISTS)"]
  X --> G["GROUP BY person, suggestion<br/>count = mutual friends"]`}
      />
      <Stepper code="p6" after={<Code id="p6" file="friend_suggestions.sql" code={P6} output={P6_OUT} />}>
        <Step line="1-5" caption={<><b>Both directions.</b> <code>UNION ALL</code> of (a, b) and (b, a): 12 rows. Now every person appears in the <code>person</code> column, Esha included.</>}>
          <Rows title="f" head={["person", "friend"]} rows={BOTH_WAYS} hl={[11]} />
        </Step>
        <Step line="10-11" caption={<><b>Two hops for Aarav.</b> f1 is Aarav's friend; f2 is that friend's friend. Each friend leads back to Aarav himself.</>}>
          <Rows title="f1 ⋈ f2 (Aarav only)" head={["person", "via", "candidate"]} rows={[["Aarav", "Bhavna", "Aarav"], ["Aarav", "Bhavna", "Diya"], ["Aarav", "Chirag", "Aarav"], ["Aarav", "Chirag", "Diya"], ["Aarav", "Chirag", "Esha"]]} />
        </Step>
        <Step line="12-15" caption={<><b>Filter.</b> <code>f2.friend &lt;&gt; f1.person</code> drops Aarav → Aarav. The <code>NOT EXISTS</code> drops any candidate who is already Aarav's friend (none here; for Bhavna it would drop Aarav).</>}>
          <Rows title="f1 ⋈ f2 (Aarav only)" head={["person", "via", "candidate"]} rows={[["Aarav", "Bhavna", "Aarav"], ["Aarav", "Bhavna", "Diya"], ["Aarav", "Chirag", "Aarav"], ["Aarav", "Chirag", "Diya"], ["Aarav", "Chirag", "Esha"]]} dim={[1, 3]} />
        </Step>
        <Step line="6-9,16" caption={<><b>GROUP BY person, suggestion.</b> Each surviving row is one mutual friend, so <code>count(*)</code> is the mutual-friend count; <code>string_agg</code> lists them.</>}>
          <Rows title="Aarav's suggestions" head={["person", "suggestion", "mutual_friends", "via"]} rows={[["Aarav", "Diya", 2, "Bhavna, Chirag"], ["Aarav", "Esha", 1, "Chirag"]]} hl={[1]} />
        </Step>
      </Stepper>
      <Callout kind="trap" title="Trap: forgetting the other direction">
        <p>The one-direction join looks fine for Aarav (he sorts first, so he is always in column <code>a</code>). Try Esha:</p>
        <Code
          id="p6-oneway"
          file="psql"
          code={`SELECT f1.a AS person, f2.b AS suggestion, count(*) AS mutual
FROM friendships f1 JOIN friendships f2 ON f2.a = f1.b
WHERE f1.a = 'Esha'
GROUP BY 1, 2;`}
          output={` person | suggestion | mutual
--------+------------+--------
(0 rows)`}
        />
      </Callout>

      <h2>Predict the output</h2>
      <Trap n={1} title="UNION instead of UNION ALL" tag="problem 1" code={`WITH per_team AS (
  SELECT team_a AS team,
         CASE WHEN winner = team_a THEN 'W' WHEN winner IS NULL THEN 'D' ELSE 'L' END AS result
  FROM matches
  UNION
  SELECT team_b,
         CASE WHEN winner = team_b THEN 'W' WHEN winner IS NULL THEN 'D' ELSE 'L' END
  FROM matches
)
SELECT team, count(*) AS played,
       sum(CASE result WHEN 'W' THEN 3 WHEN 'D' THEN 1 ELSE 0 END) AS points
FROM per_team GROUP BY team ORDER BY points DESC, team;`} output={`  team   | played | points
---------+--------+--------
 Ganga   |      3 |      4
 Kaveri  |      2 |      4
 Yamuna  |      2 |      3
 Narmada |      2 |      1`}>
        <p>
          <code>UNION</code> removes duplicate rows. Kaveri's two <code>(Kaveri, W)</code> rows become one, so Kaveri drops from 7
          points to 4 and loses the title. Use <code>UNION ALL</code> whenever repeated rows are real data (it is also faster: no
          sort or hash to find duplicates).
        </p>
      </Trap>
      <Trap n={2} title="Streaks without DISTINCT" tag="problem 2" code={`WITH grouped AS (
  SELECT user_name, login_at::date AS day,
         login_at::date - (row_number() OVER (PARTITION BY user_name ORDER BY login_at))::int AS grp
  FROM app_logins
)
SELECT user_name, min(day) AS streak_start, max(day) AS streak_end, count(*) AS days
FROM grouped
GROUP BY user_name, grp
HAVING count(*) >= 3
ORDER BY user_name;`} output={` user_name | streak_start | streak_end | days
-----------+--------------+------------+------
 Aarav     | 2026-11-01   | 2026-11-03 |    3
 Diya      | 2026-11-03   | 2026-11-06 |    4`}>
        <p>
          Bhavna vanishes. Her second login on 2 Nov takes row number 3, so its key is 2 Nov − 3 = 30 Oct, while 1 Nov and the
          first 2 Nov give 31 Oct. One real 3-day island is split into two islands of 2. Always deduplicate to one row per unit of
          time first.
        </p>
      </Trap>
      <Trap n={3} title="Filtering a window function directly" tag="problem 3" code={`SELECT user_name, activity
FROM activities
WHERE row_number() OVER (PARTITION BY user_name ORDER BY started_on DESC) = 2;`} output={`ERROR:  window functions are not allowed in WHERE
LINE 3: WHERE row_number() OVER (PARTITION BY user_name ORDER BY sta...
              ^`} outputKind="compile">
        <p>
          Window functions run after WHERE, GROUP BY and HAVING, before SELECT, DISTINCT and ORDER BY (FROM → WHERE → GROUP BY →
          HAVING → window functions → SELECT → DISTINCT → ORDER BY → LIMIT). Compute them in a CTE or subquery, then filter
          outside.
        </p>
      </Trap>
      <Trap n={4} title="Rounding the average first" tag="problem 4" code={`WITH flagged AS (
  SELECT student, score > (avg(score) OVER (PARTITION BY subject))::int AS above
  FROM marks
)
SELECT student FROM flagged GROUP BY student
HAVING count(*) FILTER (WHERE above) = 3;`} output={` student
---------
(0 rows)`}>
        <p>
          The OS average 79.8 cast to <code>int</code> rounds to 80, and Chirag's 80 is not greater than 80. Never round before
          comparing; round only for display.
        </p>
      </Trap>
      <Trap n={5} title="ROW_NUMBER for 'show ties'" tag="problem 5" code={`WITH per_hour AS (
  SELECT ordered_at::date AS day, extract(hour FROM ordered_at)::int AS hour, count(*) AS orders
  FROM canteen_orders GROUP BY 1, 2
)
SELECT day, hour, orders FROM (
  SELECT *, row_number() OVER (PARTITION BY day ORDER BY orders DESC) AS rn FROM per_hour
) t WHERE rn = 1 ORDER BY day;`} output={`    day     | hour | orders
------------+------+--------
 2026-11-10 |   13 |      3
 2026-11-11 |   13 |      3`}>
        <p>
          Only two rows. On 11 Nov the 08:00 hour tied with 13:00, and ROW_NUMBER kept just one. Which one is not defined: this run
          kept 13:00, another could keep 08:00. Use <code>RANK</code> (or <code>DENSE_RANK</code>) when ties must all appear.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="mid" q="How do you approach an SQL problem you have never seen before?">
        <p>
          <strong>Definition:</strong> decompose the question into a chain of small result sets. <strong>Mechanism:</strong> state
          the output grain ("one row per team"), name the hard part (a team in two columns), write one CTE per transformation, run
          each CTE alone, then test ties, NULLs, duplicates and missing rows. <strong>Trade-off:</strong> CTEs cost a few extra lines
          but each step is checkable; one clever nested query is shorter but hard to debug live. <strong>Example:</strong> the points
          table above is unpivot → aggregate; saying that plan out loud before typing earns credit even if you then make a typo.
        </p>
      </QA>
      <QA level="mid" q="Why does date minus ROW_NUMBER identify consecutive days?">
        <p>
          <strong>Definition:</strong> it is the gaps-and-islands trick: rows that belong to the same unbroken run get the same key.{" "}
          <strong>Mechanism:</strong> within a run, the date and the row number both increase by exactly 1 per row, so their
          difference is constant; a gap increases the date by more than the row number, so the difference jumps.{" "}
          <strong>Trade-off:</strong> needs exactly one row per day (deduplicate first) and a regular step (days, integers); for
          irregular gaps like "within 30 minutes" use a LAG flag plus a running SUM instead. <strong>Example:</strong> Aarav's 1–3 Nov
          all map to 31 Oct; streak and retention features in apps (login streaks, Duolingo-style) are built this way.
        </p>
      </QA>
      <QA level="basic" q="ROW_NUMBER, RANK or DENSE_RANK for a 'top per group' question?">
        <p>
          <strong>Definition:</strong> ROW_NUMBER gives 1, 2, 3 even on ties; RANK gives ties the same number and skips (1, 1, 3);
          DENSE_RANK gives ties the same number without skipping (1, 1, 2). <strong>Mechanism:</strong> all three number rows in the
          window's ORDER BY within each PARTITION. <strong>Trade-off:</strong> ROW_NUMBER guarantees exactly N rows but drops ties
          arbitrarily; RANK/DENSE_RANK keep ties but may return more than N. <strong>Example:</strong> "busiest hour, show ties"
          needs RANK (problem 5); "exactly one latest row per user" needs ROW_NUMBER with a tie-breaker (problem 3).
        </p>
      </QA>
      <QA level="mid" q="UNION vs UNION ALL: which is correct and which is faster?">
        <p>
          <strong>Definition:</strong> UNION returns distinct rows; UNION ALL returns every row from both sides.{" "}
          <strong>Mechanism:</strong> UNION adds a sort or hash step to remove duplicates. <strong>Trade-off:</strong> UNION ALL is
          cheaper and keeps real repeats; UNION is only right when duplicates are meaningless. <strong>Example:</strong> trap #1:
          UNION silently merged Kaveri's two wins. In production, prefer UNION ALL and deduplicate explicitly if needed.
        </p>
      </QA>
      <QA level="adv" q="How would friends-of-friends scale to 100 million friendships?">
        <p>
          <strong>Definition:</strong> it is a two-hop graph traversal followed by an anti-join and a count.{" "}
          <strong>Mechanism:</strong> store both directions physically (so no UNION at query time) with a primary key on{" "}
          <code>(person, friend)</code>; the self-join then becomes two index range scans per user, and NOT EXISTS is an index probe.{" "}
          <strong>Trade-off:</strong> a popular user with 5,000 friends fans out to millions of two-hop rows, so you compute it for one
          user at a time, cap the fan-out, or precompute suggestions offline in a batch job. <strong>Example:</strong> social networks
          run "people you may know" as an offline pipeline and serve the results from a key-value store; graph databases do the
          traversal natively.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 15 hours)">
        <Points>
          <li>
            Re-solve all six problems on this page from a blank editor, 30 minutes each, without the steppers. Then change one rule
            and adapt: win = 2 points; 4-day streaks; third most recent activity; top 2 hours per day.
          </li>
          <li>
            <strong>Optional extra</strong> (outside sites, not needed to finish): Ankit Bansal's <a href="https://www.youtube.com/playlist?list=PLBTZqjSKn0IeKBQDjLmzisazhqQy4iGkb">Complex SQL Questions for Interview Preparation</a>:
            pause each video after the question, solve it in Postgres with the five-step method, then watch. Aim for 2 a day.
          </li>
          <li>
            <strong>Optional extra:</strong> free LeetCode hards: 185 (Department Top Three Salaries), 262 (Trips and Users), 601 (Human Traffic of Stadium). With
            LeetCode Premium: 1194 (Tournament Winners), 1225 (Report Contiguous Dates), 1369 (Get the Second Most Recent Activity),
            1917 (Leetcodify Friends Recommendations).
          </li>
          <li>Keep a log: problem, minutes taken, which pattern you missed. Redo every miss after 3 days.</li>
        </Points>
      </Callout>

      <h2>Write it yourself</h2>
      <p>Three new questions on the same CampusHub tables. Use the layer method: one CTE per idea, run each alone.</p>
      <Exercise
        title="Write it · login days and longest streak"
        hint={<>Problem 2's islands, but keep every island (no HAVING). Then per user: SUM of island lengths = days, MAX = longest streak.</>}
        solution={
          <Code
            id="ex-h1"
            file="psql"
            code={`WITH days AS (
  SELECT DISTINCT user_name, login_at::date AS day
  FROM app_logins
), runs AS (
  SELECT user_name, COUNT(*) AS len
  FROM (SELECT user_name,
               day - ROW_NUMBER() OVER (PARTITION BY user_name
                                        ORDER BY day)::int AS grp
        FROM days) t
  GROUP BY user_name, grp
)
SELECT user_name, SUM(len) AS login_days, MAX(len) AS longest_streak
FROM runs
GROUP BY user_name
ORDER BY user_name;`}
            output={` user_name | login_days | longest_streak
-----------+------------+----------------
 Aarav     |          4 |              3
 Bhavna    |          3 |              3
 Chirag    |          3 |              2
 Diya      |          4 |              4`}
            note="Bhavna's two logins on 2 November count as one day, thanks to DISTINCT."
          />
        }
      >
        <p>For each user in <code>app_logins</code>, show how many different days they logged in and the length of their longest run of consecutive days.</p>
      </Exercise>
      <Exercise
        title="Write it · top scorer per subject, and the lead"
        hint={<>DENSE_RANK per subject. Then GROUP BY subject: <code>STRING_AGG(student, ', ') FILTER (WHERE dr = 1)</code> and MAX(score) FILTER for ranks 1 and 2.</>}
        solution={
          <Code
            id="ex-h2"
            file="psql"
            code={`WITH r AS (
  SELECT subject, student, score,
         DENSE_RANK() OVER (PARTITION BY subject
                            ORDER BY score DESC) AS dr
  FROM marks
)
SELECT subject,
       STRING_AGG(student, ', ') FILTER (WHERE dr = 1) AS top,
       MAX(score) FILTER (WHERE dr = 1)
         - MAX(score) FILTER (WHERE dr = 2) AS lead_over_next
FROM r
GROUP BY subject
ORDER BY subject;`}
            output={` subject |  top  | lead_over_next
---------+-------+----------------
 CN      | Aarav |              5
 DBMS    | Esha  |              4
 OS      | Esha  |              4`}
            note="STRING_AGG would list two names if two students tied for first."
          />
        }
      >
        <p>For each subject in <code>marks</code>, name the top scorer (keep ties) and by how many marks they beat the next-best distinct score.</p>
      </Exercise>
      <Exercise
        title="Write it · who has the most friends?"
        hint={<>Unpivot both columns with UNION ALL so each person appears once per friendship, count, then RANK.</>}
        solution={
          <Code
            id="ex-h3"
            file="psql"
            code={`WITH f AS (
  SELECT a AS person FROM friendships
  UNION ALL
  SELECT b FROM friendships
), c AS (
  SELECT person, COUNT(*) AS friends,
         RANK() OVER (ORDER BY COUNT(*) DESC) AS rnk
  FROM f
  GROUP BY person
)
SELECT person, friends
FROM c
WHERE rnk = 1
ORDER BY person;`}
            output={` person | friends
--------+---------
 Chirag |       3
 Diya   |       3`}
            note="Counting only column a would miss Diya's friendship with Bhavna and Chirag (she is in column b there)."
          />
        }
      >
        <p>Using <code>friendships</code> (each pair stored once), find the person or people with the most friends.</p>
      </Exercise>

      <Recap
        items={[
          <>Hard = 2–3 patterns stacked. Build one CTE per transformation and run each alone.</>,
          <>A value in two columns (team_a / team_b, a / b): unpivot with <code>UNION ALL</code> first. Never plain UNION for real data.</>,
          <>Streaks: deduplicate to one row per day, then <code>day − ROW_NUMBER</code> is the island key.</>,
          <>"Per X, but compare with Y's average": a window <code>AVG … OVER (PARTITION BY Y)</code>. "In every Y": compare a count with the fixed total.</>,
          <>"Show ties" means RANK/DENSE_RANK; "exactly one" means ROW_NUMBER plus a tie-breaker.</>,
          <>Window functions can't go in WHERE: compute in a CTE, filter outside.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You re-solved all six problems from a blank editor, each in under 30 minutes, and your outputs match this page.</>,
          <>Given the app_logins table, you can write the intermediate <code>day, rn, grp</code> columns by hand.</>,
          <>You can explain why trap #1 and trap #2 give wrong answers without running them.</>,
          <>You adapted each of the six problems to one changed rule (win = 2 points, 4-day streaks, third most recent activity, top 2 hours per day).</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

/* ================================================================
   Lesson 2 · SQL antipatterns
   ================================================================ */

const ANTI_SQL = `DROP TABLE IF EXISTS comments_fixed, comments, posts, posts_big, event_attrs, club_events, club_members,
  clubs, clubs_bad, marks_bad, students CASCADE;

CREATE TABLE students (
  id       int PRIMARY KEY,
  name     text NOT NULL,
  nickname text            -- NULL = no nickname
);
INSERT INTO students VALUES
  (1, 'Aarav', NULL), (2, 'Bhavna', 'Bhavu'), (3, 'Chirag', 'Chiru'),
  (4, 'Diya', NULL),  (5, 'Esha', NULL),      (12, 'Kunal', 'KK');

-- Jaywalking: the member list is a comma-separated string
CREATE TABLE clubs_bad (
  id         int PRIMARY KEY,
  name       text NOT NULL,
  member_ids text            -- '1,2,12'
);
INSERT INTO clubs_bad VALUES
  (1, 'Coding', '1,2,12'), (2, 'Music', '2,5'), (3, 'Drama', '12,4');

-- The fix: one row per (club, student)
CREATE TABLE clubs (
  id   int PRIMARY KEY,
  name text NOT NULL
);
CREATE TABLE club_members (
  club_id    int REFERENCES clubs(id),
  student_id int REFERENCES students(id),
  PRIMARY KEY (club_id, student_id)
);
INSERT INTO clubs VALUES (1, 'Coding'), (2, 'Music'), (3, 'Drama');
INSERT INTO club_members VALUES
  (1, 1), (1, 2), (1, 12), (2, 2), (2, 5), (3, 12), (3, 4);

CREATE TABLE club_events (
  id      int  PRIMARY KEY,
  club_id int  NOT NULL REFERENCES clubs(id),
  title   text NOT NULL,
  held_on date NOT NULL,
  fee     int  NOT NULL CHECK (fee >= 0)
);
INSERT INTO club_events VALUES
  (1, 1, 'Hackathon', '2026-09-05', 200),
  (2, 1, 'Code Golf', '2026-11-20', 0),
  (3, 2, 'Open Mic',  '2026-10-12', 50);

-- EAV: every attribute is a row, every value is text
CREATE TABLE event_attrs (
  event_id int,
  attr     text,
  value    text
);
INSERT INTO event_attrs VALUES
  (1, 'date', '2026-09-05'), (1, 'fee', '200'),  (1, 'venue', 'Lab 3'),
  (2, 'date', '2026-11-20'), (2, 'fee', 'free'),
  (3, 'date', '2026-10-12'), (3, 'fee', '50'),   (3, 'venue', 'Auditorium');

-- Polymorphic association: parent_id points at posts OR club_events
CREATE TABLE posts (
  id    int PRIMARY KEY,
  title text NOT NULL
);
INSERT INTO posts VALUES (1, 'Welcome freshers'), (2, 'Hostel WiFi down');
CREATE TABLE comments (
  id          int PRIMARY KEY,
  parent_type text NOT NULL,   -- 'post' or 'event'
  parent_id   int  NOT NULL,   -- no FOREIGN KEY possible
  body        text NOT NULL
);
INSERT INTO comments VALUES
  (1, 'post',  1, 'Thanks!'),
  (2, 'event', 1, 'Count me in'),
  (3, 'event', 3, 'What time?'),
  (4, 'post',  9, 'First!');   -- post 9 does not exist

-- Fear of the unknown: -1 means "absent"
CREATE TABLE marks_bad (
  student text,
  score   int NOT NULL       -- -1 = absent
);
INSERT INTO marks_bad VALUES ('Aarav', 82), ('Bhavna', -1), ('Chirag', 91);`;

const JAVA = `import java.sql.*;
import java.util.*;

public class StudentSearch {
    // BAD: the user's text becomes part of the SQL program
    static String unsafeSql(String name) {
        return "SELECT id, name FROM students WHERE name = '" + name + "'";
    }

    // GOOD: the SQL text is fixed; the value travels separately as data
    static List<String> findByName(Connection conn, String name) throws SQLException {
        String sql = "SELECT id, name FROM students WHERE name = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, name);
            try (ResultSet rs = ps.executeQuery()) {
                List<String> out = new ArrayList<>();
                while (rs.next()) out.add(rs.getInt("id") + " " + rs.getString("name"));
                return out;
            }
        }
    }

    // A column name can't be a ? parameter, so check it against an allow-list
    static String sortedBy(String col) {
        if (!Set.of("id", "name").contains(col))
            throw new IllegalArgumentException("bad sort column: " + col);
        return "SELECT id, name FROM students ORDER BY " + col;
    }

    public static void main(String[] args) {
        System.out.println(unsafeSql("Diya"));
        System.out.println(unsafeSql("x' OR '1'='1"));
        System.out.println(sortedBy("name"));
        try {
            sortedBy("name; DROP TABLE students");
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}`;

const SPAG = `SELECT c.name AS club,
       count(m.student_id) AS members,
       count(e.id)         AS events,
       sum(e.fee)          AS total_fees
FROM clubs c
LEFT JOIN club_members m ON m.club_id = c.id
LEFT JOIN club_events  e ON e.club_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;`;
const SPAG_JOINED: Cell[][] = [
  ["Coding", 1, "Hackathon", 200], ["Coding", 1, "Code Golf", 0], ["Coding", 2, "Hackathon", 200], ["Coding", 2, "Code Golf", 0],
  ["Coding", 12, "Hackathon", 200], ["Coding", 12, "Code Golf", 0], ["Music", 2, "Open Mic", 50], ["Music", 5, "Open Mic", 50],
  ["Drama", 4, null, null], ["Drama", 12, null, null],
];

function AntiBody() {
  return (
    <>
      <Scenario
        title="Code review week: the intern's clubs feature"
        cast={[
          ["students", "the same six people, plus Kunal (id 12); some have no nickname (NULL)"],
          ["clubs_bad", "the intern's design: member ids packed into one text column"],
          ["clubs + club_members", "the fixed design: one row per (club, student)"],
          ["club_events", "club events with a typed date and fee; Drama has none"],
          ["event_attrs", "the intern's 'flexible' design: one row per attribute, every value text"],
          ["posts, comments", "comments that point at a post OR an event through parent_type + parent_id"],
          ["marks_bad", "exam scores where -1 means 'absent'"],
          ["posts_big", "1,000,000 generated rows, for timing random selection"],
        ]}
      >
        <p>
          The CampusHub intern shipped the clubs feature in a weekend. It works on the demo, but every week a new bug report arrives:
          wrong member lists, an orphan comment, a crash on a fee report, a page that takes 2 seconds. Each bug traces back to one
          of eight design mistakes that are so common they have names: <strong>SQL antipatterns</strong>. For each one you'll see
          the bad design, a query that really fails on it, and the fix, all on the tables below.
        </p>
      </Scenario>
      <Code id="setup" file="campushub_antipatterns.sql" code={ANTI_SQL} />
      <Table
        head={["Antipattern", "What it looks like", "Why it hurts", "Fix"]}
        rows={[
          ["Jaywalking", "member_ids = '1,2,12'", "LIKE matches 12 for 1; no FK; no index", "a junction table"],
          ["EAV", "(event_id, attr, value text)", "no types, no NOT NULL, typos become new attributes", "real typed columns (+ JSONB for extras)"],
          ["Polymorphic association", "parent_type + parent_id", "no foreign key possible, so orphans", "one FK column per parent + CHECK"],
          ["Fear of the unknown", "-1 for 'absent'; NULL treated as a value", "wrong AVG; || and <> misbehave", "NULL for unknown; COALESCE, IS DISTINCT FROM"],
          ["Ambiguous groups", "a non-grouped column in SELECT", "error, or an arbitrary row (old MySQL)", "DISTINCT ON / ROW_NUMBER"],
          ["Random selection", "ORDER BY random() LIMIT 1", "reads and sorts every row", "random key + index, or TABLESAMPLE"],
          ["Spaghetti query", "everything in one query", "joins multiply rows; counts inflate", "aggregate each child first, then join"],
          ["SQL injection", "input glued into SQL text", "input becomes code", "PreparedStatement; allow-list identifiers"],
        ]}
      />

      {/* ---------------- Jaywalking ---------------- */}
      <h2>1 · Jaywalking: a list in one column</h2>
      <p>
        <strong>The design.</strong> To avoid "an extra table", the intern stored each club's members as a comma-separated string.
        It's called jaywalking because it crosses the road (the normal design) at the wrong place. It breaks first normal form: one
        column holds many values.
      </p>
      <Rows title="clubs_bad" head={["id", "name", "member_ids"]} rows={[[1, "Coding", "1,2,12"], [2, "Music", "2,5"], [3, "Drama", "12,4"]]} hl={[3]} />
      <p>
        <strong>Why it hurts.</strong> "Which clubs is Aarav (id 1) in?" becomes a string search, and the string <code>'1'</code>{" "}
        is also inside <code>'12'</code>, Kunal's id.
      </p>
      <Code
        id="jay-like"
        file="psql"
        code={`SELECT name FROM clubs_bad WHERE member_ids LIKE '%1%'
ORDER BY id;`}
        output={`  name
--------
 Coding
 Drama`}
        note="Drama is wrong: its '12,4' contains a 1 because of Kunal."
      />
      <Flow
        caption={<>The LIKE test on each row. The string can't tell "1" from "the 1 inside 12".</>}
        chart={`flowchart TD
  Q["Clubs of Aarav, id 1<br/>member_ids contains '1' ?"] --> C1{"Coding · '1,2,12'"}
  Q --> C2{"Music · '2,5'"}
  Q --> C3{"Drama · '12,4'"}
  C1 -- "yes" --> Y1["kept · correct"]
  C2 -- "no" --> N2["dropped · correct"]
  C3 -- "yes, inside 12" --> Y3["kept · WRONG<br/>that's Kunal"]`}
      />
      <p>
        A regex like <code>member_ids ~ '(^|,)1(,|$)'</code> fixes this one query, but nothing else: no index can help it, a count
        of members needs string surgery, and the database can't check the ids are real. This update is accepted without complaint:
      </p>
      <Code
        id="jay-update"
        file="psql"
        code={`UPDATE clubs_bad SET member_ids = member_ids || ',99' WHERE id = 2;
SELECT * FROM clubs_bad WHERE id = 2;`}
        output={`UPDATE 1
 id | name  | member_ids
----+-------+------------
  2 | Music | 2,5,99`}
        note="There is no student 99. A foreign key can't point into the middle of a string."
      />
      <p>
        <strong>The fix.</strong> A <strong>junction table</strong> (also called an intersection or join table) with one row per
        membership. Each column holds one value, both columns are foreign keys, and the pair is the primary key.
      </p>
      <Compare>
        <Side kind="good" title="Aarav's clubs: an exact match">
          <Code
            id="jay-fix"
            file="psql"
            code={`SELECT c.name
FROM clubs c JOIN club_members m ON m.club_id = c.id
WHERE m.student_id = 1;`}
            output={`  name
--------
 Coding`}
          />
        </Side>
        <Side kind="good" title="Bad ids are rejected">
          <Code
            id="jay-fk"
            file="psql"
            code={`INSERT INTO club_members VALUES (2, 99);`}
            output={`ERROR:  insert or update on table "club_members" violates foreign key constraint "club_members_student_id_fkey"
DETAIL:  Key (student_id)=(99) is not present in table "students".`}
            outputKind="runtime"
          />
        </Side>
      </Compare>
      <Deep title="Postgres arrays are not a free pass">
        <p>
          Postgres has real array columns (<code>int[]</code>) and GIN indexes for <code>@&gt;</code> (contains), which fix the
          "1 inside 12" bug and the speed. They still can't have foreign keys. Use an array only for values you never join on, such
          as tags you display; use a junction table for relationships.
        </p>
      </Deep>

      {/* ---------------- EAV ---------------- */}
      <h2>2 · Entity-Attribute-Value (EAV): a table of key/value pairs</h2>
      <p>
        <strong>The design.</strong> "Events might need new fields later", so the intern made one generic table: each row is{" "}
        <em>(which event, which attribute, its value as text)</em>. It looks flexible. In practice it throws away everything a
        database does for you: types, NOT NULL, CHECK, foreign keys and simple queries.
      </p>
      <Rows title="event_attrs" head={["event_id", "attr", "value"]} rows={[[1, "date", "2026-09-05"], [1, "fee", "200"], [1, "venue", "Lab 3"], [2, "date", "2026-11-20"], [2, "fee", "free"], [3, "date", "2026-10-12"], [3, "fee", "50"], [3, "venue", "Auditorium"]]} hl={[5]} note="Event 2 has no venue row, and its fee is the word 'free'." />
      <p>
        <strong>Why it hurts.</strong> Three real failures:
      </p>
      <Code
        id="eav-sum"
        file="psql"
        code={`-- 1. Total fees: the value column is text, and someone typed a word
SELECT sum(value::int) FROM event_attrs WHERE attr = 'fee';`}
        output={`ERROR:  invalid input syntax for type integer: "free"`}
        outputKind="runtime"
      />
      <Code
        id="eav-pivot"
        file="psql"
        code={`-- 2. Rebuilding one normal row takes one join per attribute
SELECT e.event_id,
       d.value AS date, f.value AS fee, v.value AS venue
FROM (SELECT DISTINCT event_id FROM event_attrs) e
LEFT JOIN event_attrs d ON d.event_id = e.event_id AND d.attr = 'date'
LEFT JOIN event_attrs f ON f.event_id = e.event_id AND f.attr = 'fee'
LEFT JOIN event_attrs v ON v.event_id = e.event_id AND v.attr = 'venue'
ORDER BY e.event_id;`}
        output={` event_id |    date    | fee  |   venue
----------+------------+------+------------
        1 | 2026-09-05 | 200  | Lab 3
        2 | 2026-11-20 | free |
        3 | 2026-10-12 | 50   | Auditorium`}
        note="Event 2 has no venue, and nothing could have required one."
      />
      <Code
        id="eav-typo"
        file="psql"
        code={`-- 3. A typo silently creates a new "attribute"
INSERT INTO event_attrs VALUES (3, 'Venue', 'Hall B');
SELECT count(*) FROM event_attrs WHERE attr = 'venue';`}
        output={`INSERT 0 1
 count
-------
     2`}
        note="'Venue' with a capital V is a different attribute: the new row is invisible to every query that asks for 'venue'."
      />
      <p>
        <strong>The fix.</strong> Real columns with real types and constraints: the <code>club_events</code> table in the setup script.
        The same report is one line, and bad data is stopped at the door.
      </p>
      <Code
        id="eav-fix"
        file="psql"
        code={`SELECT sum(fee) AS total_fees FROM club_events;
INSERT INTO club_events VALUES (4, 2, 'Jam', '2026-12-01', -5);`}
        output={` total_fees
------------
        250

ERROR:  new row for relation "club_events" violates check constraint "club_events_fee_check"
DETAIL:  Failing row contains (4, 2, Jam, 2026-12-01, -5).`}
      />
      <Deep title="When the attributes really are unknown">
        <p>
          For truly open-ended extras (a product's specs that differ per category), Postgres <code>jsonb</code> is the modern
          answer: keep the fields you filter and join on as typed columns, and put the rest in one <code>jsonb</code> column with a
          GIN index. You still lose per-field types and NOT NULL inside the JSON, so promote a field to a column once queries depend
          on it.
        </p>
      </Deep>

      {/* ---------------- Polymorphic ---------------- */}
      <h2>3 · Polymorphic associations: one column pointing at two tables</h2>
      <p>
        <strong>The design.</strong> Comments can be on a post or on an event, so the intern stored <code>parent_type</code> ('post'
        or 'event') and <code>parent_id</code>. A foreign key must name <em>one</em> table, so <code>parent_id</code> has none.
      </p>
      <Rows title="comments" head={["id", "parent_type", "parent_id", "body"]} rows={[[1, "post", 1, "Thanks!"], [2, "event", 1, "Count me in"], [3, "event", 3, "What time?"], [4, "post", 9, "First!"]]} hl={[4]} note="There is no post 9. The insert succeeded anyway." />
      <Flow
        caption={<>Dotted arrows are references the database can't check. Comment 4 points at a post that doesn't exist.</>}
        chart={`flowchart LR
  C["comments<br/>parent_type · parent_id"] -.->|"'post' → id ?"| P["posts<br/>1, 2"]
  C -.->|"'event' → id ?"| E["club_events<br/>1, 2, 3"]
  C4["comment 4<br/>'post', 9"] -.->|"no post 9"| X["orphan<br/>nobody checked"]`}
      />
      <p>
        <strong>Why it hurts.</strong> Every read needs a CASE-like join on the type, and orphans show up as blanks:
      </p>
      <Code
        id="poly-join"
        file="psql"
        code={`SELECT c.id, c.body, c.parent_type,
       coalesce(p.title, e.title) AS parent_title
FROM comments c
LEFT JOIN posts  p ON c.parent_type = 'post'  AND p.id = c.parent_id
LEFT JOIN club_events e ON c.parent_type = 'event' AND e.id = c.parent_id
ORDER BY c.id;`}
        output={` id |    body     | parent_type |   parent_title
----+-------------+-------------+------------------
  1 | Thanks!     | post        | Welcome freshers
  2 | Count me in | event       | Hackathon
  3 | What time?  | event       | Open Mic
  4 | First!      | post        |`}
      />
      <p>
        <strong>The fix.</strong> Give each possible parent its own nullable foreign-key column, and a CHECK that exactly one is
        set. (Two other valid fixes: a separate comments table per parent, or a common <code>commentables</code> parent table that
        both posts and club events reference.)
      </p>
      <Code
        id="poly-fix"
        file="psql"
        code={`CREATE TABLE comments_fixed (
  id       int PRIMARY KEY,
  post_id  int REFERENCES posts(id),
  event_id int REFERENCES club_events(id),
  body     text NOT NULL,
  CHECK (num_nonnulls(post_id, event_id) = 1)   -- exactly one parent
);
INSERT INTO comments_fixed VALUES
  (1, 1, NULL, 'Thanks!'), (2, NULL, 1, 'Count me in'), (3, NULL, 3, 'What time?');
INSERT INTO comments_fixed VALUES (4, 9, NULL, 'First!');
INSERT INTO comments_fixed VALUES (5, 1, 1, 'Both?');`}
        output={`CREATE TABLE
INSERT 0 3
ERROR:  insert or update on table "comments_fixed" violates foreign key constraint "comments_fixed_post_id_fkey"
DETAIL:  Key (post_id)=(9) is not present in table "posts".
ERROR:  new row for relation "comments_fixed" violates check constraint "comments_fixed_check"
DETAIL:  Failing row contains (5, 1, 1, Both?).`}
        note="The orphan and the two-parent comment are both refused. Reads become plain LEFT JOINs on post_id and event_id."
      />
      <Deep title="Where you'll meet this">
        <p>
          ORMs make polymorphic associations one line (Rails <code>belongs_to :commentable, polymorphic: true</code>, Hibernate{" "}
          <code>@Any</code>), which is why they are everywhere. If you inherit one, add a periodic orphan check, or migrate to the
          FK-per-parent shape above.
        </p>
      </Deep>

      {/* ---------------- Fear of the unknown ---------------- */}
      <h2>4 · Fear of the unknown: NULL misuse in both directions</h2>
      <p>
        <strong>The design.</strong> NULL means "unknown or not applicable". The antipattern has two halves: refusing to use NULL
        (inventing a fake value like -1 or ''), and using NULL as if it were an ordinary value. (NULL's three-valued logic is
        taught in <a href="#/sql/nulls-subqueries">NULLs, COUNT and subqueries</a>.)
      </p>
      <p>
        <strong>Half 1: a sentinel instead of NULL.</strong> Bhavna was absent, stored as -1. Every aggregate now treats her as a real
        score of -1:
      </p>
      <Compare>
        <Side kind="bad" title="-1 means absent">
          <Code id="fear-avg" file="psql" code={`SELECT round(avg(score), 2) AS class_avg
FROM marks_bad;`} output={` class_avg
-----------
     57.33`} note="(82 − 1 + 91) / 3. Nobody scored near 57." />
        </Side>
        <Side kind="good" title="NULL means absent">
          <Code id="fear-fix" file="psql" code={`ALTER TABLE marks_bad ALTER COLUMN score DROP NOT NULL;
UPDATE marks_bad SET score = NULL WHERE score = -1;
SELECT round(avg(score), 2) AS class_avg,
       count(*)             AS students,
       count(score)         AS sat_exam
FROM marks_bad;`} output={`ALTER TABLE
UPDATE 1
 class_avg | students | sat_exam
-----------+----------+----------
     86.50 |        3 |        2`} note="AVG and COUNT(col) skip NULL; COUNT(*) still counts Bhavna." />
        </Side>
      </Compare>
      <p>
        <strong>Half 2: NULL treated as a value.</strong> Any operation with NULL gives NULL, and any comparison with NULL is
        unknown, which <code>WHERE</code> drops.
      </p>
      <Compare>
        <Side kind="bad" title="Labels and a filter, done naively">
          <Code id="fear-null" file="psql" code={`SELECT name || ' (' || nickname || ')' AS label
FROM students ORDER BY id;

SELECT name FROM students
WHERE nickname <> 'Chiru' ORDER BY id;`} output={`     label
----------------

 Bhavna (Bhavu)
 Chirag (Chiru)


 Kunal (KK)

  name
--------
 Bhavna
 Kunal`} note="Three blank labels; Aarav, Diya and Esha vanish from the filter." />
        </Side>
        <Side kind="good" title="Say what NULL should do">
          <Code id="fear-null-fix" file="psql" code={`SELECT name || coalesce(' (' || nickname || ')', '') AS label
FROM students
WHERE nickname IS DISTINCT FROM 'Chiru'
ORDER BY id;`} output={`     label
----------------
 Aarav
 Bhavna (Bhavu)
 Diya
 Esha
 Kunal (KK)`} note="IS DISTINCT FROM treats NULL as a comparable value: NULL is distinct from 'Chiru' → true." />
        </Side>
      </Compare>
      <Flow
        caption={<>Why <code>nickname &lt;&gt; 'Chiru'</code> drops Aarav: his test is unknown, and WHERE keeps only true.</>}
        chart={`flowchart TD
  A["Aarav · nickname NULL"] --> T1{"NULL <> 'Chiru' ?"}
  T1 -- "unknown" --> X1["dropped"]
  B["Bhavna · 'Bhavu'"] --> T2{"'Bhavu' <> 'Chiru' ?"}
  T2 -- "true" --> K["kept"]
  C["Chirag · 'Chiru'"] --> T3{"'Chiru' <> 'Chiru' ?"}
  T3 -- "false" --> X3["dropped"]`}
      />

      {/* ---------------- Ambiguous groups ---------------- */}
      <h2>5 · Ambiguous groups: a column that isn't grouped</h2>
      <p>
        <strong>The query.</strong> "Each club's latest event, with its title." The intern grouped by club, took{" "}
        <code>max(held_on)</code>, and also selected <code>title</code>. But Coding's group holds two titles (Hackathon and Code
        Golf). Which one should the row show? <code>max()</code> picks a date, not a row, so the question has no answer. (The
        GROUP BY rule behind this is in <a href="#/sql/group-by">GROUP BY &amp; HAVING</a>.)
      </p>
      <Code
        id="amb-bad"
        file="psql"
        code={`SELECT club_id, max(held_on) AS latest, title
FROM club_events
GROUP BY club_id;`}
        output={`ERROR:  column "club_events.title" must appear in the GROUP BY clause or be used in an aggregate function
LINE 1: SELECT club_id, max(held_on) AS latest, title
                                                ^`}
        outputKind="compile"
      />
      <p>
        Postgres refuses. <strong>MySQL</strong> also refuses by default since 5.7.5 (the <code>ONLY_FULL_GROUP_BY</code> SQL mode).
        With that mode switched off, MySQL runs the query and may return <em>any</em> title from the group, not necessarily the one
        on the latest row (per the MySQL 8 manual). Old codebases that disabled the mode return wrong data silently. The fix is
        pattern #3, keep latest, from <a href="#/sql/patterns-rank">Ranking &amp; comparison patterns</a>:
      </p>
      <Compare>
        <Side kind="good" title="Postgres: DISTINCT ON">
          <Code
            id="amb-fix"
            file="psql"
            code={`SELECT DISTINCT ON (club_id)
       club_id, held_on AS latest, title
FROM club_events
ORDER BY club_id, held_on DESC;`}
            output={` club_id |   latest   |   title
---------+------------+-----------
       1 | 2026-11-20 | Code Golf
       2 | 2026-10-12 | Open Mic`}
          />
        </Side>
        <Side kind="good" title="Any database: ROW_NUMBER">
          <Code
            id="amb-fix2"
            file="psql"
            code={`SELECT club_id, held_on AS latest, title
FROM (
  SELECT e.*, row_number() OVER (
           PARTITION BY club_id ORDER BY held_on DESC) AS rn
  FROM club_events e
) t
WHERE rn = 1
ORDER BY club_id;`}
            output={` club_id |   latest   |   title
---------+------------+-----------
       1 | 2026-11-20 | Code Golf
       2 | 2026-10-12 | Open Mic`}
          />
        </Side>
      </Compare>
      <Callout kind="rule" title="The rule, and its one exception">
        <p>
          Every SELECT column must be grouped, aggregated, or <strong>functionally dependent</strong> on the grouped columns.
          Grouping by a table's primary key makes its other columns dependent, so this is legal in Postgres and MySQL 8:
        </p>
        <Code
          id="amb-fd"
          file="psql"
          code={`SELECT c.id, c.name, count(e.id) AS events
FROM clubs c LEFT JOIN club_events e ON e.club_id = c.id
GROUP BY c.id
ORDER BY c.id;`}
          output={` id |  name  | events
----+--------+--------
  1 | Coding |      2
  2 | Music  |      1
  3 | Drama  |      0`}
        />
      </Callout>

      {/* ---------------- Random selection ---------------- */}
      <h2>6 · Random selection: ORDER BY random()</h2>
      <p>
        <strong>The query.</strong> The home page shows a "random post". The intern wrote <code>ORDER BY random() LIMIT 1</code>.
        It is correct, and it is fine for 100 rows. At a million rows, the database must generate a random number for{" "}
        <em>every</em> row and keep the smallest one, because the order isn't known until every row has been scored. No index can
        help.
      </p>
      <Code
        id="rand-setup"
        file="psql"
        code={`CREATE TABLE posts_big AS
SELECT g AS id, 'post #' || g AS title
FROM generate_series(1, 1000000) AS g;
ALTER TABLE posts_big ADD PRIMARY KEY (id);
ANALYZE posts_big;`}
      />
      <Code
        id="rand-bad"
        file="psql"
        code={`EXPLAIN (ANALYZE, COSTS OFF, BUFFERS OFF)
SELECT * FROM posts_big ORDER BY random() LIMIT 1;`}
        output={`                                      QUERY PLAN
---------------------------------------------------------------------------------------
 Limit (actual time=123.231..123.231 rows=1.00 loops=1)
   ->  Sort (actual time=123.230..123.230 rows=1.00 loops=1)
         Sort Key: (random())
         Sort Method: top-N heapsort  Memory: 25kB
         ->  Seq Scan on posts_big (actual time=0.094..62.553 rows=1000000.00 loops=1)
 Planning Time: 0.433 ms
 Execution Time: 123.256 ms`}
        note="Real PostgreSQL 18 plan on a laptop; your timings will differ. The key facts don't: a Seq Scan of all 1,000,000 rows, then a sort."
      />
      <p>
        <strong>Fix 1: pick a random key, then use the index.</strong> Compute one random number up to <code>max(id)</code> and take
        the first id at or above it. Both steps are index lookups.
      </p>
      <Code
        id="rand-id"
        file="psql"
        code={`EXPLAIN (ANALYZE, COSTS OFF, BUFFERS OFF)
SELECT * FROM posts_big
WHERE id >= (SELECT floor(random() * max(id))::int + 1 FROM posts_big)
ORDER BY id
LIMIT 1;`}
        output={`                                                                QUERY PLAN
-------------------------------------------------------------------------------------------------------------------------------------------
 Limit (actual time=0.045..0.046 rows=1.00 loops=1)
   InitPlan 2
     ->  Result (actual time=0.023..0.023 rows=1.00 loops=1)
           InitPlan 1
             ->  Limit (actual time=0.016..0.016 rows=1.00 loops=1)
                   ->  Index Only Scan Backward using posts_big_pkey on posts_big posts_big_1 (actual time=0.015..0.016 rows=1.00 loops=1)
                         Heap Fetches: 1
                         Index Searches: 1
   ->  Index Scan using posts_big_pkey on posts_big (actual time=0.045..0.045 rows=1.00 loops=1)
         Index Cond: (id >= (InitPlan 2).col1)
         Index Searches: 1
 Planning Time: 0.112 ms
 Execution Time: 0.063 ms`}
        note="About 2,000× faster here. The catch: if ids have gaps (deleted posts), the row just after a big gap is picked more often."
      />
      <p>
        <strong>Fix 2: TABLESAMPLE.</strong> Postgres can sample rows without reading the table. <code>SYSTEM_ROWS</code> comes
        from the <code>tsm_system_rows</code> extension that ships with Postgres (first line below). It is a trusted contrib extension since Postgres 13, but on a managed or shared database you may need permission to create it.
      </p>
      <Code
        id="rand-sample"
        file="psql"
        code={`CREATE EXTENSION IF NOT EXISTS tsm_system_rows;
EXPLAIN (ANALYZE, COSTS OFF, BUFFERS OFF)
SELECT * FROM posts_big TABLESAMPLE SYSTEM_ROWS(1);`}
        output={`CREATE EXTENSION
                              QUERY PLAN
-----------------------------------------------------------------------
 Sample Scan on posts_big (actual time=0.006..0.006 rows=1.00 loops=1)
   Sampling: system_rows ('1'::bigint)
 Planning Time: 0.007 ms
 Execution Time: 0.008 ms`}
        note="It picks a random 8 KB page and reads rows from it, so rows stored next to each other tend to be picked together. Fine for 'a random post', not for statistics."
      />
      <Table
        head={["Method", "Rows read", "Time here", "Catch"]}
        rows={[
          ["ORDER BY random() LIMIT 1", "all 1,000,000", "≈ 123 ms", "none, except speed"],
          ["random id + index", "1–2 index lookups", "≈ 0.06 ms", "biased when ids have gaps"],
          ["TABLESAMPLE SYSTEM_ROWS(1)", "one page", "≈ 0.01 ms", "page-level, not row-level, randomness"],
        ]}
      />

      {/* ---------------- Spaghetti query ---------------- */}
      <h2>7 · Spaghetti query: one query doing too much</h2>
      <p>
        <strong>The query.</strong> The clubs dashboard needs, per club: members, events and total event fees. The intern did it in
        one query with two LEFT JOINs. The numbers come out wrong, and the reason is worth drawing. (It's the join row-count rule
        from <a href="#/sql/nulls-subqueries">NULLs, COUNT and subqueries</a>: duplicate keys on both sides multiply.)
      </p>
      <Stepper code="spag" after={<Code id="spag" file="club_dashboard_bad.sql" code={SPAG} output={`  club  | members | events | total_fees
--------+---------+--------+------------
 Coding |       6 |      6 |        600
 Music  |       2 |      2 |        100
 Drama  |       2 |      0 |`} note="Coding has 3 members, 2 events and 200 in fees. Every number for Coding is wrong." />}>
        <Step line="5-6" caption={<><b>clubs ⋈ club_members.</b> 7 rows, one per membership. So far correct: Coding has 3 rows.</>}>
          <Rows title="after the first LEFT JOIN" head={["club", "student_id"]} rows={[["Coding", 1], ["Coding", 2], ["Coding", 12], ["Music", 2], ["Music", 5], ["Drama", 4], ["Drama", 12]]} hl={[1, 2, 3]} />
        </Step>
        <Step line="7" caption={<><b>⋈ club_events.</b> Each of Coding's 3 member rows matches both of its 2 events: 3 × 2 = 6 rows. Members and events have nothing to do with each other, yet every pair appears. This is a <em>fan-out</em>.</>}>
          <Rows title="after the second LEFT JOIN" head={["club", "student_id", "title", "fee"]} rows={SPAG_JOINED} hl={[1, 2, 3, 4, 5, 6]} />
        </Step>
        <Step line="1-4" caption={<><b>Aggregate.</b> <code>count(m.student_id)</code> counts 6 rows for Coding, not 3; <code>sum(e.fee)</code> adds the Hackathon's 200 three times (600). Drama has no events, so its fee sum is NULL.</>}>
          <Rows title="result" head={["club", "members", "events", "total_fees"]} rows={[["Coding", 6, 6, 600], ["Music", 2, 2, 100], ["Drama", 2, 0, null]]} hl={[1]} />
        </Step>
      </Stepper>
      <p>
        The tempting band-aid is <code>count(DISTINCT …)</code> and <code>sum(DISTINCT e.fee)</code>. The counts become right, but{" "}
        <code>sum(DISTINCT)</code> adds each distinct <em>value</em> once, so two events with the same fee collapse (trap #3). The
        real fix is to <strong>aggregate each child table on its own, then join the small results</strong>: divide and conquer.
      </p>
      <Flow
        caption={<>The fix: each CTE produces at most one row per club, so the final joins can't multiply anything.</>}
        chart={`flowchart LR
  M["club_members<br/>GROUP BY club_id → members"] --> J["clubs<br/>LEFT JOIN m, LEFT JOIN e"]
  E["club_events<br/>GROUP BY club_id → events, fees"] --> J
  J --> R["Coding 3 · 2 · 200<br/>Music 2 · 1 · 50<br/>Drama 2 · 0 · 0"]`}
      />
      <Code
        id="spag-fix"
        file="club_dashboard.sql"
        code={`WITH m AS (
  SELECT club_id, count(*) AS members
  FROM club_members GROUP BY club_id
), e AS (
  SELECT club_id, count(*) AS events, sum(fee) AS total_fees
  FROM club_events GROUP BY club_id
)
SELECT c.name AS club,
       coalesce(m.members, 0)    AS members,
       coalesce(e.events, 0)     AS events,
       coalesce(e.total_fees, 0) AS total_fees
FROM clubs c
LEFT JOIN m ON m.club_id = c.id
LEFT JOIN e ON e.club_id = c.id
ORDER BY c.id;`}
        output={`  club  | members | events | total_fees
--------+---------+--------+------------
 Coding |       3 |      2 |        200
 Music  |       2 |      1 |         50
 Drama  |       2 |      0 |          0`}
      />
      <Callout kind="tip" title="Spaghetti is also about readability">
        <p>
          The wider lesson: one 80-line query that answers four questions is hard to read, test and tune. Several small queries (or
          CTEs) with one job each are usually just as fast, because the planner is good at small queries.
        </p>
      </Callout>

      {/* ---------------- SQL injection ---------------- */}
      <h2>8 · SQL injection: input that becomes code</h2>
      <p>
        <strong>The code.</strong> The student search box sends a name to the Java backend, which glues it into the SQL text. The
        database can't tell which part of that text the developer wrote and which part the user typed. A user who types a quote
        can close the string and write their own SQL.
      </p>
      <Code
        id="inj-java"
        file="StudentSearch.java"
        code={JAVA}
        hl="6-8"
        output={`SELECT id, name FROM students WHERE name = 'Diya'
SELECT id, name FROM students WHERE name = 'x' OR '1'='1'
SELECT id, name FROM students ORDER BY name
bad sort column: name; DROP TABLE students`}
        note="Compiled and run with JDK 26. main() only builds strings, so it needs no database; findByName needs the PostgreSQL JDBC driver on the classpath and a live connection, and its server-side effect is shown with PREPARE / EXECUTE below."
      />
      <p>
        <strong>Why it hurts.</strong> The second string is what the database receives when the user types{" "}
        <code>x' OR '1'='1</code>. <code>'1'='1'</code> is always true, so the WHERE matches everyone:
      </p>
      <Code
        id="inj-attack"
        file="psql"
        code={`SELECT id, name FROM students WHERE name = 'x' OR '1'='1';`}
        output={` id |  name
----+--------
  1 | Aarav
  2 | Bhavna
  3 | Chirag
  4 | Diya
  5 | Esha
 12 | Kunal`}
        note="On a login form the same trick logs in without a password. Other inputs can read other tables with UNION SELECT."
      />
      <p>
        <strong>The fix.</strong> A <code>PreparedStatement</code> (<code>findByName</code> above) sends the SQL text with a{" "}
        <code>?</code> placeholder, and the value separately. The server parses the SQL <em>before</em> it ever sees the value, so
        the value can only be compared, never executed. psql's <code>PREPARE</code>/<code>EXECUTE</code> does the same thing:
      </p>
      <Code
        id="inj-prep"
        file="psql"
        code={`PREPARE find_student(text) AS
  SELECT id, name FROM students WHERE name = $1;
EXECUTE find_student('Diya');
EXECUTE find_student('x'' OR ''1''=''1');`}
        output={`PREPARE
 id | name
----+------
  4 | Diya

 id | name
----+------
(0 rows)`}
        note="The attack string is just a strange name now. No student is called x' OR '1'='1, so 0 rows."
      />
      <Flow
        caption={<>Concatenation sends one piece of text; a prepared statement sends code and data on separate channels.</>}
        chart={`sequenceDiagram
  participant App as StudentSearch
  participant DB as Postgres
  App->>DB: SELECT ... WHERE name = 'x' OR '1'='1'
  Note over DB: parser reads OR '1'='1' as code
  DB-->>App: all 6 students
  App->>DB: Parse SELECT ... WHERE name = $1
  App->>DB: Bind $1 = x' OR '1'='1
  Note over DB: value is compared, never parsed
  DB-->>App: 0 rows`}
      />
      <Points>
        <li>
          <strong>Identifiers can't be parameters.</strong> A <code>?</code> stands for a value, not a column or table name. For a
          user-chosen sort column, check it against an allow-list (<code>sortedBy</code> above) and reject anything else.
        </li>
        <li>
          <strong>Defence in depth:</strong> the app's database user should have only the privileges it needs (no DROP, no access
          to other schemas), so a missed injection does less damage.
        </li>
        <li>
          <strong>ORMs are safe by default</strong> (JPA/Hibernate bind parameters), until someone builds a JPQL or native query
          string with <code>+</code>. Grep for it in code review.
        </li>
      </Points>
      <Deep title="How the drivers do it">
        <p>
          The PostgreSQL JDBC driver sends the statement and its parameters as separate protocol messages (Parse, then Bind), so
          values are never spliced into SQL text. MySQL Connector/J by default prepares on the client side and escapes each value
          before sending; <code>useServerPrepStmts=true</code> switches it to real server-side prepares. Both are safe; string
          concatenation is not.
        </p>
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Which clubs is Bhavna (id 2) in?" tag="jaywalking" code={`SELECT name FROM clubs_bad WHERE member_ids LIKE '%2%'
ORDER BY id;`} output={`  name
--------
 Coding
 Music
 Drama`}>
        <p>
          All three. Coding (<code>'1,2,12'</code>) and Music (<code>'2,5'</code>) are right; Drama (<code>'12,4'</code>) matches
          only because of Kunal's 12. The junction table would return just Coding and Music.
        </p>
      </Trap>
      <Trap n={2} title="NOT IN with a NULL in the list" tag="fear of the unknown" code={`SELECT name FROM students
WHERE nickname NOT IN ('Chiru', NULL);`} output={` name
------
(0 rows)`}>
        <p>
          <code>x NOT IN ('Chiru', NULL)</code> means <code>x &lt;&gt; 'Chiru' AND x &lt;&gt; NULL</code>. The second part is
          unknown for every row, so no row is ever true. The same happens with <code>NOT IN (subquery)</code> when the subquery
          returns a NULL; use <code>NOT EXISTS</code>.
        </p>
      </Trap>
      <Trap n={3} title="The DISTINCT band-aid" tag="spaghetti" q="Music adds a second event, 'Open Mic 2', also with fee 50. What does the band-aid query report for Music?" code={`BEGIN;
INSERT INTO club_events VALUES (4, 2, 'Open Mic 2', '2026-12-01', 50);
SELECT c.name AS club,
       count(DISTINCT e.id) AS events,
       sum(DISTINCT e.fee)  AS total_fees
FROM clubs c
LEFT JOIN club_members m ON m.club_id = c.id
LEFT JOIN club_events  e ON e.club_id = c.id
WHERE c.name = 'Music'
GROUP BY c.id, c.name;
ROLLBACK;`} output={`BEGIN
INSERT 0 1
 club  | events | total_fees
-------+--------+------------
 Music |      2 |         50

ROLLBACK`}>
        <p>
          Events is right (2), but fees say 50 instead of 100: <code>sum(DISTINCT fee)</code> adds the distinct values{" "}
          {"{"}50{"}"}, once. DISTINCT inside an aggregate removes equal <em>values</em>, not duplicate <em>rows</em>. Aggregate before
          joining instead.
        </p>
      </Trap>
      <Trap n={4} title="COUNT(*) vs COUNT(column)" tag="fear of the unknown" code={`SELECT count(*) AS all_rows, count(nickname) AS with_nick
FROM students;`} output={` all_rows | with_nick
----------+-----------
        6 |         3`}>
        <p>
          <code>count(*)</code> counts rows; <code>count(nickname)</code> counts non-NULL nicknames. Aarav, Diya and Esha have none.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Why is a comma-separated list in a column a bad idea?">
        <p>
          <strong>Definition:</strong> it is jaywalking, a violation of first normal form (one value per column).{" "}
          <strong>Mechanism:</strong> queries become string matching (<code>LIKE '%1%'</code> matched Kunal's 12), the database can't
          enforce foreign keys or uniqueness inside the string, and no B-tree index helps a substring search.{" "}
          <strong>Trade-off:</strong> one fewer table and join, in exchange for wrong answers and full scans; a Postgres array with a
          GIN index fixes search speed but still has no foreign keys. <strong>Example:</strong> the fix is a junction table like{" "}
          <code>club_members(club_id, student_id)</code> with a composite primary key, the standard M:N design.
        </p>
      </QA>
      <QA level="mid" q="What is EAV, and when would you use JSONB instead?">
        <p>
          <strong>Definition:</strong> Entity-Attribute-Value stores each field as a row <code>(entity, attribute, value)</code>.{" "}
          <strong>Mechanism:</strong> every value shares one text column, so there are no types, no NOT NULL, no CHECK, typos create
          new attributes, and rebuilding one record needs one join per attribute. <strong>Trade-off:</strong> schema flexibility
          versus integrity and query cost. <strong>Example:</strong> in Postgres, keep searchable fields as typed columns and put
          truly variable product specs in a <code>jsonb</code> column with a GIN index; some systems (clinical records, Magento) still
          use EAV because their attribute set is enormous and user-defined.
        </p>
      </QA>
      <QA level="mid" q="How do you model a comment that can belong to a post or an event?">
        <p>
          <strong>Definition:</strong> avoid the polymorphic <code>(parent_type, parent_id)</code> pair, which can't have a foreign
          key. <strong>Mechanism:</strong> either one nullable FK column per parent plus{" "}
          <code>CHECK (num_nonnulls(post_id, event_id) = 1)</code>, or one comments table per parent, or a shared supertable both
          parents reference. <strong>Trade-off:</strong> FK-per-parent adds a column per new parent type; separate tables duplicate
          structure; the supertable adds a join. All three keep referential integrity. <strong>Example:</strong> above, the orphan
          comment on post 9 was accepted by the polymorphic design and rejected by <code>comments_fixed</code>.
        </p>
      </QA>
      <QA level="basic" q="How does a PreparedStatement prevent SQL injection? Can it parameterize a column name?">
        <p>
          <strong>Definition:</strong> SQL injection is user input being interpreted as SQL code. <strong>Mechanism:</strong> a
          prepared statement sends the SQL text with placeholders first; the server parses and plans it, then receives the values
          separately and only ever uses them as data. <strong>Trade-off:</strong> placeholders work only for values, so identifiers
          (sort column, table) need an allow-list; server-side prepares also let the database reuse plans.{" "}
          <strong>Example:</strong> <code>x' OR '1'='1</code> returned all 6 students when concatenated and 0 rows through{" "}
          <code>PREPARE</code>/<code>EXECUTE</code>.
        </p>
      </QA>
      <QA level="mid" q="How would you pick a random row from a table with 100 million rows?">
        <p>
          <strong>Definition:</strong> avoid <code>ORDER BY random()</code>, which scores and sorts every row.{" "}
          <strong>Mechanism:</strong> pick a random key between min and max id and fetch the first row at or above it through the
          primary-key index, or use <code>TABLESAMPLE</code> to read one random page. <strong>Trade-off:</strong> the key method is
          biased when ids have gaps (retry if you need fairness, or keep a dense row-number column); TABLESAMPLE is fast but samples
          whole pages. <strong>Example:</strong> on 1M rows here, 123 ms became 0.06 ms with the key method.
        </p>
      </QA>
      <QA level="mid" q="Why does joining two child tables before aggregating inflate counts?">
        <p>
          <strong>Definition:</strong> it is a fan-out (a hidden Cartesian product between unrelated children).{" "}
          <strong>Mechanism:</strong> each parent row is repeated once per member, and each of those once per event: 3 × 2 = 6 rows
          for Coding, so counts and sums are multiplied. <strong>Trade-off:</strong> <code>count(DISTINCT)</code> patches counts
          but not sums; aggregating each child in its own CTE first is correct and usually just as fast.{" "}
          <strong>Example:</strong> dashboards and ORM eager-loading of two collections at once (Hibernate's "cannot simultaneously
          fetch multiple bags") hit exactly this.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 12 hours)">
        <Points>
          <li>Run the setup script and reproduce every failure and fix on this page, typing the queries yourself.</li>
          <li>
            Read the PostgreSQL wiki page <a href="https://wiki.postgresql.org/wiki/Don%27t_Do_This">Don't Do This</a> and the{" "}
            <a href="https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html">OWASP SQL Injection Prevention Cheat Sheet</a>.
          </li>
          <li>
            Optional (paid): Bill Karwin, <em>SQL Antipatterns, Volume 1</em>, the chapters Jaywalking, Entity-Attribute-Value,
            Polymorphic Associations, Fear of the Unknown, Ambiguous Groups, Random Selection, Spaghetti Query and SQL Injection.
          </li>
          <li>
            Audit one schema you built (your DB-1 library project or a college project) for all eight. Write each finding as "bad →
            failing query → fix", like this page.
          </li>
          <li>
            Java: put the PostgreSQL JDBC driver on the classpath, run <code>findByName(conn, "x' OR '1'='1")</code> against this
            database, and confirm it returns nothing.
          </li>
        </Points>
      </Callout>

      <h2>Write it yourself</h2>
      <Exercise
        title="Write it · member lists from the fixed design"
        hint={<>Join clubs → club_members → students, then <code>STRING_AGG(s.name, ', ' ORDER BY s.name)</code> per club. The string is built only for display.</>}
        solution={
          <Code
            id="ex-a1"
            file="psql"
            code={`SELECT c.name AS club,
       STRING_AGG(s.name, ', ' ORDER BY s.name) AS members
FROM clubs c
JOIN club_members m ON m.club_id = c.id
JOIN students s ON s.id = m.student_id
GROUP BY c.name
ORDER BY c.name;`}
            output={`  club  |       members
--------+----------------------
 Coding | Aarav, Bhavna, Kunal
 Drama  | Diya, Kunal
 Music  | Bhavna, Esha`}
            note="Store rows, display strings: the comma list is produced at read time, never stored."
          />
        }
      >
        <p>Using <code>clubs</code> and <code>club_members</code> (the junction table), show each club with its members' names in alphabetical order, as one comma-separated string.</p>
      </Exercise>
      <Exercise
        title="Write it · find the orphan comments"
        hint={<>Two NOT EXISTS checks, one per parent_type, joined with OR.</>}
        solution={
          <Code
            id="ex-a2"
            file="psql"
            code={`SELECT c.id, c.parent_type, c.parent_id, c.body
FROM comments c
WHERE (c.parent_type = 'post'
       AND NOT EXISTS (SELECT 1 FROM posts p WHERE p.id = c.parent_id))
   OR (c.parent_type = 'event'
       AND NOT EXISTS (SELECT 1 FROM club_events e WHERE e.id = c.parent_id));`}
            output={` id | parent_type | parent_id |  body
----+-------------+-----------+--------
  4 | post        |         9 | First!`}
            note="With one real foreign key per parent, the database would have refused comment 4 at insert time."
          />
        }
      >
        <p>With the polymorphic <code>comments</code> table, list every comment whose parent does not exist.</p>
      </Exercise>
      <Exercise
        title="Write it · rescue the average from -1"
        hint={<><code>NULLIF(score, -1)</code> turns -1 into NULL, and AVG skips NULLs.</>}
        solution={
          <Code
            id="ex-a3"
            file="psql"
            code={`SELECT ROUND(AVG(score), 1)              AS wrong_avg,
       ROUND(AVG(NULLIF(score, -1)), 1) AS real_avg,
       COUNT(*) FILTER (WHERE score = -1) AS absent
FROM marks_bad;`}
            output={` wrong_avg | real_avg | absent
-----------+----------+--------
      57.3 |     86.5 |      1`}
            note="(82 − 1 + 91) / 3 = 57.3 counts Bhavna as scoring −1. (82 + 91) / 2 = 86.5 is the real average."
          />
        }
      >
        <p>Re-run the setup script first (fear-fix turned -1 into NULL). In <code>marks_bad</code>, -1 means absent. Show the naive average, the real average of students who sat the exam, and the number absent.</p>
      </Exercise>

      <Recap
        items={[
          <>One value per column. Lists go in a junction table with foreign keys, not in a string.</>,
          <>EAV and polymorphic associations trade away types and foreign keys; use real columns, JSONB for true extras, one FK per parent.</>,
          <>NULL means unknown: don't fake it with -1, and don't compare it with <code>=</code>/<code>&lt;&gt;</code>. Use IS (NOT) DISTINCT FROM, COALESCE, NOT EXISTS.</>,
          <>Every SELECT column must be grouped, aggregated or depend on the group key. Latest-row-per-group is DISTINCT ON or ROW_NUMBER.</>,
          <>Two LEFT JOINs to unrelated children multiply rows. Aggregate each child first.</>,
          <>Never concatenate input into SQL. PreparedStatement for values, an allow-list for identifiers.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>For each of the eight antipatterns, you can show a query that gives a wrong answer (or an error) on the bad design, and the fix.</>,
          <>You can draw the 3 × 2 fan-out rows for the club dashboard and explain why <code>sum(DISTINCT)</code> doesn't fix it.</>,
          <>You can write a JDBC PreparedStatement from memory and explain why it is safe, and how you'd sort by a user-chosen column.</>,
          <>You can name two ways to pick a random row without a full sort, and the bias of each.</>,
          <>You audited one of your own schemas and fixed at least one antipattern in it.</>,
          <>You wrote the three "Write it" queries above before opening their solutions.</>,
        ]}
      />
    </>
  );
}

export const SQL_ADVANCED: CoreLesson[] = [
  {
    id: "hard-problems",
    title: "Hard problems, step by step",
    module: "Tier 2 · SQL mastery",
    step: "T-10",
    tier: 2,
    lede: "Six original hard interview problems, each solved in layers with the intermediate rows shown, so you learn to stack patterns instead of memorising answers.",
    Body: HardBody,
  },
  {
    id: "antipatterns",
    title: "SQL antipatterns",
    module: "Tier 2 · SQL mastery",
    step: "T-10",
    tier: 2,
    lede: "Eight design mistakes that pass the demo and fail in production, each shown with a real failing query and its fix.",
    Body: AntiBody,
  },
];
