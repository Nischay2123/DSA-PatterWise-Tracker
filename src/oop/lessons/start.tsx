import { Box, Callout, Code, Figure, OSTabs, Points, Recap, Svg, T, type Lesson, type Tone } from "../kit";
import { LESSONS } from "./index";
import { TRAP_COUNT } from "./interview";

// Card copy per module, keyed by the part of the module name before " · ".
// Modules not listed fall back to their own name and lesson titles.
const MODULE_INFO: Record<string, { t: string; d: string }> = {
  "OOP 1": {
    t: "Classes, Objects & Constructors",
    d: "Why classes exist, what new really does, stack vs heap, this, wrappers, final, garbage collection, the String pool and StringBuilder.",
  },
  "OOP 2": {
    t: "Packages, Static & Singleton",
    d: "Packages and imports, everything about static, inner classes, Singleton, how println prints an object.",
  },
  "OOP 3": {
    t: "The Four Pillars",
    d: "Inheritance, the parent-reference rule, super, constructor order, polymorphism, encapsulation vs abstraction.",
  },
  "OOP 4": {
    t: "Access Control & the Object Class",
    d: "The modifier table, the protected trap, == vs equals, hashCode, getClass.",
  },
  "OOP 5": {
    t: "Abstract Classes & Interfaces",
    d: "Abstract rules, interfaces (default, static, private), the diamond problem, composition over inheritance.",
  },
  "OOP 6": {
    t: "Generics, Lambdas, Exceptions, Cloning",
    d: "A custom ArrayList, wildcards, Comparable, lambdas, exception handling, shallow vs deep copy.",
  },
  "OOP 7": {
    t: "Collections & Enums",
    d: "Lists, sets and maps, how HashMap works inside, enums as real classes.",
  },
  "Modern Java": {
    t: "Records, Sealed, SOLID & Patterns",
    d: "Java 16–21 features and the design habits interviewers look for.",
  },
  Interview: {
    t: "Traps, Q&A, Checklist",
    d: `${TRAP_COUNT} predict-the-output traps, interview questions with model answers, a rapid-fire round, and a self-check.`,
  },
};

function modules() {
  const m = new Map<string, Lesson[]>();
  for (const l of LESSONS) if (l.id !== "home") m.set(l.module, [...(m.get(l.module) ?? []), l]);
  return [...m];
}

function HomeStats() {
  return (
    <>
      <span>
        <b>{LESSONS.length}</b> lessons
      </span>
      <span>
        <b>{modules().length}</b> modules
      </span>
      <span>
        <b>Every output</b> compiled and run
      </span>
    </>
  );
}

function Roadmap() {
  return (
    <div className="grid">
      {modules().map(([mod, ls]) => {
        const k = mod.split(" · ")[0];
        const info = MODULE_INFO[k];
        return (
          <a key={mod} className="mod-card" href={`#/oop-java/${ls[0].id}`}>
            <div className="k">
              {k} · {ls.length} {ls.length === 1 ? "lesson" : "lessons"}
            </div>
            <div className="t">{info?.t ?? mod.split(" · ").slice(1).join(" · ")}</div>
            <div className="d">{info?.d ?? ls.map((l) => l.title).join(", ")}</div>
          </a>
        );
      })}
    </div>
  );
}

const PILLARS: { tone: Tone; title: string; what: [string, string]; how: [string, string]; tag: string; href: string }[] = [
  { tone: "accent", title: "Encapsulation", what: ["Bundle data + methods,", "guard the data"], how: ["private fields", "+ controlled methods"], tag: "HOW IT'S BUILT", href: "encap-abs" },
  { tone: "green", title: "Inheritance", what: ["Child reuses the", "parent's members"], how: ["class Dog", "extends Animal"], tag: "IS-A", href: "inheritance" },
  { tone: "amber", title: "Polymorphism", what: ["One call, many", "behaviours"], how: ["overloading", "+ overriding"], tag: "MANY FORMS", href: "polymorphism" },
  { tone: "blue", title: "Abstraction", what: ["Show what,", "hide how"], how: ["abstract class", "+ interface"], tag: "WHAT IT DOES", href: "encap-abs" },
];

