import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Figure, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// DB-2: indexing. Every plan here is real PostgreSQL 18.4 output on a laptop
// (Apple M4, default settings, shared_buffers 128MB), on USERS_SQL's 1M-row
// table. Costs follow from the table; timings and hit/read counts vary by machine
// and by what is already cached. MySQL/InnoDB behaviour is described from the
// MySQL 8 reference manual, not run.

const USERS_SQL = `DROP TABLE IF EXISTS users CASCADE;   -- rerunning this script resets the lab
CREATE TABLE users (
  id         bigint      PRIMARY KEY,
  email      text        NOT NULL,
  name       text        NOT NULL,
  country    text        NOT NULL,
  city       text        NOT NULL,
  status     text        NOT NULL,
  created_at timestamptz NOT NULL
);

INSERT INTO users
SELECT i,
       'user' || i || '@mail.com',
       'User ' || i,
       (ARRAY['IN','IN','IN','IN','IN','IN','IN','IN',
              'US','US','US','US','UK','UK','DE','DE','BR','BR','JP','JP'])[i % 20 + 1],
       (ARRAY['Mumbai','Delhi','Bengaluru','Pune','Chennai','Hyderabad','Kolkata','Jaipur',
              'New York','Austin','Seattle','Chicago','London','Leeds','Berlin','Munich',
              'Rio','Recife','Tokyo','Osaka'])[i % 20 + 1],
       CASE WHEN i % 1000 = 0 THEN 'pending' ELSE 'active' END,
       timestamptz '2024-01-01 00:00+05:30' + i * interval '1 minute'
FROM generate_series(1, 1000000) AS i;

VACUUM ANALYZE users;   -- fill in statistics and the visibility map`;

const PLAN_NOTE = "Real PostgreSQL 18 output. Costs depend on the table; times and hit/read split depend on your machine and cache.";

/* ---------- a B+ tree, drawn level by level ---------- */

type Level = number[][]; // the nodes on one level, each node = its keys

/**
 * Draws a B+ tree: `t[0]` is the root level, the last level holds the leaves
 * (linked left to right). Node ids are "level-index", e.g. "1-0"; nodes in
 * `hot` are highlighted, nodes in `bad` drawn red (overflowing).
 */
export function BPlusTree({ t, hot = [], bad = [], label }: { t: Level[]; hot?: string[]; bad?: string[]; label: string }) {
  const W = 680;
  const GAP = 22;
  const H = 34;
  const ROW = 76;
  const width = (k: number[]) => Math.max(48, k.length * 30 + 18);
  const last = t.length - 1;
  const leaves = t[last];
  const total = leaves.reduce((s, k) => s + width(k), 0) + GAP * (leaves.length - 1);
  // x centre of every node: leaves spread evenly, each parent centred over its children
  const cx: number[][] = t.map(() => []);
  let x = (W - total) / 2;
  cx[last] = leaves.map((k) => {
    const c = x + width(k) / 2;
    x += width(k) + GAP;
    return c;
  });
  for (let L = last - 1; L >= 0; L--) {
    let child = 0;
    cx[L] = t[L].map((k) => {
      const first = child;
      child += k.length + 1;
      return (cx[L + 1][first] + cx[L + 1][child - 1]) / 2;
    });
  }
  const y = (L: number) => 10 + L * ROW;
  const tone = (id: string, L: number) => (bad.includes(id) ? "red" : hot.includes(id) ? "accent" : L === last ? "blue" : "plain");
  return (
    <Svg w={W} h={y(last) + H + 12} label={label}>
      {t.map((lvl, L) =>
        lvl.map((k, i) => {
          const w = width(k);
          const left = cx[L][i] - w / 2;
          const firstChild = lvl.slice(0, i).reduce((s, n) => s + n.length + 1, 0);
          return (
            <g key={`${L}-${i}`}>
              {L < last &&
                [...k, 0].map((_, j) => (
                  <Arrow key={j} from={[left + ((j + 0.5) * w) / (k.length + 1), y(L) + H]} to={[cx[L + 1][firstChild + j], y(L + 1) - 1]} />
                ))}
              <Box x={left} y={y(L)} w={w} h={H} tone={tone(`${L}-${i}`, L)} title={k.join("  ")} />
            </g>
          );
        }),
      )}
      {leaves.slice(1).map((k, i) => (
        <Arrow
          key={`link-${i}`}
          from={[cx[last][i] + width(leaves[i]) / 2, y(last) + H / 2]}
          to={[cx[last][i + 1] - width(k) / 2, y(last) + H / 2]}
          dashed
        />
      ))}
    </Svg>
  );
}

const INSERTS = `-- B+ tree, at most 3 keys per node
insert 10
insert 20
insert 30
insert 40     -- leaf overflows: first split
insert 50
insert 60     -- second leaf split
insert 70
insert 80     -- third leaf split; root is now full
insert 90
insert 100    -- leaf split pushes a 4th key into the root
search 60
range 35 .. 75`;

const DELETES = `-- same tree, plus 25 inserted into the first leaf
-- a non-root leaf keeps >= 2 keys; a non-root internal node >= 1 key
delete 40     -- leaf underflows; left sibling has a spare key: borrow
delete 60     -- leaf underflows; sibling has no spare: merge
delete 100    -- leaf merge empties the parent: merge internal nodes,
              -- the root loses its only key, and the tree shrinks`;

/* ---------- lesson 1: the B+ tree ---------- */

