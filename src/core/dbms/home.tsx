import { Callout, Code, OSTabs, Points } from "../../oop/kit";
import { CourseMap } from "../kit";
import type { CoreLesson } from "../types";

function HomeBody() {
  return (
    <>
      <p>
        Tier 1 makes you strong enough to design tables, read query plans, choose isolation levels and answer every DBMS
        interview question with mechanism, not just definitions. Tier 2 opens the engine: storage, buffer pool, query optimizer,
        MVCC, write-ahead logging and recovery, then replication and sharding. It follows the DBMS track of the roadmap: Gate
        Smashers for theory, <em>Use The Index, Luke</em> for indexing, the PostgreSQL docs for transactions, CMU 15-445 for
        internals and <em>Designing Data-Intensive Applications</em> for distributed data.
      </p>
      <h2>How every lesson works</h2>
      <Points>
        <li>
          <strong>One running example.</strong> Each lesson opens with a scenario and uses the same names in the story, the
          diagrams, the code and the result tables, so you never have to translate between them.
        </li>
        <li>
          <strong>Diagrams use that same example.</strong> Flow diagrams and steppers walk the exact rows, processes or pages from
          the scenario. Steppers move with Next/Back or the arrow keys.
        </li>
        <li>
          <strong>Every output is real.</strong> SQL, EXPLAIN plans and two-session isolation demos were run on PostgreSQL 18 (and MySQL 8 where marked); Java snippets were compiled and run. Plan costs and timings vary by machine; the shape of the plan is what matters.
        </li>
        <li>
          <strong>Predict first.</strong> Red trap cards and interview questions hide their answers. Guess, then reveal.
        </li>
        <li>
          <strong>Finish with "Done when".</strong> Each lesson ends with a checklist. Tick every item before moving on; a lesson
          counts as complete (green dot) when all its items are ticked. If your study plan marks the lesson{" "}
          <em>Essentials only</em>, ticking <em>I've done the essentials</em> also turns it green.
        </li>
        <li>
          <strong>Short on time?</strong> Pick a timeline on the <a href="#/plan">Study plan</a> page. Every lesson then says{" "}
          <em>Do fully</em>, <em>Essentials only</em> (with exactly what to do) or <em>Skip for now</em>; skipped lessons are
          faded and the pager jumps over them.
        </li>
      </Points>

      <h2>Set up your lab once</h2>
      <p>
        Most lessons have SQL you run yourself. You need PostgreSQL (version 16 or newer works; the outputs here are from 18)
        and <code>psql</code>, its command-line client. Pick your system:
      </p>
      <OSTabs
        title="Install PostgreSQL"
        mac={
          <>
            <p>
              <strong>Easiest: Postgres.app.</strong> Download it from <a href="https://postgresapp.com">postgresapp.com</a>,
              drag it to Applications, open it and click <em>Initialize</em>. Then follow its page "Configure your $PATH" so the{" "}
              <code>psql</code> command works in Terminal.
            </p>
            <p>
              <strong>Or Homebrew:</strong> <code>brew install postgresql@18</code>, then{" "}
              <code>brew services start postgresql@18</code>. Brew prints one line to add its <code>bin</code> folder to your
              PATH; run it.
            </p>
            <p>
              Check: <code>psql -d postgres</code> opens a prompt ending in <code>=#</code>. Type <code>\q</code> to leave.
            </p>
          </>
        }
        windows={
          <>
            <p>
              Download the <strong>EDB installer</strong> from{" "}
              <a href="https://www.postgresql.org/download/windows/">postgresql.org/download/windows</a> and run it. Keep the
              default components (Server, Command Line Tools). It asks you to set a password for the <code>postgres</code> user:
              pick one and remember it. Skip Stack Builder at the end.
            </p>
            <p>
              Open <strong>SQL Shell (psql)</strong> from the Start menu, press Enter to accept each default, then type the
              password. A prompt ending in <code>=#</code> means it works. Type <code>\q</code> to leave.
            </p>
          </>
        }
        linux={
          <>
            <p>
              On Ubuntu or Debian: <code>sudo apt update && sudo apt install postgresql</code>. This gives your release's
              version (16 on Ubuntu 24.04), which is fine. For 18, first add the official repository with{" "}
              <code>sudo apt install postgresql-common && sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh</code>,
              then <code>sudo apt install postgresql-18</code>.
            </p>
            <p>
              Open a prompt as the built-in admin user: <code>sudo -u postgres psql</code>. A prompt ending in <code>=#</code>{" "}
              means it works. Type <code>\q</code> to leave.
            </p>
          </>
        }
      />
      <p>
        Keep every lab in a <strong>scratch schema</strong>. A schema is a named folder of tables inside a database; when you
        are done you delete the folder and everything in it goes too.
      </p>
      <Code
        id="lab"
        file="psql"
        code={`CREATE SCHEMA lab;           -- your scratch folder
SET search_path TO lab;      -- new tables now go into lab
-- ... run the lesson's SQL here ...
DROP SCHEMA lab CASCADE;     -- when you are finished: deletes every table in it`}
        note={<>Run <code>SET search_path TO lab;</code> again each time you open a new <code>psql</code> session.</>}
      />

      <h2>The roadmap</h2>
      <CourseMap />

      <Callout kind="tip" title="Order">
        <p>
          Go top to bottom. The <a href="#/plan">Study plan</a> shows how this course fits with DSA, OOP and the other
          courses, week by week.
        </p>
      </Callout>
    </>
  );
}

export const DBMS_HOME: CoreLesson[] = [
  {
    id: "home",
    title: "Overview",
    module: "Start here",
    tier: "start",
    heading: <>Database systems, <span style={{ color: "var(--o-accent)" }}>how a database really works inside</span></>,
    lede: 'Design schemas, make queries fast with indexes, keep data correct under concurrency, and understand the engine underneath, the way you understand how OOP is built.',
    Body: HomeBody,
  },
];