function HomeBody() {
  return (
    <>
      <p className="lede">
        Every Java example has been compiled and run. The outputs you see are the real outputs, and every compiler error is the
        real message.
      </p>

      <h2>Set up Java first</h2>
      <p>
        You need a <strong>JDK</strong> (Java Development Kit): the compiler <code>javac</code> plus the <code>java</code>{" "}
        command that runs programs. Install version 21 or newer; records, sealed classes and pattern switches in the later
        lessons need 21. The examples here were run on JDK 26, and any version from 21 up prints the same.
      </p>
      <OSTabs
        title="Install a JDK"
        mac={
          <>
            <p>
              With <a href="https://brew.sh">Homebrew</a>, install the free Eclipse Temurin build. It goes where macOS looks for
              Java, so nothing else needs setting up:
            </p>
            <Code id="jdk-mac" file="Terminal" code={`brew install --cask temurin@21`} />
            <p>
              No Homebrew? Download the macOS <code>.pkg</code> installer for JDK 21 from{" "}
              <a href="https://adoptium.net">adoptium.net</a> and double-click it.
            </p>
          </>
        }
        windows={
          <>
            <p>In PowerShell or Command Prompt, use winget (built into Windows 10 and 11):</p>
            <Code id="jdk-win" file="terminal" code={`winget install EclipseAdoptium.Temurin.21.JDK`} />
            <p>
              Or download the Windows <code>.msi</code> installer for JDK 21 from <a href="https://adoptium.net">adoptium.net</a>.
              On the "Custom Setup" screen, turn on <strong>Add to PATH</strong> and <strong>Set JAVA_HOME</strong>. Close and
              reopen the terminal afterwards, so it picks up the new PATH.
            </p>
          </>
        }
        linux={
          <>
            <p>On Ubuntu or Debian (use <code>openjdk-25-jdk</code> instead if your release offers it):</p>
            <Code id="jdk-linux" file="terminal" code={`sudo apt update
sudo apt install openjdk-21-jdk`} />
            <p>
              On any distribution, <a href="https://sdkman.io">SDKMAN</a> also works: install it from its website, run{" "}
              <code>sdk list java</code>, and install a Temurin build of 21 or newer with <code>sdk install java</code> followed by
              the identifier from that list.
            </p>
          </>
        }
      />
      <p>Check that it worked. Open a new terminal and run:</p>
      <Code id="jdk-check" file="terminal" code={`javac -version
java -version`} />
      <p>
        Both should print a version of 21 or more, such as <code>javac 21.0.5</code>. If you see "command not found" (or "not
        recognized" on Windows), the JDK isn't on your PATH yet: reopen the terminal, or rerun the installer with the PATH
        option on. To run any example from this course, save it as <code>Main.java</code> and run{" "}
        <code>java Main.java</code>, or compile first with <code>javac Main.java</code> and then run <code>java Main</code>.
      </p>

      <h2>How to use this course</h2>
      <Points>
        <li>
          <strong>Go in order.</strong> Each module builds on the one before it.
        </li>
        <li>
          <strong>Start with the scenario.</strong> Each lesson opens with a short real-world story and a cast list. Every class
          in the code plays a role in that story, with the same names in the story, the diagram and the code.
        </li>
        <li>
          <strong>Hover the diagrams.</strong> Highlighted boxes are linked to code: hover one and the matching lines light up.
          Inline chips like <span className="ln-ref">line 7</span> do the same, and clicking one scrolls to the code.
        </li>
        <li>
          <strong>Step through processes.</strong> Anything that happens over time (what <code>new</code> does, memory
          changing, constructor chaining, dispatch) is a stepper. Use Next and Back, or the arrow keys.
        </li>
        <li>
          <strong>Predict before you read the output.</strong> Outputs are hidden until you click "Predict the output, then
          show it". Decide what Java will print first, then click to check against what it actually printed.
        </li>
        <li>
          <strong>Red boxes are interview traps.</strong> They are the questions interviewers use to separate memorised answers
          from real understanding.
        </li>
        <li>
          <strong>Blue "Modern Java" boxes</strong> show what changed between older Java versions and modern Java, or where
          common explanations oversimplify.
        </li>
        <li>
          <strong>Finish with the recap.</strong> Each lesson ends with a short "Remember" list. If a point surprises you, go
          back to that section.
        </li>
      </Points>

      <h2>The roadmap</h2>
      <Roadmap />

      <h2>The four pillars in one picture</h2>
      <Figure
        caption={
          <>
            Abstraction is a design-level idea (what an object offers). Encapsulation is an implementation-level idea (how it
            protects its data). This is one of the most-confused pairs in interviews. Click a pillar to open its lesson.
          </>
        }
      >
        <Svg w={680} h={200} label="The four pillars of OOP">
          {PILLARS.map((p, i) => {
            const x = 10 + i * 168;
            const cx = x + 78;
            return (
              <a key={p.title} href={`#/oop-java/${p.href}`} style={{ textDecoration: "none" }}>
                <Box x={x} y={10} w={156} h={180} tone={p.tone} />
                <T x={cx} y={42} kind="t">
                  {p.title}
                </T>
                <T x={cx} y={68}>
                  {p.what[0]}
                </T>
                <T x={cx} y={86}>
                  {p.what[1]}
                </T>
                <T x={cx} y={120} kind="sm">
                  {p.how[0]}
                </T>
                <T x={cx} y={138} kind="sm">
                  {p.how[1]}
                </T>
                <T x={cx} y={172} kind="lab">
                  {p.tag}
                </T>
              </a>
            );
          })}
        </Svg>
      </Figure>

      <Callout kind="modern" title="Sources">
        <p>
          GeeksforGeeks,{" "}
          <a href="https://www.geeksforgeeks.org/java/object-oriented-programming-oops-concept-in-java/">OOP concepts in Java</a>{" "}
          and <a href="https://www.geeksforgeeks.org/interview-prep/oops-interview-questions/">OOP interview questions</a>;{" "}
          <a href="https://gregarious-gray-075.notion.site/OOPS-in-Java-Complete-Notes-3b7c3158e38d801b9551f209048fb582">
            OOPS in Java Complete Notes
          </a>{" "}
          (Notion). Where older Java versions behave differently, or older explanations are outdated, the lessons say so.
        </p>
      </Callout>

      <Recap
        items={[
          <>Read in order: classes and memory first, then static, then the four pillars.</>,
          <>Story, diagram and code always use the same names. Hover boxes and line chips to connect them.</>,
          <>Guess every output before revealing it. The traps are where interviews are won.</>,
        ]}
      />
    </>
  );
}

export const START: Lesson[] = [
  {
    id: "home",
    title: "Overview",
    module: "Start here",
    heading: (
      <>
        Object-Oriented Programming in Java,{" "}
        <span style={{ color: "var(--o-accent)" }}>from first class to interview traps</span>
      </>
    ),
    lede: "A complete path through object-oriented Java, from your first class to Java 17–21 features, with the GeeksforGeeks notes and the \"OOPS in Java Complete Notes\" on Notion folded in.",
    meta: <HomeStats />,
    Body: HomeBody,
  },
];
