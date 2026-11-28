import { Callout, Code, Compare, Deep, Exercise, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// DB-1: modeling and normalization. Every SQL output below was run on
// PostgreSQL 18 against LIB_DDL + LIB_DATA (the library) or ORDERS_SQL (the
// shop sheet). Closures and candidate keys were checked with a small script.

/* ---------- the library (lessons 1 and 2) ---------- */

const LIB_DDL = `-- 1. Strong entities: each has its own key
CREATE TABLE authors (
  author_id  int  PRIMARY KEY,
  name       text NOT NULL
);
CREATE TABLE books (
  book_id    int  PRIMARY KEY,           -- surrogate key
  isbn       text NOT NULL UNIQUE,       -- natural key, kept as an alternate key
  title      text NOT NULL,
  pub_year   int
);
CREATE TABLE members (
  member_id  int  PRIMARY KEY,
  name       text NOT NULL,
  email      text NOT NULL UNIQUE,       -- alternate key
  city       text,                       -- composite attribute "address",
  pin        text,                       --   stored as its parts
  joined_on  date NOT NULL
);
-- 2. M:N book <-> author becomes a junction table
CREATE TABLE book_authors (
  book_id      int REFERENCES books(book_id) ON DELETE CASCADE,
  author_id    int REFERENCES authors(author_id),
  author_order int NOT NULL,             -- attribute of the relationship
  PRIMARY KEY (book_id, author_id)
);
-- 3. Multivalued attribute gets its own table
CREATE TABLE member_phones (
  member_id  int REFERENCES members(member_id) ON DELETE CASCADE,
  phone      text,
  PRIMARY KEY (member_id, phone)
);
-- 4. Weak entity: owner's key + partial key
CREATE TABLE copies (
  book_id    int REFERENCES books(book_id),   -- owner's key
  copy_no    int,                             -- partial key
  shelf      text NOT NULL,
  PRIMARY KEY (book_id, copy_no)
);
-- 5. Relationship with attributes, promoted to an entity
CREATE TABLE loans (
  loan_id     int  PRIMARY KEY,
  member_id   int  NOT NULL REFERENCES members(member_id),
  book_id     int  NOT NULL,
  copy_no     int  NOT NULL,
  borrowed_on date NOT NULL,
  due_on      date NOT NULL,
  returned_on date,
  FOREIGN KEY (book_id, copy_no) REFERENCES copies(book_id, copy_no),
  CHECK (due_on > borrowed_on)
);
-- 6. Business rule: a copy is out with one member at a time
CREATE UNIQUE INDEX one_open_loan_per_copy
  ON loans (book_id, copy_no) WHERE returned_on IS NULL;`;

const LIB_DATA = `INSERT INTO authors VALUES
  (1, 'Abraham Silberschatz'), (2, 'Henry Korth'), (3, 'S. Sudarshan'),
  (4, 'Peter Galvin'), (5, 'Greg Gagne'), (6, 'R.K. Narayan');

INSERT INTO books VALUES        -- made-up ISBNs
  (1, '978-0-00-000001-1', 'Database System Concepts', 2019),
  (2, '978-0-00-000002-8', 'Operating System Concepts', 2018),
  (3, '978-0-00-000003-5', 'Malgudi Days', 1943),
  (4, '978-0-00-000004-2', 'The Guide', 1958);

INSERT INTO book_authors VALUES   -- (book, author, position on the cover)
  (1, 1, 1), (1, 2, 2), (1, 3, 3),
  (2, 1, 1), (2, 4, 2), (2, 5, 3),
  (3, 6, 1), (4, 6, 1);

INSERT INTO members VALUES
  (1, 'Aarav Mehta', 'aarav@mail.in', 'Pune',    '411001', '2025-01-10'),
  (2, 'Diya Iyer',   'diya@mail.in',  'Chennai', '600001', '2025-03-02'),
  (3, 'Rohan Das',   'rohan@mail.in', 'Kolkata', '700001', '2026-06-15');

INSERT INTO member_phones VALUES
  (1, '98200-11111'), (1, '98200-22222'), (2, '94440-33333');

INSERT INTO copies VALUES
  (1, 1, 'A1'), (1, 2, 'A1'), (1, 3, 'A1'),
  (2, 1, 'B4'), (3, 1, 'C2'), (3, 2, 'C2');

INSERT INTO loans VALUES
  (1, 1, 1, 1, '2026-10-01', '2026-10-15', '2026-10-12'),
  (2, 1, 2, 1, '2026-11-01', '2026-11-15', NULL),
  (3, 2, 1, 2, '2026-11-10', '2026-11-24', NULL),
  (4, 2, 3, 1, '2026-11-20', '2026-12-04', NULL),
  (5, 1, 1, 1, '2026-11-20', '2026-12-04', NULL);`;

const BOOK_HEAD = ["book_id", "isbn", "title", "pub_year"];
const BOOK_ROWS = [
  [1, "978-0-00-000001-1", "Database System Concepts", 2019],
  [2, "978-0-00-000002-8", "Operating System Concepts", 2018],
  [3, "978-0-00-000003-5", "Malgudi Days", 1943],
  [4, "978-0-00-000004-2", "The Guide", 1958],
];
const MEMBER_HEAD = ["member_id", "name", "email", "city", "pin", "joined_on"];
const MEMBER_ROWS = [
  [1, "Aarav Mehta", "aarav@mail.in", "Pune", "411001", "2025-01-10"],
  [2, "Diya Iyer", "diya@mail.in", "Chennai", "600001", "2025-03-02"],
  [3, "Rohan Das", "rohan@mail.in", "Kolkata", "700001", "2026-06-15"],
];
const BA_HEAD = ["book_id", "author_id", "author_order"];
const BA_ROWS = [[1, 1, 1], [1, 2, 2], [1, 3, 3], [2, 1, 1], [2, 4, 2], [2, 5, 3], [3, 6, 1], [4, 6, 1]];
const PHONE_HEAD = ["member_id", "phone"];
const PHONE_ROWS = [[1, "98200-11111"], [1, "98200-22222"], [2, "94440-33333"]];
const COPY_HEAD = ["book_id", "copy_no", "shelf"];
const COPY_ROWS = [[1, 1, "A1"], [1, 2, "A1"], [1, 3, "A1"], [2, 1, "B4"], [3, 1, "C2"], [3, 2, "C2"]];
const LOAN_HEAD = ["loan_id", "member_id", "book_id", "copy_no", "borrowed_on", "due_on", "returned_on"];
const LOAN_ROWS = [
  [1, 1, 1, 1, "2026-10-01", "2026-10-15", "2026-10-12"],
  [2, 1, 2, 1, "2026-11-01", "2026-11-15", null],
  [3, 2, 1, 2, "2026-11-10", "2026-11-24", null],
  [4, 2, 3, 1, "2026-11-20", "2026-12-04", null],
  [5, 1, 1, 1, "2026-11-20", "2026-12-04", null],
];

const LIB_ER = `erDiagram
  AUTHOR }|..|{ BOOK : "writes (M:N)"
  BOOK ||--o{ COPY : "has (identifying)"
  MEMBER ||..o{ LOAN : "takes"
  COPY ||..o{ LOAN : "is lent in"
  MEMBER ||..o{ PHONE : "has (multivalued)"
  AUTHOR {
    int author_id PK
    text name
  }
  BOOK {
    int book_id PK
    text isbn UK
    text title
    int pub_year
  }
  COPY {
    int book_id PK,FK "owner's key"
    int copy_no PK "partial key"
    text shelf
  }
  MEMBER {
    int member_id PK
    text email UK
    text name
    text city "address part"
    text pin "address part"
    date joined_on
  }
  LOAN {
    int loan_id PK
    date borrowed_on
    date due_on
    date returned_on
  }
  PHONE {
    int member_id PK,FK
    text phone PK
  }`;

/* ---------- lesson 1: ER model and keys ---------- */

function ErModelBody() {
  return (
    <>
      <Scenario
        title="The city library goes digital"
        cast={[
          ["books", "titles the library owns; Database System Concepts has 3 authors and 3 physical copies"],
          ["authors", "people who write books; Silberschatz wrote two of our books"],
          ["copies", "the physical books on the shelf: copy 2 of book 1 sits on shelf A1"],
          ["members", "people with a library card; Aarav has two phone numbers"],
          ["loans", "who took which copy, when it is due, when it came back"],
          ["Aarav Mehta", "borrowed copy 1 of Database System Concepts twice (Oct and Nov)"],
          ["Rohan Das", "joined in June and has never borrowed anything"],
        ]}
      >
        <p>
          Mrs. Kulkarni has run the library with paper registers and an Excel sheet for twenty years. You are asked to replace
          them with a database. Before writing a single <code>CREATE TABLE</code>, you draw what the library <em>is</em>: the
          things it keeps track of, the facts about them, and how they connect. That drawing is the <strong>ER model</strong>.
          The <a href="#/dbms/er-to-tables">next lesson</a> turns it into Postgres tables; this one gets the drawing and the
          keys right.
        </p>
      </Scenario>

      <h2>Why not just files? DBMS vs file system</h2>
      <p>
        The library's first "system" was a Java program that kept <code>members.csv</code> and <code>loans.csv</code>. A{" "}
        <strong>file system</strong> stores bytes in named files and knows nothing about what they mean. A{" "}
        <strong>DBMS</strong> (database management system) stores data <em>and</em> understands its structure, so it can enforce
        rules, answer questions, and keep the data correct when many people use it at once. Here is what went wrong with the CSV
        files, one problem per row:
      </p>
      <Table
        head={["Problem with plain files", "What happened at the library", "What a DBMS gives you"]}
        rows={[
          ["Redundancy and inconsistency", "Aarav's phone was in both CSVs; he changed it in one", "Store each fact once, link with keys"],
          ["Concurrent access", "Two librarians lent the last copy of Malgudi Days at the same moment", <>Transactions and locks (<a href="#/dbms/isolation">isolation</a>)</>],
          ["Integrity", "A loan pointed at copy 9 of a book that has 2 copies", "Constraints: PRIMARY KEY, FOREIGN KEY, CHECK"],
          ["Atomicity", "Program crashed after marking the copy 'out' but before writing the loan", "All-or-nothing transactions"],
          ["Querying", "Every new question ('who is overdue?') needed new Java code", "SQL: ask, don't program"],
          ["Security", "Anyone who could open the file saw every member's phone", "Users, roles, GRANT on tables and columns"],
        ]}
      />
      <Flow
        caption={<>The concurrency problem with a plain file. Both librarians read <code>loans.csv</code>, both see copy 2 of Malgudi Days on the shelf, both write a loan. The book is now lent twice. A DBMS makes the second write wait or fail.</>}
        chart={`sequenceDiagram
  participant K as Librarian Kulkarni
  participant F as loans.csv
  participant S as Librarian Sen
  K->>F: read: is copy 3-2 out?
  S->>F: read: is copy 3-2 out?
  F-->>K: no, on shelf C2
  F-->>S: no, on shelf C2
  K->>F: append loan: Aarav, copy 3-2
  S->>F: append loan: Diya, copy 3-2
  Note over F: one physical book, two loans`}
      />

      <h2>Three views of the same data: the 3-schema architecture</h2>
      <p>
        A DBMS describes the data at three levels, so that a change at one level does not break the others:
      </p>
      <Points>
        <li>
          <strong>External level (views):</strong> what each user sees. The member app shows "my loans"; the librarian's screen
          shows overdue loans with phone numbers. Each is a <em>view</em> over the same tables.
        </li>
        <li>
          <strong>Conceptual level (logical schema):</strong> the tables, columns, keys and constraints for the whole library:{" "}
          <code>books</code>, <code>copies</code>, <code>loans</code>… This is what you design in this lesson.
        </li>
        <li>
          <strong>Internal level (physical schema):</strong> how rows are stored on disk: 8 KB pages, heap files, B+ tree
          indexes (<a href="#/dbms/btree">B+ trees</a>), which disk.
        </li>
      </Points>
      <Flow
        caption={<>The library at the three levels. The arrows between levels are mappings the DBMS maintains; that is what makes data independence possible.</>}
        chart={`flowchart TD
  V1["External: member app<br/>my_loans view"] --> C
  V2["External: librarian screen<br/>overdue view + phones"] --> C
  C["Conceptual: books, copies, members,<br/>loans, keys, constraints"] --> I["Internal: heap pages,<br/>B+ tree on loans(due_on), files on SSD"]
  I --> D[("disk")]
  N1["logical data independence:<br/>change tables, views keep working"] -.- C
  N2["physical data independence:<br/>change storage, tables keep working"] -.- I`}
      />
      <p>
        <strong>Physical data independence:</strong> you add an index on <code>loans(due_on)</code> or move the database to a
        faster disk, and not one query or view changes. <strong>Logical data independence:</strong> you move{" "}
        <code>city</code> and <code>pin</code> into a separate <code>addresses</code> table; the member app keeps working
        because its view is redefined to join the new table. Physical independence is easy and almost always holds; logical
        independence is harder, because many changes to tables do leak into applications.
      </p>

      <h2>Entities and attributes</h2>
      <p>
        An <strong>entity</strong> is one thing you keep facts about (Aarav, the book <em>Malgudi Days</em>). An{" "}
        <strong>entity set</strong> is all of them of one kind (all members). An <strong>attribute</strong> is one fact about
        an entity. Attributes come in five flavours, all visible on <code>MEMBER</code>:
      </p>
      <Table
        head={["Kind", "Meaning", "Library example", "How it is stored later"]}
        rows={[
          ["Simple", "Cannot be split further", "email", "One column"],
          ["Composite", "Made of smaller parts", "address = city + pin", "One column per part"],
          ["Multivalued", "Can hold several values", "phone (Aarav has 2)", "Its own table"],
          ["Derived", "Computed from other attributes", "years_as_member, from joined_on", "Not stored; computed in the query"],
          ["Key", "Identifies the entity", "member_id", "PRIMARY KEY"],
        ]}
      />
      <Flow
        caption={<>MEMBER in Chen notation: rectangle = entity, ovals = attributes. The double circle marks a multivalued attribute (phone), the dashed oval a derived one, and the parts of a composite attribute hang off it.</>}
        chart={`flowchart LR
  M["MEMBER"]
  id(["member_id (key)"])
  nm(["name"])
  em(["email"])
  ad(["address"])
  ct(["city"])
  pn(["pin"])
  ph((("phone")))
  jo(["joined_on"])
  yr(["years_as_member"])
  M --- id
  M --- nm
  M --- em
  M --- ad
  ad --- ct
  ad --- pn
  M --- ph
  M --- jo
  M --- yr
  classDef derived stroke-dasharray: 5 5
  class yr derived`}
      />

      <h2>Relationships, cardinality and participation</h2>
      <p>
        A <strong>relationship</strong> connects entities: an author <em>writes</em> a book, a member <em>borrows</em> a copy.{" "}
        <strong>Cardinality</strong> says how many of one side can connect to one of the other side:
      </p>
      <Points>
        <li>
          <strong>1:1</strong>: one member has one library card, one card belongs to one member.
        </li>
        <li>
          <strong>1:N</strong>: one book has many copies; each copy belongs to exactly one book.
        </li>
        <li>
          <strong>M:N</strong>: a book can have many authors (Database System Concepts has 3) and an author can write many books
          (Silberschatz wrote 2 of ours).
        </li>
      </Points>
      <p>
        <strong>Participation</strong> says whether every entity <em>must</em> take part. Every copy must belong to a book:{" "}
        <strong>total</strong> participation (double line in Chen notation). A member need not have any loan, think of Rohan:{" "}
        <strong>partial</strong> participation (single line). Cardinality answers "how many at most?"; participation answers
        "at least one, or can it be zero?".
      </p>
      <p>
        The <strong>degree</strong> of a relationship is how many entity sets take part: <em>unary</em> (an entity set with
        itself: a book is the sequel of another book), <em>binary</em> (two sets: member borrows copy; almost every relationship
        you draw), <em>ternary</em> (three at once: a supplier supplies a part to a project, which can't be rebuilt from three
        binary pairs).
      </p>
      <Flow
        caption={<>The library's relationships in Chen notation: diamonds are relationships, edge labels give the cardinality. COPY is a weak entity and HAS is its identifying relationship (drawn here as a hexagon, a double diamond on paper). Over time a member borrows many copies and a copy is lent to many members: M:N, which is why it becomes the loans entity.</>}
        chart={`flowchart LR
  AU["AUTHOR"] -- "M" --- W{"WRITES"}
  W -- "N" --- BK["BOOK"]
  BK -- "1" --- H{{"HAS (identifying)"}}
  H -- "N, total" --- CP[["COPY (weak)"]]
  CP -- "M" --- BR{"BORROWS<br/>borrowed_on, due_on,<br/>returned_on"}
  BR -- "N, partial" --- MB["MEMBER"]`}
      />
      <Compare>
        <Side title="M:N in data: who wrote what">
          <Rows head={BA_HEAD} rows={BA_ROWS} hl={[1, 4]} note="Author 1 (Silberschatz) appears for book 1 and book 2; book 1 appears for authors 1, 2, 3. Neither side can hold a single foreign key." />
        </Side>
        <Side title="1:N in data: copies of a book">
          <Rows head={COPY_HEAD} rows={COPY_ROWS} hl={[1, 2, 3]} note="Book 1 has 3 copies. Each copy row names exactly one book." />
        </Side>
      </Compare>
      <Callout kind="analogy" title="Cardinality as a question">
        <p>
          Read each side as a sentence: "one book has <em>how many</em> copies?" (many) and "one copy belongs to <em>how many</em>{" "}
          books?" (one). Many on one side, one on the other: 1:N. Many both ways: M:N.
        </p>
      </Callout>

      <h2>Weak entities, and a relationship that has its own facts</h2>
      <p>
        A <strong>weak entity</strong> cannot be identified by its own attributes. "Copy 2" means nothing on its own: copy 2 of{" "}
        <em>which book</em>? A copy is identified by its <strong>owner's key</strong> (<code>book_id</code>) plus a{" "}
        <strong>partial key</strong> (<code>copy_no</code>, also called the discriminator). A weak entity always has total
        participation in its identifying relationship, and if the book is removed from the catalogue, its copies have no
        meaning either.
      </p>
      <p>
        <strong>Borrowing</strong> starts as a relationship between MEMBER and COPY that carries its own attributes: when it
        started, when it is due, when it came back. But Aarav borrowed copy 1 of book 1 <em>twice</em>, so (member, book,
        copy) is not unique. We give the relationship its own identity, <code>loan_id</code>, and it becomes an entity of its
        own (an <em>associative entity</em>). Step through what the database records as Aarav borrows:
      </p>
      <Stepper
        code="lend"
        after={
          <Code
            id="lend"
            file="lending.sql"
            code={`-- 1 Oct: Aarav takes copy 1 of book 1
INSERT INTO loans VALUES (1, 1, 1, 1, '2026-10-01', '2026-10-15', NULL);
-- 12 Oct: he brings it back
UPDATE loans SET returned_on = '2026-10-12' WHERE loan_id = 1;
-- 20 Nov: he takes the very same copy again
INSERT INTO loans VALUES (5, 1, 1, 1, '2026-11-20', '2026-12-04', NULL);`}
          />
        }
      >
        <Step caption={<>Who and what. Aarav is one <b>member</b> (an entity). The thing he picks up is a <b>copy</b>, a weak entity: it is "copy 1 of book 1", identified by <code>(book_id, copy_no)</code>.</>}>
          <Rows title="copies of book 1" head={COPY_HEAD} rows={COPY_ROWS.slice(0, 3)} hl={[1]} />
        </Step>
        <Step line={2} caption={<>The borrowing is recorded as a <b>loan</b>: it links member 1 to copy (1, 1) and carries its own facts, the dates.</>}>
          <Rows title="loans" head={LOAN_HEAD} rows={[[1, 1, 1, 1, "2026-10-01", "2026-10-15", null]]} hl={[1]} />
        </Step>
        <Step line={4} caption={<>Returning fills in <code>returned_on</code>. The loan is history now, but we keep it: fines and "most borrowed" reports need it.</>}>
          <Rows title="loans" head={LOAN_HEAD} rows={[LOAN_ROWS[0]]} hl={[1]} />
        </Step>
        <Step line={6} caption={<>Same member, same copy, again. If the key were <code>(member_id, book_id, copy_no)</code> this row would be rejected as a duplicate. That is why a loan gets its own key, <code>loan_id</code>.</>}>
          <Rows title="loans" head={LOAN_HEAD} rows={[LOAN_ROWS[0], LOAN_ROWS[4]]} hl={[1, 2]} note="Loans 1 and 5: identical member and copy, different dates." />
        </Step>
      </Stepper>

      <h2>The whole library in one diagram</h2>
      <p>
        Crow's-foot notation (what most tools draw, and what interviewers expect on a whiteboard): <code>||</code> means exactly
        one, <code>o{"{"}</code> zero or more, <code>|{"{"}</code> one or more. A solid line is an identifying relationship
        (COPY depends on BOOK for its identity); dashed lines are ordinary ones.
      </p>
      <Flow caption={<>The library's ER diagram. PK = primary key, FK = foreign key, UK = unique (alternate) key. AUTHOR–BOOK is still drawn as M:N here; the <a href="#/dbms/er-to-tables">next lesson</a> turns it into a junction table.</>} chart={LIB_ER} />

      <h2>Keys: the vocabulary interviewers test</h2>
      <p>
        A key is a set of attributes whose values pick out exactly one row. Take <code>members</code>: <code>member_id</code> is
        unique, and so is <code>email</code>.
      </p>
      <Rows title="members" head={MEMBER_HEAD} rows={MEMBER_ROWS} />
      <Table
        head={["Key", "Definition", "In the library"]}
        rows={[
          ["Super key", "Any set of attributes that is unique for every row", "{member_id}, {email}, {member_id, name}, {email, city}…"],
          ["Candidate key", "A super key with nothing extra: remove any attribute and it stops being unique", "{member_id} and {email}"],
          ["Primary key", "The one candidate key you choose; unique and NOT NULL", "member_id"],
          ["Alternate key", "A candidate key you did not choose; declare it UNIQUE", "email; isbn in books"],
          ["Composite key", "A key made of two or more columns", "(book_id, copy_no) in copies"],
          ["Foreign key", "Column(s) whose values must exist as a key in another table", "loans.member_id → members"],
          ["Surrogate key", "A meaningless generated number", "book_id = 1, 2, 3…"],
          ["Natural key", "A real-world identifier that already exists", "isbn, email"],
        ]}
      />
      <Flow
        caption={<>How to classify a set of columns, tried on members. {"{"}member_id, name{"}"} is unique but not minimal (member_id alone is enough), so it is a super key only.</>}
        chart={`flowchart TD
  S["a set of columns, e.g. (member_id, name)"] --> U{"unique for every<br/>possible row?"}
  U -- "no" --> N["not a key"]
  U -- "yes" --> SK["super key"]
  SK --> MIN{"still unique after<br/>removing any column?"}
  MIN -- "yes: not minimal" --> SKO["super key only<br/>(member_id, name)"]
  MIN -- "no: minimal" --> CK["candidate key<br/>member_id, email"]
  CK --> P{"chosen?"}
  P -- "yes" --> PK["primary key: member_id"]
  P -- "no" --> AK["alternate key: email<br/>declare UNIQUE"]`}
      />
      <p>The database enforces each declared key. Both of these were rejected by Postgres:</p>
      <Code
        id="keys"
        file="psql"
        code={`-- email is an alternate key (UNIQUE)
INSERT INTO members VALUES (4, 'Aarav M.', 'aarav@mail.in', 'Pune', '411002', '2026-11-28');
-- (book_id, copy_no) is the composite primary key of copies
INSERT INTO copies VALUES (1, 1, 'A2');`}
        output={`ERROR:  duplicate key value violates unique constraint "members_email_key"
DETAIL:  Key (email)=(aarav@mail.in) already exists.
ERROR:  duplicate key value violates unique constraint "copies_pkey"
DETAIL:  Key (book_id, copy_no)=(1, 1) already exists.`}
        outputKind="runtime"
      />
      <Compare>
        <Side kind="plain" title="Surrogate key (book_id)">
          <Points>
            <li>Never changes, small (4–8 bytes), cheap to join and to index.</li>
            <li>Means nothing, so you still need a UNIQUE on the real identifier, or duplicates creep in.</li>
          </Points>
        </Side>
        <Side kind="plain" title="Natural key (isbn)">
          <Points>
            <li>Meaningful, already unique in the real world, no extra column.</li>
            <li>Can be missing or change: Malgudi Days (1943) was printed before ISBNs existed; emails change.</li>
          </Points>
        </Side>
      </Compare>
      <Callout kind="tip" title="What to say in an interview">
        <p>
          "I use a surrogate primary key (identity or bigint) and keep the natural key as a UNIQUE alternate key." That one
          sentence shows you know both kinds, why surrogates are stable, and that you still protect real-world uniqueness.
        </p>
      </Callout>

      <h2>Predict the answer</h2>
      <Trap n={1} title="Is it a candidate key?" tag="keys" q={<>In <code>members</code>, is <code>{"{"}member_id, email{"}"}</code> a candidate key?</>}>
        <p>
          No. It is unique, so it is a <strong>super key</strong>, but it is not minimal: drop <code>email</code> and{" "}
          <code>member_id</code> is still unique. Candidate keys are the minimal ones: <code>{"{"}member_id{"}"}</code> and{" "}
          <code>{"{"}email{"}"}</code>.
        </p>
      </Trap>
      <Trap n={2} title="Counting super keys" tag="GATE numerical" q={<>R(A, B, C, D) has exactly one candidate key, A. How many super keys does R have? What if both A and B are candidate keys?</>}>
        <p>
          With key A: any super key is A plus any subset of {"{"}B, C, D{"}"}, so 2³ = <strong>8</strong>. With keys A and B: sets
          containing A (8) plus sets containing B (8) minus sets containing both (2² = 4) = <strong>12</strong>.
        </p>
      </Trap>
      <Trap
        n={3}
        title="NULL in a UNIQUE column"
        tag="Postgres"
        q={<>A table has <code>card_no text UNIQUE</code>. Can two members both have <code>card_no = NULL</code>?</>}
        code={`CREATE TABLE cards (card_no text UNIQUE, member_id int);
INSERT INTO cards VALUES (NULL, 1), (NULL, 2);`}
        output={`INSERT 0 2`}
      >
        <p>
          Yes. NULL means unknown, and two unknowns are not "equal", so UNIQUE allows many NULLs. A PRIMARY KEY column can never be
          NULL. If you want at most one NULL, Postgres 15+ has <code>UNIQUE NULLS NOT DISTINCT</code>; with it the same insert
          fails with <code>Key (card_no)=(null) already exists</code>.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Why use a DBMS instead of files?">
        <p>
          <strong>Definition:</strong> a DBMS stores data together with its structure and rules. <strong>Mechanism:</strong> it
          enforces keys and constraints, runs transactions that are all-or-nothing and isolated from each other, and answers
          declarative queries through an optimizer. <strong>Trade-off:</strong> more setup and a server to run; plain files win
          for write-once logs or blobs. <strong>Example:</strong> two librarians lending the last copy at once is a
          check-then-act race with CSVs (both see it on the shelf, both write a loan); in Postgres the unique index{" "}
          <code>one_open_loan_per_copy</code> (built in the <a href="#/dbms/er-to-tables">next lesson</a>) rejects the second
          loan.
        </p>
      </QA>
      <QA level="basic" q="Explain the 3-schema architecture and data independence.">
        <p>
          <strong>Definition:</strong> external (user views), conceptual (all tables and constraints), internal (storage).{" "}
          <strong>Mechanism:</strong> the DBMS keeps mappings between levels, so changes stay local. <strong>Trade-off:</strong>{" "}
          physical independence is nearly free (indexes, disks, page layout are invisible to SQL); logical independence is
          partial, because adding a column is invisible but splitting a table needs views to be rewritten.{" "}
          <strong>Example:</strong> adding a B+ tree on <code>loans(due_on)</code> speeds the overdue report without touching the
          query.
        </p>
      </QA>
      <QA level="basic" q="Super key vs candidate key vs primary key?">
        <p>
          A super key is any unique set of columns; a candidate key is a minimal super key; the primary key is the candidate key
          you pick (NOT NULL, one per table); the remaining candidate keys are alternate keys and should be UNIQUE. In{" "}
          <code>members</code>: {"{"}member_id, name{"}"} is super, {"{"}member_id{"}"} and {"{"}email{"}"} are candidate, member_id is
          primary.
        </p>
      </QA>
      <QA level="mid" q="What is a weak entity? Give an example.">
        <p>
          <strong>Definition:</strong> an entity with no key of its own, identified by its owner's key plus a partial key.{" "}
          <strong>Mechanism:</strong> its table's primary key is (owner key, partial key), and the owner key is also a foreign key.{" "}
          <strong>Trade-off:</strong> you could give it a surrogate id instead, but then you must still add UNIQUE(owner, partial)
          to stop duplicates. <strong>Example:</strong> a library copy, (book_id, copy_no); an order line, (order_id, line_no); a
          bank account's transactions.
        </p>
      </QA>
      <QA level="mid" q="Surrogate or natural primary key?">
        <p>
          Surrogates are stable, compact and fast to join; natural keys carry meaning but can change, be missing or be long.
          Default to a surrogate <code>bigint</code> identity, keep the natural key UNIQUE. Example: ISBN looks like a perfect
          key until you meet a 1943 book without one, or a reprint that changes it.
        </p>
      </QA>
      <QA level="adv" q="Cardinality vs participation: what is the difference?">
        <p>
          Cardinality is the maximum (one or many) on each side; participation is the minimum (zero allowed = partial, at least one
          = total). Member–loan is 1:N with partial participation of members (Rohan has none) and total participation of loans
          (every loan has a member). In tables: total participation becomes <code>NOT NULL</code> on the foreign key.
        </p>
      </QA>

      <h2>Try it yourself</h2>
      <p>Work each one on paper first, then open the solution.</p>
      <Exercise
        title="Count the super keys"
        hint={<>A super key is a candidate key plus any extra columns. Count the sets that contain A, the sets that contain both B and C, and subtract the sets counted twice.</>}
        solution={
          <p>
            Sets containing A: A plus any subset of {"{"}B, C, D, E{"}"} = 2⁴ = 16. Sets containing B and C: BC plus any subset of{" "}
            {"{"}A, D, E{"}"} = 2³ = 8. Sets containing A, B and C (counted in both): 2² = 4. Total 16 + 8 − 4 = <strong>20</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D, E) has exactly two candidate keys: A and BC. How many super keys does R have?</p>
      </Exercise>
      <Exercise
        title="Cardinality and participation from a story"
        hint={<>Ask two questions per side: at most how many (cardinality), and at least one or can it be zero (participation)?</>}
        solution={
          <>
            <p>
              ROOM 1 : N STUDENT (a room holds many students, a student lives in one room). Student participation is{" "}
              <strong>total</strong> (every student must have a room); room participation is <strong>partial</strong> (some rooms
              are empty).
            </p>
            <p>
              Tables: <code>rooms(room_no PK, …)</code> and <code>students(roll_no PK, …, room_no NOT NULL REFERENCES rooms)</code>.
              The FK sits on the N side; total participation becomes <code>NOT NULL</code>. "At most 3 per room" is not a key rule;
              it needs a trigger or app check.
            </p>
          </>
        }
      >
        <p>
          A hostel: every student lives in exactly one room; a room holds up to 3 students; some rooms are empty right now. Write
          the cardinality and the participation on each side, and say where the foreign key goes.
        </p>
      </Exercise>
      <Exercise
        title="Strong or weak?"
        solution={
          <p>
            (a) Weak: an order line has no key of its own; its key is (order_id, line_no), where line_no is the partial key. (b)
            Strong: a passport number identifies a passport by itself. (c) Weak: a hotel room "101" exists in many hotels; its key
            is (hotel_id, room_no).
          </p>
        }
      >
        <p>
          Strong or weak entity? (a) an order line numbered 1, 2, 3 inside each order; (b) a passport with a passport number; (c)
          a hotel room numbered 101, 102, … in a chain of hotels.
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          First the three problems above. Then close this page and draw the library ER diagram from memory: entities, attributes
          of each kind, cardinalities, the weak entity and the keys. Compare with the diagram above.
        </p>
        <p>
          Optional extra (Hindi video): Gate Smashers DBMS playlist, followed <em>by title</em> because the numbering jumps:
          introduction, DBMS vs file system, 3-schema architecture, data independence, ER model, types of attributes,
          relationships and cardinality, weak entity, types of keys (roughly Lec 1–12).
        </p>
      </Callout>

      <Recap
        items={[
          <>A DBMS adds what files lack: constraints, transactions, concurrency control, declarative queries, access control.</>,
          <>3 levels: external views, conceptual schema, internal storage. Physical independence is easy; logical is partial.</>,
          <>Attributes: simple, composite (store the parts), multivalued (own table), derived (compute it), key.</>,
          <>Cardinality = maximum (1:1, 1:N, M:N); participation = minimum (total or partial).</>,
          <>Weak entity = owner's key + partial key (copy 2 of book 1). A relationship with facts may become an entity with its own id (loan_id).</>,
          <>Super ⊇ candidate (minimal) ⊇ primary (chosen). Prefer a surrogate PK and keep natural keys UNIQUE.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can list five things a DBMS gives that a CSV file does not, each with a library example.</>,
          <>You can draw the 3-schema architecture and give one example each of physical and logical data independence.</>,
          <>You can draw the library ER diagram from memory, marking the M:N, the weak entity and total vs partial participation.</>,
          <>Given a table and its unique column sets, you can name every super, candidate, primary and alternate key, and count super keys for R(A,B,C,D).</>,
        ]}
      />
    </>
  );
}

/* ---------- lesson 2: from ER diagram to tables ---------- */

function ErToTablesBody() {
  return (
    <>
      <Scenario
        title="Turning Mrs. Kulkarni's diagram into Postgres"
        cast={[
          ["books, authors, members", "strong entities: each becomes a table with its own primary key"],
          ["book_authors", "the M:N between books and authors, as a junction table"],
          ["member_phones", "the multivalued phone attribute, as its own table"],
          ["copies", "the weak entity: key = (book_id, copy_no)"],
          ["loans", "borrowing, with its dates and its own loan_id"],
          ["Aarav, Diya, Rohan", "two borrowers and one member who has never borrowed"],
        ]}
      >
        <p>
          You have the ER diagram from the <a href="#/dbms/er-model">last lesson</a>. Now you apply a short list of mapping rules, build the schema in
          Postgres, load the library's data, and answer ten questions Mrs. Kulkarni asks every week. Along the way the database
          refuses bad data on its own, which is the whole point of foreign keys.
        </p>
      </Scenario>

      <h2>The mapping rules</h2>
      <p>Every ER construct has one standard translation. Learn this table; interviewers ask it directly.</p>
      <Table
        head={["ER construct", "Becomes", "Library example"]}
        rows={[
          ["Strong entity", "A table; its key becomes the PRIMARY KEY", "books(book_id PK, …)"],
          ["Composite attribute", "One column per part", "members.city, members.pin"],
          ["Multivalued attribute", "A new table: (owner key, value), both in the PK", "member_phones(member_id, phone)"],
          ["Derived attribute", "No column; compute it in the query", "days_late = today − due_on"],
          ["1:N relationship", "Foreign key on the N side", "copies.book_id → books"],
          ["1:1 relationship", "Foreign key + UNIQUE on one side (the total side)", "cards.member_id UNIQUE → members"],
          ["M:N relationship", "Junction table: both FKs, together the PK, plus relationship attributes", "book_authors(book_id, author_id, author_order)"],
          ["Weak entity", "Table whose PK = owner's key + partial key; owner key is also an FK", "copies(book_id, copy_no)"],
        ]}
      />
      <Flow
        caption={<>Where the foreign key goes, decided by cardinality. For 1:N it must sit on the N side: a book can't hold a list of copy numbers in one cell, but each copy can hold one book_id.</>}
        chart={`flowchart TD
  R{"cardinality of the<br/>relationship?"} -- "1:1" --> A["FK + UNIQUE on one side<br/>cards.member_id UNIQUE"]
  R -- "1:N" --> B["FK on the N side<br/>copies.book_id → books"]
  R -- "M:N" --> C["new junction table<br/>book_authors(book_id, author_id)"]
  B --> B2{"N side identified<br/>by the owner?"}
  B2 -- "yes: weak entity" --> W["FK is part of the PK<br/>PK (book_id, copy_no)"]
  B2 -- "no" --> NW["FK is a plain column<br/>loans.member_id"]`}
      />

      <h2>Build it, one rule at a time</h2>
      <p>Step through the schema. Each step applies one rule and shows the rows that table ends up holding.</p>
      <Stepper code="schema" after={<Code id="schema" file="library_schema.sql" code={LIB_DDL} />}>
        <Step line="1-19" caption={<><b>Strong entities.</b> authors, books and members each get a table with a surrogate primary key. The natural keys (<code>isbn</code>, <code>email</code>) stay as UNIQUE alternate keys. The composite attribute address is stored as its parts, <code>city</code> and <code>pin</code>.</>}>
          <Rows title="books" head={BOOK_HEAD} rows={BOOK_ROWS} />
        </Step>
        <Step line="20-26" caption={<><b>M:N becomes a junction table.</b> One row per (book, author) pair. The pair is the primary key, so the same author can't be listed twice on one book. <code>author_order</code> belongs to the pair, not to the book or the author, so it lives here.</>}>
          <Rows title="book_authors" head={BA_HEAD} rows={BA_ROWS} hl={[1, 2, 3]} note="Book 1, Database System Concepts: authors 1, 2, 3 in cover order." />
        </Step>
        <Step line="27-32" caption={<><b>Multivalued attribute gets its own table.</b> Aarav has two phones, so he has two rows. Putting <code>'98200-11111, 98200-22222'</code> in one cell would break first normal form (<a href="#/dbms/normal-forms">normal forms</a>).</>}>
          <Rows title="member_phones" head={PHONE_HEAD} rows={PHONE_ROWS} hl={[1, 2]} />
        </Step>
        <Step line="33-39" caption={<><b>Weak entity.</b> A copy's primary key is the owner's key plus the partial key. <code>book_id</code> is both part of the PK and a foreign key to books.</>}>
          <Rows title="copies" head={COPY_HEAD} rows={COPY_ROWS} hl={[1, 2, 3]} />
        </Step>
        <Step line="40-51" caption={<><b>Relationship with attributes, promoted to an entity.</b> A loan gets its own <code>loan_id</code>. It points at a copy with a <em>composite</em> foreign key <code>(book_id, copy_no)</code>, because that is the copy's key. <code>CHECK</code> stops a due date before the borrow date.</>}>
          <Rows title="loans" head={LOAN_HEAD} rows={LOAN_ROWS} hl={[2, 3, 4, 5]} note="Highlighted: still out (returned_on is NULL)." />
        </Step>
        <Step line="52-54" caption={<><b>A business rule as a constraint.</b> A partial unique index: among loans that are still open, (book_id, copy_no) must be unique. Returned loans don't count, so history is kept, but a copy can't be lent twice at once.</>}>
          <Rows title="open loans per copy" head={["book_id", "copy_no", "open loans"]} rows={[[1, 1, 1], [1, 2, 1], [2, 1, 1], [3, 1, 1]]} note="Each copy appears at most once among open loans." />
        </Step>
      </Stepper>
      <Code id="data" file="library_data.sql" code={LIB_DATA} />
      <Callout kind="do" title="Run it yourself">
        <p>
          Paste <code>library_schema.sql</code> then <code>library_data.sql</code> into <code>psql</code> (a fresh database or
          schema). Every query below was run on exactly this data in PostgreSQL 18.
        </p>
      </Callout>

      <h2>Ten questions, ten queries</h2>
      <p>
        Most of the work is joining through the junction table and the composite keys. Follow the join path for the first query
        before reading it:
      </p>
      <Flow
        caption={<>Query 1's join path. The junction table sits in the middle; every M:N question walks through it.</>}
        chart={`flowchart LR
  B["books<br/>book_id = 1"] -- "book_id" --> BA["book_authors<br/>(1,1) (1,2) (1,3)"]
  BA -- "author_id" --> A["authors<br/>Silberschatz, Korth, Sudarshan"]`}
      />
      <Code
        id="q1"
        file="q1_books_with_authors.sql"
        code={`SELECT b.title, string_agg(a.name, ', ' ORDER BY ba.author_order) AS authors
FROM books b
JOIN book_authors ba ON ba.book_id = b.book_id
JOIN authors a       ON a.author_id = ba.author_id
GROUP BY b.book_id, b.title
ORDER BY b.book_id;`}
        output={`           title           |                     authors
---------------------------+-------------------------------------------------
 Database System Concepts  | Abraham Silberschatz, Henry Korth, S. Sudarshan
 Operating System Concepts | Abraham Silberschatz, Peter Galvin, Greg Gagne
 Malgudi Days              | R.K. Narayan
 The Guide                 | R.K. Narayan`}
      />
      <Compare>
        <Side title="2. Books by Silberschatz">
          <Code
            id="q2"
            file="q2.sql"
            code={`SELECT b.title
FROM books b
JOIN book_authors ba ON ba.book_id = b.book_id
JOIN authors a       ON a.author_id = ba.author_id
WHERE a.name = 'Abraham Silberschatz'
ORDER BY b.title;`}
            output={`           title
---------------------------
 Database System Concepts
 Operating System Concepts`}
          />
        </Side>
        <Side title="9. Silberschatz's co-authors">
          <Code
            id="q9"
            file="q9.sql"
            code={`SELECT DISTINCT a2.name AS co_author
FROM book_authors x
JOIN authors a1     ON a1.author_id = x.author_id
JOIN book_authors y ON y.book_id = x.book_id
                   AND y.author_id <> x.author_id
JOIN authors a2     ON a2.author_id = y.author_id
WHERE a1.name = 'Abraham Silberschatz'
ORDER BY co_author;`}
            output={`  co_author
--------------
 Greg Gagne
 Henry Korth
 Peter Galvin
 S. Sudarshan`}
          />
        </Side>
      </Compare>
      <Code
        id="q3"
        file="q3_on_loan_now.sql"
        code={`SELECT m.name, b.title, l.copy_no, l.borrowed_on
FROM loans l
JOIN members m ON m.member_id = l.member_id
JOIN books b   ON b.book_id = l.book_id
WHERE l.returned_on IS NULL
ORDER BY l.borrowed_on, m.name;`}
        output={`    name     |           title           | copy_no | borrowed_on
-------------+---------------------------+---------+-------------
 Aarav Mehta | Operating System Concepts |       1 | 2026-11-01
 Diya Iyer   | Database System Concepts  |       2 | 2026-11-10
 Aarav Mehta | Database System Concepts  |       1 | 2026-11-20
 Diya Iyer   | Malgudi Days              |       1 | 2026-11-20`}
      />
      <Code
        id="q4"
        file="q4_overdue.sql"
        code={`SELECT m.name, b.title, l.due_on,
       DATE '2026-11-28' - l.due_on AS days_late      -- derived, not stored
FROM loans l
JOIN members m ON m.member_id = l.member_id
JOIN books b   ON b.book_id = l.book_id
WHERE l.returned_on IS NULL
  AND l.due_on < DATE '2026-11-28'
ORDER BY days_late DESC;`}
        output={`    name     |           title           |   due_on   | days_late
-------------+---------------------------+------------+-----------
 Aarav Mehta | Operating System Concepts | 2026-11-15 |        13
 Diya Iyer   | Database System Concepts  | 2026-11-24 |         4`}
        note={<>We fix "today" as 28 Nov 2026 so the output never changes; in the app you would write <code>current_date</code>.</>}
      />
      <Compare>
        <Side title="5. Members who never borrowed">
          <Code
            id="q5"
            file="q5.sql"
            code={`SELECT m.name
FROM members m
WHERE NOT EXISTS (
  SELECT 1 FROM loans l
  WHERE l.member_id = m.member_id);`}
            output={`   name
-----------
 Rohan Das`}
          />
        </Side>
        <Side title="8. Members with more than one phone">
          <Code
            id="q8"
            file="q8.sql"
            code={`SELECT m.name, count(*) AS phones
FROM members m
JOIN member_phones p
  ON p.member_id = m.member_id
GROUP BY m.member_id, m.name
HAVING count(*) > 1;`}
            output={`    name     | phones
-------------+--------
 Aarav Mehta |      2`}
          />
        </Side>
      </Compare>
      <Code
        id="q6"
        file="q6_copies_on_shelf.sql"
        code={`SELECT b.title,
       count(c.copy_no) AS copies,
       count(c.copy_no) FILTER (
         WHERE NOT EXISTS (SELECT 1 FROM loans l
                           WHERE l.book_id = c.book_id AND l.copy_no = c.copy_no
                             AND l.returned_on IS NULL)) AS on_shelf
FROM books b
LEFT JOIN copies c ON c.book_id = b.book_id
GROUP BY b.book_id, b.title
ORDER BY b.book_id;`}
        output={`           title           | copies | on_shelf
---------------------------+--------+----------
 Database System Concepts  |      3 |        1
 Operating System Concepts |      1 |        0
 Malgudi Days              |      2 |        1
 The Guide                 |      0 |        0`}
        note={<>LEFT JOIN keeps The Guide, which has no copies yet. <code>count(c.copy_no)</code> counts only real copies; <code>count(*)</code> would say 1 (trap #2).</>}
      />
      <Compare>
        <Side title="7. Most borrowed book">
          <Code
            id="q7"
            file="q7.sql"
            code={`SELECT b.title, count(*) AS times_borrowed
FROM loans l JOIN books b ON b.book_id = l.book_id
GROUP BY b.title
ORDER BY times_borrowed DESC, b.title
LIMIT 1;`}
            output={`          title           | times_borrowed
--------------------------+----------------
 Database System Concepts |              3`}
          />
        </Side>
        <Side title="10. Aarav's loan history">
          <Code
            id="q10"
            file="q10.sql"
            code={`SELECT l.loan_id, b.title, l.copy_no,
       l.borrowed_on, l.returned_on
FROM loans l JOIN books b ON b.book_id = l.book_id
WHERE l.member_id = 1
ORDER BY l.borrowed_on;`}
            output={` loan_id |           title           | copy_no | borrowed_on | returned_on
---------+---------------------------+---------+-------------+-------------
       1 | Database System Concepts  |       1 | 2026-10-01  | 2026-10-12
       2 | Operating System Concepts |       1 | 2026-11-01  |
       5 | Database System Concepts  |       1 | 2026-11-20  |`}
          />
        </Side>
      </Compare>

      <h2>Referential integrity: the database says no</h2>
      <p>
        <strong>Referential integrity</strong> means every foreign key value points at a row that exists. Postgres checks it on
        every insert, update and delete. Four attempts to break the library, all rejected:
      </p>
      <Code
        id="ri"
        file="psql"
        code={`-- a loan for copy 1 of book 4: The Guide has no copies
INSERT INTO loans VALUES (6, 3, 4, 1, '2026-11-28', '2026-12-12', NULL);
-- lend copy (1,1) while Aarav still has it (loan 5)
INSERT INTO loans VALUES (7, 3, 1, 1, '2026-11-28', '2026-12-12', NULL);
-- delete a book whose copies still exist
DELETE FROM books WHERE book_id = 1;
-- due date before the borrow date
INSERT INTO loans VALUES (8, 3, 1, 3, '2026-11-28', '2026-11-20', NULL);`}
        output={`ERROR:  insert or update on table "loans" violates foreign key constraint "loans_book_id_copy_no_fkey"
DETAIL:  Key (book_id, copy_no)=(4, 1) is not present in table "copies".
ERROR:  duplicate key value violates unique constraint "one_open_loan_per_copy"
DETAIL:  Key (book_id, copy_no)=(1, 1) already exists.
ERROR:  update or delete on table "books" violates foreign key constraint "copies_book_id_fkey" on table "copies"
DETAIL:  Key (book_id)=(1) is still referenced from table "copies".
ERROR:  new row for relation "loans" violates check constraint "loans_check"
DETAIL:  Failing row contains (8, 3, 1, 3, 2026-11-28, 2026-11-20, null).`}
        outputKind="runtime"
      />
      <p>
        What happens to child rows when a parent row is deleted is your choice, per foreign key:
      </p>
      <Table
        head={["ON DELETE", "Effect", "Use it for"]}
        rows={[
          ["NO ACTION / RESTRICT (default)", "Refuse the delete while children exist", "copies → books: never silently lose physical stock"],
          ["CASCADE", "Delete the children too", "book_authors, member_phones: meaningless without the parent"],
          ["SET NULL", "Set the FK column to NULL", "an optional link, e.g. employee.manager_id"],
        ]}
      />
      <Flow
        caption={<>Deleting book 4 (The Guide) succeeds and its book_authors row disappears with it (CASCADE). Deleting book 1 fails, because copies use RESTRICT. Both were run; the second is the error above.</>}
        chart={`flowchart TD
  D["DELETE FROM books WHERE book_id = ?"] --> C{"copies point at it?"}
  C -- "yes: book 1" --> E["ERROR: still referenced<br/>from table copies"]
  C -- "no: book 4" --> BA{"book_authors rows?"}
  BA -- "yes: (4, 6)" --> CAS["deleted too<br/>ON DELETE CASCADE"]
  CAS --> OK["book 4 gone"]`}
      />
      <Code
        id="cascade"
        file="psql"
        code={`BEGIN;
DELETE FROM books WHERE book_id = 4;
SELECT * FROM book_authors WHERE book_id = 4;
ROLLBACK;`}
        output={`DELETE 1
 book_id | author_id | author_order
---------+-----------+--------------
(0 rows)`}
      />
      <Callout kind="warn" title="Postgres does not index foreign keys for you">
        <p>
          A PRIMARY KEY or UNIQUE gets an index automatically; a REFERENCES column does not. Deleting a member makes Postgres look
          for that member's loans: without an index on <code>loans(member_id)</code> that is a full scan of loans for every
          deleted member. Index the FK columns you join or delete on (<a href="#/dbms/explain">Reading EXPLAIN</a> shows how to check).
        </p>
      </Callout>

      <h2>Predict the output</h2>
      <Trap
        n={1}
        title="The 'obvious' key for loans"
        tag="weak entity"
        q={<>Someone drops <code>loan_id</code> and makes <code>PRIMARY KEY (member_id, book_id, copy_no)</code>. What happens when Aarav borrows copy (1,1) the second time?</>}
        code={`INSERT INTO loans_bad VALUES (1, 1, 1, '2026-10-01', '2026-10-15', '2026-10-12');
INSERT INTO loans_bad VALUES (1, 1, 1, '2026-11-20', '2026-12-04', NULL);`}
        output={`ERROR:  duplicate key value violates unique constraint "loans_bad_pkey"
DETAIL:  Key (member_id, book_id, copy_no)=(1, 1, 1) already exists.`}
        outputKind="runtime"
      >
        <p>
          The relationship can repeat over time, so the participants alone are not a key. Fix: a surrogate <code>loan_id</code>{" "}
          (what we did), or add <code>borrowed_on</code> to the key.
        </p>
      </Trap>
      <Trap
        n={2}
        title="count(*) after a LEFT JOIN"
        tag="SQL"
        code={`SELECT b.title, count(*) AS copies
FROM books b LEFT JOIN copies c ON c.book_id = b.book_id
GROUP BY b.book_id, b.title ORDER BY b.book_id;`}
        output={`           title           | copies
---------------------------+--------
 Database System Concepts  |      3
 Operating System Concepts |      1
 Malgudi Days              |      2
 The Guide                 |      1`}
      >
        <p>
          The Guide shows 1 copy. LEFT JOIN keeps it as one row with NULLs in the copy columns, and <code>count(*)</code> counts
          rows. <code>count(c.copy_no)</code> skips NULLs and gives the right answer, 0.
        </p>
      </Trap>
      <Trap n={3} title="Where does the FK go?" tag="mapping" q={<>Members and loans are 1:N. Could you instead store the loans on the member, as <code>members.loan_ids</code>?</>}>
        <p>
          Only as a list in one cell, which breaks 1NF, can't be a foreign key, and can't be indexed or joined sanely. The FK goes
          on the N side: each loan row names its one member.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="How do you map an M:N relationship to tables?">
        <p>
          <strong>Definition:</strong> a junction (bridge) table with a foreign key to each side. <strong>Mechanism:</strong> the
          two FKs together are the primary key, so a pair can't repeat; attributes of the relationship (author_order) live in it.{" "}
          <strong>Trade-off:</strong> every M:N query needs two joins; add an index on the second FK column (the PK index only
          serves lookups by the first). <strong>Example:</strong> book_authors(book_id, author_id); students–courses;
          users–roles.
        </p>
      </QA>
      <QA level="basic" q="How do you map a weak entity?">
        <p>
          Its table's primary key is the owner's key plus the partial key, and the owner's key is also a foreign key (usually ON
          DELETE CASCADE or RESTRICT, depending on whether children may disappear). copies(book_id, copy_no); order_items(order_id,
          line_no).
        </p>
      </QA>
      <QA level="mid" q="Where do you put the foreign key in a 1:1 relationship?">
        <p>
          On the side with total participation, with a UNIQUE constraint so it stays 1:1. A library card must belong to a member,
          but a member may not have a card yet: put <code>member_id UNIQUE NOT NULL</code> in <code>cards</code>. If both sides
          are total and always used together, consider merging them into one table.
        </p>
      </QA>
      <QA level="mid" q="CASCADE vs RESTRICT: how do you choose?">
        <p>
          CASCADE when the child has no meaning without the parent (phones of a deleted member). RESTRICT when deleting the child
          would lose valuable facts (copies, loans, payments). In practice many systems never hard-delete business rows at all;
          they mark them inactive, so history and audits survive.
        </p>
      </QA>
      <QA level="adv" q="How would you stop a copy being lent twice at the same time?">
        <p>
          A partial unique index on <code>loans(book_id, copy_no) WHERE returned_on IS NULL</code>. The rule lives in the
          database, so it holds even when two app servers race, because the second insert fails with a unique violation. This is
          the same idea as the <a href="#/dbms/seat-booking">seat-booking</a> fix: let a UNIQUE constraint be the final judge.
        </p>
      </QA>

      <h2>Try it yourself</h2>
      <Exercise
        title="Minimum number of tables"
        hint={<>Each strong entity needs a table. An M:N needs its own junction table. A 1:N needs no table: its FK goes on the N side.</>}
        solution={
          <p>
            <strong>4 tables.</strong> STUDENT, COURSE and DEPT each become a table (3). ENROLS is M:N, so it needs a junction
            table <code>enrols(roll_no, course_id, grade)</code> (4). BELONGS_TO is 1:N, so <code>dept_id</code> becomes a
            foreign key column in <code>students</code>, with no extra table.
          </p>
        }
      >
        <p>
          An ER diagram has three strong entities, STUDENT(roll_no), COURSE(course_id) and DEPT(dept_id). STUDENT–COURSE is an
          M:N relationship ENROLS with an attribute <code>grade</code>; DEPT–STUDENT is 1:N (BELONGS_TO). What is the minimum
          number of tables?
        </p>
      </Exercise>
      <Exercise
        title="Write it: who has never borrowed?"
        hint={<>A LEFT JOIN keeps every member; members with no loan get NULLs in the loan columns.</>}
        solution={
          <>
            <Code
              id="ex-never"
              file="psql"
              code={`SELECT m.name
FROM members m
LEFT JOIN loans l ON l.member_id = m.member_id
WHERE l.loan_id IS NULL;`}
              output={`   name
-----------
 Rohan Das
(1 row)`}
            />
            <p>
              <code>NOT EXISTS (SELECT 1 FROM loans l WHERE l.member_id = m.member_id)</code> gives the same answer.
            </p>
          </>
        }
      >
        <p>On the library data, write a query that lists the members who have never borrowed a book.</p>
      </Exercise>
      <Exercise
        title="Write it: a 1:1 relationship"
        solution={
          <>
            <Code
              id="ex-card"
              file="library_cards.sql"
              code={`CREATE TABLE library_cards (
  card_no    int  PRIMARY KEY,
  member_id  int  NOT NULL UNIQUE REFERENCES members(member_id),
  issued_on  date NOT NULL
);`}
            />
            <p>
              The FK goes on the card side (the total side: every card belongs to a member). <code>UNIQUE</code> turns the 1:N that
              a plain FK allows into 1:1: no member can hold two cards.
            </p>
          </>
        }
      >
        <p>
          Each member gets at most one library card, and every card belongs to exactly one member. Write the{" "}
          <code>CREATE TABLE</code> for <code>library_cards</code> (card_no, member_id, issued_on).
        </p>
      </Exercise>

      <Callout kind="do" title="Practice: the library mini-project (about 2 hours)">
        <p>
          First the three problems above. Then build the schema from the ER diagram <em>without</em> looking at this page, load
          the data, and write the ten queries yourself before checking them here. Add one more rule of your own (for example: a
          member may hold at most 3 open loans; think about why a plain constraint can't express it and a trigger or the app has
          to).
        </p>
        <p>
          Optional extra (Hindi video): Gate Smashers DBMS, the lectures on converting an ER diagram to tables, and on foreign
          keys and referential integrity.
        </p>
      </Callout>

      <Recap
        items={[
          <>Entity → table. 1:N → FK on the N side. 1:1 → FK + UNIQUE. M:N → junction table with a composite PK.</>,
          <>Multivalued attribute → its own table. Composite → one column per part. Derived → compute in the query.</>,
          <>Weak entity → PK = owner key + partial key; a composite FK points at it.</>,
          <>Constraints are rules the database enforces for every client: PK, UNIQUE, FK, CHECK, partial unique index.</>,
          <>ON DELETE: RESTRICT for valuable children, CASCADE for dependent ones. Index FK columns yourself.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can state the mapping rule for each ER construct (strong, weak, 1:1, 1:N, M:N, multivalued, composite, derived).</>,
          <>You built the library schema in Postgres from the diagram without copying, and all ten queries return the outputs above.</>,
          <>You can trigger and explain each of the four integrity errors (FK, unique, RESTRICT, CHECK).</>,
          <>You can explain why loans needs its own id, and why the open-loan rule is a partial unique index.</>,
        ]}
      />
    </>
  );
}

/* ---------- the shop sheet (lessons 3 and 4) ---------- */

const ORDERS_SQL = `CREATE TABLE orders_flat (
  order_id   int,
  order_date date,
  cust_id    text,
  cust_name  text,
  cust_city  text,
  prod_id    text,
  prod_name  text,
  unit_price int,
  qty        int,
  PRIMARY KEY (order_id, prod_id)
);
INSERT INTO orders_flat VALUES
  (101, '2026-11-01', 'C1', 'Asha Rao',    'Pune',   'P1', 'Pen',      20, 10),
  (101, '2026-11-01', 'C1', 'Asha Rao',    'Pune',   'P2', 'Notebook', 50,  2),
  (102, '2026-11-02', 'C2', 'Vikram Shah', 'Mumbai', 'P1', 'Pen',      20,  5),
  (103, '2026-11-03', 'C1', 'Asha Rao',    'Pune',   'P3', 'Stapler', 120,  1),
  (104, '2026-11-03', 'C3', 'Neha Gill',   'Pune',   'P2', 'Notebook', 50,  3);`;

const FLAT_HEAD = ["order_id", "order_date", "cust_id", "cust_name", "cust_city", "prod_id", "prod_name", "unit_price", "qty"];
const FLAT_ROWS = [
  [101, "2026-11-01", "C1", "Asha Rao", "Pune", "P1", "Pen", 20, 10],
  [101, "2026-11-01", "C1", "Asha Rao", "Pune", "P2", "Notebook", 50, 2],
  [102, "2026-11-02", "C2", "Vikram Shah", "Mumbai", "P1", "Pen", 20, 5],
  [103, "2026-11-03", "C1", "Asha Rao", "Pune", "P3", "Stapler", 120, 1],
  [104, "2026-11-03", "C3", "Neha Gill", "Pune", "P2", "Notebook", 50, 3],
];

const FDS = `R = orders_flat(order_id, order_date, cust_id, cust_name, cust_city,
                prod_id, prod_name, unit_price, qty)
order_id          -> order_date, cust_id
cust_id           -> cust_name, cust_city
prod_id           -> prod_name, unit_price
order_id, prod_id -> qty`;

// One row per attribute; `got` maps attribute -> which FD added it.
function closureRows(got: Record<string, string>) {
  const attrs = FLAT_HEAD;
  return {
    rows: attrs.map((a) => [a, got[a] ?? "—"]),
    hl: attrs.map((a, i) => (got[a] ? i + 1 : 0)).filter(Boolean),
  };
}
const C1a = closureRows({ order_id: "start" });
const C1b = closureRows({ order_id: "start", order_date: "order_id → …", cust_id: "order_id → …" });
const C1c = closureRows({ order_id: "start", order_date: "order_id → …", cust_id: "order_id → …", cust_name: "cust_id → …", cust_city: "cust_id → …" });
const C2a = closureRows({ order_id: "start", prod_id: "start", order_date: "order_id → …", cust_id: "order_id → …", cust_name: "cust_id → …", cust_city: "cust_id → …" });
const C2b = closureRows({ order_id: "start", prod_id: "start", order_date: "order_id → …", cust_id: "order_id → …", cust_name: "cust_id → …", cust_city: "cust_id → …", prod_name: "prod_id → …", unit_price: "prod_id → …" });
const C2c = closureRows({ order_id: "start", prod_id: "start", order_date: "order_id → …", cust_id: "order_id → …", cust_name: "cust_id → …", cust_city: "cust_id → …", prod_name: "prod_id → …", unit_price: "prod_id → …", qty: "order_id, prod_id → qty" });

const KEYS_HEAD = ["set tried", "closure", "verdict"];

/* ---------- lesson 3: functional dependencies and candidate keys ---------- */

function FdsKeysBody() {
  return (
    <>
      <Scenario
        title="The stationery shop's one giant spreadsheet"
        cast={[
          ["orders_flat", "the shop's export: one row per product per order, 9 columns, key (order_id, prod_id)"],
          ["Asha Rao (C1)", "two orders, three rows; she is moving from Pune to Bengaluru"],
          ["Vikram Shah (C2)", "exactly one order, 102"],
          ["Neha Gill (C3)", "also lives in Pune, so a city does not identify a customer"],
          ["Imran Ali (C4)", "a new customer who hasn't ordered yet"],
          ["P3 Stapler", "sold only once, in order 103"],
        ]}
      >
        <p>
          Meena's stationery shop keeps every order in one flat sheet. It works until the day Asha moves house, a new customer
          signs up without buying anything, and an order gets cancelled. This lesson gives you the tool to see <em>why</em> the
          sheet breaks: <strong>functional dependencies</strong>, and the keys you can compute from them. The <a href="#/dbms/normal-forms">next lesson</a>{" "}
          uses them to fix the sheet.
        </p>
      </Scenario>
      <Code id="setup" file="shop.sql" code={ORDERS_SQL} />
      <Rows title="orders_flat" head={FLAT_HEAD} rows={FLAT_ROWS} hl={[1, 2, 4]} note="Asha's facts (C1, Asha Rao, Pune) are written three times." />

      <h2>Three ways the sheet breaks: anomalies</h2>
      <p>
        An <strong>anomaly</strong> is a change to the data that the table's shape makes wrong or impossible. All three below
        were run on the sheet in Postgres.
      </p>
      <Stepper
        code="anom"
        after={
          <Code
            id="anom"
            file="anomalies.sql"
            code={`-- Update anomaly: Asha moves; the clerk fixes "her order"
UPDATE orders_flat SET cust_city = 'Bengaluru' WHERE order_id = 101;
SELECT DISTINCT cust_id, cust_name, cust_city FROM orders_flat WHERE cust_id = 'C1';
-- Insert anomaly: a new customer with no order yet
INSERT INTO orders_flat (cust_id, cust_name, cust_city) VALUES ('C4', 'Imran Ali', 'Delhi');
-- Delete anomaly: order 102 is cancelled
DELETE FROM orders_flat WHERE order_id = 102;
SELECT * FROM orders_flat WHERE cust_id = 'C2';`}
            output={`UPDATE 2
 cust_id | cust_name | cust_city
---------+-----------+-----------
 C1      | Asha Rao  | Bengaluru
 C1      | Asha Rao  | Pune
ERROR:  null value in column "order_id" of relation "orders_flat" violates not-null constraint
DETAIL:  Failing row contains (null, null, C4, Imran Ali, Delhi, null, null, null, null).
DELETE 1
 order_id | order_date | cust_id | cust_name | cust_city | prod_id | prod_name | unit_price | qty
----------+------------+---------+-----------+-----------+---------+-----------+------------+-----
(0 rows)`}
            note="Run as one transaction (a savepoint around the failing INSERT), then rolled back, so the sheet is unchanged afterwards."
          />
        }
      >
        <Step line={2} caption={<><b>Update anomaly.</b> Asha's city is stored in 3 rows. The clerk updates the rows of order 101 only (2 rows). Row 4, order 103, still says Pune.</>}>
          <Rows title="orders_flat after the UPDATE" head={FLAT_HEAD} rows={FLAT_ROWS.map((r, i) => (i < 2 ? [...r.slice(0, 4), "Bengaluru", ...r.slice(5)] : r))} hl={[1, 2]} dim={[]} note="Rows 1–2 changed, row 4 did not." />
        </Step>
        <Step line={3} caption={<>Now the database contradicts itself: one customer, two cities. Which one is true? Nothing in the table can tell you.</>}>
          <Rows title="what the shop now 'knows' about C1" head={["cust_id", "cust_name", "cust_city"]} rows={[["C1", "Asha Rao", "Bengaluru"], ["C1", "Asha Rao", "Pune"]]} hl={[1, 2]} />
        </Step>
        <Step line={5} caption={<><b>Insert anomaly.</b> Imran signed up but hasn't ordered. A row needs <code>order_id</code> and <code>prod_id</code> (the primary key), so there is nowhere to store him.</>}>
          <Rows title="rejected row" head={FLAT_HEAD} rows={[[null, null, "C4", "Imran Ali", "Delhi", null, null, null, null]]} dim={[1]} />
        </Step>
        <Step line="7-8" caption={<><b>Delete anomaly.</b> Cancelling order 102 deletes its only row, and with it the only record that Vikram Shah exists and lives in Mumbai.</>}>
          <Rows title="orders_flat after the DELETE" head={FLAT_HEAD} rows={FLAT_ROWS} dim={[3]} note="Row 3 gone: Vikram is forgotten." />
        </Step>
      </Stepper>
      <p>
        All three have one cause: the sheet mixes facts about <em>different things</em> (customers, products, orders, order
        lines) in one row. Functional dependencies make "different things" precise.
      </p>

      <h2>Functional dependencies</h2>
      <p>
        <code>X → Y</code> ("X determines Y") means: <strong>any two rows that agree on X must agree on Y</strong>. Knowing the{" "}
        <code>cust_id</code> tells you the <code>cust_city</code>; there can never be two rows with C1 and different cities.
        That is a rule of the business, decided by how the shop works, not something you discover from five rows.
      </p>
      <Points>
        <li>
          Data can <em>disprove</em> an FD, never prove it. <code>cust_city → cust_id</code> is false: Pune appears with C1 and C3.
        </li>
        <li>
          A <strong>trivial</strong> FD has its right side inside its left side: <code>order_id, prod_id → order_id</code>. Always
          true, never interesting.
        </li>
        <li>
          The shop's rules are four FDs:
        </li>
      </Points>
      <Code id="fds" file="fds.txt" code={FDS} />
      <Callout kind="warn" title="Assumption: one catalogue price">
        <p>
          We assume <code>prod_id → unit_price</code>: a product has one price. Real shops change prices, and an old order must
          keep the price it was sold at. Then the price paid depends on <code>(order_id, prod_id)</code>, not on{" "}
          <code>prod_id</code>, and belongs in <code>order_items</code>. Deciding what the FDs <em>are</em> is the design work;
          the algorithms below just follow from that.
        </p>
      </Callout>
      <Flow
        caption={<>The four FDs as arrows. Follow them from order_id: it reaches order_date and cust_id, and through cust_id it reaches the customer's name and city. Nothing reaches qty unless you start from both order_id and prod_id.</>}
        chart={`flowchart LR
  OID["order_id"] --> OD["order_date"]
  OID --> CID["cust_id"]
  CID --> CN["cust_name"]
  CID --> CC["cust_city"]
  PID["prod_id"] --> PN["prod_name"]
  PID --> UP["unit_price"]
  K["order_id + prod_id"] --> Q["qty"]
  OID -.- K
  PID -.- K`}
      />

      <h2>Armstrong's axioms: deriving new FDs</h2>
      <p>
        From the four FDs you can derive others. Three rules are enough to derive every FD that follows (they are sound and
        complete); three more are handy shortcuts:
      </p>
      <Table
        head={["Rule", "Statement", "Shop example"]}
        rows={[
          ["Reflexivity", "If Y ⊆ X then X → Y", "order_id, prod_id → prod_id"],
          ["Augmentation", "If X → Y then XZ → YZ", "order_id → cust_id gives order_id, prod_id → cust_id, prod_id"],
          ["Transitivity", "If X → Y and Y → Z then X → Z", "order_id → cust_id, cust_id → cust_city ⇒ order_id → cust_city"],
          ["Union", "If X → Y and X → Z then X → YZ", "prod_id → prod_name, prod_id → unit_price ⇒ prod_id → prod_name, unit_price"],
          ["Decomposition", "If X → YZ then X → Y and X → Z", "order_id → order_date, cust_id ⇒ order_id → order_date"],
          ["Pseudotransitivity", "If X → Y and WY → Z then WX → Z", "used in proofs; rarely needed by hand"],
        ]}
      />

      <h2>Attribute closure: everything X determines</h2>
      <p>
        The <strong>closure</strong> <code>X⁺</code> is the set of all attributes that X determines. The algorithm is a loop
        you can run by hand:
      </p>
      <Points>
        <li>Start with result = X.</li>
        <li>Find any FD whose left side is entirely inside result; add its right side.</li>
        <li>Repeat until a full pass adds nothing.</li>
      </Points>
      <p>Compute <code>{"{order_id}⁺"}</code>, firing one FD per step:</p>
      <Stepper code="c1" after={<Code id="c1" file="fds.txt" code={FDS} />}>
        <Step line={1} caption={<>Start: result = {"{"}order_id{"}"}. One attribute out of nine.</>}>
          <Rows title="{order_id}⁺" head={["attribute", "added by"]} rows={C1a.rows} hl={C1a.hl} />
        </Step>
        <Step line={3} caption={<>order_id is in the result, so <code>order_id → order_date, cust_id</code> fires. Add both.</>}>
          <Rows title="{order_id}⁺" head={["attribute", "added by"]} rows={C1b.rows} hl={C1b.hl} />
        </Step>
        <Step line={4} caption={<>cust_id is in now, so <code>cust_id → cust_name, cust_city</code> fires. This is transitivity at work.</>}>
          <Rows title="{order_id}⁺" head={["attribute", "added by"]} rows={C1c.rows} hl={C1c.hl} />
        </Step>
        <Step line="5-6" caption={<>Nothing else can fire: <code>prod_id → …</code> needs prod_id, and the last FD needs prod_id too. Stop. <code>{"{order_id}⁺"}</code> has 5 of 9 attributes, so order_id alone is <b>not</b> a key.</>}>
          <Rows title="{order_id}⁺ (final)" head={["attribute", "added by"]} rows={C1c.rows} hl={C1c.hl} />
        </Step>
      </Stepper>
      <p>Now <code>{"{order_id, prod_id}⁺"}</code>:</p>
      <Stepper code="c2" after={<Code id="c2" file="fds.txt" code={FDS} />}>
        <Step line="3-4" caption={<>Start with both. order_id fires its FD, then cust_id fires its FD, exactly as before: 6 attributes.</>}>
          <Rows title="{order_id, prod_id}⁺" head={["attribute", "added by"]} rows={C2a.rows} hl={C2a.hl} />
        </Step>
        <Step line={5} caption={<>prod_id is in, so <code>prod_id → prod_name, unit_price</code> fires: 8 attributes.</>}>
          <Rows title="{order_id, prod_id}⁺" head={["attribute", "added by"]} rows={C2b.rows} hl={C2b.hl} />
        </Step>
        <Step line={6} caption={<>Both order_id and prod_id are in, so the last FD fires and adds qty. All 9 attributes: <b>{"{"}order_id, prod_id{"}"} is a super key</b>. It is also minimal (neither half alone reaches everything), so it is a <b>candidate key</b>.</>}>
          <Rows title="{order_id, prod_id}⁺ (final)" head={["attribute", "added by"]} rows={C2c.rows} hl={C2c.hl} />
        </Step>
      </Stepper>
      <p>The same loop in Java, so you can check any homework answer:</p>
      <Code
        id="java"
        file="Closure.java"
        code={`import java.util.*;

public class Closure {
    record FD(Set<String> lhs, Set<String> rhs) {}

    static FD fd(String lhs, String rhs) {
        return new FD(Set.of(lhs.split(",")), Set.of(rhs.split(",")));
    }

    // Keep firing FDs whose left side is already inside the set.
    static Set<String> closure(Set<String> start, List<FD> fds) {
        Set<String> result = new TreeSet<>(start);
        boolean changed = true;
        while (changed) {
            changed = false;
            for (FD f : fds) {
                if (result.containsAll(f.lhs()) && !result.containsAll(f.rhs())) {
                    result.addAll(f.rhs());
                    changed = true;
                }
            }
        }
        return result;
    }

    public static void main(String[] args) {
        List<FD> fds = List.of(
            fd("order_id", "order_date,cust_id"),
            fd("cust_id", "cust_name,cust_city"),
            fd("prod_id", "prod_name,unit_price"),
            fd("order_id,prod_id", "qty"));
        System.out.println(closure(Set.of("order_id"), fds));
        Set<String> key = closure(Set.of("order_id", "prod_id"), fds);
        System.out.println(key.size() + " attributes: " + key);
    }
}`}
        hl="11-24"
        output={`[cust_city, cust_id, cust_name, order_date, order_id]
9 attributes: [cust_city, cust_id, cust_name, order_date, order_id, prod_id, prod_name, qty, unit_price]`}
        note="Each pass over the FDs is O(|F|), and at most |R| passes add something, so closure is O(|R|·|F|): fast."
      />
      <Points>
        <li>
          <strong>Is X a super key?</strong> Compute X⁺; it must be all of R.
        </li>
        <li>
          <strong>Is X a candidate key?</strong> X⁺ = R, and for every attribute you remove, the closure is no longer R.
        </li>
        <li>
          <strong>Does F imply X → Y?</strong> Compute X⁺ and check Y ⊆ X⁺. Example: <code>order_id → cust_city</code> holds,
          because cust_city ∈ <code>{"{order_id}⁺"}</code>.
        </li>
      </Points>

      <h2>Finding all candidate keys</h2>
      <p>
        Exams give you an abstract relation. Take <strong>R(A, B, C, D, E)</strong> with <strong>F = {"{"}A → B, BC → E, ED → A{"}"}</strong>.
        The method:
      </p>
      <Points>
        <li>
          An attribute that <strong>never appears on a right side</strong> can't be derived from anything else, so it must be in{" "}
          <em>every</em> key.
        </li>
        <li>
          An attribute that appears <strong>only on right sides</strong> is always derivable, so it is in <em>no</em> key.
        </li>
        <li>Start from the must-have set; if its closure isn't R, add one other attribute at a time, then two, and so on.</li>
        <li>Skip any set that contains a key you already found: it can't be minimal.</li>
      </Points>
      <Stepper
        code="abcde"
        after={
          <Code
            id="abcde"
            file="exercise.txt"
            code={`R(A, B, C, D, E)
A  -> B
BC -> E
ED -> A`}
          />
        }
      >
        <Step line="2-4" caption={<>Right sides: B, E, A. <b>C and D never appear on a right side</b>, so every key contains C and D. No attribute is right-side-only (A, B and E all appear on the left somewhere).</>}>
          <Rows title="must be in every key" head={["attribute", "on a right side?"]} rows={[["A", "yes (ED → A)"], ["B", "yes (A → B)"], ["C", "never"], ["D", "never"], ["E", "yes (BC → E)"]]} hl={[3, 4]} />
        </Step>
        <Step line={1} caption={<>Try {"{"}C, D{"}"}. No FD's left side fits inside it, so the closure is just CD. Not a key: add one more attribute.</>}>
          <Rows head={KEYS_HEAD} rows={[["CD", "CD", "not a key"]]} dim={[1]} />
        </Step>
        <Step line="2-3" caption={<>Try ACD: A → B gives ABCD; then BC → E gives ABCDE. <b>Key.</b></>}>
          <Rows head={KEYS_HEAD} rows={[["CD", "CD", "not a key"], ["ACD", "ACD → ABCD → ABCDE", "candidate key"]]} dim={[1]} hl={[2]} />
        </Step>
        <Step line="3-4" caption={<>Try BCD: BC → E gives BCDE; then ED → A gives ABCDE. <b>Key.</b></>}>
          <Rows head={KEYS_HEAD} rows={[["CD", "CD", "not a key"], ["ACD", "ABCDE", "candidate key"], ["BCD", "BCD → BCDE → ABCDE", "candidate key"]]} dim={[1]} hl={[2, 3]} />
        </Step>
        <Step line="4,2" caption={<>Try CDE: ED → A gives ACDE; then A → B gives ABCDE. <b>Key.</b> Every 4-attribute set contains one of these three, so there are no more.</>}>
          <Rows head={KEYS_HEAD} rows={[["CD", "CD", "not a key"], ["ACD", "ABCDE", "candidate key"], ["BCD", "ABCDE", "candidate key"], ["CDE", "CDE → ACDE → ABCDE", "candidate key"]]} dim={[1]} hl={[2, 3, 4]} />
        </Step>
      </Stepper>
      <p>
        Answer: candidate keys <strong>ACD, BCD, CDE</strong>. An attribute that belongs to at least one candidate key is{" "}
        <strong>prime</strong>; the rest are <strong>non-prime</strong>. Here every attribute is prime. In the shop sheet, only{" "}
        <code>order_id</code> and <code>prod_id</code> are prime; the other seven are non-prime. Prime vs non-prime is exactly what
        2NF and 3NF test in the <a href="#/dbms/normal-forms">next lesson</a>.
      </p>
      <Callout kind="tip" title="Speed trick for exams">
        <p>
          If the must-have set's closure is already R, it is the <em>only</em> candidate key, and you are done in one line. The shop
          sheet is like that: order_id and prod_id never appear on a right side, and their closure is everything.
        </p>
      </Callout>

      <h2>Predict the answer</h2>
      <Trap n={1} title="Does the data prove it?" tag="FD" q={<>Look at the five rows. Does <code>cust_city → cust_name</code> hold?</>}>
        <p>
          No. Pune appears with Asha Rao (C1) and with Neha Gill (C3): two rows agree on cust_city and disagree on cust_name, which
          disproves the FD. One counter-example is enough.
        </p>
      </Trap>
      <Trap n={2} title="A closure that falls short" tag="closure" q={<>What is <code>{"{prod_id, qty}⁺"}</code>? Is it a key?</>}>
        <p>
          {"{"}prod_id, qty, prod_name, unit_price{"}"}. Only <code>prod_id → prod_name, unit_price</code> can fire; nothing determines
          order_id. Not a key.
        </p>
      </Trap>
      <Trap n={3} title="How many candidate keys?" tag="GATE" q={<>R(A, B, C, D), F = {"{"}A → B, B → C, C → D, D → A{"}"}.</>}>
        <p>
          Four: A, B, C and D. The FDs form a cycle, so any single attribute reaches all the others. There is no must-have attribute
          here (every attribute is on some right side), which is why you must test single attributes one by one.
        </p>
      </Trap>
      <Trap n={4} title="Your turn" tag="practice" q={<>R(A, B, C, D, E), F = {"{"}A → BC, CD → E, B → D, E → A{"}"}. Find all candidate keys.</>}>
        <p>
          <strong>A, E, BC, CD.</strong> A⁺: A → BC, B → D, CD → E: all. E⁺: E → A, then as A. BC⁺: B → D, CD → E, E → A: all. CD⁺: CD
          → E, E → A, A → BC: all. B, C, D alone don't reach everything, and BD⁺ = BD, so no other pair works.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is a functional dependency?">
        <p>
          <strong>Definition:</strong> X → Y holds if any two rows equal on X are equal on Y. <strong>Mechanism:</strong> it is a
          constraint from the business rules; the database enforces it only when X is declared a key.{" "}
          <strong>Trade-off:</strong> an FD whose left side is not a key causes repetition, and with it update, insert and delete
          anomalies. <strong>Example:</strong> cust_id → cust_city in the flat sheet repeats Asha's city in three rows; updating
          two of them left her in two cities.
        </p>
      </QA>
      <QA level="basic" q="How do you find all candidate keys of a relation?">
        <p>
          Put every attribute that never appears on a right side into a must-have set; drop attributes that appear only on right
          sides. If the must-have set's closure is R, it is the only key. Otherwise extend it by one attribute, then two, computing
          closures, and skip supersets of keys already found.
        </p>
      </QA>
      <QA level="mid" q="Explain the attribute closure algorithm and what it is used for.">
        <p>
          Start with X, repeatedly add the right side of any FD whose left side is contained in the result, stop when nothing
          changes. It runs in O(|R|·|F|). Uses: super-key and candidate-key tests, checking whether an FD is implied, computing a
          minimal cover, and testing whether a decomposition preserves dependencies.
        </p>
      </QA>
      <QA level="mid" q="What are prime and non-prime attributes, and why do they matter?">
        <p>
          A prime attribute is part of some candidate key; a non-prime attribute is in none. 2NF forbids a non-prime attribute
          depending on part of a key; 3NF forbids a non-prime attribute depending on anything that is not a super key. In the
          shop sheet, order_id and prod_id are prime; cust_city is non-prime and depends on order_id, part of the key, so the
          sheet is not even in 2NF.
        </p>
      </QA>
      <QA level="adv" q="State Armstrong's axioms. Why are they 'sound and complete'?">
        <p>
          Reflexivity, augmentation, transitivity. Sound: everything they derive really holds in every table that satisfies F.
          Complete: every FD that holds in all such tables can be derived with them. That is why the closure algorithm, which is
          these rules applied mechanically, finds exactly the implied FDs, no more, no less.
        </p>
      </QA>

      <h2>Problem set: closures and keys</h2>
      <p>
        GATE asks these every year. Do each on paper with the method above (must-have set first, then grow it), writing which
        FD fires at each step. Then open the answer.
      </p>
      <Exercise
        title="1. Two closures"
        solution={
          <p>
            (AC)⁺: start AC; A → B gives ABC; BC → D gives ABCD; D → E gives ABCDE; CE → G gives <strong>ABCDEG</strong>, all of R,
            so AC is a super key (and a candidate key: A⁺ = AB and C⁺ = C fall short). (BC)⁺: BC → D, D → E, CE → G gives{" "}
            <strong>BCDEG</strong>; nothing gives A, so BC is not a key.
          </p>
        }
      >
        <p>R(A, B, C, D, E, G), F = {"{"}A → B, BC → D, D → E, CE → G{"}"}. Compute (AC)⁺ and (BC)⁺. Is either a key?</p>
      </Exercise>
      <Exercise
        title="2. Is the FD implied?"
        solution={
          <p>
            AC → E: yes, E ∈ (AC)⁺ = ABCDEG. AE → G: (AE)⁺ = ABE (only A → B fires; CE → G needs C), G is missing, so{" "}
            <strong>no</strong>. B → D: B⁺ = B, so <strong>no</strong>.
          </p>
        }
      >
        <p>Same R and F as problem 1. Which of these follow from F: AC → E, AE → G, B → D?</p>
      </Exercise>
      <Exercise
        title="3. One key or many?"
        hint={<>Find the attributes that never appear on a right side first.</>}
        solution={
          <p>
            A, C and E never appear on a right side, so every key contains ACE. (ACE)⁺ = ACE + B + D + F = all six. So{" "}
            <strong>ACE is the only candidate key</strong> (the speed trick: the must-have set is already a key).
          </p>
        }
      >
        <p>R(A, B, C, D, E, F), F = {"{"}A → B, C → D, E → F{"}"}. Find all candidate keys.</p>
      </Exercise>
      <Exercise
        title="4. A cycle through the key"
        solution={
          <p>
            B never appears on a right side, so B is in every key. B⁺ = B. Try pairs with B: (AB)⁺ = AB → C → D = ABCD ✓. (BC)⁺:
            C → D, D → A gives ABCD ✓. (BD)⁺: D → A, AB → C gives ABCD ✓. Keys: <strong>AB, BC, BD</strong>. Every attribute is
            prime.
          </p>
        }
      >
        <p>R(A, B, C, D), F = {"{"}AB → C, C → D, D → A{"}"}. Find all candidate keys.</p>
      </Exercise>
      <Exercise
        title="5. Five attributes, three keys"
        solution={
          <p>
            B never appears on a right side; B⁺ = BD. Try pairs: (AB)⁺: A → C, B → D, CD → E = ABCDE ✓. (BC)⁺: B → D, CD → E, E →
            A = ABCDE ✓. (BD)⁺ = BD ✗. (BE)⁺: E → A, A → C, B → D = ABCDE ✓. Keys: <strong>AB, BC, BE</strong>; D is the only
            non-prime attribute.
          </p>
        }
      >
        <p>R(A, B, C, D, E), F = {"{"}A → C, B → D, CD → E, E → A{"}"}. Find all candidate keys and the non-prime attributes.</p>
      </Exercise>
      <Exercise
        title="6. New letters, same method"
        solution={
          <p>
            T never appears on a right side; T⁺ = TR. Try pairs with T: (PT)⁺: P → Q, T → R, QR → S = PQRST ✓. (QT)⁺: T → R, QR
            → S, S → P = PQRST ✓. (RT)⁺ = RT ✗. (ST)⁺: S → P, P → Q, T → R = PQRST ✓. Keys: <strong>PT, QT, ST</strong>.
          </p>
        }
      >
        <p>R(P, Q, R, S, T), F = {"{"}P → Q, QR → S, S → P, T → R{"}"}. Find all candidate keys.</p>
      </Exercise>
      <Exercise
        title="7. Three-attribute keys"
        solution={
          <p>
            A and E never appear on a right side, and F appears only on a right side, so F is in no key. (AE)⁺ = AEF ✗. Add one
            of B, C, D: (ABE)⁺: AB → C, C → D = ABCDEF ✓. (ACE)⁺: C → D, D → B = ABCDEF ✓. (ADE)⁺: D → B, AB → C = ABCDEF ✓. Keys:{" "}
            <strong>ABE, ACE, ADE</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D, E, F), F = {"{"}AB → C, C → D, D → B, E → F{"}"}. Find all candidate keys.</p>
      </Exercise>
      <Exercise
        title="8. A cycle plus a hanger-on"
        solution={
          <p>
            Y never appears on a right side; Z appears only on a right side. Y⁺ = YZ. V, W, X form a cycle, so any one of them
            reaches the other two: keys <strong>VY, WY, XY</strong>.
          </p>
        }
      >
        <p>R(V, W, X, Y, Z), F = {"{"}V → W, W → X, X → V, Y → Z{"}"}. Find all candidate keys.</p>
      </Exercise>
      <Exercise
        title="9. Eight attributes"
        solution={
          <p>
            E and G never appear on a right side. (EG)⁺: E → F, G → H, FH → A, A → BC, C → D = ABCDEFGH, all eight. So{" "}
            <strong>EG is the only candidate key</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D, E, F, G, H), F = {"{"}A → BC, C → D, E → F, G → H, FH → A{"}"}. Find all candidate keys.</p>
      </Exercise>
      <Exercise
        title="10. Counting super keys, two keys"
        solution={
          <p>
            Containing A: 2³ = 8 (A with any subset of B, C, D). Containing BC: 2² = 4. Containing both A and BC (ABC, ABCD): 2¹ =
            2. Total 8 + 4 − 2 = <strong>10</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D) has candidate keys A and BC. How many super keys does it have?</p>
      </Exercise>
      <Exercise
        title="11. Write it: find every candidate key in Java"
        hint={<>Loop over subsets by size (a bitmask over the attributes works), skip any set that contains a key you already found, and keep the ones whose closure is all of R.</>}
        solution={
          <Code
            id="keysjava"
            file="Keys.java"
            code={`import java.util.*;

public class Keys {
    record FD(Set<String> lhs, Set<String> rhs) {}

    static FD fd(String lhs, String rhs) {
        return new FD(Set.of(lhs.split("")), Set.of(rhs.split("")));
    }

    static Set<String> closure(Set<String> start, List<FD> fds) {
        Set<String> result = new TreeSet<>(start);
        boolean changed = true;
        while (changed) {
            changed = false;
            for (FD f : fds) {
                if (result.containsAll(f.lhs()) && !result.containsAll(f.rhs())) {
                    result.addAll(f.rhs());
                    changed = true;
                }
            }
        }
        return result;
    }

    // Try every subset, smallest first; skip supersets of keys already found.
    static List<Set<String>> candidateKeys(List<String> r, List<FD> fds) {
        List<Set<String>> keys = new ArrayList<>();
        int n = r.size();
        for (int size = 1; size <= n; size++) {
            for (int mask = 1; mask < (1 << n); mask++) {
                if (Integer.bitCount(mask) != size) continue;
                Set<String> x = new TreeSet<>();
                for (int i = 0; i < n; i++) if ((mask & (1 << i)) != 0) x.add(r.get(i));
                boolean hasKey = keys.stream().anyMatch(x::containsAll);
                if (!hasKey && closure(x, fds).size() == n) keys.add(x);
            }
        }
        return keys;
    }

    public static void main(String[] args) {
        List<String> r = List.of("A", "B", "C", "D", "E");
        List<FD> fds = List.of(fd("A", "B"), fd("BC", "E"), fd("ED", "A"));
        System.out.println(candidateKeys(r, fds));
    }
}`}
            output={`[[A, C, D], [B, C, D], [C, D, E]]`}
          />
        }
      >
        <p>
          Extend <code>Closure.java</code> with <code>candidateKeys(r, fds)</code> that returns every candidate key. Test it on
          R(A, B, C, D, E), F = {"{"}A → B, BC → E, ED → A{"}"}; it must print ACD, BCD, CDE. Then use it to check your answers
          to problems 3 to 9.
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          The problem set above, on paper, checked with your <code>Keys.java</code>. Then redo problems 4 and 5 a day later
          without looking.
        </p>
        <p>
          Optional extras: Gate Smashers DBMS (Hindi), by title: functional dependency and its types, Armstrong's axioms,
          attribute closure, finding candidate keys (roughly Lec 13–20). GateOverflow's candidate-key and functional-dependency
          past questions, for more of the same.
        </p>
      </Callout>

      <Recap
        items={[
          <>Anomalies (update, insert, delete) come from storing facts about different things in one row.</>,
          <>X → Y: rows equal on X are equal on Y. A business rule; data can only disprove it.</>,
          <>Armstrong: reflexivity, augmentation, transitivity (+ union, decomposition). Sound and complete.</>,
          <>Closure X⁺: keep firing FDs whose left side fits. X is a super key iff X⁺ = R.</>,
          <>Candidate keys: never-on-the-right attributes are in every key; grow from there; prime = in some key.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can show an update, an insert and a delete anomaly on the orders sheet and name the FD behind each.</>,
          <>You can compute X⁺ by hand for any X on the shop's FDs, writing which FD fires at each step.</>,
          <>Given R(ABCDE) and an FD set, you find all candidate keys and list the prime attributes, e.g. ACD, BCD, CDE for {"{"}A→B, BC→E, ED→A{"}"}.</>,
          <>You can state the three Armstrong axioms and derive order_id → cust_city with them.</>,
        ]}
      />
    </>
  );
}

/* ---------- lesson 4: normal forms and decomposition ---------- */

const NORM_DDL = `CREATE TABLE customers (
  cust_id   text PRIMARY KEY,
  cust_name text NOT NULL,
  cust_city text
);
CREATE TABLE products (
  prod_id    text PRIMARY KEY,
  prod_name  text NOT NULL,
  unit_price int  NOT NULL
);
CREATE TABLE orders (
  order_id   int  PRIMARY KEY,
  order_date date NOT NULL,
  cust_id    text NOT NULL REFERENCES customers
);
CREATE TABLE order_items (
  order_id int  REFERENCES orders,
  prod_id  text REFERENCES products,
  qty      int  NOT NULL CHECK (qty > 0),
  PRIMARY KEY (order_id, prod_id)
);

INSERT INTO customers   SELECT DISTINCT cust_id, cust_name, cust_city  FROM orders_flat;
INSERT INTO products    SELECT DISTINCT prod_id, prod_name, unit_price FROM orders_flat;
INSERT INTO orders      SELECT DISTINCT order_id, order_date, cust_id  FROM orders_flat;
INSERT INTO order_items SELECT order_id, prod_id, qty                  FROM orders_flat;`;

const CUST_ROWS = [["C1", "Asha Rao", "Pune"], ["C2", "Vikram Shah", "Mumbai"], ["C3", "Neha Gill", "Pune"]];
const PROD_ROWS = [["P1", "Pen", 20], ["P2", "Notebook", 50], ["P3", "Stapler", 120]];
const ORD_ROWS = [[101, "2026-11-01", "C1"], [102, "2026-11-02", "C2"], [103, "2026-11-03", "C1"], [104, "2026-11-03", "C3"]];
const ITEM_ROWS = [[101, "P1", 10], [101, "P2", 2], [102, "P1", 5], [103, "P3", 1], [104, "P2", 3]];
const ORD2_ROWS = [
  [101, "2026-11-01", "C1", "Asha Rao", "Pune"],
  [102, "2026-11-02", "C2", "Vikram Shah", "Mumbai"],
  [103, "2026-11-03", "C1", "Asha Rao", "Pune"],
  [104, "2026-11-03", "C3", "Neha Gill", "Pune"],
];

function NormalFormsBody() {
  return (
    <>
      <Scenario
        title="Fixing the stationery shop's sheet"
        cast={[
          ["orders_flat", <>the broken sheet from the <a href="#/dbms/fds-keys">last lesson</a>; key (order_id, prod_id)</>],
          ["customers", "one row per customer: Asha's city lives in exactly one place"],
          ["products", "one row per product: the Stapler exists even with no orders"],
          ["orders", "one row per order: date and who placed it"],
          ["order_items", "one row per product in an order: the quantity"],
          ["enrolment", "a second example (student, course, instructor) where BCNF costs you a rule"],
        ]}
      >
        <p>
          You know the shop sheet's FDs and its key. Now you climb the normal forms one rung at a time, and at each rung you remove
          one kind of bad dependency by splitting the table. You end with four tables, check in Postgres that joining them gives
          back exactly the original sheet, and see the one case where going all the way to BCNF loses something.
        </p>
      </Scenario>

      <h2>The ladder</h2>
      <p>
        Each normal form is a test. Passing a higher one implies passing the lower ones: BCNF ⇒ 3NF ⇒ 2NF ⇒ 1NF. Use this to find
        the highest normal form of any relation:
      </p>
      <Flow
        caption={<>Finding the highest normal form. Run it on the shop sheet: values are atomic (1NF), but order_id → cust_city is a non-prime attribute depending on part of the key, so it stops at 1NF.</>}
        chart={`flowchart TD
  S["relation + FDs + candidate keys"] --> A{"every cell atomic,<br/>no repeating groups?"}
  A -- "no" --> U["not even 1NF"]
  A -- "yes" --> P{"non-prime attribute depends<br/>on PART of a candidate key?"}
  P -- "yes" --> N1["1NF only<br/>shop sheet: order_id → cust_city"]
  P -- "no" --> T{"non-trivial X → A with X not a super key<br/>AND A non-prime?"}
  T -- "yes" --> N2["2NF<br/>order_id → cust_id → cust_city"]
  T -- "no" --> B{"any non-trivial X → Y<br/>with X not a super key?"}
  B -- "yes" --> N3["3NF, not BCNF<br/>instructor → course"]
  B -- "no" --> BC["BCNF"]`}
      />
      <Table
        head={["Form", "Rule (for every non-trivial FD X → A)", "What it removes"]}
        rows={[
          ["1NF", "Every value atomic; no lists or repeating groups in a cell", "Multi-valued cells"],
          ["2NF", "1NF, and no non-prime A depends on part of a candidate key", "Partial dependencies"],
          ["3NF", "X is a super key, OR A is prime", "Transitive dependencies (non-key → non-key)"],
          ["BCNF", "X is a super key. No exceptions.", "Every redundancy an FD can cause"],
        ]}
      />

      <h2>Walk the sheet up the ladder</h2>
      <p>Step through. Each stage shows the actual tables, with the shop's five order lines.</p>
      <Stepper code="norm" after={<Code id="norm" file="normalize.sql" code={NORM_DDL} />}>
        <Step caption={<><b>Not in 1NF.</b> The shop's very first export had one row per order and a cell listing the products. You can't index, join or constrain "Pen×10, Notebook×2".</>}>
          <Rows
            title="the original export"
            head={["order_id", "order_date", "cust_id", "cust_name", "cust_city", "items"]}
            rows={[
              [101, "2026-11-01", "C1", "Asha Rao", "Pune", "Pen×10, Notebook×2"],
              [102, "2026-11-02", "C2", "Vikram Shah", "Mumbai", "Pen×5"],
              [103, "2026-11-03", "C1", "Asha Rao", "Pune", "Stapler×1"],
              [104, "2026-11-03", "C3", "Neha Gill", "Pune", "Notebook×3"],
            ]}
            hl={[1]}
          />
        </Step>
        <Step caption={<><b>1NF.</b> One product per row, every cell a single value. This is <code>orders_flat</code>, key (order_id, prod_id). But <code>order_id → order_date, cust_id, cust_name, cust_city</code> and <code>prod_id → prod_name, unit_price</code> depend on <em>part</em> of the key: partial dependencies.</>}>
          <Rows title="orders_flat (1NF)" head={FLAT_HEAD} rows={FLAT_ROWS} hl={[1, 2, 4]} note="Asha's details repeat because they depend on order_id, not on the whole key." />
        </Step>
        <Step line="6-10,16-21,24,26" caption={<><b>2NF.</b> Move each partial dependency into its own table, keyed by the part it depends on. Product facts go to <code>products</code> (key prod_id); order facts to an orders table (key order_id); <code>qty</code>, which needs the whole key, stays in <code>order_items</code>.</>}>
          <>
            <Rows title="orders (2NF, still has customer columns)" head={["order_id", "order_date", "cust_id", "cust_name", "cust_city"]} rows={ORD2_ROWS} hl={[1, 3]} note="Still repeats Asha: order_id → cust_id → cust_name, cust_city is transitive." />
            <Rows title="products" head={["prod_id", "prod_name", "unit_price"]} rows={PROD_ROWS} />
            <Rows title="order_items" head={["order_id", "prod_id", "qty"]} rows={ITEM_ROWS} />
          </>
        </Step>
        <Step line="1-5,11-15,23,25" caption={<><b>3NF.</b> In the orders table, <code>cust_id → cust_name, cust_city</code>: a non-key attribute determines other non-key attributes (a transitive dependency). Move the customer facts to <code>customers</code>, keep only <code>cust_id</code> as a foreign key.</>}>
          <>
            <Rows title="customers" head={["cust_id", "cust_name", "cust_city"]} rows={CUST_ROWS} hl={[1]} note="Asha's city is now stored once." />
            <Rows title="orders" head={["order_id", "order_date", "cust_id"]} rows={ORD_ROWS} />
          </>
        </Step>
        <Step caption={<><b>BCNF check.</b> List every FD and its table: cust_id → … (key of customers), prod_id → … (key of products), order_id → … (key of orders), (order_id, prod_id) → qty (key of order_items). Every determinant is a key, so all four tables are in BCNF. Done.</>}>
          <Rows
            title="every FD lands on a key"
            head={["FD", "table", "left side is the key?"]}
            rows={[
              ["cust_id → cust_name, cust_city", "customers", "✓"],
              ["prod_id → prod_name, unit_price", "products", "✓"],
              ["order_id → order_date, cust_id", "orders", "✓"],
              ["order_id, prod_id → qty", "order_items", "✓"],
            ]}
          />
        </Step>
      </Stepper>
      <p>Run the decomposition in Postgres (after <code>shop.sql</code> from the <a href="#/dbms/fds-keys">last lesson</a>):</p>
      <Code
        id="normrun"
        file="psql"
        code={`SELECT * FROM customers ORDER BY cust_id;
SELECT * FROM orders ORDER BY order_id;`}
        output={` cust_id |  cust_name  | cust_city
---------+-------------+-----------
 C1      | Asha Rao    | Pune
 C2      | Vikram Shah | Mumbai
 C3      | Neha Gill   | Pune

 order_id | order_date | cust_id
----------+------------+---------
      101 | 2026-11-01 | C1
      102 | 2026-11-02 | C2
      103 | 2026-11-03 | C1
      104 | 2026-11-03 | C3`}
      />
      <p>And the three anomalies are gone: each is now a one-row change.</p>
      <Code
        id="fixed"
        file="psql"
        code={`INSERT INTO customers VALUES ('C4', 'Imran Ali', 'Delhi');       -- no order needed
UPDATE customers SET cust_city = 'Bengaluru' WHERE cust_id = 'C1'; -- one row
DELETE FROM order_items WHERE order_id = 102;                      -- cancel order 102
DELETE FROM orders WHERE order_id = 102;
SELECT * FROM customers ORDER BY cust_id;`}
        output={`INSERT 0 1
UPDATE 1
DELETE 1
DELETE 1
 cust_id |  cust_name  | cust_city
---------+-------------+-----------
 C1      | Asha Rao    | Bengaluru
 C2      | Vikram Shah | Mumbai
 C3      | Neha Gill   | Pune
 C4      | Imran Ali   | Delhi`}
        note="Vikram is still known after his only order is cancelled; Imran exists before ordering; Asha has one city."
      />

      <h2>Lossless join: can you get the sheet back?</h2>
      <p>
        Splitting a table is only safe if joining the pieces gives back <em>exactly</em> the original rows, no fewer and no
        more. That is a <strong>lossless-join</strong> decomposition. The test for a split of R into R1 and R2: the common
        attributes must be a key of at least one side, i.e. <code>R1 ∩ R2 → R1</code> or <code>R1 ∩ R2 → R2</code>.
      </p>
      <p>
        That test is for <em>two</em> pieces. Our four tables came from three two-way splits, one after another, and each passes
        it. Lossless splits of lossless pieces stay lossless, so the whole decomposition is lossless:
      </p>
      <Points>
        <li>
          Split 1: orders_flat → <code>products(prod_id, prod_name, unit_price)</code> + the rest. Common: prod_id, the key of
          products ✓
        </li>
        <li>
          Split 2: the rest → <code>orders(order_id, order_date, cust_id, cust_name, cust_city)</code> +{" "}
          <code>order_items(order_id, prod_id, qty)</code>. Common: order_id, the key of that orders table ✓
        </li>
        <li>
          Split 3: that orders table → <code>customers(cust_id, cust_name, cust_city)</code> +{" "}
          <code>orders(order_id, order_date, cust_id)</code>. Common: cust_id, the key of customers ✓
        </li>
      </Points>
      <p>
        For a split into three or more pieces that wasn't built this way, exams use the <strong>chase</strong> (tableau) test,
        worked step by step in <a href="#/dbms/decomposition">Decomposition algorithms</a>. And you can always check the real
        data, as here:
      </p>
      <Code
        id="lossless"
        file="psql"
        code={`WITH rejoined AS (
  SELECT o.order_id, o.order_date, c.cust_id, c.cust_name, c.cust_city,
         p.prod_id, p.prod_name, p.unit_price, i.qty
  FROM order_items i
  JOIN orders o    ON o.order_id = i.order_id
  JOIN customers c ON c.cust_id  = o.cust_id
  JOIN products p  ON p.prod_id  = i.prod_id
)
SELECT (SELECT count(*) FROM rejoined) AS rejoined_rows,
       (SELECT count(*) FROM (SELECT * FROM rejoined EXCEPT SELECT * FROM orders_flat) x) AS extra,
       (SELECT count(*) FROM (SELECT * FROM orders_flat EXCEPT SELECT * FROM rejoined) y) AS missing;`}
        output={` rejoined_rows | extra | missing
---------------+-------+---------
             5 |     0 |       0`}
        note="Run before the anomaly fixes above. Five rows back, nothing extra, nothing missing: lossless."
      />
      <p>
        Now split the wrong way: put <code>(order_id, order_date, cust_city)</code> in one table and{" "}
        <code>(cust_city, cust_id, cust_name)</code> in the other. The common attribute is <code>cust_city</code>, which is a key
        of neither (two customers live in Pune).
      </p>
      <Code
        id="lossy"
        file="psql"
        code={`CREATE TABLE order_city    AS SELECT DISTINCT order_id, order_date, cust_city FROM orders_flat;
CREATE TABLE city_customer AS SELECT DISTINCT cust_city, cust_id, cust_name    FROM orders_flat;

SELECT o.order_id, o.cust_city, c.cust_name
FROM order_city o
JOIN city_customer c ON c.cust_city = o.cust_city
ORDER BY o.order_id, c.cust_name;`}
        output={` order_id | cust_city |  cust_name
----------+-----------+-------------
      101 | Pune      | Asha Rao
      101 | Pune      | Neha Gill
      102 | Mumbai    | Vikram Shah
      103 | Pune      | Asha Rao
      103 | Pune      | Neha Gill
      104 | Pune      | Asha Rao
      104 | Pune      | Neha Gill`}
        note="4 orders came back as 7 rows. Three are spurious (101 and 103 were Asha's, 104 was Neha's). 'Lossy' means you lost information about which row is true, even though you got more rows."
      />
      <Flow
        caption={<>Why the bad split fans out: order 101 only remembers 'Pune', and Pune matches two customers.</>}
        chart={`flowchart LR
  O1["order 101<br/>city Pune"] --> P["cust_city = Pune"]
  P --> A["C1 Asha Rao ✓ real"]
  P --> N["C3 Neha Gill ✗ spurious"]
  O2["order 102<br/>city Mumbai"] --> M["cust_city = Mumbai"]
  M --> V["C2 Vikram Shah ✓"]`}
      />

      <h2>Dependency preservation, and where BCNF loses it</h2>
      <p>
        A decomposition <strong>preserves dependencies</strong> if every FD can be checked inside a single table, without a join.
        The shop decomposition does: each FD lives in one table, enforced by that table's key. But there is a classic relation
        where BCNF can't keep that promise.
      </p>
      <p>
        <code>enrolment(student, course, instructor)</code>. Rules: a student takes a course with one instructor (
        <code>student, course → instructor</code>), and each instructor teaches only one course (<code>instructor → course</code>
        ). Candidate keys: (student, course) and (student, instructor). All three attributes are prime, so the table is in{" "}
        <strong>3NF</strong>. But <code>instructor → course</code> has a left side that isn't a super key, so it is{" "}
        <strong>not in BCNF</strong>. The BCNF split is <code>teaches(instructor, course)</code> +{" "}
        <code>student_instructor(student, instructor)</code>: lossless (instructor is the key of teaches), but the rule{" "}
        <code>student, course → instructor</code> now spans two tables. Watch it slip through:
      </p>
      <Code
        id="bcnf"
        file="psql"
        code={`-- One 3NF table: the rule is simply the primary key
CREATE TABLE enrolment (student text, course text, instructor text,
                        PRIMARY KEY (student, course));
INSERT INTO enrolment VALUES ('Aman', 'DBMS', 'Rao'), ('Aman', 'OS', 'Iyer'),
                             ('Bela', 'DBMS', 'Sen'), ('Chetan', 'DBMS', 'Rao');
INSERT INTO enrolment VALUES ('Aman', 'DBMS', 'Sen');   -- second DBMS instructor for Aman

-- The BCNF split
CREATE TABLE teaches (instructor text PRIMARY KEY, course text NOT NULL);
CREATE TABLE student_instructor (student text, instructor text REFERENCES teaches,
                                 PRIMARY KEY (student, instructor));
INSERT INTO teaches VALUES ('Rao', 'DBMS'), ('Sen', 'DBMS'), ('Iyer', 'OS');
INSERT INTO student_instructor VALUES ('Aman', 'Rao'), ('Aman', 'Iyer'), ('Bela', 'Sen'), ('Chetan', 'Rao');
INSERT INTO student_instructor VALUES ('Aman', 'Sen');  -- the same mistake

SELECT s.student, t.course, s.instructor
FROM student_instructor s JOIN teaches t USING (instructor)
ORDER BY s.student, t.course, s.instructor;`}
        output={`ERROR:  duplicate key value violates unique constraint "enrolment_pkey"
DETAIL:  Key (student, course)=(Aman, DBMS) already exists.
 student | course | instructor
---------+--------+------------
 Aman    | DBMS   | Rao
 Aman    | DBMS   | Sen
 Aman    | OS     | Iyer
 Bela    | DBMS   | Sen
 Chetan  | DBMS   | Rao`}
        note="The 3NF table rejects the bad row; the BCNF pair accepts it, and the join shows Aman in DBMS with two instructors."
      />
      <Flow
        caption={<>The trade-off in one picture. 3NF keeps the rule enforceable by a key, but 'Rao teaches DBMS' is stored once per Rao student (Aman, Chetan); BCNF stores it once, but then needs a trigger or app check for the rule.</>}
        chart={`flowchart TD
  E["enrolment(student, course, instructor)<br/>3NF, not BCNF"] --> K["keep it: PK (student, course)<br/>enforces the rule; 'Rao teaches DBMS'<br/>repeats for Aman and Chetan"]
  E --> D["split on instructor → course"]
  D --> T["teaches(instructor, course)"]
  D --> SI["student_instructor(student, instructor)"]
  T --> L["lossless ✓ · BCNF ✓<br/>student, course → instructor lost ✗"]
  SI --> L`}
      />
      <p>
        How to <em>test</em> whether a decomposition preserves an FD, and how to split any relation into BCNF step by step, are
        worked in <a href="#/dbms/decomposition">Decomposition algorithms</a>. For now, the trade-off:
      </p>
      <Table
        head={["", "3NF", "BCNF"]}
        rows={[
          ["Lossless decomposition always possible", "✓", "✓"],
          ["Dependency-preserving decomposition always possible", "✓", "✗"],
          ["All FD-caused redundancy removed", "✗ (rare leftovers, like instructor → course)", "✓"],
          ["Rule of thumb", "Safe default target", "Go here when it doesn't drop a rule you need"],
        ]}
      />

      <h2>Decomposing to 3NF by hand (synthesis)</h2>
      <p>The exam version of "fix this table". Given R and F:</p>
      <Points>
        <li>Find a minimal cover of F (explained just below).</li>
        <li>
          Make one table per left side X: X plus the right sides of the cover's FDs whose left side is X. Not X⁺: a table holds
          only what X determines <em>directly</em> in the cover.
        </li>
        <li>If no table contains a candidate key of R, add one table that is just a key.</li>
        <li>Drop any table whose columns are a subset of another's.</li>
      </Points>
      <p>
        A <strong>minimal cover</strong> is the smallest FD set that says exactly the same thing as F: no repeated FDs, no
        extra attributes on a left side. In the example below F is already minimal, so you can skip that step today; the{" "}
        <a href="#/dbms/decomposition">next lesson</a> computes one step by step when it isn't.
      </p>
      <Table
        head={["Step", "R(A, B, C, D, E), F = {AB → C, C → D, B → E}"]}
        rows={[
          ["Keys", "A and B are never on a right side; {AB}⁺ = ABCDE ⇒ only key AB. Prime: A, B"],
          ["Highest NF", "B → E: non-prime E depends on part of the key ⇒ not 2NF ⇒ highest is 1NF"],
          ["Minimal cover", "Already minimal: AB → C, C → D, B → E"],
          ["Tables", "R1(A, B, C), R2(C, D), R3(B, E)"],
          ["Key check", "R1 contains AB ✓ (no extra table needed)"],
          ["Result", "Every table is also in BCNF (each determinant is that table's key), lossless and dependency-preserving"],
        ]}
      />
      <p>
        Compare R(A, B, C, D, E) with F = {"{"}A → B, BC → E, ED → A{"}"} from the last lesson: keys ACD, BCD, CDE, every attribute
        prime, so it is already in <strong>3NF</strong>. But A → B has a non-key left side, so it is not BCNF.
      </p>

      <h2>When to break the rules: denormalization</h2>
      <p>
        <strong>Denormalization</strong> means deliberately storing a fact twice to make reads cheaper. It is a performance
        decision you make <em>after</em> normalizing, with the cost written down.
      </p>
      <Compare>
        <Side kind="good" title="Good reasons">
          <Points>
            <li>Read-heavy reports: a nightly <code>daily_sales</code> table instead of a 4-way join on every dashboard load.</li>
            <li>Counters: <code>products.times_sold</code> instead of <code>count(*)</code> over millions of order lines.</li>
            <li>Hot paths: copy <code>cust_name</code> onto the order for the order-list screen.</li>
          </Points>
        </Side>
        <Side kind="bad" title="The cost">
          <Points>
            <li>Every write must update both copies, in the same transaction, or they drift apart.</li>
            <li>A counter updated by many sessions becomes a lock hot spot (<a href="#/dbms/isolation">isolation</a>).</li>
            <li>The anomalies you just removed come back, and now they are your code's job.</li>
          </Points>
        </Side>
      </Compare>
      <Callout kind="modern" title="Try these before denormalizing">
        <p>
          An index (<a href="#/dbms/index-design">designing indexes</a>) often fixes the slow join. A <strong>materialized view</strong> stores a query's result and is refreshed
          on a schedule (<code>REFRESH MATERIALIZED VIEW CONCURRENTLY</code>). A cache (Redis) in front of the read. And note:
          storing the <em>price paid</em> in <code>order_items</code> is not denormalization at all; it is a different fact (the
          price at the time of sale), and you must store it.
        </p>
      </Callout>

      <h2>Above BCNF: 4NF and 5NF</h2>
      <p>
        BCNF removes every redundancy an FD can cause. Two rarer kinds of redundancy are not caused by FDs, and the forms
        above BCNF remove them: <strong>4NF</strong> (independent lists in one table, such as a member's phones and favourite
        genres) and <strong>5NF</strong>. A worked 4NF example is in <a href="#/dbms/decomposition">Decomposition algorithms</a>.
      </p>

      <h2>Predict the answer</h2>
      <Trap n={1} title="Single-column key" tag="2NF" q={<>A relation is in 1NF and every candidate key has a single attribute. Is it in 2NF?</>}>
        <p>
          Yes, always. A partial dependency needs a key with at least two attributes to have a "part". (It may still fail 3NF.)
        </p>
      </Trap>
      <Trap n={2} title="Two columns" tag="BCNF" q={<>Is every relation with exactly two attributes in BCNF?</>}>
        <p>
          Yes. With R(A, B), a non-trivial FD is A → B or B → A. If A → B holds, A is a key; if B → A holds, B is a key. Either way
          the left side is a super key.
        </p>
      </Trap>
      <Trap n={3} title="Highest normal form" tag="GATE" q={<>R(A, B, C, D), F = {"{"}AB → C, C → D{"}"}. Key AB. Highest normal form?</>}>
        <p>
          <strong>2NF.</strong> No non-prime attribute depends on part of AB (A alone and B alone determine nothing), so 2NF holds.
          But C → D: C is not a super key and D is non-prime, a transitive dependency, so not 3NF. Fix: R1(A, B, C), R2(C, D).
        </p>
      </Trap>
      <Trap n={4} title="Is this split lossless?" tag="decomposition" q={<>R(A, B, C) with A → B. Split into R1(A, B) and R2(B, C). Lossless?</>}>
        <p>
          No. R1 ∩ R2 = B, and B is not a key of R1 (A → B, not B → A) nor of R2. Joining on B can create spurious rows, exactly
          like the cust_city split. The lossless split is R1(A, B) + R2(A, C): common attribute A is the key of R1.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Explain 1NF, 2NF, 3NF and BCNF with one example.">
        <p>
          <strong>Definition:</strong> 1NF atomic values; 2NF no non-prime attribute on part of a key; 3NF for every X → A, X is a
          super key or A is prime; BCNF X is always a super key. <strong>Mechanism:</strong> each violation is fixed by splitting
          out the offending FD into its own table keyed by its left side. <strong>Trade-off:</strong> more tables and joins, in
          exchange for no update/insert/delete anomalies. <strong>Example:</strong> the order sheet (1NF) → products, orders with
          customer columns, order_items (2NF) → customers split out (3NF, also BCNF).
        </p>
      </QA>
      <QA level="mid" q="3NF vs BCNF: what is the difference, and which do you aim for?">
        <p>
          3NF allows X → A with a non-key X when A is prime; BCNF never does. Every relation has a lossless, dependency-preserving
          3NF decomposition; BCNF is always lossless but may lose a dependency. Example: enrolment(student, course, instructor)
          with instructor → course is 3NF not BCNF; the BCNF split can no longer enforce "one instructor per student per course"
          with a key. Aim for BCNF, accept 3NF when BCNF would drop a rule you need enforced.
        </p>
      </QA>
      <QA level="mid" q="What is a lossless-join decomposition? How do you test it?">
        <p>
          Joining the pieces returns exactly the original rows. For two pieces, the common attributes must be a key of at least
          one piece. Splitting orders on cust_city failed the test and turned 4 orders into 7 rows; splitting on cust_id passed
          and the rejoin matched the sheet with zero extra and zero missing rows.
        </p>
      </QA>
      <QA level="mid" q="What is dependency preservation and why does it matter?">
        <p>
          Every FD can be checked within one table, so a key or UNIQUE constraint enforces it cheaply. If an FD spans tables, every
          insert needs a join (trigger or app code) to check it, which is slow and easy to get wrong under concurrency.
        </p>
      </QA>
      <QA level="adv" q="When would you denormalize, and what does it cost?">
        <p>
          For read-heavy paths where the join or aggregate is measured to be too slow: reporting tables, counters, copying a name
          onto a hot list screen. Cost: double writes that must be in one transaction, drift when they aren't, contention on hot
          counters, and the anomalies return. First try an index, a materialized view or a cache. Real example: a feed service
          stores author_name on each post for fast reads and runs a background job to fix names after a profile change.
        </p>
      </QA>

      <h2>Problem set: the highest normal form</h2>
      <p>
        For each relation: find the candidate keys (the method from <a href="#/dbms/fds-keys">the last lesson</a>), mark the
        prime attributes, then walk the ladder flowchart from the top. Only the given FDs are needed.
      </p>
      <Exercise title="1. A cycle" solution={<p>Keys: A, B, C and D (each reaches all through the cycle). Every FD has a single-attribute key on the left, so every left side is a super key: <strong>BCNF</strong>.</p>}>
        <p>R(A, B, C, D), F = {"{"}A → B, B → C, C → D, D → A{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>
      <Exercise title="2. A partial dependency" solution={<p>Keys AB, BC, BE (problem 5 of the last lesson), so D is the only non-prime attribute. B → D: non-prime D depends on B, part of the key AB. Not 2NF: <strong>1NF</strong>.</p>}>
        <p>R(A, B, C, D, E), F = {"{"}A → C, B → D, CD → E, E → A{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>
      <Exercise title="3. Every attribute prime" solution={<p>Keys AB, BC, BD: every attribute is prime. C → D: C is not a super key, but D is prime, so 3NF allows it. Not BCNF: <strong>3NF</strong>.</p>}>
        <p>R(A, B, C, D), F = {"{"}AB → C, C → D, D → A{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>
      <Exercise title="4. A chain" solution={<p>Only key AB (A, B never on a right side). No attribute depends on A alone or B alone, so 2NF holds. C → D: C is not a super key and D is non-prime: a transitive dependency, so not 3NF: <strong>2NF</strong>.</p>}>
        <p>R(A, B, C, D, E), F = {"{"}AB → C, C → D, D → E{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>
      <Exercise title="5. Two keys, one leak" solution={<p>Keys A and BC; prime A, B, C. B → F: non-prime F depends on B, part of the key BC. Not 2NF: <strong>1NF</strong>.</p>}>
        <p>R(A, B, C, D, E, F), F = {"{"}A → BCDEF, BC → ADEF, B → F{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>
      <Exercise title="6. A key attribute on the right" solution={<p>Keys AB and BD (D → A turns BD into AB). D → A: D is not a super key, but A is prime: allowed in 3NF, not in BCNF: <strong>3NF</strong>.</p>}>
        <p>R(A, B, C, D, E), F = {"{"}AB → CDE, D → A{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>
      <Exercise title="7. Two independent facts" solution={<p>Only key AC. A → B: non-prime B depends on A, part of the key: <strong>1NF</strong>. (The fix: R1(A, B), R2(C, D), R3(A, C).)</p>}>
        <p>R(A, B, C, D), F = {"{"}A → B, C → D{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>
      <Exercise title="8. Single-attribute key" solution={<p>Only key A. A single-attribute key has no part, so 2NF holds. B → C: B is not a super key and C is non-prime: <strong>2NF</strong>.</p>}>
        <p>R(A, B, C, D, E), F = {"{"}A → BCDE, B → C{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>
      <Exercise title="9. Two keys, no violation" solution={<p>Keys A and B (B → A → BCD). Both left sides are super keys: <strong>BCNF</strong>.</p>}>
        <p>R(A, B, C, D), F = {"{"}A → BCD, B → A{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>
      <Exercise title="10. Four keys" solution={<p>Keys AB, AD, BC, CD (C can replace A, D can replace B). Prime: A, B, C, D. C → A and D → B have non-super-key left sides, but A and B are prime: <strong>3NF</strong>, not BCNF.</p>}>
        <p>R(A, B, C, D, E, F), F = {"{"}AB → CDEF, C → A, D → B{"}"}. Find the candidate keys and the highest normal form.</p>
      </Exercise>

      <Callout kind="do" title="Practice (about 4 hours)">
        <p>
          The problem set above, on paper. Then normalize the shop sheet without looking at this page and run your tables in
          Postgres with the lossless check query.
        </p>
        <p>
          Optional extras: Gate Smashers DBMS (Hindi) playlist{" "}
          <a href="https://www.youtube.com/playlist?list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y">list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y</a>
          , the normal-form part, by title: 1NF, 2NF, 3NF, BCNF, finding the highest normal form (the playlist up to about Lec
          32). English option: Decomplexify's "Learn Database Normalization". GateOverflow's normal-forms past questions for more
          practice.
        </p>
      </Callout>

      <Recap
        items={[
          <>1NF atomic · 2NF no partial dependency · 3NF no non-key → non-prime · BCNF every determinant is a super key.</>,
          <>Fix a violation by moving the FD into its own table keyed by its left side.</>,
          <>Lossless: the shared columns are a key of one side. Test it: rejoin, EXCEPT both ways, expect 0 and 0.</>,
          <>3NF is always lossless and dependency-preserving; BCNF may lose an FD (instructor → course).</>,
          <>Denormalize only for measured read pain, inside one transaction, after trying an index or materialized view.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can normalize the orders sheet to customers / orders / products / order_items on paper, naming the FD removed at each step.</>,
          <>Given R(ABCDE) and FDs, you find the candidate keys and the highest normal form, and decompose it to 3NF (e.g. {"{"}AB→C, C→D, B→E{"}"} → ABC, CD, BE).</>,
          <>You can test a two-way split for losslessness and show a lossy split producing spurious rows.</>,
          <>You can explain 3NF vs BCNF with the student–course–instructor example, and when you would denormalize.</>,
        ]}
      />
    </>
  );
}

/* ---------- lesson 5: decomposition algorithms ---------- */

// Braces in JSX text are awkward; fs("A → B") renders {A → B}.
const fs = (t: string) => "{" + t + "}";

const MC_HEAD = ["FD", "what happened"];
const BCNF_HEAD = ["piece", "FDs that hold inside it", "keys of the piece", "BCNF?"];
const CHASE_HEAD = ["row (piece)", "A", "B", "C", "D", "E"];
const DP_HEAD = ["step", "piece used", "(result ∩ piece)⁺ ∩ piece", "result"];

const MVD_SQL = `CREATE TABLE member_info (
  member_id int, phone text, genre text,
  PRIMARY KEY (member_id, phone, genre)      -- no FDs: the key is all three columns
);
INSERT INTO member_info VALUES
  (1, '98200-11111', 'fiction'), (1, '98200-11111', 'tech'),
  (1, '98200-22222', 'fiction'), (1, '98200-22222', 'tech'),
  (2, '94440-33333', 'fiction');

-- the 4NF split (named member_phones4 so it can't clash with the library's member_phones table)
CREATE TABLE member_phones4 AS SELECT DISTINCT member_id, phone FROM member_info;
CREATE TABLE member_genres  AS SELECT DISTINCT member_id, genre FROM member_info;
SELECT * FROM member_genres ORDER BY member_id, genre;

-- join back and compare, both ways
WITH rejoined AS (
  SELECT p.member_id, p.phone, g.genre
  FROM member_phones4 p JOIN member_genres g USING (member_id)
)
SELECT (SELECT count(*) FROM rejoined) AS rejoined_rows,
       (SELECT count(*) FROM (SELECT * FROM rejoined EXCEPT SELECT * FROM member_info) x) AS extra,
       (SELECT count(*) FROM (SELECT * FROM member_info EXCEPT SELECT * FROM rejoined) y) AS missing;`;

const INFO_HEAD = ["member_id", "phone", "genre"];
const INFO_ROWS = [
  [1, "98200-11111", "fiction"],
  [1, "98200-11111", "tech"],
  [1, "98200-22222", "fiction"],
  [1, "98200-22222", "tech"],
  [2, "94440-33333", "fiction"],
];

function DecompositionBody() {
  return (
    <>
      <Scenario
        title="The exam paper's abstract relations"
        cast={[
          ["R(A, B, C, D, E)", <>with F = {fs("A → B, BC → E, ED → A")}: keys ACD, BCD, CDE, from <a href="#/dbms/fds-keys">Functional dependencies</a></>],
          ["F = {A → BC, B → C, AB → D}", "an FD set with repeats and a wasted attribute, to shrink to a minimal cover"],
          ["member_info", "a library table that is in BCNF and still repeats data: Aarav's 2 phones × 2 favourite genres"],
        ]}
      >
        <p>
          In <a href="#/dbms/normal-forms">Normal forms</a> you fixed the shop sheet by eye. GATE and university exams instead hand
          you letters, R(A, B, C, D, E) and a set of FDs, and ask you to run the algorithms by hand. This lesson works each one
          step by step on the same small relations, so you can see every move.
        </p>
        <p>
          You need two tools from earlier lessons: the <strong>closure</strong> X⁺ (everything X determines) and the{" "}
          <strong>candidate keys</strong> of a relation. Everything below is built from closures.
        </p>
      </Scenario>

      <h2>When do two FD sets say the same thing?</h2>
      <p>
        Two people can write the same business rules differently. F and G are <strong>equivalent</strong> (F ≡ G) when every FD
        in G follows from F, and every FD in F follows from G. "Follows from F" is the closure test you know: X → Y follows if Y ⊆
        X⁺, with X⁺ computed using F.
      </p>
      <p>
        Take F = {fs("A → B, B → C, C → A")} and G = {fs("A → BC, B → A, C → A")} on R(A, B, C). Check both directions:
      </p>
      <Stepper>
        <Step caption={<><b>Does F imply every FD of G?</b> For each FD of G, compute its left side's closure using F's FDs. All three pass.</>}>
          <Rows
            title="FDs of G, closures computed with F"
            head={["FD of G", "left side's closure under F", "follows?"]}
            rows={[
              ["A → BC", "A⁺ = A → B → C = ABC", "✓"],
              ["B → A", "B⁺ = B → C → A = ABC", "✓"],
              ["C → A", "C⁺ = C → A → B = ABC", "✓"],
            ]}
            hl={[1, 2, 3]}
          />
        </Step>
        <Step caption={<><b>Does G imply every FD of F?</b> Now the other way: closures computed with G's FDs. All three pass, so <b>F ≡ G</b>.</>}>
          <Rows
            title="FDs of F, closures computed with G"
            head={["FD of F", "left side's closure under G", "follows?"]}
            rows={[
              ["A → B", "A⁺ = A → BC = ABC", "✓"],
              ["B → C", "B⁺ = B → A → BC = ABC", "✓"],
              ["C → A", "C⁺ = C → A → BC = ABC", "✓"],
            ]}
            hl={[1, 2, 3]}
          />
        </Step>
        <Step caption={<><b>A pair that is not equivalent.</b> F = {fs("A → B, B → C")}, G = {fs("A → BC")}. G's one FD follows from F (A⁺ = ABC under F). But F's B → C does not follow from G: under G, B⁺ = B. One failure is enough: <b>not equivalent</b>.</>}>
          <Rows
            title="the failing check"
            head={["FD", "closure under the other set", "follows?"]}
            rows={[
              ["A → BC (in G)", "A⁺ under F = ABC", "✓"],
              ["A → B (in F)", "A⁺ under G = ABC", "✓"],
              ["B → C (in F)", "B⁺ under G = B", "✗"],
            ]}
            hl={[3]}
          />
        </Step>
      </Stepper>

      <h2>Minimal cover: the smallest equivalent set</h2>
      <p>
        A <strong>minimal cover</strong> of F is an FD set equivalent to F with nothing wasted. It is the first step of the 3NF
        algorithm, because fewer, smaller FDs give fewer, smaller tables. Three rules, applied in this order:
      </p>
      <Points>
        <li><strong>Split right sides</strong> so each FD has one attribute on the right: A → BC becomes A → B and A → C.</li>
        <li>
          <strong>Remove extraneous left-side attributes.</strong> In XZ → Y, the Z is extraneous if X alone already reaches Y:
          Y ⊆ X⁺, computed with the current FDs.
        </li>
        <li>
          <strong>Remove redundant FDs.</strong> X → Y is redundant if, after deleting it, X⁺ (computed with the remaining FDs)
          still contains Y.
        </li>
      </Points>
      <p>Run it on F = {fs("A → BC, B → C, AB → D")}, R(A, B, C, D):</p>
      <Stepper>
        <Step caption={<>Start: three FDs. One has two attributes on the right; one has two on the left.</>}>
          <Rows title="F" head={MC_HEAD} rows={[["A → BC", "given"], ["B → C", "given"], ["AB → D", "given"]]} />
        </Step>
        <Step caption={<><b>Rule 1, split right sides.</b> A → BC becomes A → B and A → C. Now four FDs, each with one attribute on the right.</>}>
          <Rows title="after rule 1" head={MC_HEAD} rows={[["A → B", "from A → BC"], ["A → C", "from A → BC"], ["B → C", "unchanged"], ["AB → D", "unchanged"]]} hl={[1, 2]} />
        </Step>
        <Step caption={<><b>Rule 2, left sides.</b> Only AB → D has two attributes on the left. Try dropping B: A⁺ = A → B → C, then AB → D fires: ABCD. It contains D, so B is extraneous and the FD becomes <b>A → D</b>. (Dropping A instead fails: B⁺ = BC, no D.)</>}>
          <Rows title="after rule 2" head={MC_HEAD} rows={[["A → B", ""], ["A → C", ""], ["B → C", ""], ["A → D", "was AB → D; B was extraneous"]]} hl={[4]} />
        </Step>
        <Step caption={<><b>Rule 3, redundant FDs.</b> Hide A → C and compute A⁺ with the other three: A → B, then B → C. C is still reached, so A → C is <b>redundant</b>: drop it.</>}>
          <Rows title="testing A → C" head={MC_HEAD} rows={[["A → B", ""], ["A → C", "hidden: A⁺ = ABCD without it, still has C → drop"], ["B → C", ""], ["A → D", ""]]} dim={[2]} />
        </Step>
        <Step caption={<>Test each remaining FD the same way. Without A → B: A⁺ = AD, no B, keep. Without B → C: B⁺ = B, keep. Without A → D: A⁺ = ABC, keep.</>}>
          <Rows title="the rest are needed" head={MC_HEAD} rows={[["A → B", "without it A⁺ = AD: needed"], ["B → C", "without it B⁺ = B: needed"], ["A → D", "without it A⁺ = ABC: needed"]]} hl={[1, 2, 3]} />
        </Step>
        <Step caption={<><b>Minimal cover: {fs("A → B, B → C, A → D")}.</b> For the 3NF tables, group by left side: (A, B, D) and (B, C). The key of R is A (A⁺ = ABCD), and table (A, B, D) contains it, so no extra key table is needed.</>}>
          <Rows title="3NF tables from the cover" head={["table", "from", "its key"]} rows={[["R1(A, B, D)", "A → B, A → D", "A"], ["R2(B, C)", "B → C", "B"]]} hl={[1, 2]} />
        </Step>
      </Stepper>
      <Callout kind="warn" title="Two traps">
        <p>
          Do rule 2 before rule 3: a shrunken left side can make another FD redundant. And a minimal cover need not be unique.
          With {fs("A → B, B → A, A → C, B → C")} you may drop A → C <em>or</em> B → C (not both); both answers are correct.
        </p>
      </Callout>

      <h2>BCNF decomposition, one split at a time</h2>
      <p>
        The algorithm: find an FD X → Y that breaks BCNF in some piece (X is not a super key of that piece). Replace the piece
        with two: <strong>X ∪ Y</strong>, and <strong>the piece minus (Y − X)</strong>. Repeat until every piece is in BCNF.
        Each split is lossless, because the shared columns are X, and X is the key of the first part.
      </p>
      <p>
        One new idea: the FDs that hold <em>inside a piece</em>. Compute closures with all of F, then keep only the piece's
        columns. For example, inside BCDE, DE⁺ = DEAB, so DE → B holds there even though F never says it directly (it comes
        through A).
      </p>
      <Stepper>
        <Step caption={<>Start: R(A, B, C, D, E), F = {fs("A → B, BC → E, ED → A")}, keys ACD, BCD, CDE. None of the three left sides is a super key, so all three FDs break BCNF.</>}>
          <Rows title="pieces" head={BCNF_HEAD} rows={[["ABCDE", "A → B, BC → E, ED → A", "ACD, BCD, CDE", "✗"]]} />
        </Step>
        <Step caption={<><b>Split on ED → A.</b> X ∪ Y = ADE. The rest is ABCDE minus A = BCDE. ADE is in BCNF (its only FD, ED → A, has its key on the left). BCDE is not: BC → E and DE → B hold inside it, and neither BC nor DE is a key of BCDE.</>}>
          <Rows title="pieces" head={BCNF_HEAD} rows={[["ADE", "ED → A", "DE", "✓"], ["BCDE", "BC → E, DE → B", "BCD, CDE", "✗"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>Split BCDE on BC → E.</b> X ∪ Y = BCE; the rest is BCDE minus E = BCD. BCE's FD has its key BC on the left. BCD has no non-trivial FD inside it at all. Both are BCNF.</>}>
          <Rows title="pieces" head={BCNF_HEAD} rows={[["ADE", "ED → A", "DE", "✓"], ["BCE", "BC → E", "BC", "✓"], ["BCD", "none", "BCD", "✓"]]} hl={[2, 3]} />
        </Step>
        <Step caption={<><b>Result: ADE, BCE, BCD.</b> Lossless, since each split was. But A → B is lost: A and B are never in the same piece, so no table can enforce it with a key. This is the price of BCNF from the normal-forms lesson.</>}>
          <Rows title="which FDs survive" head={["FD", "inside one piece?", "preserved?"]} rows={[["ED → A", "ADE", "✓"], ["BC → E", "BCE", "✓"], ["A → B", "no piece has both A and B", "✗"]]} hl={[3]} />
        </Step>
        <Step caption={<><b>The order of splits changes the answer.</b> Split on A → B first: AB + ACDE. Inside ACDE, AC → E (AC⁺ = ABCE) and DE → A hold; it needs one more split, and you choose which.</>}>
          <Rows
            title="three valid BCNF decompositions of the same R"
            head={["first split", "second split", "result", "FDs lost"]}
            rows={[
              ["ED → A", "BC → E (in BCDE)", "ADE, BCE, BCD", "A → B"],
              ["A → B", "DE → A (in ACDE)", "AB, ADE, CDE", "BC → E"],
              ["A → B", "AC → E (in ACDE)", "AB, ACE, ACD", "BC → E and ED → A"],
            ]}
            hl={[1, 2]}
          />
        </Step>
      </Stepper>
      <Flow
        caption={<>The first row of the table as a split tree. Each split puts X ∪ Y on the left and the rest on the right; the leaves are the final BCNF tables.</>}
        chart={`flowchart TD
  R["ABCDE<br/>keys ACD, BCD, CDE"] -- "split on ED → A" --> ADE["ADE ✓<br/>key DE"]
  R --> BCDE["BCDE ✗<br/>BC → E, DE → B"]
  BCDE -- "split on BC → E" --> BCE["BCE ✓<br/>key BC"]
  BCDE --> BCD["BCD ✓<br/>key BCD"]`}
      />
      <p>
        All three are correct BCNF decompositions; exams accept any of them unless they fix the order. The second and third rows
        lose different things, so if you must pick, pick the split that keeps the FDs you care about.
      </p>

      <h2>Testing dependency preservation</h2>
      <p>
        "Is X → Y preserved?" is easy when one piece holds all of X and Y. When none does, the FD may <em>still</em> be preserved,
        through a chain of FDs that each fit in one piece. The test grows a set called <code>result</code>, using one piece at a
        time:
      </p>
      <Points>
        <li>Start with result = X.</li>
        <li>For each piece Ri: compute (result ∩ Ri)⁺ with all of F, keep only Ri's columns, and add them to result.</li>
        <li>Repeat the pass until result stops growing. X → Y is preserved if Y ⊆ result.</li>
      </Points>
      <p>
        Try R(A, B, C), F = {fs("A → B, B → C, C → A")}, split into AB and BC. Is <strong>C → A</strong> preserved? No piece
        contains both C and A:
      </p>
      <Stepper>
        <Step caption={<>Start with result = {fs("C")}.</>}>
          <Rows title="testing C → A" head={DP_HEAD} rows={[["start", "", "", "C"]]} />
        </Step>
        <Step caption={<>Piece AB: result ∩ AB is empty, so nothing can be added.</>}>
          <Rows title="testing C → A" head={DP_HEAD} rows={[["start", "", "", "C"], ["1", "AB", "∅", "C"]]} hl={[2]} />
        </Step>
        <Step caption={<>Piece BC: result ∩ BC = C. C⁺ = CAB; keep BC's columns: BC. Add B.</>}>
          <Rows title="testing C → A" head={DP_HEAD} rows={[["start", "", "", "C"], ["1", "AB", "∅", "C"], ["2", "BC", "C⁺ = ABC → BC", "BC"]]} hl={[3]} />
        </Step>
        <Step caption={<>Second pass, piece AB: result ∩ AB = B. B⁺ = BCA; keep AB's columns: AB. Add A. A is now in result, so <b>C → A is preserved</b>: table BC enforces C → B, table AB enforces B → A.</>}>
          <Rows title="testing C → A" head={DP_HEAD} rows={[["start", "", "", "C"], ["1", "AB", "∅", "C"], ["2", "BC", "C⁺ = ABC → BC", "BC"], ["3", "AB", "B⁺ = ABC → AB", "ABC ✓"]]} hl={[4]} />
        </Step>
      </Stepper>
      <p>
        The same test on ADE, BCE, BCD for A → B: from ADE, A⁺ = AB keeps only A; BCE and BCD share nothing with {fs("A")}.
        Result stays {fs("A")}, so A → B is lost, as the table above said.
      </p>

      <h2>The chase: a lossless test for any number of pieces</h2>
      <p>
        The two-piece rule (the shared columns must be a key of one side) doesn't apply directly to three pieces. The{" "}
        <strong>chase</strong> does. Build a table with one row per piece and one column per attribute. Write{" "}
        <strong>a</strong> where the piece has that attribute and <strong>b</strong> (with the row number) where it doesn't.
        Then apply the FDs:
      </p>
      <Points>
        <li>If two rows agree on all of X's columns, make their Y columns equal. If either has an a, both become a.</li>
        <li>Keep going until nothing changes. The split is lossless if some row has become all a's.</li>
      </Points>
      <p>
        Test the second BCNF answer above: R(A, B, C, D, E), F = {fs("A → B, BC → E, ED → A")}, pieces AB, ADE, CDE.
      </p>
      <Stepper>
        <Step caption={<>The starting table. Row 1 is piece AB, so it has a under A and B and b₁ elsewhere; likewise rows 2 and 3.</>}>
          <Rows title="chase table" head={CHASE_HEAD} rows={[["1 (AB)", "a", "a", "b₁", "b₁", "b₁"], ["2 (ADE)", "a", "b₂", "b₂", "a", "a"], ["3 (CDE)", "b₃", "b₃", "a", "a", "a"]]} />
        </Step>
        <Step caption={<><b>ED → A.</b> Rows 2 and 3 agree on D and E (both a). So their A must match; row 2 has a, so row 3's A becomes a.</>}>
          <Rows title="chase table" head={CHASE_HEAD} rows={[["1 (AB)", "a", "a", "b₁", "b₁", "b₁"], ["2 (ADE)", "a", "b₂", "b₂", "a", "a"], ["3 (CDE)", "a", "b₃", "a", "a", "a"]]} hl={[3]} />
        </Step>
        <Step caption={<><b>A → B.</b> Now all three rows agree on A. Their B must match; row 1 has a, so rows 2 and 3 get a under B.</>}>
          <Rows title="chase table" head={CHASE_HEAD} rows={[["1 (AB)", "a", "a", "b₁", "b₁", "b₁"], ["2 (ADE)", "a", "a", "b₂", "a", "a"], ["3 (CDE)", "a", "a", "a", "a", "a"]]} hl={[2, 3]} />
        </Step>
        <Step caption={<>Row 3 is all a's: <b>lossless</b>. Read it as a proof: any row you rebuild by joining the three pieces must already have been in R. If no row ever fills up, the split is lossy.</>}>
          <Rows title="chase table (final)" head={CHASE_HEAD} rows={[["1 (AB)", "a", "a", "b₁", "b₁", "b₁"], ["2 (ADE)", "a", "a", "b₂", "a", "a"], ["3 (CDE)", "a", "a", "a", "a", "a"]]} hl={[3]} />
        </Step>
      </Stepper>
      <Callout kind="tip" title="Shortcut">
        <p>
          If the pieces came from two-way splits that each pass the two-piece rule (as every BCNF decomposition does), the result
          is lossless and you don't need the chase. Use the chase when an exam hands you pieces out of nowhere.
        </p>
      </Callout>

      <h2>4NF: when BCNF still repeats data</h2>
      <p>
        The library wants to store each member's phones and favourite genres. Someone puts both in one table. Aarav has 2 phones
        and likes 2 genres, so he needs 2 × 2 = 4 rows: every phone paired with every genre.
      </p>
      <Rows title="member_info" head={INFO_HEAD} rows={INFO_ROWS} hl={[1, 2, 3, 4]} note="Each of Aarav's phones is written twice, and each genre twice." />
      <p>
        There are no FDs here: member 1 has two phones, so member_id doesn't determine phone. The only key is all three columns,
        and with no FDs to break it, the table is in <strong>BCNF</strong>. Yet it repeats data. The rule it breaks is a{" "}
        <strong>multivalued dependency</strong> (MVD), written <code>member_id ↠ phone</code>: a member's set of phones does not
        depend on the genre in the row. Put another way, every phone of the member must appear with every genre of the member.
      </p>
      <p>
        Like FDs, some MVDs say nothing. An MVD X ↠ Y on a table R is <strong>trivial</strong> when <strong>Y ⊆ X</strong>, or
        when <strong>X ∪ Y = R</strong> (X and Y together are all the columns). On member_info, <code>member_id ↠ member_id</code>{" "}
        and <code>member_id ↠ phone, genre</code> are trivial: they hold in every table. <code>member_id ↠ phone</code> is not.
      </p>
      <p>Two rules that GATE questions lean on:</p>
      <Points>
        <li>
          <strong>Every FD is an MVD.</strong> If X → Y, then X ↠ Y: one value of Y is a (very small) set of values. The reverse is
          false: member_id ↠ phone holds, but member_id → phone doesn't (Aarav has two phones).
        </li>
        <li>
          <strong>Complementation.</strong> If X ↠ Y, then X ↠ R − X − Y. On member_info, R − member_id − phone = genre, so{" "}
          <code>member_id ↠ phone</code> gives <code>member_id ↠ genre</code> for free. MVDs come in pairs.
        </li>
      </Points>
      <Stepper code="mvd" after={<Code id="mvd" file="psql" code={MVD_SQL} output={` member_id |  genre
-----------+---------
         1 | fiction
         1 | tech
         2 | fiction
(3 rows)

 rejoined_rows | extra | missing
---------------+-------+---------
             5 |     0 |       0
(1 row)`} />}>
        <Step line="1-8" caption={<>The table and its 5 rows. The key is the whole row.</>}>
          <Rows title="member_info" head={INFO_HEAD} rows={INFO_ROWS} />
        </Step>
        <Step caption={<><b>The anomaly.</b> Aarav starts liking history. That is one fact, but it needs <b>two</b> rows, one per phone. Insert only one and the table now claims history goes with one phone and not the other, which means nothing.</>}>
          <Rows title="member_info after adding history" head={INFO_HEAD} rows={[...INFO_ROWS, [1, "98200-11111", "history"], [1, "98200-22222", "history"]]} hl={[6, 7]} />
        </Step>
        <Step line="11-12" caption={<><b>The 4NF split.</b> 4NF says: for every non-trivial MVD X ↠ Y, X must be a super key. member_id isn't, so split into (member_id, phone) and (member_id, genre). Each fact is now one row.</>}>
          <>
            <Rows title="member_phones4" head={["member_id", "phone"]} rows={[[1, "98200-11111"], [1, "98200-22222"], [2, "94440-33333"]]} />
            <Rows title="member_genres" head={["member_id", "genre"]} rows={[[1, "fiction"], [1, "tech"], [2, "fiction"]]} />
          </>
        </Step>
        <Step line="15-22" caption={<><b>Lossless.</b> Joining on member_id gives back all 5 rows, nothing extra. The MVD is exactly what makes this join safe: the shared column member_id multi-determines the rest of each side. (The library schema already did this: <code>member_phones</code> is its own table.)</>}>
          <Rows title="rejoined" head={["rejoined_rows", "extra", "missing"]} rows={[[5, 0, 0]]} />
        </Step>
      </Stepper>
      <Deep title="5NF, briefly">
        <p>
          <strong>5NF</strong> (project-join normal form) handles a table that can be rebuilt losslessly from three or more of
          its projections, but not from any two. Classic example: (supplier, part, project) under the rule "if a supplier
          supplies a part, and the supplier works on a project, and the project uses the part, then the supplier supplies that
          part to that project". Such cases are rare; for exams, know the definition and that every 5NF table is in 4NF.
        </p>
      </Deep>

      <h2>Problem set: equivalence and minimal covers</h2>
      <Exercise
        title="1. Equivalent or not?"
        solution={
          <>
            <p>
              <strong>Equivalent.</strong> G from F: A⁺ under F = A → C, AC → D = ACD ⊇ CD ✓. E⁺ under F = E → AD, E → H, A → C =
              ACDEH ⊇ AH ✓.
            </p>
            <p>
              F from G: A → C and AC → D: A⁺ under G = ACD ✓ (and AC⁺ ⊇ D). E → AD and E → H: E⁺ under G = E → AH, A → CD = ACDEH ✓.
            </p>
          </>
        }
      >
        <p>F = {fs("A → C, AC → D, E → AD, E → H")}, G = {fs("A → CD, E → AH")}. Is F ≡ G?</p>
      </Exercise>
      <Exercise
        title="2. Neither direction"
        solution={
          <p>
            <strong>Not equivalent, in either direction.</strong> C → A doesn't follow from F (C⁺ under F = BC), and C → B doesn't
            follow from G (C⁺ under G = AC). AB → C is in both, but that doesn't help.
          </p>
        }
      >
        <p>F = {fs("AB → C, C → B")}, G = {fs("AB → C, C → A")}. Does F cover G? Does G cover F?</p>
      </Exercise>
      <Exercise
        title="3. A duplicate in disguise"
        solution={
          <p>
            Split: A → B, A → C, B → C, A → B (a repeat, drop it), AB → C. In AB → C, A is extraneous (B⁺ = BC has C), so it
            becomes B → C, a repeat. A → C is redundant (A → B → C). Minimal cover: <strong>{fs("A → B, B → C")}</strong>.
          </p>
        }
      >
        <p>Find a minimal cover of F = {fs("A → BC, B → C, A → B, AB → C")}.</p>
      </Exercise>
      <Exercise
        title="4. Both halves extraneous"
        solution={
          <p>
            Split AB → CD into AB → C and AB → D. In AB → C, B is extraneous (A⁺ = AC) → A → C, a repeat. In AB → D, A is
            extraneous (B⁺ = BD) → B → D, a repeat. Minimal cover: <strong>{fs("A → C, B → D")}</strong>.
          </p>
        }
      >
        <p>Find a minimal cover of F = {fs("AB → CD, A → C, B → D")}.</p>
      </Exercise>
      <Exercise
        title="5. Nothing redundant, one shrink"
        solution={
          <p>
            AB → C: A⁺ = AB (A → B), and then AB → C fires, so A⁺ = ABC ∋ C: B is extraneous → A → C. Check rule 3: without A → B,
            A⁺ = AC, no B; without A → C, A⁺ = AB, no C; without C → A, C⁺ = C. All needed. Minimal cover:{" "}
            <strong>{fs("A → B, A → C, C → A")}</strong>.
          </p>
        }
      >
        <p>Find a minimal cover of F = {fs("A → B, AB → C, C → A")}.</p>
      </Exercise>
      <Exercise
        title="6. The one from problem 1"
        solution={
          <p>
            Split E → AD into E → A and E → D. AC → D: A⁺ = AC (A → C) then AC → D fires, so C is extraneous → A → D. Redundant: E
            → D (E → A → D). Minimal cover: <strong>{fs("A → C, A → D, E → A, E → H")}</strong>.
          </p>
        }
      >
        <p>Find a minimal cover of F = {fs("A → C, AC → D, E → AD, E → H")}.</p>
      </Exercise>
      <Exercise
        title="7. Five FDs"
        solution={
          <p>
            Split D → EF into D → E, D → F. A⁺ with the current FDs = A → D → EF, then AE → B gives B, B → C gives C: ABCDEF. So in
            AB → D, B is extraneous (→ A → D, a repeat), and in AE → B, E is extraneous (→ A → B). Nothing else is redundant.
            Minimal cover: <strong>{fs("A → B, A → D, B → C, D → E, D → F")}</strong>.
          </p>
        }
      >
        <p>Find a minimal cover of F = {fs("AB → D, B → C, AE → B, A → D, D → EF")}.</p>
      </Exercise>
      <Exercise
        title="8. More than one right answer"
        solution={
          <p>
            Nothing to split or shrink. A → C is redundant (A → B → C), and so is B → C (B → A → C), but once you drop one the
            other becomes needed. So both <strong>{fs("A → B, B → A, B → C")}</strong> and{" "}
            <strong>{fs("A → B, B → A, A → C")}</strong> are minimal covers.
          </p>
        }
      >
        <p>Find a minimal cover of F = {fs("A → B, B → A, A → C, B → C")}. Is it unique?</p>
      </Exercise>
      <Exercise
        title="9. A long left side"
        solution={
          <p>
            ABCD → E: B is extraneous (A → B), and then D (AC → D): it becomes AC → E. Now AC → D is redundant: AC → E → D. Minimal
            cover: <strong>{fs("AC → E, E → D, A → B")}</strong>.
          </p>
        }
      >
        <p>Find a minimal cover of F = {fs("ABCD → E, E → D, A → B, AC → D")}.</p>
      </Exercise>
      <Exercise
        title="10. Already minimal?"
        solution={
          <p>
            <strong>Yes, it is already minimal.</strong> Each right side is one attribute. No left attribute is extraneous: A⁺ =
            A, B⁺ = B, C⁺ = C. No FD is redundant: without AB → C, AB⁺ = AB; similarly for the other two.
          </p>
        }
      >
        <p>Is F = {fs("AB → C, AC → B, BC → A")} already a minimal cover?</p>
      </Exercise>
      <Exercise
        title="11. Then make the 3NF tables"
        solution={
          <p>
            Minimal cover: {fs("A → B, A → C, B → D, B → E, D → A")} (B → E because B⁺ = ABCDE; A → D is redundant via A → B →
            D). Tables by left side: (A, B, C), (B, D, E), (D, A). A is a key of R and (A, B, C) contains it. No table is inside
            another, so the answer is <strong>ABC, BDE, AD</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D, E), F = {fs("A → BCD, BC → DE, B → D, D → A")}. Find a minimal cover, then the 3NF synthesis tables.</p>
      </Exercise>

      <h2>Problem set: lossless and dependency-preserving?</h2>
      <p>For each split, answer both questions. Use the two-piece rule for two pieces and the chase for more.</p>
      <Exercise
        title="1. The basic case"
        solution={<p>Common attribute A, and A → B makes A the key of AB: <strong>lossless</strong>. A → B sits inside AB: <strong>preserved</strong>.</p>}
      >
        <p>R(A, B, C), F = {fs("A → B")}. Split into AB and AC.</p>
      </Exercise>
      <Exercise
        title="2. Preserved but lossy"
        solution={
          <p>
            AB ∩ CD is empty, so the join is a cross product: <strong>lossy</strong>. Both FDs fit in a piece: <strong>preserved</strong>.
            The two properties are independent.
          </p>
        }
      >
        <p>R(A, B, C, D), F = {fs("A → B, C → D")}. Split into AB and CD.</p>
      </Exercise>
      <Exercise
        title="3. Lossless but loses an FD"
        solution={
          <p>
            Common attribute C, and C → D makes C the key of CD: <strong>lossless</strong>. AB → C and C → D are preserved. D → A is{" "}
            <strong>lost</strong>: A and D never share a piece, and the test from D only reaches D⁺ ∩ CD = D.
          </p>
        }
      >
        <p>R(A, B, C, D), F = {fs("AB → C, C → D, D → A")}. Split into ABC and CD.</p>
      </Exercise>
      <Exercise
        title="4. The wrong shared column"
        solution={
          <p>
            Common attribute C, and C⁺ = C: a key of neither side, <strong>lossy</strong>. A → B is preserved (inside ABC); BC → E
            and ED → A are <strong>lost</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D, E), F = {fs("A → B, BC → E, ED → A")}. Split into ABC and CDE.</p>
      </Exercise>
      <Exercise
        title="5. Two FDs cross the split"
        solution={
          <p>
            Common attribute A, and A → BC makes A the key of ABC: <strong>lossless</strong>. A → BC and E → A are preserved. CD → E
            and B → D are <strong>lost</strong>: the test for B → D gives result B (B⁺ = BD keeps only B in ABC), and nothing in ADE.
          </p>
        }
      >
        <p>R(A, B, C, D, E), F = {fs("A → BC, CD → E, B → D, E → A")}. Split into ABC and ADE.</p>
      </Exercise>
      <Exercise
        title="6. Three pieces, chase it"
        solution={
          <>
            <p>
              Rows (columns A B C D): AB = a a b₁ b₁; AC = a b₂ a b₂; AD = a b₃ b₃ a. A → B: all rows share A, so B becomes a
              everywhere. B → C: all rows now share B, so C becomes a everywhere. Row 3 = a a a a: <strong>lossless</strong>.
            </p>
            <p>A → B is preserved (AB). B → C is <strong>lost</strong>: B and C never share a piece, and AB, AC, AD give no path from B to C.</p>
          </>
        }
      >
        <p>R(A, B, C, D), F = {fs("A → B, B → C")}. Split into AB, AC and AD.</p>
      </Exercise>
      <Exercise
        title="7. Three pieces again"
        solution={
          <p>
            Rows (A B C D E): AB = a a b₁ b₁ b₁; CD = b₂ b₂ a a b₂; ACE = a b₃ a b₃ a. A → B: rows 1 and 3 share A, so row 3's B =
            a. C → D: rows 2 and 3 share C, so row 3's D = a. Row 3 = a a a a a: <strong>lossless</strong>. Both FDs fit in a
            piece: <strong>preserved</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D, E), F = {fs("A → B, C → D")}. Split into AB, CD and ACE.</p>
      </Exercise>
      <Exercise
        title="8. Swap one piece"
        solution={
          <p>
            Rows: AB = a a b₁ b₁ b₁; CD = b₂ b₂ a a b₂; BDE = b₃ a b₃ a a. A → B needs two rows equal on A: rows have a, b₂, b₃,
            no match. C → D: rows have b₁, a, b₃, no match. Nothing changes and no row is all a: <strong>lossy</strong>. Both FDs
            are preserved.
          </p>
        }
      >
        <p>R(A, B, C, D, E), F = {fs("A → B, C → D")}. Split into AB, CD and BDE.</p>
      </Exercise>
      <Exercise
        title="9. Four pieces"
        solution={
          <p>
            Rows (A B C D E): AD = a b₁ b₁ a b₁; BE = b₂ a b₂ b₂ a; CDE = b₃ b₃ a a a; AB = a a b₄ b₄ b₄. A → D: rows 1 and 4 share
            A, so row 4's D = a. B → E: rows 2 and 4 share B, so row 4's E = a. DE → C: rows 3 and 4 now share D and E, so row 4's
            C = a. Row 4 = a a a a a: <strong>lossless</strong>. Each FD fits in one piece: <strong>preserved</strong>.
          </p>
        }
      >
        <p>R(A, B, C, D, E), F = {fs("A → D, B → E, DE → C")}. Split into AD, BE, CDE and AB.</p>
      </Exercise>
      <Exercise
        title="10. A chain of three"
        solution={
          <p>
            ABC + CD + DE: C → D links the first two (C is the key of CD), D → E links the next (D is the key of DE). Built from
            lossless two-way splits: <strong>lossless</strong>. Each FD sits in one piece: <strong>preserved</strong>. This one is
            also the 3NF synthesis result for that F.
          </p>
        }
      >
        <p>R(A, B, C, D, E), F = {fs("AB → C, C → D, D → E")}. Split into ABC, CD and DE.</p>
      </Exercise>
      <Exercise
        title="11. Spot the MVD"
        solution={
          <p>
            course ↠ teacher (and course ↠ book): any teacher of a course uses every book of that course, so each teacher is
            repeated once per book. Key = all three columns, no FDs, so BCNF but <strong>not 4NF</strong>. Split into{" "}
            <strong>(course, teacher)</strong> and <strong>(course, book)</strong>; the join on course is lossless.
          </p>
        }
      >
        <p>
          <code>course_info(course, teacher, book)</code>: a course can have several teachers and several textbooks, and every
          teacher of a course uses all of its textbooks. What is the highest normal form, and how do you fix it?
        </p>
      </Exercise>
      <Exercise
        title="12. GATE-style MCQ: what follows from an MVD?"
        hint="Use the two rules: every FD is an MVD (not the other way round), and complementation."
        solution={
          <>
            <p>
              (i) <strong>(b)</strong>. Complementation: R − A − B = C, so A ↠ C. (a) and (d) are wrong because an MVD does not give
              an FD: A can have several B values. (c) has nothing to do with A ↠ B.
            </p>
            <p>
              (ii) <strong>BCNF yes, 4NF no.</strong> With no non-trivial FDs, nothing can break BCNF. But A ↠ B is non-trivial (B
              ⊄ A, and A ∪ B = AB ≠ ABC) and A is not a super key, so 4NF fails. Split into AB and AC.
            </p>
          </>
        }
      >
        <p>R(A, B, C) satisfies the MVD A ↠ B.</p>
        <Points>
          <li>(i) Which of these must also hold? (a) A → B &nbsp; (b) A ↠ C &nbsp; (c) B ↠ C &nbsp; (d) A → C</li>
          <li>(ii) R has no non-trivial FDs, so its only key is ABC. Is R in BCNF? In 4NF?</li>
        </Points>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="mid" q="What is a minimal cover, and why does the 3NF algorithm need it?">
        <p>
          An FD set equivalent to F with single-attribute right sides, no extraneous left-side attributes and no redundant FDs.
          The 3NF synthesis makes one table per left side, so a bloated F makes extra or overlapping tables. Example: {fs("A → BC, B → C, AB → D")}{" "}
          shrinks to {fs("A → B, B → C, A → D")}, giving tables (A, B, D) and (B, C).
        </p>
      </QA>
      <QA level="mid" q="Is BCNF decomposition unique?">
        <p>
          No. It depends on which violating FD you split on first. R(A, B, C, D, E) with {fs("A → B, BC → E, ED → A")} gives ADE, BCE,
          BCD (loses A → B), or AB, ADE, CDE (loses BC → E), or AB, ACE, ACD (loses two). All are lossless; they differ in which FDs
          survive.
        </p>
      </QA>
      <QA level="adv" q="A table is in BCNF but still has redundancy. How?">
        <p>
          Through a multivalued dependency. member_info(member_id, phone, genre) has no FDs, so it is in BCNF, but each phone is
          stored once per genre. 4NF requires every non-trivial MVD's left side to be a super key; splitting into (member_id,
          phone) and (member_id, genre) fixes it, and the join back is lossless.
        </p>
      </QA>

      <Callout kind="do" title="Practice (about 3 hours)">
        <p>
          The two problem sets above, on paper. Check minimal covers and keys with your <code>Keys.java</code> from{" "}
          <a href="#/dbms/fds-keys">Functional dependencies</a>. A day later, redo the BCNF stepper's R from a blank page, in
          all three split orders.
        </p>
        <p>
          Optional extras: Gate Smashers DBMS (Hindi), by title: minimal cover, equivalence of FDs, lossless join decomposition,
          dependency preserving decomposition. GateOverflow's past questions on the same topics.
        </p>
      </Callout>

      <Recap
        items={[
          <>F ≡ G: every FD of each set follows from the other, checked with closures.</>,
          <>Minimal cover: split right sides, shrink left sides, drop redundant FDs, in that order. It may not be unique.</>,
          <>BCNF split on X → Y: pieces X ∪ Y and R − (Y − X). Always lossless; the result depends on the order and may lose FDs.</>,
          <>Preservation test: grow result with (result ∩ Ri)⁺ ∩ Ri over the pieces. An FD can be preserved through a chain.</>,
          <>Chase: one row per piece, a's and b's, apply FDs; lossless iff a row becomes all a's.</>,
          <>4NF: no non-trivial MVD X ↠ Y unless X is a super key. Split independent lists into their own tables.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can check whether two FD sets are equivalent with closures, in both directions.</>,
          <>You can compute a minimal cover step by step and turn it into 3NF tables.</>,
          <>You can split R(A, B, C, D, E) with {fs("A → B, BC → E, ED → A")} into BCNF in two different orders and say which FDs each loses.</>,
          <>You can run the dependency-preservation test and the chase on a 3-piece decomposition.</>,
          <>You can spot a multivalued dependency and decompose the table into 4NF.</>,
        ]}
      />
    </>
  );
}

export const DBMS_MODELING: CoreLesson[] = [
  {
    id: "er-model",
    title: "ER model and keys",
    module: "DB-1 · Modeling & normalization",
    step: "DB-1",
    tier: 1,
    lede: "Why databases exist, the three levels of a schema, and how to draw entities, relationships and keys before you write a single table.",
    Body: ErModelBody,
  },
  {
    id: "er-to-tables",
    title: "From ER diagram to tables",
    module: "DB-1 · Modeling & normalization",
    step: "DB-1",
    tier: 1,
    lede: "Apply the mapping rules (junction tables, weak entities, multivalued attributes), build the library in Postgres and let foreign keys guard it.",
    Body: ErToTablesBody,
  },
  {
    id: "fds-keys",
    title: "Functional dependencies and candidate keys",
    module: "DB-1 · Modeling & normalization",
    step: "DB-1",
    tier: 1,
    lede: "See why a flat sheet breaks, write its rules as functional dependencies, compute closures and find every candidate key.",
    Body: FdsKeysBody,
  },
  {
    id: "normal-forms",
    title: "Normal forms and decomposition",
    module: "DB-1 · Modeling & normalization",
    step: "DB-1",
    tier: 1,
    lede: "Climb 1NF → BCNF on a real sheet, prove the split is lossless in Postgres, and know when BCNF or denormalization costs too much.",
    Body: NormalFormsBody,
  },
  {
    id: "decomposition",
    title: "Decomposition algorithms",
    module: "DB-1 · Modeling & normalization",
    step: "DB-1",
    tier: 1,
    lede: "The GATE algorithms by hand: FD-set equivalence, minimal cover, BCNF splits, the dependency-preservation test, the chase, and 4NF.",
    Body: DecompositionBody,
  },
];