function BtreeBody() {
  return (
    <>
      <Scenario
        title="Login gets slow at a million users"
        cast={[
          ["users", "1,000,000 rows, 94 MB on disk, built with generate_series"],
          ["user777777@mail.com", "the user who is trying to log in: WHERE email = …"],
          ["page", "the unit Postgres reads and writes: 8 KB, about 83 users each"],
          ["users_email_idx", "the B+ tree we add on email"],
          ["ctid", "a row's physical address in Postgres: (page, slot)"],
        ]}
      >
        <p>
          Your app's login runs <code>SELECT * FROM users WHERE email = 'user777777@mail.com'</code> on every sign-in. At 1,000
          users nobody noticed. At a million, each login reads the entire table. This lesson builds that table, measures the
          slow version, adds an index, and opens the index up to see why it needs only 4 page reads instead of 11,992. Then you
          build a B+ tree by hand, split by split.
        </p>
      </Scenario>
      <Code id="setup" file="users.sql" code={USERS_SQL} note={<>Takes about 5 seconds. Save it as <code>users.sql</code>: <a href="#/dbms/explain">Reading EXPLAIN</a> and <a href="#/dbms/index-design">Designing indexes</a> start by rerunning it, so every lesson begins from the same table.</>} />
      <Code
        id="size"
        file="psql"
        code={`SHOW block_size;
SELECT pg_size_pretty(pg_relation_size('users')) AS table_size,
       relpages AS pages, reltuples::bigint AS rows
FROM pg_class WHERE relname = 'users';`}
        output={` block_size
------------
 8192

 table_size | pages |  rows
------------+-------+---------
 94 MB      | 11992 | 1000000`}
      />

      <h2>Without an index: read every page</h2>
      <p>
        A database never reads one row from disk; it reads the whole <strong>page</strong> (block) that holds it. Postgres
        pages are 8 KB; our table is 11,992 of them. With no index, the only way to find one email is a{" "}
        <strong>sequential scan</strong>: read every page, test every row.
      </p>
      <p>
        To see what the database did, put <code>EXPLAIN (ANALYZE, BUFFERS)</code> in front of the query. It runs the query and,
        instead of the rows, prints the <em>plan</em>: how the rows were found, how long it took, and how many pages it touched. For
        now read just three lines: the first (the kind of scan), <code>Rows Removed by Filter</code> (rows read and thrown away), and{" "}
        <code>Buffers</code> (pages touched; <code>hit</code> = already in Postgres's memory, <code>read</code> = fetched from the operating system or the disk). The{" "}
        <a href="#/dbms/explain">Reading EXPLAIN</a> lesson explains every other number.
      </p>
      <Code
        id="seq"
        file="psql"
        code={`SET max_parallel_workers_per_gather = 0;   -- one process, so the plan is easy to read
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM users WHERE email = 'user777777@mail.com';
RESET max_parallel_workers_per_gather;`}
        output={`SET
                                               QUERY PLAN
---------------------------------------------------------------------------------------------------------
 Seq Scan on users  (cost=0.00..24492.00 rows=1 width=63) (actual time=27.750..34.632 rows=1.00 loops=1)
   Filter: (email = 'user777777@mail.com'::text)
   Rows Removed by Filter: 999999
   Buffers: shared hit=11992
 Planning:
   Buffers: shared hit=49
 Planning Time: 0.102 ms
 Execution Time: 36.442 ms

RESET`}
        note={<>{PLAN_NOTE} 35 ms looks fine only because all 94 MB happened to be in memory (<code>hit</code>). From a cold disk the same 11,992 page reads take far longer, and every login pays it.</>}
      />
      <p>
        <code>Rows Removed by Filter: 999999</code> and <code>Buffers: shared hit=11992</code> say it all: a million rows tested,
        every page touched, to return one row. Now add the index:
      </p>
      <Code
        id="idx"
        file="psql"
        code={`CREATE INDEX users_email_idx ON users (email);    -- took 3.6 s here
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM users WHERE email = 'user777777@mail.com';`}
        output={`                                                        QUERY PLAN
---------------------------------------------------------------------------------------------------------------------------
 Index Scan using users_email_idx on users  (cost=0.42..8.44 rows=1 width=63) (actual time=0.035..0.035 rows=1.00 loops=1)
   Index Cond: (email = 'user777777@mail.com'::text)
   Index Searches: 1
   Buffers: shared hit=1 read=3
 Planning:
   Buffers: shared hit=18 read=1
 Planning Time: 0.124 ms
 Execution Time: 0.043 ms`}
        note={<>{PLAN_NOTE} 36 ms → 0.04 ms, and 11,992 pages → 4.</>}
      />
      <Flow
        caption={<>Same query, two paths. The index turns "test a million rows" into "walk down a tree of 3 pages, then fetch 1 table page".</>}
        chart={`flowchart LR
  Q["WHERE email =<br/>'user777777@mail.com'"] --> D{"index on email?"}
  D -- "no" --> S["Seq Scan<br/>read 11,992 pages<br/>test 1,000,000 rows"]
  D -- "yes" --> R["root page"]
  R --> I["internal page"]
  I --> L["leaf page<br/>email → ctid (9313,79)"]
  L --> H["heap page 9313<br/>the row"]`}
      />

      <h2>What is inside the index</h2>
      <p>
        An index is a separate structure, kept sorted by the indexed column, whose entries say "this value lives at this
        address". In Postgres the address is the row's <strong>ctid</strong>: (page number, slot in the page).
      </p>
      <Code
        id="ctid"
        file="psql"
        code={`SELECT ctid, id, email FROM users WHERE id IN (1, 2, 777777) ORDER BY id;`}
        output={`   ctid    |   id   |        email
-----------+--------+---------------------
 (0,1)     |      1 | user1@mail.com
 (0,2)     |      2 | user2@mail.com
 (9313,79) | 777777 | user777777@mail.com`}
      />
      <p>
        Opened up, our email index has <strong>3 levels</strong>: 1 root page, 32 internal pages and 4,927 leaf pages, each leaf
        holding about 204 (email, ctid) entries. The figure shows that shape.
      </p>
      <Deep title="See the levels yourself with pageinspect (needs superuser)">
      <p>
        Postgres ships an extension, <code>pageinspect</code>, that reads index pages directly. It shows our email index has{" "}
        <strong>3 levels</strong> (level numbers count up from the leaves, so the root is level 2):
      </p>
      <Code
        id="pi"
        file="psql"
        code={`CREATE EXTENSION pageinspect;
SELECT level FROM bt_metap('users_email_idx');

SELECT CASE s.type WHEN 'r' THEN 'root' WHEN 'i' THEN 'internal' ELSE 'leaf' END AS kind,
       s.btpo_level AS level, count(*) AS pages, round(avg(s.live_items)) AS avg_entries
FROM generate_series(1, pg_relation_size('users_email_idx') / 8192 - 1) AS blk,
     LATERAL bt_page_stats('users_email_idx', blk::int) AS s
GROUP BY 1, 2 ORDER BY 2 DESC;`}
        output={` level
-------
     2

   kind   | level | pages | avg_entries
----------+-------+-------+-------------
 root     |     2 |     1 |          32
 internal |     1 |    32 |         155
 leaf     |     0 |  4927 |         204`}
        note="Block 0 is a metadata page, so the scan starts at block 1. Running the same query on users_pkey (bigint keys) gives 1 root, 10 internal pages of ~274 entries, 2,733 leaves of ~367."
      />
        <p>
          <code>CREATE EXTENSION</code> needs superuser rights, which a shared or managed database may not give you. If you are
          only reading, the output above is real; use it to follow the rest of the lesson and to tick the Done-when items.
        </p>
      </Deep>
      <Figure caption={<>The real shape of <code>users_email_idx</code>. Looking up user777777 reads the root, one internal page and one leaf (3 index pages), then heap page 9313: the 4 buffers in the plan. Leaves are linked to their neighbours.</>}>
        <Svg w={680} h={330} label="Three-level B+ tree of the email index pointing into the heap">
          <Box x={230} y={10} w={220} h={44} tone="accent" label="ROOT · 1 PAGE" title="32 separator keys" />
          <Arrow from={[300, 54]} to={[135, 96]} />
          <Arrow from={[340, 54]} to={[340, 96]} tone="accent" head="accent" />
          <Arrow from={[380, 54]} to={[545, 96]} />
          <Box x={60} y={96} w={150} h={44} label="INTERNAL" title="page 1 of 32" />
          <Box x={265} y={96} w={150} h={44} tone="accent" label="INTERNAL" title="~155 keys each" />
          <Box x={470} y={96} w={150} h={44} label="INTERNAL" title="page 32 of 32" />
          <Arrow from={[135, 140]} to={[82, 184]} />
          <Arrow from={[340, 140]} to={[417, 184]} tone="accent" head="accent" />
          <Arrow from={[545, 140]} to={[597, 184]} />
          <Box x={20} y={184} w={125} h={50} tone="blue" label="LEAF 1" sub={["user1@ user10@ …"]} />
          <Box x={175} y={184} w={125} h={50} tone="blue" label="LEAF" sub={["…"]} />
          <Box x={330} y={184} w={175} h={50} tone="accent" label="LEAF" sub={["user777777@ → (9313,79)"]} />
          <Box x={535} y={184} w={125} h={50} tone="blue" label="LEAF 4927" sub={["… user999999@"]} />
          <Arrow from={[145, 209]} to={[175, 209]} dashed />
          <Arrow from={[300, 209]} to={[330, 209]} dashed />
          <Arrow from={[505, 209]} to={[535, 209]} dashed />
          <Arrow from={[417, 234]} to={[417, 276]} tone="accent" head="accent" label="ctid" labelAt={[440, 258]} />
          <Box x={20} y={276} w={640} h={44} tone="green" label="HEAP · USERS TABLE · 11,992 PAGES × 8 KB" title="page 9313, slot 79: id 777777, user777777@mail.com, …" />
          <T x={20} y={258} kind="sm" anchor="start">4,927 leaves × ~204 (email, ctid) entries ≈ 1,000,000</T>
        </Svg>
      </Figure>
      <Callout kind="analogy" title="A phone book with tabs">
        <p>
          The root is the tab strip on the side of a phone book (A–C, D–F…), internal pages are the page headers ("Mehta –
          Menon"), leaves are the lines with names and numbers. Nobody reads a phone book cover to cover to find "Mehta".
        </p>
      </Callout>

      <h2>Why a B+ tree, and not a BST or a hash table?</h2>
      <p>
        The cost that matters on disk is the number of <strong>pages</strong> you read, not the number of comparisons. Every
        node you visit is potentially one random page read. So the winning structure is the one with the fewest levels:
      </p>
      <Table
        head={["Structure", "Children per node", "Levels for 100M keys", "Range scan / ORDER BY", "Verdict"]}
        rows={[
          ["Binary search tree", "2", "~27 (log₂ 10⁸)", "in-order walk, page hops", "27 random reads per lookup: too deep"],
          ["B-tree (data in every node)", "lower, rows take space in internal nodes", "4–5", "awkward: must climb back up", "good, but B+ is better"],
          ["B+ tree", "hundreds (274 for our bigint index)", "4", "✓ walk the linked leaves", "the default in every relational DB"],
          ["Hash index", "—", "1 bucket lookup", "✗ no order at all", "equality only"],
        ]}
      />
      <Points>
        <li>
          <strong>Fanout in the hundreds.</strong> A page is 8 KB and an internal entry is a key plus a child pointer, so one page
          points to hundreds of children. Our bigint primary key: 367 keys per leaf, 274 children per internal page.
        </li>
        <li>
          <strong>3–4 levels for 100M rows.</strong> 100M / 367 ≈ 272,480 leaves; / 274 ≈ 995 internal pages; / 274 ≈ 4 pages;
          then 1 root. Four levels. All the internal levels together are 1 + 4 + 995 ≈ 1,000 pages (8 MB), which stay in memory,
          so a lookup costs 1 leaf read + 1 heap read. (Extrapolated from the fanout measured with pageinspect above.)
        </li>
        <li>
          <strong>Linked leaves.</strong> All rows (pointers) live in the leaves, in key order, chained left to right. A range
          query (<code>BETWEEN</code>, <code>&gt;</code>, <code>ORDER BY … LIMIT</code>) descends once and then just walks
          sideways.
        </li>
        <li>
          <strong>Hash can't do order.</strong> Hashing scatters neighbours: <code>user1@</code> and <code>user2@</code> land in
          unrelated buckets. Great for <code>=</code>, useless for ranges, sorting and prefix searches.
        </li>
      </Points>
      <p>
        Exams turn this into arithmetic: given a block size and the sizes of a key and a pointer, how many children fit in a
        node, and how tall is the tree? Those numericals, and the textbook names for index types (dense, sparse, primary,
        secondary), are worked in <a href="#/dbms/index-numericals">File organisation and index numericals</a>.
      </p>

      <h2>Build one by hand: inserts and splits</h2>
      <p>
        The rules, for a tree whose nodes hold at most 3 keys (order 4, the setting the roadmap asks for):
      </p>
      <Points>
        <li>Insert into the correct leaf, keeping it sorted.</li>
        <li>
          <strong>Leaf overflow</strong> (4 keys): split into 2 + 2 and <em>copy</em> the right half's first key up into the
          parent. The key stays in the leaf too, because leaves must hold every key.
        </li>
        <li>
          <strong>Internal overflow</strong> (4 keys): keep 2 on the left, <em>move</em> the 3rd key up, keep 1 on the right. An
          internal key is only a signpost, so it is not kept below.
        </li>
        <li>If the root splits, a new root appears on top: the tree grows at the top, which keeps every leaf at the same depth.</li>
      </Points>
      <Stepper code="ins" after={<Code id="ins" file="bplus.txt" code={INSERTS} />}>
        <Step line="2-4" caption={<>Insert 10, 20, 30. The tree is a single node that is both root and leaf. It is now full (3 keys).</>}>
          <BPlusTree t={[[[10, 20, 30]]]} hot={["0-0"]} label="one leaf: 10 20 30" />
        </Step>
        <Step line={5} caption={<>Insert 40: the leaf would hold 10 20 30 40, one too many. Split 2 + 2 into <b>10 20</b> and <b>30 40</b>, and copy 30 up into a new root. 30 still sits in its leaf.</>}>
          <BPlusTree t={[[[30]], [[10, 20], [30, 40]]]} hot={["0-0", "1-1"]} label="root 30, leaves 10 20 and 30 40" />
        </Step>
        <Step line="6-7" caption={<>50 goes right of 30: leaf 30 40 50. Then 60 overflows it: split into 30 40 and <b>50 60</b>, copy 50 up. Root: 30 50.</>}>
          <BPlusTree t={[[[30, 50]], [[10, 20], [30, 40], [50, 60]]]} hot={["0-0", "1-2"]} label="root 30 50, three leaves" />
        </Step>
        <Step line="8-9" caption={<>70 fills leaf 50 60 70; 80 splits it into 50 60 and <b>70 80</b>, copy 70 up. The root now holds 3 keys: full.</>}>
          <BPlusTree t={[[[30, 50, 70]], [[10, 20], [30, 40], [50, 60], [70, 80]]]} hot={["0-0", "1-3"]} label="root 30 50 70, four leaves" />
        </Step>
        <Step line={10} caption={<>90 goes into the last leaf: 70 80 90. No split.</>}>
          <BPlusTree t={[[[30, 50, 70]], [[10, 20], [30, 40], [50, 60], [70, 80, 90]]]} hot={["1-3"]} label="last leaf 70 80 90" />
        </Step>
        <Step line={11} caption={<>100 overflows the last leaf: split into 70 80 and <b>90 100</b>, copy 90 up. Now the <em>root</em> holds 30 50 70 90: overflow (red).</>}>
          <BPlusTree t={[[[30, 50, 70, 90]], [[10, 20], [30, 40], [50, 60], [70, 80], [90, 100]]]} bad={["0-0"]} hot={["1-4"]} label="root overflows with 4 keys" />
        </Step>
        <Step line={11} caption={<>Split the root: keep <b>30 50</b> on the left, <em>move</em> 70 up into a brand-new root, keep <b>90</b> on the right. The tree is now 3 levels tall, and every leaf is still at the same depth.</>}>
          <BPlusTree t={[[[70]], [[30, 50], [90]], [[10, 20], [30, 40], [50, 60], [70, 80], [90, 100]]]} hot={["0-0", "1-0", "1-1"]} label="three levels: root 70" />
        </Step>
        <Step line={12} caption={<>Search 60: at the root, 60 &lt; 70 → go left. At 30 50, 60 ≥ 50 → third child. Leaf 50 60: found. 3 node reads, one per level.</>}>
          <BPlusTree t={[[[70]], [[30, 50], [90]], [[10, 20], [30, 40], [50, 60], [70, 80], [90, 100]]]} hot={["0-0", "1-0", "2-2"]} label="search path for 60" />
        </Step>
        <Step line={13} caption={<>Range 35..75: descend once to where 35 would be (leaf 30 40), then follow the leaf links: 40, 50, 60, 70, and stop at 80. No climbing back up: this is what the linked leaves are for.</>}>
          <BPlusTree t={[[[70]], [[30, 50], [90]], [[10, 20], [30, 40], [50, 60], [70, 80], [90, 100]]]} hot={["2-1", "2-2", "2-3"]} label="range scan across three leaves" />
        </Step>
      </Stepper>
      <Callout kind="warn" title="Conventions differ; the idea doesn't">
        <p>
          When a full node has an even number of keys there are two middle keys, and books, Gate Smashers and visualizers don't
          all pick the same one (some move 50 up instead of 70 above). Some define "order" as max children, others as max keys.
          Both choices give a valid B+ tree. In an exam, state your rule in one line and apply it consistently.
        </p>
      </Callout>
      <Callout kind="modern" title="What real engines add">
        <p>
          Postgres splits leaves to leave room on both sides (or packs the rightmost page when keys arrive in increasing order),
          stores duplicate keys once with a list of ctids (deduplication, Postgres 13+), and truncates separator keys in internal
          pages to the shortest prefix that still separates. Same tree, more entries per page, fewer levels.
        </p>
      </Callout>

      <h2>Deleting: borrow or merge</h2>
      <p>
        Deletion is insertion run backwards. A node must stay at least half full, so with at most 3 keys per node: a leaf
        (other than the root) must keep at least <strong>2 keys</strong>, and an internal node at least <strong>1 key</strong>{" "}
        (2 children). Taking a key out of a leaf that has a spare is easy. When the leaf drops below the minimum (an{" "}
        <strong>underflow</strong>), there are two fixes:
      </p>
      <Points>
        <li>
          <strong>Borrow</strong> from a sibling (a neighbouring node with the same parent) that has a key to spare, and update
          the separator key in the parent.
        </li>
        <li>
          <strong>Merge</strong> with a sibling when neither has a spare, and delete the separator from the parent. The parent
          loses a key, so it may underflow in turn: the same two fixes repeat one level up.
        </li>
      </Points>
      <p>Start from the tree the inserts built, plus one more key (25) in the first leaf:</p>
      <Stepper code="del" after={<Code id="del" file="bplus_delete.txt" code={DELETES} />}>
        <Step line="1-2" caption={<>The starting tree. Leaf 10 20 25 has 3 keys, one more than the minimum of 2. The other leaves have exactly 2.</>}>
          <BPlusTree t={[[[70]], [[30, 50], [90]], [[10, 20, 25], [30, 40], [50, 60], [70, 80], [90, 100]]]} hot={["2-0"]} label="root 70, internal 30 50 and 90, first leaf 10 20 25" />
        </Step>
        <Step line={3} caption={<>Delete 40: leaf 30 40 becomes <b>30</b>, one key, below the minimum (red).</>}>
          <BPlusTree t={[[[70]], [[30, 50], [90]], [[10, 20, 25], [30], [50, 60], [70, 80], [90, 100]]]} bad={["2-1"]} label="leaf 30 underflows" />
        </Step>
        <Step line={3} caption={<><b>Borrow.</b> Its left sibling 10 20 25 has a spare key, so 25 moves over: leaves <b>10 20</b> and <b>25 30</b>. The separator in the parent must still point at the right leaf's first key, so 30 becomes <b>25</b>.</>}>
          <BPlusTree t={[[[70]], [[25, 50], [90]], [[10, 20], [25, 30], [50, 60], [70, 80], [90, 100]]]} hot={["1-0", "2-0", "2-1"]} label="after borrowing 25: internal 25 50" />
        </Step>
        <Step line={4} caption={<>Delete 60: leaf 50 60 becomes <b>50</b>, an underflow. Its only sibling under the same parent is 25 30, which has just 2 keys: nothing to spare. (70 80 is next door, but has a different parent, so it is not a sibling.)</>}>
          <BPlusTree t={[[[70]], [[25, 50], [90]], [[10, 20], [25, 30], [50], [70, 80], [90, 100]]]} bad={["2-2"]} label="leaf 50 underflows" />
        </Step>
        <Step line={4} caption={<><b>Merge.</b> Join 25 30 and 50 into one leaf <b>25 30 50</b> (3 keys fit). The separator between them, 50, is removed from the parent, which becomes <b>25</b>: 1 key, still legal.</>}>
          <BPlusTree t={[[[70]], [[25], [90]], [[10, 20], [25, 30, 50], [70, 80], [90, 100]]]} hot={["1-0", "2-1"]} label="after merging: internal 25" />
        </Step>
        <Step line={5} caption={<>Delete 100: leaf 90 100 becomes 90 and underflows; its sibling 70 80 has no spare, so merge into <b>70 80 90</b> and remove separator 90 from the parent. Now that internal node has <b>0 keys</b> and one child: it underflows too.</>}>
          <BPlusTree t={[[[70]], [[25], []], [[10, 20], [25, 30, 50], [70, 80, 90]]]} bad={["1-1"]} hot={["2-2"]} label="internal node left with no keys" />
        </Step>
        <Step line="5-6" caption={<><b>Merge one level up.</b> Its sibling 25 has no spare key either. Merge the two internal nodes, pulling the separator 70 <em>down</em> from the root: 25 + 70 gives <b>25 70</b>. The root is left with no keys, so it is removed and the merged node becomes the new root. The tree shrinks from 3 levels to 2, at the top, so every leaf stays at the same depth.</>}>
          <BPlusTree t={[[[25, 70]], [[10, 20], [25, 30, 50], [70, 80, 90]]]} hot={["0-0"]} label="two levels: root 25 70" />
        </Step>
      </Stepper>
      <Callout kind="tip" title="Leaf vs internal, again">
        <p>
          A leaf merge or borrow just moves keys and fixes the separator. An internal merge pulls the separator <em>down</em> from
          the parent (the mirror image of an internal split, which pushed it up). Real engines are lazier: Postgres deletes
          entries and leaves half-empty pages in place, and only removes a page once it is completely empty (VACUUM does that).
        </p>
      </Callout>

      <h2>Where the rows live: heap (Postgres) vs clustered (InnoDB)</h2>
      <p>
        So far the index points into a separate table. That is one of two designs, and interviewers love the difference.
      </p>
      <Compare>
        <Side title="Postgres: heap + indexes">
          <Points>
            <li>Rows sit in the heap in roughly insertion order, not sorted by anything.</li>
            <li>Every index, the primary key included, is a separate B+ tree whose leaves hold (key, ctid).</li>
            <li>A lookup: index descent → ctid → one heap page.</li>
            <li>Updating a row writes a new version at a new ctid, so indexes may need new entries (unless the update is "HOT", a same-page optimisation).</li>
          </Points>
        </Side>
        <Side title="InnoDB: clustered index (per the MySQL 8 manual)">
          <Points>
            <li>The table <em>is</em> a B+ tree on the primary key: leaf pages hold the full rows, in PK order.</li>
            <li>A secondary index's leaf entries hold the <strong>primary key value</strong>, not a physical address.</li>
            <li>A lookup by email: email index → PK value → descend the clustered index → row. Two descents.</li>
            <li>No PK? InnoDB uses the first UNIQUE NOT NULL index, else a hidden 6-byte row id.</li>
          </Points>
        </Side>
      </Compare>
      <p>Postgres shows the "row moves on update" part directly: watch user 2's address change.</p>
      <Code
        id="move"
        file="psql"
        code={`BEGIN;
UPDATE users SET name = 'Renamed' WHERE id = 2;
SELECT ctid, id, name FROM users WHERE id = 2;
ROLLBACK;`}
        output={`    ctid    | id |  name
------------+----+---------
 (11991,29) |  2 | Renamed`}
        note="Before the update user 2 was at (0,2). Page 0 had no free space, so the new version went to the last page."
      />
      <Flow
        caption={<>Looking up a user by email in each engine. InnoDB's secondary lookup costs a second tree descent, but range scans on the primary key read rows already stored together.</>}
        chart={`flowchart LR
  subgraph PG ["Postgres"]
    P1["users_email_idx<br/>3 levels"] -- "ctid (9313,79)" --> P2["heap page 9313"]
  end
  subgraph INNO ["InnoDB"]
    M1["email index<br/>secondary"] -- "PK = 777777" --> M2["clustered index<br/>on id, 3-4 levels"]
    M2 --> M3["leaf page holding<br/>the full row"]
  end`}
      />
      <Table
        head={["", "Postgres heap", "InnoDB clustered"]}
        rows={[
          ["Rows stored in", "insertion order (heap)", "primary-key order (B+ tree leaves)"],
          ["Secondary index points to", "ctid (physical)", "primary key (logical)"],
          ["PK range scan", "index + scattered heap pages", "✓ rows already adjacent"],
          ["Secondary lookup", "1 descent + 1 heap page", "2 descents"],
          ["Long / random PK", "only that index suffers", <>every secondary index stores it; random inserts split pages (<a href="#/dbms/index-design">designing indexes</a>)</>],
          ["Make data clustered", "CLUSTER users USING … (one-off, not maintained)", "always, by PK"],
        ]}
      />

      <h2>Hash indexes, briefly</h2>
      <Code
        id="hash"
        file="psql"
        code={`CREATE INDEX users_name_hash ON users USING hash (name);
EXPLAIN SELECT * FROM users WHERE name = 'User 42';
EXPLAIN SELECT * FROM users WHERE name > 'User 99999';
DROP INDEX users_name_hash;`}
        output={`CREATE INDEX
                                  QUERY PLAN
------------------------------------------------------------------------------
 Index Scan using users_name_hash on users  (cost=0.00..8.02 rows=1 width=63)
   Index Cond: (name = 'User 42'::text)

                                QUERY PLAN
--------------------------------------------------------------------------
 Gather  (cost=1000.00..18210.33 rows=100 width=63)
   Workers Planned: 2
   ->  Parallel Seq Scan on users  (cost=0.00..17200.33 rows=42 width=63)
         Filter: (name > 'User 99999'::text)

DROP INDEX`}
        note="Equality uses the hash index; a range can't, so Postgres falls back to scanning the table. Drop it so it doesn't change later plans."
      />
      <p>
        Hash indexes are crash-safe since Postgres 10, but a B+ tree does equality almost as fast <em>and</em> ranges, sorting
        and uniqueness, so B+ tree is the default and hash is a niche choice (very long keys compared only by equality).
        InnoDB only builds B+ tree indexes (ask for <code>USING HASH</code> and you silently get a B-tree); it keeps an internal
        "adaptive hash index" that it builds on its own for hot lookups (per the MySQL 8 manual).
      </p>

      <h2>Predict the answer</h2>
      <Trap n={1} title="How many levels?" tag="numerical" q={<>A B+ tree has 200 keys per leaf and 200 children per internal node. How many levels for 8 million keys?</>}>
        <p>
          Leaves: 8,000,000 / 200 = 40,000. Next level: 40,000 / 200 = 200 pages. Next: 200 / 200 = 1 root. So <strong>3 levels</strong>{" "}
          (root, one internal level, leaves). A BST would need log₂ 8M ≈ 23.
        </p>
      </Trap>
      <Trap n={2} title="Keep inserting" tag="B+ tree" q={<>Continue the tree above (root 70; internal 30 50 and 90): insert 110, then 120. What changes?</>}>
        <p>
          110 joins leaf 90 100 → 90 100 110. 120 overflows it: split into 90 100 and <strong>110 120</strong>, copy 110 up into
          the internal node, which becomes <strong>90 110</strong>. No more splits; the root stays 70.
        </p>
      </Trap>
      <Trap n={3} title="Index on a 10-row table" tag="planner" q={<>You add an index to a 10-row lookup table and query it by its indexed column. Will Postgres use the index?</>}>
        <p>
          Usually not. The whole table is one page; reading that page is cheaper than reading an index page <em>and</em> the table
          page. Indexes pay off when they let you skip pages.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="How does a database index work?">
        <p>
          <strong>Definition:</strong> a separate, sorted structure mapping column values to row locations.{" "}
          <strong>Mechanism:</strong> a B+ tree: descend root → internal → leaf (one page per level), the leaf gives the row's
          address (ctid in Postgres, PK in InnoDB). <strong>Trade-off:</strong> reads get dramatically cheaper; every insert,
          update and delete must also update every index, and indexes take disk and memory. <strong>Example:</strong> login by
          email on 1M users: 11,992 pages read without an index, 4 with one, 36 ms → 0.04 ms.
        </p>
      </QA>
      <QA level="mid" q="Why do databases use B+ trees rather than binary search trees or hash tables?">
        <p>
          Disk and memory move whole pages, so the cost is pages touched. A B+ node fills an 8 KB page and has hundreds of
          children, so 100M keys fit in 4 levels (a BST needs ~27), and the top levels stay cached. Rows live only in leaves, which
          are linked, so range scans and ORDER BY walk sideways. Hash gives O(1) equality but no order, ranges or prefix matching.
          Real example: Postgres's bigint primary key on our table holds 367 keys per leaf and needs 3 levels for 1M rows.
        </p>
      </QA>
      <QA level="mid" q="Clustered vs non-clustered index?">
        <p>
          A clustered index stores the rows themselves in index order (InnoDB's primary key; at most one per table). A
          non-clustered (secondary) index stores keys plus a pointer: a ctid in Postgres, the PK value in InnoDB, so an InnoDB
          secondary lookup does two descents. Postgres has no maintained clustered index: everything is a heap plus secondary
          indexes, and <code>CLUSTER</code> only sorts once. Trade-off: clustering makes PK ranges cheap and makes random PK
          inserts expensive.
        </p>
      </QA>
      <QA level="adv" q="B-tree vs B+ tree?">
        <p>
          A B-tree stores records (or pointers) in internal nodes too; a B+ tree keeps them only in leaves and links the leaves.
          So B+ internal nodes hold only keys and child pointers, giving higher fanout and a shallower tree, every lookup ends at
          the same depth, and range scans never climb back up. When databases say "B-tree index" they almost always mean a B+
          tree (Postgres's nbtree is a B+ tree variant, Lehman–Yao, with right-links for concurrency).
        </p>
      </QA>

      <h2>Try it yourself</h2>
      <Exercise
        title="Build a tree from scratch"
        hint={<>Same rules as the stepper: at most 3 keys per node; a full leaf splits 2 + 2 and copies the right half's first key up.</>}
        solution={
          <>
            <p>
              8, 3, 12 fill one leaf: 3 8 12. Inserting 5 makes 3 5 8 12: split into <b>3 5</b> and <b>8 12</b>, copy 8 up as the
              root. 9 goes right: 8 9 12. 1 goes left: 1 3 5. 15 overflows the right leaf (8 9 12 15): split into 8 9 and 12 15,
              copy 12 up. Root <b>8 12</b>.
            </p>
            <BPlusTree t={[[[8, 12]], [[1, 3, 5], [8, 9], [12, 15]]]} hot={["0-0"]} label="root 8 12, leaves 1 3 5, 8 9, 12 15" />
          </>
        }
      >
        <p>Insert 8, 3, 12, 5, 9, 1, 15 in that order into an empty B+ tree with at most 3 keys per node. Draw the final tree.</p>
      </Exercise>
      <Exercise
        title="Delete from the first leaf"
        hint={<>The first leaf has no left sibling. Check whether the right sibling can lend.</>}
        solution={
          <>
            <p>
              Leaf 10 20 becomes 20: underflow. Its only sibling, 30 40, has exactly 2 keys, so it can't lend. Merge into{" "}
              <b>20 30 40</b> and remove separator 30 from the parent, which becomes <b>50</b> (1 key, legal). The root stays 70.
            </p>
            <BPlusTree t={[[[70]], [[50], [90]], [[20, 30, 40], [50, 60], [70, 80], [90, 100]]]} hot={["1-0", "2-0"]} label="after deleting 10" />
          </>
        }
      >
        <p>
          Take the tree at the end of the insert stepper (root 70; internal nodes 30 50 and 90; leaves 10 20, 30 40, 50 60, 70
          80, 90 100). Delete 10, with the same minimums as the delete stepper. Draw the result.
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (about 4 hours)">
        <p>
          First the two trees above, then insert 10, 20, … 100 by hand on paper and check every step against the insert stepper.
          Finally run the lab above on your laptop and record your before/after numbers.
        </p>
        <p>
          Optional extras: the{" "}
          <a href="https://www.cs.usfca.edu/~galles/visualization/BPlusTree.html">USFCA B+ tree visualizer</a> (max degree 4 = at
          most 3 keys) to replay your inserts; Use The Index, Luke, chapter 1 "Anatomy of an Index"; Gate Smashers DBMS (Hindi), the
          B tree and B+ tree insertion and deletion lectures (by title).
        </p>
      </Callout>

      <Recap
        items={[
          <>Databases read 8 KB pages. A full scan of our 1M users reads 11,992 of them; an index lookup reads 4.</>,
          <>B+ tree: fanout in the hundreds → 3–4 levels for 100M rows; rows only in linked leaves → cheap ranges.</>,
          <>Leaf split copies the separator up; internal split moves it up; the tree grows at the root.</>,
          <>Postgres: heap + every index points by ctid. InnoDB: the table is the PK B+ tree, secondaries store the PK.</>,
          <>Hash index: equality only. B+ tree is the default for a reason.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You built the 1M-row users table and measured the email lookup with and without the index (pages and time).</>,
          <>You can insert 10…100 into a B+ tree with at most 3 keys per node by hand, showing every split, and match the insert stepper and the two exercises above.</>,
          <>You can explain why a B+ tree beats a BST and a hash index: 8 KB pages, fanout in the hundreds, 3–4 levels for 100M rows, linked leaves.</>,
          <>You can explain heap (Postgres, ctid) vs clustered (InnoDB, PK in secondaries) storage and what each costs.</>,
        ]}
      />
    </>
  );
}

/* ---------- lesson 2: file organisation and index numericals ---------- */

const CALC_HEAD = ["quantity", "formula", "value"];

function IndexNumericalsBody() {
  return (
    <>
      <Scenario
        title="The users table, on paper"
        cast={[
          ["record", "one row of users: 200 bytes in this lesson's paper version"],
          ["block", "the unit the disk reads: 4,096 bytes here (Postgres uses 8,192)"],
          ["blocking factor (bfr)", "how many records fit in one block"],
          ["index entry", "a (key, block pointer) pair: 16 bytes for id, 40 bytes for email"],
          ["block access", "one block read from disk: the cost every exam question counts"],
        ]}
      >
        <p>
          In <a href="#/dbms/btree">the B+ tree lesson</a> you measured a real index: 11,992 pages read without it, 4 with it.
          Exams ask you to predict numbers like that with a pencil. Given the record size, the block size and the size of a key
          and a pointer, how many blocks does the file take, and how many block reads does a search cost with and without an
          index?
        </p>
        <p>
          The method is always the same few divisions. This lesson works them on a paper version of the users table, then gives
          you two problem sets with fresh numbers.
        </p>
      </Scenario>

      <h2>Records into blocks</h2>
      <p>
        The disk reads whole <strong>blocks</strong>, never single records, so the first question is how many records fit in a
        block. That number is the <strong>blocking factor</strong>:
      </p>
      <Points>
        <li>
          <strong>bfr = ⌊B / R⌋</strong> records per block, where B is the block size and R the record size. ⌊ ⌋ means round
          down: half a record doesn't fit. This assumes <em>unspanned</em> records (a record never crosses a block boundary),
          which is what exams mean unless they say "spanned".
        </li>
        <li>
          <strong>b = ⌈r / bfr⌉</strong> blocks for r records. ⌈ ⌉ means round up: a part-full last block still takes a whole
          block.
        </li>
      </Points>
      <p>
        Our paper users table: r = 1,000,000 records of R = 200 bytes, block B = 4,096 bytes. bfr = ⌊4096 / 200⌋ = 20 (20 × 200
        = 4,000 bytes; the last 96 bytes of each block are wasted). b = ⌈1,000,000 / 20⌉ = 50,000 blocks.
      </p>
      <Rows
        title="the file on disk, sorted by id"
        head={["block", "records in it", "first id (the block's anchor)"]}
        rows={[
          [0, "ids 1 … 20", 1],
          [1, "ids 21 … 40", 21],
          [2, "ids 41 … 60", 41],
          ["…", "…", "…"],
          ["49,999", "ids 999,981 … 1,000,000", "999,981"],
        ]}
        note="20 records per block, 50,000 blocks."
      />

      <h2>Searching with no index</h2>
      <Table
        head={["File", "Search for", "Block accesses", "Here (b = 50,000)"]}
        rows={[
          ["Unsorted (heap)", "a unique key", "b / 2 on average (stop when found), b worst", "25,000 avg, 50,000 worst"],
          ["Unsorted (heap)", "a non-key value, or a missing key", "b: you must read to the end", "50,000"],
          ["Sorted on the search field", "any value", "⌈log₂ b⌉ (binary search on blocks)", "⌈log₂ 50,000⌉ = 16"],
        ]}
      />
      <p>
        2¹⁵ = 32,768 is less than 50,000 and 2¹⁶ = 65,536 is more, so binary search needs 16 block reads. Sorting helps only the
        one field the file is sorted on; for every other field, we need an index.
      </p>

      <h2>Index types, made precise</h2>
      <p>
        An index is a second, smaller file of <strong>entries</strong>, each a (key value, block pointer) pair, kept sorted by
        key. Two words describe how many entries it has:
      </p>
      <Points>
        <li>
          <strong>Dense:</strong> one entry for every record in the data file. (Some textbooks, like Silberschatz, say "for every
          search-key value"; the difference only shows when values repeat.)
        </li>
        <li>
          <strong>Sparse:</strong> fewer entries than records, usually one per data block, pointing at the block's first
          record (its <strong>anchor</strong>). It only works if the data file is sorted on that key: to find id 37, take the
          last entry ≤ 37 (id 21, block 1) and read that block.
        </li>
      </Points>
      <Rows
        title="sparse index on id: one entry per block"
        head={["key (anchor id)", "points to block"]}
        rows={[[1, 0], [21, 1], [41, 2], ["…", "…"], ["999,981", "49,999"]]}
        note="50,000 entries for 1,000,000 records."
      />
      <Rows
        title="dense index on email: one entry per record"
        head={["key (email)", "points to block"]}
        rows={[["user1@mail.com", 0], ["user2@mail.com", 0], ["…", "…"], ["user777777@mail.com", "38,888"], ["…", "…"]]}
        note="1,000,000 entries, kept sorted by email (a sample shown). The file is not sorted by email, so the index must list every record."
      />
      <p>Exams then name the index by which field it is built on. The number of entries is what you need for the arithmetic:</p>
      <Table
        head={["Index", "Built on", "Dense or sparse", "Number of entries"]}
        rows={[
          ["Primary", "the field the file is sorted on, which is a key (unique)", "sparse", "b, one per data block"],
          ["Clustering", "the field the file is sorted on, but not unique (e.g. dept_id)", "sparse", "one per distinct value, pointing at its first block"],
          ["Secondary, on a key", "a unique field the file is not sorted on (email)", "dense", "r, one per record"],
          ["Secondary, on a non-key", "a repeating field the file is not sorted on (city)", "dense", "one per distinct value, each pointing to a block of record pointers (or r entries with repeats)"],
        ]}
      />
      <p>
        A file can be sorted on only one field, so it has at most one primary or clustering index, but any number of secondary
        indexes. In real engines: InnoDB's clustered primary key plays the primary-index role; every Postgres index, and every
        InnoDB secondary index, is a dense secondary index (a B+ tree).
      </p>

      <h2>A worked example, step by step</h2>
      <p>
        The paper users table: r = 1,000,000, R = 200 B, B = 4,096 B, so bfr = 20 and b = 50,000. The file is sorted on id. The
        id is 8 bytes, the email 32 bytes, a block pointer 8 bytes.
      </p>
      <Stepper>
        <Step caption={<><b>The data file.</b> 20 records per block, 50,000 blocks. Binary search on id: 16 reads. Searching by email (not sorted): 25,000 reads on average.</>}>
          <Rows
            title="data file"
            head={CALC_HEAD}
            rows={[
              ["blocking factor", "⌊4096 / 200⌋", "20"],
              ["data blocks b", "⌈1,000,000 / 20⌉", "50,000"],
              ["search by id (sorted)", "⌈log₂ 50,000⌉", "16"],
              ["search by email (unsorted)", "50,000 / 2", "25,000 avg"],
            ]}
          />
        </Step>
        <Step caption={<><b>Primary index on id</b> (sparse). One entry per data block: 50,000 entries of 8 + 8 = 16 bytes. 256 entries fit in a block, so the index is 196 blocks. Binary search the index (8 reads), then read the one data block it points to: <b>9</b>.</>}>
          <Rows
            title="primary index on id"
            head={CALC_HEAD}
            rows={[
              ["entry size", "8 (id) + 8 (pointer)", "16 B"],
              ["index blocking factor", "⌊4096 / 16⌋", "256"],
              ["entries", "one per data block", "50,000"],
              ["index blocks", "⌈50,000 / 256⌉", "196"],
              ["search", "⌈log₂ 196⌉ + 1", "8 + 1 = 9"],
            ]}
            hl={[5]}
          />
        </Step>
        <Step caption={<><b>Secondary index on email</b> (dense). One entry per record: 1,000,000 entries of 32 + 8 = 40 bytes, 102 per block, 9,804 index blocks. Binary search the index (14 reads) plus the data block: <b>15</b>, instead of 25,000.</>}>
          <Rows
            title="secondary index on email"
            head={CALC_HEAD}
            rows={[
              ["entry size", "32 (email) + 8 (pointer)", "40 B"],
              ["index blocking factor", "⌊4096 / 40⌋", "102"],
              ["entries", "one per record", "1,000,000"],
              ["index blocks", "⌈1,000,000 / 102⌉", "9,804"],
              ["search", "⌈log₂ 9,804⌉ + 1", "14 + 1 = 15"],
            ]}
            hl={[5]}
          />
        </Step>
        <Step caption={<><b>Make it multi-level.</b> The index is itself a sorted file, so index <em>it</em> with a sparse index, and repeat until one block remains. Each level is ⌈previous / 102⌉ blocks. Three levels: the search reads one block per level plus the data block, <b>4</b>.</>}>
          <Rows
            title="multi-level index on email (fan-out 102)"
            head={["level", "blocks", "how"]}
            rows={[
              ["1 (the dense index)", "9,804", "⌈1,000,000 / 102⌉"],
              ["2", "97", "⌈9,804 / 102⌉"],
              ["3 (top)", "1", "⌈97 / 102⌉"],
              ["search", "3 + 1 = 4", "one block per level + the data block"],
            ]}
            hl={[4]}
          />
        </Step>
        <Step caption={<><b>Compare.</b> The same multi-level trick on the primary index: 196 → 1, two levels, 3 reads. And 4 reads for email is exactly what Postgres measured on the real table: 3 index pages + 1 heap page. A B+ tree <em>is</em> a multi-level index that stays balanced as rows are inserted and deleted.</>}>
          <Rows
            title="block accesses to find one user"
            head={["method", "by id", "by email"]}
            rows={[
              ["no index", "16 (file sorted on id)", "25,000 avg"],
              ["single-level index, binary search", "9", "15"],
              ["multi-level index (or B+ tree)", "3", "4"],
            ]}
            hl={[3]}
          />
        </Step>
      </Stepper>
      <Callout kind="rule" title="The recipe">
        <p>
          bfr = ⌊B/R⌋ · b = ⌈r/bfr⌉ · index bfr (the fan-out) = ⌊B/entry⌋ · entries = b (primary) or r (dense secondary) ·
          index blocks = ⌈entries / fan-out⌉ · single level: ⌈log₂ index blocks⌉ + 1 · multi-level: divide by the fan-out until 1,
          count the levels, + 1.
        </p>
      </Callout>

      <h2>B+ tree order and height</h2>
      <p>
        A B+ tree node is one block. Its <strong>order</strong> p is the most children an internal node can have. An internal
        node holds p child pointers and p − 1 keys; a leaf holds n (key, record pointer) pairs plus one pointer to the next leaf.
        Block size 8,192 bytes, key 8 bytes, block (child) pointer 6 bytes, record pointer 6 bytes:
      </p>
      <Table
        head={["Node", "What it holds", "Inequality", "Answer"]}
        rows={[
          ["Internal", "p child pointers + (p − 1) keys", "6p + 8(p − 1) ≤ 8192 ⇒ 14p ≤ 8200 ⇒ p ≤ 585.7", "p = 585"],
          ["Leaf", "n (key + record pointer) pairs + 1 next-leaf pointer", "(8 + 6)n + 6 ≤ 8192 ⇒ 14n ≤ 8186 ⇒ n ≤ 584.7", "n = 584"],
          ["100M keys", "leaves, then levels above", "⌈10⁸ / 584⌉ = 171,233 leaves → ⌈171,233 / 585⌉ = 293 → 1 root", "3 levels"],
        ]}
      />
      <p>
        Always round <em>down</em> for capacity (a node can't hold 585.7 pointers) and <em>up</em> for counts of nodes. Real pages
        carry headers and per-entry overhead, which is why Postgres's measured fanout (274 internal, 367 per leaf) is lower than
        this ideal.
      </p>
      <Callout kind="warn" title="State your convention">
        <p>
          Books disagree on whether "order" means the most children or the most keys, and on the minimums. This course uses: order
          p = most children; a non-root internal node has at least ⌈p/2⌉ children; a leaf holding at most n keys keeps at least
          ⌈n/2⌉. Write your convention in one line in the exam, then apply it.
        </p>
      </Callout>

      <h2>Problem set: blocks and block accesses</h2>
      <p>Unspanned records, binary search counts block reads, and "+1" is the data block, unless a problem says otherwise.</p>
      <Exercise
        title="1. Blocking factor and blocks"
        solution={<p>bfr = ⌊2048 / 200⌋ = <strong>10</strong> records per block (48 bytes wasted). b = ⌈50,000 / 10⌉ = <strong>5,000</strong> blocks.</p>}
      >
        <p>A file has 50,000 records of 200 bytes; the block size is 2,048 bytes. Find bfr and the number of blocks.</p>
      </Exercise>
      <Exercise
        title="2. No index"
        solution={<p>Unsorted, unique key: 5,000 / 2 = <strong>2,500</strong> on average, <strong>5,000</strong> worst. Sorted on that key: ⌈log₂ 5,000⌉ = <strong>13</strong> (2¹² = 4,096 &lt; 5,000 ≤ 8,192 = 2¹³).</p>}
      >
        <p>Same file. How many block reads to find a record by a unique key if the file is unsorted (average and worst)? If it is sorted on that key?</p>
      </Exercise>
      <Exercise
        title="3. A primary index"
        solution={
          <p>
            Entry = 16 B, index bfr = ⌊2048 / 16⌋ = 128. Entries = one per data block = 5,000. Index blocks = ⌈5,000 / 128⌉ ={" "}
            <strong>40</strong>. Search: ⌈log₂ 40⌉ + 1 = 6 + 1 = <strong>7</strong>.
          </p>
        }
      >
        <p>Same file, sorted on a 10-byte key; block pointers are 6 bytes. Build a primary index. How many index blocks, and how many block reads for a search using binary search on the index?</p>
      </Exercise>
      <Exercise
        title="4. Make it multi-level"
        solution={<p>Level 1: 40 blocks. Level 2: ⌈40 / 128⌉ = 1. Two levels, so <strong>2 + 1 = 3</strong> block reads.</p>}
      >
        <p>Turn the index from problem 3 into a multi-level index. How many levels, and how many block reads per search?</p>
      </Exercise>
      <Exercise
        title="5. A dense secondary index"
        solution={
          <p>
            Dense: 50,000 entries, 128 per block, ⌈50,000 / 128⌉ = <strong>391</strong> blocks. Binary search: ⌈log₂ 391⌉ + 1 = 9 +
            1 = <strong>10</strong>. Multi-level: 391 → ⌈391/128⌉ = 4 → 1: three levels, <strong>4</strong> reads. Without it:
            2,500 on average.
          </p>
        }
      >
        <p>Same file, but now index a different unique field (also 10 bytes) that the file is not sorted on. Index blocks? Reads with binary search on the index? With a multi-level index?</p>
      </Exercise>
      <Exercise
        title="6. Spanned vs unspanned"
        solution={
          <p>
            Unspanned: bfr = ⌊1024 / 300⌋ = 3, so b = ⌈10,000 / 3⌉ = <strong>3,334</strong> blocks, wasting 1024 − 900 ={" "}
            <strong>124</strong> bytes per block. Spanned: records fill every byte, so b = ⌈10,000 × 300 / 1024⌉ = ⌈2,929.7⌉ ={" "}
            <strong>2,930</strong>.
          </p>
        }
      >
        <p>10,000 records of 300 bytes, blocks of 1,024 bytes. How many blocks with unspanned records, and how many bytes per block are wasted? How many blocks if records may span blocks?</p>
      </Exercise>
      <Exercise
        title="7. A clustering index"
        solution={
          <p>
            One entry per distinct dept_id: 500 entries of 4 + 6 = 10 bytes. Index bfr = ⌊1024 / 10⌋ = 102. Index blocks = ⌈500 /
            102⌉ = <strong>5</strong>. Finding a department's first block: ⌈log₂ 5⌉ + 1 = 3 + 1 = <strong>4</strong> reads (more if
            its employees fill several blocks).
          </p>
        }
      >
        <p>100,000 employee records are sorted on dept_id (4 bytes, not unique); there are 500 departments. Block size 1,024 bytes, block pointer 6 bytes. How many blocks does a clustering index on dept_id take, and how many reads to reach a department's first block?</p>
      </Exercise>
      <Exercise
        title="8. Levels from the fan-out"
        solution={<p>Level 1: ⌈1,000,000 / 100⌉ = 10,000 blocks. Level 2: 100. Level 3: 1. Three levels, so <strong>4</strong> block reads per search.</p>}
      >
        <p>A dense multi-level index has fan-out 100 (100 entries per block) over 1,000,000 records. How many levels, and how many block reads to fetch one record?</p>
      </Exercise>
      <Exercise
        title="9. Bigger blocks"
        solution={
          <p>
            bfr = ⌊4096 / 400⌋ = 10, b = 100,000. Index bfr = ⌊4096 / 12⌋ = 341. Primary: ⌈100,000 / 341⌉ = 294 blocks → 1: two
            levels, <strong>3</strong> reads. Dense secondary: ⌈1,000,000 / 341⌉ = 2,933 → ⌈2,933 / 341⌉ = 9 → 1: three levels,{" "}
            <strong>4</strong> reads.
          </p>
        }
      >
        <p>1,000,000 records of 400 bytes, 4,096-byte blocks, index entries of 12 bytes. Block reads per search with a multi-level primary index, and with a multi-level dense secondary index?</p>
      </Exercise>
      <Exercise
        title="10. Searching for a key that isn't there"
        solution={<p>⌈log₂ 10⌉ = 4 reads to binary search the index, then <strong>1</strong> data block to see the key is absent: <strong>5</strong>. A sparse index can't answer "not present" by itself, because it doesn't list every key.</p>}
      >
        <p>A file of 1,000 blocks, sorted on id, has a single-level sparse index of 10 blocks. How many block reads to find out that id 123,457 does not exist?</p>
      </Exercise>

      <h2>Problem set: B+ tree order and height</h2>
      <Exercise
        title="1. Order from sizes"
        solution={
          <p>
            Internal: 8p + 12(p − 1) ≤ 4096 ⇒ 20p ≤ 4108 ⇒ p ≤ 205.4 ⇒ <strong>p = 205</strong>. Leaf: (12 + 8)n + 8 ≤ 4096 ⇒ 20n ≤
            4088 ⇒ n ≤ 204.4 ⇒ <strong>n = 204</strong>.
          </p>
        }
      >
        <p>Block 4,096 bytes, key 12 bytes, child pointer 8 bytes, record pointer 8 bytes. Find the order p of internal nodes and the keys per leaf n.</p>
      </Exercise>
      <Exercise
        title="2. Small blocks"
        solution={
          <p>
            Internal: 6p + 9(p − 1) ≤ 1024 ⇒ 15p ≤ 1033 ⇒ p ≤ 68.9 ⇒ <strong>p = 68</strong>. Leaf: (9 + 7)n + 6 ≤ 1024 ⇒ 16n ≤ 1018 ⇒
            n ≤ 63.6 ⇒ <strong>n = 63</strong>.
          </p>
        }
      >
        <p>Block 1,024 bytes, key 9 bytes, block pointer 6 bytes, record pointer 7 bytes. Find p and n.</p>
      </Exercise>
      <Exercise
        title="3. Height for a million keys"
        solution={
          <p>
            Leaves: ⌈1,000,000 / 63⌉ = 15,874. Above: ⌈15,874 / 68⌉ = 234, then ⌈234 / 68⌉ = 4, then 1. That is{" "}
            <strong>4 levels</strong>; a search reads 4 index blocks + 1 data block = <strong>5</strong>.
          </p>
        }
      >
        <p>With problem 2's p and n, and every node full, how many levels does a B+ tree on 1,000,000 keys have? How many block reads to fetch one record?</p>
      </Exercise>
      <Exercise
        title="4. B-tree vs B+ tree"
        solution={
          <p>
            A B-tree node holds p child pointers and p − 1 (key + data pointer) pairs: 6p + (9 + 7)(p − 1) ≤ 1024 ⇒ 22p ≤ 1040 ⇒{" "}
            <strong>p = 47</strong>, against 68 for the B+ tree. Data pointers in internal nodes eat space, so the B-tree fans out
            less and grows taller.
          </p>
        }
      >
        <p>With problem 2's sizes, what is the order of a B-tree (not B+), whose every node also stores a data (record) pointer per key?</p>
      </Exercise>
      <Exercise
        title="5. Minimum and maximum keys per node"
        solution={
          <p>
            Internal (non-root): at most 4 keys (5 children), at least ⌈5/2⌉ = 3 children, so <strong>2</strong> keys. Leaf: at most
            4 keys, at least ⌈4/2⌉ = <strong>2</strong>. Root: at least 1 key (2 children), unless it is the only node.
          </p>
        }
      >
        <p>A B+ tree has order p = 5, and leaves hold at most 4 keys. Using this lesson's convention, give the minimum and maximum keys in a non-root internal node and in a leaf.</p>
      </Exercise>
      <Exercise
        title="6. Most and fewest keys in 3 levels"
        solution={
          <p>
            Most: root with 4 children, each with 4 children = 16 leaves × 3 keys = <strong>48</strong>. Fewest: root with 2
            children, each internal node with ⌈4/2⌉ = 2 children = 4 leaves × ⌈3/2⌉ = 2 keys = <strong>8</strong>.
          </p>
        }
      >
        <p>Order p = 4 (at most 3 keys per leaf). What are the most and the fewest keys a 3-level B+ tree (root, one internal level, leaves) can hold?</p>
      </Exercise>
      <Exercise
        title="7. A hundred million keys"
        solution={<p>Leaves ⌈10⁸ / 204⌉ = 490,197 → ⌈490,197 / 205⌉ = 2,392 → ⌈2,392 / 205⌉ = 12 → 1. <strong>4 levels.</strong></p>}
      >
        <p>With problem 1's p = 205 and n = 204, every node full, how many levels for 100,000,000 keys?</p>
      </Exercise>
      <Exercise
        title="8. Nodes only 70% full"
        solution={
          <p>
            Effective fan-out ⌊0.7 × 205⌋ = 143, leaf ⌊0.7 × 204⌋ = 142. Leaves ⌈10⁸ / 142⌉ = 704,226 → 4,925 → 35 → 1: still{" "}
            <strong>4 levels</strong>. Fan-out in the hundreds is why real trees stay this short.
          </p>
        }
      >
        <p>Real nodes are rarely full. Redo problem 7 with every node 70% full.</p>
      </Exercise>
      <Exercise
        title="9. A tiny order"
        solution={<p>Leaves ⌈8,000 / 3⌉ = 2,667 → 667 → 167 → 42 → 11 → 3 → 1: <strong>7 levels</strong>. With small nodes the tree is as deep as a binary tree.</p>}
      >
        <p>Order p = 4 (3 keys per leaf), all nodes full. How many levels for 8,000 keys?</p>
      </Exercise>
      <Exercise
        title="10. A range query"
        solution={<p>Root + 1 internal node + the first leaf, then follow the leaf links through 49 more leaves: 2 + 50 = <strong>52</strong> index block reads. No climbing back up. (An index scan then also reads the data blocks for the rows.)</p>}
      >
        <p>A 3-level B+ tree answers a range query whose matching keys fill 50 consecutive leaves. How many index blocks does it read?</p>
      </Exercise>

      <Callout kind="do" title="Practice (about 2 hours)">
        <p>
          The two problem sets above, on paper. Then compute, for your own users table, the ideal fan-out of a bigint index on
          8,192-byte pages and compare it with the 274 and 367 that Postgres really achieves.
        </p>
        <p>
          Optional extras: Gate Smashers DBMS (Hindi), by title: file organisation, indexing numericals, primary / clustering /
          secondary index, order of a B+ tree. GateOverflow's indexing past questions.
        </p>
      </Callout>

      <Recap
        items={[
          <>bfr = ⌊B/R⌋, b = ⌈r/bfr⌉. Unsorted search b/2 (avg); sorted ⌈log₂ b⌉.</>,
          <>Dense = one entry per record; sparse = one per block, only on the sort field. Primary and clustering are sparse; secondary is dense.</>,
          <>Single-level index: ⌈log₂ index blocks⌉ + 1. Multi-level: divide by the fan-out until 1; levels + 1.</>,
          <>B+ order: p·(pointer) + (p − 1)·(key) ≤ B for internal nodes; n·(key + record pointer) + pointer ≤ B for leaves. Round capacities down, node counts up.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Given r, R and B, you can compute bfr, the number of blocks, and the search cost with no index (sorted and unsorted).</>,
          <>You can say whether a primary, clustering or secondary index is dense or sparse, and how many entries it has.</>,
          <>You can compute the block accesses for a single-level and a multi-level index.</>,
          <>You can compute a B+ tree's order from the block, key and pointer sizes, and its height for N keys.</>,
        ]}
      />
    </>
  );
}

/* ---------- lesson 3: reading EXPLAIN ---------- */

const PLAN_TXT = `Gather  (cost=1000.00..18200.43 rows=1 width=63) (actual time=38.414..39.460 rows=1.00 loops=1)
  Workers Planned: 2
  Workers Launched: 2
  Buffers: shared hit=8153 read=3839
  ->  Parallel Seq Scan on users  (cost=0.00..17200.33 rows=1 width=63) (actual time=29.309..30.642 rows=0.33 loops=3)
        Filter: (email = 'user777777@mail.com'::text)
        Rows Removed by Filter: 333333
        Buffers: shared hit=8153 read=3839
Planning Time: 0.027 ms
Execution Time: 39.468 ms`;

function ExplainBody() {
  return (
    <>
      <Scenario
        title="Asking Postgres how it will run your query"
        cast={[
          ["users", <>the same 1M-row table from the <a href="#/dbms/btree">B+ tree lesson</a>, rebuilt fresh</>],
          ["the planner", "the part of Postgres that picks a plan by estimating its cost"],
          ["pg_stats", "the statistics the planner estimates from, refreshed by ANALYZE"],
          ["email, city, status", "the three columns we query: 1 match, 50,000 matches, 999,000 matches"],
          ["logins", "a second table we join to, to watch a bad estimate pick a bad plan"],
        ]}
      >
        <p>
          A slow query is a question with two parts: <em>what did the database do</em>, and <em>why did it choose that</em>.{" "}
          <code>EXPLAIN</code> answers both. This lesson reads real Postgres 18 plans on the users table line by line, meets every
          scan type, and then breaks the planner on purpose by feeding it stale statistics.
        </p>
      </Scenario>

      <Code
        id="reset"
        file="psql"
        code={`\\i users.sql      -- reset: the script from the B+ tree lesson rebuilds users (about 5 s)`}
        note={<>Start here every time. Plans depend on which indexes exist and on the physical row order, so a fresh table is the only way to match the outputs below. <code>\i users.sql</code> looks for the file in the folder where you started psql. Start psql from the folder you saved it in (<code>cd</code> there first), or give the full path, for example <code>\i /home/you/db/users.sql</code>.</>}
      />

      <h2>From SQL to a plan</h2>
      <Flow
        caption={<>What happens to a query. EXPLAIN stops after the planner and prints the plan; EXPLAIN ANALYZE also executes it and adds what really happened.</>}
        chart={`flowchart LR
  S["SQL text"] --> P["parser<br/>syntax tree"]
  P --> R["rewriter<br/>expands views"]
  R --> PL["planner<br/>tries plans, estimates cost<br/>from pg_stats"]
  PL --> E["executor<br/>runs the cheapest plan"]
  E --> O["rows"]
  PL -. "EXPLAIN" .-> X["plan + estimates"]
  E -. "EXPLAIN ANALYZE" .-> Y["plan + estimates<br/>+ actual rows, time, buffers"]`}
      />
      <Points>
        <li>
          <code>EXPLAIN query</code>: shows the chosen plan with estimates. Does not run the query.
        </li>
        <li>
          <code>EXPLAIN (ANALYZE, BUFFERS) query</code>: runs it and adds actual rows, time per node and pages touched. In
          Postgres 18, <code>ANALYZE</code> alone already includes buffers.
        </li>
      </Points>
      <Callout kind="warn" title="EXPLAIN ANALYZE really runs the statement">
        <p>
          <code>EXPLAIN ANALYZE DELETE FROM users …</code> deletes the rows. Wrap writes in <code>BEGIN; … ROLLBACK;</code>.
        </p>
      </Callout>

      <h2>Reading a plan, line by line</h2>
      <p>The fresh table has no index on email. Ask for user777777:</p>
      <Code
        id="q"
        file="psql"
        code={`EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users WHERE email = 'user777777@mail.com';`}
      />
      <p>
        A plan is a tree. Each <code>-&gt;</code> is a child node that feeds rows to the node above it. Read it{" "}
        <strong>from the innermost node outward</strong>:
      </p>
      <Stepper code="plan" after={<Code id="plan" file="plan.txt" lang="text" code={PLAN_TXT} note={PLAN_NOTE} />}>
        <Step line={5} caption={<>The deepest node runs first: a <b>Parallel Seq Scan</b>. Each of 3 processes (the leader + 2 workers) reads a share of the table's pages.</>} />
        <Step line={5} caption={<><b>cost=0.00..17200.33</b>: estimated cost to the first row .. to the last row, in arbitrary units. <b>rows=1</b>: estimated rows out; <b>width=63</b>: average bytes per row. Then the truth: <b>actual time</b> in ms (first row .. last row) per loop, <b>rows=0.33</b> average per loop, <b>loops=3</b>. 0.33 × 3 = 1 row.</>} />
        <Step line="6-7" caption={<><b>Filter</b>: tested on every row read. <b>Rows Removed by Filter: 333333</b> per process, so about 999,999 rows were read and thrown away. A big "removed" number next to a tiny result is the classic sign of a missing index.</>} />
        <Step line={8} caption={<><b>Buffers</b>: pages touched. <b>hit</b> = found in Postgres's own cache (shared_buffers); <b>read</b> = had to ask the operating system (its page cache or the disk). 8,153 + 3,839 = 11,992: the whole table.</>} />
        <Step line="1-3" caption={<><b>Gather</b> collects rows from the workers. Its cost starts at 1000 because starting workers has a fixed price (<code>parallel_setup_cost</code>).</>} />
        <Step line="9-10" caption={<><b>Planning Time</b>: choosing the plan. <b>Execution Time</b>: running it. This is the number to compare before and after a change.</>} />
      </Stepper>

      <p>
        The <code>cost</code> numbers are the planner's own price tag, in made-up units, not milliseconds. You only need to
        compare them with each other: lower is what the planner thinks is cheaper.
      </p>
      <Deep title="Where the cost number comes from (optional)">
      <p>
        Cost is not milliseconds. It is a weighted count of work, using these settings (the defaults):
      </p>
      <Code
        id="costs"
        file="psql"
        code={`SELECT name, setting FROM pg_settings
WHERE name IN ('seq_page_cost','random_page_cost','cpu_tuple_cost','cpu_operator_cost')
ORDER BY name;`}
        output={`       name        | setting
-------------------+---------
 cpu_operator_cost | 0.0025
 cpu_tuple_cost    | 0.01
 random_page_cost  | 4
 seq_page_cost     | 1`}
      />
      <p>With parallelism off the same query is a plain <code>Seq Scan on users (cost=0.00..24492.00 …)</code>. You can rebuild that number by hand:</p>
      <Table
        head={["Work", "Count", "× setting", "Cost"]}
        rows={[
          ["Read pages sequentially", "11,992 pages", "× seq_page_cost 1.0", "11,992"],
          ["Handle each row", "1,000,000 rows", "× cpu_tuple_cost 0.01", "10,000"],
          ["Evaluate email = '…' on each row", "1,000,000", "× cpu_operator_cost 0.0025", "2,500"],
          ["Total", "", "", "24,492 ✓"],
        ]}
      />
      <p>
        <code>random_page_cost = 4</code> says a random page read (what an index does) costs 4× a sequential one. That ratio
        was set for spinning disks; on SSDs many teams lower it to about 1.1, which makes the planner choose indexes more
        often.
      </p>
        <Exercise
          title="Cost by hand"
          solution={<p>2,400 × 1.0 + 150,000 × 0.01 + 150,000 × 0.0025 = 2,400 + 1,500 + 375 = <strong>4,275</strong>.</p>}
        >
          <p>A table has 2,400 pages and 150,000 rows. With the default settings, what total cost does the planner give <code>Seq Scan … Filter: (x = 7)</code>?</p>
        </Exercise>
      </Deep>

      <h2>The scan types</h2>
      <p>Create three indexes and run one query for each kind of scan:</p>
      <Code
        id="mk"
        file="psql"
        code={`CREATE INDEX users_email_idx  ON users (email);
CREATE INDEX users_city_idx   ON users (city);
CREATE INDEX users_status_idx ON users (status);
VACUUM ANALYZE users;`}
      />
      <Compare>
        <Side title="Index Scan: one match">
          <Code
            id="is"
            file="psql"
            code={`EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM users
WHERE email = 'user777777@mail.com';`}
            output={` Index Scan using users_email_idx on users
   (cost=0.42..8.44 rows=1 width=63)
   (actual time=0.024..0.024 rows=1.00 loops=1)
   Index Cond: (email = 'user777777@mail.com'::text)
   Index Searches: 1
   Buffers: shared hit=1 read=3
 Execution Time: 0.032 ms`}
            note="Plan lines wrapped and trimmed to fit."
          />
        </Side>
        <Side title="Index Only Scan: the index has every column needed">
          <Code
            id="ios"
            file="psql"
            code={`EXPLAIN (ANALYZE, BUFFERS)
SELECT email FROM users
WHERE email = 'user777777@mail.com';`}
            output={` Index Only Scan using users_email_idx on users
   (cost=0.42..8.44 rows=1 width=19)
   (actual time=0.012..0.012 rows=1.00 loops=1)
   Index Cond: (email = 'user777777@mail.com'::text)
   Heap Fetches: 0
   Index Searches: 1
   Buffers: shared hit=4
 Execution Time: 0.015 ms`}
            note="Plan lines wrapped and trimmed to fit."
          />
        </Side>
      </Compare>
      <Points>
        <li>
          <strong>Index Scan</strong>: walk the index, and for each match fetch the row from the heap. <code>Index Cond</code> is
          the part of WHERE the index answered.
        </li>
        <li>
          <strong>Index Only Scan</strong>: we only asked for <code>email</code>, which is in the index, so the heap is skipped.{" "}
          <code>Heap Fetches: 0</code> means Postgres trusted the <em>visibility map</em> (kept by VACUUM) that every row on those
          pages is visible. On a table with many recent changes, Heap Fetches grows and the advantage shrinks.
        </li>
      </Points>
      <p>
        <strong>Bitmap scans</strong> are for the middle ground: too many matches for one-by-one heap fetches, too few to read
        everything. 50,000 Pune users is 5% of the table:
      </p>
      <Code id="bmq" file="psql" code={`EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users WHERE city = 'Pune';`} />
      <Stepper
        code="bm"
        after={
          <Code
            id="bm"
            file="plan.txt"
            lang="text"
            code={`Bitmap Heap Scan on users  (cost=560.44..13178.28 rows=50067 width=63) (actual time=1.845..11.050 rows=50000.00 loops=1)
  Recheck Cond: (city = 'Pune'::text)
  Heap Blocks: exact=11992
  Buffers: shared hit=9255 read=2782
  ->  Bitmap Index Scan on users_city_idx  (cost=0.00..547.93 rows=50067 width=0) (actual time=0.923..0.923 rows=50000.00 loops=1)
        Index Cond: (city = 'Pune'::text)
        Index Searches: 1
        Buffers: shared read=45
Planning Time: 0.012 ms
Execution Time: 12.010 ms`}
            note={PLAN_NOTE}
          />
        }
      >
        <Step line="5-8" caption={<><b>Bitmap Index Scan</b>: read the Pune entries from the city index (45 index pages) and, instead of visiting the heap for each, mark each match's page in a bitmap in memory. It returns no rows itself (width=0).</>}>
          <Rows title="bitmap: pages that hold a Pune user" head={["heap page", "Pune rows on it"]} rows={[[0, 4], [1, 4], [2, 4], ["…", "…"], [11991, 4]]} note="Every 20th user is in Pune, so every page has about 4 of them." />
        </Step>
        <Step line="1,3" caption={<><b>Bitmap Heap Scan</b>: visit the marked pages in <em>physical order</em>, each once. Here every page is marked (<code>Heap Blocks: exact=11992</code>), but the reads are sequential, not 50,000 random jumps.</>} />
        <Step line={2} caption={<><b>Recheck Cond</b>: if the bitmap grows too big for <code>work_mem</code> it keeps only page numbers ("lossy"), and rows must be re-tested. Here all blocks are "exact", so no row actually needed rechecking.</>} />
      </Stepper>
      <Code
        id="seqidx"
        file="psql"
        code={`EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users WHERE status = 'active';`}
        output={`                                                    QUERY PLAN
------------------------------------------------------------------------------------------------------------------
 Seq Scan on users  (cost=0.00..24492.00 rows=999033 width=63) (actual time=0.003..57.383 rows=999000.00 loops=1)
   Filter: (status = 'active'::text)
   Rows Removed by Filter: 1000
   Buffers: shared hit=11992
 Planning Time: 0.035 ms
 Execution Time: 77.105 ms`}
        note={<>There <em>is</em> an index on status. The planner ignores it on purpose: 99.9% of rows match, so it would read the index and then nearly every heap page anyway.</>}
      />
      <Code
        id="pending"
        file="psql"
        code={`EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users WHERE status = 'pending';`}
        output={`                                                            QUERY PLAN
----------------------------------------------------------------------------------------------------------------------------------
 Index Scan using users_status_idx on users  (cost=0.42..50.58 rows=967 width=63) (actual time=0.035..0.418 rows=1000.00 loops=1)
   Index Cond: (status = 'pending'::text)
   Index Searches: 1
   Buffers: shared hit=1000 read=3
 Planning Time: 0.049 ms
 Execution Time: 0.445 ms`}
        note="Same index, other value: 1,000 pending users (0.1%), so the index wins. Estimated 967, actual 1000: close enough."
      />
      <Table
        head={["Node", "What it does", "Chosen when", "In our lab"]}
        rows={[
          ["Seq Scan", "Read every page, filter rows", "Many rows match, or no usable index", "status = 'active' (99.9%)"],
          ["Index Scan", "Descend index, fetch each row from heap", "Few rows (well under ~1%)", "email = …, status = 'pending'"],
          ["Index Only Scan", "Answer from the index alone", "All needed columns are in the index, pages all-visible", "SELECT email … WHERE email = …"],
          ["Bitmap Index + Heap Scan", "Collect matching pages, read them in page order", "Medium selectivity, or combining indexes (BitmapAnd/Or)", "city = 'Pune' (5%)"],
          ["Parallel Seq Scan + Gather", "Seq scan split across workers", "Big table, no good index", "email without an index"],
        ]}
      />

      <h2>How the planner chooses</h2>
      <p>
        The planner estimates how many rows each condition keeps (its <strong>selectivity</strong>), prices every possible plan
        with the cost formula, and picks the cheapest. Roughly:
      </p>
      <Flow
        caption={<>A simplified picture of the choice for one table. The real planner prices all of these and also considers correlation between index order and table order (an index on created_at, which follows the insert order, stays cheap for much bigger ranges).</>}
        chart={`flowchart TD
  W["WHERE clause"] --> U{"usable index?<br/>right column, no function,<br/>no type cast"}
  U -- "no" --> SEQ["Seq Scan"]
  U -- "yes" --> EST{"estimated fraction<br/>of rows (pg_stats)"}
  EST -- "tiny, e.g. 1 email" --> COV{"index has every<br/>column needed?"}
  COV -- "yes" --> IOS["Index Only Scan"]
  COV -- "no" --> IS["Index Scan"]
  EST -- "medium, e.g. Pune 5%" --> BMP["Bitmap Heap Scan"]
  EST -- "large, e.g. active 99.9%" --> SEQ`}
      />

      <h2>Statistics: where estimates come from</h2>
      <p>
        <code>ANALYZE</code> samples the table and stores, per column, the number of distinct values, the most common values with
        their frequencies, and a histogram of the rest. Autovacuum re-runs it after about 10% of a table changes.
      </p>
      <Code
        id="stats"
        file="psql"
        code={`SELECT attname, n_distinct, most_common_vals, most_common_freqs
FROM pg_stats WHERE tablename = 'users' AND attname IN ('country', 'status')
ORDER BY attname;`}
        output={` attname | n_distinct |  most_common_vals   |                      most_common_freqs
---------+------------+---------------------+-------------------------------------------------------------
 country |          6 | {IN,US,JP,BR,UK,DE} | {0.40173334,0.20116666,0.10063333,0.1001,0.09826667,0.0981}
 status  |          2 | {active,pending}    | {0.99903333,0.0009666667}`}
        note="A 30,000-row sample: IN is really exactly 40%, pending exactly 0.1%. That 0.00097 × 1,000,000 is where the estimate of 967 pending rows came from."
      />
      <h3>Estimate vs actual: the first thing to compare</h3>
      <p>
        When <code>rows=</code> (estimate) and <code>actual … rows=</code> differ by 10× or more, the planner is working from
        a wrong picture, and its plan may be wrong. Two common causes, both reproduced here.
      </p>
      <p>
        Two common causes are <strong>correlated columns</strong> (the planner assumes conditions are independent, so it
        multiplies their fractions even when one implies the other) and <strong>stale statistics</strong> (the data changed a
        lot since the last ANALYZE). The demos below reproduce both, with the fix for each.
      </p>
      <Deep title="Two broken estimates, reproduced and fixed (optional)">
      <p>
        <strong>1. Correlated columns.</strong> The planner assumes conditions are independent: P(IN) × P(Pune) = 0.40 × 0.05 =
        2%, about 20,000 rows. But every Pune user is in India, so the truth is 50,000.
      </p>
      <Code
        id="corr"
        file="psql"
        code={`EXPLAIN ANALYZE SELECT count(*) FROM users WHERE country = 'IN' AND city = 'Pune';`}
        output={`   ->  Bitmap Heap Scan on users  (cost=552.96..13295.96 rows=20113 width=0) (actual time=1.602..9.401 rows=50000.00 loops=1)
         Recheck Cond: (city = 'Pune'::text)
         Filter: (country = 'IN'::text)`}
        note="Only the relevant node shown. Estimated 20,113, actual 50,000."
      />
      <Code
        id="ext"
        file="psql"
        code={`CREATE STATISTICS users_country_city (dependencies) ON country, city FROM users;
ANALYZE users;
EXPLAIN SELECT count(*) FROM users WHERE country = 'IN' AND city = 'Pune';
DROP STATISTICS users_country_city;   -- remove it again so later plans match
ANALYZE users;`}
        output={`CREATE STATISTICS
ANALYZE
                                       QUERY PLAN
-----------------------------------------------------------------------------------------
 Aggregate  (cost=13467.97..13467.98 rows=1 width=8)
   ->  Bitmap Heap Scan on users  (cost=575.29..13339.30 rows=51467 width=0)
         Recheck Cond: (city = 'Pune'::text)
         Filter: (country = 'IN'::text)
         ->  Bitmap Index Scan on users_city_idx  (cost=0.00..562.43 rows=51467 width=0)
               Index Cond: (city = 'Pune'::text)

DROP STATISTICS
ANALYZE`}
        note="Extended statistics teach the planner that city determines country. The estimate is now 51,467."
      />
      <p>
        <strong>2. Stale statistics.</strong> We switch autovacuum off for the demo, mark 300,000 users as pending, and join to a{" "}
        <code>logins</code> table (500,000 rows, indexed on user_id) <em>before</em> statistics are refreshed:
      </p>
      <Code
        id="stale"
        file="psql"
        code={`CREATE TABLE logins (user_id bigint, at timestamptz);
INSERT INTO logins SELECT i, now() FROM generate_series(1, 1000000, 2) i;  -- every odd user
CREATE INDEX ON logins (user_id);
VACUUM ANALYZE logins;

ALTER TABLE users SET (autovacuum_enabled = off);
UPDATE users SET status = 'pending' WHERE id <= 300000;

EXPLAIN ANALYZE
SELECT count(*) FROM users u JOIN logins l ON l.user_id = u.id
WHERE u.status = 'pending';`}
        output={` Aggregate  (cost=4087.45..4087.46 rows=1 width=8) (actual time=185.241..185.241 rows=1.00 loops=1)
   Buffers: shared hit=904977 read=1962 dirtied=156 written=1876
   ->  Nested Loop  (cost=0.85..4086.24 rows=483 width=0) (actual time=14.527..181.189 rows=150000.00 loops=1)
         ->  Index Scan using users_status_idx on users u  (cost=0.43..68.59 rows=1257 width=8) (actual time=1.179..26.580 rows=300700.00 loops=1)
               Index Cond: (status = 'pending'::text)
         ->  Index Only Scan using logins_user_id_idx on logins l  (cost=0.42..3.19 rows=1 width=8) (actual time=0.000..0.000 rows=0.50 loops=300700)
               Index Cond: (user_id = u.id)
               Heap Fetches: 0
               Index Searches: 300700
 Execution Time: 185.259 ms`}
        note="Some buffer and timing lines trimmed. The planner still believes ~1,000 users are pending."
      />
      <Code
        id="fresh"
        file="psql"
        code={`ANALYZE users;
EXPLAIN ANALYZE
SELECT count(*) FROM users u JOIN logins l ON l.user_id = u.id
WHERE u.status = 'pending';`}
        output={` Finalize Aggregate  (cost=18753.36..18753.37 rows=1 width=8) (actual time=64.302..65.465 rows=1.00 loops=1)
   ->  Gather  (cost=18753.15..18753.36 rows=2 width=8) (actual time=63.930..65.462 rows=2.00 loops=1)
         Workers Planned: 1
         ->  Partial Aggregate  (actual time=60.648..60.649 rows=1.00 loops=2)
               ->  Parallel Hash Join  (cost=11115.88..17532.12 rows=88412 width=0) (actual time=17.289..58.943 rows=75000.00 loops=2)
                     Hash Cond: (l.user_id = u.id)
                     ->  Parallel Seq Scan on logins l  (actual time=0.201..14.634 rows=250000.00 loops=2)
                     ->  Parallel Hash  (actual time=16.870..16.871 rows=150350.00 loops=2)
                           ->  Parallel Index Scan using users_status_idx on users u  (cost=0.42..9550.26 rows=125250 width=8) (actual time=0.018..8.689 rows=150350.00 loops=2)
                                 Index Cond: (status = 'pending'::text)
 Execution Time: 65.478 ms`}
        note="Some lines and cost fields trimmed. With the right estimate (~300k), the planner switches from 300,700 index probes to one hash join: 185 ms → 65 ms, and ~905k buffer hits → ~7.5k."
      />
      <p>
        <strong>Reading parallel nodes.</strong> Inside a parallel plan, a node's estimated rows are <em>per process</em>, and
        the leader counts as part of a process because it also has to collect results. With 1 worker the divisor is 1.7, so{" "}
        <code>Parallel Seq Scan on logins … rows=294118</code> means 500,000 / 1.7. The actual rows are averaged over loops (here
        2 processes): 250,000 each.
      </p>
      <Code
        id="undo"
        file="psql"
        code={`DROP TABLE logins;   -- clean up; the next lesson rebuilds users with users.sql`}
        note={<>Why rebuild instead of undoing the UPDATE? <code>VACUUM FULL</code> would compact the table but leave users 1–300,000 physically at the end, in a different order from a fresh table. Plans that depend on row order (a date-range scan on created_at, which pages two users share) would then differ from the next lesson's outputs.</>}
      />
      <Flow
        caption={<>The same query, two plans, decided entirely by the row estimate for status = 'pending'.</>}
        chart={`flowchart LR
  E1["estimate: 1,257 pending"] --> NL["Nested Loop<br/>probe logins index once per user<br/>300,700 probes · 185 ms"]
  E2["after ANALYZE:<br/>estimate ~300,000"] --> HJ["Hash Join<br/>scan logins once, hash users<br/>65 ms"]`}
      />
      </Deep>
      <p>The stale-statistics demo switches between two <strong>join methods</strong>. The three you will meet in plans:</p>
      <Table
        head={["Join method", "How it works", "Chosen when"]}
        rows={[
          ["Nested Loop", "For each outer row, look up matches in the inner side (ideally with an index)", "The outer side is small (or wrongly estimated small, as in the stale-statistics demo), and the inner side has an index on the join column"],
          ["Hash Join", "Build a hash table on the smaller input in memory (work_mem), then stream the other input past it", "Equality joins on larger inputs with no useful order; the usual choice for big unsorted joins"],
          ["Merge Join", "Walk two inputs already sorted on the join key, side by side", "Equality joins where both sides come sorted (from an index or an ORDER BY), or are big enough to be worth sorting"],
        ]}
      />
      <Callout kind="tip" title="Run ANALYZE after big loads">
        <p>
          After a bulk insert, a big UPDATE, or restoring a dump, run <code>ANALYZE table</code> yourself instead of waiting for
          autovacuum. Interview line: "If estimated and actual rows differ by orders of magnitude, I check statistics first."
        </p>
      </Callout>
      <Callout kind="modern" title="New in the Postgres 18 output">
        <p>
          <code>EXPLAIN ANALYZE</code> includes <code>Buffers</code> by default, prints actual rows with two decimals (
          <code>rows=0.33</code>, useful with loops), and shows <code>Index Searches</code>: how many times an index was descended
          (300,700 in the nested loop above). Older versions print <code>rows=0</code> for that parallel scan and need{" "}
          <code>BUFFERS</code> spelled out.
        </p>
      </Callout>

      <h2>Predict the answer</h2>
      <Trap n={1} title="Actual rows of an inner node" tag="loops" q={<>A node shows <code>(actual … rows=0.50 loops=300700)</code>. How many rows did it produce in total?</>}>
        <p>
          rows is per loop: 0.50 × 300,700 ≈ 150,350. Always multiply by loops before comparing with the estimate. (The parent
          Nested Loop reports 150,000; the 0.50 is itself rounded.)
        </p>
      </Trap>
      <Trap n={2} title="Cost by hand" tag="cost model" q={<>A table has 5,000 pages and 200,000 rows. With default settings, what is the cost of <code>Seq Scan … Filter: (x = 1)</code>?</>}>
        <p>
          5,000 × 1.0 + 200,000 × 0.01 + 200,000 × 0.0025 = 5,000 + 2,000 + 500 = <strong>7,500</strong>.
        </p>
      </Trap>
      <Trap n={3} title="Index exists, Seq Scan chosen" tag="planner" q={<>An index on <code>status</code> exists but EXPLAIN shows a Seq Scan for <code>status = 'active'</code>. Is the index broken?</>}>
        <p>
          No. 99.9% of rows match, so the planner correctly decided reading the whole table once is cheaper. To check the index
          works, try the rare value (<code>'pending'</code>) or, only for debugging, <code>SET enable_seqscan = off</code> and
          compare costs.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="How do you find out why a query is slow?">
        <p>
          <strong>Definition:</strong> EXPLAIN (ANALYZE, BUFFERS) shows the plan the database chose plus what actually happened.{" "}
          <strong>Mechanism:</strong> read inner nodes first; look for big Rows Removed by Filter, estimate vs actual mismatches,
          Seq Scans on large tables, nested loops with huge loops counts, and where time and buffers go.{" "}
          <strong>Trade-off:</strong> ANALYZE runs the query (wrap writes in a rolled-back transaction).{" "}
          <strong>Example:</strong> login by email: Parallel Seq Scan removing 999,999 rows → add an index → Index Scan, 4 buffers.
        </p>
      </QA>
      <QA level="mid" q="Index Scan vs Index Only Scan vs Bitmap Heap Scan?">
        <p>
          Index Scan: descend the index and fetch each matching row from the heap, good for few rows. Index Only Scan: every
          needed column is in the index and the visibility map says pages are all-visible, so the heap is skipped (Heap Fetches
          0). Bitmap: collect matching row locations from one or more indexes into a page bitmap, then read those heap pages in
          physical order once each, good for medium selectivity and for combining indexes with AND/OR.
        </p>
      </QA>
      <QA level="mid" q="Why might the planner choose a sequential scan when an index exists?">
        <p>
          Low selectivity (status = 'active' matches 99.9%), a tiny table, the condition can't use the index (function on the
          column, type mismatch, leading wildcard), or a bad row estimate. A seq scan reads pages in order at seq_page_cost 1;
          index access pays random_page_cost 4 per heap page. Past a few percent of the table, reading everything is cheaper.
        </p>
      </QA>
      <QA level="adv" q="Estimated rows are 1,000 but actual rows are 300,000. What do you do?">
        <p>
          Suspect statistics. Run ANALYZE (stale stats after a bulk change: our join went from a 185 ms nested loop to a 65 ms
          hash join). If the estimate is still wrong, check for correlated columns (CREATE STATISTICS … dependencies), raise the
          column's statistics target for skewed data, and look for expressions the planner can't estimate. Real systems:
          slow-query regressions after big data migrations are very often just missing ANALYZE.
        </p>
      </QA>

      <h2>Try it yourself</h2>
      <Exercise
        title="Read this plan"
        solution={
          <Points>
            <li>An <b>Index Scan</b> on users_status_idx: few rows match, so it descends the index and fetches each row.</li>
            <li>Estimated 967 rows, actual 1,000: close, so the statistics are fine.</li>
            <li>1,000 + 3 = 1,003 pages. Pending users are every 1,000th id, so each sits on a different heap page: 1,000 heap pages plus 3 index pages.</li>
            <li>It would become a Seq Scan once a large share of rows match, as with status = 'active' (99.9%).</li>
          </Points>
        }
      >
        <Code
          id="ex-plan"
          file="plan.txt"
          lang="text"
          code={`Index Scan using users_status_idx on users  (cost=0.42..50.58 rows=967 width=63) (actual time=0.035..0.418 rows=1000.00 loops=1)
  Index Cond: (status = 'pending'::text)
  Index Searches: 1
  Buffers: shared hit=1000 read=3
Execution Time: 0.445 ms`}
        />
        <p>
          (1) Which scan is this and why? (2) Estimated vs actual rows: is the planner well informed? (3) How many pages were
          touched, and why so many for 1,000 rows? (4) What change to the WHERE clause would turn it into a Seq Scan?
        </p>
      </Exercise>
      <Exercise
        title="Predict four plans"
        hint={<>Ask two questions each time: is there a usable index, and what fraction of the table matches?</>}
        solution={
          <>
            <Code
              id="ex-4plans"
              file="psql"
              code={`EXPLAIN (COSTS OFF) SELECT * FROM users WHERE id BETWEEN 100 AND 200;
EXPLAIN (COSTS OFF) SELECT * FROM users WHERE city IN ('Pune', 'Delhi');
EXPLAIN (COSTS OFF) SELECT * FROM users WHERE country = 'IN';
EXPLAIN (COSTS OFF) SELECT city FROM users WHERE city = 'Pune';`}
              output={`                 QUERY PLAN
---------------------------------------------
 Index Scan using users_pkey on users
   Index Cond: ((id >= 100) AND (id <= 200))

                        QUERY PLAN
-----------------------------------------------------------
 Bitmap Heap Scan on users
   Recheck Cond: (city = ANY ('{Pune,Delhi}'::text[]))
   ->  Bitmap Index Scan on users_city_idx
         Index Cond: (city = ANY ('{Pune,Delhi}'::text[]))

            QUERY PLAN
----------------------------------
 Seq Scan on users
   Filter: (country = 'IN'::text)

                  QUERY PLAN
-----------------------------------------------
 Index Only Scan using users_city_idx on users
   Index Cond: (city = 'Pune'::text)`}
            />
            <p>
              101 rows by primary key: Index Scan. 10% of the table: Bitmap. No index on country (and 40% match anyway): Seq
              Scan. Only <code>city</code> is needed and the city index holds it: Index Only Scan.
            </p>
          </>
        }
      >
        <p>
          With the three indexes from this lesson (email, city, status) plus the primary key, predict the scan type for:{" "}
          <code>id BETWEEN 100 AND 200</code>; <code>city IN ('Pune', 'Delhi')</code>; <code>country = 'IN'</code>; and{" "}
          <code>SELECT city … WHERE city = 'Pune'</code>.
        </p>
      </Exercise>

      <Callout kind="do" title="Lab (about 4 hours)">
        <p>
          First the exercises above. Then, on your users table: (1) reproduce every plan on this page and screenshot before/after;
          (2) compute the Seq Scan cost by hand from relpages and reltuples; (3) cause and fix an estimate error with CREATE
          STATISTICS; (4) reproduce the stale-statistics join and its fix. Your timings will differ; the plan shapes should not.
        </p>
        <p>
          Optional extras: the Postgres docs page{" "}
          <a href="https://www.postgresql.org/docs/current/using-explain.html">Using EXPLAIN</a> and Use The Index, Luke chapter 2
          "The Where Clause".
        </p>
      </Callout>

      <Recap
        items={[
          <>Read plans inside-out. cost = startup..total in abstract units; rows = estimate; actual rows are per loop.</>,
          <>Buffers: hit = Postgres cache, read = from OS/disk. Rows Removed by Filter ≫ rows returned = missing index.</>,
          <>Seq Scan (many rows) · Index Scan (few) · Index Only Scan (covered) · Bitmap (medium, or combining indexes).</>,
          <>Cost = pages × seq/random_page_cost + rows × cpu costs. A Seq Scan with an index present can be the right call.</>,
          <>Estimates come from ANALYZE. Estimate vs actual off by 10× → fix statistics before anything else.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain every line of the Parallel Seq Scan plan above: cost, rows, width, actual time, loops, filter, buffers.</>,
          <>You can produce a Seq Scan, an Index Scan, an Index Only Scan and a Bitmap Heap Scan on the users table on demand.</>,
          <>You can say what makes a plan's cost go up (more pages, more rows); computing it by hand is optional, in the Deep box.</>,
          <>You can spot a bad estimate by comparing estimated and actual rows, and name a fix (ANALYZE); reproducing one is optional, in the Deep box.</>,
        ]}
      />
    </>
  );
}

/* ---------- lesson 4: designing indexes ---------- */

function IndexDesignBody() {
  return (
    <>
      <Scenario
        title="Tuning the users table for the real app"
        cast={[
          ["users", "1M rows; 40% IN, 20% US, 10% each UK, DE, BR, JP; 20 cities, each 5%"],
          ["users_country_city_idx", "a composite index on (country, city)"],
          ["login screen", "WHERE lower(email) = …: users type their email in any case"],
          ["admin search", "email LIKE 'user77777%' and LIKE '%77777@mail.com'"],
          ["user list", "oldest first, 20 per page; page 45,001 is the problem"],
          ["pending queue", "only 1,000 users are pending, read constantly"],
        ]}
      >
        <p>
          You know how a B+ tree works and how to read a plan. Now you design indexes for the screens of a real app, measure each
          choice with EXPLAIN, and also measure what indexes cost on every insert. Every plan below is from the same 1M-row users
          table in Postgres 18.
        </p>
      </Scenario>
      <Code
        id="reset"
        file="psql"
        code={`\\i users.sql                                   -- rebuild users from the B+ tree lesson
CREATE INDEX users_email_idx ON users (email);  -- the login index from that lesson
\\di users*                                     -- users_email_idx and users_pkey, nothing else`}
        note={<>Start here. Each demo below drops the index it adds unless a later section needs it, so the list before the exercise at the end is exactly what is left. <code>\i users.sql</code> looks for the file in the folder where you started psql. Start psql from the folder you saved it in (<code>cd</code> there first), or give the full path, for example <code>\i /home/you/db/users.sql</code>.</>}
      />

      <h2>Composite indexes and the leftmost-prefix rule</h2>
      <p>
        An index on <code>(country, city)</code> sorts entries by country first, then by city within each country, like a phone
        book sorted by surname, then first name. So it can find any contiguous range of that order:
      </p>
      <Rows
        title="users_country_city_idx: entries in index order (one row per distinct pair)"
        head={["country", "city", "users"]}
        rows={[
          ["BR", "Recife", "50,000"],
          ["BR", "Rio", "50,000"],
          ["DE", "Berlin", "50,000"],
          ["…", "…", "…"],
          ["IN", "Bengaluru", "50,000"],
          ["IN", "Chennai", "50,000"],
          ["…", "…", "…"],
          ["IN", "Pune", "50,000"],
          ["…", "…", "…"],
          ["US", "Seattle", "50,000"],
        ]}
        hl={[5, 6, 7, 8]}
        note="All of IN is one contiguous block; (IN, Pune) is a block inside it. Pune alone is not a block of this order: it sits inside the IN block only because the data happens to put Pune in India."
      />
      <Stepper code="cc" after={<Code id="cc" file="composite.sql" code={`CREATE INDEX users_country_city_idx ON users (country, city);
-- A: both columns
SELECT * FROM users WHERE country = 'IN' AND city = 'Pune';
-- B: leading column only
SELECT * FROM users WHERE country = 'JP';
-- C: second column only
SELECT count(*) FROM users WHERE city = 'Pune';`} />}>
        <Step line={3} caption={<><b>Both columns</b>: one descent to (IN, Pune), then read a contiguous run. <code>Index Cond: ((country = 'IN') AND (city = 'Pune'))</code>, 45 index pages.</>}>
          <Rows title="plan (trimmed)" head={["node", "detail"]} rows={[["Bitmap Index Scan on users_country_city_idx", "Index Cond: country = 'IN' AND city = 'Pune'"], ["", "Index Searches: 1 · Buffers: shared read=45"], ["Bitmap Heap Scan on users", "rows=50000 · 8 ms"]]} />
        </Step>
        <Step line={5} caption={<><b>Leading column only</b>: still one contiguous block (all of JP). The index is used: this is the <em>leftmost prefix</em> rule.</>}>
          <Rows title="plan (trimmed)" head={["node", "detail"]} rows={[["Bitmap Index Scan on users_country_city_idx", "Index Cond: country = 'JP'"], ["", "Index Searches: 1"], ["Bitmap Heap Scan on users", "rows=100000 · 12 ms"]]} />
        </Step>
        <Step line={7} caption={<><b>Second column only</b>: the classic rule says "can't use the index". Postgres 18 can, with a <b>skip scan</b>: it descends once per distinct country and looks for Pune inside each. <code>Index Searches: 9</code> instead of 1.</>}>
          <Rows title="plan (trimmed)" head={["node", "detail"]} rows={[["Index Only Scan using users_country_city_idx", "Index Cond: city = 'Pune'"], ["", "Index Searches: 9 · Heap Fetches: 0"], ["Aggregate", "2.3 ms"]]} />
        </Step>
        <Step line={7} caption={<>Skip scan pays off only because country has just 6 values. On Postgres 17 or older, or with a high-cardinality leading column (say <code>(email, city)</code>), <code>city = 'Pune'</code> gets a full scan. With index scans disabled, this is the plan you'd get: <code>Parallel Seq Scan … Filter: (city = 'Pune')</code>.</>}>
          <Rows title="without the index (plan trimmed)" head={["node", "detail"]} rows={[["Parallel Seq Scan on users", "Filter: city = 'Pune'"], ["Finalize Aggregate", "cost 18253 vs 1203 with skip scan"]]} />
        </Step>
      </Stepper>
      <Code
        id="skip"
        file="psql"
        code={`EXPLAIN (ANALYZE, BUFFERS) SELECT count(*) FROM users WHERE city = 'Pune';`}
        output={`                                                                      QUERY PLAN
-------------------------------------------------------------------------------------------------------------------------------------------------------
 Aggregate  (cost=1202.98..1202.99 rows=1 width=8) (actual time=2.290..2.291 rows=1.00 loops=1)
   Buffers: shared hit=63 read=10
   ->  Index Only Scan using users_country_city_idx on users  (cost=0.42..1076.98 rows=50400 width=0) (actual time=0.036..1.246 rows=50000.00 loops=1)
         Index Cond: (city = 'Pune'::text)
         Heap Fetches: 0
         Index Searches: 9
         Buffers: shared hit=63 read=10
 Planning:
   Buffers: shared hit=5 read=1
 Planning Time: 0.126 ms
 Execution Time: 2.302 ms`}
        note={<>{PLAN_NOTE} 9 searches for 6 countries: about one per country, plus probes to find where the next country starts.</>}
      />
      <Table
        head={["WHERE clause", "Uses (country, city)?", "Why"]}
        rows={[
          ["country = 'IN' AND city = 'Pune'", "✓", "full prefix, one range"],
          ["city = 'Pune' AND country = 'IN'", "✓", "order inside WHERE doesn't matter"],
          ["country = 'JP'", "✓", "leftmost prefix"],
          ["country IN ('UK', 'DE') AND city LIKE 'L%'", "✓", "a few ranges"],
          ["city = 'Pune'", "PG18: skip scan if few countries; older: ✗", "not a prefix"],
          ["country = 'IN' OR city = 'Pune'", "✗ for the OR half", "OR needs an index for each side (see below)"],
        ]}
      />
      <Callout kind="rule" title="Ordering columns in a composite index">
        <p>
          Columns tested with <code>=</code> first, the range or ORDER BY column last. Among equality columns, put the one most
          queries filter on first, so more queries can use the prefix. "Most selective first" is a myth for equality: (country,
          city) and (city, country) are equally fast for <code>country = … AND city = …</code>; what differs is which single-column
          queries each can serve.
        </p>
      </Callout>
      <Deep title="The same in MySQL (per the MySQL 8 manual)">
        <p>
          MySQL 8.0.13+ also has a skip scan; EXPLAIN shows <code>Using index for skip scan</code>. InnoDB secondary indexes
          silently end with the primary key columns, so <code>(country, city)</code> on InnoDB really stores{" "}
          <code>(country, city, id)</code>.
        </p>
      </Deep>

      <h2>A function on the column hides the index</h2>
      <p>
        Users type <code>User777777@Mail.com</code>, so the login query compares <code>lower(email)</code>. The index holds{" "}
        <code>email</code>, sorted as typed; it knows nothing about <code>lower(email)</code>.
      </p>
      <Compare>
        <Side kind="bad" title="Index on email: not usable">
          <Code
            id="lw1"
            file="psql"
            code={`EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users
WHERE lower(email) = 'user777777@mail.com';`}
            output={` Gather  (cost=1000.00..19742.00 rows=5000 width=63)
         (actual time=28.067..36.497 rows=1.00 loops=1)
   Workers Planned: 2
   ->  Parallel Seq Scan on users
         Filter: (lower(email) = 'user777777@mail.com'::text)
         Rows Removed by Filter: 333333
         Buffers: shared hit=11992
 Execution Time: 36.502 ms`}
            note="Trimmed. rows=5000 is a blind guess (0.5%): there are no statistics on lower(email) either."
          />
        </Side>
        <Side kind="good" title="Expression index: usable">
          <Code
            id="lw2"
            file="psql"
            code={`CREATE INDEX users_lower_email_idx ON users (lower(email));
ANALYZE users;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users
WHERE lower(email) = 'user777777@mail.com';
DROP INDEX users_lower_email_idx;   -- done with this demo`}
            output={` Index Scan using users_lower_email_idx on users
   (cost=0.42..8.44 rows=1 width=63)
   (actual time=0.025..0.025 rows=1.00 loops=1)
   Index Cond: (lower(email) = 'user777777@mail.com'::text)
   Index Searches: 1
   Buffers: shared hit=1 read=3
 Execution Time: 0.030 ms
DROP INDEX`}
            note="Trimmed. ANALYZE also gathers statistics on the expression, so the estimate becomes 1."
          />
        </Side>
      </Compare>
      <p>
        The same applies to <code>WHERE created_at::date = '2025-06-01'</code>, <code>WHERE id + 0 = 42</code>,{" "}
        <code>WHERE upper(name) = …</code>. Either index the exact expression, or rewrite the query so the bare column is
        compared: <code>created_at &gt;= '2025-06-01' AND created_at &lt; '2025-06-02'</code>.
      </p>

      <h2>LIKE: prefix yes, suffix no</h2>
      <Code
        id="lk1"
        file="psql"
        code={`EXPLAIN (ANALYZE, BUFFERS) SELECT email FROM users WHERE email LIKE 'user77777%';`}
        output={` Gather  (cost=1000.00..18210.33 rows=100 width=19) (actual time=2.647..21.953 rows=11.00 loops=1)
   Workers Planned: 2
   Workers Launched: 2
   Buffers: shared hit=11992
   ->  Parallel Seq Scan on users  (cost=0.00..17200.33 rows=42 width=19) (actual time=11.765..17.119 rows=3.67 loops=3)
         Filter: (email ~~ 'user77777%'::text)
         Rows Removed by Filter: 333330
         Buffers: shared hit=11992
 Execution Time: 21.960 ms`}
        note="Surprise: a prefix search, an index on email, and still a Seq Scan."
      />
      <Callout kind="trap" title="Trap: collation">
        <p>
          This database uses the <code>en_US.UTF-8</code> collation, whose sort order is linguistic (case and punctuation are
          weighed in stages), so "starts with user77777" is not guaranteed to be one contiguous range of the index. Postgres only
          turns <code>LIKE 'abc%'</code> into a range when the index sorts byte by byte: the <code>C</code> collation, or an index
          built with <code>text_pattern_ops</code>.
        </p>
        <p>
          Check yours with <code>SELECT datcollate FROM pg_database WHERE datname = current_database();</code> (here:{" "}
          <code>en_US.UTF-8</code>; <code>SHOW lc_collate</code> no longer exists since Postgres 16). With <code>C</code> or{" "}
          <code>C.UTF-8</code> (Postgres 17's built-in <code>pg_c_utf8</code>), the plain index already handles a prefix LIKE;
          checked on a copy of the column.
        </p>
      </Callout>
      <Compare>
        <Side kind="good" title="Prefix with text_pattern_ops">
          <Code
            id="lk2"
            file="psql"
            code={`CREATE INDEX users_email_pattern_idx
  ON users (email text_pattern_ops);
EXPLAIN (ANALYZE, BUFFERS) SELECT email FROM users
WHERE email LIKE 'user77777%';`}
            output={` Index Only Scan using users_email_pattern_idx on users
   (actual time=0.029..0.029 rows=11.00 loops=1)
   Index Cond: ((email ~>=~ 'user77777'::text)
            AND (email ~<~ 'user77778'::text))
   Filter: (email ~~ 'user77777%'::text)
   Heap Fetches: 0
   Buffers: shared hit=1 read=3
 Execution Time: 0.035 ms`}
            note="Trimmed. The prefix became a range: ≥ 'user77777' and < 'user77778'."
          />
        </Side>
        <Side kind="bad" title="Suffix: no B+ tree can help">
          <Code
            id="lk3"
            file="psql"
            code={`EXPLAIN (ANALYZE, BUFFERS) SELECT email FROM users
WHERE email LIKE '%77777@mail.com';
DROP INDEX users_email_pattern_idx;   -- done with LIKE`}
            output={` Gather (actual time=3.881..17.153 rows=10.00 loops=1)
   ->  Parallel Seq Scan on users
         Filter: (email ~~ '%77777@mail.com'::text)
         Rows Removed by Filter: 333330
         Buffers: shared hit=11992
 Execution Time: 17.158 ms
DROP INDEX`}
            note="Trimmed. Even with text_pattern_ops: a leading % can start anywhere in the sort order."
          />
        </Side>
      </Compare>
      <p>
        MySQL's B+ tree indexes follow the same prefix-only rule. For "contains" searches, and for data that has no single sort
        order at all, Postgres has other index types.
      </p>

      <h2>Beyond the B+ tree: GIN, GiST and BRIN</h2>
      <p>
        A B+ tree needs values that sort in one line. Some data doesn't: a JSON document holds many keys, a text holds many
        words, a time range overlaps other ranges. Postgres has an index type for each shape:
      </p>
      <Table
        head={["Index", "Idea", "Use it for", "Example"]}
        rows={[
          ["GIN (generalized inverted index)", "one entry per element inside a value, like a book's index of words → pages", "jsonb, arrays, full-text search (tsvector), trigrams for LIKE '%x%'", "prefs @> '{\"tags\": [\"beta\"]}'"],
          ["GiST (generalized search tree)", "a tree of bounding boxes or ranges that may overlap", "ranges, geometry and geo data, nearest-neighbour; EXCLUDE constraints", "no two bookings of a room overlap"],
          ["BRIN (block range index)", "the min and max of each run of 128 pages: tiny, but coarse", "huge append-only tables whose column follows the physical order", "created_at on a billion-row log table"],
        ]}
      />
      <p>
        How tiny is BRIN? Our users rows were inserted in <code>created_at</code> order, so BRIN fits them well. Build both kinds on
        that column and compare their sizes:
      </p>
      <Code
        id="brin"
        file="psql"
        code={`CREATE INDEX users_created_brin  ON users USING brin (created_at);
CREATE INDEX users_created_btree ON users (created_at);
SELECT pg_size_pretty(pg_relation_size('users_created_brin'))  AS brin,
       pg_size_pretty(pg_relation_size('users_created_btree')) AS btree;
DROP INDEX users_created_brin, users_created_btree;   -- the next demos don't need them`}
        output={`CREATE INDEX
CREATE INDEX
 brin  | btree
-------+-------
 24 kB | 21 MB
(1 row)

DROP INDEX`}
        note="Run on Postgres 18 on the fresh 1M-row users table. The B-tree stores one entry per row; BRIN stores one min/max pair per 128 pages, about 900 times smaller. The price: BRIN only says which page ranges might match, so Postgres must read those pages and recheck every row."
      />
      <p>
        One GIN example. The app stores each user's settings as <code>jsonb</code> in a side table, and the beta-features
        screen asks for the 1,000 users tagged "beta":
      </p>
      <Code
        id="gin"
        file="psql"
        code={`CREATE TABLE user_prefs AS
SELECT id AS user_id,
       jsonb_build_object(
         'lang', (ARRAY['en','hi','ta','bn','mr'])[id % 5 + 1],
         'tags', CASE WHEN id % 1000 = 0 THEN '["beta","dark_mode"]'::jsonb
                      ELSE '["dark_mode"]'::jsonb END) AS prefs
FROM users;
VACUUM ANALYZE user_prefs;
SET max_parallel_workers_per_gather = 0;   -- one process, easier to read
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT count(*) FROM user_prefs WHERE prefs @> '{"tags": ["beta"]}';

CREATE INDEX user_prefs_gin ON user_prefs USING gin (prefs);
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT count(*) FROM user_prefs WHERE prefs @> '{"tags": ["beta"]}';
RESET max_parallel_workers_per_gather;
DROP TABLE user_prefs;                     -- done with the demo`}
        output={`                                  QUERY PLAN
-------------------------------------------------------------------------------
 Aggregate (actual time=84.683..84.683 rows=1.00 loops=1)
   Buffers: shared hit=2398 read=8989
   ->  Seq Scan on user_prefs (actual time=0.134..84.630 rows=1000.00 loops=1)
         Filter: (prefs @> '{"tags": ["beta"]}'::jsonb)
         Rows Removed by Filter: 999000
         Buffers: shared hit=2398 read=8989
 Execution Time: 84.696 ms

                                           QUERY PLAN
-------------------------------------------------------------------------------------------------
 Aggregate (actual time=3.698..3.698 rows=1.00 loops=1)
   Buffers: shared hit=500 read=766
   ->  Bitmap Heap Scan on user_prefs (actual time=2.814..3.673 rows=1000.00 loops=1)
         Recheck Cond: (prefs @> '{"tags": ["beta"]}'::jsonb)
         Heap Blocks: exact=1000
         Buffers: shared hit=500 read=766
         ->  Bitmap Index Scan on user_prefs_gin (actual time=2.739..2.739 rows=1000.00 loops=1)
               Index Cond: (prefs @> '{"tags": ["beta"]}'::jsonb)
               Index Searches: 1
               Buffers: shared hit=266
 Execution Time: 3.709 ms`}
        note={<>{PLAN_NOTE} Command tags and planning lines trimmed. <code>@&gt;</code> means "contains". The GIN index (4.3 MB) lists, for each key and value inside the documents, which rows hold it, so "beta" leads straight to its 1,000 rows: 85 ms → 3.7 ms.</>}
      />

      <h2>Covering indexes: skip the table entirely</h2>
      <p>
        The login screen needs <code>email</code> and <code>name</code>. With an index on <code>email</code> alone, Postgres
        finds the entry and then fetches the heap page for the name. <code>INCLUDE</code> stores extra columns in the leaf
        entries (not in the sort key), so the index alone answers the query:
      </p>
      <Compare>
        <Side kind="plain" title="(email): Index Scan + heap">
          <Code
            id="inc1"
            file="psql"
            code={`EXPLAIN (ANALYZE, BUFFERS)
SELECT email, name FROM users
WHERE email = 'user777777@mail.com';`}
            output={` Index Scan using users_email_idx on users
   (cost=0.42..8.44 rows=1 width=30)
   Index Cond: (email = 'user777777@mail.com'::text)
   Buffers: shared hit=1 read=3`}
            note="Trimmed. 3 index pages + 1 heap page."
          />
        </Side>
        <Side kind="good" title="(email) INCLUDE (name): Index Only">
          <Code
            id="inc2"
            file="psql"
            code={`DROP INDEX users_email_idx;
CREATE INDEX users_email_idx ON users (email) INCLUDE (name);
VACUUM ANALYZE users;
EXPLAIN (ANALYZE, BUFFERS)
SELECT email, name FROM users
WHERE email = 'user777777@mail.com';`}
            output={` Index Only Scan using users_email_idx on users
   (cost=0.42..4.44 rows=1 width=30)
   Index Cond: (email = 'user777777@mail.com'::text)
   Heap Fetches: 0
   Buffers: shared hit=1 read=3`}
            note="Trimmed. No heap visit; estimated cost halves (8.44 → 4.44), because VACUUM just marked every page all-visible."
          />
        </Side>
      </Compare>
      <p>
        The index grew from 39 MB to 47 MB to carry the names. On one-row lookups the saving is one page; on range queries that
        return thousands of rows it saves thousands of random heap reads. VACUUM matters: index-only scans need the visibility
        map to say the pages are all-visible.
      </p>
      <Callout kind="warn" title="The saving needs an all-visible table">
        <p>
          The cost only halves because the table was just vacuumed. On pages changed since the last VACUUM, Postgres can't trust
          the index alone and must visit the heap to check the row is visible (<code>Heap Fetches</code> climbs), and the planner
          prices that in. On a busy table that autovacuum hasn't caught up with, the index-only scan saves little.
        </p>
      </Callout>

      <h2>Partial indexes: index only the rows you query</h2>
      <p>
        The admin "pending queue" asks <code>WHERE status = 'pending' ORDER BY created_at LIMIT 20</code>. Only 1,000 of a million
        users are pending, so index just them:
      </p>
      <Code
        id="part"
        file="psql"
        code={`CREATE INDEX users_pending_idx ON users (created_at) WHERE status = 'pending';
CREATE INDEX users_status_created_idx ON users (status, created_at);   -- for comparison
SELECT relname AS index, pg_size_pretty(pg_relation_size(oid)) AS size
FROM pg_class WHERE relname IN ('users_pending_idx', 'users_status_created_idx') ORDER BY relname;

DROP INDEX users_status_created_idx;
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, created_at FROM users WHERE status = 'pending' ORDER BY created_at LIMIT 20;`}
        output={`          index           | size
--------------------------+-------
 users_pending_idx        | 40 kB
 users_status_created_idx | 30 MB

                                                                QUERY PLAN
------------------------------------------------------------------------------------------------------------------------------------------
 Limit  (cost=0.28..1.23 rows=20 width=16) (actual time=0.012..0.024 rows=20.00 loops=1)
   Buffers: shared hit=20 read=2
   ->  Index Scan using users_pending_idx on users  (cost=0.28..54.27 rows=1133 width=16) (actual time=0.012..0.023 rows=20.00 loops=1)
         Index Searches: 1
         Buffers: shared hit=20 read=2
 Planning:
   Buffers: shared hit=32 read=1
 Planning Time: 0.084 ms
 Execution Time: 0.029 ms`}
        note="40 kB instead of 30 MB, and inserts of active users never touch it. A query for status = 'active' can't use it (its WHERE doesn't imply the index's WHERE)."
      />
      <p>
        Partial unique indexes enforce rules on a subset, like the library's "one open loan per copy" in <a href="#/dbms/er-to-tables">From ER diagram to tables</a>. MySQL has no
        partial indexes (per the MySQL 8 manual); the usual workaround is a generated column that is NULL for the rows you
        don't care about.
      </p>

      <h2>ORDER BY … LIMIT: let the index do the sorting</h2>
      <Compare>
        <Side kind="bad" title="No index on created_at: sort 1M rows">
          <Code
            id="so1"
            file="psql"
            code={`EXPLAIN (ANALYZE, BUFFERS)
SELECT id, email FROM users
ORDER BY created_at DESC LIMIT 10;`}
            output={` Limit (actual time=38.546..39.539 rows=10.00 loops=1)
   ->  Gather Merge
         ->  Sort
               Sort Key: created_at DESC
               Sort Method: top-N heapsort  Memory: 26kB
               ->  Parallel Seq Scan on users
                     Buffers: shared hit=11992
 Execution Time: 39.545 ms`}
            note="Trimmed. Reads all 1M rows to keep the top 10."
          />
        </Side>
        <Side kind="good" title="Index (created_at, id): read 10 entries">
          <Code
            id="so2"
            file="psql"
            code={`CREATE INDEX users_created_idx ON users (created_at, id);
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, email FROM users
ORDER BY created_at DESC LIMIT 10;`}
            output={` Limit (actual time=0.015..0.016 rows=10.00 loops=1)
   Buffers: shared hit=1 read=3
   ->  Index Scan Backward using users_created_idx on users
         Index Searches: 1
         Buffers: shared hit=1 read=3
 Execution Time: 0.021 ms`}
            note="Trimmed. B+ tree leaves are linked both ways, so DESC just walks backwards."
          />
        </Side>
      </Compare>

      <h2>Pagination: OFFSET vs keyset</h2>
      <p>
        The user list shows 20 users per page, oldest first. Page 45,001 with OFFSET means "produce 900,020 rows in order and throw
        away the first 900,000":
      </p>
      <Code
        id="off"
        file="psql"
        code={`EXPLAIN (ANALYZE, BUFFERS)
SELECT id, email, created_at FROM users ORDER BY created_at, id LIMIT 20 OFFSET 900000;`}
        output={`                                                                    QUERY PLAN
---------------------------------------------------------------------------------------------------------------------------------------------------
 Limit  (cost=52313.09..52314.26 rows=20 width=35) (actual time=78.289..78.291 rows=20.00 loops=1)
   Buffers: shared hit=10784 read=3454 written=44
   ->  Index Scan using users_created_idx on users  (cost=0.42..58125.61 rows=1000000 width=35) (actual time=0.009..62.742 rows=900020.00 loops=1)
         Index Searches: 1
         Buffers: shared hit=10784 read=3454 written=44
 Planning Time: 0.011 ms
 Execution Time: 78.298 ms`}
        note={<>{PLAN_NOTE} An earlier run, while other work was competing for the cache, took 832 ms. The cost grows with the page number.</>}
      />
      <p>
        <strong>Keyset pagination</strong> (also called the seek method) remembers the last row the user saw and asks for rows
        after it. The last row of the previous page was id 900000, created 2025-09-17 00:00:
      </p>
      <Stepper code="key" after={
      <Code
        id="key"
        file="psql"
        code={`EXPLAIN (ANALYZE, BUFFERS)
SELECT id, email, created_at FROM users
WHERE (created_at, id) > ('2025-09-17 00:00+05:30', 900000)
ORDER BY created_at, id LIMIT 20;`}
        output={`                                                                 QUERY PLAN
--------------------------------------------------------------------------------------------------------------------------------------------
 Limit  (cost=0.42..5.45 rows=20 width=35) (actual time=0.011..0.013 rows=20.00 loops=1)
   Buffers: shared hit=3 read=1 written=1
   ->  Index Scan using users_created_idx on users  (cost=0.42..24919.63 rows=99126 width=35) (actual time=0.010..0.012 rows=20.00 loops=1)
         Index Cond: (ROW(created_at, id) > ROW('2025-09-17 00:00:00+05:30'::timestamp with time zone, 900000))
         Index Searches: 1
         Buffers: shared hit=3 read=1 written=1
 Planning Time: 0.041 ms
 Execution Time: 0.023 ms`}
        note="Both queries return the same first rows (900001, 900002, 900003; checked). 78 ms → 0.02 ms, and it stays that fast on any page."
      />
      }>
        <Step line={3} caption={<>The row comparison <code>(created_at, id) &gt; (…, 900000)</code> matches the index order exactly, so it becomes an <code>Index Cond</code>: one descent lands on the first row after the bookmark.</>}>
          <Rows title="index users_created_idx around the bookmark" head={["created_at", "id", ""]} rows={[["2025-09-16 23:59", 899999, ""], ["2025-09-17 00:00", 900000, "← last row of previous page"], ["2025-09-17 00:01", 900001, "← descent lands here"], ["2025-09-17 00:02", 900002, ""], ["…", "…", ""]]} hl={[3]} dim={[1, 2]} />
        </Step>
        <Step line={4} caption={<>Walk 20 entries along the leaf chain and stop. OFFSET instead walked 900,020 entries, fetching each row, to discard 900,000 of them.</>}>
          <Rows title="what each method reads" head={["method", "index entries walked", "buffers", "time"]} rows={[["OFFSET 900000", "900,020", "14,238", "78 ms"], ["keyset", "20", "4", "0.02 ms"]]} hl={[2]} />
        </Step>
      </Stepper>
      <Callout kind="tip" title="Why id is in the key">
        <p>
          <code>created_at</code> alone may have ties; two users created in the same second would be skipped or repeated across
          pages. Adding the unique <code>id</code> as a tie-breaker makes the order total. Trade-off: keyset can't jump to "page
          45,001" directly, only next/previous; that suits infinite scroll and APIs (cursor-based pagination), not numbered page
          links.
        </p>
      </Callout>

      <h2>When the index is silently skipped: OR and implicit casts</h2>
      <Compare>
        <Side kind="bad" title="OR with an unindexed side">
          <Code
            id="or1"
            file="psql"
            code={`EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users
WHERE email = 'user42@mail.com' OR name = 'User 99';`}
            output={` Gather (actual time=0.071..19.382 rows=2.00 loops=1)
   ->  Parallel Seq Scan on users
         Filter: ((email = 'user42@mail.com'::text)
               OR (name = 'User 99'::text))
         Rows Removed by Filter: 333333
         Buffers: shared hit=11483 read=509 written=251
 Execution Time: 19.387 ms`}
            note="Trimmed. name has no index, so the name half needs a full scan, and the email index is useless for it."
          />
        </Side>
        <Side kind="good" title="OR with both sides indexed">
          <Code
            id="or2"
            file="psql"
            code={`EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users
WHERE email = 'user42@mail.com' OR id = 99;`}
            output={` Bitmap Heap Scan on users
   Recheck Cond: ((email = 'user42@mail.com'::text) OR (id = 99))
   Heap Blocks: exact=2
   ->  BitmapOr
         ->  Bitmap Index Scan on users_email_idx
               Index Cond: (email = 'user42@mail.com'::text)
         ->  Bitmap Index Scan on users_pkey
               Index Cond: (id = 99)
 Execution Time: 0.039 ms`}
            note="Trimmed. Two bitmaps OR'ed together. Users 42 and 99 sit at ctids (0,42) and (1,8), so two heap pages are read."
          />
        </Side>
      </Compare>
      <Compare>
        <Side kind="bad" title="Comparing a bigint to a numeric">
          <Code
            id="cast1"
            file="psql"
            code={`EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM users
WHERE id = 777777.0;`}
            output={` Gather (actual time=17.338..18.183 rows=1.00 loops=1)
   ->  Parallel Seq Scan on users
         Filter: ((id)::numeric = 777777.0)
         Rows Removed by Filter: 333333
 Execution Time: 18.186 ms`}
            note="Trimmed. Postgres converts the column to numeric, which the bigint index can't serve."
          />
        </Side>
        <Side kind="good" title="Same type (a quoted literal is fine)">
          <Code
            id="cast2"
            file="psql"
            code={`EXPLAIN SELECT * FROM users
WHERE id = '777777';`}
            output={` Index Scan using users_pkey on users
   (cost=0.42..8.44 rows=1 width=63)
   Index Cond: (id = '777777'::bigint)`}
            note="An untyped literal is converted to the column's type, so the index works."
          />
        </Side>
      </Compare>
      <p>
        Watch for the cast landing on the column: <code>(id)::numeric</code> in the Filter line is the tell. It happens with
        ORM parameters typed as decimal, or comparing a varchar column to a number. In MySQL the classic case is a string column
        compared with a number, <code>WHERE phone = 9820011111</code>: MySQL converts every row's phone to a number and can't use
        the index (per the MySQL 8 manual, "Type Conversion in Expression Evaluation").
      </p>

      <h2>Every index has a price: writes</h2>
      <p>
        Each insert must add an entry to every index on the table (and each update that changes an indexed column, or moves the
        row, too). Measured: insert the same 200,000 users into three empty copies of the table with 0, 3 and 6 indexes.
      </p>
      <Deep title="The measurement script and its raw output">
      <Code
        id="wcost"
        file="psql"
        code={`CREATE TABLE w0 (LIKE users);                       -- no indexes
CREATE TABLE w3 (LIKE users);                       -- PK + email + (country, city)
ALTER TABLE w3 ADD PRIMARY KEY (id);
CREATE INDEX ON w3 (email);
CREATE INDEX ON w3 (country, city);
CREATE TABLE w6 (LIKE users);                       -- the same 3 + 3 more
ALTER TABLE w6 ADD PRIMARY KEY (id);
CREATE INDEX ON w6 (email);
CREATE INDEX ON w6 (country, city);
CREATE INDEX ON w6 (lower(email));
CREATE INDEX ON w6 (created_at, id);
CREATE INDEX ON w6 (name);
\\timing on
INSERT INTO w0 SELECT * FROM users WHERE id <= 200000;
INSERT INTO w3 SELECT * FROM users WHERE id <= 200000;
INSERT INTO w6 SELECT * FROM users WHERE id <= 200000;
\\timing off
SELECT relname,
       pg_size_pretty(pg_relation_size(oid)) AS table_size,
       pg_size_pretty(pg_indexes_size(oid))  AS index_size
FROM pg_class WHERE relname IN ('w0', 'w3', 'w6') ORDER BY relname;`}
        output={`INSERT 0 200000
Time: 369.995 ms
INSERT 0 200000
Time: 1781.912 ms (00:01.782)
INSERT 0 200000
Time: 3743.759 ms (00:03.744)

 relname | table_size | index_size
---------+------------+------------
 w0      | 18 MB      | 0 bytes
 w3      | 18 MB      | 19 MB
 w6      | 18 MB      | 49 MB`}
        note="Four runs gave 0.29–0.37 s, 1.72–1.81 s and 3.74–4.06 s. Text indexes with a linguistic collation (email, name) are the expensive ones; your ratios will differ, the direction won't."
      />
      </Deep>
      <Table
        head={["Indexes", "Insert 200k rows", "vs no index", "Index disk"]}
        rows={[
          ["0", "0.37 s", "1×", "0"],
          ["3", "1.78 s", "≈ 5×", "19 MB"],
          ["6", "3.74 s", "≈ 10×", "49 MB (2.7× the table)"],
        ]}
      />
      <Points>
        <li>Indexes also compete for RAM: 49 MB of indexes is 49 MB less cache for table pages.</li>
        <li>
          Drop indexes nothing uses: <code>pg_stat_user_indexes.idx_scan = 0</code> after weeks of traffic is a strong hint (check
          replicas too). But <strong>never</strong> drop one that backs a PRIMARY KEY, UNIQUE or EXCLUDE constraint, even at zero
          scans: the index <em>is</em> the constraint. Drop the index behind an EXCLUDE "no overlapping bookings" rule and double
          booking comes back. The query below flags them.
        </li>
        <li>
          "Zero scans" only counts since the statistics were last reset, and <code>pg_stat_reset()</code> sets every counter in
          the database back to 0. Before you trust a zero, check when that happened:{" "}
          <code>SELECT stats_reset FROM pg_stat_database WHERE datname = current_database();</code> (NULL means never reset). A
          reset yesterday makes "0 scans" mean nothing.
        </li>
        <li>For a big one-off load: load first, create indexes after. Building an index once is far cheaper than a million inserts into it.</li>
      </Points>
      <Code
        id="unused"
        file="psql"
        code={`CREATE INDEX users_name_idx ON users (name);          -- an index nobody queries
SELECT s.indexrelname AS index, s.idx_scan,
       i.indisunique AS is_unique,
       c.contype     AS backs_constraint            -- p = primary key, u = unique, x = exclude
FROM pg_stat_user_indexes s
JOIN pg_index i           ON i.indexrelid = s.indexrelid
LEFT JOIN pg_constraint c ON c.conindid  = s.indexrelid
                         AND c.conrelid  = s.relid   -- only constraints on this table
WHERE s.relname = 'users'
ORDER BY s.indexrelname;
DROP INDEX users_name_idx;`}
        output={`CREATE INDEX
     index      | idx_scan | is_unique | backs_constraint
----------------+----------+-----------+------------------
 users_name_idx |        0 | f         |
 users_pkey     |        0 | t         | p
(2 rows)

DROP INDEX`}
        note="Run on a freshly built users table. Both show zero scans, but only users_name_idx is safe to drop: users_pkey is the primary key. The conrelid line matters: a foreign key on another table that references users also points at users_pkey through conindid, and without the line it would add a duplicate row."
      />

      <h2>Random UUID primary keys</h2>
      <p>
        A new row's key decides <em>where</em> in the B+ tree it goes. Sequential keys (1, 2, 3… or time-ordered UUIDv7) always land
        on the rightmost leaf: one hot page in memory, and splits that leave full pages behind. Random UUIDv4 keys land on a
        random leaf every time: any leaf may need to be read from disk, and leaves split half-empty all over the tree.
      </p>
      <Code
        id="uuid"
        file="psql"
        code={`CREATE EXTENSION pgstattuple;
CREATE TABLE evb (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, n int);
CREATE TABLE ev4 (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, n int);   -- random
CREATE TABLE ev7 (id uuid DEFAULT uuidv7() PRIMARY KEY, n int);            -- time-ordered (PG18)
INSERT INTO evb (n) SELECT g FROM generate_series(1, 1000000) g;
INSERT INTO ev4 (n) SELECT g FROM generate_series(1, 1000000) g;
INSERT INTO ev7 (n) SELECT g FROM generate_series(1, 1000000) g;

SELECT c.relname AS index, pg_size_pretty(pg_relation_size(c.oid)) AS size,
       round(s.avg_leaf_density::numeric, 1) AS leaf_fill_pct
FROM pg_class c, LATERAL pgstatindex(c.oid::regclass) s
WHERE c.relname IN ('evb_pkey', 'ev4_pkey', 'ev7_pkey') ORDER BY c.relname DESC;`}
        output={`  index   | size  | leaf_fill_pct
----------+-------+---------------
 evb_pkey | 21 MB |          90.0
 ev7_pkey | 30 MB |          90.0
 ev4_pkey | 38 MB |          72.0`}
        note="The inserts took about 2.1 s, 3.4 s and 2.7 s here. UUIDv7 values start with the time, e.g. 01a2213d-85ce-7888-…, so consecutive rows sort together."
      />
      <Flow
        caption={<>Where each new key goes. Sequential keys only ever touch the right edge; random keys touch every leaf, so more of the index must stay in memory and pages split half-empty.</>}
        chart={`flowchart TD
  subgraph SEQ ["bigint / UUIDv7"]
    R1["root"] --> A1["full leaf"]
    R1 --> B1["full leaf"]
    R1 --> C1["rightmost leaf<br/>every insert lands here"]
  end
  subgraph RND ["UUIDv4"]
    R2["root"] --> A2["leaf 72% full<br/>insert"]
    R2 --> B2["leaf 72% full<br/>insert"]
    R2 --> C2["leaf 72% full<br/>insert"]
  end`}
      />
      <p>
        In Postgres only that one index suffers; the heap still appends at the end. In <strong>InnoDB it is worse</strong> (per the
        MySQL 8 manual): the table itself is the primary-key B+ tree, so random keys scatter the <em>rows</em>, cause page splits
        in the table, and the 16-byte key is copied into every secondary index entry. The manual notes that pages fill to about
        15/16 with sequential inserts but anywhere from 1/2 to 15/16 with random ones. Fixes: a bigint identity key (expose a
        separate random public id if you need unguessable URLs), UUIDv7, or in MySQL <code>UUID_TO_BIN(uuid, 1)</code>, which
        reorders a time-based UUID's bytes so it sorts by time.
      </p>

      <h2>Exercise: predict the plan</h2>
      <p>
        Indexes on the table now: <code>users_pkey (id)</code>, <code>(country, city)</code>, <code>(email) INCLUDE (name)</code>,{" "}
        <code>(created_at, id)</code>, and the partial <code>(created_at) WHERE status = 'pending'</code>. For each query, predict
        Seq Scan, Index Scan, Index Only Scan or Bitmap Heap Scan, then reveal the real plan.
      </p>
      <Trap n={1} title="Primary key lookup" tag="predict" code={`SELECT * FROM users WHERE id = 42;`} output={`              QUERY PLAN
--------------------------------------
 Index Scan using users_pkey on users
   Index Cond: (id = 42)`}>
        <p>One row by a unique key: descend the PK index, fetch the heap row. (Plans shown with <code>EXPLAIN (COSTS OFF)</code>.)</p>
      </Trap>
      <Trap n={2} title="Only the key column" tag="predict" code={`SELECT id FROM users WHERE id < 5000;`} output={`                QUERY PLAN
-------------------------------------------
 Index Only Scan using users_pkey on users
   Index Cond: (id < 5000)`}>
        <p>Only <code>id</code> is needed and the PK index holds it; the table was vacuumed, so the heap is skipped.</p>
      </Trap>
      <Trap n={3} title="5% of the table, both index columns" tag="predict" code={`SELECT * FROM users WHERE country = 'UK' AND city = 'Leeds';`} output={`                               QUERY PLAN
-------------------------------------------------------------------------
 Bitmap Heap Scan on users
   Recheck Cond: ((country = 'UK'::text) AND (city = 'Leeds'::text))
   ->  Bitmap Index Scan on users_country_city_idx
         Index Cond: ((country = 'UK'::text) AND (city = 'Leeds'::text))`}>
        <p>50,000 rows spread over every page: too many for an Index Scan, so a bitmap reads the pages in order.</p>
      </Trap>
      <Trap n={4} title="A function on the column" tag="predict" code={`SELECT * FROM users WHERE upper(email) = 'USER42@MAIL.COM';`} output={`                        QUERY PLAN
----------------------------------------------------------
 Gather
   Workers Planned: 2
   ->  Parallel Seq Scan on users
         Filter: (upper(email) = 'USER42@MAIL.COM'::text)`}>
        <p>No index on <code>upper(email)</code>; the email index can't help. Seq Scan.</p>
      </Trap>
      <Trap n={5} title="A recent date range" tag="predict" code={`SELECT * FROM users WHERE created_at >= '2025-11-20';`} output={`                                     QUERY PLAN
-------------------------------------------------------------------------------------
 Index Scan using users_created_idx on users
   Index Cond: (created_at >= '2025-11-20 00:00:00+05:30'::timestamp with time zone)`}>
        <p>
          7,841 users (the data ends at 2025-11-25 10:40 IST). The leading column of <code>(created_at, id)</code> serves the
          range, and because created_at grows with the insert order, those rows sit together at the end of the heap, so a plain
          Index Scan reads them page after page. On a table whose rows were shuffled (the stale-statistics demo followed by{" "}
          <code>VACUUM FULL</code>), the same query became a Bitmap Heap Scan: physical order is part of the cost.
        </p>
        <p>
          The count depends on your session's <code>TimeZone</code>: <code>'2025-11-20'</code> means midnight in <em>your</em>{" "}
          zone. With Asia/Kolkata (+05:30) it is 7,841; with UTC, 7,511.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="What does an index cost?">
        <p>
          <strong>Definition:</strong> extra storage plus extra work on every write. <strong>Mechanism:</strong> every insert adds
          an entry to every index, updates of indexed columns add more, indexes take disk and cache. <strong>Trade-off:</strong>{" "}
          faster reads of the indexed paths vs slower writes and less memory for data. <strong>Example:</strong> 200k inserts took
          0.37 s with no index, 1.78 s with 3, 3.74 s with 6; the 6 indexes used 2.7× the table's disk.
        </p>
      </QA>
      <QA level="basic" q="What is the leftmost-prefix rule?">
        <p>
          A composite index on (a, b, c) is sorted by a, then b, then c, so it serves conditions on a, on a and b, or on a, b and c
          (and ORDER BY in that order), but not on b alone or c alone. Example: (country, city) serves country = 'JP' but classically
          not city = 'Pune'. Modern twist: Postgres 18 and MySQL 8.0.13+ can skip-scan when the leading column has few distinct
          values; our city = 'Pune' used 9 index searches.
        </p>
      </QA>
      <QA level="mid" q="What is a covering index?">
        <p>
          An index that contains every column a query needs, so the database answers from the index alone (Postgres: Index Only
          Scan with Heap Fetches 0). In Postgres add non-key columns with INCLUDE; in MySQL add them as trailing key columns, and
          remember every InnoDB secondary already contains the PK. Cost: a bigger index. Example: (email) INCLUDE (name) for the
          login lookup: 39 MB → 47 MB, heap visit gone.
        </p>
      </QA>
      <QA level="mid" q="When is an index not used even though it exists?">
        <p>
          A function or cast on the column (lower(email), id = 777777.0), a leading wildcard (LIKE '%x'), a non-C collation for
          LIKE prefixes without text_pattern_ops, an OR with an unindexed side, a condition on a non-leading column without skip
          scan, low selectivity (status = 'active'), a tiny table, or a bad row estimate. EXPLAIN shows which: look at Filter lines
          and casts like <code>(id)::numeric</code>.
        </p>
      </QA>
      <QA level="mid" q="OFFSET vs keyset pagination?">
        <p>
          OFFSET n makes the database produce and discard n rows, so cost grows with the page number (78–832 ms at OFFSET 900000
          on our table) and rows shift when data changes between requests. Keyset remembers the last (created_at, id) and asks for
          rows after it: one index descent, about 0.02 ms on any page, stable under inserts. Trade-off: no jumping to page N. Used by
          most public APIs as cursor pagination.
        </p>
      </QA>
      <QA level="adv" q="Why are random UUID primary keys bad for InnoDB?">
        <p>
          InnoDB stores rows in the primary-key B+ tree. Random keys insert into random leaves, so the whole tree must be cached to
          avoid disk reads, pages split and stay partly empty (1/2 to 15/16 full per the manual vs ~15/16 for sequential), and the
          16-byte key bloats every secondary index. Even in Postgres, where only the index suffers, our UUIDv4 index was 38 MB at
          72% fill vs 30 MB at 90% for UUIDv7. Fix: bigint identity or UUIDv7 / UUID_TO_BIN(uuid, 1).
        </p>
      </QA>

      <h2>Try it yourself</h2>
      <Exercise
        title="Write it: an index for a filtered, sorted list"
        hint={<>Equality column first, the ORDER BY column last. B+ tree leaves can be walked backwards for DESC.</>}
        solution={
          <Code
            id="ex-jp"
            file="psql"
            code={`CREATE INDEX users_country_created_idx ON users (country, created_at);
EXPLAIN (COSTS OFF)
SELECT id, created_at FROM users WHERE country = 'JP' ORDER BY created_at DESC LIMIT 20;
DROP INDEX users_country_created_idx;`}
            output={`CREATE INDEX
                             QUERY PLAN
--------------------------------------------------------------------
 Limit
   ->  Index Scan Backward using users_country_created_idx on users
         Index Cond: (country = 'JP'::text)
(3 rows)

DROP INDEX`}
            note="No Sort node: the index hands back JP users newest first, and Limit stops after 20."
          />
        }
      >
        <p>
          The admin screen runs <code>SELECT id, created_at FROM users WHERE country = 'JP' ORDER BY created_at DESC LIMIT
          20</code>. Write one index that answers it without sorting, and check the plan has no Sort node.
        </p>
      </Exercise>
      <Exercise
        title="Write it: rewrite so the index works"
        solution={
          <Code
            id="ex-date"
            file="psql"
            code={`CREATE INDEX users_created_idx ON users (created_at, id);
EXPLAIN (COSTS OFF)
SELECT count(*) FROM users WHERE created_at::date = '2025-06-01';
EXPLAIN (COSTS OFF)
SELECT count(*) FROM users
WHERE created_at >= '2025-06-01' AND created_at < '2025-06-02';
DROP INDEX users_created_idx;`}
            output={`CREATE INDEX
                              QUERY PLAN
-----------------------------------------------------------------------
 Finalize Aggregate
   ->  Gather
         Workers Planned: 2
         ->  Partial Aggregate
               ->  Parallel Seq Scan on users
                     Filter: ((created_at)::date = '2025-06-01'::date)
(6 rows)

                                    QUERY PLAN
----------------------------------------------------------------------------------
 Aggregate
   ->  Index Only Scan using users_created_idx on users
         Index Cond: ((created_at >= '2025-06-01 00:00:00+05:30'::timestamp with time zone)
                  AND (created_at < '2025-06-02 00:00:00+05:30'::timestamp with time zone))
(3 rows)

DROP INDEX`}
            note="Run with TimeZone Asia/Kolkata; the last plan's long Index Cond line is wrapped to fit. The cast hides the index; the range on the bare column uses it."
          />
        }
      >
        <p>
          <code>SELECT count(*) FROM users WHERE created_at::date = '2025-06-01'</code> scans the whole table even with an index
          on <code>(created_at, id)</code>. Rewrite the WHERE so it uses the index, and confirm both plans.
        </p>
      </Exercise>
      <Exercise
        title="Which index can go?"
        solution={
          <p>
            Drop <strong>only users_name_idx</strong>. <code>bookings_no_overlap</code> backs an EXCLUDE constraint and{" "}
            <code>users_email_key</code> backs UNIQUE: zero scans just means no query <em>read</em> through them, but every insert
            uses them to reject duplicates and overlaps. users_pkey is the primary key.
          </p>
        }
      >
        <p>
          After a month, these indexes show <code>idx_scan = 0</code>: <code>users_name_idx</code> (plain),{" "}
          <code>users_email_key</code> (UNIQUE constraint), <code>users_pkey</code> (primary key) and{" "}
          <code>bookings_no_overlap</code> (EXCLUDE constraint). Which can you drop?
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (about 5 hours)">
        <p>
          First the exercises above, including the five-query prediction cold. Then the lab on your machine: for each of composite
          column order, a function on the column, <code>LIKE '%x'</code>, a covering index with INCLUDE and keyset vs OFFSET, run{" "}
          <code>EXPLAIN (ANALYZE, BUFFERS)</code> before and after and keep the screenshots.
        </p>
        <p>
          Optional extras: Use The Index, Luke, in order: "Anatomy of an Index", "The Where Clause" (functions, LIKE, composite
          keys), "The Join Operation", "Clustering Data" (index-only scans, INCLUDE), "Sorting and Grouping", "Partial Results"
          (top-N, keyset vs OFFSET).
        </p>
      </Callout>

      <Recap
        items={[
          <>Composite (a, b): serves a, and a + b; not b alone (unless a PG18 / MySQL skip scan applies). Equality columns first, range/sort column last.</>,
          <>Functions and casts on the column hide the index: index the expression or compare the bare column.</>,
          <>LIKE 'abc%' needs a byte-order index (C collation or text_pattern_ops); LIKE '%abc' needs trigrams.</>,
          <>INCLUDE → index-only scans. Partial index → tiny index for a hot subset. Index on the sort key → ORDER BY … LIMIT reads only LIMIT rows.</>,
          <>Keyset pagination is O(page size); OFFSET is O(offset).</>,
          <>Every index slows every insert (0 → 3 → 6 indexes ≈ 1× → 5× → 10× here). Random UUID keys hurt B+ trees, InnoDB most.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You predict Seq / Index / Bitmap / Index-Only scan for 5 WHERE clauses on the users table and confirm each with EXPLAIN.</>,
          <>Given an index (country, city), you can say which WHERE clauses use it, and why Postgres 18 can still use it for city alone.</>,
          <>You measured OFFSET vs keyset pagination and an insert with 0 / 3 / 6 indexes on your own machine.</>,
          <>You can fix a lower(email) lookup, a LIKE prefix search and a "needs one more column" lookup with the right index each.</>,
          <>You can explain why random UUID primary keys hurt InnoDB (and to a lesser degree Postgres), and what to use instead.</>,
        ]}
      />
    </>
  );
}

export const DBMS_INDEXING: CoreLesson[] = [
  {
    id: "btree",
    title: "How an index works: the B+ tree",
    module: "DB-2 · Indexing",
    step: "DB-2",
    tier: 1,
    lede: "Measure a full scan on a million rows, open the index that fixes it, and build a B+ tree by hand, split by split.",
    Body: BtreeBody,
  },
  {
    id: "index-numericals",
    title: "File organisation and index numericals",
    module: "DB-2 · Indexing",
    step: "DB-2",
    tier: 1,
    lede: "Blocking factor, dense vs sparse, primary and secondary indexes, block accesses with and without a multi-level index, and B+ tree order and height, by hand.",
    Body: IndexNumericalsBody,
  },
  {
    id: "explain",
    title: "Reading EXPLAIN",
    module: "DB-2 · Indexing",
    step: "DB-2",
    tier: 1,
    lede: "Read real Postgres plans line by line, meet every scan type, and watch a stale statistic make the planner pick the wrong join.",
    Body: ExplainBody,
  },
  {
    id: "index-design",
    title: "Designing indexes",
    module: "DB-2 · Indexing",
    step: "DB-2",
    tier: 1,
    lede: "Composite order, expressions, LIKE, covering and partial indexes, keyset pagination, and the write cost of every index, all measured.",
    Body: IndexDesignBody,
  },
];
