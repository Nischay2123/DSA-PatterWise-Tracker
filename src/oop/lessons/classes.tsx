import type { ReactNode } from "react";
import {
  Arrow,
  Box,
  Callout,
  Code,
  Compare,
  Figure,
  Hot,
  L,
  Points,
  Recap,
  Scenario,
  Side,
  Step,
  Stepper,
  Svg,
  T,
  Table,
  type Lesson,
  type Tone,
} from "../kit";

/* ------------------------------------------------------------------ */
/* Memory picture shared by this module: stack frames, heap, metaspace */
/* ------------------------------------------------------------------ */

interface Slot {
  name: string;
  val?: string; // shown for primitives / null
  to?: number; // index into heap: draws a reference arrow
  tone?: Tone;
  line?: string | number;
}
interface Frame {
  title: string;
  slots: Slot[];
  tone?: Tone;
}
interface Obj {
  title: string;
  fields?: string[];
  label?: string;
  tone?: Tone;
  dashed?: boolean;
  line?: string | number;
}

// Local helper (the kit has no memory-diagram component). Lays out frames top-down
// on the left, objects top-down in the middle, an optional class box on the right.
function Mem({
  code = "main",
  frames,
  heap,
  meta,
  metaTone = "blue",
  metaLine,
  extra,
  label = "Stack and heap",
}: {
  code?: string;
  frames: Frame[];
  heap: Obj[];
  meta?: string[]; // [className, ...lines]
  metaTone?: Tone;
  metaLine?: string | number;
  extra?: ReactNode;
  label?: string;
}) {
  const SX = 10,
    SW = 220,
    HX = 260,
    HW = 250,
    MX = 540,
    MW = 150;
  const parts: ReactNode[] = [];
  const slots: { y: number; to?: number }[] = [];
  let y = 34;
  frames.forEach((f, fi) => {
    const top = y;
    const inner: ReactNode[] = [];
    y += 24;
    f.slots.forEach((s, si) => {
      const sy = y;
      slots.push({ y: sy, to: s.to });
      const body = (
        <>
          <rect className={`sv-${s.tone ?? "plain"}`} x={SX + 18} y={sy} width={SW - 36} height={34} rx={6} />
          <T x={SX + 30} y={sy + 22} kind="tm" anchor="start">
            {s.name}
          </T>
          <T x={SX + SW - 30} y={sy + 22} kind={s.to !== undefined ? "a" : "g"} anchor="end">
            {s.to !== undefined ? "ref" : (s.val ?? "")}
          </T>
        </>
      );
      inner.push(
        s.line !== undefined ? (
          <Hot key={si} line={s.line} code={code}>
            {body}
          </Hot>
        ) : (
          <g key={si}>{body}</g>
        ),
      );
      y += 42;
    });
    if (!f.slots.length) y += 8;
    parts.push(
      <g key={`f${fi}`}>
        <rect className={`sv-${f.tone ?? "plain"}`} x={SX + 8} y={top} width={SW - 16} height={y - top} rx={8} opacity={0.55} />
        <T x={SX + 18} y={top + 16} kind="lab" anchor="start">
          {f.title}
        </T>
        {inner}
      </g>,
    );
    y += 10;
  });

  let hy = 40;
  const objs = heap.map((o) => {
    const rows = (o.label ? 1 : 0) + 1 + (o.fields?.length ?? 0);
    const h = 20 + rows * 19;
    const pos = { y: hy, h };
    hy += h + 14;
    return pos;
  });

  const metaH = meta ? 24 + meta.length * 19 : 0;
  const metaY = 60;
  const H = Math.max(y, hy, meta ? metaY + metaH + 20 : 0, 170) + 6;
  const W = meta ? MX + MW + 10 : HX + HW + 10;

  return (
    <Svg w={W} h={H + 10} label={label}>
      <T x={SX + SW / 2} y={20} kind="lab">
        STACK · frames
      </T>
      <rect className="sv-zone" x={SX} y={26} width={SW} height={H - 26} rx={10} />
      <T x={HX + HW / 2} y={20} kind="lab">
        HEAP · objects
      </T>
      <rect className="sv-zone" x={HX} y={26} width={HW} height={H - 26} rx={10} />
      {meta && (
        <>
          <T x={MX + MW / 2} y={20} kind="lab">
            METASPACE · classes
          </T>
          <rect className="sv-zone" x={MX} y={26} width={MW} height={H - 26} rx={10} />
          <Box x={MX + 12} y={metaY} w={MW - 24} h={metaH} tone={metaTone} title={meta[0]} sub={meta.slice(1)} line={metaLine} code={code} />
          {heap.map((_, i) => (
            <Arrow key={`m${i}`} from={[HX + HW - 20, objs[i].y + objs[i].h / 2]} to={[MX + 10, metaY + metaH / 2]} dashed head="plain" />
          ))}
        </>
      )}
      {parts}
      {heap.map((o, i) => (
        <Box
          key={`o${i}`}
          x={HX + 20}
          y={objs[i].y}
          w={HW - 40}
          h={objs[i].h}
          tone={o.tone ?? "accent"}
          dashed={o.dashed}
          label={o.label}
          title={o.title}
          sub={o.fields}
          line={o.line}
          code={code}
        />
      ))}
      {slots.map((s, i) =>
        s.to === undefined ? null : (
          <Arrow
            key={`a${i}`}
            from={[SX + SW - 18, s.y + 17]}
            to={[HX + 18, objs[s.to].y + objs[s.to].h / 2]}
            tone="accent"
            head="accent"
          />
        ),
      )}
      {extra}
    </Svg>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 1 · Why classes exist                                        */
/* ------------------------------------------------------------------ */

const WHY_CODE = `import java.util.Arrays;

class Student {                 // a new data type: one student, all their data together
    int rno;
    String name;
    float marks;
}

public class Main {
    public static void main(String[] args) {
        // Without a class: three arrays that must stay in sync
        int[] rno = {1, 2};
        String[] name = {"Kunal", "Rahul"};
        float[] marks = {88.5f, 91.0f};
        System.out.println(name[1] + " scored " + marks[1]);

        // With a class: one array of Student objects
        Student[] students = new Student[2];
        System.out.println(Arrays.toString(students));   // slots exist, objects don't yet

        students[0] = new Student();
        students[0].rno = 1;
        students[0].name = "Kunal";
        students[0].marks = 88.5f;
        System.out.println(students[0].name + " scored " + students[0].marks);
    }
}`;

const CLASS_OBJ_CODE = `class Student {
    int rno;
    String name;
    float marks;
    void study() { System.out.println(name + " is studying"); }
}

public class Main {
    public static void main(String[] args) {
        Student kunal = new Student();
        kunal.rno = 1;  kunal.name = "Kunal";  kunal.marks = 88.5f;

        Student rahul = new Student();
        rahul.rno = 2;  rahul.name = "Rahul";  rahul.marks = 91.0f;

        Student kunal2 = new Student();
        kunal2.rno = 1; kunal2.name = "Kunal"; kunal2.marks = 88.5f;

        rahul.study();                        // behaviour
        System.out.println(kunal == kunal2);  // same state, different identity
    }
}`;

function WhyClassesBody() {
  return (
    <>
      <Scenario
        title="The school office's student register"
        cast={[
          ["Student", "one student's record card: roll number, name and marks on a single card"],
          ["Student[] students", "the filing drawer: numbered slots that can each hold one card"],
          ["Main", "the office clerk who fills in the cards"],
        ]}
      >
        <p>
          The office used to keep three separate lists: one of roll numbers, one of names, one of marks. Row 2 of each list was
          supposed to be the same student. Then someone crossed out a name and forgot the other two lists, and every mark from
          that row down belonged to the wrong child. The fix is to put each student's details on <em>one card</em>. A class is
          that card's design.
        </p>
      </Scenario>

      <h2>The problem classes solve</h2>
      <p>
        Storing 5 roll numbers is easy: <code>int[] rno = new int[5]</code>. Storing 5 names is easy too. But "the data of 5
        students" means a roll number, a name and marks for each one. Without classes you end up with parallel arrays that
        you must keep in sync by hand.
      </p>

      <Figure
        caption={
          <>
            Left: the three lists are linked only by position. Right: one <code>Student</code> object holds all of one
            student's data. Slot 1 of the drawer is still empty, which is why it prints <code>null</code>.
          </>
        }
      >
        <Svg w={680} h={250} label="Three parallel arrays versus an array of Student objects">
          <T x={150} y={20} kind="lab">
            WITHOUT A CLASS · 3 ARRAYS
          </T>
          <Box x={10} y={34} w={90} h={150} tone="plain" label="rno[]" sub={["1", "2"]} line={12} />
          <Box x={106} y={34} w={96} h={150} tone="plain" label="name[]" sub={['"Kunal"', '"Rahul"']} line={13} />
          <Box x={208} y={34} w={90} h={150} tone="plain" label="marks[]" sub={["88.5", "91.0"]} line={14} />
          <rect className="sv-amber sv-dash" x={6} y={117} width={296} height={22} rx={6} style={{ fill: "none" }} />
          <T x={154} y={210} kind="s">
            index 1 in each array = "Rahul"
          </T>
          <T x={154} y={228} kind="s">
            only if nobody ever gets out of step
          </T>

          <T x={500} y={20} kind="lab">
            WITH A CLASS · ONE ARRAY OF OBJECTS
          </T>
          <Box x={340} y={34} w={120} h={84} tone="blue" label="students[0]" title="ref" line={21} />
          <Box x={340} y={130} w={120} h={84} tone="plain" dashed label="students[1]" title="null" line={18} />
          <Arrow from={[460, 76]} to={[494, 76]} tone="accent" head="accent" />
          <Box x={496} y={34} w={176} h={110} tone="accent" label="STUDENT OBJECT" sub={["rno = 1", 'name = "Kunal"', "marks = 88.5"]} line="21-24" />
          <T x={584} y={180} kind="s">
            no object yet: the slot
          </T>
          <T x={584} y={198} kind="s">
            only holds a reference
          </T>
        </Svg>
      </Figure>

      <Code
        code={WHY_CODE}
        hl="3-7,18"
        output={`Rahul scored 91.0
[null, null]
Kunal scored 88.5`}
      />

      <p>
        <L line="3-7" /> invents a new type: from now on <code>Student</code> is a type just like <code>int</code>.{" "}
        <L line="12-14" /> is the old way, three arrays that only agree by position. <L line={18} /> makes the drawer: two
        slots, no students yet, so <L line={19} /> prints <code>[null, null]</code>. <L line={21} /> creates the first real
        object and <L line="22-24" /> fills it in.
      </p>

      <Callout kind="trap" title="Trap">
        <p>
          <code>new Student[2]</code> creates an array of two empty <em>references</em>, not two students. That's why it prints{" "}
          <code>[null, null]</code>. Calling <code>students[1].name</code> before assigning{" "}
          <code>students[1] = new Student()</code> throws a <code>NullPointerException</code>.
        </p>
      </Callout>

      <h2>Class vs object</h2>
      <p>
        One class, many objects. Every student has the same <em>kinds</em> of data (that's the class). Each student has their
        own values (those are the objects).
      </p>
      <Figure
        caption={
          <>
            <code>kunal</code> and <code>kunal2</code> hold identical values, yet they are two separate objects. The class is
            written once; each <code>new</code> makes another object.
          </>
        }
      >
        <Svg w={660} h={250} label="One Student class and three Student objects">
          <Box x={220} y={10} w={220} h={96} tone="blue" label="CLASS (BLUEPRINT)" title="Student" sub={["rno, name, marks", "study()"]} code="co" line="1-6" />
          <Arrow from={[105, 150]} to={[290, 108]} dashed head="plain" />
          <Arrow from={[330, 150]} to={[330, 108]} dashed head="plain" />
          <Arrow from={[555, 150]} to={[370, 108]} dashed head="plain" />
          <T x={460} y={134} kind="lab" anchor="start">
            INSTANCE OF
          </T>
          <Box x={20} y={150} w={170} h={88} tone="accent" label="OBJECT" title="kunal" sub={["rno 1 · 88.5", '"Kunal"']} code="co" line="10-11" />
          <Box x={245} y={150} w={170} h={88} tone="accent" label="OBJECT" title="rahul" sub={["rno 2 · 91.0", '"Rahul"']} code="co" line="13-14,19" />
          <Box x={470} y={150} w={170} h={88} tone="accent" label="OBJECT" title="kunal2" sub={["rno 1 · 88.5", '"Kunal"']} code="co" line="16-17,20" />
        </Svg>
      </Figure>

      <Code
        id="co"
        code={CLASS_OBJ_CODE}
        hl="20"
        output={`Rahul is studying
false`}
      />

      <Table
        head={["Class", "Object"]}
        rows={[
          ["A logical construct, a template", "A physical reality that occupies memory"],
          ["Declared once", <>Created many times with <code>new</code></>],
          ["Takes no heap memory by itself", "Lives on the heap"],
          [<>Example: <code>Student</code></>, <>Example: <code>kunal</code>, <code>rahul</code></>],
        ]}
      />

      <p>Every object has three properties, a favourite in viva questions:</p>
      <Points>
        <li>
          <strong>State</strong>: the values of its fields right now (<code>rno = 1</code>, <code>marks = 88.5</code>).
        </li>
        <li>
          <strong>Identity</strong>: what makes it a different object from another with the same values. <code>kunal</code> and{" "}
          <code>kunal2</code> have the same state, but <L code="co" line={20}>kunal == kunal2</L> is <code>false</code>: two
          objects.
        </li>
        <li>
          <strong>Behaviour</strong>: what its methods do. <L code="co" line={19}>rahul.study()</L> runs the code from{" "}
          <L code="co" line={5}>line 5</L> using Rahul's own <code>name</code>.
        </li>
      </Points>

      <h2>Why OOP at all</h2>
      <Table
        head={["", "Procedural (C-style)", "Object-oriented (Java)"]}
        rows={[
          ["Organised around", "Functions that act on shared data", "Objects that own their data and behaviour"],
          ["Protecting data", "Any function can change any data", <><code>private</code> fields plus controlled methods</>],
          ["Reuse", "Copy functions", "Inheritance and composition"],
          ["Change", "A change can ripple everywhere", "A change stays inside one class"],
        ]}
      />
      <p>
        OOP has honest downsides too: a steeper learning curve, extra structure that small scripts don't need, more design
        effort, and more memory when you create many objects.
      </p>

      <Callout kind="tip" title="Interview tip">
        <p>
          "How much memory does a class take?" Almost none on the heap. Its metadata and method code are loaded once into the
          method area (Metaspace). Heap memory is used only when you create objects. The{" "}
          <a href="#/oop-java/objects-memory">next lesson</a> draws this.
        </p>
      </Callout>

      <Recap
        items={[
          <>A class is your own data type: it keeps one thing's data (and behaviour) together instead of in parallel arrays.</>,
          <>The class is the blueprint, declared once. Objects are made with <code>new</code>, as many as you like.</>,
          <><code>new Student[2]</code> makes two <code>null</code> slots, not two students.</>,
          <>Every object has state, identity and behaviour. Same state does not mean same object.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 2 · Objects, new & memory                                    */
/* ------------------------------------------------------------------ */

const NEW_CODE = `class Student {
    int rno;
    String name;
    float marks = 90;       // field initialiser
}

Student one = new Student();`;

const MEM_CODE = `class Student {
    int rno;
    String name;
    float marks = 90;           // a field initialiser replaces the default

    void study() { System.out.println(name + " is studying"); }
}

public class Main {
    public static void main(String[] args) {
        int count = 5;              // local primitive: the value sits in the frame
        Student one = new Student();
        System.out.println(one.rno + " " + one.name + " " + one.marks);   // defaults

        Student two = one;          // copies the reference, NOT the object
        one.name = "Kunal";
        System.out.println(two.name);

        Student rahul = new Student();
        rahul.rno = 15;
        rahul.name = "Rahul";
        rahul.study();

        System.out.println(one == two);                  // same object?
        System.out.println(new Student() == new Student());
    }
}`;

const META_STUDENT = ["Student", "field layout", "study() code", "loaded once"];

function ObjectsMemoryBody() {
  return (
    <>
      <Scenario
        title="Enrolling students, and giving one of them a nickname"
        cast={[
          ["Student", "the record design: roll number, name, marks (marks start at 90)"],
          ["one, two", "two name tags stuck on the same record: Kunal's"],
          ["rahul", "a tag on a second, separate record"],
          ["Main", "the clerk creating records and writing on them"],
        ]}
      >
        <p>
          The clerk creates a blank record and tags it <code>one</code>. Later a second tag, <code>two</code>, is stuck on the{" "}
          <em>same</em> record. Writing a name through one tag shows up through the other, because there is only one record.
          The variables are tags. The records live somewhere else.
        </p>
      </Scenario>

      <h2>
        What <code>new</code> does, step by step
      </h2>
      <p>
        <code>Student one = new Student();</code> looks like one action. It is four. The type on the left is checked by the
        compiler; the object on the right is created at runtime. That's why every Java object is said to be allocated
        dynamically.
      </p>
      <Stepper code="new" after={<Code id="new" file="Student.java" code={NEW_CODE} hl="7" />}>
        <Step line={7} caption={<><strong>Allocate.</strong> The JVM reserves space on the heap big enough for every field of <code>Student</code>.</>}>
          <Mem code="new" frames={[{ title: "main()", slots: [{ name: "one", val: "—" }] }]} heap={[{ title: "Student", fields: ["(raw space)"], tone: "plain", dashed: true }]} label="Space allocated on the heap" />
        </Step>
        <Step line="2-4" caption={<><strong>Defaults.</strong> Every field is set to its default: <code>0</code>, <code>0.0</code>, <code>false</code> or <code>null</code>. No field is ever garbage.</>}>
          <Mem code="new" frames={[{ title: "main()", slots: [{ name: "one", val: "—" }] }]} heap={[{ title: "Student", fields: ["rno = 0", "name = null", "marks = 0.0"] }]} label="Fields set to defaults" />
        </Step>
        <Step line={4} caption={<><strong>Initialise.</strong> Field initialisers and then the constructor run. Here the initialiser sets <code>marks</code> to <code>90.0</code>; the free no-arg constructor does nothing else.</>}>
          <Mem code="new" frames={[{ title: "main()", slots: [{ name: "one", val: "—" }] }]} heap={[{ title: "Student", fields: ["rno = 0", "name = null", "marks = 90.0"] }]} label="Initialiser sets marks" />
        </Step>
        <Step line={7} caption={<><strong>Return a reference.</strong> <code>new</code> hands back the object's address, and <code>=</code> stores it in <code>one</code>. <code>one</code> holds the reference, never the object.</>}>
          <Mem code="new" frames={[{ title: "main()", slots: [{ name: "one", to: 0, tone: "blue" }] }]} heap={[{ title: "Student", fields: ["rno = 0", "name = null", "marks = 90.0"] }]} label="Reference stored in one" />
        </Step>
      </Stepper>

      <h2>Where things live</h2>
      <Figure
        caption={
          <>
            The state at the end of <code>main</code>. <code>one</code> and <code>two</code> point to the <em>same</em> object,
            so a change through one is visible through the other. Method code is stored once per class in Metaspace, not
            copied into every object.
          </>
        }
      >
        <Mem
          frames={[
            {
              title: "main()",
              slots: [
                { name: "count", val: "5", tone: "green", line: 11 },
                { name: "one", to: 0, line: 12 },
                { name: "two", to: 0, line: 15 },
                { name: "rahul", to: 1, line: 19 },
              ],
            },
          ]}
          heap={[
            { title: "Student", fields: ["rno = 0", 'name = "Kunal"', "marks = 90.0"], line: "12,16" },
            { title: "Student", fields: ["rno = 15", 'name = "Rahul"', "marks = 90.0"], line: "19-21" },
          ]}
          meta={META_STUDENT}
          metaLine="1-7"
          label="Stack, heap and metaspace after main runs"
        />
      </Figure>

      <Code
        code={MEM_CODE}
        hl="15"
        output={`0 null 90.0
Kunal
Rahul is studying
true
false`}
      />

      <p>
        <L line={13} /> prints the defaults, except <code>marks</code>, which the initialiser on <L line={4} /> already set.{" "}
        <L line={15} /> copies the <em>reference</em>, so <L line={16} /> and <L line={17} /> talk to the same object.{" "}
        <L line={24} /> is <code>true</code> because <code>==</code> on references asks "same object?". <L line={25} /> makes
        two separate objects, so it is <code>false</code>.
      </p>

      <h2>Memory, one line at a time</h2>
      <Stepper code="steps" after={<Code id="steps" code={MEM_CODE} />}>
        <Step line={11} caption={<>A local primitive lives directly in <code>main</code>'s stack frame. The value <code>5</code> is right there, no object involved.</>}>
          <Mem code="steps" frames={[{ title: "main()", slots: [{ name: "count", val: "5", tone: "green" }] }]} heap={[]} />
        </Step>
        <Step line={12} caption={<>First use of <code>Student</code>: the class is loaded into Metaspace, once. Then <code>new</code> builds an object on the heap and <code>one</code> gets a reference to it.</>}>
          <Mem code="steps" frames={[{ title: "main()", slots: [{ name: "count", val: "5", tone: "green" }, { name: "one", to: 0, tone: "blue" }] }]} heap={[{ title: "Student", fields: ["rno = 0", "name = null", "marks = 90.0"] }]} meta={META_STUDENT} />
        </Step>
        <Step line={15} caption={<><code>two = one</code> copies the arrow, not the object. Two tags, one record.</>}>
          <Mem code="steps" frames={[{ title: "main()", slots: [{ name: "count", val: "5", tone: "green" }, { name: "one", to: 0 }, { name: "two", to: 0, tone: "blue" }] }]} heap={[{ title: "Student", fields: ["rno = 0", "name = null", "marks = 90.0"] }]} meta={META_STUDENT} />
        </Step>
        <Step line="16-17" caption={<>Writing through <code>one</code> changes the only object there is, so reading through <code>two</code> prints <code>Kunal</code>.</>}>
          <Mem code="steps" frames={[{ title: "main()", slots: [{ name: "count", val: "5", tone: "green" }, { name: "one", to: 0 }, { name: "two", to: 0 }] }]} heap={[{ title: "Student", fields: ["rno = 0", 'name = "Kunal"', "marks = 90.0"], tone: "amber" }]} meta={META_STUDENT} />
        </Step>
        <Step line="19-21" caption={<>A second <code>new</code> makes a second, independent object. The class is <em>not</em> loaded again.</>}>
          <Mem code="steps" frames={[{ title: "main()", slots: [{ name: "count", val: "5", tone: "green" }, { name: "one", to: 0 }, { name: "two", to: 0 }, { name: "rahul", to: 1, tone: "blue" }] }]} heap={[{ title: "Student", fields: ["rno = 0", 'name = "Kunal"', "marks = 90.0"] }, { title: "Student", fields: ["rno = 15", 'name = "Rahul"', "marks = 90.0"] }]} meta={META_STUDENT} />
        </Step>
        <Step line="6,22" caption={<><code>rahul.study()</code> runs the one shared copy of <code>study()</code> from Metaspace, reading Rahul's <code>name</code>.</>}>
          <Mem code="steps" frames={[{ title: "main()", slots: [{ name: "count", val: "5", tone: "green" }, { name: "one", to: 0 }, { name: "two", to: 0 }, { name: "rahul", to: 1, tone: "blue" }] }]} heap={[{ title: "Student", fields: ["rno = 0", 'name = "Kunal"', "marks = 90.0"] }, { title: "Student", fields: ["rno = 15", 'name = "Rahul"', "marks = 90.0"], tone: "amber" }]} meta={META_STUDENT} metaTone="amber" />
        </Step>
        <Step line="24-25" caption={<><code>one == two</code> compares arrows: same target, <code>true</code>. The two throwaway objects on line 25 are different objects, <code>false</code>, and nothing refers to them afterwards.</>}>
          <Mem code="steps" frames={[{ title: "main()", slots: [{ name: "count", val: "5", tone: "green" }, { name: "one", to: 0, tone: "blue" }, { name: "two", to: 0, tone: "blue" }, { name: "rahul", to: 1 }] }]} heap={[{ title: "Student", fields: ["rno = 0", 'name = "Kunal"', "marks = 90.0"] }, { title: "Student", fields: ["rno = 15", 'name = "Rahul"', "marks = 90.0"] }, { title: "Student (temp)", tone: "red", dashed: true }, { title: "Student (temp)", tone: "red", dashed: true }]} meta={META_STUDENT} />
        </Step>
      </Stepper>

      <h2>Java is statically typed</h2>
      <p>
        You can only use fields the class declares. Python lets you attach <code>kunal.salary</code> on the fly; Java refuses
        at compile time.
      </p>
      <Code
        id="static"
        code={`class Student { String name; }

public class Main {
    public static void main(String[] args) {
        Student kunal = new Student();
        kunal.salary = 50000;
    }
}`}
        hl="6"
        outputKind="compile"
        output={`Main.java:6: error: cannot find symbol
        kunal.salary = 50000;
             ^
  symbol:   variable salary
  location: variable kunal of type Student`}
      />
      <Points>
        <li>
          The dot is formally a <em>separator</em>, though everyone calls it the dot operator. It links a reference to a member.
        </li>
        <li>
          A local variable must be assigned before use (<code>Student s; s.name</code> doesn't compile). Fields and array slots
          get default values automatically.
        </li>
        <li>
          Java never shows you the address inside a reference and has no pointer arithmetic. This is a key part of Java's safety
          compared with C++.
        </li>
      </Points>

      <Callout kind="modern" title="Common simplification">
        <p>
          "Objects on the heap, references on the stack" is true for <em>local variables</em>. A reference stored in a field or
          array element lives on the heap, inside that object or array. Primitive fields are on the heap too, which is why{" "}
          <code>rno = 15</code> is drawn inside Rahul's object above. Only locals live in the stack frame.
        </p>
      </Callout>

      <Recap
        items={[
          <><code>new</code> = allocate, set defaults, run initialisers and the constructor, return a reference.</>,
          <>A class-type variable holds a reference, never the object. <code>two = one</code> copies the reference.</>,
          <><code>==</code> on objects asks "same object?", not "same values?".</>,
          <>Locals live in the stack frame; objects and their fields on the heap; class code once in Metaspace.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 3 · Constructors & this                                      */
/* ------------------------------------------------------------------ */

const CTOR_CODE = `class Student {
    int rno;
    String name;
    float marks;

    Student() {                                  // no-arg: delegates to another constructor
        this(13, "default person", 100.0f);
    }

    Student(int rno, String name, float marks) { // parameterised
        this.rno = rno;                          // this.rno = the field, rno = the parameter
        this.name = name;
        this.marks = marks;
    }

    Student(Student other) {                     // copy constructor
        this.rno = other.rno;
        this.name = other.name;
        this.marks = other.marks;
    }

    void greeting() {
        System.out.println("Hello! My name is " + this.name);
    }
}

public class Main {
    public static void main(String[] args) {
        Student kunal = new Student(15, "Kunal", 85.4f);
        Student random = new Student(kunal);
        Student random2 = new Student();

        kunal.greeting();
        random.name = "Rahul Rana";              // the copy is independent
        System.out.println(kunal.name + " | " + random.name + " | " + random2.name);
    }
}`;

function ConstructorsBody() {
  const DEF = ["rno = 0", "name = null", "marks = 0.0"];
  const SET = ["rno = 13", 'name = "default person"', "marks = 100.0"];
  return (
    <>
      <Scenario
        title="Admissions day at the school office"
        cast={[
          ["Student", "a student record, with three ways to open one"],
          ["Student(int, String, float)", "a normal admission: all details known"],
          ["Student(Student)", "a transfer: start from a photocopy of an existing record"],
          ["Student()", "a placeholder: fill in standard values for now"],
          ["Main", "the clerk handling three admissions"],
        ]}
      >
        <p>
          Kunal arrives with all his details. A second record is opened as a copy of Kunal's and then renamed, and the copy
          must not change Kunal's card. A third record is opened with no details, so the office fills in placeholder values.
          Three ways to start a record: three constructors.
        </p>
      </Scenario>

      <h2>The rules</h2>
      <Points>
        <li>
          Same name as the class, and <strong>no return type</strong>, not even <code>void</code>. Add <code>void</code> and it
          becomes an ordinary method that never runs on <code>new</code>.
        </li>
        <li>
          If you write no constructor, Java adds a no-argument one. Write <em>any</em> constructor and that free one disappears.
        </li>
        <li>Constructors can be overloaded (different parameter lists). This counts as compile-time polymorphism.</li>
        <li>
          A constructor can't be <code>abstract</code>, <code>static</code>, <code>final</code> or <code>synchronized</code>. It
          can be <code>private</code> (used by <a href="#/oop-java/singleton">Singleton</a>).
        </li>
        <li>
          <code>this(...)</code> calls another constructor of the same class. It must be the first statement, so it can't be
          combined with <code>super(...)</code>.
        </li>
      </Points>

      <h2>All three kinds, plus chaining</h2>
      <Figure
        caption={
          <>
            Three admissions, three objects. <code>random</code> starts as a copy of <code>kunal</code> and is then renamed;
            Kunal's object is untouched. <code>random2</code> got its values from the no-arg constructor via <code>this(...)</code>.
          </>
        }
      >
        <Svg w={660} h={262} label="Three Student objects built by three constructors">
          <T x={110} y={20} kind="lab">
            CONSTRUCTOR USED
          </T>
          <Box x={10} y={34} w={200} h={60} tone="blue" title="parameterised" sub={["lines 10-14"]} line="10-14" />
          <Box x={10} y={112} w={200} h={60} tone="green" title="copy" sub={["lines 16-20"]} line="16-20" />
          <Box x={10} y={190} w={200} h={60} tone="amber" title="no-arg → this(...)" sub={["lines 6-8"]} line="6-8" />
          <Arrow from={[212, 64]} to={[268, 64]} />
          <Arrow from={[212, 142]} to={[268, 142]} />
          <Arrow from={[212, 220]} to={[268, 220]} />
          <T x={460} y={20} kind="lab">
            OBJECT AFTER LINE 34
          </T>
          <Box x={270} y={34} w={380} h={60} tone="accent" label="kunal · line 29" sub={['rno 15 · "Kunal" · 85.4']} line={29} />
          <Box x={270} y={112} w={380} h={60} tone="accent" label="random · lines 30, 34" sub={['rno 15 · "Rahul Rana" · 85.4']} line="30,34" />
          <Box x={270} y={190} w={380} h={60} tone="accent" label="random2 · line 31" sub={['rno 13 · "default person" · 100.0']} line={31} />
        </Svg>
      </Figure>

      <Code
        code={CTOR_CODE}
        hl="7,11"
        output={`Hello! My name is Kunal
Kunal | Rahul Rana | default person`}
      />

      <p>
        <L line={29} /> uses the parameterised constructor. <L line={30} /> uses the copy constructor, which reads each field
        of <code>other</code> on <L line="17-19" />. Because the copy is a separate object, renaming it on <L line={34} /> leaves
        Kunal alone. <L line={31} /> calls the no-arg constructor, which hands over to the parameterised one on <L line={7} />.
      </p>

      <h2>
        Chaining with <code>this(...)</code>, step by step
      </h2>
      <p>
        Follow <code>new Student()</code> on line 31. Each constructor call gets its own stack frame with a hidden{" "}
        <code>this</code>, and every <code>this</code> points at the <em>same</em> object.
      </p>
      <Stepper code="chain" after={<Code id="chain" code={CTOR_CODE} />}>
        <Step line={31} caption={<><code>new</code> allocates one object with default values, then calls the matching constructor: the no-arg one.</>}>
          <Mem code="chain" frames={[{ title: "main()", slots: [{ name: "random2", val: "—" }] }, { title: "Student()", slots: [{ name: "this", to: 0, tone: "blue" }] }]} heap={[{ title: "Student", fields: DEF }]} label="Object allocated, no-arg constructor called" />
        </Step>
        <Step line="6-7" caption={<>Its first statement is <code>this(13, "default person", 100.0f)</code>. That calls the parameterised constructor <em>on the same object</em>. No second object is made.</>}>
          <Mem code="chain" frames={[{ title: "main()", slots: [{ name: "random2", val: "—" }] }, { title: "Student()", slots: [{ name: "this", to: 0 }] }, { title: "Student(int,String,float)", tone: "blue", slots: [{ name: "this", to: 0, tone: "blue" }, { name: "rno", val: "13" }] }]} heap={[{ title: "Student", fields: DEF }]} label="this(...) delegates on the same object" />
        </Step>
        <Step line="11-13" caption={<><code>this.rno = rno</code>: the left side is the object's field, the right side is the parameter. All three fields get their values.</>}>
          <Mem code="chain" frames={[{ title: "main()", slots: [{ name: "random2", val: "—" }] }, { title: "Student()", slots: [{ name: "this", to: 0 }] }, { title: "Student(int,String,float)", tone: "blue", slots: [{ name: "this", to: 0, tone: "blue" }, { name: "rno", val: "13" }] }]} heap={[{ title: "Student", fields: SET, tone: "amber" }]} label="Parameterised constructor sets the fields" />
        </Step>
        <Step line={8} caption={<>The parameterised constructor returns to the no-arg one, which has nothing left to do, and returns too.</>}>
          <Mem code="chain" frames={[{ title: "main()", slots: [{ name: "random2", val: "—" }] }, { title: "Student()", slots: [{ name: "this", to: 0, tone: "blue" }] }]} heap={[{ title: "Student", fields: SET }]} label="Back in the no-arg constructor" />
        </Step>
        <Step line={31} caption={<>Only now does <code>new</code> hand the reference back, and <code>random2</code> stores it. Two constructors ran, one object exists.</>}>
          <Mem code="chain" frames={[{ title: "main()", slots: [{ name: "random2", to: 0, tone: "blue" }] }]} heap={[{ title: "Student", fields: SET }]} label="random2 refers to the finished object" />
        </Step>
      </Stepper>

      <h2>
        What <code>this</code> really is
      </h2>
      <p>
        When you call <L line={33}>kunal.greeting()</L>, Java runs <L line="22-24">greeting</L> with <code>this</code> set to{" "}
        <code>kunal</code>. Call <code>random.greeting()</code> and the same code runs with <code>this</code> set to{" "}
        <code>random</code>. It's Java's version of Python's <code>self</code>, passed for you.
      </p>
      <p>The four everyday uses of <code>this</code>:</p>
      <Points>
        <li>
          Tell a field apart from a parameter: <code>this.name = name</code>, as on <L line="11-13" />.
        </li>
        <li>Call another method on the same object.</li>
        <li>
          Pass the current object to someone else: <code>registry.add(this)</code>.
        </li>
        <li>
          Return it for method chaining: <code>return this;</code>.
        </li>
      </Points>

      <h3>Trap · shadowing</h3>
      <Compare>
        <Side kind="bad" title="Forgot this: nothing is stored">
          <Code
            id="shadow"
            code={`class Student {
    String name;
    Student(String name) {
        name = name;            // parameter assigned to itself
    }
}

public class Main {
    public static void main(String[] args) {
        System.out.println(new Student("Kunal").name);
    }
}`}
            hl="4"
            output="null"
          />
        </Side>
        <Side kind="good" title="With this: the field is set">
          <Code id="noshadow" code={`Student(String name) {
    this.name = name;       // field = parameter
}`} hl="2" />
          <p>
            Inside the constructor, plain <code>name</code> means the parameter, because the nearest declaration wins.{" "}
            <code>this.name</code> is the only way to reach the field. The broken version compiles without complaint. See{" "}
            <a href="#/oop-java/traps">Interview Traps</a>, "Forgetting this in a constructor".
          </p>
        </Side>
      </Compare>

      <Callout kind="warn" title="Watch out">
        <p>
          <code>this</code> doesn't exist inside a <code>static</code> method, because a static method isn't running for any
          object.
        </p>
      </Callout>
      <Callout kind="modern" title="Common simplification">
        <p>
          <code>this(...)</code> is often described as working "like" <code>new Student(...)</code>. Treat that as an analogy:{" "}
          <code>this(...)</code> runs the other constructor on the <em>same</em> object, and only one object is created, as the
          stepper shows. Also, a copy constructor like the one above is a <em>shallow</em> copy: if a field were an array or
          list, both objects would share it (see <a href="#/oop-java/cloning">Cloning</a>).
        </p>
      </Callout>

      <Recap
        items={[
          <>A constructor has the class's name and no return type. Write any constructor and the free no-arg one is gone.</>,
          <><code>this(...)</code> must be the first statement and runs another constructor on the same object.</>,
          <><code>this</code> is the object the code is running for. <code>this.name = name</code> separates field from parameter.</>,
          <>Without <code>this</code>, <code>name = name</code> silently assigns the parameter to itself.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 4 · Wrappers, final & GC                                     */
/* ------------------------------------------------------------------ */

const PASS_CODE = `class Locker {
    int coins;
    Locker(int coins) { this.coins = coins; }
}

public class Main {
    static void swap(Integer a, Integer b) {           // only swaps the local copies
        Integer t = a; a = b; b = t;
    }
    static void reassign(Locker l) { l = new Locker(99); }   // caller never sees this
    static void mutate(Locker l)   { l.coins = 99; }         // caller DOES see this

    public static void main(String[] args) {
        Integer a = 10, b = 20;
        swap(a, b);
        System.out.println(a + " " + b);

        Locker mine = new Locker(1);
        reassign(mine);
        System.out.println(mine.coins);
        mutate(mine);
        System.out.println(mine.coins);
    }
}`;

const FINAL_CODE = `class Student {
    final int rno;                 // a "blank final": no value yet...
    String name;
    Student(String name, int rno) {
        this.name = name;
        this.rno = rno;            // ...so every constructor must assign it exactly once
    }
}

public class Main {
    static final int MAX_MARKS = 100;          // constant: ALL_CAPS by convention

    public static void main(String[] args) {
        final Student kunal = new Student("Kunal", 10);
        kunal.name = "Kunal Kushwaha";         // allowed: the OBJECT can change
        // kunal = new Student("Rahul", 11);   // not allowed: the REFERENCE can't
        System.out.println(kunal.name + " " + kunal.rno + " " + MAX_MARKS);
    }
}`;

const GC_CODE = `class Student {
    String name;
    Student(String name) { this.name = name; }
}

public class Main {
    public static void main(String[] args) {
        Student a = new Student("Kunal");
        Student b = new Student("Rahul");
        a = b;              // Kunal's object: no references left
        b = null;           // Rahul's object: still reachable through a
        System.out.println(a.name);
    }
}`;

const CONN_CODE = `class Connection implements AutoCloseable {
    Connection() { System.out.println("open"); }
    void query() { System.out.println("query"); }
    @Override public void close() { System.out.println("closed, guaranteed"); }
}

public class Main {
    public static void main(String[] args) {
        try (Connection c = new Connection()) {   // close() runs even if query() throws
            c.query();
        }
    }
}`;

function WrappersFinalBody() {
  const I10 = { title: "Integer 10" };
  const I20 = { title: "Integer 20" };
  return (
    <>
      <Scenario
        title="Lending a friend a copy of your locker key"
        cast={[
          ["Locker", "a school locker with some coins inside"],
          ["Locker mine", "your key to your locker"],
          ["mutate(Locker l)", "a friend with a copy of your key who adds coins to your locker"],
          ["reassign(Locker l)", "a friend who swaps their copy for a key to a brand-new locker"],
          ["Integer", "a sealed coin bag: its amount can never change (immutable)"],
          ["swap(Integer, Integer)", "a friend handed copies of two bag tags, who swaps the tags in their own hand"],
          ["Student", "a record whose roll number is final: set once at admission, while the name can be corrected"],
          ["Connection", "a borrowed lab key that must be handed back, no matter what happens"],
        ]}
      >
        <p>
          A friend with a copy of your key can open <em>your</em> locker and change what's inside. You'll see it. But if they
          throw their copy away and get a key to another locker, your key still opens your old locker. Swapping the tags they
          hold doesn't move the tags in your hand either. Later, a roll number that can never change shows <code>final</code>,
          and a lab key that must always be returned shows guaranteed cleanup.
        </p>
      </Scenario>

      <h2>
        Why primitives don't use <code>new</code>
      </h2>
      <p>
        <code>int</code>, <code>double</code>, <code>boolean</code> and the rest are plain values, kept small and fast. Each has
        a wrapper class (<code>Integer</code>, <code>Double</code>, <code>Boolean</code>…) that is a real object with methods.
        Java converts between them automatically: <strong>autoboxing</strong> (<code>Integer n = 45;</code>) and{" "}
        <strong>unboxing</strong> (<code>int x = n;</code>). Collections and generics only hold objects, so{" "}
        <code>{"List<int>"}</code> isn't allowed; you write <code>{"List<Integer>"}</code>.
      </p>
      <Callout kind="trap" title="Trap · Integer cache">
        <p>
          <code>Integer a = 127, b = 127; a == b</code> is <code>true</code>, but with 128 it's <code>false</code>. Autoboxing
          reuses cached objects for −128 to 127, and <code>==</code> compares references. Compare wrappers with{" "}
          <code>equals()</code>. See "Integer caching" in <a href="#/oop-java/traps">Interview Traps</a>.
        </p>
        <Code
          id="cache"
          code={`Integer a = 127, b = 127;
Integer c = 128, d = 128;
System.out.println(a == b);
System.out.println(c == d);
System.out.println(c.equals(d));`}
          output={`true
false
true`}
        />
      </Callout>

      <h2>Java is always pass-by-value</h2>
      <p>
        A method gets a <em>copy</em> of whatever you pass. For an object, that copy is a copy of the reference. So a method can
        change the object the reference points to, but it can't make the caller's variable point somewhere else.
      </p>

      <Code
        id="pass"
        code={PASS_CODE}
        hl="10-11"
        output={`10 20
1
99`}
      />

      <Stepper code="pass-s" after={<Code id="pass-s" code={PASS_CODE} />}>
        <Step line={14} caption={<>Autoboxing makes two <code>Integer</code> objects. <code>main</code>'s <code>a</code> and <code>b</code> refer to them.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "a", to: 0 }, { name: "b", to: 1 }] }]} heap={[I10, I20]} label="main's a and b" />
        </Step>
        <Step line="7,15" caption={<>Calling <code>swap(a, b)</code> creates a new frame. Its <code>a</code> and <code>b</code> are <em>copies</em> of the references: same objects, different variables.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "a", to: 0 }, { name: "b", to: 1 }] }, { title: "swap()", tone: "blue", slots: [{ name: "a", to: 0, tone: "blue" }, { name: "b", to: 1, tone: "blue" }] }]} heap={[I10, I20]} label="swap gets copies of the references" />
        </Step>
        <Step line={8} caption={<>The swap works, but only on <code>swap</code>'s own variables. <code>main</code>'s arrows haven't moved.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "a", to: 0 }, { name: "b", to: 1 }] }, { title: "swap()", tone: "blue", slots: [{ name: "a", to: 1, tone: "amber" }, { name: "b", to: 0, tone: "amber" }, { name: "t", to: 0 }] }]} heap={[I10, I20]} label="swap swaps its own copies" />
        </Step>
        <Step line={16} caption={<><code>swap</code> returns and its frame is gone, with its swapped copies. <code>main</code> prints <code>10 20</code>.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "a", to: 0, tone: "green" }, { name: "b", to: 1, tone: "green" }] }]} heap={[I10, I20]} label="Back in main, nothing swapped" />
        </Step>
        <Step line={18} caption={<>Now a mutable object: <code>mine</code> refers to a <code>Locker</code> holding 1 coin.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0, tone: "blue" }] }]} heap={[{ title: "Locker", fields: ["coins = 1"] }]} label="mine refers to a Locker" />
        </Step>
        <Step line="10,19" caption={<><code>reassign</code> points its copy <code>l</code> at a brand-new locker. <code>mine</code> still points at the old one.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0 }] }, { title: "reassign()", tone: "blue", slots: [{ name: "l", to: 1, tone: "amber" }] }]} heap={[{ title: "Locker", fields: ["coins = 1"] }, { title: "Locker", fields: ["coins = 99"], tone: "amber" }]} label="reassign repoints its copy" />
        </Step>
        <Step line={20} caption={<><code>reassign</code> returns. Nothing refers to the 99-coin locker any more, and <code>main</code> prints <code>1</code>.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0, tone: "green" }] }]} heap={[{ title: "Locker", fields: ["coins = 1"] }, { title: "Locker", fields: ["coins = 99"], label: "UNREACHABLE", tone: "red", dashed: true }]} label="The new Locker is unreachable" />
        </Step>
        <Step line="11,21" caption={<><code>mutate</code>'s copy <code>l</code> points at the <em>same</em> locker as <code>mine</code>, and changes what's inside.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0 }] }, { title: "mutate()", tone: "blue", slots: [{ name: "l", to: 0, tone: "blue" }] }]} heap={[{ title: "Locker", fields: ["coins = 99"], tone: "amber" }]} label="mutate changes the shared object" />
        </Step>
        <Step line={22} caption={<>Back in <code>main</code>, <code>mine</code> sees the change: <code>99</code>.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0, tone: "green" }] }]} heap={[{ title: "Locker", fields: ["coins = 99"] }]} label="main sees 99" />
        </Step>
      </Stepper>

      <Callout kind="modern" title="Common misconception">
        <p>
          A common explanation says the <code>Integer</code> swap fails "because Integer is a final class". The real reason is
          pass-by-value, which the <code>Locker</code> lines prove: <code>Locker</code> isn't final and reassigning still has no
          effect (<L code="pass" line={19} />). <code>final class</code> only means "can't be subclassed". <code>Integer</code>{" "}
          is also immutable, so there's no setter you could use instead.
        </p>
      </Callout>

      <h2>
        <code>final</code>
      </h2>
      <p>
        A roll number is assigned once at admission and never changes. A name can be corrected. That is exactly{" "}
        <code>final</code> versus a normal field.
      </p>
      <Figure
        caption={
          <>
            <code>final</code> on <code>kunal</code> locks the <em>arrow</em>, not the object. The object's <code>name</code>{" "}
            can change; its <code>final</code> field <code>rno</code> cannot; the arrow cannot be moved to a new object.
          </>
        }
      >
        <Mem
          code="final"
          frames={[{ title: "main()", slots: [{ name: "final kunal", to: 0, tone: "amber", line: 14 }] }]}
          heap={[
            { title: "Student", fields: ["final rno = 10", 'name = "Kunal Kushwaha"'], line: "2,6,15" },
            { title: 'Student "Rahul"', tone: "red", dashed: true, line: 16 },
          ]}
          extra={
            <>
              <Arrow d="M212 80 C 240 80, 240 150, 278 150" tone="red" head="red" dashed />
              <T x={120} y={150} kind="r">
                ✗ compile error
              </T>
            </>
          }
          label="A final reference to a Student"
        />
      </Figure>

      <Code id="final" code={FINAL_CODE} hl="2,14" output="Kunal Kushwaha 10 100" />

      <Compare>
        <Side kind="good" title="Change the object: allowed">
          <Code id="f-ok" code={`kunal.name = "Kunal Kushwaha";`} />
          <p>
            <L code="final" line={15} /> edits a field of the object. The reference still points to the same object.
          </p>
        </Side>
        <Side kind="bad" title="Repoint the reference: compile error">
          <Code
            id="f-bad"
            code={`kunal = new Student("Rahul", 11);`}
            outputKind="compile"
            output={`Main.java:16: error: cannot assign a value to final variable kunal`}
          />
          <p>
            This is <L code="final" line={16} /> uncommented: <code>kunal</code> was already assigned on <L code="final" line={14} />.
          </p>
        </Side>
      </Compare>

      <Points>
        <li>
          <strong>final variable:</strong> assigned once. For a primitive that freezes the value; for a reference it freezes
          only <em>which</em> object, not the object's contents.
        </li>
        <li>
          <strong>final field:</strong> must be assigned by the end of every constructor (<L code="final" line={6} />), or in its
          declaration or an initialiser block. Older tutorials say "must be initialised when declared", which is stricter than
          Java requires.
        </li>
        <li>
          <strong>final method:</strong> can't be overridden. <strong>final class:</strong> can't be extended (<code>String</code>,{" "}
          <code>Integer</code>). Both come back in <a href="#/oop-java/inheritance">OOP 3</a>.
        </li>
        <li>
          In one line: <em>final means "this can't change in this particular way"</em>. A <code>final</code> reference doesn't
          make an object immutable.
        </li>
      </Points>

      <h2>Garbage collection</h2>
      <p>
        You never delete objects in Java. When nothing references an object any more, the garbage collector <em>may</em> reclaim
        its memory, at a time the JVM chooses. Create objects in a loop and you will see that the collector doesn't run at all
        for small workloads.
      </p>
      <Stepper code="gc" after={<Code id="gc" code={GC_CODE} hl="10" output="Rahul" />}>
        <Step line={8} caption={<><code>a</code> refers to Kunal's object.</>}>
          <Mem code="gc" frames={[{ title: "main()", slots: [{ name: "a", to: 0, tone: "blue" }] }]} heap={[{ title: "Student", fields: ['name = "Kunal"'] }]} label="a refers to Kunal" />
        </Step>
        <Step line={9} caption={<><code>b</code> refers to Rahul's object. Two objects, each reachable.</>}>
          <Mem code="gc" frames={[{ title: "main()", slots: [{ name: "a", to: 0 }, { name: "b", to: 1, tone: "blue" }] }]} heap={[{ title: "Student", fields: ['name = "Kunal"'] }, { title: "Student", fields: ['name = "Rahul"'] }]} label="Two reachable objects" />
        </Step>
        <Step line={10} caption={<><code>a = b</code>: now both arrows point at Rahul. Nothing points at Kunal's object, so it is <strong>eligible</strong> for GC. It is not freed yet; the JVM decides when.</>}>
          <Mem code="gc" frames={[{ title: "main()", slots: [{ name: "a", to: 1, tone: "amber" }, { name: "b", to: 1 }] }]} heap={[{ title: "Student", fields: ['name = "Kunal"'], label: "ELIGIBLE FOR GC", tone: "red", dashed: true }, { title: "Student", fields: ['name = "Rahul"'] }]} label="Kunal's object is unreachable" />
        </Step>
        <Step line={11} caption={<><code>b = null</code> removes one arrow, but Rahul's object is still reachable through <code>a</code>, so it stays.</>}>
          <Mem code="gc" frames={[{ title: "main()", slots: [{ name: "a", to: 1 }, { name: "b", val: "null", tone: "amber" }] }]} heap={[{ title: "Student", fields: ['name = "Kunal"'], label: "ELIGIBLE FOR GC", tone: "red", dashed: true }, { title: "Student", fields: ['name = "Rahul"'] }]} label="Rahul still reachable through a" />
        </Step>
        <Step line="12-13" caption={<>It prints <code>Rahul</code>. When <code>main</code> ends, its frame disappears, and with no arrows left both objects become eligible.</>}>
          <Mem code="gc" frames={[]} heap={[{ title: "Student", fields: ['name = "Kunal"'], tone: "red", dashed: true }, { title: "Student", fields: ['name = "Rahul"'], tone: "red", dashed: true }]} label="Frame gone, both objects eligible" />
        </Step>
      </Stepper>

      <Callout kind="modern" title="Older Java vs. modern Java">
        <p>
          Older Java code uses <code>finalize()</code> as a destructor-like hook. It has been deprecated since Java 9 and marked
          for removal since Java 18 (JEP 421): it may never run, it slows the collector, and it isn't a destructor. To release
          files, sockets or connections, use <code>try</code>-with-resources with <code>AutoCloseable</code> (or{" "}
          <code>java.lang.ref.Cleaner</code> as a safety net). In an interview, say exactly that. Likewise,{" "}
          <code>new Integer(45)</code> is deprecated; use autoboxing or <code>Integer.valueOf(45)</code>.
        </p>
      </Callout>

      <Code
        id="conn"
        code={CONN_CODE}
        hl="9"
        output={`open
query
closed, guaranteed`}
      />
      <p>
        <L code="conn" line={9} /> opens the connection in the <code>try</code> header. When the block ends on{" "}
        <L code="conn" line={11} />, Java calls <L code="conn" line={4}>close()</L> for you, even if <code>query()</code> had
        thrown. Cleanup is tied to the code block, not to the garbage collector.
      </p>

      <Recap
        items={[
          <>Wrappers make primitives into objects. Autoboxing converts for you; compare wrappers with <code>equals()</code>, not <code>==</code>.</>,
          <>Java is always pass-by-value. For objects the value is a reference: you can change the object, not the caller's variable.</>,
          <><code>final</code> on a reference locks which object it points to, not the object's contents.</>,
          <>An object with no references left is eligible for GC; when it is collected is up to the JVM. Use try-with-resources, never <code>finalize()</code>.</>,
        ]}
      />
    </>
  );
}

export const CLASSES: Lesson[] = [
  {
    id: "why-classes",
    title: "Why Classes Exist",
    module: "OOP 1 · Classes & Objects",
    heading: "Why classes exist",
    lede: "A class is a named group of properties and functions. In practice, it lets you invent your own data type.",
    meta: (
      <span>
        <b>Level:</b> Beginner
      </span>
    ),
    Body: WhyClassesBody,
  },
  {
    id: "objects-memory",
    title: "Objects, new & Memory",
    module: "OOP 1 · Classes & Objects",
    heading: (
      <>
        Objects, <code>new</code> and memory
      </>
    ),
    lede: "A variable of a class type never holds the object. It holds a reference to it. Most OOP confusion goes away once that picture is clear.",
    meta: (
      <span>
        <b>Level:</b> Beginner
      </span>
    ),
    Body: ObjectsMemoryBody,
  },
  {
    id: "constructors",
    title: "Constructors & this",
    module: "OOP 1 · Classes & Objects",
    heading: (
      <>
        Constructors and <code>this</code>
      </>
    ),
    lede: (
      <>
        A constructor is the code that runs when an object is created. <code>this</code> is the object it is running for.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Beginner
      </span>
    ),
    Body: ConstructorsBody,
  },
  {
    id: "wrappers-final",
    title: "Wrappers, final & GC",
    module: "OOP 1 · Classes & Objects",
    heading: (
      <>
        Wrapper classes, <code>final</code> and garbage collection
      </>
    ),
    lede: "Primitives aren't objects in Java. Wrappers let them act like objects, and that introduces some of the most common interview traps.",
    meta: (
      <span>
        <b>Level:</b> Beginner → Intermediate
      </span>
    ),
    Body: WrappersFinalBody,
  },
];
