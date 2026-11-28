import { Arrow, Box, Callout, Code, Compare, Figure, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// Tier 2 · Database internals (roadmap T-3, T-4, T-5). Every SQL output below was
// run on PostgreSQL 18.4 (a throwaway local cluster with data checksums on, the
// PG18 initdb default) with pageinspect, pg_buffercache and pg_waldump. The ARIES
// log is a hand-made teaching example and is labelled as such.

/* ======================================================================
   Lesson 1: storage and the buffer pool
   ====================================================================== */

const ST_SETUP = `CREATE TABLE wallets (
  id      int  PRIMARY KEY,
  owner   text NOT NULL,
  balance int  NOT NULL
);
INSERT INTO wallets VALUES (1, 'Asha', 500), (2, 'Ravi', 300), (3, 'Meera', 900);

SELECT ctid, * FROM wallets;          -- ctid = (page, slot): the row's address
SELECT pg_relation_filepath('wallets');`;

const ST_PAGE = `CREATE EXTENSION pageinspect;
SELECT lower, upper, special, pagesize
FROM page_header(get_raw_page('wallets', 0));

SELECT lp, lp_off, lp_len, t_xmin, t_xmax, t_ctid
FROM heap_page_items(get_raw_page('wallets', 0));`;

const ST_UPDATE = `UPDATE wallets SET balance = 400 WHERE id = 2;   -- Ravi tops up ₹100
SELECT ctid, xmin, xmax, * FROM wallets;
SELECT lp, lp_off, lp_len, t_xmin, t_xmax, t_ctid
FROM heap_page_items(get_raw_page('wallets', 0));
SELECT lower, upper FROM page_header(get_raw_page('wallets', 0));`;

const ST_BUF = `CREATE EXTENSION pg_buffercache;
CREATE VIEW cached AS
SELECT c.relname, b.relblocknumber AS page, b.usagecount, b.isdirty, b.pinning_backends AS pins
FROM pg_buffercache b
JOIN pg_class c ON b.relfilenode = pg_relation_filenode(c.oid)
WHERE c.relname IN ('wallets', 'wallets_pkey')
ORDER BY 1, 2;

-- (server just restarted: the pool is empty)
SELECT owner, balance FROM wallets WHERE id = 2;    -- 1st read
SELECT * FROM cached;
SELECT owner, balance FROM wallets WHERE id = 2;    -- 2nd and 3rd read
SELECT owner, balance FROM wallets WHERE id = 2;
SELECT * FROM cached;
UPDATE wallets SET balance = balance + 50 WHERE id = 2;
SELECT * FROM cached;
CHECKPOINT;                                         -- write dirty pages to disk
SELECT * FROM cached;`;

const ST_ACCESS = `t1  read W0   wallets page 0        -- warm-up: the app reads these
t2  read I1   wallets_pkey page 1   -- two pages all day long
t3  read W0
t4  read I1
t5  read T0   txn_log page 0        -- 2 AM: the report scans txn_log
t6  read T1
t7  read T2                         -- pool is full: evict someone
t8  read T3
t9  read W0                         -- a user opens the app`;

const ST_RING = `-- txn_log: 1.5 million transactions, 9600 pages (75 MB), bigger than
-- a quarter of shared_buffers (128 MB = 16384 frames). Server just restarted.
SET max_parallel_workers_per_gather = 0;
SELECT owner, balance FROM wallets WHERE id = 2;     -- the hot pages
SELECT count(*) FROM txn_log;                         -- the nightly report
SELECT c.relname, count(*) AS buffers_cached, pg_relation_size(c.oid) / 8192 AS pages_in_table
FROM pg_buffercache b
JOIN pg_class c ON b.relfilenode = pg_relation_filenode(c.oid)
WHERE c.relname IN ('wallets', 'wallets_pkey', 'txn_log')
GROUP BY c.relname, c.oid ORDER BY 1;`;

const ACC_HEAD = ["frame", "LRU", "Postgres clock-sweep", "LRU-2"];

function StorageBody() {
  return (
    <>
      <Scenario
        title="Where does Ravi's wallet actually live?"
        cast={[
          ["wallets", "a tiny wallet app's table: Asha ₹500, Ravi ₹300, Meera ₹900"],
          ["page 0", "the first 8 KB block of the table's file; all three rows fit in it"],
          ["buffer pool", "Postgres's page cache in RAM (shared_buffers = 128 MB = 16384 frames of 8 KB)"],
          ["txn_log", "1.5 million old transactions, 9600 pages; a report scans it every night at 2 AM"],
        ]}
      >
        <p>
          You type <code>UPDATE wallets SET balance = 400 WHERE id = 2</code> and press Enter. Where do those bytes go? Which
          file, which 8 KB block, which offset inside it? When the 2 AM report reads 75 MB of old transactions, why doesn't it
          push Ravi's hot page out of memory? This lesson follows one row from the SQL you type down to the disk, using the real
          bytes Postgres 18 wrote for these three wallets.
        </p>
      </Scenario>

      <h2>From a row to a file on disk</h2>
      <p>
        A database stores each table as a <strong>file</strong> split into fixed-size <strong>pages</strong> (Postgres: 8 KB,
        MySQL InnoDB: 16 KB). The disk is read and written a page at a time, never a row at a time, because a disk transfer has a
        large fixed cost and a small per-byte cost. Every row has an address: <strong>(page number, slot number)</strong>.
        Postgres shows it as the hidden column <code>ctid</code>.
      </p>
      <Code
        id="st-setup"
        file="wallets.sql"
        code={ST_SETUP}
        output={` ctid  | id | owner | balance
-------+----+-------+---------
 (0,1) |  1 | Asha  |     500
 (0,2) |  2 | Ravi  |     300
 (0,3) |  3 | Meera |     900

 pg_relation_filepath
----------------------
 base/5/16456`}
        note="The file path is relative to the data directory: base/<database oid>/<file number>. Your numbers will differ."
      />
      <Flow
        caption={<>The path from the SQL name to the bytes. Ravi's address <code>(0,2)</code> means page 0, slot 2.</>}
        chart={`flowchart LR
  T["table wallets"] --> F["file base/5/16456"]
  F --> P["page 0<br/>bytes 0 to 8191"]
  P --> S["slot 2<br/>line pointer"]
  S --> R["tuple: 2, Ravi, 300<br/>40 bytes at offset 8112"]`}
      />

      <h2>Heap files: pages in no particular order</h2>
      <p>
        Postgres keeps a table in a <strong>heap file</strong>: an unordered pile of pages. A new row goes into any page with
        enough free room, not into a sorted position. To find free room quickly there is a small side file, the{" "}
        <strong>free space map</strong> (<code>16456_fsm</code>), and to know which pages hold only rows everyone can see there is
        the <strong>visibility map</strong> (<code>16456_vm</code>). Big tables are split into 1 GB segment files (
        <code>16456</code>, <code>16456.1</code>, …).
      </p>
      <Callout kind="analogy" title="A register with a contents box on every page">
        <p>
          Think of the table as a long notebook. Each page has a small contents box at the top ("entry 1 starts at line 40, entry
          2 at line 35…") and the entries are written from the bottom of the page upwards. To point at an entry you only say
          "page 0, entry 2": if you rewrite the page neatly, you update the contents box and the address stays valid.
        </p>
      </Callout>

      <h2>Inside an 8 KB slotted page</h2>
      <p>
        A <strong>slotted page</strong> has three parts. A fixed <strong>header</strong> (24 bytes in Postgres). An array of{" "}
        <strong>line pointers</strong> (4 bytes each) that grows forward from the header: line pointer <em>n</em> holds the
        offset and length of tuple <em>n</em>. The <strong>tuples</strong> themselves, packed from the end of the page backwards.
        The gap in the middle is free space. Two numbers in the header track it: <code>lower</code> (end of the line pointers)
        and <code>upper</code> (start of the tuples). When they meet, the page is full.
      </p>
      <Figure caption={<>Page 0 of <code>wallets</code>, drawn from the real numbers below. Line pointers grow right, tuples grow left; the page is full when <code>lower</code> reaches <code>upper</code>.</>}>
        <Svg w={680} h={200} label="Slotted page layout of wallets page 0">
          <T x={20} y={20} kind="lab" anchor="start">BYTE 0</T>
          <T x={660} y={20} kind="lab" anchor="end">BYTE 8191</T>
          <Box x={20} y={30} w={130} h={44} tone="blue" title="header" sub={["24 bytes"]} />
          <Box x={150} y={30} w={75} h={44} tone="accent" title="lp1" sub={["→ 8152"]} />
          <Box x={225} y={30} w={75} h={44} tone="accent" title="lp2" sub={["→ 8112"]} />
          <Box x={300} y={30} w={75} h={44} tone="accent" title="lp3" sub={["→ 8072"]} />
          <Box x={375} y={30} w={285} h={44} dashed sub={["free · lower = 36 →"]} />
          <Box x={20} y={84} w={640} h={44} dashed title="free space: 8036 bytes" />
          <Box x={20} y={138} w={213} h={48} dashed sub={["← upper = 8072"]} />
          <Box x={233} y={138} w={142} h={48} tone="green" title="Meera 900" sub={["@8072 · 40 B"]} />
          <Box x={375} y={138} w={142} h={48} tone="green" title="Ravi 300" sub={["@8112 · 40 B"]} />
          <Box x={517} y={138} w={143} h={48} tone="green" title="Asha 500" sub={["@8152 · 40 B"]} />
          <Arrow from={[187, 74]} to={[588, 138]} tone="accent" head="accent" />
          <Arrow from={[262, 74]} to={[446, 138]} tone="accent" head="accent" />
          <Arrow from={[337, 74]} to={[304, 138]} tone="accent" head="accent" />
        </Svg>
      </Figure>
      <Code
        id="st-page"
        file="pageinspect.sql"
        code={ST_PAGE}
        output={` lower | upper | special | pagesize
-------+-------+---------+----------
    36 |  8072 |    8192 |     8192

 lp | lp_off | lp_len | t_xmin | t_xmax | t_ctid
----+--------+--------+--------+--------+--------
  1 |   8152 |     40 |    754 |      0 | (0,1)
  2 |   8112 |     40 |    754 |      0 | (0,2)
  3 |   8072 |     40 |    754 |      0 | (0,3)`}
        note="lower = 24 (header) + 3 × 4 (line pointers) = 36. Asha was inserted first, so she sits at the very end of the page (8192 − 40 = 8152)."
      />
      <Points>
        <li>
          <strong>Why the indirection?</strong> Indexes store <code>(page, slot)</code>. Postgres can slide tuples around inside
          the page (to close gaps after deletes) and only rewrite the line pointers; every index entry stays valid.
        </li>
        <li>
          <strong>Variable-length rows</strong> fit naturally: a tuple is just "offset + length", so a 40-byte row and a 400-byte
          row live in the same page.
        </li>
        <li>
          <strong>Alternatives you should name in an interview:</strong> log-structured storage (append records to a log, as in
          the LSM trees of <a href="#/dbms/scale-primer">Data at scale: a primer</a> and in the{" "}
          <a href="#/dbms/capstone-kv">Bitcask capstone</a> later in Tier 2) and index-organized tables (rows stored inside
          the primary-key B+ tree, as in InnoDB; see <a href="#/dbms/btree">How an index works</a>).
        </li>
      </Points>

      <h2>Tuple layout: what the 40 bytes are</h2>
      <p>
        Every heap tuple starts with a <strong>23-byte header</strong> (padded to 24): <code>t_xmin</code> (the transaction that
        created this version), <code>t_xmax</code> (the one that deleted or replaced it, 0 if none), <code>t_ctid</code> (the
        address of the newer version, or itself), flag bits, and a <strong>null bitmap</strong> when some column is NULL. Then
        come the column values, each aligned to its type's boundary.
      </p>
      <Table
        head={["bytes", "what", "Ravi's tuple"]}
        rows={[
          ["0–23", "tuple header (xmin, xmax, ctid, flags)", "xmin 754, xmax 0, ctid (0,2)"],
          ["24–27", "id int (4 bytes)", "2"],
          ["28–32", "owner text: 1-byte length + characters", "'Ravi' (1 + 4 = 5 bytes)"],
          ["33–35", "padding: next int must start at a multiple of 4", "3 wasted bytes"],
          ["36–39", "balance int", "300"],
        ]}
      />
      <Callout kind="tip" title="Column order changes row size">
        <p>
          Alignment padding is real. On PG18, <code>pg_column_size(ROW(true, 1::bigint, true, 1::bigint))</code> is{" "}
          <strong>56</strong> bytes but <code>pg_column_size(ROW(1::bigint, 1::bigint, true, true))</code> is <strong>42</strong>.
          Putting 8-byte columns first can shrink a wide table by 10–20%.
        </p>
      </Callout>

      <h2>An UPDATE writes a whole new version</h2>
      <p>
        You saw this from the outside in <a href="#/dbms/acid-internals">How ACID is implemented</a>; here it is byte by
        byte. Postgres never changes a row in place. <code>UPDATE</code> writes a <strong>new tuple</strong> and stamps the old one
        with the updating transaction's id in <code>t_xmax</code>; the old tuple's <code>t_ctid</code> now points at the new one.
        Readers that started earlier can still see the old version (that is MVCC; its internals come two lessons on, in{" "}
        <a href="#/dbms/cc-recovery">Concurrency control and recovery internals</a>). Step through Ravi's top-up:
      </p>
      <Stepper code="st-update" after={<Code id="st-update" file="update.sql" code={ST_UPDATE} output={` ctid  | xmin | xmax | id | owner | balance
-------+------+------+----+-------+---------
 (0,1) |  754 |    0 |  1 | Asha  |     500
 (0,3) |  754 |    0 |  3 | Meera |     900
 (0,4) |  755 |    0 |  2 | Ravi  |     400

 lp | lp_off | lp_len | t_xmin | t_xmax | t_ctid
----+--------+--------+--------+--------+--------
  1 |   8152 |     40 |    754 |      0 | (0,1)
  2 |   8112 |     40 |    754 |    755 | (0,4)
  3 |   8072 |     40 |    754 |      0 | (0,3)
  4 |   8032 |     40 |    755 |      0 | (0,4)

 lower | upper
-------+-------
    40 |  8032`} note="SELECT shows only the visible version, so Ravi's row now reports ctid (0,4). The old version in slot 2 is dead but still occupies 40 bytes until VACUUM." />}>
        <Step caption={<>Before: three tuples written by transaction <b>754</b> (the INSERT). <code>lower</code> = 36, <code>upper</code> = 8072.</>}>
          <Rows title="page 0 line pointers" head={["lp", "lp_off", "t_xmin", "t_xmax", "t_ctid", "row"]} rows={[[1, 8152, 754, 0, "(0,1)", "Asha 500"], [2, 8112, 754, 0, "(0,2)", "Ravi 300"], [3, 8072, 754, 0, "(0,3)", "Meera 900"]]} />
        </Step>
        <Step line={1} caption={<>Transaction <b>755</b> runs the UPDATE. It appends a new tuple <b>Ravi 400</b> at offset 8032 (just below Meera) and adds line pointer 4: <code>lower</code> 36 → 40, <code>upper</code> 8072 → 8032.</>}>
          <Rows title="page 0 line pointers" head={["lp", "lp_off", "t_xmin", "t_xmax", "t_ctid", "row"]} rows={[[1, 8152, 754, 0, "(0,1)", "Asha 500"], [2, 8112, 754, 0, "(0,2)", "Ravi 300"], [3, 8072, 754, 0, "(0,3)", "Meera 900"], [4, 8032, 755, 0, "(0,4)", "Ravi 400"]]} hl={[4]} />
        </Step>
        <Step line="1" caption={<>The old tuple gets <code>t_xmax = 755</code> and <code>t_ctid = (0,4)</code>: "replaced by transaction 755, newer version is in slot 4". Nothing was erased.</>}>
          <Rows title="page 0 line pointers" head={["lp", "lp_off", "t_xmin", "t_xmax", "t_ctid", "row"]} rows={[[1, 8152, 754, 0, "(0,1)", "Asha 500"], [2, 8112, 754, 755, "(0,4)", "Ravi 300"], [3, 8072, 754, 0, "(0,3)", "Meera 900"], [4, 8032, 755, 0, "(0,4)", "Ravi 400"]]} hl={[2]} />
        </Step>
        <Step line="2" caption={<>Once 755 commits, a normal <code>SELECT</code> skips slot 2 and returns slot 4. Slot 2 is a <b>dead tuple</b>: wasted space until VACUUM reclaims it (VACUUM is from <a href="#/dbms/production">Postgres in production</a>; its exact rules are in <a href="#/dbms/cc-recovery">Concurrency control and recovery internals</a>).</>}>
          <Rows title="what SELECT sees" head={["ctid", "owner", "balance"]} rows={[["(0,1)", "Asha", 500], ["(0,2)", "Ravi", 300], ["(0,3)", "Meera", 900], ["(0,4)", "Ravi", 400]]} dim={[2]} />
        </Step>
      </Stepper>

      <h2>TOAST: when a value doesn't fit</h2>
      <p>
        A tuple must fit in one page. When a row grows past about <strong>2 KB</strong>, Postgres first <strong>compresses</strong>{" "}
        large values, and if that isn't enough it moves them to a hidden side table (the <strong>TOAST</strong> table, "The
        Oversized-Attribute Storage Technique") and leaves an 18-byte pointer in the row. You never see it; it is automatic.
      </p>
      <Code
        id="st-toast"
        file="toast.sql"
        code={`SELECT reltoastrelid::regclass AS toast_table FROM pg_class WHERE relname = 'wallets';
ALTER TABLE wallets ADD COLUMN kyc_note text;
UPDATE wallets SET kyc_note = repeat('verified ', 100000) WHERE id = 1;  -- 900,000 chars
UPDATE wallets SET kyc_note = 'ok' WHERE id = 3;
SELECT owner, length(kyc_note) AS chars, pg_column_size(kyc_note) AS bytes_stored
FROM wallets ORDER BY id;`}
        output={`       toast_table
-------------------------
 pg_toast.pg_toast_16456

 owner | chars  | bytes_stored
-------+--------+--------------
 Asha  | 900000 |        10318
 Ravi  |        |
 Meera |      2 |            3`}
        note="Asha's 900,000-character note compressed to 10 KB (it is very repetitive) and lives in pg_toast_16456. Meera's 'ok' is stored inline: 1 length byte + 2 characters."
      />
      <Callout kind="warn" title="SELECT * drags TOAST along">
        <p>
          Fetching a toasted column means extra page reads in the TOAST table plus decompression. List the columns you need: a{" "}
          <code>SELECT *</code> on a table with big JSON or text columns can be many times slower than <code>SELECT id, owner</code>.
        </p>
      </Callout>

      <h2>The buffer pool</h2>
      <p>
        Reading from disk is slow (about 0.1 ms on an SSD, 10 ms on a spinning disk; RAM is about 100 ns). So every database keeps
        recently used pages in RAM, in its <strong>buffer pool</strong>: a big array of 8 KB slots called <strong>frames</strong>.
        (Postgres calls it <code>shared_buffers</code>; you watched a dirty page sit in it until the checkpoint in{" "}
        <a href="#/dbms/acid-internals">How ACID is implemented</a>, and counted its hits in{" "}
        <a href="#/dbms/explain">Reading EXPLAIN</a>.) Nobody reads the file directly; every operator asks the pool "give
        me page 0 of wallets". The pool keeps a little bookkeeping for each frame:
      </p>
      <Points>
        <li>
          <strong>Page table</strong>: a hash map from <code>(file, page number)</code> to frame number, so a lookup is O(1). (Not
          the OS page table from the memory lessons; same idea, different layer.)
        </li>
        <li>
          <strong>Pin count</strong>: how many threads are using the frame right now. A pinned frame can never be evicted.
        </li>
        <li>
          <strong>Dirty bit</strong>: the page was changed in memory and the disk copy is old. Before the frame is reused, the page
          must be written back, and (the WAL rule) only after its log records are safely on disk. To check that, every page
          header stores its <strong>pageLSN</strong>: the position in the write-ahead log (the LSN, log sequence number) of the
          last log record that changed this page. The pool flushes the log up to the pageLSN before writing the page.
        </li>
        <li>
          <strong>Usage / reference info</strong>: what the replacement policy needs to choose a victim (next section).
        </li>
      </Points>
      <Figure caption={<>The pool right after Ravi's top-up, using the real <code>pg_buffercache</code> numbers below. Frame 3 is dirty: it must be written (after its WAL) before it can be reused.</>}>
        <Svg w={680} h={275} label="Buffer pool with page table and four frames">
          <Box x={20} y={40} w={240} h={150} label="PAGE TABLE (HASH MAP)" sub={["(wallets, 0)      → 3", "(wallets_pkey, 0) → 1", "(wallets_pkey, 1) → 2"]} />
          <Box x={290} y={40} w={90} h={150} label="FRAME 1" title="pkey 0" sub={["pin 0", "clean", "usage 1"]} />
          <Box x={388} y={40} w={90} h={150} label="FRAME 2" title="pkey 1" sub={["pin 0", "clean", "usage 4"]} />
          <Box x={486} y={40} w={90} h={150} tone="amber" label="FRAME 3" title="wallets 0" sub={["pin 0", "DIRTY", "usage 4"]} />
          <Box x={584} y={40} w={90} h={150} dashed label="FRAME 4" title="free" />
          <Arrow from={[260, 115]} to={[290, 115]} label="lookup" labelAt={[275, 108]} />
          <Box x={290} y={225} w={384} h={40} tone="blue" title="data files on disk" sub={[]} />
          <Arrow from={[335, 222]} to={[335, 192]} tone="green" head="green" label="read on miss" labelAt={[390, 210]} />
          <Arrow from={[531, 192]} to={[531, 222]} tone="red" head="red" label="write back (WAL first)" labelAt={[600, 210]} />
        </Svg>
      </Figure>
      <Flow
        caption={<>What happens when a query asks the pool for page 0 of <code>wallets</code>.</>}
        chart={`flowchart TD
  Q["executor asks for (wallets, page 0)"] --> H{"in page table?"}
  H -- "yes: hit" --> PIN["pin frame, bump usage"]
  H -- "no: miss" --> V["pick a victim frame<br/>pin count must be 0"]
  V --> D{"victim dirty?"}
  D -- "yes" --> W["flush WAL up to its pageLSN,<br/>then write page to disk"]
  D -- "no" --> R["read page 0 from file into frame"]
  W --> R
  R --> PT["update page table"] --> PIN
  PIN --> USE["use the page"] --> UN["unpin when done"]`}
      />
      <p>Here is the real pool on PG18 while Ravi uses the app:</p>
      <Code
        id="st-buf"
        file="buffercache.sql"
        code={ST_BUF}
        output={`   relname    | page | usagecount | isdirty | pins
--------------+------+------------+---------+------
 wallets      |    0 |          1 | f       |    0
 wallets_pkey |    0 |          1 | f       |    0
 wallets_pkey |    1 |          1 | f       |    0

   relname    | page | usagecount | isdirty | pins
--------------+------+------------+---------+------
 wallets      |    0 |          3 | f       |    0
 wallets_pkey |    0 |          1 | f       |    0
 wallets_pkey |    1 |          3 | f       |    0

   relname    | page | usagecount | isdirty | pins
--------------+------+------------+---------+------
 wallets      |    0 |          4 | t       |    0
 wallets_pkey |    0 |          1 | f       |    0
 wallets_pkey |    1 |          4 | f       |    0

   relname    | page | usagecount | isdirty | pins
--------------+------+------------+---------+------
 wallets      |    0 |          4 | f       |    0
 wallets_pkey |    0 |          1 | f       |    0
 wallets_pkey |    1 |          4 | f       |    0`}
        note="A lookup by id touches the index metapage (pkey 0, read once and then remembered), the index leaf (pkey 1) and the heap page. Each repeat read bumps usagecount. The UPDATE makes the heap page dirty; CHECKPOINT writes it and clears the bit. The index page stayed clean: this was a HOT update (explained two lessons on, in Concurrency control and recovery internals)."
      />

      <h2>Which page to evict? LRU, Clock, LRU-K</h2>
      <p>When every frame is in use and a new page is needed, the pool must pick a <strong>victim</strong>. The classic policies:</p>
      <Points>
        <li>
          <strong>LRU</strong> (least recently used): evict the page whose last use is oldest. Needs a linked list updated on every
          access, which is a hot lock under high concurrency.
        </li>
        <li>
          <strong>Clock</strong>: an approximation of LRU. Frames sit in a circle with a <em>reference bit</em>. A "clock hand"
          sweeps: bit 1 → set it to 0 and move on (a second chance); bit 0 → evict. Cheap: no list to maintain.
        </li>
        <li>
          <strong>LRU-K</strong>: remember the last K access times of each page and evict the page whose K-th most recent access is
          oldest. A page touched only once has an "infinite" K-distance, so it goes first. K = 2 is common.
        </li>
      </Points>
      <p>
        The danger all three are judged on is <strong>sequential flooding</strong>: one big scan reads thousands of pages exactly
        once and, under plain LRU, pushes out every hot page. Watch it happen in a 4-frame pool. Postgres's clock-sweep keeps a{" "}
        <em>usage count</em> from 0 to 5 instead of a single bit: each access adds 1, each pass of the hand subtracts 1, a frame is
        evicted at 0.
      </p>
      <Stepper code="st-acc" after={<Code id="st-acc" file="access-pattern.txt" code={ST_ACCESS} />}>
        <Step line="1-4" caption={<>After warm-up. W0 and I1 were read hundreds of times (the last two reads are shown), so their usage count is at the maximum, 5. Two frames are free. The clock hand points at frame 1.</>}>
          <Rows head={ACC_HEAD} rows={[["1", "W0 (last t3)", "W0 u=5 ◀ hand", "W0 (t1, t3)"], ["2", "I1 (last t4)", "I1 u=5", "I1 (t2, t4)"], ["3", "free", "free", "free"], ["4", "free", "free", "free"]]} />
        </Step>
        <Step line="5-6" caption={<>The scan starts. T0 and T1 take the two free frames. They are new, so usage = 1 and their LRU-2 distance is infinite (only one access each).</>}>
          <Rows head={ACC_HEAD} rows={[["1", "W0 (t3)", "W0 u=5 ◀ hand", "W0 (t1, t3)"], ["2", "I1 (t4)", "I1 u=5", "I1 (t2, t4)"], ["3", "T0 (t5)", "T0 u=1", "T0 (t5) ∞"], ["4", "T1 (t6)", "T1 u=1", "T1 (t6) ∞"]]} hl={[3, 4]} />
        </Step>
        <Step line="7" caption={<><b>T2 needs a frame.</b> LRU evicts the oldest use, <b>W0</b>: a hot page is gone. Clock-sweep: W0 5→4, I1 5→4, T0 1→0, T1 1→0, W0 4→3, I1 4→3, T0 is 0 → evict <b>T0</b>. LRU-2: T0 and T1 are both ∞; the older, <b>T0</b>, goes. (Textbook Clock with a single bit would clear all four bits and then evict W0, just like LRU.)</>}>
          <Rows head={ACC_HEAD} rows={[["1", "T2 (t7) · W0 evicted", "W0 u=3", "W0 (t1, t3)"], ["2", "I1 (t4)", "I1 u=3", "I1 (t2, t4)"], ["3", "T0 (t5)", "T2 u=1 · T0 evicted", "T2 (t7) · T0 evicted"], ["4", "T1 (t6)", "T1 u=0 ◀ hand", "T1 (t6) ∞"]]} hl={[1]} />
        </Step>
        <Step line="8" caption={<><b>T3 needs a frame.</b> LRU evicts <b>I1</b>, the other hot page. Clock-sweep: the hand is at T1, usage 0 → evict <b>T1</b> at once. LRU-2: ∞ pages T1 and T2; evict the older, <b>T1</b>. The scan is eating only its own pages.</>}>
          <Rows head={ACC_HEAD} rows={[["1", "T2 (t7)", "W0 u=3 ◀ hand", "W0 (t1, t3)"], ["2", "T3 (t8) · I1 evicted", "I1 u=3", "I1 (t2, t4)"], ["3", "T0 (t5)", "T2 u=1", "T2 (t7) ∞"], ["4", "T1 (t6)", "T3 u=1 · T1 evicted", "T3 (t8) · T1 evicted"]]} hl={[2]} />
        </Step>
        <Step line="9" caption={<><b>A user opens the app: W0.</b> LRU: <b>miss</b>, a disk read, and it evicts T0, a page nobody will read again. Clock-sweep and LRU-2: <b>hit</b>, no I/O. That one miss per hot page, times thousands of users, is sequential flooding.</>}>
          <Rows head={ACC_HEAD} rows={[["1", "T2 (t7)", "W0 u=4 · HIT", "W0 (t3, t9) · HIT"], ["2", "T3 (t8)", "I1 u=3", "I1 (t2, t4)"], ["3", "W0 · MISS, read from disk", "T2 u=1", "T2 (t7) ∞"], ["4", "T1 (t6)", "T3 u=1", "T3 (t8) ∞"]]} hl={[1, 3]} />
        </Step>
      </Stepper>

      <h2>Postgres's real answer: clock-sweep plus a ring buffer</h2>
      <p>
        On top of usage counts, Postgres gives any sequential scan of a table larger than a quarter of <code>shared_buffers</code> a
        small private <strong>ring</strong> of buffers: the scan recycles the same few frames over and over instead of taking pages
        from everyone else. (MySQL's InnoDB solves the same problem differently: new pages enter the <em>middle</em> of its LRU list
        and must be touched again after <code>innodb_old_blocks_time</code> before they are promoted, per the MySQL 8 manual.)
      </p>
      <Code
        id="st-ring"
        file="ring.sql"
        code={ST_RING}
        output={`   relname    | buffers_cached | pages_in_table
--------------+----------------+----------------
 txn_log      |             96 |           9600
 wallets      |              1 |              1
 wallets_pkey |              2 |              2`}
        note="The report read all 9600 pages but left only 96 of them (1%) in the pool; Ravi's 3 pages are untouched. The ring size is a PG18 detail and may differ in other versions."
      />
      <Callout kind="trap" title="Trap: the first scan after a bulk load floods anyway">
        <p>
          On the same table straight after <code>CREATE TABLE … AS</code>, the same <code>count(*)</code> left all{" "}
          <strong>9600</strong> pages in the pool. The first reader sets <em>hint bits</em> on every tuple: two flag bits in
          the tuple header that cache "the transaction that inserted me has committed", so later readers needn't look it up in
          the commit log (<code>pg_xact</code>, from <a href="#/dbms/acid-internals">How ACID is implemented</a>). Setting
          them dirties every page, and with data checksums on that is WAL-logged; the ring refuses to
          recycle a dirty page that still needs a WAL flush, so it grabs fresh frames instead. After a <code>VACUUM</code> and a
          restart, the ring behaved as above. Run <code>VACUUM (ANALYZE)</code> after big loads.
        </p>
      </Callout>

      <h2>Why not just mmap the file and let the OS cache it?</h2>
      <p>
        The OS already has a page cache. Why build a second one? Because the database knows things the OS doesn't, and needs
        control the OS won't give:
      </p>
      <Points>
        <li>
          <strong>Write order.</strong> With <code>mmap</code> the kernel may write a dirty page to disk whenever it likes, even
          before that page's WAL record is on disk. That breaks the write-ahead rule that crash recovery depends on.
        </li>
        <li>
          <strong>Stalls you can't see.</strong> Touching an mmapped page that isn't in memory is a page fault: the thread blocks
          inside the kernel and the database can't schedule other work or prefetch smartly.
        </li>
        <li>
          <strong>Eviction knowledge.</strong> The database knows a scan is sequential (use a ring), that an index root is hot, that
          a page is pinned. The kernel only sees addresses.
        </li>
        <li>
          <strong>Errors and scale.</strong> An I/O error on an mmapped page arrives as a <code>SIGBUS</code> signal, not a return
          code; and remapping on many cores causes TLB shootdowns. CMU's group measured these problems in their 2022 paper on mmap
          in databases.
        </li>
      </Points>
      <Callout kind="modern" title="How real systems do I/O">
        <p>
          Postgres keeps its own buffer pool but still reads and writes through the OS page cache (so a page can be cached twice;
          that's why <code>shared_buffers</code> is usually only ~25% of RAM). PostgreSQL 18 added asynchronous I/O (
          <code>io_method = worker</code> by default, <code>io_uring</code> on Linux) so scans can have many reads in flight.
          InnoDB is usually run with <code>innodb_flush_method = O_DIRECT</code> on Linux, bypassing the OS cache and giving most
          of RAM to its own pool.
        </p>
      </Callout>

      <h2>Latches and latch crabbing (index concurrency)</h2>
      <p>
        Two kinds of "lock" live inside a database. A <strong>lock</strong> protects logical data for a whole transaction (Ravi's
        row, until COMMIT). A <strong>latch</strong> is a short mutex that protects an in-memory structure (one buffer frame, one
        B+ tree node) for microseconds. When many threads walk the <code>wallets_pkey</code> B+ tree at once, they use{" "}
        <strong>latch crabbing</strong>: latch the child before releasing the parent, like a crab that always keeps one leg down.
        A node is <em>safe</em> if the change can't split or merge it (an insert into a node that isn't full); once you reach a
        safe node, release every latch above it.
      </p>
      <Flow
        caption={<>Inserting id 4 (Kabir) into <code>wallets_pkey</code> with latch crabbing. Readers take shared latches and release the parent right after latching the child.</>}
        chart={`flowchart TD
  A["write-latch root"] --> B["write-latch the child leaf"]
  B --> C{"leaf has room for id 4?<br/>i.e. safe"}
  C -- "yes" --> D["release root latch now<br/>insert into leaf, release leaf"]
  C -- "no, leaf will split" --> E["keep root latched<br/>split leaf, add separator to root"]
  E --> F["release all latches"]`}
      />
      <p>
        The optimistic variant (used by most real systems) first descends with <em>read</em> latches, write-latches only the leaf,
        and restarts pessimistically in the rare case the leaf is not safe. Postgres uses Lehman–Yao B-link trees, where each node
        also points to its right sibling, so readers need at most one latch at a time.
      </p>

      <h2>Hash tables on disk: extendible hashing</h2>
      <p>
        B+ trees are the default index (<a href="#/dbms/btree">How an index works</a>). The other classic on-disk index is a <strong>hash table</strong>: one bucket page
        per hash value, so an equality lookup is one or two page reads, but no range scans. The hard part is growth: a static table
        with too few buckets fills up, and rehashing everything into a bigger table stalls the database. <strong>Extendible
        hashing</strong> grows one bucket at a time. A small <strong>directory</strong> uses the last <em>d</em> bits of the hash
        (the <strong>global depth</strong>) to pick a bucket; each bucket remembers how many bits it really uses (its{" "}
        <strong>local depth</strong>). When a full bucket must split: if its local depth is less than d, split just that bucket;
        if it equals d, first <em>double the directory</em> (d + 1), which only copies pointers.
      </p>
      <p>Insert wallet ids into buckets that hold 2 entries each, using hash(id) = id, so the low bits are the id's binary digits:</p>
      <Stepper code="st-ext" after={<Code id="st-ext" file="extendible.txt" code={`start: global depth 1, directory 0 -> A, 1 -> B, each bucket holds 2 ids
insert 4 (…100), 7 (…111), 10 (…1010)
insert 6 (…110): bucket A is full and local depth = global depth -> double the directory
insert 15 (…1111)
insert 5 (…101): bucket B is full but local depth 1 < 2 -> split B only
lookup 10: last two bits 10 -> directory[10] -> one bucket read`} />}>
        <Step line={1} caption={<>Global depth 1: look at the last bit only. Two buckets, A and B, each with local depth 1.</>}>
          <Rows title="directory (global depth 1)" head={["last bits", "bucket", "local depth", "ids"]} rows={[["0", "A", 1, "—"], ["1", "B", 1, "—"]]} />
        </Step>
        <Step line={2} caption={<>4 = 100 and 10 = 1010 end in 0 → bucket A. 7 = 111 ends in 1 → bucket B. A is now full.</>}>
          <Rows title="directory (global depth 1)" head={["last bits", "bucket", "local depth", "ids"]} rows={[["0", "A", 1, "4, 10"], ["1", "B", 1, "7"]]} hl={[1]} />
        </Step>
        <Step line={3} caption={<>6 = 110 ends in 0 → A, which is full, and A's local depth (1) equals the global depth (1). So the directory <b>doubles</b> to global depth 2 (4 entries), and A splits on the second-last bit: 4 (…00) stays in A0, 10 (…10) and 6 (…10) go to A1. B is not touched: entries 01 and 11 both still point to it.</>}>
          <Rows title="directory (global depth 2)" head={["last bits", "bucket", "local depth", "ids"]} rows={[["00", "A0", 2, "4"], ["01", "B", 1, "7"], ["10", "A1", 2, "10, 6"], ["11", "B (same bucket)", 1, "7"]]} hl={[1, 3]} />
        </Step>
        <Step line={4} caption={<>15 = 1111 → last two bits 11 → directory points to B. B is now full: 7, 15.</>}>
          <Rows title="directory (global depth 2)" head={["last bits", "bucket", "local depth", "ids"]} rows={[["00", "A0", 2, "4"], ["01", "B", 1, "7, 15"], ["10", "A1", 2, "10, 6"], ["11", "B (same bucket)", 1, "7, 15"]]} hl={[2, 4]} />
        </Step>
        <Step line={5} caption={<>5 = 101 → bits 01 → B, full. But B's local depth (1) is less than the global depth (2), so <b>only B splits</b>, no doubling: 5 (…01) goes to B01; 7 and 15 (…11) go to B11. Entry 11 is repointed.</>}>
          <Rows title="directory (global depth 2)" head={["last bits", "bucket", "local depth", "ids"]} rows={[["00", "A0", 2, "4"], ["01", "B01", 2, "5"], ["10", "A1", 2, "10, 6"], ["11", "B11", 2, "7, 15"]]} hl={[2, 4]} />
        </Step>
        <Step line={6} caption={<>A lookup reads the directory entry (it's tiny and stays in the buffer pool) and then exactly one bucket page. Growth only ever split one bucket at a time.</>}>
          <Rows title="lookup 10" head={["step", "result"]} rows={[["10 = 1010, last 2 bits", "10"], ["directory[10]", "bucket A1"], ["read A1", "10 found"]]} />
        </Step>
      </Stepper>
      <Callout kind="modern" title="Hash indexes in real systems">
        <p>
          Postgres has <code>CREATE INDEX … USING hash</code> (crash-safe since version 10; it splits buckets incrementally, a
          relative called linear hashing), but B+ trees are used almost everywhere because they also serve ranges and ORDER BY.
          In-memory hash tables are everywhere inside the executor: hash joins and hash aggregates (next lesson).
        </p>
      </Callout>

      <h2>Row stores vs column stores</h2>
      <p>
        Everything above is a <strong>row store</strong> (the textbook name is NSM, n-ary storage model): a page holds whole rows,
        so <code>SELECT * FROM wallets WHERE id = 2</code> reads one page and gets every column. A <strong>column store</strong>{" "}
        (DSM, decomposition storage model) keeps each column in its own pages: all ids together, all owners together, all balances
        together.
      </p>
      <Compare>
        <Side title="Row store (NSM): Postgres, MySQL">
          <Rows title="page 0" head={["id", "owner", "balance"]} rows={[[1, "Asha", 500], [2, "Ravi", 400], [3, "Meera", 900]]} note="One page = whole rows. Great for 'fetch / insert / update one wallet' (OLTP)." />
        </Side>
        <Side title="Column store (DSM): DuckDB, ClickHouse, Redshift">
          <Rows title="three column files" head={["id file", "owner file", "balance file"]} rows={[["1, 2, 3", "Asha, Ravi, Meera", "500, 400, 900"]]} note="One file per column. Great for 'SUM(balance) over every wallet' (analytics); inserting one row touches every file." />
        </Side>
      </Compare>
      <p>
        Do the arithmetic for a 1,000,000-wallet table (6,370 heap pages, about 50 MB; you'll build exactly this table for the
        VACUUM lab in <a href="#/dbms/cc-recovery">Concurrency control and recovery internals</a>):{" "}
        <code>SELECT sum(balance)</code> in a row store reads all 50 MB. A column store reads only the balance column: 1,000,000 ×
        4 bytes = 4 MB before compression, and a column of similar numbers compresses very well (run-length, dictionary, delta
        encoding), often to under 1 MB. That's a 10–50× difference in I/O for analytics. Many formats use a hybrid (PAX): a file
        is cut into row groups, and inside each group values are stored column by column; Parquet and ORC work this way.
      </p>
      <Callout kind="modern" title="Columns + vectorized execution">
        <p>
          Column stores pair naturally with <strong>vectorized</strong> execution (next lesson): an operator receives a batch of,
          say, 2,048 balances in a plain array and adds them in a tight loop the CPU can run with SIMD instructions. That's why
          DuckDB or ClickHouse can sum a billion values in about a second on a laptop, while a row-at-a-time engine spends most of
          its time on per-row overhead.
        </p>
      </Callout>

      <h2>Predict the output</h2>
      <Trap n={1} title="Where does the 4th row go?" tag="slotted page" q={<>On a fresh table, right after <code>st-setup</code> and the UPDATE (lower = 40, upper = 8032; before the TOAST section adds a column), you run <code>INSERT INTO wallets VALUES (4, 'Kabir', 250)</code>. What are its ctid, lp_off and the new lower/upper?</>}>
        <p>
          ctid <code>(0,5)</code>: a new line pointer 5. The tuple is 40 bytes (header 24 + 4 + 1+5 'Kabir' + pad + 4), placed just
          below the lowest tuple: lp_off = 8032 − 40 = <strong>7992</strong>. lower = 40 + 4 = <strong>44</strong>, upper ={" "}
          <strong>7992</strong>. The dead Ravi version in slot 2 is not reused until VACUUM (or page pruning) frees it.
        </p>
      </Trap>
      <Trap n={2} title="Pinned forever" tag="buffer pool" q="A buggy executor forgets to unpin pages after reading them. A 1000-frame pool serves queries happily for a while. What happens next?">
        <p>
          Every leaked pin makes one frame un-evictable. Once all 1000 frames are pinned, the next miss can find no victim and the
          query fails (in Postgres: <code>ERROR: no unpinned buffers available</code>). Pins must always be released, which is
          why SimpleDB and BusTub tests check them.
        </p>
      </Trap>
      <Trap n={3} title="Same scan, LRU-2" tag="replacement" q="In the 4-frame stepper, what would LRU-2 evict if the app had read W0 only once during warm-up (not twice)?">
        <p>
          W0 would have an infinite K-distance too, and among the ∞ pages LRU-2 falls back to plain LRU. W0's single access (t1 or
          t3) is older than T0's (t5), so <strong>W0 is evicted first</strong>. LRU-K protects only pages that have proved they are
          popular K times.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is a slotted page and why do databases use it?">
        <p>
          <b>What:</b> a fixed-size page whose header holds an array of line pointers (offset, length) to tuples stored from the end
          of the page. <b>How:</b> pointers grow forward, tuples grow backward, free space is the gap; a row's address is (page,
          slot). <b>Trade-off:</b> one level of indirection and some header overhead, in exchange for variable-length rows and the
          freedom to move tuples inside a page without touching indexes. <b>Real system:</b> Postgres heap pages are 8 KB with a
          24-byte header and 4-byte line pointers; our three wallets gave lower = 36, upper = 8072.
        </p>
      </QA>
      <QA level="mid" q="What does a buffer pool keep for each frame, and why does the dirty bit matter?">
        <p>
          <b>What:</b> the page table maps (file, page) to frame; each frame has a pin count, a dirty bit and replacement info.{" "}
          <b>How:</b> a pinned frame can't be evicted; a dirty frame must be written back before reuse, and only after the WAL up to
          its pageLSN is flushed. <b>Trade-off:</b> writing dirty pages lazily batches I/O (the <em>no-force</em> policy: COMMIT
          doesn't force pages to disk) but means a crash loses them,
          so the log must be able to redo them. <b>Real system:</b> in PG18 an UPDATE set <code>isdirty = t</code> on the wallets
          page and <code>CHECKPOINT</code> cleared it.
        </p>
      </QA>
      <QA level="mid" q="Explain sequential flooding. How do LRU-K and Clock deal with it?">
        <p>
          <b>What:</b> a large scan touches each page once and, under LRU, evicts every hot page. <b>How:</b> LRU-K ranks pages by
          their K-th last access, so once-touched scan pages (infinite distance) go first; Clock with usage counts (0–5) lets
          frequently used pages survive several sweeps while a scan page reaches 0 after one. Plain one-bit Clock floods like LRU.{" "}
          <b>Trade-off:</b> LRU-K needs access history per page; usage counts are cheap but approximate. <b>Real system:</b>{" "}
          Postgres combines clock-sweep with a small ring buffer for big scans: scanning a 9600-page table left only 96 of its pages
          cached. InnoDB uses a midpoint-insertion LRU.
        </p>
      </QA>
      <QA level="adv" q="Why don't serious databases just use mmap instead of a buffer pool?">
        <p>
          <b>What:</b> mmap maps the file into memory and lets the kernel page it in and out. <b>How it fails:</b> the kernel can
          flush a dirty page before its WAL (breaking recovery), page faults stall threads invisibly, I/O errors arrive as SIGBUS,
          and eviction ignores query knowledge. <b>Trade-off:</b> mmap is far less code and fine for read-mostly data; a buffer pool
          costs engineering but gives control over write order, prefetching and eviction. <b>Real system:</b> MongoDB dropped its
          mmap engine for WiredTiger; LMDB uses mmap deliberately (read-mostly, copy-on-write so order doesn't matter).
        </p>
      </QA>
      <QA level="adv" q="What is latch crabbing?">
        <p>
          <b>What:</b> the protocol threads use to walk a B+ tree concurrently. <b>How:</b> latch the child before releasing the
          parent; release ancestors as soon as the current node is safe (won't split or merge). <b>Trade-off:</b> pessimistic
          crabbing write-latches the root on every insert and becomes a bottleneck; the optimistic version read-latches down and
          retries in the rare unsafe case. <b>Real system:</b> CMU's BusTub project implements both; Postgres uses B-link trees
          with right-sibling pointers.
        </p>
      </QA>

      <QA level="mid" q="Row store vs column store: when do you use each?">
        <p>
          <b>What:</b> a row store keeps whole rows together in a page; a column store keeps each column's values together.{" "}
          <b>How:</b> point lookups and single-row writes touch one page in a row store but every column file in a column store;
          scans of a few columns read only those columns in a column store, and compress far better. <b>Trade-off:</b> OLTP
          (many small reads and writes) wants rows; analytics (scan millions of rows, few columns) wants columns. <b>Real
          system:</b> Postgres/MySQL for the app, and the same data copied into ClickHouse, BigQuery or DuckDB/Parquet for reports.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 20 hours including labs)">
        <p>First the three traps above, on paper, before opening the answers.</p>
        <p>
          <strong>Watch (optional extra):</strong> CMU 15-445 Fall 2025 (Andy Pavlo) lectures #3–10: storage, buffer pools, hash tables, B+ trees,
          index concurrency — <a href="https://www.youtube.com/playlist?list=PLSE8ODhjZXjYMAgsGH-GtY5rJYZ6zjsd5">playlist</a>.
        </p>
        <p>
          <strong>Build (optional extra):</strong> MIT 6.830 SimpleDB (Java),{" "}
          <a href="https://github.com/MIT-DB-Class/simple-db-hw-2022">github.com/MIT-DB-Class/simple-db-hw-2022</a>,{" "}
          <strong>Lab 1</strong>: tuples and schemas, the catalog, <code>HeapPage</code> (a slotted page with a header bitmap),{" "}
          <code>HeapFile</code>, the <code>BufferPool</code> and a <code>SeqScan</code> operator. The repo is archived but builds
          on Java 11 with <code>ant</code>; check on day 1 that <code>ant test</code> runs. Do the labs strictly in order 1 → 2 → 3
          → 4: each builds on the last.
        </p>
        <p>
          <strong>Poke:</strong> rerun every query on this page with <code>pageinspect</code> and <code>pg_buffercache</code> (both
          ship with Postgres: <code>CREATE EXTENSION</code> them in a scratch database). For trap 1, run <code>wallets.sql</code> and{" "}
          <code>update.sql</code> on a fresh table, then insert Kabir and compare with your answer (we got (0,5), lp_off 7992, lower
          44, upper 7992).
        </p>
      </Callout>

      <Recap
        items={[
          <>A table is a heap file of 8 KB pages; a row's address is (page, slot) — <code>ctid</code> in Postgres.</>,
          <>Slotted page: header + line pointers growing forward, tuples growing backward; indexes point at slots, so tuples can move.</>,
          <>An UPDATE writes a new tuple version and stamps the old one's xmax; big values are compressed or moved to TOAST.</>,
          <>Buffer pool = frames + page table + pin count + dirty bit; dirty pages are written back only after their WAL.</>,
          <>LRU floods on big scans; LRU-K and Clock-with-counts resist it; Postgres adds a ring buffer for large sequential scans.</>,
          <>Databases avoid mmap to control write order, stalls and eviction. Latches guard memory structures; crabbing walks B+ trees safely.</>,
          <>Extendible hashing grows one bucket at a time and doubles only its directory; column stores read just the columns a query needs.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You answered the three traps on this page on paper before opening them (SimpleDB Lab 1 is the optional build).</>,
          <>You can draw a slotted page from a <code>heap_page_items</code> output and compute lower/upper for one more insert (trap 1).</>,
          <>Given an access sequence, you can trace LRU, Clock (with counts) and LRU-2 in a 4-frame pool and show sequential flooding.</>,
          <>You can explain why a database keeps its own buffer pool instead of mmap in four points.</>,
          <>You can explain latch vs lock and walk latch crabbing for an insert that splits a leaf.</>,
          <>You can insert keys into an extendible hash table by hand, including one directory doubling and one split without doubling.</>,
          <>You can explain row vs column storage with the <code>sum(balance)</code> arithmetic.</>,
        ]}
      />
    </>
  );
}

/* ======================================================================
   Lesson 2: query processing and the optimizer
   ====================================================================== */

const QP_VOLCANO = `SELECT c.name, o.amount                     -- Project
FROM customers c                              -- Scan customers
JOIN orders o ON o.cust_id = c.id             -- Index nested-loop join
WHERE c.city = 'Pune';                        -- Filter`;

const QP_JAVA = `import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

/** The iterator (Volcano) model: every operator answers next() by calling next() on its child. */
public class Volcano {
    record Row(Object... v) {
        Object get(int i) { return v[i]; }
        @Override public String toString() { return java.util.Arrays.toString(v); }
    }
    interface Op { Row next(); }                                    // null = no more rows

    static class Scan implements Op {
        private final Iterator<Row> it;
        Scan(List<Row> table) { it = table.iterator(); }
        public Row next() {
            Row r = it.hasNext() ? it.next() : null;
            System.out.println("    scan customers -> " + r);
            return r;
        }
    }
    static class Filter implements Op {
        private final Op child; private final Predicate<Row> test;
        Filter(Op child, Predicate<Row> test) { this.child = child; this.test = test; }
        public Row next() {
            for (Row r = child.next(); r != null; r = child.next()) if (test.test(r)) return r;
            return null;
        }
    }
    /** For each outer row, look up matching orders in an index (cust_id -> orders). */
    static class IndexNestedLoopJoin implements Op {
        private final Op outer; private final Map<Integer, List<Row>> index;
        private Row cur; private Iterator<Row> matches = List.<Row>of().iterator();
        IndexNestedLoopJoin(Op outer, Map<Integer, List<Row>> index) { this.outer = outer; this.index = index; }
        public Row next() {
            while (!matches.hasNext()) {
                cur = outer.next();
                if (cur == null) return null;
                matches = index.getOrDefault((Integer) cur.get(0), List.of()).iterator();
                System.out.println("    index probe cust_id=" + cur.get(0));
            }
            Row o = matches.next();
            return new Row(cur.get(1), o.get(2));                    // name, amount
        }
    }

    public static void main(String[] args) {
        List<Row> customers = List.of(new Row(1, "Asha", "Pune"), new Row(2, "Ravi", "Jaipur"), new Row(3, "Meera", "Pune"));
        Map<Integer, List<Row>> ordersByCust = Map.of(
                1, List.of(new Row(501, 1, 1200), new Row(504, 1, 300)),
                2, List.of(new Row(503, 2, 450)),
                3, List.of(new Row(502, 3, 800)));
        Op plan = new IndexNestedLoopJoin(new Filter(new Scan(customers), r -> r.get(2).equals("Pune")), ordersByCust);
        for (Row r = plan.next(); r != null; r = plan.next()) System.out.println("OUTPUT " + r);
    }
}`;

const QP_SETUP = `CREATE TABLE cities (city text, state text, pin text);
INSERT INTO cities VALUES
 ('Pune','Maharashtra','411'), ('Mumbai','Maharashtra','400'), ('Nagpur','Maharashtra','440'), ('Nashik','Maharashtra','422'),
 ('Bengaluru','Karnataka','560'), ('Mysuru','Karnataka','570'), ('Mangaluru','Karnataka','575'), ('Hubballi','Karnataka','580'),
 ('Chennai','Tamil Nadu','600'), ('Coimbatore','Tamil Nadu','641'), ('Madurai','Tamil Nadu','625'), ('Salem','Tamil Nadu','636'),
 ('Jaipur','Rajasthan','302'), ('Udaipur','Rajasthan','313'), ('Jodhpur','Rajasthan','342'), ('Kota','Rajasthan','324'),
 ('Lucknow','Uttar Pradesh','226'), ('Kanpur','Uttar Pradesh','208'), ('Agra','Uttar Pradesh','282'), ('Varanasi','Uttar Pradesh','221');

-- 200,000 customers, 10,000 per city. The city decides the state and the pin.
CREATE TABLE customers (id int PRIMARY KEY, name text, city text, state text, pin text);
INSERT INTO customers
SELECT g, 'cust_' || g, c.city, c.state, c.pin
FROM generate_series(1, 200000) g
JOIN (SELECT *, row_number() OVER () - 1 AS k FROM cities) c ON c.k = g % 20;

-- 1,000,000 orders, 5 per customer.
CREATE TABLE orders (id int PRIMARY KEY, cust_id int NOT NULL, amount int NOT NULL);
INSERT INTO orders
SELECT g, 1 + (g::bigint * 7919) % 200000, 100 + (g * 31) % 9900
FROM generate_series(1, 1000000) g;
CREATE INDEX orders_cust_idx ON orders (cust_id);
ANALYZE;
SET max_parallel_workers_per_gather = 0;   -- simpler plans for this lesson`;

const QP_JOIN = `EXPLAIN (ANALYZE, BUFFERS OFF)
SELECT c.name, o.amount
FROM customers c JOIN orders o ON o.cust_id = c.id
WHERE c.city = 'Pune' AND c.state = 'Maharashtra' AND c.pin = '411';`;

function QueryBody() {
  return (
    <>
      <Scenario
        title="Festival-sale report: what did our Pune customers order?"
        cast={[
          ["customers", "200,000 rows, 10,000 in each of 20 cities; the city decides the state and the pin code"],
          ["orders", "1,000,000 rows, 5 per customer, with an index orders_cust_idx on cust_id"],
          ["Asha, Ravi, Meera", "a 3-customer sample used to trace operators by hand (Asha and Meera live in Pune)"],
          ["the planner", "Postgres's optimizer: guesses row counts from statistics and picks the cheapest plan"],
        ]}
      >
        <p>
          Marketing asks for every order placed by customers in Pune, Maharashtra (pin 411). It is one join. Yet the database has
          to decide how to read each table, which join algorithm to use, and in what order, and it decides using{" "}
          <em>estimates</em>. In this lesson you watch rows flow through the operators one at a time, cost the five join
          algorithms on paper, and then catch the Postgres 18 planner guessing <strong>98 rows</strong> when the truth is{" "}
          <strong>10,000</strong>, and fix it.
        </p>
      </Scenario>

      <h2>The life of a query</h2>
      <Flow
        caption={<>Every SQL statement goes through these stages (the same pipeline you saw in <a href="#/dbms/explain">Reading EXPLAIN</a>). This lesson opens up the last two.</>}
        chart={`flowchart LR
  SQL["SELECT ... JOIN ...<br/>WHERE city = 'Pune'"] --> P["parser<br/>syntax tree"]
  P --> RW["rewriter<br/>expand views"]
  RW --> OPT["planner / optimizer<br/>pick cheapest plan"]
  OPT --> EX["executor<br/>runs the operator tree"]
  EX --> OUT["rows to the client"]
  ST[("pg_stats<br/>statistics")] -.-> OPT`}
      />

      <h2>The iterator (Volcano) model</h2>
      <p>
        A plan is a tree of <strong>operators</strong>: scan, filter, join, sort, aggregate, project. In the classic{" "}
        <strong>iterator model</strong> (named after the Volcano research system) every operator has the same three methods:{" "}
        <code>open()</code>, <code>next()</code> (return one row, or "done"), <code>close()</code>. The root keeps calling{" "}
        <code>next()</code>; each operator calls <code>next()</code> on its children only when it needs another row. Rows are{" "}
        <em>pulled</em> up the tree one at a time, so a <code>LIMIT 1</code> stops all the work below it early. Postgres's
        executor works exactly like this.
      </p>
      <p>Take the 3-customer sample: Asha (Pune), Ravi (Jaipur), Meera (Pune), and four orders: 501 (Asha, ₹1200), 502 (Meera, ₹800), 503 (Ravi, ₹450), 504 (Asha, ₹300).</p>
      <Stepper code="qp-volcano" after={<Code id="qp-volcano" file="pune_orders.sql" code={QP_VOLCANO} />}>
        <Step line={1} caption={<>The client asks Project for a row. Project asks the join; the join needs an outer row, so it asks Filter; Filter asks Scan. Scan returns <b>Asha (Pune)</b>. Filter's test passes.</>}>
          <Rows head={["operator", "call", "returns"]} rows={[["Project", "next()", "…waiting"], ["Join", "next() on outer", "…waiting"], ["Filter", "next()", "Asha (passes)"], ["Scan customers", "next()", "1, Asha, Pune"]]} hl={[4]} />
        </Step>
        <Step line={3} caption={<>The join probes the index on <code>orders.cust_id</code> for 1 and finds 501 and 504. It returns the first match: <b>(Asha, 1200)</b> goes to the client. Nothing else has been read yet.</>}>
          <Rows head={["operator", "call", "returns"]} rows={[["Project", "next()", "Asha, 1200 → client"], ["Join", "index probe cust_id = 1", "501, 504 (keeps 504 for later)"], ["Filter", "—", "—"], ["Scan customers", "—", "—"]]} hl={[1]} />
        </Step>
        <Step line={3} caption={<>Next call: the join still has a pending match, so it returns <b>(Asha, 300)</b> without touching its children at all.</>}>
          <Rows head={["operator", "call", "returns"]} rows={[["Project", "next()", "Asha, 300 → client"], ["Join", "pending match", "504"], ["Filter", "—", "—"], ["Scan customers", "—", "—"]]} hl={[1]} />
        </Step>
        <Step line="2,4" caption={<>Asha's matches are used up, so the join asks Filter again. Scan returns <b>Ravi (Jaipur)</b>; Filter rejects him and asks Scan again inside the same call; Scan returns <b>Meera (Pune)</b>, which passes.</>}>
          <Rows head={["operator", "call", "returns"]} rows={[["Join", "next() on outer", "…waiting"], ["Filter", "next()", "Ravi rejected, Meera passes"], ["Scan customers", "next() ×2", "2, Ravi, Jaipur · 3, Meera, Pune"]]} hl={[2]} />
        </Step>
        <Step line={3} caption={<>Probe for cust_id 3 finds order 502: <b>(Meera, 800)</b>. On the next call Scan returns "done", Filter returns "done", the join returns "done": the query is finished. Ravi's order 503 was never read.</>}>
          <Rows title="result" head={["name", "amount"]} rows={[["Asha", 1200], ["Asha", 300], ["Meera", 800]]} />
        </Step>
      </Stepper>
      <p>The same tree in 50 lines of Java (compiled and run on JDK 26). The trace shows the pull order:</p>
      <Code
        id="qp-java"
        file="Volcano.java"
        code={QP_JAVA}
        output={`    scan customers -> [1, Asha, Pune]
    index probe cust_id=1
OUTPUT [Asha, 1200]
OUTPUT [Asha, 300]
    scan customers -> [2, Ravi, Jaipur]
    scan customers -> [3, Meera, Pune]
    index probe cust_id=3
OUTPUT [Meera, 800]
    scan customers -> null`}
      />
      <Callout kind="modern" title="Other execution models">
        <p>
          One virtual <code>next()</code> call per row is slow for analytics. <strong>Vectorized</strong> engines (DuckDB,
          ClickHouse, Snowflake) pass batches of ~1000 values per call so the CPU can use SIMD. <strong>Compiled</strong> engines
          (HyPer, Umbra) turn the plan into machine code and <em>push</em> rows from scans up to the consumer. Postgres stays with
          row-at-a-time pull, plus optional JIT for expressions.
        </p>
      </Callout>

      <h2>Five join algorithms and what they cost</h2>
      <p>
        <a href="#/dbms/explain">Reading EXPLAIN</a> named the three join methods Postgres chooses from (nested loop, hash,
        merge) and when each is picked. Here you work out <em>why</em>, by costing them on paper. Database textbooks count cost
        in <strong>page I/Os</strong>, because disk dominates. Use round numbers for a bigger
        version of our tables: <strong>customers</strong> has M = 1,000 pages holding m = 100,000 rows; <strong>orders</strong>{" "}
        has N = 5,000 pages holding n = 1,000,000 rows; the pool has B = 102 free frames; one page I/O costs 0.1 ms. For index
        nested loop, <strong>C</strong> is the page reads for one index probe plus fetching the matching rows (here ≈ 3 B+ tree
        levels + 10 heap pages, because each customer has 10 orders scattered over different pages). Ignore the cost of writing
        the final result (it's the same for all).
      </p>
      <Table
        head={["algorithm", "idea", "cost formula", "our numbers", "time"]}
        rows={[
          ["Simple nested loop", "for each customer, scan all of orders", "M + m·N", "1,000 + 100,000 × 5,000 = 500,001,000", "≈ 13.9 hours"],
          ["Block nested loop", "load B−2 pages of customers, scan orders once per block", "M + ⌈M/(B−2)⌉·N", "1,000 + 10 × 5,000 = 51,000", "5.1 s"],
          ["Index nested loop", "for each customer, probe an index on orders.cust_id", "M + m·C", "1,000 + 100,000 × 13 = 1,301,000 (C ≈ 3 index + 10 heap pages)", "130 s"],
          ["Sort-merge join", "sort both on cust_id, then merge in one pass", "sort(M) + sort(N) + M + N", "4,000 + 20,000 + 6,000 = 30,000", "3.0 s"],
          ["Hash join (Grace)", "partition both by hash(cust_id), then build + probe each partition", "3·(M + N)", "3 × 6,000 = 18,000", "1.8 s"],
        ]}
      />
      <Points>
        <li>
          <strong>Put the smaller table outside</strong> in nested loops: orders outside would cost 5,000 + 1,000,000 × 1,000 ≈ 10⁹
          I/Os, twice as bad.
        </li>
        <li>
          <strong>Sorting cost</strong> (next section): customers needs ⌈1000/102⌉ = 10 initial runs merged in 1 pass, so 2 passes
          × 2 × 1,000 = 4,000; orders needs 50 runs, also 1 merge pass: 2 × 2 × 5,000 = 20,000. If an input is already sorted (an
          index on the key), skip its sort.
        </li>
        <li>
          <strong>Hash join</strong> reads both tables, writes the partitions, and reads them back: 3 passes. It needs B larger than
          about √(smaller table) so each partition's hash table fits: √1000 ≈ 32 &lt; 102. If the build side fits in memory to
          begin with, there are no partitions to write and it costs just M + N. Works only for equality joins.
        </li>
        <li>
          <strong>Sort-merge and hash both need an equality join</strong> in Postgres (<code>o.cust_id = c.id</code>). A join on{" "}
          <code>&lt;</code>, <code>&gt;</code> or <code>BETWEEN</code> can only run as a nested loop.
        </li>
        <li>
          <strong>Index nested loop</strong> loses on the whole table (130 s), and still loses for Pune: 5% of customers gives 1,000
          + 5,000 × 13 = 66,000 I/Os, while the 5,000 Pune customers fit in memory, so a hash join costs only M + N = 6,000. It wins
          only when the outer side is tiny: 1,000 + k × 13 &lt; 6,000 means k &lt; about 385 customers (one customer's orders, a
          day's sign-ups).
        </li>
      </Points>
      <p>The hash join on the 3-customer sample, step by step:</p>
      <Stepper code="qp-hash" after={<Code id="qp-hash" file="hash_join.txt" code={`build:  for each customer with city = 'Pune':  table[id] = name
probe:  for each order o:  if table has o.cust_id:  emit (name, o.amount)
        orders: 501 (cust 1, 1200) · 502 (cust 3, 800) · 503 (cust 2, 450) · 504 (cust 1, 300)`} />}>
        <Step line={1} caption={<><b>Build phase.</b> Read the smaller input (Pune customers) once and put it in an in-memory hash table keyed on <code>id</code>. Ravi is filtered out before he gets in.</>}>
          <Rows title="hash table" head={["bucket key (id)", "name"]} rows={[[1, "Asha"], [3, "Meera"]]} />
        </Step>
        <Step line="2-3" caption={<><b>Probe phase.</b> Stream orders once. 501 → key 1 found → emit (Asha, 1200). 502 → key 3 → (Meera, 800). 503 → key 2 not found → skip. 504 → key 1 → (Asha, 300).</>}>
          <Rows title="probing orders" head={["order", "cust_id", "in table?", "emit"]} rows={[[501, 1, "yes", "Asha, 1200"], [502, 3, "yes", "Meera, 800"], [503, 2, "no", "—"], [504, 1, "yes", "Asha, 300"]]} dim={[3]} />
        </Step>
        <Step caption={<><b>When the build side doesn't fit in memory</b>, Grace hash join first splits both tables into k partitions with hash(cust_id) mod k and writes them to disk, then joins partition i of customers with partition i of orders. Matching rows always land in the same partition number. Postgres reports this as <code>Batches: 8</code> (you'll see it below).</>}>
          <Rows head={["partition", "customers", "orders"]} rows={[["hash mod 2 = 0", "—", "503"], ["hash mod 2 = 1", "Asha (1), Meera (3)", "501, 502, 504"]]} note="Toy hash: odd ids go to partition 1. Ravi was filtered out; order 503 (cust 2) lands in partition 0 and finds nobody." />
        </Step>
      </Stepper>
      <Flow
        caption={<>Sort-merge join on the same sample: sort both inputs on the join key, then walk them together like merging two sorted lists.</>}
        chart={`flowchart LR
  C["Pune customers<br/>Asha 1, Meera 3"] --> SC["sort by id<br/>1, 3"]
  O["orders cust_id<br/>1, 3, 2, 1"] --> SO["sort by cust_id<br/>1, 1, 2, 3"]
  SC --> M["merge: advance the smaller side<br/>1=1 emit ×2, 2 skip, 3=3 emit"]
  SO --> M
  M --> R["Asha 1200, Asha 300, Meera 800"]`}
      />

      <h2>External merge sort</h2>
      <p>
        <code>ORDER BY</code>, <code>DISTINCT</code>, sort-merge joins and index builds all need to sort data bigger than memory.
        The answer is <strong>external merge sort</strong>: <em>pass 0</em> reads B pages at a time, sorts them in memory and
        writes each as a sorted <strong>run</strong>; every later pass merges B − 1 runs at a time (one input frame per run, one
        output frame) until a single run is left.
      </p>
      <Callout kind="rule" title="The formula">
        <p>
          With N pages and B frames: number of passes = 1 + ⌈log<sub>B−1</sub>⌈N / B⌉⌉, and total I/O = 2 · N · passes (every pass
          reads and writes everything).
        </p>
      </Callout>
      <p>Tiny example: 8 pages of order amounts (2 per page), B = 3 frames. Passes = 1 + ⌈log₂ 3⌉ = 3, I/O = 2 × 8 × 3 = 48.</p>
      <Stepper code="qp-sort" after={<Code id="qp-sort" file="external_sort.txt" code={`input (8 pages): [450 1200] [300 800] [999 150] [620 75] [1800 310] [90 505] [700 40] [260 880]
pass 0: read 3 pages at a time, sort in memory, write a run
pass 1: 2-way merge (2 input frames + 1 output frame)
pass 2: 2-way merge`} />}>
        <Step line={1} caption={<>8 pages, but only 3 frames of memory. We can never hold more than 6 amounts at once.</>}>
          <Rows head={["page", "amounts"]} rows={[[1, "450 1200"], [2, "300 800"], [3, "999 150"], [4, "620 75"], [5, "1800 310"], [6, "90 505"], [7, "700 40"], [8, "260 880"]]} />
        </Step>
        <Step line={2} caption={<><b>Pass 0</b>: pages 1–3 → run 1, pages 4–6 → run 2, pages 7–8 → run 3. ⌈8/3⌉ = 3 sorted runs. 8 reads + 8 writes.</>}>
          <Rows head={["run", "pages", "sorted amounts"]} rows={[["R1", 3, "150 300 450 800 999 1200"], ["R2", 3, "75 90 310 505 620 1800"], ["R3", 2, "40 260 700 880"]]} />
        </Step>
        <Step line={3} caption={<><b>Pass 1</b>: with 3 frames we can merge only 2 runs at once. R1 + R2 → R12 (6 pages); R3 is carried over. Another 8 reads + 8 writes.</>}>
          <Rows head={["run", "pages", "sorted amounts"]} rows={[["R12", 6, "75 90 150 300 310 450 505 620 800 999 1200 1800"], ["R3", 2, "40 260 700 880"]]} />
        </Step>
        <Step line={4} caption={<><b>Pass 2</b>: R12 + R3 → one sorted run. Done in 3 passes, 48 page I/Os. With B = 102 the same file would be sorted in a single pass 0.</>}>
          <Rows head={["run", "pages", "sorted amounts"]} rows={[["final", 8, "40 75 90 150 260 300 310 450 505 620 700 800 880 999 1200 1800"]]} />
        </Step>
      </Stepper>
      <p>
        Postgres shows which kind of sort it did. <code>work_mem</code> (default 4 MB) is the memory one sort or hash operation
        may use before it spills to temporary files. With 4 MB, 1,000,000 orders don't fit, so it writes runs to disk:
      </p>
      <Compare>
        <Side kind="bad" title="work_mem = 4MB: external merge">
          <Code id="qp-ext" file="psql" code={`SET work_mem = '4MB';
EXPLAIN (ANALYZE, BUFFERS OFF, COSTS OFF)
SELECT id, amount FROM orders ORDER BY amount;`} output={` Sort (actual time=125.187..155.408 rows=1000000.00 loops=1)
   Sort Key: amount
   Sort Method: external merge  Disk: 17704kB
   ->  Seq Scan on orders (actual time=0.204..33.658 rows=1000000.00 loops=1)
 Planning Time: 0.904 ms
 Execution Time: 172.307 ms`} />
        </Side>
        <Side kind="good" title="work_mem = 256MB: in memory">
          <Code id="qp-qs" file="psql" code={`SET work_mem = '256MB';
EXPLAIN (ANALYZE, BUFFERS OFF, COSTS OFF)
SELECT id, amount FROM orders ORDER BY amount;`} output={` Sort (actual time=90.152..109.480 rows=1000000.00 loops=1)
   Sort Key: amount
   Sort Method: quicksort  Memory: 48014kB
   ->  Seq Scan on orders (actual time=0.022..27.900 rows=1000000.00 loops=1)
 Planning Time: 0.028 ms
 Execution Time: 125.306 ms`} />
        </Side>
      </Compare>
      <p><em>Timings are from a laptop with everything cached; the spilled files stayed in the OS cache, which is why the gap is small. On a busy server it is much larger.</em></p>

      <h2>Cost-based optimization</h2>
      <p>
        For one query there are many plans: which index or scan for each table, which join algorithm, and which join order (for
        n tables there are n! orders). The optimizer <strong>enumerates</strong> plans (System R style dynamic programming: best
        plan for every subset of tables, built up from pairs) and picks the one with the lowest <strong>estimated cost</strong>.
        Postgres's cost is in abstract units built from the four settings you used to rebuild a Seq Scan's cost by hand in{" "}
        <a href="#/dbms/explain">Reading EXPLAIN</a>:
      </p>
      <Table
        head={["setting", "default", "meaning"]}
        rows={[
          [<code>seq_page_cost</code>, "1.0", "read one page as part of a sequential scan"],
          [<code>random_page_cost</code>, "4.0", "read one page at a random position (assumes a spinning disk)"],
          [<code>cpu_tuple_cost</code>, "0.01", "process one row"],
          [<code>cpu_operator_cost</code>, "0.0025", "evaluate one operator, e.g. city = 'Pune'"],
        ]}
      />
      <p>You can check the arithmetic on our real table. customers has 1,702 pages and 200,000 rows:</p>
      <Code
        id="qp-cost"
        file="psql"
        code={`SELECT relname, relpages, reltuples::bigint FROM pg_class WHERE relname IN ('customers', 'orders');
EXPLAIN SELECT * FROM customers WHERE city = 'Pune';`}
        output={`  relname  | relpages | reltuples
-----------+----------+-----------
 customers |     1702 |    200000
 orders    |     5406 |   1000000

                           QUERY PLAN
----------------------------------------------------------------
 Seq Scan on customers  (cost=0.00..4202.00 rows=9887 width=37)
   Filter: (city = 'Pune'::text)`}
        note="1702 pages × 1.0 + 200,000 rows × 0.01 + 200,000 × 1 test × 0.0025 = 1702 + 2000 + 500 = 4202. Exactly the plan's total cost."
      />

      <h3>Choosing the join order: dynamic programming</h3>
      <p>
        Add the <code>cities</code> table to the report: <code>cities ⋈ customers ⋈ orders</code> where the city row is Pune. The
        System R (Selinger) optimizer fills a table bottom-up: the best plan for each single table, then for each pair that has a
        join condition, then for all three as the cheapest way to join a best pair with the remaining table. It never considers{" "}
        <code>cities × orders</code>: they share no join condition, so that pair would be a cross product. Costs below use the
        page-I/O model from the join section with our real page counts (cities 1 page, customers 1,702, orders 5,406) and{" "}
        <code>work_mem</code> = 4 MB: a hash table of 10,000 customers fits (597 kB, measured below), one of 200,000 doesn't and
        needs Grace partitioning, 3(M + N).
      </p>
      <Table
        head={["subset", "candidate plans", "cost (page I/Os)", "rows out", "kept"]}
        rows={[
          ["{cities}", "seq scan, filter city = Pune", "1", "1", "✓"],
          ["{customers}", "seq scan (no index on city)", "1,702", "200,000", "✓"],
          ["{orders}", "seq scan, or index on cust_id (only as an inner side)", "5,406", "1,000,000", "✓"],
          ["{cities, customers}", "hash join: build cities (1 row), probe customers", "1 + 1,702 = 1,703", "10,000", "✓"],
          ["{customers, orders}", "hash join, build side of 200,000 doesn't fit: 3 × (1,702 + 5,406)", "21,324", "1,000,000", "✓ (only plan for this pair)"],
          ["{cities, orders}", "no join condition: skipped", "—", "—", "✗"],
          ["all three, split A", "{cities, customers} ⋈ orders: build 10,000 Pune customers (fits), probe orders", "1,703 + 5,406 = 7,109", "50,000", "✓ cheapest"],
          ["all three, split B", "{customers, orders} ⋈ cities", "21,324 + 1 = 21,325", "50,000", "✗"],
        ]}
      />
      <p>
        Real Postgres agrees on the order. <code>EXPLAIN (COSTS OFF)</code> for this query on our data first hash-joins cities with
        customers, then joins orders, using an index nested loop for the last step because its own cost constants rate 10,000
        cached index probes cheaply:
      </p>
      <Code
        id="qp-dp"
        file="psql"
        code={`EXPLAIN (COSTS OFF)
SELECT c.name, o.amount
FROM cities ci JOIN customers c ON c.city = ci.city JOIN orders o ON o.cust_id = c.id
WHERE ci.state = 'Maharashtra' AND ci.pin = '411';`}
        output={`                                     QUERY PLAN
-------------------------------------------------------------------------------------
 Nested Loop
   ->  Hash Join
         Hash Cond: (c.city = ci.city)
         ->  Seq Scan on customers c
         ->  Hash
               ->  Seq Scan on cities ci
                     Filter: ((state = 'Maharashtra'::text) AND (pin = '411'::text))
   ->  Index Scan using orders_cust_idx on orders o
         Index Cond: (cust_id = c.id)`}
        note="Run after CREATE STATISTICS (later in this lesson), with parallelism off."
      />
      <p>
        With n tables the table has 2<sup>n</sup> subsets, which explodes quickly. Postgres runs this exhaustive search up to 11
        tables in the FROM list; from <code>geqo_threshold</code> = 12 upwards it switches to GEQO, a genetic search that finds a
        good order without trying them all.
      </p>

      <h2>Cardinality estimation: where plans go wrong</h2>
      <p>
        Costs depend on <strong>how many rows</strong> each operator produces (its <strong>cardinality</strong>). The planner
        estimates that from statistics that <code>ANALYZE</code> collects by sampling the table: per column, the number of
        distinct values, the <strong>most common values</strong> (MCVs) with their frequencies, and a histogram of the rest. They
        are visible in <code>pg_stats</code>.
      </p>
      <Code
        id="qp-stats"
        file="psql"
        code={`SELECT attname, v AS val, f AS freq
FROM pg_stats, unnest(most_common_vals::text::text[], most_common_freqs) AS u(v, f)
WHERE tablename = 'customers' AND v IN ('Pune', 'Maharashtra', '411')
ORDER BY attname;`}
        output={` attname |     val     |    freq
---------+-------------+-------------
 city    | Pune        | 0.049433332
 pin     | 411         | 0.049433332
 state   | Maharashtra |      0.2015`}
        note="From a 30,000-row sample. The true values are 0.05, 0.05 and 0.20. Your numbers will differ slightly: ANALYZE samples at random."
      />
      <p>
        For <code>city = 'Pune'</code> the estimate is 200,000 × 0.0494 = <strong>9,887</strong> rows: close to the true 10,000.
        But with three conditions, the planner assumes the columns are <strong>independent</strong> and multiplies the
        selectivities. Here they are not: every Pune customer is in Maharashtra with pin 411. (It's the same trap as{" "}
        <code>country = 'IN' AND city = 'Pune'</code> in <a href="#/dbms/explain">Reading EXPLAIN</a>, now with three
        columns and a join on top.)
      </p>
      <Flow
        caption={<>How the planner arrives at 98 rows for <code>city = 'Pune' AND state = 'Maharashtra' AND pin = '411'</code>.</>}
        chart={`flowchart LR
  N["200,000 rows"] --> C["× 0.0494<br/>city = Pune"]
  C --> S["× 0.2015<br/>state = Maharashtra"]
  S --> P["× 0.0494<br/>pin = 411"]
  P --> E["estimate: 98 rows"]
  E -. "truth" .-> A["10,000 rows<br/>100× more"]`}
      />

      <h2>Lab: a misestimate, a plan, and the fix</h2>
      <Code id="qp-setup" file="planner_lab.sql" code={QP_SETUP} note="Run this once (about 10 s). All plans below are real PG18 output from this data; costs, timings and sampled frequencies will differ a little on your machine and after every ANALYZE. Compare the shape of the plan and estimated vs actual rows." />
      <Code
        id="qp-before"
        file="psql"
        code={QP_JOIN}
        output={` Nested Loop  (cost=0.42..7513.11 rows=489 width=15) (actual time=0.013..38.884 rows=50000.00 loops=1)
   ->  Seq Scan on customers c  (cost=0.00..5202.00 rows=98 width=15) (actual time=0.004..9.127 rows=10000.00 loops=1)
         Filter: ((city = 'Pune'::text) AND (state = 'Maharashtra'::text) AND (pin = '411'::text))
         Rows Removed by Filter: 190000
   ->  Index Scan using orders_cust_idx on orders o  (cost=0.42..23.53 rows=5 width=8) (actual time=0.001..0.003 rows=5.00 loops=10000)
         Index Cond: (cust_id = c.id)
         Index Searches: 10000
 Planning Time: 0.267 ms
 Execution Time: 39.719 ms`}
        note="Read 'rows=98 … actual rows=10000.00': a 100× underestimate. The planner chose an index nested loop expecting 98 index probes; it did 10,000 (loops=10000). The join's rows=489 comes from the join selectivity 1 / max(distinct cust_id, distinct id) = 1/200,000: 98 × 1,000,000 / 200,000 ≈ 490. PG18 prints actual rows with two decimals; costs and times vary by machine."
      />
      <p>
        Fix it by telling Postgres the columns are related. <strong>Extended statistics</strong> of kind{" "}
        <code>dependencies</code> measure how strongly one column determines another:
      </p>
      <Code
        id="qp-fix"
        file="psql"
        code={`CREATE STATISTICS cust_geo (dependencies) ON city, state, pin FROM customers;
ANALYZE customers;
EXPLAIN (ANALYZE, BUFFERS OFF)
SELECT c.name, o.amount
FROM customers c JOIN orders o ON o.cust_id = c.id
WHERE c.city = 'Pune' AND c.state = 'Maharashtra' AND c.pin = '411';`}
        output={` Hash Join  (cost=5327.00..23358.06 rows=49927 width=15) (actual time=9.373..64.146 rows=50000.00 loops=1)
   Hash Cond: (o.cust_id = c.id)
   ->  Seq Scan on orders o  (cost=0.00..15406.00 rows=1000000 width=8) (actual time=0.006..24.428 rows=1000000.00 loops=1)
   ->  Hash  (cost=5202.00..5202.00 rows=10000 width=15) (actual time=9.363..9.364 rows=10000.00 loops=1)
         Buckets: 16384  Batches: 1  Memory Usage: 597kB
         ->  Seq Scan on customers c  (cost=0.00..5202.00 rows=10000 width=15) (actual time=0.002..8.972 rows=10000.00 loops=1)
               Filter: ((city = 'Pune'::text) AND (state = 'Maharashtra'::text) AND (pin = '411'::text))
               Rows Removed by Filter: 190000
 Planning Time: 0.077 ms
 Execution Time: 64.964 ms`}
        note="Estimated rows now 10,000 (exactly right) and the join estimate 49,927 vs 50,000 actual. With 10,000 outer rows, the planner prefers hashing all of orders over 10,000 random index probes."
      />
      <p>
        Now force the alternatives with <code>enable_*</code> switches (they don't forbid a method, they make it look hugely
        expensive) and compare the planner's cost with the real time:
      </p>
      <Table
        head={["plan", "how forced", "estimated cost", "actual time (warm cache)"]}
        rows={[
          ["Hash Join", "default, after CREATE STATISTICS", "23,358", "65 ms"],
          ["Nested Loop + index", "SET enable_hashjoin = off", "38,155", "32 ms"],
          ["Merge Join (index scan of orders + sort customers)", "also SET enable_nestloop = off", "51,244", "254 ms"],
          ["Nested Loop + index", "default, but SET random_page_cost = 1.1", "18,342", "29 ms"],
        ]}
      />
      <Callout kind="trap" title="Correct estimates, still not the fastest plan">
        <p>
          The planner ranked the hash join cheapest, but the nested loop ran twice as fast. Why? Its cost model charges{" "}
          <code>random_page_cost = 4</code> for each index probe, assuming a spinning disk; on this laptop every page was already in
          RAM. Lowering it to 1.1 (the usual setting for SSDs) made the planner pick the nested loop by itself. Two separate
          things can be wrong: the <strong>row estimates</strong> (fix with statistics) and the <strong>cost constants</strong>{" "}
          (tune for your hardware). Also note: costs are not milliseconds; compare them only with each other.
        </p>
      </Callout>
      <p>And here is how a hash join behaves when its build side doesn't fit in <code>work_mem</code>: Grace-style batches.</p>
      <Code
        id="qp-batches"
        file="psql"
        code={`SET work_mem = '64kB';
EXPLAIN (ANALYZE, BUFFERS OFF, COSTS OFF)
SELECT c.name, o.amount FROM customers c JOIN orders o ON o.cust_id = c.id
WHERE c.city = 'Pune' AND c.state = 'Maharashtra' AND c.pin = '411';`}
        output={` Hash Join (actual time=18.640..129.099 rows=50000.00 loops=1)
   Hash Cond: (o.cust_id = c.id)
   ->  Seq Scan on orders o (actual time=0.024..30.510 rows=1000000.00 loops=1)
   ->  Hash (actual time=18.608..18.608 rows=10000.00 loops=1)
         Buckets: 4096  Batches: 8  Memory Usage: 93kB
         ->  Seq Scan on customers c (actual time=0.135..17.534 rows=10000.00 loops=1)
               Filter: ((city = 'Pune'::text) AND (state = 'Maharashtra'::text) AND (pin = '411'::text))
               Rows Removed by Filter: 190000
 Planning Time: 2.393 ms
 Execution Time: 129.906 ms`}
        note="Batches: 8 means both inputs were split into 8 partitions on disk and joined one partition at a time: twice as slow as the in-memory version."
      />

      <h2>Stale statistics</h2>
      <p>
        Statistics are a snapshot from the last <code>ANALYZE</code>. Autovacuum re-analyzes a table after about 10% of it changes,
        but a big batch load can run queries before that happens (you saw a stale estimate pick a bad join in{" "}
        <a href="#/dbms/explain">Reading EXPLAIN</a>). Simulate it here: switch autovacuum off for the table and add
        100,000 new Pune customers.
      </p>
      <Code
        id="qp-stale"
        file="psql"
        code={`ALTER TABLE customers SET (autovacuum_enabled = false);
INSERT INTO customers
SELECT g, 'cust_' || g, 'Pune', 'Maharashtra', '411' FROM generate_series(200001, 300000) g;
EXPLAIN (ANALYZE, TIMING OFF, SUMMARY OFF, BUFFERS OFF) SELECT * FROM customers WHERE city = 'Pune';
ANALYZE customers;
EXPLAIN (ANALYZE, TIMING OFF, SUMMARY OFF, BUFFERS OFF) SELECT * FROM customers WHERE city = 'Pune';`}
        output={`                                           QUERY PLAN
-------------------------------------------------------------------------------------------------
 Seq Scan on customers  (cost=0.00..6258.56 rows=14894 width=37) (actual rows=110000.00 loops=1)
   Filter: (city = 'Pune'::text)
   Rows Removed by Filter: 190000

                                            QUERY PLAN
--------------------------------------------------------------------------------------------------
 Seq Scan on customers  (cost=0.00..6285.00 rows=109330 width=36) (actual rows=110000.00 loops=1)
   Filter: (city = 'Pune'::text)
   Rows Removed by Filter: 190000`}
        note="Before ANALYZE: Pune is still '5% of the table', scaled up only because the file grew (14,894). Truth: 110,000. Any join above this scan would be planned for 7× fewer rows. After ANALYZE the estimate is right."
      />
      <Callout kind="tip" title="How to read a plan for misestimates">
        <p>
          Walk the plan bottom-up and compare <code>rows=</code> (estimate) with <code>actual rows=</code> on each node. The{" "}
          <em>lowest</em> node where they differ by 10× or more is where the bad plan starts; everything above inherits the error.
          Fixes, in order: <code>ANALYZE</code>, raise the column's statistics target (<code>ALTER TABLE … ALTER COLUMN … SET
          STATISTICS 1000</code>), <code>CREATE STATISTICS</code> for correlated columns, rewrite the query.
        </p>
      </Callout>

      <h2>Predict the output</h2>
      <Trap n={1} title="Passes of a bigger sort" tag="external sort" q="Sort a 108-page file with B = 5 buffer frames. How many passes and how many page I/Os?">
        <p>
          Pass 0 makes ⌈108/5⌉ = 22 runs. Each later pass merges B − 1 = 4 runs: 22 → 6 → 2 → 1, three more passes. Total{" "}
          <strong>4 passes</strong> = 1 + ⌈log₄ 22⌉, and I/O = 2 × 108 × 4 = <strong>864</strong>.
        </p>
      </Trap>
      <Trap n={2} title="Two equal conditions" tag="estimation" q={<>Without extended statistics, what row estimate does Postgres give for <code>WHERE city = 'Pune' AND pin = '411'</code> on our 200,000 customers?</>}>
        <p>
          It multiplies: 200,000 × 0.0494 × 0.0494 ≈ <strong>489</strong> (your sample may give ~480–520). The truth is 10,000. A
          dependency statistic on (city, pin) tells it pin adds no new filtering once city is known.
        </p>
      </Trap>
      <Trap n={3} title="Which side to build?" tag="hash join" q="Postgres hashes customers (10,000 rows) and streams orders (1,000,000). Why not the other way round?">
        <p>
          The build side must fit in memory (<code>work_mem</code>): 10,000 rows took 597 kB; 1,000,000 orders would need ~50× more
          and would spill into many batches. Always build on the smaller input (after filters) and probe with the bigger one.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is the iterator (Volcano) model?">
        <p>
          <b>What:</b> each operator implements open/next/close and returns one row per next() call. <b>How:</b> the root pulls,
          and each operator pulls from its children only as needed, so rows stream without materializing everything and LIMIT stops
          work early. <b>Trade-off:</b> simple and composable, but one function call per row per operator wastes CPU on large
          scans. <b>Real system:</b> Postgres executes plans this way; DuckDB and ClickHouse use vectorized batches instead.
        </p>
      </QA>
      <QA level="mid" q="Compare nested loop, sort-merge and hash join. When does each win?">
        <p>
          <b>What:</b> three ways to match rows on a join key. <b>How:</b> nested loop scans or index-probes the inner side per outer
          row; sort-merge sorts both and merges; hash join builds a hash table on one side and probes with the other.{" "}
          <b>Trade-off:</b> index nested loop wins for a small outer side with an index (cost ≈ outer rows × probe); hash join wins
          for big unsorted equality joins (≈ 3(M+N) I/Os); sort-merge wins when inputs are already sorted, and for big
          equality joins on big inputs where hashing spills. Inequality joins (&lt;, BETWEEN) can only use nested loop in Postgres. <b>Real system:</b> our PG18 lab picked nested loop for an estimated 98 Pune
          customers and hash join for 10,000.
        </p>
      </QA>
      <QA level="mid" q="How does a planner estimate row counts, and why do correlated columns break it?">
        <p>
          <b>What:</b> selectivity estimation from statistics. <b>How:</b> ANALYZE samples rows and stores MCVs, frequencies,
          histograms and n_distinct; for several predicates the planner multiplies selectivities, assuming independence.{" "}
          <b>Trade-off:</b> cheap and usually close for one column, but wrong by orders of magnitude for related columns. <b>Real
          system:</b> city/state/pin gave 98 instead of 10,000 in PG18; <code>CREATE STATISTICS … (dependencies)</code> fixed it to
          10,000 and changed the join plan.
        </p>
      </QA>
      <QA level="adv" q="A query was fast yesterday and slow today, with no code change. How do you investigate?">
        <p>
          <b>What:</b> usually a plan change. <b>How:</b> get <code>EXPLAIN (ANALYZE, BUFFERS)</code>, compare estimated vs actual
          rows bottom-up, find the first node off by 10×; check <code>pg_stat_user_tables.last_analyze</code> /{" "}
          <code>last_autoanalyze</code> and how much data changed (stale stats), parameter values (generic vs custom plans for
          prepared statements), and cost settings. <b>Trade-off:</b> forcing a plan with <code>enable_*</code> is fine for
          diagnosis, never for production; fix the statistics instead. <b>Real system:</b> after a batch load, our estimate was
          14,894 vs 110,000 actual until ANALYZE.
        </p>
      </QA>
      <QA level="adv" q="What is external merge sort and what does it cost?">
        <p>
          <b>What:</b> sorting data larger than memory. <b>How:</b> pass 0 makes ⌈N/B⌉ sorted runs, then (B−1)-way merges until one
          run remains. <b>Cost:</b> 2N × (1 + ⌈log<sub>B−1</sub>⌈N/B⌉⌉) page I/Os. <b>Trade-off:</b> more memory means fewer
          passes; with realistic B almost every sort finishes in 2 passes. <b>Real system:</b> Postgres reports{" "}
          <code>Sort Method: external merge Disk: 17704kB</code> when <code>work_mem</code> is too small, and quicksort in memory
          otherwise.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 30 hours)">
        <p>First the three traps above, on paper, before opening the answers.</p>
        <p>
          <strong>Watch (optional extra):</strong> CMU 15-445 Fall 2025 lectures #11–16 (sorting and aggregation, joins, query execution, query
          optimization) — <a href="https://www.youtube.com/playlist?list=PLSE8ODhjZXjYMAgsGH-GtY5rJYZ6zjsd5">playlist</a>.
        </p>
        <p>
          <strong>Build (optional extra):</strong> SimpleDB <strong>Lab 2</strong> (operators: Filter, Join, Aggregate, plus insert/delete and buffer
          pool eviction) and <strong>Lab 3</strong> (a cost-based join optimizer: table statistics, selectivity estimates and
          Selinger-style join ordering). Lab 3 is this lesson in code.
        </p>
        <p>
          <strong>Planner lab:</strong> run <code>planner_lab.sql</code> above, read <code>pg_stats</code> for your own data,
          reproduce the 98 vs 10,000 misestimate, fix it with <code>CREATE STATISTICS</code>, then compare plans with{" "}
          <code>enable_hashjoin = off</code> and <code>enable_nestloop = off</code>. Write down estimated vs actual rows for each.
        </p>
      </Callout>

      <Recap
        items={[
          <>Plans are operator trees; the iterator model pulls one row at a time with next(), so LIMIT stops work early.</>,
          <>Join costs: simple NLJ M + m·N, block NLJ M + ⌈M/(B−2)⌉·N, index NLJ M + m·C, sort-merge sort + M + N, hash 3(M + N).</>,
          <>External merge sort: 1 + ⌈log<sub>B−1</sub>⌈N/B⌉⌉ passes, 2N I/Os each.</>,
          <>The optimizer picks the lowest estimated cost; cost = pages × page costs + rows × CPU costs.</>,
          <>Estimates come from pg_stats and assume independent columns; correlated columns and stale stats cause 10–100× misestimates.</>,
          <>Fix estimates with ANALYZE and CREATE STATISTICS; tune random_page_cost for SSDs; use enable_* only to diagnose.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You answered the three traps on this page on paper before opening them (SimpleDB Labs 2 and 3 are the optional build).</>,
          <>You can compute the five join costs and the external-sort passes for new M, N, B values without notes.</>,
          <>You reproduced a correlated-column misestimate on your own Postgres and fixed it with <code>CREATE STATISTICS</code>, showing estimated vs actual rows before and after.</>,
          <>You can explain, with the stale-stats example, how out-of-date statistics lead to a bad plan.</>,
        ]}
      />
    </>
  );
}

/* ======================================================================
   Lesson 3: concurrency control and recovery internals
   ====================================================================== */

const CC_MVCC = `-- session A: the transfer, left open for a few seconds
BEGIN;
UPDATE wallets SET balance = balance - 100 WHERE id = 1;   -- Asha
UPDATE wallets SET balance = balance + 100 WHERE id = 2;   -- Ravi
SELECT pg_current_xact_id() AS a_xid, pg_current_snapshot() AS a_snapshot;

-- session B, meanwhile:
SELECT pg_current_snapshot() AS b_snapshot;
SELECT ctid, xmin, xmax, * FROM wallets ORDER BY id;
SELECT lp, t_xmin, t_xmax, t_ctid FROM heap_page_items(get_raw_page('wallets', 0));`;

const CC_VAC_B = `-- session B, while A is idle:
SELECT pid, state, backend_xmin FROM pg_stat_activity WHERE state LIKE 'idle in%';
UPDATE wallets SET balance = balance + 10;      -- ₹10 cashback for all 1,000,000 wallets
VACUUM VERBOSE wallets;
SELECT n_live_tup, n_dead_tup FROM pg_stat_user_tables WHERE relname = 'wallets';`;

const CC_HOT = `CREATE TABLE w100 (id int PRIMARY KEY, owner text, balance int) WITH (fillfactor = 100);
CREATE TABLE w50  (id int PRIMARY KEY, owner text, balance int) WITH (fillfactor = 50);
INSERT INTO w100 SELECT g, 'user_' || g, 100 FROM generate_series(1, 100000) g;
INSERT INTO w50  SELECT g, 'user_' || g, 100 FROM generate_series(1, 100000) g;
UPDATE w100 SET balance = balance + 10;
UPDATE w50  SET balance = balance + 10;
SELECT pg_sleep(1.1);          -- statistics are flushed about once a second
SELECT relname, n_tup_upd, n_tup_hot_upd, pg_relation_size(indexrelid) / 8192 AS index_pages
FROM pg_stat_user_tables JOIN pg_index ON indrelid = relid
WHERE relname IN ('w100', 'w50') ORDER BY relname DESC;`;

const CC_WAL = `CHECKPOINT;
SELECT pg_current_wal_lsn();                          -- 0/4D1999A8
BEGIN;                                                -- xid 958
UPDATE wallets SET balance = balance - 100 WHERE id = 1;
UPDATE wallets SET balance = balance + 100 WHERE id = 2;
COMMIT;
BEGIN;                                                -- xid 959: the same transfer again
UPDATE wallets SET balance = balance - 100 WHERE id = 1;
UPDATE wallets SET balance = balance + 100 WHERE id = 2;
COMMIT;`;

const ARIES_LOG = `LSN 10   BEGIN_CHECKPOINT
LSN 20   END_CHECKPOINT   ATT = {}   DPT = {}
LSN 30   T1 UPDATE  P1  Asha   1000 -> 900    prevLSN -
LSN 40   T2 UPDATE  P2  Meera   900 -> 950    prevLSN -
LSN 50   T1 UPDATE  P1  Ravi    500 -> 600    prevLSN 30
LSN 60   T1 COMMIT                            prevLSN 50
LSN 70   T3 UPDATE  P3  Kabir     0 -> 250    prevLSN -
LSN 80   T2 UPDATE  P1  Asha    900 -> 850    prevLSN 40
LSN 90   T1 END
---- CRASH ----   on disk: P1 pageLSN 30, P2 pageLSN 5, P3 pageLSN 70
LSN 100  T2 CLR     P1  Asha    850 -> 900    undoNext 40
LSN 110  T3 CLR     P3  Kabir   250 -> 0      undoNext -
LSN 120  T3 END
LSN 130  T2 CLR     P2  Meera   950 -> 900    undoNext -
LSN 140  T2 END`;

const PAGES_HEAD = ["page", "pageLSN", "contents"];
const ATT_HEAD = ["ATT: txn", "status", "lastLSN"];
const DPT_HEAD = ["DPT: page", "recLSN"];

function RecoveryBody() {
  return (
    <>
      <Scenario
        title="One night at the wallet startup"
        cast={[
          ["wallets", "Asha ₹1000, Ravi ₹500, Meera ₹900 (later: 1,000,000 wallets for the VACUUM lab)"],
          ["the transfer", "Asha sends Ravi ₹100: two UPDATEs in one transaction"],
          ["session A", "a REPEATABLE READ report that an analyst leaves open over lunch"],
          ["WAL + archive", "the write-ahead log, copied to an archive folder so we can replay it"],
          ["the intern", "runs DROP TABLE wallets at 13:41:48 by mistake"],
        ]}
      >
        <p>
          Three things happen tonight. Asha's transfer runs while others are reading. A cashback job updates a million wallets
          but <code>VACUUM</code> can't clean up after it, because one idle report is still open. And an intern drops the whole
          table. You'll see how Postgres keeps readers and writers apart (MVCC), why the dead rows pile up (bloat), how the WAL
          makes commits durable, how ARIES recovers after a crash, and finally how to get the table back to the second before the
          DROP. Everything except the ARIES walk-through ran on Postgres 18. Each lab starts from a fresh <code>wallets</code>{" "}
          table (or a fresh scratch cluster), so transaction ids and balances restart between sections. (Same table as in{" "}
          <a href="#/dbms/storage">Storage and the buffer pool</a>, new starting balances: Asha 1000, Ravi 500, Meera 900.)
        </p>
      </Scenario>

      <h2>MVCC in Postgres: every row version carries xmin and xmax</h2>
      <p>
        You met <code>xmin</code> (the transaction id, <em>xid</em>, that created a tuple version) and <code>xmax</code> (the xid
        that deleted or replaced it) with <code>heap_page_items</code> in <a href="#/dbms/acid-internals">How ACID is implemented</a>. The next level is what happens{" "}
        <em>while</em> a writer is still running: which version does a concurrent reader get, and who decides? The answer is the
        reader's <strong>snapshot</strong>. This lab uses a fresh 3-row <code>wallets</code> table in its own database; the
        loading INSERT was xid 1100 and session A is xid 1101.
      </p>
      <p>Step through the page as A runs, then compare with the real two-session output under the stepper.</p>
      <Stepper code="cc-mvcc" after={<Code
        id="cc-mvcc"
        file="two_sessions.sql"
        code={CC_MVCC}
        output={`-- session A
 a_xid | a_snapshot
-------+------------
  1101 | 1101:1101:

-- session B (while A is still open)
 b_snapshot
------------
 1101:1101:

 ctid  | xmin | xmax | id | owner | balance
-------+------+------+----+-------+---------
 (0,1) | 1100 | 1101 |  1 | Asha  |    1000
 (0,2) | 1100 | 1101 |  2 | Ravi  |     500
 (0,3) | 1100 |    0 |  3 | Meera |     900

 lp | t_xmin | t_xmax | t_ctid
----+--------+--------+--------
  1 |   1100 |   1101 | (0,4)
  2 |   1100 |   1101 | (0,5)
  3 |   1100 |      0 | (0,3)
  4 |   1101 |      0 | (0,4)
  5 |   1101 |      0 | (0,5)

-- session A, after its updates, then COMMIT
 ctid  | xmin | xmax | id | owner | balance
-------+------+------+----+-------+---------
 (0,4) | 1101 |    0 |  1 | Asha  |     900
 (0,5) | 1101 |    0 |  2 | Ravi  |     600
 (0,3) | 1100 |    0 |  3 | Meera |     900`}
        note="Two psql sessions run side by side on PG18. xid 1100 inserted the rows; A is xid 1101. B still sees the old balances, and can even see that 1101 has 'claimed' them (xmax = 1101). The page holds both versions."
      />}>
        <Step caption={<>After the load: three versions, all created by xid <b>1100</b> (committed). Every snapshot taken later sees them.</>}>
          <Rows title="page 0" head={["slot", "xmin", "xmax", "row", "visible to B?"]} rows={[[1, 1100, 0, "Asha 1000", "yes"], [2, 1100, 0, "Ravi 500", "yes"], [3, 1100, 0, "Meera 900", "yes"]]} />
        </Step>
        <Step line="3" caption={<>A (xid <b>1101</b>) updates Asha: new version in slot 4 with xmin 1101; the old one gets xmax 1101. To B, 1101 is still running, so the new version is <em>not</em> visible and the old one still is.</>}>
          <Rows title="page 0" head={["slot", "xmin", "xmax", "row", "visible to B?"]} rows={[[1, 1100, 1101, "Asha 1000", "yes (1101 not committed)"], [2, 1100, 0, "Ravi 500", "yes"], [3, 1100, 0, "Meera 900", "yes"], [4, 1101, 0, "Asha 900", "no (1101 not committed)"]]} hl={[4]} />
        </Step>
        <Step line="4" caption={<>A updates Ravi the same way: slot 5. B's queries return Asha 1000 and Ravi 500: a consistent "before" picture, and B never waited for a lock.</>}>
          <Rows title="page 0" head={["slot", "xmin", "xmax", "row", "visible to B?"]} rows={[[1, 1100, 1101, "Asha 1000", "yes"], [2, 1100, 1101, "Ravi 500", "yes"], [3, 1100, 0, "Meera 900", "yes"], [4, 1101, 0, "Asha 900", "no"], [5, 1101, 0, "Ravi 600", "no"]]} hl={[5]} />
        </Step>
        <Step caption={<>A commits: Postgres flips xid 1101 to "committed" in the commit log (<code>pg_xact</code>), a 2-bit status per xid. No tuple is touched. A new snapshot now sees slots 3, 4, 5; slots 1 and 2 are dead to everyone new.</>}>
          <Rows title="page 0" head={["slot", "xmin", "xmax", "row", "visible to a new snapshot?"]} rows={[[1, 1100, 1101, "Asha 1000", "no: dead"], [2, 1100, 1101, "Ravi 500", "no: dead"], [3, 1100, 0, "Meera 900", "yes"], [4, 1101, 0, "Asha 900", "yes"], [5, 1101, 0, "Ravi 600", "yes"]]} dim={[1, 2]} />
        </Step>
      </Stepper>

      <h2>Snapshots and the visibility rules</h2>
      <p>
        A snapshot is printed as <code>xmin:xmax:xip_list</code>. Careful: these are the <em>snapshot's</em> xmin and xmax, two
        boundaries on transaction ids, not the tuple columns with the same names. <strong>xmin</strong>: the oldest xid still running; everything
        below it has finished. <strong>xmax</strong>: every xid at or above it counts as "not finished yet". <strong>xip_list</strong>:
        xids in between that were still running. B's snapshot <code>1101:1101:</code> says "1100 and below are done; 1101 and up
        are invisible". Whether a finished xid committed or aborted is looked up in <code>pg_xact</code> (and cached on the tuple
        as <em>hint bits</em>, which is why a first read can dirty a page).
      </p>
      <Flow
        caption={<>Is a tuple version visible to my snapshot? Traced for slot 1 (Asha 1000, xmin 1100, xmax 1101) as seen by B.</>}
        chart={`flowchart TD
  A{"xmin committed and<br/>before my snapshot?"} -- "no" --> NO["invisible<br/>(created by someone<br/>I can't see yet)"]
  A -- "yes · 1100 committed" --> B{"xmax = 0, or xmax aborted?"}
  B -- "yes" --> YES["visible"]
  B -- "no · xmax 1101" --> C{"xmax committed and<br/>before my snapshot?"}
  C -- "no · 1101 still running for me" --> YES
  C -- "yes" --> GONE["invisible<br/>(deleted before I started)"]`}
      />
      <Callout kind="rule" title="READ COMMITTED vs REPEATABLE READ is just 'when is the snapshot taken'">
        <p>
          READ COMMITTED takes a fresh snapshot for <em>every statement</em>; REPEATABLE READ takes one at the first statement and
          keeps it until COMMIT. That single difference explains the non-repeatable reads of{" "}
          <a href="#/dbms/isolation">Isolation levels and anomalies</a>, and also why a long REPEATABLE READ transaction is
          dangerous for VACUUM (two sections down).
        </p>
      </Callout>

      <h2>Undo-based MVCC: how InnoDB does it (per the MySQL 8 manual)</h2>
      <Compare>
        <Side title="Postgres: versions live in the table">
          <Points>
            <li>UPDATE inserts a new tuple; the old one stays in the heap page.</li>
            <li>Rollback is instant: the aborted xid's versions are simply invisible.</li>
            <li>Cost: dead tuples (bloat) that VACUUM must remove; every non-HOT update adds entries to every index.</li>
          </Points>
        </Side>
        <Side title="InnoDB: newest version in place, old ones in undo">
          <Points>
            <li>UPDATE changes the row inside the clustered index and writes the old values to the <strong>undo log</strong>; the row keeps a roll pointer (<code>DB_ROLL_PTR</code>) to it.</li>
            <li>An old snapshot rebuilds the version it needs by following the roll-pointer chain backwards.</li>
            <li>Cost: rollback must apply undo (slow for big transactions); long-running reads make the undo "history list" grow until the purge thread can discard it.</li>
          </Points>
        </Side>
      </Compare>
      <Flow
        caption={<>Where Asha's old balance (1000) lives after the transfer, in each engine.</>}
        chart={`flowchart LR
  subgraph PG["Postgres heap page 0"]
    O["slot 1: Asha 1000<br/>xmax 1101"] -- "t_ctid" --> N["slot 4: Asha 900<br/>xmin 1101"]
  end
  subgraph IN["InnoDB"]
    R["clustered index row:<br/>Asha 900, trx 1101"] -- "roll pointer" --> U["undo log record:<br/>balance was 1000"]
  end`}
      />

      <h2>VACUUM, bloat, and the transaction that blocks it</h2>
      <p>
        You ran the bloat lab in <a href="#/dbms/production">Postgres in production</a>: an idle REPEATABLE READ session, a million-row UPDATE, and <code>VACUUM VERBOSE</code>{" "}
        reporting rows that are "dead but not yet removable". Here is the next level: <em>exactly</em> where VACUUM's cutoff comes
        from. Every session advertises a <strong>backend_xmin</strong> in <code>pg_stat_activity</code>: the oldest xid its
        snapshot still treats as running, so it might still need any version deleted after that. VACUUM may remove only versions
        whose deleting transaction is older than the smallest backend_xmin. For ordinary tables only sessions in the{" "}
        <strong>same database</strong> count; replication slots, hot-standby feedback and the shared catalogs hold back the whole
        cluster. We repeated the roadmap's lab on a fresh 1,000,000-wallet table (6,370 pages), with session A holding{" "}
        <code>BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT sum(balance) FROM wallets;</code> idle:
      </p>
      <Code
        id="cc-vac-b"
        file="session_b.sql"
        code={CC_VAC_B}
        output={`  pid  |        state        | backend_xmin
-------+---------------------+--------------
 89364 | idle in transaction |          934

UPDATE 1000000
INFO:  vacuuming "postgres.public.wallets"
INFO:  finished vacuuming "postgres.public.wallets": index scans: 0
pages: 0 removed, 12739 remain, 12739 scanned (100.00% of total), 0 eagerly scanned
tuples: 0 removed, 2000000 remain, 1000000 are dead but not yet removable
removable cutoff: 934, which was 1 XIDs old when operation ended
...
 n_live_tup | n_dead_tup
------------+------------
    1000000 |    1000000`}
        note="The removable cutoff 934 is exactly A's backend_xmin. TOAST-table lines trimmed. After A committed, the same VACUUM printed '1000000 removed … removable cutoff: 937' and 'visibility map: 12739 pages set all-visible', but still 'pages: 0 removed, 12739 remain': the table doubled from 6,370 pages and stays that size."
      />
      <Callout kind="warn" title="Production rules that come from this lab">
        <Points>
          <li>Set <code>idle_in_transaction_session_timeout</code> (e.g. 60 s) so forgotten transactions are killed.</li>
          <li>Alert on the oldest <code>backend_xmin</code> / <code>xact_start</code> in <code>pg_stat_activity</code>, and on replication slots and hot-standby feedback, which hold the horizon back for every database in the cluster.</li>
          <li>To actually shrink a bloated table: <code>VACUUM FULL</code> (rewrites it, but takes an exclusive lock) or the <code>pg_repack</code> extension (online).</li>
          <li>VACUUM also <strong>freezes</strong> old tuples so 32-bit xids can wrap around safely; blocking it for weeks risks a forced shutdown to prevent wraparound.</li>
        </Points>
      </Callout>

      <h2>HOT updates and fillfactor</h2>
      <p>
        Every normal UPDATE adds a new entry to <em>every</em> index of the table, because the new version has a new ctid. A{" "}
        <strong>HOT</strong> (heap-only tuple) update avoids that when two conditions hold: <strong>no indexed column
        changed</strong>, and the new version <strong>fits on the same page</strong>. The old version then points to the new one
        inside the page, and the index keeps pointing at the old slot, which redirects. <code>fillfactor</code> leaves room on each
        page for exactly this.
      </p>
      <Code
        id="cc-hot"
        file="hot.sql"
        code={CC_HOT}
        output={` relname | n_tup_upd | n_tup_hot_upd | index_pages
---------+-----------+---------------+-------------
 w50     |    100000 |        100000 |         276
 w100    |    100000 |             0 |         551`}
        note="Run as one script in a fresh database. Both indexes started at 276 pages. Full pages (fillfactor 100): zero HOT updates and the index doubled. Half-empty pages: every update was HOT and the index didn't grow at all. With fillfactor 70 we measured 44% HOT: the free space must fit a whole new version."
      />
      <Flow
        caption={<>A HOT chain on one page: the index entry for id 2 never changes.</>}
        chart={`flowchart LR
  IX["wallets_pkey<br/>id 2 → (0,2)"] --> L2["slot 2: Ravi 500<br/>xmax 1101 · HOT_UPDATED"]
  L2 -- "t_ctid (0,5)" --> L5["slot 5: Ravi 600<br/>HEAP_ONLY: no index entry"]
  PR["later: page pruning"] -.-> L2R["slot 2 becomes a redirect → 5"]`}
      />

      <h2>WAL: one record at a time</h2>
      <p>
        In <a href="#/dbms/acid-internals">How ACID is implemented</a> you saw the write-ahead rule (log on disk before the page; COMMIT fsyncs only the log), read a transfer with{" "}
        <code>pg_waldump</code>, and met full-page images and the checkpoint's redo point. The next level is what recovery needs
        from each record: its <strong>LSN</strong> (log sequence number, the record's byte position in the log), a link to the
        transaction's previous record, and the page it changed, whose header carries a <strong>pageLSN</strong>. This run uses a
        fresh 3-row <code>wallets</code> table: the same transfer twice, right after a checkpoint, filtered by xid:
      </p>
      <Code
        id="cc-wal"
        file="wal.sql"
        code={CC_WAL}
        output={`$ pg_waldump -p $PGDATA/pg_wal -s 0/4D1999A8 -e 0/4D199BE8 -x 958
rmgr: XLOG        len (rec/tot):     49/   205, tx:        958, lsn: 0/4D1999A8, prev 0/4D199930, desc: FPI_FOR_HINT , blkref #0: rel 1663/5/16590 blk 0 FPW
rmgr: Heap        len (rec/tot):     71/    71, tx:        958, lsn: 0/4D199A78, prev 0/4D1999A8, desc: HOT_UPDATE old_xmax: 958, old_off: 1, old_infobits: [], flags: 0x60, new_xmax: 0, new_off: 4, blkref #0: rel 1663/5/16590 blk 0
rmgr: Heap        len (rec/tot):     72/    72, tx:        958, lsn: 0/4D199AC0, prev 0/4D199A78, desc: HOT_UPDATE old_xmax: 958, old_off: 2, old_infobits: [], flags: 0x20, new_xmax: 0, new_off: 5, blkref #0: rel 1663/5/16590 blk 0
rmgr: Transaction len (rec/tot):     34/    34, tx:        958, lsn: 0/4D199B08, prev 0/4D199AC0, desc: COMMIT 2026-11-28 13:41:20.908546 IST

$ pg_waldump ... -x 959
rmgr: Heap        len (rec/tot):     71/    71, tx:        959, lsn: 0/4D199B30, prev 0/4D199B08, desc: HOT_UPDATE old_xmax: 959, old_off: 4, old_infobits: [], flags: 0x60, new_xmax: 0, new_off: 6, blkref #0: rel 1663/5/16590 blk 0
rmgr: Heap        len (rec/tot):     71/    71, tx:        959, lsn: 0/4D199B78, prev 0/4D199B30, desc: HOT_UPDATE old_xmax: 959, old_off: 5, old_infobits: [], flags: 0x60, new_xmax: 0, new_off: 7, blkref #0: rel 1663/5/16590 blk 0
rmgr: Transaction len (rec/tot):     34/    34, tx:        959, lsn: 0/4D199BC0, prev 0/4D199B78, desc: COMMIT 2026-11-28 13:41:20.908807 IST`}
        note="A whole transfer is ~180 bytes of log. rel 1663/5/16590 = tablespace/database/file of wallets; blk 0 = page 0; old_off/new_off are slots. Each record names its predecessor (prev), forming a chain."
      />
      <Points>
        <li>
          <strong>First vs second transaction.</strong> Transaction 958 starts with a full-page image (<code>FPW</code>) of page
          0, here triggered by a hint-bit change because data checksums are on; transaction 959, on the same page before the next
          checkpoint, needs only two 71-byte records and a 34-byte COMMIT. The full image is what repairs a{" "}
          <strong>torn page</strong>: a page the crash left half-written (part old bytes, part new), which no small redo record
          could fix on its own.
        </li>
        <li>
          <strong>pageLSN.</strong> Right after this, <code>SELECT lsn FROM page_header(get_raw_page('wallets', 0))</code> returned{" "}
          <code>0/4D199BC0</code>: the end of the last record that touched page 0 (Postgres stores the position just past the
          record). Recovery compares it with each record's LSN to decide "already applied?"
        </li>
      </Points>

      <h2>Steal and no-force</h2>
      <p>Two policy questions decide what a recovery algorithm must be able to do:</p>
      <Points>
        <li>
          <strong>Steal</strong>: may the buffer pool write a page to disk while a transaction that changed it is still uncommitted?
          If yes, a crash can leave uncommitted changes on disk → recovery needs <strong>undo</strong>.
        </li>
        <li>
          <strong>Force</strong>: must all of a transaction's pages be written to disk at COMMIT? If no (no-force), a crash can lose
          committed changes that were only in memory → recovery needs <strong>redo</strong>.
        </li>
      </Points>
      <Table
        head={["policy", "undo needed?", "redo needed?", "runtime speed", "used by"]}
        rows={[
          ["no-steal + force", "✗", "✗", "slow: random writes at every commit, pool must hold all dirty pages", "teaching / shadow paging"],
          ["steal + no-force", "✓", "✓", "fast: lazy, batched page writes", "ARIES: InnoDB, SQL Server, DB2; Postgres (redo-only, see below)"],
        ]}
      />
      <Callout kind="modern" title="Postgres needs no undo log">
        <p>
          Postgres does steal (dirty pages with uncommitted versions can be written) and no-force. Yet its WAL is redo-only, because
          MVCC already handles undo: a version written by an aborted or crashed xid is simply invisible (its xid isn't committed in{" "}
          <code>pg_xact</code>), and VACUUM removes it later. InnoDB does steal + no-force with a redo log <em>and</em> undo logs,
          exactly the ARIES recipe.
        </p>
      </Callout>

      <h2>ARIES: Analysis, Redo, Undo</h2>
      <p>
        <strong>ARIES</strong> (IBM, 1992) is the recovery algorithm behind most steal/no-force databases. It keeps two tables in
        memory: the <strong>transaction table (ATT)</strong> (each active transaction, its status and its lastLSN) and the{" "}
        <strong>dirty page table (DPT)</strong> (each dirty page and its <strong>recLSN</strong>, the first record that dirtied it).
        A <strong>fuzzy checkpoint</strong> writes both tables to the log without stopping the system. After a crash, three passes:
      </p>
      <Points>
        <li><strong>Analysis</strong>: scan forward from the last checkpoint to rebuild the ATT and DPT as of the crash.</li>
        <li>
          <strong>Redo</strong>: start at the smallest recLSN and walk forward, re-applying changes that may be missing ("repeat
          history"), losers' changes included. For each update record, three checks in order: (1) its page is <em>not in the
          DPT</em> → skip (the page was clean at the crash, so the change is on disk); (2) the record's LSN is <em>below the
          page's recLSN</em> → skip (the page was dirtied only later); (3) otherwise fetch the page: if its{" "}
          <em>pageLSN ≥ the record's LSN</em> → skip (already applied); else redo the change and set pageLSN = the record's LSN.
        </li>
        <li><strong>Undo</strong>: roll back the losers (transactions still in the ATT), newest record first, writing a <strong>CLR</strong> (compensation log record) for each undo so a crash during recovery never undoes twice.</li>
      </Points>
      <p>
        Here is a <strong>hand-made sample log</strong> on our wallets (not real Postgres output: Postgres doesn't run ARIES undo).
        T1 is Asha's transfer to Ravi; T2 is Asha paying Meera ₹50; T3 is Kabir's sign-up bonus. Pages: P1 holds Asha and Ravi, P2
        Meera, P3 Kabir. At the crash, the disk has P1 as of LSN 30 (stolen mid-T1), P2 as of LSN 5 (a record from long before
        this excerpt), P3 as of LSN 70 (stolen while T3 was uncommitted).
      </p>
      <Stepper code="cc-aries" after={<Code id="cc-aries" file="sample_log.txt (teaching example)" lang="text" code={ARIES_LOG} />}>
        <Step line="1-10" caption={<><b>The crash.</b> T1 committed (LSN 60) and ended (90). T2 and T3 never committed. On disk: P1 has T1's first change only; P2 has nothing new; P3 has T3's uncommitted change (a steal).</>}>
          <Rows title="pages on disk at the crash" head={PAGES_HEAD} rows={[["P1", 30, "Asha 900, Ravi 500"], ["P2", 5, "Meera 900"], ["P3", 70, "Kabir 250"]]} />
        </Step>
        <Step line="1-9" caption={<><b>Analysis</b> starts at the checkpoint (empty tables) and scans forward. Each UPDATE adds its txn to the ATT and its page to the DPT (recLSN = first time dirtied). COMMIT marks T1 committed; END removes it. Result: <b>losers T2, T3</b>; redo must start at min recLSN = <b>30</b>.</>}>
          <Rows title="after analysis" head={ATT_HEAD} rows={[["T2", "running (loser)", 80], ["T3", "running (loser)", 70]]} />
          <Rows head={DPT_HEAD} rows={[["P1", 30], ["P2", 40], ["P3", 70]]} />
        </Step>
        <Step line="3-4" caption={<><b>Redo from LSN 30.</b> LSN 30 on P1: P1 is in the DPT, 30 ≥ its recLSN 30, so fetch P1: pageLSN 30 ≥ 30 → <b>skip</b>. LSN 40 on P2: in the DPT, 40 ≥ recLSN 40, fetch: pageLSN 5 &lt; 40 → <b>redo</b> Meera 950, pageLSN := 40.</>}>
          <Rows title="pages during redo" head={PAGES_HEAD} rows={[["P1", 30, "Asha 900, Ravi 500"], ["P2", "40", "Meera 950 (redone)"], ["P3", 70, "Kabir 250"]]} hl={[2]} />
        </Step>
        <Step line="5,7,8" caption={<>LSN 50 on P1: 30 &lt; 50 → <b>redo</b> Ravi 600. This is <b>no-force</b> in action: T1 committed but this change never reached disk. LSN 70 on P3: P3 is in the DPT and 70 ≥ its recLSN 70 (checks 1 and 2 pass), so fetch P3: pageLSN 70 ≥ 70 → <b>skip</b>, the stolen page already has it. LSN 80 on P1: 50 &lt; 80 → <b>redo</b> Asha 850. Redo even re-applies the losers' changes: the database is now exactly as it was at the crash.</>}>
          <Rows title="after redo = state at the crash" head={PAGES_HEAD} rows={[["P1", "80", "Asha 850, Ravi 600"], ["P2", 40, "Meera 950"], ["P3", 70, "Kabir 250"]]} hl={[1]} />
        </Step>
        <Step line="11" caption={<><b>Undo</b> the losers, always taking the largest LSN first among {"{"}T2: 80, T3: 70{"}"}. Undo LSN 80 (Asha 850 → 900) and log <b>CLR 100</b> with undoNext = 40 (T2's prevLSN). If we crash again, redo replays CLR 100 and undo continues from 40, never re-undoing 80.</>}>
          <Rows title="pages" head={PAGES_HEAD} rows={[["P1", "100", "Asha 900, Ravi 600"], ["P2", 40, "Meera 950"], ["P3", 70, "Kabir 250"]]} hl={[1]} />
          <Rows head={["to undo", "next LSN"]} rows={[["T3", 70], ["T2", 40]]} />
        </Step>
        <Step line="12-13" caption={<>Largest is now 70 (T3). Undo Kabir 250 → 0, log <b>CLR 110</b> (undoNext = none), then <b>T3 END</b> (120). This removes the change that was stolen onto disk before T3 committed.</>}>
          <Rows title="pages" head={PAGES_HEAD} rows={[["P1", 100, "Asha 900, Ravi 600"], ["P2", 40, "Meera 950"], ["P3", "110", "Kabir 0"]]} hl={[3]} />
        </Step>
        <Step line="14-15" caption={<>Last: LSN 40 (T2). Undo Meera 950 → 900, <b>CLR 130</b>, <b>T2 END</b> (140). Recovery is done. T1's transfer survived (durability); T2 and T3 left no trace (atomicity).</>}>
          <Rows title="final state" head={PAGES_HEAD} rows={[["P1", 100, "Asha 900, Ravi 600"], ["P2", "130", "Meera 900"], ["P3", 110, "Kabir 0"]]} hl={[2]} />
        </Step>
      </Stepper>

      <h2>Checkpoints</h2>
      <p>
        You saw Postgres's checkpoint and redo point in <a href="#/dbms/acid-internals">How ACID is implemented</a>: it writes
        every dirty buffer and recovery starts at the redo point. An ARIES <strong>fuzzy checkpoint</strong> is lighter: it writes
        no pages at all, only the ATT and DPT, and redo starts at the smallest recLSN in that DPT, which may be older than the
        checkpoint. Either way, more frequent checkpoints mean faster recovery but more I/O and more full-page images.
      </p>
      <Code
        id="cc-ckpt"
        file="psql"
        code={`SELECT redo_lsn, checkpoint_lsn FROM pg_control_checkpoint();`}
        output={`  redo_lsn  | checkpoint_lsn
------------+----------------
 0/4D1998D8 | 0/4D199930`}
        note="Taken right after the CHECKPOINT in the WAL demo. A crash now would replay from 0/4D1998D8: just a few hundred bytes."
      />

      <h2>Point-in-time recovery: undo the intern's DROP TABLE</h2>
      <p>
        A replica (<a href="#/dbms/replication">Replication</a>) would replay the <code>DROP</code> within milliseconds,
        and a nightly dump loses the day's work. The real fix is <strong>continuous archiving</strong>: a <em>base backup</em> (a
        copy of the data directory, taken with the same <code>pg_basebackup</code> that cloned the replica) plus every WAL file
        since, replayed up to a chosen moment. We did this end-to-end on a scratch PG18 cluster:
      </p>
      <Flow
        caption={<>The timeline we recovered.</>}
        chart={`flowchart LR
  BB["13:41:38<br/>pg_basebackup<br/>Asha, Ravi, Meera"] --> K["13:41:46<br/>INSERT Kabir"]
  K --> D["13:41:48<br/>DROP TABLE wallets<br/>xid 961"]
  BB -. "restore copy" .-> R["replay archived WAL<br/>stop BEFORE xid 961"]
  R --> OK["wallets back,<br/>Kabir included"]`}
      />
      <Code
        id="cc-pitr1"
        file="Terminal"
        code={`# 1. Primary config (postgresql.conf), then restart:
#      wal_level = replica
#      archive_mode = on
#      archive_command = 'cp %p /backups/archive/%f'
# 2. Nightly base backup:
pg_basebackup -h localhost -p 5531 -U postgres -D /backups/base -X stream -c fast
# 3. The day goes on (psql):
#      INSERT INTO wallets VALUES (4, 'Kabir', 250);
#      DROP TABLE wallets;            -- the mistake
#      SELECT pg_switch_wal();        -- push the current WAL file to the archive
# 4. Find the DROP in the archived WAL:
pg_waldump -p /backups/archive 00000001000000000000004F | grep 'COMMIT.*rels'`}
        output={`rmgr: Transaction len (rec/tot):   1389/  1389, tx:        961, lsn: 0/4F008888, prev 0/4F008850, desc: COMMIT 2026-11-28 13:41:48.749997 IST; rels: base/5/16590 base/5/16596 base/5/16597 base/5/16598; ...`}
        note="(Line trimmed after the file list.) A COMMIT that lists 'rels:' deleted files: base/5/16590 is the wallets file (plus its TOAST table, TOAST index and primary key). The culprit is xid 961."
      />
      <Code
        id="cc-pitr2"
        file="Terminal"
        code={`# 5. Restore into a NEW directory (never over the live one):
cp -R /backups/base /restore && chmod 700 /restore
cat >> /restore/postgresql.conf <<EOF
port = 5532
restore_command = 'cp /backups/archive/%f %p'
recovery_target_xid = '961'
recovery_target_inclusive = false     # stop just BEFORE 961 commits
recovery_target_action = 'promote'
EOF
touch /restore/recovery.signal
pg_ctl -D /restore -l restore.log start
grep LOG restore.log`}
        output={`LOG:  database system was interrupted; last known up at 2026-11-28 13:41:38 IST
LOG:  starting backup recovery with redo LSN 0/4E000028, checkpoint LSN 0/4E000080, on timeline ID 1
LOG:  restored log file "00000001000000000000004E" from archive
LOG:  starting point-in-time recovery to XID 961
LOG:  redo starts at 0/4E000028
LOG:  restored log file "00000001000000000000004F" from archive
LOG:  completed backup recovery with redo LSN 0/4E000028 and end LSN 0/4E000158
LOG:  consistent recovery state reached at 0/4E000158
LOG:  database system is ready to accept read-only connections
LOG:  recovery stopping before commit of transaction 961, time 2026-11-28 13:41:48.749997+05:30
LOG:  redo done at 0/4F008888 system usage: CPU: user: 0.00 s, system: 0.00 s, elapsed: 0.09 s
LOG:  last completed transaction was at log time 2026-11-28 13:41:46.702754+05:30
LOG:  selected new timeline ID: 2
LOG:  archive recovery complete
LOG:  database system is ready to accept connections`}
        note="Real log lines in the order printed (timestamps, PIDs, the end-of-recovery checkpoint and harmless 'cp: … No such file' lines from probing the archive are trimmed). The last completed transaction, at 13:41:46.70, is Kabir's INSERT. 'selected new timeline ID: 2' starts a new history branch, so WAL from the restored server never mixes with the old one (the same thing the promoted replica printed in the Replication lesson's split-brain lab)."
      />
      <Code
        id="cc-pitr3"
        file="psql -p 5532"
        code={`SELECT * FROM wallets ORDER BY id;`}
        output={` id | owner | balance
----+-------+---------
  1 | Asha  |     800
  2 | Ravi  |     700
  3 | Meera |     900
  4 | Kabir |     250`}
        note="Kabir was inserted after the base backup: he came back from the WAL replay. (Asha and Ravi show 800/700 because two ₹100 transfers ran in the WAL demo earlier.) Next step in real life: pg_dump the table from 5532 and load it into production."
      />
      <Callout kind="tip" title="Other recovery targets">
        <p>
          <code>recovery_target_time = '2026-11-28 13:41:48'</code> is the usual choice when you only know roughly when it
          happened; <code>recovery_target_lsn</code> is the most precise; <code>recovery_target_name</code> stops at a label you
          created earlier with <code>pg_create_restore_point('before_migration')</code>, a good habit before risky deploys.
        </p>
      </Callout>

      <h2>Predict the output</h2>
      <Trap n={1} title="What does a rolled-back UPDATE leave behind?" tag="MVCC" q={<>In Postgres you run <code>BEGIN; UPDATE wallets SET balance = 0 WHERE id = 3; ROLLBACK;</code>. What is on page 0 afterwards, and does any undo run?</>}>
        <p>
          A new tuple for Meera with balance 0 and xmin = the aborted xid, and the old tuple with xmax = that same xid. No undo runs:
          <code>pg_xact</code> just marks the xid aborted, so the new version is invisible and the old one stays visible. The dead
          version waits for VACUUM. In InnoDB, ROLLBACK would apply the undo record and restore the row in place.
        </p>
      </Trap>
      <Trap n={2} title="Redo rule" tag="ARIES" q="During redo, record LSN 80 updates page P1, P1 is in the DPT with recLSN 30, and P1's pageLSN on disk is 95. Redo or skip?">
        <p>
          <strong>Skip.</strong> Check 1: P1 is in the DPT. Check 2: 80 ≥ recLSN 30. Check 3: pageLSN 95 ≥ 80, so a later change
          (made on top of this one) is already on the page. Redo only when all three say "missing": in the DPT, LSN ≥ recLSN, and
          pageLSN &lt; LSN.
        </p>
      </Trap>
      <Trap n={3} title="VACUUM after a long report" tag="bloat" q="A 50 GB table gets 30% of its rows updated while a 2-hour REPEATABLE READ report runs. The report ends; autovacuum runs. How big is the table file now?">
        <p>
          Still about <strong>65 GB</strong> (50 + 15 GB of new versions). VACUUM marks the dead space reusable for future rows, but
          doesn't shrink the file (except empty pages at the very end). Shrinking needs <code>VACUUM FULL</code> or{" "}
          <code>pg_repack</code>.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="How does Postgres implement MVCC?">
        <p>
          <b>What:</b> multiple versions of each row so readers and writers don't block each other. <b>How:</b> each tuple has
          xmin/xmax; UPDATE writes a new tuple and sets the old one's xmax; each statement or transaction reads with a snapshot
          (xmin:xmax:xip) and visibility rules decide which version it sees; commit status lives in pg_xact. <b>Trade-off:</b>
          instant rollback and non-blocking reads, but dead tuples (bloat) and VACUUM. <b>Real system:</b> in our two-session demo B
          read Asha 1000 while A had already written Asha 900 as xid 1101.
        </p>
      </QA>
      <QA level="mid" q="Postgres MVCC vs InnoDB MVCC?">
        <p>
          <b>What:</b> append-new-version (Postgres) vs update-in-place with undo (InnoDB). <b>How:</b> Postgres keeps old versions
          in the heap and cleans with VACUUM; InnoDB writes old values to undo logs and readers rebuild versions via roll pointers;
          purge discards undo. <b>Trade-off:</b> Postgres: cheap rollback, bloat, index writes on every non-HOT update. InnoDB:
          compact tables, expensive rollback, undo history grows under long reads. <b>Real system:</b> Uber's 2016 move from
          Postgres to MySQL cited write amplification on indexes; Postgres answers with HOT updates and fillfactor.
        </p>
      </QA>
      <QA level="mid" q="Why can't VACUUM remove dead rows, and how do you fix it?">
        <p>
          <b>What:</b> dead versions that some snapshot might still need. <b>How:</b> VACUUM removes only versions deleted before the
          oldest backend_xmin; one idle-in-transaction session holds it back for its whole database, and an old replication slot or a
          standby with hot_standby_feedback holds it back for the whole cluster. <b>Trade-off:</b> long transactions are convenient for reports but cost bloat, slower scans and
          eventually wraparound risk. <b>Real system:</b> our PG18 lab printed "1000000 are dead but not yet removable" with the
          cutoff equal to the idle session's xmin; fix with idle_in_transaction_session_timeout, monitoring, or running reports on a
          replica.
        </p>
      </QA>
      <QA level="adv" q="Walk me through ARIES recovery. What are steal and no-force?">
        <p>
          <b>What:</b> the standard recovery algorithm for steal/no-force buffer management. <b>How:</b> Analysis rebuilds the
          transaction table and dirty page table from the last checkpoint; Redo repeats history from the smallest recLSN, skipping
          records whose pageLSN shows they're applied; Undo rolls back losers newest-first, writing CLRs with undoNextLSN so repeated
          crashes are safe. Steal = uncommitted pages may reach disk (needs undo); no-force = committed pages needn't (needs redo).{" "}
          <b>Trade-off:</b> complex recovery for fast normal operation (sequential log writes, lazy page writes). <b>Real system:</b>{" "}
          InnoDB, SQL Server and DB2 are ARIES-style; Postgres is steal/no-force but redo-only thanks to MVCC.
        </p>
      </QA>
      <QA level="adv" q="How is durability implemented, and how would you restore a table someone dropped an hour ago?">
        <p>
          <b>What:</b> committed data survives crashes. <b>How:</b> WAL records are fsync'd up to the COMMIT record before COMMIT
          returns; pages are written later; full-page images protect against torn pages; crash recovery replays WAL from the last
          checkpoint's redo point. For the drop: restore the last base backup into a new directory, set restore_command and a
          recovery target just before the DROP (time, LSN or xid found with pg_waldump), start it, then copy the table back.{" "}
          <b>Trade-off:</b> archiving costs storage and an archive pipeline; RPO depends on how often WAL is shipped. <b>Real
          system:</b> we restored wallets to "before xid 961" on PG18 and got Kabir back.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 40 hours)">
        <p>First the three traps above, on paper, before opening the answers.</p>
        <p>
          <strong>Watch (optional extra):</strong> CMU 15-445 Fall 2025 lectures #17–22 (concurrency control: 2PL, timestamp ordering, MVCC;
          logging and recovery) — <a href="https://www.youtube.com/playlist?list=PLSE8ODhjZXjYMAgsGH-GtY5rJYZ6zjsd5">playlist</a>.
        </p>
        <p>
          <strong>Read:</strong> Egor Rogov, <em>PostgreSQL 14 Internals</em> (free PDF:{" "}
          <a href="https://edu.postgrespro.com/postgresql_internals-14_en.pdf">edu.postgrespro.com/postgresql_internals-14_en.pdf</a>
          ), Part I (isolation, pages and tuples, snapshots, HOT, VACUUM, freezing) and the WAL chapters of Part II.
        </p>
        <p>
          <strong>Build (optional extra):</strong> SimpleDB <strong>Lab 4</strong> (page-level two-phase locking, transactions, deadlock detection;
          NO STEAL / FORCE, which you can now compare with ARIES). Lab 5 (B+ tree) is optional.
        </p>
        <p>
          <strong>Labs:</strong> (1) the idle REPEATABLE READ + 1M-row UPDATE + <code>VACUUM VERBOSE</code> lab above, then the HOT
          fillfactor comparison; (2) point-in-time recovery to just before a <code>DROP TABLE</code>, following the{" "}
          <a href="https://www.postgresql.org/docs/current/continuous-archiving.html">continuous archiving docs</a>, on a scratch
          cluster (<code>initdb</code> a new data directory on another port).
        </p>
      </Callout>

      <Recap
        items={[
          <>Postgres MVCC: tuples carry xmin/xmax; snapshots (xmin:xmax:xip) + pg_xact decide visibility; readers never block writers.</>,
          <>InnoDB MVCC: update in place, old values in undo logs, rebuilt via roll pointers; purge cleans up.</>,
          <>VACUUM can't remove versions newer than the oldest backend_xmin: one idle transaction bloats the whole database.</>,
          <>HOT updates skip index writes when no indexed column changes and the page has room; fillfactor makes room.</>,
          <>WAL rule: log on disk before the page; COMMIT fsyncs the log only; pageLSN tells recovery what's applied; FPWs fix torn pages.</>,
          <>ARIES = Analysis (ATT, DPT) → Redo (repeat history) → Undo (losers, with CLRs); needed by steal + no-force.</>,
          <>PITR = base backup + archived WAL replayed to a target time/LSN/xid, on a new timeline.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You ran the idle-REPEATABLE-READ lab and saw VACUUM report dead rows that cannot be removed yet, then removed them after COMMIT.</>,
          <>You can explain when an update is HOT and show it with <code>n_tup_hot_upd</code>.</>,
          <>Given a short log with LSNs, you can walk ARIES Analysis/Redo/Undo by hand: ATT, DPT, which records redo skips, the CLRs undo writes.</>,
          <>You can explain steal/no-force and why Postgres needs no undo log.</>,
          <>You restored a scratch cluster to just before a <code>DROP TABLE</code> with a base backup and archived WAL.</>,
          <>You answered the three traps on this page on paper before opening them (SimpleDB Lab 4 is the optional build).</>,
        ]}
      />
    </>
  );
}

export const DBMS_INTERNALS: CoreLesson[] = [
  {
    id: "storage",
    title: "Storage and the buffer pool",
    module: "T-3–5 · Database internals",
    step: "T-3",
    tier: 2,
    lede: "Follow one row from the SQL you type to the bytes on disk: heap files, 8 KB slotted pages, tuple headers, TOAST, and the buffer pool that decides which pages stay in RAM.",
    Body: StorageBody,
  },
  {
    id: "query-processing",
    title: "Query processing and the optimizer",
    module: "T-3–5 · Database internals",
    step: "T-4",
    tier: 2,
    lede: "How a database runs a query: operators pulling rows one at a time, five join algorithms with their I/O costs, external sorting, and the cost-based planner caught misestimating 98 rows as 10,000.",
    Body: QueryBody,
  },
  {
    id: "cc-recovery",
    title: "Concurrency control and recovery internals",
    module: "T-3–5 · Database internals",
    step: "T-5",
    tier: 2,
    lede: "MVCC with xmin/xmax and snapshots, why one idle transaction stops VACUUM, HOT updates, the WAL record by record, ARIES recovery walked on a sample log, and a real point-in-time restore after DROP TABLE.",
    Body: RecoveryBody,
  },
];
