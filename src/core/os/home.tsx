import { Callout, Points } from "../../oop/kit";
import { CourseMap } from "../kit";
import type { CoreLesson } from "../types";

function HomeBody() {
  return (
    <>
      <p>
        Tier 1 covers every OS topic interviews ask, with the numericals, plus the hands-on understanding a backend engineer needs:
        why <code>fork</code> is cheap, what a page fault costs, why a condition variable needs a <code>while</code>, what{" "}
        <code>fsync</code> really guarantees. Tier 2 goes into Linux for backend work. It follows the OS track of the roadmap:{" "}
        <em>OSTEP</em> (Operating Systems: Three Easy Pieces) as the spine, Mythili Vutukuru's IIT Bombay lectures and labs, Gate
        Smashers for numericals, and the Oracle Java concurrency tutorial.
      </p>
      <Callout kind="tip" title="Any laptop works">
        <p>
          The labs need Linux tools. The <a href="#/os/setup">setup lesson</a> has step-by-step instructions for all three systems:
          Windows (through WSL2, a real Linux inside Windows), Linux, and macOS. You don't need a Mac.
        </p>
      </Callout>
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
          <strong>Every output is real.</strong> C and Java programs were compiled and run; where a program needs Linux (strace, /proc, epoll), the output is from Linux and marked so. Your PIDs, addresses and timings will differ.
        </li>
        <li>
          <strong>Predict first.</strong> Red trap cards and interview questions hide their answers. Guess, then reveal.
        </li>
        <li>
          <strong>Finish with "Done when".</strong> Each lesson ends with a checklist. Tick every item before moving on; a lesson
          counts as complete (green dot) when all its items are ticked. If your study plan marks the lesson <em>Essentials only</em>,
          ticking "I've done the essentials" also turns it green.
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

export const OS_HOME: CoreLesson[] = [
  {
    id: "home",
    title: "Overview",
    module: "Start here",
    tier: "start",
    heading: <>Operating systems, <span style={{ color: "var(--o-accent)" }}>what the kernel does under your program</span></>,
    lede: 'Processes, scheduling, memory, concurrency, files and I/O, explained with small programs you can run, then connected to the Java and backend code you write every day.',
    Body: HomeBody,
  },
];
