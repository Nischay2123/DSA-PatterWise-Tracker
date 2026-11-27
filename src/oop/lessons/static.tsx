import { Arrow, Box, Callout, Code, Compare, Figure, L, Points, Recap, Scenario, Side, Step, Stepper, Svg, T, Table, type Lesson } from "../kit";

/* ------------------------------------------------------------------ */
/* Packages & imports                                                 */
/* ------------------------------------------------------------------ */

const PKG_MAIN = `package com.example.packages.a;

import static com.example.packages.b.Message.message;   // static import: use message() directly

public class Greeting {
    public static void main(String[] args) {
        System.out.println("Hello world");
        message();                                   // instead of Message.message()
        com.example.packages.b.Greeting.hello();     // same short name: write the full name
    }
}`;

const PKG_MSG = `package com.example.packages.b;

public class Message {
    public static void message() {
        System.out.println("Message from package b");
    }
}`;

const PKG_GREET_B = `package com.example.packages.b;

public class Greeting {
    public static void hello() {
        System.out.println("Hello from b.Greeting");
    }
}`;

// What the JVM is asked for, and which file on the classpath it opens.
function Lookup({ name, file, note }: { name: string; file: string; note: string }) {
  return (
    <Svg w={680} h={140} label="Full class name mapped to a file on the classpath">
      <Box x={10} y={16} w={310} h={64} tone="accent" label="JVM NEEDS" sub={[name]} />
      <Box x={360} y={16} w={310} h={64} tone="blue" label="OPENS FILE (classpath = out)" sub={[file]} />
      <Arrow from={[320, 48]} to={[358, 48]} tone="accent" head="accent" />
      <T x={340} y={118} kind="g">
        {note}
      </T>
    </Svg>
  );
}

