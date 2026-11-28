import { Callout, Code, Deep, Exercise, Flow, Points, QA, Recap, Rows, Scenario, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// DB-1: relational algebra and calculus, on the library from "From ER diagram
// to tables" (library_schema.sql + library_data.sql). Every SQL output below
// was run on PostgreSQL 18 against exactly that data.

const MEMBER_HEAD = ["member_id", "name", "email", "city", "pin", "joined_on"];
const MEMBER_ROWS = [
  [1, "Aarav Mehta", "aarav@mail.in", "Pune", "411001", "2025-01-10"],
  [2, "Diya Iyer", "diya@mail.in", "Chennai", "600001", "2025-03-02"],
  [3, "Rohan Das", "rohan@mail.in", "Kolkata", "700001", "2026-06-15"],
];
const LOAN_HEAD = ["loan_id", "member_id", "book_id", "copy_no", "borrowed_on", "due_on", "returned_on"];
const LOAN_ROWS = [
  [1, 1, 1, 1, "2026-10-01", "2026-10-15", "2026-10-12"],
  [2, 1, 2, 1, "2026-11-01", "2026-11-15", null],
  [3, 2, 1, 2, "2026-11-10", "2026-11-24", null],
  [4, 2, 3, 1, "2026-11-20", "2026-12-04", null],
  [5, 1, 1, 1, "2026-11-20", "2026-12-04", null],
];
const BOOK_HEAD = ["book_id", "title", "pub_year"];
const BOOK_ROWS = [
  [1, "Database System Concepts", 2019],
  [2, "Operating System Concepts", 2018],
  [3, "Malgudi Days", 1943],
  [4, "The Guide", 1958],
];
const BA_ROWS = [[1, 1, 1], [1, 2, 2], [1, 3, 3], [2, 1, 1], [2, 4, 2], [2, 5, 3], [3, 6, 1], [4, 6, 1]];

// Product of members (id, name) with the three loans of book 1 (loan_id, member_id).
const PROD_HEAD = ["m.member_id", "m.name", "l.loan_id", "l.member_id"];
const PROD_ROWS = [
  [1, "Aarav Mehta", 1, 1],
  [1, "Aarav Mehta", 3, 2],
  [1, "Aarav Mehta", 5, 1],
  [2, "Diya Iyer", 1, 1],
  [2, "Diya Iyer", 3, 2],
  [2, "Diya Iyer", 5, 1],
  [3, "Rohan Das", 1, 1],
  [3, "Rohan Das", 3, 2],
  [3, "Rohan Das", 5, 1],
];

function AlgebraBody() {
  return (
    <>
      <Scenario
        title="Mrs. Kulkarni's questions, in the database's own language"
        cast={[
          ["members", "Aarav (Pune), Diya (Chennai), Rohan (Kolkata, never borrowed)"],
          ["loans", "5 loans: Aarav took book 1 twice and book 2; Diya took books 1 and 3"],
          ["books", "4 books; The Guide has never been borrowed"],
          ["book_authors", "who wrote what: Silberschatz (author 1) wrote books 1 and 2"],
        ]}
      >
        <p>
          You built the library in <a href="#/dbms/er-to-tables">From ER diagram to tables</a> and answered its questions in SQL.
          SQL says <em>what</em> you want. Underneath, the database turns every query into a tree of a few simple operations on
          tables, called <strong>relational algebra</strong>. GATE asks it directly, and the query plans you will read in{" "}
          <a href="#/dbms/explain">Reading EXPLAIN</a> are trees of exactly these operations.
        </p>
        <p>
          This lesson takes each operation, runs it on the library tables, and shows the SQL that does the same thing, run on
          Postgres. Load <code>library_schema.sql</code> and <code>library_data.sql</code> from that lesson first.
        </p>
      </Scenario>
      <Rows title="members" head={MEMBER_HEAD} rows={MEMBER_ROWS} />
      <Rows title="loans" head={LOAN_HEAD} rows={LOAN_ROWS} />
      <Rows title="books (isbn left out)" head={BOOK_HEAD} rows={BOOK_ROWS} />

      <h2>A relation is a set of rows</h2>
      <p>
        In relational algebra a table is called a <strong>relation</strong>, and it is a <em>set</em>: no row appears twice, and
        the rows have no order. Every operation takes one or two relations and gives back a new relation, so you can feed the
        result of one operation into the next, like nesting function calls in Java.
      </p>
      <p>
        SQL is slightly different: a SQL table may hold the same row twice (it is a "bag", not a set). You will see below exactly
        where that matters and where SQL needs <code>DISTINCT</code> to match the algebra.
      </p>

      <h2>Select σ: keep some rows</h2>
      <p>
        <strong>σ</strong> (sigma, "select") keeps the rows that satisfy a condition and drops the rest. The condition sits below
        the σ. It may use comparisons and ∧ (and), ∨ (or), ¬ (not). Which members live in Pune or joined in 2026?
      </p>
      <Code id="sigma-ra" file="algebra.txt" lang="text" code={`σ city = 'Pune' ∨ joined_on ≥ '2026-01-01' (members)`} />
      <Rows title="σ keeps rows 1 and 3" head={MEMBER_HEAD} rows={MEMBER_ROWS} hl={[1, 3]} dim={[2]} note="Diya is in Chennai and joined in 2025: dropped." />
      <Code
        id="sigma"
        file="psql"
        code={`SELECT * FROM members WHERE city = 'Pune' OR joined_on >= '2026-01-01';`}
        output={` member_id |    name     |     email     |  city   |  pin   | joined_on
-----------+-------------+---------------+---------+--------+------------
         1 | Aarav Mehta | aarav@mail.in | Pune    | 411001 | 2025-01-10
         3 | Rohan Das   | rohan@mail.in | Kolkata | 700001 | 2026-06-15
(2 rows)`}
      />
      <Callout kind="trap" title="Two different 'selects'">
        <p>
          Algebra's σ is SQL's <code>WHERE</code>, not SQL's <code>SELECT</code>. SQL's <code>SELECT column list</code> is the
          next operation, π.
        </p>
      </Callout>

      <h2>Project π: keep some columns</h2>
      <p>
        <strong>π</strong> (pi, "project") keeps the listed columns and drops the others. Because the result is a set, rows that
        become identical collapse into one. Which books have ever been borrowed?
      </p>
      <Code id="pi-ra" file="algebra.txt" lang="text" code={`π book_id (loans)`} />
      <Rows title="π book_id (loans): a set, 3 rows" head={["book_id"]} rows={[[1], [2], [3]]} note="Book 1 is in three loans but appears once." />
      <p>In SQL you must ask for that with <code>DISTINCT</code>. Without it you get one row per loan:</p>
      <Code
        id="pi"
        file="psql"
        code={`SELECT DISTINCT book_id FROM loans ORDER BY book_id;   -- the algebra's π
SELECT book_id FROM loans ORDER BY loan_id;            -- SQL keeps duplicates`}
        output={` book_id
---------
       1
       2
       3
(3 rows)

 book_id
---------
       1
       2
       1
       3
       1
(5 rows)`}
      />
      <p>
        Operations nest. "Names of members in Pune" is a σ, then a π on its result. Read it from the inside out, like a function
        call:
      </p>
      <Flow
        caption={<>π name (σ city = 'Pune' (members)). Each box is a relation; each arrow is one operation. This tree is what a query plan looks like.</>}
        chart={`flowchart LR
  M["members<br/>3 rows"] -- "σ city = 'Pune'" --> P["1 row<br/>Aarav, all columns"]
  P -- "π name" --> N["1 row<br/>name: Aarav Mehta"]`}
      />

      <h2>Union, intersection, difference</h2>
      <p>
        These are the set operations from school maths. They need two <strong>union-compatible</strong> relations: the same
        number of columns, with matching types. Take two one-column relations of member ids:
      </p>
      <Code
        id="sets-ra"
        file="algebra.txt"
        lang="text"
        code={`A = π member_id (σ city = 'Pune' (members))         -- members in Pune
B = π member_id (σ returned_on = NULL (loans))      -- members with a book out`}
      />
      <Table
        head={["Operation", "Meaning", "Result", "SQL"]}
        rows={[
          ["A = {1}, B = {1, 2}", "the two inputs", "", ""],
          ["A ∪ B", "in A or in B (or both)", "{1, 2}", "UNION"],
          ["A ∩ B", "in both", "{1}", "INTERSECT"],
          ["B − A", "in B but not in A", "{2}", "EXCEPT"],
        ]}
      />
      <Code
        id="sets"
        file="psql"
        code={`SELECT member_id FROM members WHERE city = 'Pune'
UNION
SELECT member_id FROM loans WHERE returned_on IS NULL;

SELECT member_id FROM members WHERE city = 'Pune'
INTERSECT
SELECT member_id FROM loans WHERE returned_on IS NULL;

SELECT member_id FROM loans WHERE returned_on IS NULL
EXCEPT
SELECT member_id FROM members WHERE city = 'Pune';`}
        output={` member_id
-----------
         1
         2
(2 rows)

 member_id
-----------
         1
(1 row)

 member_id
-----------
         2
(1 row)`}
        note="Like the algebra, UNION, INTERSECT and EXCEPT remove duplicates; UNION ALL keeps them. On paper the algebra writes returned_on = NULL; SQL must say IS NULL."
      />
      <p>
        Difference answers "never" questions. Members who have never borrowed: all member ids, minus the ids that appear in
        loans.
      </p>
      <Code
        id="never"
        file="psql"
        code={`-- π member_id (members) − π member_id (loans)
SELECT member_id FROM members EXCEPT SELECT member_id FROM loans;`}
        output={` member_id
-----------
         3
(1 row)`}
        note="Rohan, the member who has never borrowed."
      />
      <p>
        Intersection is not really needed: <strong>A ∩ B = A − (A − B)</strong>. Exams like that identity.
      </p>

      <h2>Cartesian product ×: every pair</h2>
      <p>
        <strong>R × S</strong> pairs every row of R with every row of S. If R has 3 rows and S has 2, the product has 3 × 2 = 6.
        Every member paired with every book published before 1960:
      </p>
      <Code
        id="cross"
        file="psql"
        code={`-- π name (members) × π title (σ pub_year < 1960 (books))
SELECT m.name, b.title
FROM members m CROSS JOIN books b
WHERE b.pub_year < 1960
ORDER BY m.member_id, b.book_id;`}
        output={`    name     |    title
-------------+--------------
 Aarav Mehta | Malgudi Days
 Aarav Mehta | The Guide
 Diya Iyer   | Malgudi Days
 Diya Iyer   | The Guide
 Rohan Das   | Malgudi Days
 Rohan Das   | The Guide
(6 rows)`}
      />
      <p>On its own the product is rarely what you want. Its real use is as the first half of a join.</p>

      <h2>Joins: a product, then a select</h2>
      <p>
        A <strong>theta join</strong> R ⋈<sub>θ</sub> S is just σ<sub>θ</sub>(R × S): pair everything, keep the pairs that
        satisfy θ. When θ only tests equality it is an <strong>equi-join</strong>. Who borrowed book 1? Step through it:
      </p>
      <Stepper
        code="join"
        after={
          <Code
            id="join"
            file="psql"
            code={`SELECT m.name, l.loan_id
FROM members m JOIN loans l ON l.member_id = m.member_id
WHERE l.book_id = 1
ORDER BY l.loan_id;`}
            output={`    name     | loan_id
-------------+---------
 Aarav Mehta |       1
 Diya Iyer   |       3
 Aarav Mehta |       5
(3 rows)`}
          />
        }
      >
        <Step line={3} caption={<>First σ book_id = 1 (loans): loans 1, 3 and 5. Keep just their loan_id and member_id.</>}>
          <Rows title="loans of book 1" head={["loan_id", "member_id"]} rows={[[1, 1], [3, 2], [5, 1]]} />
        </Step>
        <Step line={2} caption={<><b>Product.</b> members (3 rows) × those loans (3 rows) = 9 pairs. Most pairs are nonsense: Rohan paired with Aarav's loan.</>}>
          <Rows title="members × loans of book 1" head={PROD_HEAD} rows={PROD_ROWS} />
        </Step>
        <Step line={2} caption={<><b>Select</b> m.member_id = l.member_id. Only the 3 pairs where the loan really belongs to the member survive. Product + select = join.</>}>
          <Rows title="σ m.member_id = l.member_id" head={PROD_HEAD} rows={PROD_ROWS} hl={[1, 3, 5]} dim={[2, 4, 6, 7, 8, 9]} />
        </Step>
        <Step line={1} caption={<><b>Project</b> name and loan_id. That is the answer, and it matches the SQL output.</>}>
          <Rows title="π name, loan_id" head={["name", "loan_id"]} rows={[["Aarav Mehta", 1], ["Diya Iyer", 3], ["Aarav Mehta", 5]]} />
        </Step>
      </Stepper>
      <p>
        The <strong>natural join</strong> R ⋈ S is the equi-join on <em>every</em> column name the two relations share, with
        the shared column kept once. members and loans share only <code>member_id</code>:
      </p>
      <Code
        id="natural"
        file="psql"
        code={`-- members ⋈ loans
SELECT member_id, name, loan_id, book_id FROM members NATURAL JOIN loans ORDER BY loan_id;`}
        output={` member_id |    name     | loan_id | book_id
-----------+-------------+---------+---------
         1 | Aarav Mehta |       1 |       1
         1 | Aarav Mehta |       2 |       2
         2 | Diya Iyer   |       3 |       1
         2 | Diya Iyer   |       4 |       3
         1 | Aarav Mehta |       5 |       1
(5 rows)`}
        note="Rohan has no loan, so he is not in the result."
      />
      <Trap
        n={1}
        title="A natural join on the wrong column"
        tag="natural join"
        q={<>members has a <code>name</code> column, and so does authors. How many rows does <code>members ⋈ authors</code> return?</>}
        code={`SELECT count(*) FROM members NATURAL JOIN authors;`}
        output={` count
-------
     0
(1 row)`}
      >
        <p>
          Zero. The only shared column name is <code>name</code>, so the natural join pairs a member with an author who has the
          same name, and there are none. Natural join matches on names, not on meaning. In real SQL, write{" "}
          <code>JOIN … ON</code> and say which columns you mean.
        </p>
      </Trap>
      <p>
        <strong>Outer joins</strong> keep the rows that found no partner, filling the other side with NULL. The left outer join
        R ⟕ S keeps every row of R; the right outer join ⟖ keeps every row of S; the full outer join ⟗ keeps both.
      </p>
      <Code
        id="outer"
        file="psql"
        code={`-- members ⟕ loans
SELECT m.name, l.loan_id, l.book_id
FROM members m LEFT JOIN loans l ON l.member_id = m.member_id
ORDER BY m.member_id, l.loan_id;`}
        output={`    name     | loan_id | book_id
-------------+---------+---------
 Aarav Mehta |       1 |       1
 Aarav Mehta |       2 |       2
 Aarav Mehta |       5 |       1
 Diya Iyer   |       3 |       1
 Diya Iyer   |       4 |       3
 Rohan Das   |         |
(6 rows)`}
        note="psql prints NULL as an empty cell. Rohan is kept, with NULL loan columns."
      />
      <h3>Rename ρ, for joining a table with itself</h3>
      <p>
        To compare two rows of the same table you need two names for it. <strong>ρ</strong> (rho, "rename") gives a relation a
        new name: ρ<sub>L1</sub>(loans). Did any member borrow the same book twice?
      </p>
      <Code
        id="rho-ra"
        file="algebra.txt"
        lang="text"
        code={`π L1.member_id, L1.book_id (
  σ L1.member_id = L2.member_id ∧ L1.book_id = L2.book_id ∧ L1.loan_id < L2.loan_id (
    ρ L1 (loans) × ρ L2 (loans)))`}
      />
      <Code
        id="rho"
        file="psql"
        code={`SELECT DISTINCT l1.member_id, l1.book_id
FROM loans AS l1 CROSS JOIN loans AS l2
WHERE l1.member_id = l2.member_id AND l1.book_id = l2.book_id AND l1.loan_id < l2.loan_id;`}
        output={` member_id | book_id
-----------+---------
         1 |       1
(1 row)`}
        note="Aarav, book 1 (loans 1 and 5). SQL's 'AS l1' is the rename. loan_id < loan_id stops a loan matching itself."
      />

      <h2>Division ÷: "for every"</h2>
      <p>
        Some questions say <em>every</em>: "which members have borrowed <strong>every</strong> book by Silberschatz?" That is
        division. If R has columns (member_id, book_id) and S has (book_id), then <strong>R ÷ S</strong> is the member_ids that
        appear in R with <em>every</em> book_id of S.
      </p>
      <Code
        id="div-ra"
        file="algebra.txt"
        lang="text"
        code={`R = π member_id, book_id (loans)                    -- who borrowed what
S = π book_id (σ author_id = 1 (book_authors))      -- Silberschatz's books: {1, 2}
R ÷ S = π member_id (R) − π member_id ((π member_id (R) × S) − R)`}
      />
      <p>
        The formula in the last line looks scary; it is three small steps. Build every (member, book) pair that <em>should</em>{" "}
        exist, find the ones that are missing, and remove those members.
      </p>
      <Stepper>
        <Step caption={<>R: the distinct (member, book) pairs from loans. S: Silberschatz's books, 1 and 2.</>}>
          <>
            <Rows title="R = π member_id, book_id (loans)" head={["member_id", "book_id"]} rows={[[1, 1], [1, 2], [2, 1], [2, 3]]} />
            <Rows title="S" head={["book_id"]} rows={[[1], [2]]} />
          </>
        </Step>
        <Step caption={<><b>Every pair that should exist:</b> π member_id (R) × S. Members 1 and 2, each with books 1 and 2.</>}>
          <Rows title="π member_id (R) × S" head={["member_id", "book_id"]} rows={[[1, 1], [1, 2], [2, 1], [2, 2]]} />
        </Step>
        <Step caption={<><b>Subtract R</b>: the pairs that should exist but don't. Only (2, 2): Diya never borrowed book 2.</>}>
          <Rows title="(π member_id (R) × S) − R" head={["member_id", "book_id"]} rows={[[1, 1], [1, 2], [2, 1], [2, 2]]} hl={[4]} dim={[1, 2, 3]} />
        </Step>
        <Step caption={<><b>Remove those members:</b> π member_id (R) = {"{"}1, 2{"}"} minus {"{"}2{"}"} = {"{"}1{"}"}. Aarav borrowed every Silberschatz book.</>}>
          <Rows title="R ÷ S" head={["member_id"]} rows={[[1]]} />
        </Step>
      </Stepper>
      <p>
        SQL has no ÷. The usual translation reads as a double negative: "members for whom there is <em>no</em> Silberschatz book
        they have <em>not</em> borrowed". A second way counts:
      </p>
      <Code
        id="div"
        file="psql"
        code={`-- 1: NOT EXISTS twice
SELECT m.member_id, m.name
FROM members m
WHERE NOT EXISTS (
  SELECT 1 FROM book_authors ba
  WHERE ba.author_id = 1
    AND NOT EXISTS (
      SELECT 1 FROM loans l
      WHERE l.member_id = m.member_id AND l.book_id = ba.book_id));

-- 2: count the distinct matches
SELECT l.member_id
FROM loans l
WHERE l.book_id IN (SELECT book_id FROM book_authors WHERE author_id = 1)
GROUP BY l.member_id
HAVING count(DISTINCT l.book_id) = (SELECT count(*) FROM book_authors WHERE author_id = 1);`}
        output={` member_id |    name
-----------+-------------
         1 | Aarav Mehta
(1 row)

 member_id
-----------
         1
(1 row)`}
      />

      <h2>Tuple relational calculus</h2>
      <p>
        Relational algebra says <em>how</em> to build the answer, step by step. <strong>Tuple relational calculus</strong> (TRC)
        only describes <em>what</em> the answer is, like set-builder notation in maths. It reads:{" "}
        <code>{"{"} t | condition on t {"}"}</code>, "all rows t for which the condition is true". Here t is a{" "}
        <strong>tuple variable</strong>: it stands for one row at a time, like the loop variable in a Java for-each.
      </p>
      <Table
        head={["Symbol", "Read it as", "SQL"]}
        rows={[
          ["t ∈ members", "t is a row of members", "FROM members t"],
          ["t.city", "the city column of row t", "t.city"],
          ["∧, ∨, ¬", "and, or, not", "AND, OR, NOT"],
          ["∃ l ∈ loans (…)", "there is a row l in loans with …", "EXISTS (SELECT 1 FROM loans l WHERE …)"],
          ["∀ b ∈ S (…)", "for every row b of S, …", "NOT EXISTS (… NOT …), a double negative"],
          ["P → Q", "if P then Q (same as ¬P ∨ Q)", ""],
        ]}
      />
      <p>Three questions from this lesson, written in TRC:</p>
      <Code
        id="trc"
        file="trc.txt"
        lang="text"
        code={`-- 1. members in Pune  (the same as σ city = 'Pune' (members))
{ t | t ∈ members ∧ t.city = 'Pune' }

-- 2. names of members with a book still out
{ t.name | t ∈ members ∧ ∃ l ∈ loans (l.member_id = t.member_id ∧ l.returned_on = NULL) }

-- 3. members who borrowed every Silberschatz book  (division)
{ m.member_id | m ∈ members ∧
    ∀ b ∈ book_authors (b.author_id = 1 →
        ∃ l ∈ loans (l.member_id = m.member_id ∧ l.book_id = b.book_id)) }`}
      />
      <p>
        Query 2 maps word for word onto SQL's <code>EXISTS</code>. Query 3's ∀ becomes the double <code>NOT EXISTS</code> you saw
        under division, because "for every b, P" means "there is no b for which P fails".
      </p>
      <Code
        id="trc-sql"
        file="psql"
        code={`-- TRC query 2
SELECT t.name FROM members t
WHERE EXISTS (SELECT 1 FROM loans l
              WHERE l.member_id = t.member_id AND l.returned_on IS NULL)
ORDER BY t.member_id;`}
        output={`    name
-------------
 Aarav Mehta
 Diya Iyer
(2 rows)`}
      />
      <Callout kind="rule" title="Safe expressions">
        <p>
          <code>{"{"} t | ¬(t ∈ members) {"}"}</code> means "every possible row that is not a member": infinitely many, so no
          database could return it. Such an expression is <strong>unsafe</strong>. A safe TRC expression only produces values that
          appear in the tables it mentions. Codd's theorem: safe TRC, relational algebra, and (safe) domain relational calculus can
          express exactly the same queries. Core SQL is built on them.
        </p>
      </Callout>
      <Deep title="Domain relational calculus, in one example">
        <p>
          Domain relational calculus (DRC) uses one variable per <em>column</em> instead of one per row. Members in Pune:{" "}
          <code>{"{"} ⟨i, n, e, c, p, j⟩ | ⟨i, n, e, c, p, j⟩ ∈ members ∧ c = 'Pune' {"}"}</code>. It is the basis of
          query-by-example tools. GATE asks it far less often than TRC.
        </p>
      </Deep>

      <h2>All the operators, side by side</h2>
      <Table
        head={["Operator", "Symbol", "Does", "SQL"]}
        rows={[
          ["Select", "σ condition (R)", "keeps rows", "WHERE"],
          ["Project", "π columns (R)", "keeps columns, removes duplicate rows", "SELECT DISTINCT columns"],
          ["Rename", "ρ name (R)", "gives R a new name", "AS"],
          ["Union / intersect / difference", "∪  ∩  −", "set operations on compatible relations", "UNION, INTERSECT, EXCEPT"],
          ["Cartesian product", "R × S", "every pair of rows", "CROSS JOIN"],
          ["Theta / equi-join", "R ⋈θ S", "σθ(R × S)", "JOIN … ON"],
          ["Natural join", "R ⋈ S", "equi-join on all shared column names", "NATURAL JOIN"],
          ["Outer joins", "⟕  ⟖  ⟗", "join, keeping unmatched rows with NULLs", "LEFT / RIGHT / FULL JOIN"],
          ["Division", "R ÷ S", "values paired with every row of S", "double NOT EXISTS, or GROUP BY … HAVING count"],
        ]}
      />
      <Points>
        <li>
          The <strong>basic</strong> set is σ, π, ρ, ∪, − and ×. Every other operator can be written with these: ∩ with −, joins
          with × and σ, division with π, × and −.
        </li>
        <li>
          Algebra has no aggregates (count, sum) and no ORDER BY. Extended algebra adds a grouping operator γ for those; SQL is
          more powerful than the core algebra.
        </li>
      </Points>

      <h2>Predict the answer</h2>
      <Trap n={2} title="Order of σ and π" tag="algebra" q={<>Are <code>π name (σ city = 'Pune' (members))</code> and <code>σ city = 'Pune' (π name (members))</code> the same?</>}>
        <p>
          No. The second is not even valid: after π name, the relation has only the <code>name</code> column, so the condition on{" "}
          <code>city</code> has nothing to test. You may push a σ below a π only if the π keeps every column the σ uses.
        </p>
      </Trap>
      <Trap n={3} title="Count the rows" tag="GATE" q={<>R(A, B) has 10 rows and S(B, C) has 15 rows. How many rows can R ⋈ S have?</>}>
        <p>
          Anywhere from <strong>0</strong> (no B value in common) to <strong>150</strong> (every row has the same B value, so the
          join is the full product). If B is the key of S, every R.B is a foreign key to S, <em>and</em> R.B is NOT NULL, it is exactly{" "}
          <strong>10</strong>: each R row finds one partner. (A NULL foreign key is allowed, and a NULL never matches anything, so
          without NOT NULL the answer is "at most 10".)
        </p>
      </Trap>

      <h2>Try it yourself</h2>
      <p>GATE-style. Work each one on paper, then check; where SQL is given, it was run on the library data.</p>
      <Exercise
        title="1. Set sizes"
        solution={
          <p>
            R ∪ S: at most 4 + 6 = <strong>10</strong> (no common rows), at least <strong>6</strong> (R inside S). R ∩ S: at most{" "}
            <strong>4</strong>, at least <strong>0</strong>. R − S: at most <strong>4</strong>, at least <strong>0</strong>. R × S:
            always 4 × 6 = <strong>24</strong> rows (with 4 columns; the product doesn't need union compatibility).
          </p>
        }
      >
        <p>R(A, B) has 4 distinct rows and S(A, B) has 6. Give the minimum and maximum number of rows of R ∪ S, R ∩ S and R − S, and the size of R × S.</p>
      </Exercise>
      <Exercise
        title="2. Write the algebra"
        hint={<>members ⋈ loans ⋈ books joins on member_id, then book_id. Select Diya first, project the title last.</>}
        solution={
          <>
            <p>
              <code>π title (σ name = 'Diya Iyer' (members) ⋈ loans ⋈ books)</code>. (The natural joins are safe here: members and
              loans share only member_id; loans and books share only book_id.)
            </p>
            <Code
              id="ex-diya"
              file="psql"
              code={`SELECT DISTINCT b.title
FROM members m
JOIN loans l ON l.member_id = m.member_id
JOIN books b ON b.book_id = l.book_id
WHERE m.name = 'Diya Iyer'
ORDER BY b.title;`}
              output={`          title
--------------------------
 Database System Concepts
 Malgudi Days
(2 rows)`}
            />
          </>
        }
      >
        <p>Write a relational algebra expression for "titles of the books Diya Iyer has borrowed", then the SQL.</p>
      </Exercise>
      <Exercise
        title="3. Division the other way round"
        solution={
          <>
            <p>
              <code>π book_id, member_id (loans) ÷ π member_id (loans)</code>. The borrowers are 1 and 2; only book 1 was borrowed
              by both. Answer: <strong>book 1</strong>.
            </p>
            <Code
              id="ex-div"
              file="psql"
              code={`SELECT DISTINCT l.book_id
FROM loans l
WHERE NOT EXISTS (
  SELECT 1 FROM loans who
  WHERE NOT EXISTS (
    SELECT 1 FROM loans x
    WHERE x.book_id = l.book_id AND x.member_id = who.member_id));`}
              output={` book_id
---------
       1
(1 row)`}
            />
          </>
        }
      >
        <p>Which books were borrowed by every member who has borrowed anything? Write it with ÷, then give the answer.</p>
      </Exercise>
      <Exercise
        title="4. Read the calculus"
        solution={
          <>
            <p>
              "Titles of books for which no loan exists": books never borrowed. Algebra: <code>π title (books ⋈ (π book_id (books) − π book_id (loans)))</code>.
            </p>
            <Code
              id="ex-trc"
              file="psql"
              code={`SELECT t.title FROM books t
WHERE NOT EXISTS (SELECT 1 FROM loans l WHERE l.book_id = t.book_id);`}
              output={`   title
-----------
 The Guide
(1 row)`}
            />
          </>
        }
      >
        <p>
          What does <code>{"{"} t.title | t ∈ books ∧ ¬∃ l ∈ loans (l.book_id = t.book_id) {"}"}</code> return on the library data?
          Write the same query in algebra and in SQL.
        </p>
      </Exercise>
      <Exercise
        title="5. A self-join with ρ"
        solution={
          <>
            <p>
              <code>π B1.book_id, B2.book_id (σ B1.author_id = B2.author_id ∧ B1.book_id &lt; B2.book_id (ρ B1 (book_authors) × ρ B2 (book_authors)))</code>.
              The &lt; stops a book pairing with itself and lists each pair once.
            </p>
            <Code
              id="ex-pairs"
              file="psql"
              code={`SELECT b1.book_id AS book_1, b2.book_id AS book_2
FROM book_authors AS b1 CROSS JOIN book_authors AS b2
WHERE b1.author_id = b2.author_id AND b1.book_id < b2.book_id
ORDER BY 1, 2;`}
              output={` book_1 | book_2
--------+--------
      1 |      2
      3 |      4
(2 rows)`}
            />
          </>
        }
      >
        <p>
          List each pair of different books that share an author, once. book_authors holds {BA_ROWS.length} rows (book_id,
          author_id, author_order). Write it in algebra and SQL.
        </p>
      </Exercise>
      <Exercise
        title="6. Outer join sizes"
        solution={
          <p>
            Left: the 5 matched rows plus Rohan with NULLs = <strong>6</strong>. Full: also 6, because every loan has a member
            (loans.member_id is a NOT NULL foreign key), so the right side adds nothing. Checked in Postgres: both counts are 6.
          </p>
        }
      >
        <p>How many rows do members ⟕ loans and members ⟗ loans return on the library data (joining on member_id)?</p>
      </Exercise>
      <Exercise
        title="7. Only the basic operators"
        solution={
          <p>
            R ∩ S = R − (R − S). R ⋈θ S = σθ(R × S). For the natural join R(A, B) ⋈ S(B, C): π A, R.B, C (σ R.B = S.B (R × S)).
          </p>
        }
      >
        <p>Rewrite R ∩ S, R ⋈θ S, and the natural join of R(A, B) and S(B, C), using only σ, π, ×, −.</p>
      </Exercise>
      <Exercise
        title="8. Divide by an empty table"
        hint="Read R ÷ S as 'the A values paired with every row of S'. How many rows of S must an A value be checked against?"
        solution={
          <>
            <p>
              <strong>R ÷ S = π A (R) = {"{"}1, 2{"}"}.</strong> "Paired with every row of S" is true for every A value when S has
              no rows: there is nothing to fail on. The formula agrees: π A (R) × S is empty, so (π A (R) × S) − R is empty, and
              π A (R) − ∅ = π A (R).
            </p>
            <p>
              In SQL, the double NOT EXISTS gives the same 2 rows. The GROUP BY … HAVING count version returns <strong>0 rows</strong>{" "}
              instead: joining R with an empty S leaves no groups to count. Both ran on Postgres 18; GATE wants the algebra answer.
            </p>
          </>
        }
      >
        <p>
          R(A, B) = {"{"}(1, x), (1, y), (2, x){"}"} and S(B) has <strong>no rows</strong>. What is R ÷ S? Check your answer with
          the three-step formula.
        </p>
      </Exercise>
      <Exercise
        title="9. Which expressions are equivalent?"
        hint="Two expressions are equivalent only if they give the same result on every possible data, not just on today's rows. Check which columns each σ uses and which columns each π keeps."
        solution={
          <Table
            head={["expression", "equivalent to E?", "why"]}
            rows={[
              ["(a)", "✓ yes", "city is a members column and book_id a loans column, so each σ can move down to its own table before the join"],
              ["(b)", "✓ yes", "the π keeps member_id, the join column; name still comes from members"],
              ["(c)", "✗ no", "π name drops member_id, so the two sides share no column and ⋈ becomes ×: the result even has the loan columns"],
              ["(d)", "✗ no", "no join condition: Aarav is paired with every book-1 loan, even Diya's. On today's data it happens to print Aarav too, but if Aarav had never borrowed book 1 it would still print him"],
            ]}
          />
        }
      >
        <p>
          E = <code>π name (σ city = 'Pune' ∧ book_id = 1 (members ⋈ loans))</code>: members from Pune who borrowed book 1. Which
          of these are equivalent to E?
        </p>
        <Points>
          <li>(a) <code>π name (σ city = 'Pune' (members) ⋈ σ book_id = 1 (loans))</code></li>
          <li>(b) <code>π name (σ city = 'Pune' (members) ⋈ π member_id (σ book_id = 1 (loans)))</code></li>
          <li>(c) <code>π name (σ city = 'Pune' (members)) ⋈ σ book_id = 1 (loans)</code></li>
          <li>(d) <code>π name (σ book_id = 1 (σ city = 'Pune' (members) × loans))</code></li>
        </Points>
      </Exercise>
      <Exercise
        title="10. Count the join rows"
        hint="Group by the shared column B. For each B value, multiply the number of R rows by the number of S rows with that value."
        solution={
          <>
            <Rows
              head={["B", "rows in R", "rows in S", "R ⋈ S rows"]}
              rows={[
                ["p", 2, 2, 4],
                ["q", 1, 1, 1],
                ["r", 1, 0, 0],
                ["s", 0, 1, 0],
                ["total", "", "", 5],
              ]}
              hl={[5]}
            />
            <p>
              R ⋈ S = <strong>5</strong>. R ⟕ S adds R's unmatched row (4, r) with C = NULL: <strong>6</strong>. R ⟗ S also adds
              S's unmatched row (s, w) with A = NULL: <strong>7</strong>. Checked with NATURAL JOIN, NATURAL LEFT JOIN and NATURAL
              FULL JOIN on Postgres 18: 5, 6 and 7.
            </p>
          </>
        }
      >
        <p>
          R(A, B) = {"{"}(1, p), (2, p), (3, q), (4, r){"}"} and S(B, C) = {"{"}(p, x), (p, y), (q, z), (s, w){"}"}. How many rows do R
          ⋈ S, R ⟕ S and R ⟗ S have?
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (about 1 hour)">
        <p>
          The exercises above on paper, then run their SQL on your library schema. Optional extra: Gate Smashers DBMS (Hindi), by
          title, the relational algebra and tuple calculus lectures; GateOverflow's relational algebra past questions.
        </p>
      </Callout>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is relational algebra and why should a developer care?">
        <p>
          A small set of operations on tables (select, project, join, union, difference, …) whose results are again tables. The
          database translates SQL into a tree of these operations and the optimizer rearranges the tree, for example pushing a σ
          below a join so fewer rows are joined. EXPLAIN prints that tree.
        </p>
      </QA>
      <QA level="mid" q="How do you write 'for all' queries in SQL?">
        <p>
          SQL has no division. Use a double NOT EXISTS ("no required item is missing") or GROUP BY with HAVING count(DISTINCT x) =
          the number of required items. Example: members who borrowed every Silberschatz book returned Aarav both ways.
        </p>
      </QA>

      <Recap
        items={[
          <>A relation is a set of rows: no duplicates, no order. SQL tables are bags; DISTINCT makes them sets.</>,
          <>σ keeps rows (SQL WHERE), π keeps columns (SELECT DISTINCT), ρ renames (AS).</>,
          <>∪ ∩ − need union-compatible inputs; A ∩ B = A − (A − B).</>,
          <>A join is a product followed by a select. Natural join matches every shared column name; outer joins keep the unmatched rows.</>,
          <>÷ answers "for every"; in SQL, a double NOT EXISTS. TRC describes the answer; ∃ is EXISTS, ∀ is NOT EXISTS … NOT.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can write σ, π, ρ, ∪, ∩, −, × and the joins for a library question, and the SQL for each.</>,
          <>You can compute a division by hand with the three-step formula and write it in SQL with NOT EXISTS.</>,
          <>You can translate a TRC expression with ∃ and ∀ into SQL, and say why an expression is unsafe.</>,
          <>You can give the minimum and maximum row counts of a join, union, intersection and product.</>,
        ]}
      />
    </>
  );
}

export const DBMS_ALGEBRA: CoreLesson[] = [
  {
    id: "relational-algebra",
    title: "Relational algebra and calculus",
    module: "DB-1 · Modeling & normalization",
    step: "DB-1",
    tier: 1,
    lede: "The handful of operations under every SQL query: select, project, joins, set operations and division, plus tuple relational calculus, each run on the library.",
    Body: AlgebraBody,
  },
];
