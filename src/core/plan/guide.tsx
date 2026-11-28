import type { ReactNode } from "react";
import { Callout, Points, Table } from "../../oop/kit";
import type { SkillId } from "./data";

// The two reading views of the Study plan page: how to study, and the final
// revision days before an interview.

export function HowBody() {
  return (
    <>
      <h2>Rules that make this work</h2>
      <Points>
        <li>
          <strong>Never skip a "Done when".</strong> Every lesson ends with a checklist; a lesson is done (green dot) only when every
          item is ticked, or, when your plan says <em>Essentials only</em>, when you tick "I've done the essentials". Behind
          schedule? Use "Start again from this week" on the Study plan; don't skip the checks.
        </li>
        <li>
          <strong>One cheat sheet per lesson.</strong> One page in your own words. Those pages are your revision kit.
        </li>
        <li>
          <strong>Answer in four layers:</strong> definition → mechanism → trade-off → real-system example. "ACID means…" is a
          definition; "Postgres makes a commit durable by fsyncing the WAL before COMMIT returns" is what product companies want.
        </li>
        <li>
          <strong>Run everything.</strong> Every SQL query in your local PostgreSQL, every C program in your Ubuntu VM, every Java
          program on your laptop. Predict the output first.
        </li>
        <li>
          <strong>Keep each lab and project in a Git repo with a test.</strong> One small repository per project (seat booking, the
          job queue, the servers), with at least one test that proves it works and a short README. You can show it in an interview.
        </li>
        <li>
          <strong>Keep DSA warm.</strong> Clear <a href="#/tracker">Reviews due</a> every week and do the{" "}
          <a href="#/sweep">Weekly sweep</a>. Spaced re-solving is what makes a pattern stick.
        </li>
        <li>
          <strong>Switching plans never loses ticks.</strong> Lessons you finished that your new plan skips still count, shown as
          "+N extra". A lesson you finished as essentials that your new plan asks for in full shows as "essentials done, finish
          the rest".
        </li>
        <li>
          <strong>Your progress is backed up.</strong> Course ticks, your plan and DSA progress go into backups and sync to your other
          devices when sync is on.
        </li>
      </Points>

      <h2>One-time setup</h2>
      <Table
        head={["Tool", "Why", "Where it's set up"]}
        rows={[
          ["PostgreSQL + psql (+ DBeaver)", "Every SQL and DBMS example", <a href="#/sql/select">SQL lesson 1</a>],
          ["MySQL 8 in Docker (later)", "LeetCode defaults to MySQL; the InnoDB locking lab", <a href="#/dbms/isolation">DBMS: isolation</a>],
          ["Linux (a VM on Mac, WSL2 on Windows)", "gcc, gdb, valgrind and strace for the OS labs", <a href="#/os/setup">OS: setup</a>],
          ["JDK (you have it)", "OOP, Java concurrency, the booking project and capstones", <a href="#/oop-java">OOP in Java</a>],
        ]}
      />
      <Callout kind="tip" title="One schema per course">
        <p>
          Lessons in different courses reuse table names (<code>users</code>, <code>orders</code>, <code>posts</code>…). Give each
          course its own schema so their setup scripts never clash: run <code>CREATE SCHEMA sql_course;</code> once, then start
          every SQL session with <code>SET search_path TO sql_course;</code> (likewise <code>dbms_course</code>). Lessons that say
          "run this in its own schema" (the design drills, for example) mean one more level of the same idea.
        </p>
      </Callout>

      <h2>Not covered here</h2>
      <Points>
        <li>
          <strong>Computer Networks.</strong> Not taught in this app. Many technical rounds ask about it next to OS, DBMS and OOP;
          the usual topics are OSI and TCP/IP layers, TCP vs UDP, the three-way handshake, HTTP vs HTTPS, DNS, and "what happens
          when you type a URL". <a href="#/plan/last-2-weeks">Final revision</a> lists it as an optional row.
        </li>
        <li>
          <strong>Low-level design (machine coding) and system design.</strong> Not taught in this app.
        </li>
        <li>Aptitude tests, your resume and your projects.</li>
        <li>
          Java multithreading questions are taught in the OS course (<a href="#/os/java-threads">Java threads</a>,{" "}
          <a href="#/os/java-patterns">Java patterns</a>), so an OOP-only plan misses them.
        </li>
      </Points>

      <Callout kind="modern" title="Where the content comes from">
        <p>
          Built from resources two review councils validated: SQLBolt, pgexercises, DataLemur's SQL tutorial, Darshil Parmar's 12
          SQL patterns, LeetCode SQL 50, <em>Use The Index, Luke</em>, Gate Smashers (DBMS, OS), the PostgreSQL docs, CMU 15-445,{" "}
          <em>Designing Data-Intensive Applications</em>, <em>OSTEP</em>, Mythili Vutukuru's IIT Bombay course and the Oracle Java
          concurrency tutorial; the OOP course names its own sources on its first page. The lessons explain everything themselves;
          the sources are named only as practice.
        </p>
      </Callout>
    </>
  );
}

