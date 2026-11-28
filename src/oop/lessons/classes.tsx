import type { ReactNode } from "react";
import {
  Arrow,
  Box,
  Callout,
  Code,
  Compare,
  Deep,
  Exercise,
  Figure,
  Hot,
  L,
  Later,
  Points,
  QA,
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
            student's data. Slot 1 of the drawer is still empty: no card has been put in it yet.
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
        note={<>Line 19 prints <code>[null, null]</code> because the drawer has two slots and no cards in them yet.</>}
      />

      <p>
        <L line="3-7" /> invents a new type: from now on <code>Student</code> is a type just like <code>int</code>.{" "}
        <L line="12-14" /> is the old way, three arrays that only agree by position. <L line={18} /> makes the drawer: two
        slots, no students yet. <L line={21} /> creates the first real
        object and <L line="22-24" /> fills it in.
      </p>

      <Callout kind="trap" title="Trap">
        <p>
          <code>new Student[2]</code> creates an array of two empty <em>references</em>, not two students. Calling <code>students[1].name</code> before assigning{" "}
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

      <h2>Practice</h2>
      <Exercise
        hint={<>Copy the shape of <code>Student</code>: three fields, then <code>new Book[2]</code> and one <code>new Book()</code> per slot.</>}
        solution={
          <Code
            id="ex-book"
            code={`class Book {
    String title;
    String author;
    double price;
}

public class Main {
    public static void main(String[] args) {
        Book[] shelf = new Book[2];
        shelf[0] = new Book();
        shelf[0].title = "Wings of Fire"; shelf[0].author = "A. P. J. Abdul Kalam"; shelf[0].price = 299;
        shelf[1] = new Book();
        shelf[1].title = "Godaan"; shelf[1].author = "Premchand"; shelf[1].price = 199;
        for (Book b : shelf) {
            System.out.println(b.title + " by " + b.author + ", Rs " + b.price);
        }
    }
}`}
            output={`Wings of Fire by A. P. J. Abdul Kalam, Rs 299.0
Godaan by Premchand, Rs 199.0`}
          />
        }
      >
        <p>
          The college library keeps a title, an author and a price for each book. Write a <code>Book</code> class, put two books
          in a <code>Book[] shelf</code>, and print each one as <code>Godaan by Premchand, Rs 199.0</code>.
        </p>
      </Exercise>
      <Exercise
        hint={<>An empty slot holds <code>null</code>. Check for it before you use the dot.</>}
        solution={
          <Code
            id="ex-shelf"
            code={`class Book { String title; }

public class Main {
    public static void main(String[] args) {
        Book[] shelf = new Book[3];
        shelf[0] = new Book();
        shelf[0].title = "Godaan";
        for (int i = 0; i < shelf.length; i++) {
            if (shelf[i] == null) {
                System.out.println("slot " + i + ": empty");
            } else {
                System.out.println("slot " + i + ": " + shelf[i].title);
            }
        }
    }
}`}
            output={`slot 0: Godaan
slot 1: empty
slot 2: empty`}
          />
        }
      >
        <p>
          Make a <code>Book[] shelf = new Book[3]</code> and fill only slot 0. Print every slot's title without crashing: an empty
          slot should print <code>empty</code>. (Printing <code>shelf[1].title</code> directly would throw a{" "}
          <code>NullPointerException</code>.)
        </p>
      </Exercise>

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
        note={
          <>
            Line 13 prints the defaults, except <code>marks</code>, which the initialiser on line 4 already set. Line 24 is{" "}
            <code>true</code> because <code>==</code> on references asks "same object?". Line 25 makes two separate objects, so
            it is <code>false</code>.
          </>
        }
      />

      <p>
        <L line={15} /> copies the <em>reference</em>, so <L line={16} /> and <L line={17} /> talk to the same object.{" "}
        <code>==</code> on references (<L line={24} />, <L line={25} />) asks "is it the same object?", not "same values?".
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
        <Step line="16-17" caption={<>Writing through <code>one</code> changes the only object there is, so reading through <code>two</code> sees the change.</>}>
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

      <Callout kind="modern" title="Where exactly do fields live?">
        <p>
          "Objects on the heap, references on the stack" is true for <em>local variables</em>. A reference stored in a field or
          array element lives on the heap, inside that object or array. Primitive fields are on the heap too, which is why{" "}
          <code>rno = 15</code> is drawn inside Rahul's object above. Only locals live in the stack frame.
        </p>
      </Callout>

      <h2>Interview questions</h2>
      <QA level="basic" q="In how many ways can you create an object in Java?">
        <p>
          Four, and interviewers only want the names: <code>new</code> (what you use every day), <strong>reflection</strong>{" "}
          (creating an object from a class name at run time), <strong>cloning</strong> (copying an existing object with{" "}
          <code>clone()</code>, see <a href="#/oop-java/cloning">Cloning</a>) and <strong>deserialization</strong> (rebuilding an
          object from bytes saved to a file or sent over a network). Only <code>new</code> matters for this course.
        </p>
      </QA>
      <QA level="basic" q={<>What does <code>Student b = a;</code> copy?</>}>
        <p>
          Only the reference. After it, <code>a</code> and <code>b</code> point at one object, so a change through either is seen
          through both, and <code>a == b</code> is <code>true</code>.
        </p>
      </QA>

      <h2>Practice</h2>
      <Exercise
        hint={<>Make one object, copy the variable, change a field through the copy, then print through the original.</>}
        solution={
          <Code
            id="ex-alias"
            code={`class Student { String name; float marks; }

public class Main {
    public static void main(String[] args) {
        Student a = new Student();
        Student b = a;            // copy the reference
        b.marks = 50;             // change the object through b
        System.out.println(a.marks);
        System.out.println(a == b);
        Student c = new Student();
        c.marks = 50;
        System.out.println(a == c);
    }
}`}
            output={`50.0
true
false`}
          />
        }
      >
        <p>
          Write a short program that <em>proves</em> <code>b = a</code> copies the reference and not the object. Then make a third
          student <code>c</code> with the same marks and show that <code>a == c</code> is <code>false</code>.
        </p>
      </Exercise>
      <Exercise
        title="Draw it"
        hint="Draw one box per new, and one arrow per variable. Move the arrow when a variable is reassigned."
        solution={
          <p>
            Two objects are created, one per <code>new</code>. After <code>y = x;</code> both arrows in <code>main</code>'s frame
            point at the first object. The second object has no arrow left, so nothing can reach it again; Java frees such objects
            for you (see <a href="#/oop-java/wrappers-final">Wrappers, final & GC</a>). The{" "}
            <code>Student</code> class sits once in Metaspace, whatever the number of objects.
          </p>
        }
      >
        <p>
          On paper, draw the stack, heap and Metaspace after this code runs. How many objects exist, and which one can no longer be
          reached?
        </p>
        <Code id="ex-draw" code={`Student x = new Student();
Student y = new Student();
y = x;`} />
      </Exercise>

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
          <code>this(...)</code> calls another constructor of the same class. The classic rule: it must be the first statement,
          so it can't be combined with <code>super(...)</code> (the parent's constructor, met in{" "}
          <a href="#/oop-java/super-order">super & init order</a>).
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
      <Callout kind="modern" title="Modern Java">
        <p>
          "<code>this(...)</code> must be the first statement" holds up to Java 24. Java 25's flexible constructor bodies (JEP
          513) allow statements before <code>this(...)</code> or <code>super(...)</code>, such as checking an argument, as long
          as they don't use <code>this</code>. For interviews, give the classic rule and mention the change.
        </p>
        <Code
          id="flex"
          code={`Student(int rno) {
    if (rno <= 0) throw new IllegalArgumentException("bad rno " + rno);   // allowed first since Java 25
    this(rno, "unknown", 0.0f);
}`}
        />
      </Callout>
      <Callout kind="warn" title="this(...) never makes a second object">
        <p>
          <code>this(...)</code> runs the other constructor on the <em>same</em> object; only one object is created, as the
          stepper shows. Also, a copy constructor like the one above is a <em>shallow</em> copy: if a field were an array or
          list, both objects would share it (see <a href="#/oop-java/cloning">Cloning</a>).
        </p>
      </Callout>

      <h2>Practice</h2>
      <Exercise
        hint={<>Write the <code>(width, height)</code> constructor first. The other two can hand over to it with <code>this(...)</code>.</>}
        solution={
          <Code
            id="ex-rect"
            code={`class Rectangle {
    int width, height;

    Rectangle() {
        this(1, 1);                       // a 1 x 1 square by default
    }
    Rectangle(int width, int height) {
        this.width = width;
        this.height = height;
    }
    Rectangle(Rectangle other) {
        this(other.width, other.height);  // copy, reusing the main constructor
    }
    int area() { return width * height; }
}

public class Main {
    public static void main(String[] args) {
        Rectangle a = new Rectangle();
        Rectangle b = new Rectangle(4, 5);
        Rectangle c = new Rectangle(b);
        c.width = 10;                     // the copy is independent
        System.out.println(a.area() + " " + b.area() + " " + c.area());
    }
}`}
            output="1 20 50"
          />
        }
      >
        <p>
          Write a <code>Rectangle</code> class with a no-arg constructor (a 1 × 1 square), a <code>(width, height)</code>{" "}
          constructor and a copy constructor. Chain them with <code>this(...)</code> so the fields are assigned in only one place.
          Add <code>area()</code> and show that changing the copy leaves the original alone.
        </p>
      </Exercise>
      <Exercise
        hint="Which name does the nearest declaration win for: the field or the parameter?"
        solution={
          <>
            <p>
              Both lines assign a parameter to itself, so the fields keep their defaults and it prints <code>null 0.0</code>. Add{" "}
              <code>this.</code> on the left:
            </p>
            <Code
              id="ex-fix"
              code={`Book(String title, double price) {
    this.title = title;
    this.price = price;
}`}
            />
            <p>
              Now <code>new Book("Godaan", 199)</code> prints <code>Godaan 199.0</code>.
            </p>
          </>
        }
      >
        <p>
          This constructor compiles, but <code>new Book("Godaan", 199)</code> ends up with <code>title == null</code>. Say what it
          prints and fix it.
        </p>
        <Code id="ex-bug" code={`Book(String title, double price) {
    title = title;
    price = price;
}`} />
      </Exercise>
      <Exercise
        hint={<>The method changes the field, then ends with <code>return this;</code>. Its return type is <code>Counter</code>.</>}
        solution={
          <Code
            id="ex-chain"
            code={`class Counter {
    int value;
    Counter add(int n) {
        this.value += n;
        return this;          // hand back the same object
    }
}

public class Main {
    public static void main(String[] args) {
        Counter c = new Counter().add(2).add(3).add(10);
        System.out.println(c.value);
    }
}`}
            output="15"
          />
        }
      >
        <p>
          Write a <code>Counter</code> whose <code>add(int n)</code> returns the counter itself, so that{" "}
          <code>new Counter().add(2).add(3).add(10)</code> works in one line and leaves <code>value</code> at 15.
        </p>
      </Exercise>

      <Recap
        items={[
          <>A constructor has the class's name and no return type. Write any constructor and the free no-arg one is gone.</>,
          <><code>this(...)</code> runs another constructor on the same object. Classically it must come first; Java 25 relaxes that.</>,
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

const FINAL_CODE = `class Locker {
    final int number;              // a "blank final": no value yet...
    int coins;
    Locker(int number, int coins) {
        this.number = number;      // ...so the constructor must assign it exactly once
        this.coins = coins;
    }
}

public class Main {
    static final int MAX_COINS = 500;          // constant: ALL_CAPS by convention

    public static void main(String[] args) {
        final Locker mine = new Locker(42, 1);
        mine.coins = 99;                       // allowed: the OBJECT can change
        // mine = new Locker(7, 0);            // not allowed: the REFERENCE can't
        // mine.number = 43;                   // not allowed: the field is final
        System.out.println(mine.number + " " + mine.coins + " " + MAX_COINS);
    }
}`;

const GC_CODE = `class Locker {
    String owner;
    Locker(String owner) { this.owner = owner; }
}

public class Main {
    public static void main(String[] args) {
        Locker a = new Locker("Kunal");
        Locker b = new Locker("Rahul");
        a = b;              // Kunal's locker: no keys left
        b = null;           // Rahul's locker: still reachable through a
        System.out.println(a.owner);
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
        title="Your school locker and its keys"
        cast={[
          ["Locker", "a school locker: a number painted on the door that never changes (final), and some coins inside"],
          ["Locker mine", "your key to it. A variable holds a key (a reference), never the locker itself"],
          ["mutate(l), reassign(l)", "two friends, each handed a copy of your key"],
          ["Integer", "a sealed coin bag: the amount inside can never change"],
          ["garbage collector", "the caretaker who empties any locker that nobody holds a key to"],
        ]}
      >
        <p>
          You give a friend a copy of your locker key. They can open <em>your</em> locker and add coins, and you'll see them. But
          if they swap their copy for a key to some other locker, your key still opens your old one. The number on your door can
          never be repainted. And a locker that nobody has a key to any more gets emptied by the caretaker.
        </p>
      </Scenario>

      <h2>
        Why primitives don't use <code>new</code>
      </h2>
      <p>
        <code>int</code>, <code>double</code>, <code>boolean</code> and the rest are plain values, kept small and fast. Each has
        a wrapper class (<code>Integer</code>, <code>Double</code>, <code>Boolean</code>…) that is a real object with methods.
      </p>
      <p>
        Java converts between them automatically: <strong>autoboxing</strong> (<code>Integer n = 45;</code>) and{" "}
        <strong>unboxing</strong> (<code>int x = n;</code>). Collections only hold objects, so <code>{"List<int>"}</code> isn't
        allowed; you write <code>{"List<Integer>"}</code>. An <code>Integer</code> is like a sealed coin bag: you can't change
        the amount inside, only get a different bag.
      </p>
      <Callout kind="trap" title="Trap · Integer cache">
        <p>
          <code>Integer a = 127, b = 127; a == b</code> is <code>true</code>, but with 128 it's <code>false</code>. Autoboxing
          reuses ready-made objects for −128 to 127, and <code>==</code> compares references. Compare wrappers with{" "}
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
        A method gets a <em>copy</em> of whatever you pass. For an object, that copy is a copy of the reference: a copy of your
        key. So a method can change the locker the key opens, but it can't make <em>your</em> key open a different locker.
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
        <Step line={16} caption={<><code>swap</code> returns and its frame is gone, with its swapped copies. <code>main</code>'s own <code>a</code> and <code>b</code> never moved.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "a", to: 0, tone: "green" }, { name: "b", to: 1, tone: "green" }] }]} heap={[I10, I20]} label="Back in main, nothing swapped" />
        </Step>
        <Step line={18} caption={<>Now a locker: <code>mine</code> refers to a <code>Locker</code> holding 1 coin.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0, tone: "blue" }] }]} heap={[{ title: "Locker", fields: ["coins = 1"] }]} label="mine refers to a Locker" />
        </Step>
        <Step line="10,19" caption={<><code>reassign</code> points its copy <code>l</code> at a brand-new locker. <code>mine</code> still points at the old one.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0 }] }, { title: "reassign()", tone: "blue", slots: [{ name: "l", to: 1, tone: "amber" }] }]} heap={[{ title: "Locker", fields: ["coins = 1"] }, { title: "Locker", fields: ["coins = 99"], tone: "amber" }]} label="reassign repoints its copy" />
        </Step>
        <Step line={20} caption={<><code>reassign</code> returns. Nothing refers to the 99-coin locker any more, and <code>mine</code> still points at the old one.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0, tone: "green" }] }]} heap={[{ title: "Locker", fields: ["coins = 1"] }, { title: "Locker", fields: ["coins = 99"], label: "UNREACHABLE", tone: "red", dashed: true }]} label="The new Locker is unreachable" />
        </Step>
        <Step line="11,21" caption={<><code>mutate</code>'s copy <code>l</code> points at the <em>same</em> locker as <code>mine</code>, and changes what's inside.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0 }] }, { title: "mutate()", tone: "blue", slots: [{ name: "l", to: 0, tone: "blue" }] }]} heap={[{ title: "Locker", fields: ["coins = 99"], tone: "amber" }]} label="mutate changes the shared object" />
        </Step>
        <Step line={22} caption={<>Back in <code>main</code>, <code>mine</code> sees the change: <code>99</code>.</>}>
          <Mem code="pass-s" frames={[{ title: "main()", slots: [{ name: "mine", to: 0, tone: "green" }] }]} heap={[{ title: "Locker", fields: ["coins = 99"] }]} label="main sees 99" />
        </Step>
      </Stepper>

      <Deep title="Why the Integer swap really fails">
        <p>
          You may hear that the swap fails "because Integer is a final class". The real reason is pass-by-value, and the{" "}
          <code>Locker</code> lines prove it: <code>Locker</code> isn't final, and reassigning still has no effect (
          <L code="pass" line={19} />). <code>final class</code> only means "can't be subclassed". <code>Integer</code> is also
          immutable, so there's no setter you could use instead.
        </p>
      </Deep>

      <h2>
        <code>final</code>
      </h2>
      <p>
        Your locker's number is painted on once and never changes. The coins inside change all the time. That is exactly{" "}
        <code>final</code> versus a normal field.
      </p>
      <Figure
        caption={
          <>
            <code>final</code> on <code>mine</code> locks the <em>arrow</em>, not the object. The locker's <code>coins</code>{" "}
            can change; its <code>final</code> field <code>number</code> cannot; the arrow cannot be moved to a new locker.
          </>
        }
      >
        <Mem
          code="final"
          frames={[{ title: "main()", slots: [{ name: "final mine", to: 0, tone: "amber", line: 14 }] }]}
          heap={[
            { title: "Locker", fields: ["final number = 42", "coins = 99"], line: "2,5,15" },
            { title: "Locker 7", tone: "red", dashed: true, line: 16 },
          ]}
          extra={
            <>
              <Arrow d="M212 80 C 240 80, 240 150, 278 150" tone="red" head="red" dashed />
              <T x={120} y={150} kind="r">
                ✗ compile error
              </T>
            </>
          }
          label="A final reference to a Locker"
        />
      </Figure>

      <Code id="final" code={FINAL_CODE} hl="2,14" output="42 99 500" />

      <Compare>
        <Side kind="good" title="Change the object: allowed">
          <Code id="f-ok" code={`mine.coins = 99;`} />
          <p>
            <L code="final" line={15} /> edits a field of the object. The reference still points to the same locker.
          </p>
        </Side>
        <Side kind="bad" title="Repoint the reference: compile error">
          <Code
            id="f-bad"
            code={`mine = new Locker(7, 0);`}
            outputKind="compile"
            output={`Main.java:16: error: cannot assign a value to final variable mine`}
          />
          <p>
            This is <L code="final" line={16} /> uncommented: <code>mine</code> was already assigned on <L code="final" line={14} />.
            Uncommenting <L code="final" line={17} /> fails the same way, for the final field <code>number</code>.
          </p>
        </Side>
      </Compare>

      <Points>
        <li>
          <strong>final variable:</strong> assigned once. For a primitive that freezes the value; for a reference it freezes
          only <em>which</em> object, not the object's contents.
        </li>
        <li>
          <strong>final field:</strong> must be assigned exactly once, by the end of every constructor (
          <L code="final" line={5} />), or in its declaration.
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
        its memory, at a time the JVM chooses. Like the caretaker, it only empties lockers that nobody holds a key to.
      </p>
      <Stepper code="gc" after={<Code id="gc" code={GC_CODE} hl="10" output="Rahul" />}>
        <Step line={8} caption={<><code>a</code> refers to Kunal's locker.</>}>
          <Mem code="gc" frames={[{ title: "main()", slots: [{ name: "a", to: 0, tone: "blue" }] }]} heap={[{ title: "Locker", fields: ['owner = "Kunal"'] }]} label="a refers to Kunal's locker" />
        </Step>
        <Step line={9} caption={<><code>b</code> refers to Rahul's locker. Two objects, each reachable.</>}>
          <Mem code="gc" frames={[{ title: "main()", slots: [{ name: "a", to: 0 }, { name: "b", to: 1, tone: "blue" }] }]} heap={[{ title: "Locker", fields: ['owner = "Kunal"'] }, { title: "Locker", fields: ['owner = "Rahul"'] }]} label="Two reachable objects" />
        </Step>
        <Step line={10} caption={<><code>a = b</code>: now both arrows point at Rahul's locker. Nothing points at Kunal's, so it is <strong>eligible</strong> for GC. It is not freed yet; the JVM decides when.</>}>
          <Mem code="gc" frames={[{ title: "main()", slots: [{ name: "a", to: 1, tone: "amber" }, { name: "b", to: 1 }] }]} heap={[{ title: "Locker", fields: ['owner = "Kunal"'], label: "ELIGIBLE FOR GC", tone: "red", dashed: true }, { title: "Locker", fields: ['owner = "Rahul"'] }]} label="Kunal's locker is unreachable" />
        </Step>
        <Step line={11} caption={<><code>b = null</code> removes one arrow, but Rahul's locker is still reachable through <code>a</code>, so it stays.</>}>
          <Mem code="gc" frames={[{ title: "main()", slots: [{ name: "a", to: 1 }, { name: "b", val: "null", tone: "amber" }] }]} heap={[{ title: "Locker", fields: ['owner = "Kunal"'], label: "ELIGIBLE FOR GC", tone: "red", dashed: true }, { title: "Locker", fields: ['owner = "Rahul"'] }]} label="Rahul's locker still reachable through a" />
        </Step>
        <Step line="12-13" caption={<>Line 12 prints through <code>a</code>. When <code>main</code> ends, its frame disappears, and with no arrows left both objects become eligible.</>}>
          <Mem code="gc" frames={[]} heap={[{ title: "Locker", fields: ['owner = "Kunal"'], tone: "red", dashed: true }, { title: "Locker", fields: ['owner = "Rahul"'], tone: "red", dashed: true }]} label="Frame gone, both objects eligible" />
        </Step>
      </Stepper>

      <Callout kind="modern" title="No destructors in Java">
        <p>
          Older code uses <code>finalize()</code> as a destructor-like hook. It has been deprecated since Java 9 and marked for
          removal since Java 18 (JEP 421): it may never run. In an interview, say "Java has no destructors; release files and
          connections with try-with-resources". Likewise, <code>new Integer(45)</code> is deprecated; use autoboxing or{" "}
          <code>Integer.valueOf(45)</code>.
        </p>
      </Callout>

      <Deep title="How try-with-resources hands back the key">
        <p>
          Some objects hold something outside Java's memory, like an open file or a database connection: a borrowed lab key that
          must always be returned. Waiting for the garbage collector is no good, because it may never run. Instead the class
          promises a <code>close()</code> method by writing{" "}
          <Later href="#/oop-java/interfaces" lesson="Interfaces">
            <code>implements AutoCloseable</code> (read it as "this class has a <code>close()</code> method")
          </Later>
          , and{" "}
          <Later href="#/oop-java/polymorphism" lesson="Polymorphism">
            <code>@Override</code> (a label asking the compiler to check that <code>close()</code> really is that promised method)
          </Later>{" "}
          marks it.
        </p>
        <Code
          id="conn"
          code={CONN_CODE}
          hl="9"
          output={`open
query
closed, guaranteed`}
        />
        <p>
          <L code="conn" line={9} /> opens the connection in the{" "}
          <Later href="#/oop-java/exceptions" lesson="Exception Handling">
            <code>try</code> header
          </Later>
          . When the block ends on <L code="conn" line={11} />, Java calls <L code="conn" line={4}>close()</L> for you, even if{" "}
          <code>query()</code> had thrown an error. Cleanup is tied to the code block, not to the garbage collector.{" "}
          <code>java.lang.ref.Cleaner</code> exists as a last-resort safety net.
        </p>
      </Deep>

      <h2>Practice</h2>
      <Exercise
        hint="One version takes an int, the other a Locker. Which one gets a copy of a number, and which a copy of a key?"
        solution={
          <Code
            id="ex-coins"
            code={`class Locker {
    int coins;
    Locker(int coins) { this.coins = coins; }
}

public class Main {
    static void addCoins(int coins, int n) { coins += n; }        // changes a copy of the number
    static void addCoins(Locker l, int n)  { l.coins += n; }      // changes the shared object

    public static void main(String[] args) {
        int pocket = 5;
        addCoins(pocket, 10);
        System.out.println(pocket);

        Locker mine = new Locker(5);
        addCoins(mine, 10);
        System.out.println(mine.coins);
    }
}`}
            output={`5
15`}
          />
        }
      >
        <p>
          Write two methods named <code>addCoins</code>: one takes an <code>int coins</code>, the other a <code>Locker</code>. Both
          add <code>n</code>. Call each with 5 coins and <code>n = 10</code>, print the caller's value, and explain why only one
          caller sees 15.
        </p>
      </Exercise>
      <Exercise
        hint={<>Think about what <code>final</code> promises about the field after the constructor has run.</>}
        solution={
          <>
            <p>It doesn't compile. A final field can be assigned only once, and the constructor already did it:</p>
            <Code
              id="ex-final"
              code={`class Locker {
    final int number;
    Locker(int number) { this.number = number; }
    void setNumber(int n) { number = n; }
}`}
              outputKind="compile"
              output={`Main.java:4: error: cannot assign a value to final variable number
    void setNumber(int n) { number = n; }
                            ^`}
            />
            <p>Remove the setter. To "change" the number, the school issues a new locker.</p>
          </>
        }
      >
        <p>
          Give <code>Locker</code> a <code>final int number</code> set in the constructor, then try to add a{" "}
          <code>setNumber(int n)</code> method. Predict the compiler's answer before you run it.
        </p>
      </Exercise>
      <Exercise
        hint={<><code>==</code> on two <code>Integer</code>s compares objects. Which method compares values?</>}
        solution={
          <Code
            id="ex-int"
            code={`public class Main {
    static boolean sameCoins(Integer a, Integer b) {
        return a.equals(b);          // compares the values, not the objects
    }

    public static void main(String[] args) {
        Integer x = 1000, y = 1000;
        System.out.println(x == y);            // two different objects
        System.out.println(sameCoins(x, y));
    }
}`}
            output={`false
true`}
          />
        }
      >
        <p>
          Write <code>sameCoins(Integer a, Integer b)</code> that returns <code>true</code> when two coin bags hold the same amount.
          Test it with 1000 and 1000, and print <code>x == y</code> next to it to see why <code>==</code> is the wrong tool.
        </p>
      </Exercise>

      <Recap
        items={[
          <>Wrappers make primitives into objects. Autoboxing converts for you; compare wrappers with <code>equals()</code>, not <code>==</code>.</>,
          <>Java is always pass-by-value. For objects the value is a reference: you can change the object, not the caller's variable.</>,
          <><code>final</code> on a reference locks which object it points to, not the object's contents.</>,
          <>An object with no references left is eligible for GC; when it is collected is up to the JVM. Java has no destructors: don't rely on <code>finalize()</code>.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 5 · Strings, the pool & StringBuilder                        */
/* ------------------------------------------------------------------ */

// Every snippet in this lesson was compiled and run on Java 26; outputs are pasted from those runs.

const POOL_CODE = `public class Main {
    public static void main(String[] args) {
        String a = "Kunal";                 // literal: taken from the pool
        String b = "Kunal";                 // same literal: the same pool object
        String c = new String("Kunal");     // new: always a fresh heap object
        String d = c.intern();              // the pool's object with c's text

        System.out.println(a == b);
        System.out.println(a == c);
        System.out.println(a.equals(c));
        System.out.println(a == d);
    }
}`;

const FOLD_CODE = `public class Main {
    public static void main(String[] args) {
        String full = "Kunal";
        String first = "Ku";
        final String part = "Ku";

        System.out.println(full == "Ku" + "nal");      // two literals: javac joins them
        System.out.println(full == first + "nal");     // a variable: joined at run time
        System.out.println(full == part + "nal");      // final + literal: still a constant
        System.out.println(full == (first + "nal").intern());
    }
}`;

const IMMUT_CODE = `public class Main {
    public static void main(String[] args) {
        String name = "kunal";
        name.toUpperCase();                  // returns a new String... thrown away
        System.out.println(name);

        String upper = name.toUpperCase();   // keep the new object
        System.out.println(upper);

        String alias = name;                 // two references, one object
        name = name + " kushwaha";           // name now points at a NEW object
        System.out.println(alias);
        System.out.println(name);
    }
}`;

const HASHKEY_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Map<String, Integer> marks = new HashMap<>();
        String kunal = "Kunal";
        marks.put(kunal, 90);
        // kunal can't be changed in place, so its hash and bucket never move
        System.out.println(marks.get("Kunal"));

        Map<List<String>, Integer> teams = new HashMap<>();
        List<String> key = new ArrayList<>(List.of("Kunal"));
        teams.put(key, 1);
        key.add("Rahul");                    // a mutable key changes AFTER it was stored
        System.out.println(teams.get(key));
        System.out.println(teams.size());
    }
}`;

const CHECK_CODE = `void openReport(String path) throws IOException {
    if (!path.startsWith("/reports/")) throw new SecurityException(path);
    // If Strings could change, another thread holding this same object
    // could turn it into "/etc/passwd" right here, after the check passed.
    System.out.println(Files.readString(Path.of(path)));
}`;

const LOOP_CODE = `public class Main {
    public static void main(String[] args) {
        int n = 100_000;

        long t0 = System.nanoTime();
        String s = "";
        for (int i = 0; i < n; i++) {
            s += "x";                        // copies the whole string every time
        }
        long t1 = System.nanoTime();

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) {
            sb.append("x");                  // writes into one growing buffer
        }
        String built = sb.toString();
        long t2 = System.nanoTime();

        System.out.println("String +=      " + (t1 - t0) / 1_000_000 + " ms, length " + s.length());
        System.out.println("StringBuilder  " + (t2 - t1) / 1_000_000 + " ms, length " + built.length());
    }
}`;

const PLUS_CODE = `System.out.println(1 + 2 + "3" + 4 + 5);
System.out.println("Sum: " + (4 + 5));`;

const BUILDER_CODE = `public class Main {
    public static void main(String[] args) {
        StringBuilder sb = new StringBuilder("Kunal");
        sb.append(" Kushwaha").append(", roll ").append(15);   // append returns sb: chainable
        System.out.println(sb);

        sb.insert(0, "Mr ");
        sb.setCharAt(3, 'k');
        sb.deleteCharAt(sb.length() - 1);
        System.out.println(sb);

        System.out.println(new StringBuilder("Kunal").reverse());
        String done = sb.toString();         // freeze it into an immutable String
        System.out.println(done.length() + " " + sb.capacity());
    }
}`;

const RACE_CODE = `public class Main {
    static void fill(Appendable out) throws InterruptedException {
        Runnable job = () -> {               // 100,000 appends...
            for (int i = 0; i < 100_000; i++) {
                try { out.append('x'); } catch (Exception e) { System.out.println("  " + e); return; }
            }
        };
        Thread t1 = new Thread(job), t2 = new Thread(job);   // ...by each of two threads
        t1.start(); t2.start();
        t1.join(); t2.join();
    }

    public static void main(String[] args) throws InterruptedException {
        StringBuilder builder = new StringBuilder();
        fill(builder);
        System.out.println("StringBuilder length " + builder.length());

        StringBuffer buffer = new StringBuffer();
        fill(buffer);
        System.out.println("StringBuffer  length " + buffer.length());
    }
}`;

function StringsBody() {
  const POOLED: Obj = { title: 'String "Kunal"', label: "STRING POOL", tone: "green" };
  const FRESH: Obj = { title: 'String "Kunal"', label: "OUTSIDE THE POOL" };
  return (
    <>
      <Scenario
        title="The college notice board"
        cast={[
          ['"Kunal" (a literal)', "a laminated sheet pinned on the notice board"],
          ["string pool", "the notice board: one sheet per distinct text, shared by everyone"],
          ['new String("Kunal")', "asking the print room for your own copy, even though the board has one"],
          ["intern()", "\"is this text on the board? Then point me at the board's sheet\""],
          ["StringBuilder", "a whiteboard: edit freely, print once at the end"],
        ]}
      >
        <p>
          The college pins one laminated sheet per notice, and every student who needs it looks at that same sheet. Nobody can
          scribble on a laminated sheet, so it's safe for hundreds of students to share it. Anyone can still ask the print room
          for a private copy: a different piece of paper with the same words. For a long notice, the office drafts on a
          whiteboard and prints once.
        </p>
      </Scenario>

      <h2>Two ways to make a String</h2>
      <p>
        <code>String</code> is a class, so every string is an object on the heap. Java gives it one shortcut no other class has:
        the <strong>literal</strong> <code>"Kunal"</code>.
      </p>
      <p>
        Literals come from the <strong>string pool</strong>: a table of shared String objects, one per distinct text.{" "}
        <code>new String(...)</code> skips the pool and always makes a fresh object.
      </p>

      <Stepper
        code="pool"
        after={
          <Code
            id="pool"
            code={POOL_CODE}
            hl="3-6"
            output={`true
false
true
true`}
          />
        }
      >
        <Step line={3} caption={<>The first time this line runs, the JVM looks up <code>"Kunal"</code> in the pool, doesn't find it, adds it, and stores a reference in <code>a</code>.</>}>
          <Mem code="pool" frames={[{ title: "main()", slots: [{ name: "a", to: 0, tone: "blue" }] }]} heap={[POOLED]} label="a refers to the pooled Kunal" />
        </Step>
        <Step line={4} caption={<>Same text, so the pool hands back the <em>same</em> object. No new String is created: <code>a</code> and <code>b</code> are two arrows to one sheet.</>}>
          <Mem code="pool" frames={[{ title: "main()", slots: [{ name: "a", to: 0 }, { name: "b", to: 0, tone: "blue" }] }]} heap={[POOLED]} label="a and b share the pooled Kunal" />
        </Step>
        <Step line={5} caption={<><code>new</code> always allocates a fresh object outside the pool, even though the pool already has <code>"Kunal"</code>. It copies the pooled text.</>}>
          <Mem code="pool" frames={[{ title: "main()", slots: [{ name: "a", to: 0 }, { name: "b", to: 0 }, { name: "c", to: 1, tone: "blue" }] }]} heap={[POOLED, { ...FRESH, tone: "amber" }]} label="c refers to a new object outside the pool" />
        </Step>
        <Step line={6} caption={<><code>intern()</code> looks up <code>c</code>'s text in the pool and returns the pool's object (adding the text first if it were missing). It doesn't change <code>c</code>.</>}>
          <Mem code="pool" frames={[{ title: "main()", slots: [{ name: "a", to: 0 }, { name: "b", to: 0 }, { name: "c", to: 1 }, { name: "d", to: 0, tone: "blue" }] }]} heap={[POOLED, FRESH]} label="d refers to the pooled Kunal" />
        </Step>
        <Step line="8-11" caption={<><code>==</code> compares arrows. <code>a</code>, <code>b</code> and <code>d</code> point at one object, so <code>a == b</code> and <code>a == d</code> are <code>true</code>; <code>c</code> points elsewhere, so <code>a == c</code> is <code>false</code>. <code>equals()</code> compares the characters, so <code>a.equals(c)</code> is <code>true</code>.</>}>
          <Mem code="pool" frames={[{ title: "main()", slots: [{ name: "a", to: 0, tone: "green" }, { name: "b", to: 0, tone: "green" }, { name: "c", to: 1, tone: "amber" }, { name: "d", to: 0, tone: "green" }] }]} heap={[POOLED, FRESH]} label="Comparing the four references" />
        </Step>
      </Stepper>

      <Callout kind="trap" title={<>Trap · how many objects does <code>new String("Kunal")</code> create?</>}>
        <p>
          Up to <strong>two</strong>: the pooled <code>"Kunal"</code> for the literal, if the pool doesn't have it yet, plus the new
          object outside the pool (<L code="pool" line={5} />). Here the literal is already pooled after{" "}
          <L code="pool" line={3} />, so only one new object is made. In real code, just use the literal.
        </p>
      </Callout>

      <h2>
        <code>==</code> vs <code>equals()</code>
      </h2>
      <p>
        <code>==</code> asks "same object?". <code>equals()</code> asks "same characters?". For text you almost always mean the
        second.
      </p>
      <Callout kind="trap" title={<>Trap · <code>==</code> passes your tests, then fails on real input</>}>
        <p>
          Tests often use literals, and literals share pool objects, so <code>role == "admin"</code> seems to work. Text read from a
          user, a file or a database is built at run time, so the same check silently returns <code>false</code>.
        </p>
        <p>
          Always write <code>"admin".equals(role)</code>. It is also safe when <code>role</code> is <code>null</code>, while{" "}
          <code>role.equals("admin")</code> would throw a <code>NullPointerException</code>.
        </p>
      </Callout>

      <Deep title="Go deeper: where the pool lives, and when + is joined by javac">
        <p>
          Since Java 7 the pooled objects live in the ordinary heap (before that, in a separate area called PermGen), and the
          garbage collector can reclaim them like any other object.
        </p>
        <p>
          A <code>+</code> between two literals is a <strong>constant expression</strong>: javac joins it while compiling, and the
          class file only contains <code>"Kunal"</code>. A <code>+</code> with an ordinary variable runs when the program runs and
          builds a new object. A <code>final</code> variable set to a literal counts as a constant, so it is joined early too.
        </p>
        <Code
          id="fold"
          code={FOLD_CODE}
          hl="7-9"
          output={`true
false
true
true`}
        />
        <p>
          <L code="fold" line={7} /> compares the pooled <code>"Kunal"</code> with itself. <L code="fold" line={8} /> builds{" "}
          <code>"Kunal"</code> at run time: same characters, different object. <L code="fold" line={9} /> is joined by javac because{" "}
          <code>part</code> is <code>final</code>. <L code="fold" line={10} /> interns the run-time result, which returns the pool's
          object.
        </p>
      </Deep>

      <h2>Strings never change</h2>
      <p>
        A String is <strong>immutable</strong>: once created, its characters never change. Methods that look like edits (
        <code>toUpperCase</code>, <code>trim</code>, <code>replace</code>, <code>+</code>) return a <em>new</em> String and leave
        the original alone, like printing a fresh sheet instead of scribbling on the laminated one.
      </p>
      <Code
        id="immut"
        code={IMMUT_CODE}
        hl="4,11"
        output={`kunal
KUNAL
kunal
kunal kushwaha`}
      />
      <Figure
        caption={
          <>
            After <L code="immut" line={11} />. The upper-case copy from <L code="immut" line={4} /> was made and dropped.{" "}
            <code>name = name + " kushwaha"</code> didn't edit <code>"kunal"</code>; it built a new object and moved the{" "}
            <code>name</code> arrow, so <code>alias</code> still sees <code>kunal</code>.
          </>
        }
      >
        <Mem
          code="immut"
          frames={[{ title: "main()", slots: [{ name: "name", to: 3, tone: "amber", line: 11 }, { name: "upper", to: 2, line: 7 }, { name: "alias", to: 0, line: 10 }] }]}
          heap={[
            { title: 'String "kunal"', label: "STRING POOL", tone: "green", line: 3 },
            { title: 'String "KUNAL"', label: "THROWN AWAY", tone: "red", dashed: true, line: 4 },
            { title: 'String "KUNAL"', line: 7 },
            { title: 'String "kunal kushwaha"', tone: "amber", line: 11 },
          ]}
          label="Each change makes a new String"
        />
      </Figure>

      <Callout kind="trap" title="Trap · calling a String method on its own does nothing">
        <p>
          <code>name.toUpperCase();</code> or <code>input.trim();</code> on a line by itself compiles, runs, and changes nothing (
          <L code="immut" line={4} />). Keep the result: <code>name = name.toUpperCase();</code>.
        </p>
      </Callout>

      <p>
        How does Java guarantee it? <code>String</code> is a <code>final</code> class, so no subclass can add a setter. Its
        characters sit in a <code>private final</code> array, and no method writes to that array or hands it out.
      </p>

      <h2>Why immutability matters</h2>
      <Points>
        <li>
          <strong>The pool depends on it.</strong> <code>a</code> and <code>b</code> above share one object. If <code>a</code> could
          edit it, <code>b</code> would change too, and so would every other literal <code>"Kunal"</code> in the program.
        </li>
        <li>
          <strong>Security.</strong> Strings carry file paths, URLs and user names. Code checks a String once and then uses it. If it
          could change between the check and the use, the check would mean nothing.
        </li>
        <li>
          <strong>Hashing.</strong> A String works out its <code>hashCode()</code> once and remembers it. That is only safe because
          the text never changes, and it is why Strings make perfect <code>HashMap</code> keys.
        </li>
        <li>
          <strong>Thread safety.</strong> Many{" "}
          <Later href="#/os/java-threads" lesson="Java threads, locks and the memory model">
            threads (parts of one program running at the same time)
          </Later>{" "}
          can read one String with no extra care: there is no half-finished change for them to see.
        </li>
      </Points>

      <Deep title="Go deeper: the security check, a broken HashMap key, and passwords">
        <Code id="check" code={CHECK_CODE} hl="2,5" />
        <p>
          <L code="check" line={2} /> checks the path and <L code="check" line={5} /> uses it. Because the String can't change, what
          was checked is exactly what gets opened. And because <code>String</code> is <code>final</code>, nobody can pass in a sneaky
          subclass whose <code>startsWith</code> always says yes.
        </p>
        <Code
          id="hashkey"
          code={HASHKEY_CODE}
          hl="7,14"
          output={`90
null
1`}
        />
        <p>
          The String key works forever (<L code="hashkey" line={9} />). The list key's hash code changes on{" "}
          <L code="hashkey" line={14} />, so <code>get</code> looks in a different bucket and finds nothing, though the entry is
          still in the map (<L code="hashkey" line={16}>size is 1</L>). Strings can't do this to you.
        </p>
        <p>
          The cost of immutability: a String can't be wiped. A password in one stays in memory until the collector removes it.
          That's why <code>Console.readPassword()</code> returns a <code>char[]</code>, which you can overwrite with{" "}
          <code>Arrays.fill(pw, '0')</code> as soon as you're done.
        </p>
      </Deep>

      <h2>Concatenation in a loop</h2>
      <p>
        Since a String can't grow, <code>s += "x"</code> builds a brand-new String holding all the old characters plus one more,
        and the old String becomes garbage.
      </p>
      <p>
        Do that <em>n</em> times and you copy 1 + 2 + … + <em>n</em> characters, about <em>n</em>²/2. A{" "}
        <code>StringBuilder</code> keeps one buffer and writes into it, so the same loop copies about <em>n</em> characters.
      </p>
      <Code
        id="loop"
        code={LOOP_CODE}
        hl="8,14"
        output={`String +=      298 ms, length 100000
StringBuilder  1 ms, length 100000`}
        note="Times from one run with JDK 26 on a laptop. Yours will differ; the gap won't."
      />
      <Figure
        caption={
          <>
            After three turns of each loop. Every <L code="loop" line={8}>s += "x"</L> made a new String and left the old one as
            garbage. The builder is one object; when its buffer is full it allocates a bigger one, about twice the size.
          </>
        }
      >
        <Mem
          code="loop"
          frames={[{ title: "main()", slots: [{ name: "s", to: 2, line: 8 }, { name: "sb", to: 3, tone: "blue", line: 14 }] }]}
          heap={[
            { title: 'String "x"', label: "GARBAGE", tone: "red", dashed: true, line: 8 },
            { title: 'String "xx"', label: "GARBAGE", tone: "red", dashed: true, line: 8 },
            { title: 'String "xxx"', line: 8 },
            { title: "StringBuilder", fields: ["count = 3, capacity = 16", 'value = "xxx" + 13 free'], tone: "blue", line: "12,14" },
          ]}
          label="Three String objects versus one StringBuilder"
        />
      </Figure>
      <p>
        For a single expression like <code>"Hi " + name + "!"</code>, keep <code>+</code>: javac already makes it fast, and it
        reads better. Only loops, and text built up over many steps, need a builder.
      </p>

      <Callout kind="trap" title={<>Trap · <code>+</code> reads left to right</>}>
        <p>
          <code>+</code> adds numbers until it meets a String; from then on it joins text.
        </p>
        <Code
          id="plus"
          code={PLUS_CODE}
          output={`3345
Sum: 9`}
        />
        <p>
          <code>1 + 2</code> is <code>3</code>, then <code>3 + "3"</code> is <code>"33"</code>, and the 4 and 5 are appended as text.
          Brackets force the sum first.
        </p>
      </Callout>

      <h2>
        <code>StringBuilder</code> and <code>StringBuffer</code>
      </h2>
      <p>
        <code>StringBuilder</code> is a String you can edit: append, insert, delete and reverse all change the same object. Call{" "}
        <code>toString()</code> when you're done to get an ordinary immutable String.
      </p>
      <Code
        id="builder"
        code={BUILDER_CODE}
        hl="4,13"
        output={`Kunal Kushwaha, roll 15
Mr kunal Kushwaha, roll 1
lanuK
25 44`}
      />
      <p>
        Every method returns the builder itself, so calls chain (<L code="builder" line={4} />). The last line shows the
        buffer's size: it started at 16 plus the starting text (21) and grew to 44 when the text outgrew it. For a big job, size
        it up front: <code>new StringBuilder(10_000)</code>.
      </p>
      <p>
        <code>StringBuffer</code> is the older twin with the same methods. Each method lets only one thread in at a time, which
        makes it safe to share between threads and a little slower. A builder that is a local variable is never shared, so use{" "}
        <code>StringBuilder</code> by default.
      </p>
      <Table
        head={["", "String", "StringBuilder", "StringBuffer"]}
        rows={[
          ["Can change in place", "✗", "✓", "✓"],
          ["Safe to share between threads", "✓ (immutable)", "✗", "✓ (one thread at a time)"],
          ["Building text in a loop", "slow: copies every time", "fastest", "slightly slower"],
          ["Use it for", "values, keys, constants", "building text (the default)", "old APIs, or a buffer really shared by threads"],
        ]}
      />

      <Deep title="Go deeper: watch StringBuilder lose characters between two threads">
        <p>
          This demo needs threads, taught in{" "}
          <a href="#/os/java-threads">Java threads, locks and the memory model</a>. For now: a <code>Thread</code> runs a piece of
          code (here the lambda <code>job</code>) alongside <code>main</code>; <code>start()</code> launches it and{" "}
          <code>join()</code> waits for it to finish. <code>StringBuffer</code>'s methods are <code>synchronized</code>: they take
          the object's lock, so only one thread is inside at a time.
        </p>
        <Code
          id="race"
          code={RACE_CODE}
          hl="5,15,19"
          output={`StringBuilder length 106390
StringBuffer  length 200000`}
          note="The builder's number changes every run (102,080 to 106,390 in ours), and it can throw ArrayIndexOutOfBoundsException instead. The buffer always reaches 200,000."
        />
        <p>
          Two threads append 100,000 characters each. Inside <code>append</code>, the builder reads its length, writes the
          character and stores the new length. Two threads doing that at once overwrite each other's work, so characters vanish (
          <L code="race" line={16}>StringBuilder</L>). The buffer's lock makes each <code>append</code> run alone (
          <L code="race" line={20}>StringBuffer</L>). Even so, each call is safe but a sequence of calls is not: "check the length,
          then append" can still race.
        </p>
        <p>
          And what does javac do with <code>+</code>? Since Java 9 (JEP 280) it compiles <code>a + b</code> into one{" "}
          <code>invokedynamic</code> call to <code>StringConcatFactory</code>; before that, into a hidden{" "}
          <code>StringBuilder</code>. Neither can help a loop, because each turn still has to produce a complete new String.
        </p>
      </Deep>

      <h2>Interview questions</h2>
      <QA level="basic" q={<>What is the String pool, and how many objects does <code>new String("Kunal")</code> create?</>}>
        <p>
          A table of shared String objects, one per distinct text, that every literal comes from. <code>new String("Kunal")</code>{" "}
          makes up to two objects: the pooled literal if it isn't there yet, plus one new object outside the pool. The pool saves
          memory: a literal used in 500 places is one object.
        </p>
      </QA>
      <QA level="basic" q="Why is String immutable?">
        <p>
          So it can be shared safely. Four reasons: the pool (shared literals can't be changed under you), security (a checked
          path stays what was checked), hashing (the hash code is computed once and cached) and thread safety (no locks needed).
          The cost is a new object for every edit.
        </p>
      </QA>
      <QA level="mid" q={<><code>==</code> vs <code>equals()</code> on Strings? What does <code>intern()</code> do?</>}>
        <p>
          <code>==</code> asks "same object?"; <code>equals()</code> asks "same characters?". Literals share pool objects, so{" "}
          <code>==</code> happens to be true for them, but text built at run time is a separate object. <code>intern()</code>{" "}
          returns the pool's object for that text. Never use it just to make <code>==</code> work: use <code>equals()</code>.
        </p>
      </QA>
      <QA level="mid" q={<>Why is <code>+=</code> on a String inside a loop slow?</>}>
        <p>
          Each <code>+=</code> creates a whole new String, so <em>n</em> turns copy about <em>n</em>²/2 characters. One{" "}
          <code>StringBuilder</code> outside the loop copies about <em>n</em>. For a single expression, <code>+</code> is fine.
        </p>
      </QA>
      <QA level="mid" q={<><code>String</code> vs <code>StringBuilder</code> vs <code>StringBuffer</code>?</>}>
        <p>
          <code>String</code> is immutable. <code>StringBuilder</code> and <code>StringBuffer</code> can be edited and have the same
          methods; only <code>StringBuffer</code>'s are synchronized (one thread at a time). Use <code>StringBuilder</code> by
          default; <code>StringBuffer</code> only beats it when one buffer really is shared between threads.
        </p>
      </QA>

      <h2>Practice</h2>
      <Exercise
        hint={<><code>new StringBuilder(s).reverse()</code> gives the reversed text. Compare with the right method.</>}
        solution={
          <>
          <p>
            <code>reversed</code> is built at run time, so it is a different object from the literal even when the characters
            match. <code>==</code> would say <code>false</code> for <code>"madam"</code>.
          </p>
          <Code
            id="ex-pal"
            code={`public class Main {
    static boolean isPalindrome(String s) {
        String reversed = new StringBuilder(s).reverse().toString();
        return s.equals(reversed);            // equals, never ==
    }

    public static void main(String[] args) {
        System.out.println(isPalindrome("madam"));
        System.out.println(isPalindrome("kunal"));
    }
}`}
            output={`true
false`}
          />
          </>
        }
      >
        <p>
          Write <code>isPalindrome(String s)</code> using <code>StringBuilder</code>. Test it with <code>"madam"</code> and{" "}
          <code>"kunal"</code>. Why would <code>s == reversed</code> be wrong even for <code>"madam"</code>?
        </p>
      </Exercise>
      <Exercise
        hint="One builder before the loop, one append per turn, one toString() at the end."
        solution={
          <Code
            id="ex-stars"
            code={`public class Main {
    static String stars(int n) {
        StringBuilder sb = new StringBuilder(n);   // room for n chars up front
        for (int i = 0; i < n; i++) {
            sb.append('*');
        }
        return sb.toString();
    }

    public static void main(String[] args) {
        System.out.println(stars(5));
        System.out.println(stars(0).isEmpty());
    }
}`}
            output={`*****
true`}
          />
        }
      >
        <p>
          Write <code>stars(int n)</code> that returns a line of <em>n</em> stars, without using <code>+=</code> in the loop.
        </p>
      </Exercise>
      <Exercise
        hint={<><code>split(" +")</code> splits on one or more spaces; <code>charAt(0)</code> is a word's first letter.</>}
        solution={
          <Code
            id="ex-init"
            code={`public class Main {
    static String initials(String fullName) {
        StringBuilder sb = new StringBuilder();
        for (String word : fullName.trim().split(" +")) {
            sb.append(Character.toUpperCase(word.charAt(0)));
        }
        return sb.toString();
    }

    public static void main(String[] args) {
        System.out.println(initials("Kunal Kushwaha"));
        System.out.println(initials("  rahul   kumar rana "));
    }
}`}
            output={`KK
RKR`}
          />
        }
      >
        <p>
          Write <code>initials(String fullName)</code> for the notice board's sign-up sheet: <code>"Kunal Kushwaha"</code> gives{" "}
          <code>"KK"</code>, and extra spaces or lower-case names still work.
        </p>
      </Exercise>

      <Recap
        items={[
          <>Literals come from the string pool: one shared object per text. <code>new String</code> always makes a fresh object; <code>intern()</code> returns the pool's.</>,
          <>Compare text with <code>equals()</code> (<code>"lit".equals(x)</code> is null-safe). <code>==</code> only says whether two references share one object.</>,
          <>String is immutable: <code>final</code> class, <code>private final</code> array, no setters. That makes pooling, security checks, cached hash codes and thread sharing safe.</>,
          <>String methods return a new String. A bare <code>s.trim();</code> does nothing; keep the result.</>,
          <><code>+=</code> in a loop copies about <em>n</em>²/2 characters; use one <code>StringBuilder</code>. <code>StringBuffer</code> is the thread-safe twin, rarely needed.</>,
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
  {
    id: "strings",
    title: "Strings, the Pool & StringBuilder",
    module: "OOP 1 · Classes & Objects",
    heading: (
      <>
        Strings: the pool, immutability and <code>StringBuilder</code>
      </>
    ),
    lede: "String is the class you use most, and the one with the most interview traps: where literals live, why == lies, why a String never changes, and how to build text fast.",
    meta: (
      <span>
        <b>Level:</b> Beginner → Intermediate
      </span>
    ),
    Body: StringsBody,
  },
];