function PackagesBody() {
  return (
    <>
      <Scenario
        title="Two teams, one class name"
        cast={[
          ["a.Greeting", "team A's app: the program that runs"],
          ["b.Message", "team B's helper with a static message() method"],
          ["b.Greeting", "team B's own Greeting, same short name as team A's"],
        ]}
      >
        <p>
          Team A and team B both wrote a class called <code>Greeting</code>. In one folder that's impossible: two files can't
          both be <code>Greeting.java</code>. Each team puts its code in its own package, so the full names differ and both
          classes live happily in one program. Team A's app even calls team B's <code>Greeting</code>.
        </p>
      </Scenario>

      <h2>Why packages exist</h2>
      <p>
        A package is a folder for classes. It lets two classes share a short name, and it is the boundary that access
        modifiers respect. The full name of a class is its package plus its name.
      </p>
      <Figure
        caption={
          <>
            Folders on disk on the left, the full class names they produce on the right. Two <code>Greeting.java</code> files
            exist, one per folder, so their full names never clash.
          </>
        }
      >
        <Svg w={680} h={256} label="Package folders and full class names">
          <T x={115} y={14} kind="lab">
            FOLDERS ON DISK
          </T>
          <Box x={20} y={24} w={200} h={40} title="com/example/packages/" />
          <Arrow d="M34 64 V128 H48" />
          <Arrow d="M34 64 V206 H48" />
          <Box x={50} y={100} w={170} h={56} label="FOLDER a/" sub={["Greeting.java"]} line={1} />
          <Box x={50} y={172} w={170} h={68} label="FOLDER b/" sub={["Message.java", "Greeting.java"]} code="b-msg" line={1} />
          <T x={480} y={84} kind="lab">
            PACKAGE + CLASS = FULL NAME
          </T>
          <Box x={300} y={100} w={360} h={56} tone="accent" label="FULL NAME" sub={["com.example.packages.a.Greeting"]} line="1,5" />
          <Box x={300} y={172} w={360} h={68} tone="blue" label="FULL NAMES" sub={["com.example.packages.b.Message", "com.example.packages.b.Greeting"]} code="b-msg" line="1,3" />
          <Arrow from={[220, 128]} to={[298, 128]} />
          <Arrow from={[220, 206]} to={[298, 206]} />
        </Svg>
      </Figure>

      <Code file="com/example/packages/a/Greeting.java" code={PKG_MAIN} hl="1,3" />
      <Compare>
        <Side title="com/example/packages/b/Message.java">
          <Code id="b-msg" file="Message.java" code={PKG_MSG} />
        </Side>
        <Side title="com/example/packages/b/Greeting.java">
          <Code id="b-greet" file="Greeting.java" code={PKG_GREET_B} />
        </Side>
      </Compare>
      <Code
        id="run"
        file="Terminal"
        code={`javac -d out com/example/packages/*/*.java
java -cp out com.example.packages.a.Greeting`}
        output={`Hello world
Message from package b
Hello from b.Greeting`}
      />

      <p>
        <L line={1} /> puts team A's class in <code>com.example.packages.a</code>. <L line={3} /> is a <em>static import</em>:
        it lets <L line={8} /> write <code>message()</code> instead of <code>Message.message()</code>. Both classes are named{" "}
        <code>Greeting</code>, so <L line={9} /> can't use a short name for team B's. It writes the full name instead, and
        that is always allowed.
      </p>
      <Points>
        <li>
          The package name must match the folder path exactly, case included: <code>package com.example.packages.a;</code>{" "}
          lives in <code>com/example/packages/a/</code>.
        </li>
        <li>
          Convention: start with your domain reversed (<code>com.google…</code>, <code>in.example…</code>) so names never clash
          across companies.
        </li>
        <li>IntelliJ shows <code>com.example</code> as one "compacted" folder. On disk it's still two nested folders.</li>
      </Points>

      <h2>
        What <code>import</code> really does
      </h2>
      <Compare>
        <Side title="With the import">
          <Code id="imp" code={`import static com.example.packages.b.Message.message;
...
message();`} />
        </Side>
        <Side title="Without it: same bytecode">
          <Code id="noimp" code={`com.example.packages.b.Message.message();`} />
        </Side>
      </Compare>
      <Points>
        <li>
          <code>import</code> only lets you write the short name. It doesn't load, copy or include anything; the compiled class
          still uses the full name. You could skip imports and type <code>java.util.ArrayList</code> everywhere.
        </li>
        <li>
          <code>import java.util.*;</code> imports the classes in <code>java.util</code>, <strong>not</strong> its sub-packages
          like <code>java.util.function</code>.
        </li>
        <li>
          <code>java.lang</code> (<code>String</code>, <code>System</code>, <code>Math</code>, <code>Object</code>, wrappers)
          is imported automatically.
        </li>
        <li>
          From another package you can only use what is declared <code>public</code> (or <code>protected</code>, through
          inheritance; see <a href="#/oop-java/access">Access Control</a>). That's why <code>Message</code> and{" "}
          <code>message()</code> are <code>public</code>.
        </li>
      </Points>

      <h2>How the JVM finds a class</h2>
      <p>
        It looks along the <em>classpath</em>: the current directory, the <code>CLASSPATH</code> variable, or the{" "}
        <code>-cp</code> flag. Build tools such as Maven and Gradle set this for you. Step through the run above.
      </p>
      <Stepper code="find" after={<Code id="find" file="com/example/packages/a/Greeting.java" code={PKG_MAIN} />}>
        <Step line="1,5" caption={<><code>java -cp out com.example.packages.a.Greeting</code> hands the JVM a full name: package from <L code="find" line={1} />, class from <L code="find" line={5} />.</>}>
          <Lookup name="com.example.packages.a.Greeting" file="?" note="dots in the name will become folders" />
        </Step>
        <Step line="1" caption={<>Each dot becomes a folder under the classpath. The file must be exactly there, or you get <code>ClassNotFoundException</code>.</>}>
          <Lookup name="com.example.packages.a.Greeting" file="out/com/example/packages/a/Greeting.class" note="found: load it and run main" />
        </Step>
        <Step line="7" caption={<><code>System</code> needs no import: it is in <code>java.lang</code>. The first line prints.</>}>
          <Lookup name="java.lang.System" file="(built into the JDK)" note="prints: Hello world" />
        </Step>
        <Step line="3,8" caption={<><code>message()</code> is just shorthand. The static import already told the compiler its full name, so the JVM loads <code>b.Message</code>.</>}>
          <Lookup name="com.example.packages.b.Message" file="out/com/example/packages/b/Message.class" note="prints: Message from package b" />
        </Step>
        <Step line="9" caption={<>Same short name, different full name, different file. The running <code>a.Greeting</code> and this <code>b.Greeting</code> never collide.</>}>
          <Lookup name="com.example.packages.b.Greeting" file="out/com/example/packages/b/Greeting.class" note="prints: Hello from b.Greeting" />
        </Step>
      </Stepper>

      <h2>Common built-in packages</h2>
      <Table
        head={["Package", "Contains", "Status today"]}
        rows={[
          [<code>java.lang</code>, "Language core: String, Object, Math, wrappers, Thread", "Auto-imported"],
          [<code>java.util</code>, "Collections, Scanner, Arrays, Optional", "Used everywhere"],
          [<code>java.io</code>, "Streams, readers, files", <>Active (also <code>java.nio</code>)</>],
          [<code>java.net</code>, "Networking, URLs, sockets", <>Active (plus <code>java.net.http</code>)</>],
          [<code>java.awt</code>, "Old GUI toolkit", "Legacy; Swing/JavaFX replaced it"],
          [<code>java.applet</code>, "Browser applets", "Deprecated in Java 9; don't learn it"],
        ]}
      />
      <Callout kind="tip" title="Interview tip">
        <p>
          "How does the JVM find a class?" Along the <em>classpath</em>: current directory, <code>CLASSPATH</code>, or{" "}
          <code>-cp</code>. The full name's dots map to folders under it.
        </p>
      </Callout>

      <Recap
        items={[
          <>Full name = package + class. Package path must match the folder path exactly.</>,
          <><code>import</code> only saves typing. The full name always works, and is needed when two short names clash.</>,
          <><code>import x.*</code> skips sub-packages. <code>java.lang</code> is imported for free.</>,
          <>Only <code>public</code> things are visible from another package.</>,
          <>The JVM finds classes by turning the full name into a path under the classpath.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The static keyword                                                 */
/* ------------------------------------------------------------------ */

const STATIC_CODE = `class Human {
    static long population;     // one shared copy, default 0
    String name;                // one copy per object

    Human(String name) {
        this.name = name;
        Human.population++;     // every new object bumps the shared counter
    }
}

public class Main {
    public static void main(String[] args) {
        System.out.println(Human.population);     // usable before any object exists
        Human kunal = new Human("Kunal");
        Human rahul = new Human("Rahul");
        Human arpit = new Human("Arpit");
        System.out.println(Human.population);
        System.out.println(kunal.population);     // works, but misleading: IDEs warn
    }
}`;

const STATIC_ERR = `class Human {
    String name = "Kunal";
    void greet() { System.out.println("Hi, I am " + name); }

    static void census() {
        greet();                // which human's greet()? there is none
    }
}

public class Main {
    public static void main(String[] args) { Human.census(); }
}`;

const STATIC_OK = `class Human {
    String name = "Kunal";
    void greet() { System.out.println("Hi, I am " + name); }

    static void census() {
        Human h = new Human();
        h.greet();              // fine: now there is an object
    }
}

public class Main {
    public static void main(String[] args) { Human.census(); }
}`;

const BLOCK_CODE = `class Human {
    static int handsEach = 2;                 // static fields: set first, top to bottom
    static int fingersEach;                   // default 0 for now

    static {                                  // static block: runs once, next in order
        System.out.println("static block runs");
        fingersEach = handsEach * 5;
    }

    Human() {                                 // constructor: runs on every new
        System.out.println("constructor runs");
    }
}

public class Main {
    public static void main(String[] args) {
        System.out.println("main starts");
        Human kunal = new Human();            // first active use: Human is initialised now
        System.out.println(Human.handsEach + " " + Human.fingersEach);
        Human.fingersEach += 3;               // change the shared value
        Human rahul = new Human();            // no second "static block runs"
        System.out.println(Human.handsEach + " " + Human.fingersEach);
    }
}`;

// The shared counter and the objects that exist so far.
function Census({ n, names, code = "count" }: { n: number; names: string[]; code?: string }) {
  const lines = [14, 15, 16];
  return (
    <Svg w={640} h={210} label={`Human.population = ${n} with ${names.length} objects`}>
      <Box x={190} y={10} w={260} h={70} tone="accent" label="CLASS HUMAN · ONE COPY" title={`population = ${n}`} sub={["read it as Human.population"]} code={code} line={2} />
      {names.map((nm, i) => {
        const x = 20 + i * 215;
        return (
          <g key={nm}>
            <Box x={x} y={136} w={170} h={64} title={nm.toLowerCase()} sub={[`name = "${nm}"`]} code={code} line={lines[i]} />
            <Arrow from={[x + 85, 134]} to={[280 + i * 40, 82]} tone="accent" head="accent" dashed />
          </g>
        );
      })}
      {names.length === 0 && (
        <T x={320} y={172}>
          no Human objects yet
        </T>
      )}
    </Svg>
  );
}

type BlockStage = "waiting" | "done";
function BlockState({ fields, block, objects, out }: { fields: string; block: BlockStage | "running"; objects: string[]; out: string[] }) {
  return (
    <Svg w={660} h={180} label="Human class initialisation state">
      <Box x={10} y={12} w={200} h={76} tone={fields === "not set" ? "plain" : "blue"} label="1 · STATIC FIELDS" sub={[fields]} code="block2" line="2-3" dashed={fields === "not set"} />
      <Box x={230} y={12} w={200} h={76} tone={block === "running" ? "accent" : block === "done" ? "green" : "plain"} label="2 · STATIC BLOCK" sub={[block === "waiting" ? "not run yet" : block === "running" ? "running now" : "ran once, never again"]} code="block2" line="5-8" dashed={block === "waiting"} />
      <Box x={450} y={12} w={200} h={76} tone={objects.length ? "amber" : "plain"} label="3 · OBJECTS (constructor)" sub={[objects.length ? objects.join(", ") : "none yet"]} code="block2" line="10-12" dashed={!objects.length} />
      <Arrow from={[210, 50]} to={[228, 50]} />
      <Arrow from={[430, 50]} to={[448, 50]} />
      <Box x={10} y={108} w={640} h={58} label="CONSOLE SO FAR" sub={[out.length ? out.join("  ·  ") : "(empty)"]} />
    </Svg>
  );
}

function StaticBody() {
  return (
    <>
      <Scenario
        title="Counting the people on a planet"
        cast={[
          ["Human", "one person: has their own name, and shares the planet's population count"],
          ["Main", "the census office that creates people and reads the count"],
        ]}
      >
        <p>
          Every person has their own name. But "how many humans exist?" is not a fact about Kunal or Rahul. It is a fact about
          humans as a whole. Java models that with <code>static</code>: one copy that belongs to the class, shared by every
          object.
        </p>
      </Scenario>

      <Callout kind="rule" title="The rule">
        <p>
          <strong>Instance members have one copy per object. Static members have one copy per class</strong>, shared by every
          object and usable before any object exists.
        </p>
      </Callout>

      <Figure caption={<>Each human has their own <code>name</code>, but all three point at the single <code>population</code>.</>}>
        <Census n={3} names={["Kunal", "Rahul", "Arpit"]} code="main" />
      </Figure>
      <Code code={STATIC_CODE} hl="2,7" output={`0
3
3`} />
      <p>
        <L line={2} /> declares one shared counter; <L line={3} /> gives each object its own name. <L line={13} /> reads the
        counter before any <code>Human</code> exists, which works because it belongs to the class. <L line={18} /> also prints{" "}
        <code>3</code>: <code>kunal.population</code> is the same shared field, just reached in a confusing way. Always write{" "}
        <code>Human.population</code>.
      </p>

      <h2>Watch the shared counter grow</h2>
      <Stepper code="count" after={<Code id="count" code={STATIC_CODE} />}>
        <Step line="2,13" caption={<>No object exists yet, but the class does. <code>population</code> starts at its default, <code>0</code>, and prints.</>}>
          <Census n={0} names={[]} />
        </Step>
        <Step line="14,6-7" caption={<><code>new Human("Kunal")</code>: the constructor sets this object's own name, then bumps the one shared counter.</>}>
          <Census n={1} names={["Kunal"]} />
        </Step>
        <Step line="15,6-7" caption={<>Rahul gets his own <code>name</code>. There is still only one <code>population</code>, now 2.</>}>
          <Census n={2} names={["Kunal", "Rahul"]} />
        </Step>
        <Step line="16,6-7" caption={<>Arpit makes it 3. Three names, one counter.</>}>
          <Census n={3} names={["Kunal", "Rahul", "Arpit"]} />
        </Step>
        <Step line="17-18" caption={<><code>Human.population</code> and <code>kunal.population</code> are the same box, so both print 3.</>}>
          <Census n={3} names={["Kunal", "Rahul", "Arpit"]} />
        </Step>
      </Stepper>

      <h2>Who can call whom</h2>
      <Table
        head={["From inside…", "use a static member", "use an instance member", <>use <code>this</code></>]}
        rows={[
          ["an instance method", "✓", "✓", "✓"],
          ["a static method", "✓", "Only through an object reference", "✗"],
        ]}
      />
      <p>
        <code>census()</code> is about all humans, so it isn't running for any particular one. "Which human's{" "}
        <code>greet()</code>?" has no answer. Create or receive an object and call it on that.
      </p>
      <Compare>
        <Side kind="bad" title="Instance call from a static method">
          <Code
            id="err"
            code={STATIC_ERR}
            hl="6"
            outputKind="compile"
            output={`Main.java:6: error: non-static method greet() cannot be referenced from a static context
        greet();                // which human's greet()? there is none
        ^`}
          />
        </Side>
        <Side kind="good" title="Give it an object first">
          <Code id="ok" code={STATIC_OK} hl="6-7" output={`Hi, I am Kunal`} />
        </Side>
      </Compare>
      <Callout kind="tip" title="Why is main static?">
        <p>
          The JVM has to call <code>main</code> before any object of your class exists. A static method can be called on the
          class itself.
        </p>
      </Callout>

      <h2>Static blocks and loading order</h2>
      <p>
        A <code>static {"{ }"}</code> block runs <strong>once</strong>, when the class is initialised. That happens on its first
        active use: creating an object, or touching a static member. It never runs again for later objects. Static field
        initialisers and static blocks run top to bottom, in the order they are written.
      </p>
      <Code id="block" code={BLOCK_CODE} hl="5-8" output={`main starts
static block runs
constructor runs
2 10
constructor runs
2 13`} />

      <Stepper code="block2" after={<Code id="block2" code={BLOCK_CODE} />}>
        <Step line="17" caption={<><code>main</code> starts. <code>Human</code> hasn't been used yet, so it isn't initialised: no static field set, no block run.</>}>
          <BlockState fields="not set" block="waiting" objects={[]} out={["main starts"]} />
        </Step>
        <Step line="18,2-3" caption={<><code>new Human()</code> is the first active use. Before any object, the class is initialised: static fields first, top to bottom.</>}>
          <BlockState fields="hands=2, fingers=0" block="waiting" objects={[]} out={["main starts"]} />
        </Step>
        <Step line="5-7" caption={<>Next in written order: the static block. It prints, then computes <code>fingersEach = 2 * 5</code>.</>}>
          <BlockState fields="hands=2, fingers=10" block="running" objects={[]} out={["main starts", "static block runs"]} />
        </Step>
        <Step line="10-11,18" caption={<>Only now is the object built: the constructor runs and <code>kunal</code> exists.</>}>
          <BlockState fields="hands=2, fingers=10" block="done" objects={["kunal"]} out={["main starts", "static block runs", "constructor runs"]} />
        </Step>
        <Step line="19" caption={<>Prints <code>2 10</code>.</>}>
          <BlockState fields="hands=2, fingers=10" block="done" objects={["kunal"]} out={["…", "constructor runs", "2 10"]} />
        </Step>
        <Step line="20" caption={<>The shared value changes to 13. There is one copy, so every object sees it.</>}>
          <BlockState fields="hands=2, fingers=13" block="done" objects={["kunal"]} out={["…", "constructor runs", "2 10"]} />
        </Step>
        <Step line="21,10-11" caption={<>Second <code>new Human()</code>. The class is already initialised, so only the constructor runs. The block does not reset <code>fingersEach</code>.</>}>
          <BlockState fields="hands=2, fingers=13" block="done" objects={["kunal", "rahul"]} out={["…", "2 10", "constructor runs"]} />
        </Step>
        <Step line="22" caption={<>Prints <code>2 13</code>: the value from <L code="block2" line={20} />, untouched by the second object.</>}>
          <BlockState fields="hands=2, fingers=13" block="done" objects={["kunal", "rahul"]} out={["…", "constructor runs", "2 13"]} />
        </Step>
      </Stepper>

      <Callout kind="trap" title="Trap · static methods can't be overridden">
        <p>
          Static methods are <em>inherited</em> but can't be <em>overridden</em>. Redeclaring one in a child is called{" "}
          <strong>method hiding</strong>, and the call is chosen by the reference type, not the object. Calling a static method
          through a <code>null</code> reference doesn't even throw, because no object is needed. Both come back in{" "}
          <a href="#/oop-java/polymorphism">Polymorphism</a> and the <a href="#/oop-java/traps">Interview traps</a>.
        </p>
      </Callout>

      <Recap
        items={[
          <>Static = one copy per class, shared by all objects. Access it as <code>ClassName.member</code>.</>,
          <>A static method has no <code>this</code>. To use instance members it needs an object reference.</>,
          <><code>main</code> is static because no object exists when the JVM starts.</>,
          <>On first active use: static fields and static blocks run once, top to bottom. Constructors run on every <code>new</code>.</>,
          <>Static methods are hidden, not overridden.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Inner & nested classes                                             */
/* ------------------------------------------------------------------ */

const INNER_CODE = `class Phone {
    private String owner;
    Phone(String owner) { this.owner = owner; }

    static class Charger {                   // static nested: no Phone needed
        String type;
        Charger(String type) { this.type = type; }
        @Override public String toString() { return type; }
    }

    class Screen {                           // inner: tied to one Phone object
        String lockText() { return "Locked: " + owner; }   // reads the outer's private field
    }
}

public class Main {
    public static void main(String[] args) {
        Phone.Charger a = new Phone.Charger("USB-C");
        Phone.Charger b = new Phone.Charger("Lightning");
        System.out.println(a + " " + b);             // each charger keeps its own type

        Phone kunals = new Phone("Kunal");
        Phone.Screen s = kunals.new Screen();        // needs an outer object
        System.out.println(s.lockText());

        Runnable ring = new Runnable() {             // anonymous class
            public void run() { System.out.println("anonymous ring"); }
        };
        Runnable buzz = () -> System.out.println("lambda buzz");   // same idea, Java 8+
        ring.run(); buzz.run();
    }
}`;

function ScreenState({ stage }: { stage: 1 | 2 | 3 }) {
  return (
    <Svg w={600} h={150} label="A Screen object holding a hidden reference to its Phone">
      <Box x={20} y={30} w={210} h={70} tone="blue" label="PHONE OBJECT · kunals" sub={['owner = "Kunal"']} code="screen" line={22} />
      {stage >= 2 && (
        <>
          <Box x={370} y={30} w={210} h={70} tone={stage === 3 ? "accent" : "amber"} label="SCREEN OBJECT · s" sub={["hidden: Phone.this"]} code="screen" line={23} />
          <Arrow from={[368, 65]} to={[232, 65]} tone="accent" head="accent" label="Phone.this" />
        </>
      )}
      <T x={300} y={132} kind={stage === 3 ? "g" : "s"}>
        {stage === 1 ? "an outer object must exist first" : stage === 2 ? "the Screen remembers which Phone made it" : 'lockText() → "Locked: Kunal"'}
      </T>
    </Svg>
  );
}

function InnerBody() {
  return (
    <>
      <Scenario
        title="A phone, its screen and a charger"
        cast={[
          ["Phone", "the outer class: a phone with a private owner"],
          ["Phone.Charger", "static nested: a charger is sold on its own, no phone needed"],
          ["Phone.Screen", "inner: a screen always belongs to one phone and shows its owner"],
          ["Runnable", "a ring or buzz action, written as an anonymous class and as a lambda"],
        ]}
      >
        <p>
          A charger is related to phones, so it is declared inside <code>Phone</code>, but you can buy one without owning a
          phone. A screen is different: it only makes sense inside a particular phone, and its lock text shows <em>that</em>{" "}
          phone's owner. Whether the nested class is <code>static</code> decides which of the two you get.
        </p>
      </Scenario>

      <Table
        head={["Kind", "Declared", "Needs an outer object?", "Typical use"]}
        rows={[
          ["Static nested", <><code>static class Charger</code> inside a class</>, <>No: <code>new Phone.Charger(…)</code></>, <>Helper types, builders, <code>Map.Entry</code></>],
          ["Inner (non-static)", <><code>class Screen</code> inside a class</>, <>Yes: <code>kunals.new Screen()</code></>, "Needs the outer object's fields (iterators)"],
          ["Local", "Inside a method", "Scoped to that block", "Rare, one-off helpers"],
          ["Anonymous", <><code>new Runnable() {"{ … }"}</code></>, "Created on the spot", "Callbacks; mostly replaced by lambdas"],
        ]}
      />

      <Figure
        caption={
          <>
            Chargers stand alone: each keeps its own <code>type</code>. A screen carries a hidden link to the phone that
            created it, which is how <code>lockText()</code> can read the private <code>owner</code>.
          </>
        }
      >
        <Svg w={680} h={200} label="Static nested objects vs an inner object linked to its outer object">
          <T x={150} y={18} kind="lab">
            STATIC NESTED · NO OUTER OBJECT
          </T>
          <Box x={20} y={34} w={120} h={60} title="a" sub={['"USB-C"']} line={18} />
          <Box x={160} y={34} w={120} h={60} title="b" sub={['"Lightning"']} line={19} />
          <T x={150} y={124}>
            two objects, two different types
          </T>
          <T x={520} y={18} kind="lab">
            INNER · TIED TO ONE PHONE
          </T>
          <Box x={380} y={34} w={280} h={60} tone="blue" title="kunals : Phone" sub={['owner = "Kunal" (private)']} line="2,22" />
          <Box x={380} y={124} w={280} h={60} tone="amber" title="s : Phone.Screen" sub={["hidden ref → kunals"]} line="11-12,23" />
          <Arrow from={[520, 122]} to={[520, 96]} tone="accent" head="accent" />
        </Svg>
      </Figure>

      <Code code={INNER_CODE} hl="5,11,23" output={`USB-C Lightning
Locked: Kunal
anonymous ring
lambda buzz`} />
      <p>
        <L line={18} /> builds a charger with no <code>Phone</code> in sight. <L line={23} /> is different: an inner class
        needs an outer object, hence the odd <code>kunals.new Screen()</code> syntax. Inside, <L line={12} /> reads{" "}
        <code>owner</code>, a private field of the outer object. <L line="26-28" /> is an anonymous class that implements{" "}
        <code>Runnable</code> on the spot, and <L line={29} /> says the same thing as a lambda.
      </p>

      <h2>What the hidden link does</h2>
      <Stepper code="screen" after={<Code id="screen" code={INNER_CODE} />}>
        <Step line="22" caption={<>First an outer object: a <code>Phone</code> owned by Kunal.</>}>
          <ScreenState stage={1} />
        </Step>
        <Step line="23" caption={<><code>kunals.new Screen()</code> builds the inner object and stores a hidden reference to <code>kunals</code> inside it.</>}>
          <ScreenState stage={2} />
        </Step>
        <Step line="12,24" caption={<><code>owner</code> in <code>lockText()</code> really means <code>Phone.this.owner</code>: it follows the hidden link.</>}>
          <ScreenState stage={3} />
        </Step>
      </Stepper>

      <Compare>
        <Side kind="bad" title="No outer object">
          <Code
            id="bad-inner"
            code={`Phone.Screen s = new Phone.Screen();`}
            outputKind="compile"
            output={`error: an enclosing instance that contains Phone.Screen is required`}
          />
          <p>
            From <code>main</code> there is no <code>Phone</code> to attach the screen to.
          </p>
        </Side>
        <Side kind="good" title="Attach it to a phone">
          <Code id="good-inner" code={`Phone.Screen s = kunals.new Screen();`} />
          <p>Or make the nested class <code>static</code>, if it doesn't need the outer fields.</p>
        </Side>
      </Compare>

      <Callout kind="trap" title={'Trap · "static means shared" is wrong here'}>
        <p>
          A <code>static</code> nested class does <em>not</em> make its objects share fields. <code>a.type</code> and{" "}
          <code>b.type</code> above stay different (<L line={20} /> prints both). <code>static</code> only means the class
          doesn't depend on an outer object. Also, only nested classes can be static: <code>static class Phone {"{}"}</code> at
          the top level fails with <code>error: modifier static not allowed here</code>.
        </p>
      </Callout>
      <Points>
        <li>
          Creating a non-static inner class from <code>main</code> fails, because there's no outer object (the bad side above).
        </li>
        <li>
          Local and anonymous classes (and lambdas) can only use local variables that are <em>effectively final</em>, meaning
          never reassigned.
        </li>
        <li>
          An inner object keeps a hidden reference to its outer object. Holding on to the inner object therefore keeps the
          outer object alive, a classic memory leak in Android code.
        </li>
      </Points>
      <Callout kind="modern" title="Older Java vs. modern Java">
        <p>
          Before Java 16, only static nested classes could declare static members. Since Java 16 (JEP 395), inner classes can
          declare static members too.
        </p>
      </Callout>

      <Recap
        items={[
          <>Static nested: no outer object needed, <code>new Outer.Nested()</code>. Its objects do not share fields.</>,
          <>Inner: needs an outer object, <code>outer.new Inner()</code>, and can read the outer's private fields.</>,
          <>Every inner object holds a hidden <code>Outer.this</code> reference, which can keep the outer alive.</>,
          <>Anonymous classes are one-off implementations; lambdas replace most of them.</>,
          <>Only nested classes can be <code>static</code>.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Singleton & println                                                */
/* ------------------------------------------------------------------ */

const PRINT_CODE = `class Song { String title = "Numb"; }

class NamedSong {
    String title = "Numb";
    @Override public String toString() { return "NamedSong{title=" + title + "}"; }
}

public class Main {
    public static void main(String[] args) {
        System.out.println(new Song());          // ClassName@hash
        System.out.println(new NamedSong());     // your toString() runs
        NamedSong n = null;
        System.out.println(n);                   // String.valueOf handles null
    }
}`;

const SINGLE_CODE = `class Player {
    private static Player instance;             // lazily created

    private Player() {
        System.out.println("Player created");
    }

    public static Player getInstance() {
        if (instance == null) {
            instance = new Player();
        }
        return instance;
    }
}

public class Main {
    public static void main(String[] args) {
        Player obj1 = Player.getInstance();
        Player obj2 = Player.getInstance();
        Player obj3 = Player.getInstance();
        System.out.println(obj1 == obj2 && obj2 == obj3);   // three references, one object
    }
}`;

const SAFE_CODE = `class HolderPlayer {                          // 1. holder idiom (Bill Pugh): lazy and thread-safe
    private HolderPlayer() {}
    private static class Holder { static final HolderPlayer INSTANCE = new HolderPlayer(); }
    static HolderPlayer getInstance() { return Holder.INSTANCE; }
}

enum EnumPlayer {                             // 2. enum singleton: the simplest safe version
    INSTANCE;
    int plays;
}

class DclPlayer {                             // 3. double-checked locking: needs volatile
    private static volatile DclPlayer instance;
    private DclPlayer() {}
    static DclPlayer getInstance() {
        if (instance == null) {
            synchronized (DclPlayer.class) {
                if (instance == null) instance = new DclPlayer();
            }
        }
        return instance;
    }
}

public class Main {
    public static void main(String[] args) {
        System.out.println(HolderPlayer.getInstance() == HolderPlayer.getInstance());
        EnumPlayer.INSTANCE.plays++;
        System.out.println(EnumPlayer.INSTANCE.plays);
        System.out.println(DclPlayer.getInstance() == DclPlayer.getInstance());
    }
}`;

// The call chain behind System.out.println(x).
function Chain({ active, result, bad }: { active: number; result: string; bad?: boolean }) {
  const parts = [
    ["System.out", "static PrintStream"],
    ["println(Object x)", "PrintStream method"],
    ["String.valueOf(x)", "null? → \"null\""],
    ["x.toString()", "dynamic dispatch"],
  ];
  return (
    <Svg w={680} h={130} label="System.out.println call chain">
      {parts.map(([t, s], i) => (
        <g key={t}>
          <Box x={10 + i * 170} y={14} w={150} h={62} tone={i === active ? "accent" : i < active ? "blue" : "plain"} title={t} sub={[s]} dashed={i > active} />
          {i < 3 && <Arrow from={[160 + i * 170, 45]} to={[178 + i * 170, 45]} />}
        </g>
      ))}
      <T x={340} y={112} kind={bad ? "a" : "g"}>
        {result}
      </T>
    </Svg>
  );
}

function PlayerState({ made, refs, note }: { made: boolean; refs: string[]; note: string }) {
  return (
    <Svg w={640} h={190} label="Player.instance and the references to it">
      <Box x={20} y={20} w={220} h={64} tone="accent" label="STATIC FIELD" title={made ? "instance = ●" : "instance = null"} code="first" line={2} />
      {made && (
        <>
          <Box x={400} y={20} w={220} h={64} tone="blue" label="THE ONLY OBJECT" title="Player" sub={["created once"]} code="first" line="4-6,10" />
          <Arrow from={[240, 52]} to={[398, 52]} tone="accent" head="accent" />
        </>
      )}
      {refs.map((r, i) => (
        <g key={r}>
          <Box x={300 + i * 110} y={120} w={90} h={40} title={r} code="first" line={18 + i} />
          <Arrow from={[345 + i * 110, 118]} to={[510, 86]} />
        </g>
      ))}
      <T x={130} y={140} kind="s">
        {note}
      </T>
    </Svg>
  );
}

function SingletonBody() {
  return (
    <>
      <Scenario
        title="A music app with exactly one player"
        cast={[
          ["Song", "a track with no toString(): prints as a cryptic Song@hash"],
          ["NamedSong", "a track that overrides toString(): prints readably"],
          ["Player", "the audio player: there must be exactly one, or two songs play at once"],
          ["HolderPlayer, EnumPlayer, DclPlayer", "three thread-safe ways to build the same player"],
        ]}
      >
        <p>
          The app logs songs with <code>System.out.println</code>, so we need to know how an object becomes text. And the app
          must never create two audio players, no matter how many screens ask for one. That's the singleton pattern. Two short
          topics that end OOP 2 and show up in almost every fresher interview.
        </p>
      </Scenario>

      <h2>
        How <code>System.out.println(obj)</code> works
      </h2>
      <Points>
        <li>
          <code>System</code> is a class, <code>out</code> is a <code>public static final PrintStream</code> field in it, and{" "}
          <code>println</code> is a method of <code>PrintStream</code>. That's why you never create a <code>System</code>{" "}
          object.
        </li>
        <li>
          <code>println(Object x)</code> calls <code>String.valueOf(x)</code>, which calls <code>x.toString()</code> (or
          returns <code>"null"</code>).
        </li>
        <li>
          The default <code>Object.toString()</code> gives <code>ClassName@</code> plus the hash code in hex. Override{" "}
          <code>toString()</code> to print something useful.
        </li>
      </Points>
      <Code
        id="pr"
        code={PRINT_CODE}
        hl="5"
        output={`Song@1dbd16a6
NamedSong{title=Numb}
null`}
        note="The text after @ changes from run to run. It is a hash code, not a memory address."
      />

      <Stepper code="pr2" after={<Code id="pr2" code={PRINT_CODE} />}>
        <Step line="11" caption={<><code>System.out</code> is a static field, so no <code>System</code> object is needed. It holds a <code>PrintStream</code>.</>}>
          <Chain active={0} result="System.out → a PrintStream" />
        </Step>
        <Step line="11" caption={<>A <code>NamedSong</code> is an <code>Object</code>, so the overload <code>println(Object x)</code> is chosen.</>}>
          <Chain active={1} result="println(Object x) with x = the NamedSong" />
        </Step>
        <Step line="11" caption={<><code>println</code> turns <code>x</code> into text with <code>String.valueOf(x)</code>. <code>x</code> isn't null, so it calls <code>x.toString()</code>.</>}>
          <Chain active={2} result="x != null → call x.toString()" />
        </Step>
        <Step line="5,11" caption={<>The object is a <code>NamedSong</code>, so its override runs (dynamic dispatch).</>}>
          <Chain active={3} result="NamedSong{title=Numb}" />
        </Step>
        <Step line="1,10" caption={<><code>Song</code> doesn't override <code>toString()</code>, so <code>Object</code>'s version runs: class name, <code>@</code>, hash in hex.</>}>
          <Chain active={3} result="Object.toString() → Song@1dbd16a6" bad />
        </Step>
        <Step line="12-13" caption={<>For <code>null</code>, <code>String.valueOf</code> returns <code>"null"</code> and stops. No <code>toString()</code> call, so no <code>NullPointerException</code>.</>}>
          <Chain active={2} result={'x == null → prints "null"'} bad />
        </Step>
      </Stepper>

      <h2>Singleton: exactly one object</h2>
      <p>The classic recipe, which interviewers expect you to write from memory:</p>
      <Figure caption="Three parts, each linked to its line. Remove any one and a second Player becomes possible, or the first becomes unreachable.">
        <Svg w={660} h={110} label="The three parts of a singleton">
          <Box x={10} y={14} w={200} h={80} tone="red" label="1 · BLOCK new" title="private Player()" sub={["nobody outside can new"]} mono={false} line="4-6" />
          <Box x={230} y={14} w={200} h={80} tone="blue" label="2 · HOLD THE ONE" title="private static instance" sub={["one per class"]} mono={false} line={2} />
          <Box x={450} y={14} w={200} h={80} tone="green" label="3 · HAND IT OUT" title="static getInstance()" sub={["no object needed to call"]} mono={false} line="8-13" />
        </Svg>
      </Figure>
      <Points>
        <li>
          A <code>private</code> constructor, so nobody outside can call <code>new</code>.
        </li>
        <li>
          A <code>private static</code> field that holds the one instance.
        </li>
        <li>
          A <code>public static getInstance()</code>. It has to be static because no object exists yet to call it on.
        </li>
      </Points>
      <Code code={SINGLE_CODE} hl="2,4,8" output={`Player created
true`} />
      <p>
        <L line={18} />, <L line={19} /> and <L line={20} /> all ask for a player, but <code>Player created</code> prints only
        once. <L line={21} /> confirms that the three references point at the same object.
      </p>

      <h2>
        <code>getInstance()</code>, first call vs. second call
      </h2>
      <Stepper code="first" after={<Code id="first" code={SINGLE_CODE} />}>
        <Step line="2" caption={<>Before anyone asks, the static field holds <code>null</code>. No <code>Player</code> exists.</>}>
          <PlayerState made={false} refs={[]} note="no Player yet" />
        </Step>
        <Step line="18,9" caption={<>First call. <code>instance == null</code> is true, so we go inside the <code>if</code>.</>}>
          <PlayerState made={false} refs={[]} note="null → must create" />
        </Step>
        <Step line="10,4-5" caption={<>The private constructor is allowed here: we're inside <code>Player</code>. It prints <code>Player created</code>, and the object is stored in <code>instance</code>.</>}>
          <PlayerState made refs={[]} note="prints: Player created" />
        </Step>
        <Step line="12,18" caption={<><code>return instance</code>: <code>obj1</code> now points at the object.</>}>
          <PlayerState made refs={["obj1"]} note="obj1 → the Player" />
        </Step>
        <Step line="19,9,12" caption={<>Second call. <code>instance</code> isn't null, so the <code>if</code> is skipped and the same object is returned. Nothing prints.</>}>
          <PlayerState made refs={["obj1", "obj2"]} note="not null → skip, reuse" />
        </Step>
        <Step line="20-21" caption={<>Third call, same story. <code>obj1 == obj2 && obj2 == obj3</code> compares references: all equal, so <code>true</code>.</>}>
          <PlayerState made refs={["obj1", "obj2", "obj3"]} note="prints: true" />
        </Step>
      </Stepper>

      <Compare>
        <Side kind="bad" title="Trying new from outside">
          <Code
            id="snew"
            code={`Player p = new Player();   // in Main`}
            outputKind="compile"
            output={`error: Player() has private access in Player`}
          />
        </Side>
        <Side kind="good" title="Ask the class instead">
          <Code id="sget" code={`Player p = Player.getInstance();`} />
        </Side>
      </Compare>

      <Callout kind="modern" title="Make it thread-safe">
        <p>
          The lazy version above is <strong>not thread-safe</strong>: two threads can both see <code>null</code> on{" "}
          <L code="main" line={9} /> and both run <L code="main" line={10} />, creating two players. Interviewers often ask for
          a fix. The three standard answers are below. The enum version also survives serialization and reflection attacks,
          which is why <em>Effective Java</em> recommends it.
        </p>
      </Callout>
      <Figure caption="The race in the lazy version: both threads pass the null check before either assigns.">
        <Svg w={640} h={150} label="Two threads racing through getInstance">
          <T x={20} y={30} kind="lab" anchor="start">
            THREAD A
          </T>
          <T x={20} y={100} kind="lab" anchor="start">
            THREAD B
          </T>
          <Box x={110} y={10} w={190} h={40} tone="amber" title="instance == null ✓" line={9} />
          <Box x={330} y={10} w={190} h={40} tone="red" title="new Player()" line={10} />
          <Box x={160} y={80} w={190} h={40} tone="amber" title="instance == null ✓" line={9} />
          <Box x={380} y={80} w={190} h={40} tone="red" title="new Player()" line={10} />
          <Arrow from={[300, 30]} to={[328, 30]} />
          <Arrow from={[350, 100]} to={[378, 100]} />
          <T x={320} y={142} kind="r">
            two Player objects: "Player created" prints twice
          </T>
        </Svg>
      </Figure>
      <Code id="safe" code={SAFE_CODE} hl="3,8,13" output={`true
1
true`} />
      <Table
        head={["Version", "How it stays single"]}
        rows={[
          [<L code="safe" line="1-5">Holder idiom</L>, <>The JVM initialises the nested <code>Holder</code> class only on first use of <code>getInstance()</code>, and class initialisation is thread-safe.</>],
          [<L code="safe" line="7-10">Enum</L>, <>The JVM guarantees exactly one <code>INSTANCE</code>, even across serialization and reflection.</>],
          [<L code="safe" line="12-23">Double-checked locking</L>, <>Locks only when <code>null</code>, then checks again. <code>volatile</code> stops another thread seeing a half-built object.</>],
        ]}
      />

      <Recap
        items={[
          <><code>println(obj)</code> → <code>String.valueOf(obj)</code> → <code>obj.toString()</code>, or <code>"null"</code> for null.</>,
          <>Without an override you get <code>ClassName@hash</code>. Override <code>toString()</code>.</>,
          <>Singleton = private constructor + private static field + public static <code>getInstance()</code>.</>,
          <>The plain lazy singleton isn't thread-safe. Use the holder idiom, an enum, or double-checked locking with <code>volatile</code>.</>,
        ]}
      />
    </>
  );
}

export const STATIC: Lesson[] = [
  {
    id: "packages",
    title: "Packages & Imports",
    module: "OOP 2 · Packages & Static",
    heading: "Packages and imports",
    lede: "A package is a folder for classes. It lets two classes share a name, and it is the boundary that access modifiers respect.",
    meta: (
      <span>
        <b>Level:</b> Beginner
      </span>
    ),
    Body: PackagesBody,
  },
  {
    id: "static",
    title: "The static Keyword",
    module: "OOP 2 · Packages & Static",
    heading: (
      <>
        The <code>static</code> keyword
      </>
    ),
    lede: "Instance members have one copy per object. Static members have one copy per class, shared by every object.",
    meta: (
      <span>
        <b>Level:</b> Beginner → Intermediate
      </span>
    ),
    Body: StaticBody,
  },
  {
    id: "inner-classes",
    title: "Inner & Nested Classes",
    module: "OOP 2 · Packages & Static",
    heading: "Inner and nested classes",
    lede: (
      <>
        A class can be declared inside another class. Whether it is <code>static</code> decides whether it needs an outer
        object.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: InnerBody,
  },
  {
    id: "singleton",
    title: "Singleton & println",
    module: "OOP 2 · Packages & Static",
    heading: (
      <>
        Singleton, and how <code>println</code> prints an object
      </>
    ),
    lede: "Two short topics that end OOP 2 and show up in almost every fresher interview.",
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: SingletonBody,
  },
];