interface Step {
  skill: SkillId;
  days: number; // 0: every day
  focus: ReactNode;
  what: string;
}

const STEPS: Step[] = [
  { skill: "dsa", days: 0, focus: <a href="#/tracker">DSA</a>, what: "Clear Reviews due on the Tracker, then one timed 45-minute mock (2 mediums). Redo every problem you missed the next day." },
  { skill: "dbms", days: 4, focus: <a href="#/dbms/dbms-revision">DBMS</a>, what: "Every must-answer question aloud; re-run the isolation and EXPLAIN labs once; 2 timed design drills; the Part D GATE numericals (if you sit GATE or a written test)." },
  { skill: "os", days: 4, focus: <a href="#/os/os-revision">OS</a>, what: "Every must-answer question aloud; the 45-minute timed mock; the fork drill; producer-consumer and the deadlock fix in Java from memory." },
  { skill: "sql", days: 3, focus: <a href="#/sql/sql-revision">SQL</a>, what: "18 redo problems (R1–R18, mediums ≤ 15 min); 3 paper sets of 5 problems in 45 min." },
  { skill: "oop", days: 1, focus: <a href="#/oop-java/checklist">OOP</a>, what: "The Mastery checklist cold, then 10 traps and 10 of the interview questions aloud." },
];

const COURSE_NAMES: Partial<Record<SkillId, string>> = { oop: "OOP", sql: "SQL", dbms: "DBMS", os: "OS" };

/** The final revision days, cut down to the skills you follow. */
export function LastBody({ skills }: { skills: SkillId[] }) {
  const rows: ReactNode[][] = [];
  let day = 1;
  for (const s of STEPS) {
    if (!skills.includes(s.skill)) continue;
    if (!s.days) {
      rows.push(["Every day", s.focus, s.what]);
      continue;
    }
    rows.push([s.days === 1 ? `${day}` : `${day}–${day + s.days - 1}`, s.focus, s.what]);
    day += s.days;
  }
  const courses = skills.map((s) => COURSE_NAMES[s]).filter(Boolean);
  if (courses.length) {
    rows.push([
      `${day}`,
      "Mocks",
      `Two 45-minute mocks with a friend, ${courses.length === 1 ? "on" : "split between"} ${courses.join(", ")}. The friend asks "and then what?" twice per question.`,
    ]);
    day++;
  }
  rows.push([`${day}`, "Rest", "Read your cheat sheets only, and sleep early."]);
  rows.push([
    "Optional",
    "Computer Networks (not covered here)",
    "If your rounds ask it: OSI vs TCP/IP, TCP vs UDP, the handshake, HTTP/HTTPS, DNS, what happens when you type a URL.",
  ]);
  const kits = (["sql", "dbms", "os"] as const).filter((s) => skills.includes(s));
  return (
    <>
      <p>
        The last days before interviews, for the skills you follow. Every plan has them: in the 1-, 3- and 6-month plans they are the last weeks, and in the 12-month plan they are the Interview-ready checkpoint (weeks 31–36), not the end. The table below takes about two weeks; in the 1-month plan, fit it into week 4 by halving each row.
        {kits.length > 0 && (
          <>
            {" "}
            Each course's revision lesson holds its must-answer questions with model answers:{" "}
            {kits.map((s, i) => (
              <span key={s}>
                {i > 0 && ", "}
                <a href={`#/${s}/${s}-revision`}>{COURSE_NAMES[s]}</a>
              </span>
            ))}
            .
          </>
        )}{" "}
        With fewer skills the list is shorter; spend the spare days on DSA mocks or on your weakest skill.
      </p>
      <Table head={["Days", "Focus", "What exactly"]} rows={rows} />
      <h2>How to self-test</h2>
      <Points>
        <li>Answer each question aloud in 2 minutes: why → how → trade-off. Record yourself and listen once.</li>
        <li>Mark every question red / yellow / green. Redo the reds after 3 days and again after a week (1-month plan: the next day and 3 days later).</li>
        <li>If you can't draw it (B+ tree split, page-fault path, two-session anomaly), you don't know it yet.</li>
      </Points>
    </>
  );
}
