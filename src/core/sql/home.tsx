import { Callout, Points } from "../../oop/kit";
import { CourseMap } from "../kit";
import type { CoreLesson } from "../types";

function HomeBody() {
  return (
    <>
      <p>
        This course takes you from zero to solving LeetCode-hard SQL by pattern, then to writing SQL a senior engineer would approve
        in code review. It follows the SQL track of the roadmap: SQLBolt and pgexercises for the basics, DataLemur's tutorial
        for window functions, Darshil Parmar's 12 patterns and Olga Braginskaya's pattern write-ups for the pattern catalog,
        LeetCode SQL 50 for practice, and Bill Karwin's <em>SQL Antipatterns</em> for design. Everything you need is on these
        pages; the sources are only for extra practice.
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
          <strong>Every output is real.</strong> Every query was run on PostgreSQL 18 against the course dataset; the result tables are the real output. Paste the dataset into <code>psql</code> once (lesson 1) and re-run anything.
        </li>
        <li>
          <strong>Predict first.</strong> Red trap cards and interview questions hide their answers. Guess, then reveal.
        </li>
        <li>
          <strong>Finish with "Done when".</strong> Each lesson ends with a checklist. Tick every item before moving on; a lesson
          counts as complete (green dot) when all its items are ticked. When your study plan marks a lesson{" "}
          <em>Essentials only</em>, ticking "I've done the essentials" on that lesson also turns it green.
        </li>
        <li>
          <strong>Short on time?</strong> Pick a timeline on the <a href="#/plan">Study plan</a> page. Every lesson then says{" "}
          <em>Do fully</em>, <em>Essentials only</em> (with exactly what to do) or <em>Skip for now</em>; skipped lessons are
          faded and the pager jumps over them.
        </li>
      </Points>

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

export const SQL_HOME: CoreLesson[] = [
  {
    id: "home",
    title: "Overview",
    module: "Start here",
    tier: "start",
    heading: <>SQL, <span style={{ color: "var(--o-accent)" }}>from your first SELECT to the 15 interview patterns</span></>,
    lede: 'Read, filter, join, group, window and pattern-match data, on one small company database you can run yourself in PostgreSQL.',
    Body: HomeBody,
  },
];
