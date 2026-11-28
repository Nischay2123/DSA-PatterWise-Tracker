import type { ReactNode } from "react";
import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Figure, Hot, L, Later, Points, Recap, Scenario, Side, Step, Stepper, Svg, T, Table, type Lesson, type Tone } from "../kit";

/* ------------------------------------------------------------------ */
/* Shared drawing helpers for this module                              */
/* ------------------------------------------------------------------ */

/** A console panel that shows the last `max` printed lines. */
function Console({ x, y, w, h, lines, max = 4 }: { x: number; y: number; w: number; h: number; lines: string[]; max?: number }) {
  const shown = lines.slice(-max);
  return (
    <g>
      <rect className="sv-plain" x={x} y={y} width={w} height={h} rx={9} />
      <T x={x + 12} y={y + 20} kind="lab" anchor="start">
        CONSOLE
      </T>
      {shown.length === 0 && (
        <T x={x + 12} y={y + 42} kind="s" anchor="start">
          (nothing printed yet)
        </T>
      )}
      {shown.map((s, i) => (
        <T key={i} x={x + 12} y={y + 42 + i * 18} kind={i === shown.length - 1 ? "a" : "sm"} anchor="start">
          {s}
        </T>
      ))}
    </g>
  );
}

type Cls = "Box" | "BoxWeight" | "BoxPrice" | "BoxColor";

/** The Box family tree: Box ← BoxWeight ← BoxPrice, BoxColor. Arrows point to the parent (UML). */
function Tree({
  sub,
  tone = {},
  line = {},
  code,
  h = 310,
  label,
  children,
}: {
  sub: Record<Cls, string[]>;
  tone?: Partial<Record<Cls, Tone>>;
  line?: Partial<Record<Cls, string>>;
  code?: string;
  h?: number;
  label: string;
  children?: ReactNode;
}) {
  const at: Record<Cls, [number, number, number]> = {
    Box: [230, 20, 180],
    BoxWeight: [230, 124, 180],
    BoxPrice: [60, 234, 200],
    BoxColor: [380, 234, 200],
  };
  return (
    <Svg w={640} h={h} label={label}>
      <Arrow from={[320, 124]} to={[320, 86]} head="tri" />
      <Arrow d="M160 234 L160 212 L300 212 L300 192" head="tri" />
      <Arrow d="M480 234 L480 212 L340 212 L340 192" head="tri" />
      {(Object.keys(at) as Cls[]).map((c) => (
        <Box key={c} x={at[c][0]} y={at[c][1]} w={at[c][2]} h={66} tone={tone[c] ?? "plain"} title={c} sub={sub[c]} line={line[c]} code={code} />
      ))}
      {children}
    </Svg>
  );
}

/* ------------------------------------------------------------------ */
/* Inheritance                                                         */
/* ------------------------------------------------------------------ */

const INH_CODE = `class Box {
    double l, h, w;

    Box() { this.l = this.h = this.w = -1; }        // "not set yet"
    Box(double side) { this.l = this.h = this.w = side; }
    Box(double l, double h, double w) {
        System.out.println("Box class constructor");
        this.l = l; this.h = h; this.w = w;
    }
}

class BoxWeight extends Box {
    double weight;

    BoxWeight() { this.weight = -1; }               // super() is inserted for you
    BoxWeight(double l, double h, double w, double weight) {
        super(l, h, w);                             // the parent sets ITS fields
        this.weight = weight;                       // the child sets its own
    }
}

class BoxPrice extends BoxWeight {
    double cost;

    BoxPrice(double l, double h, double w, double weight, double cost) {
        super(l, h, w, weight);                     // BoxWeight passes l, h, w up
        this.cost = cost;
    }
}

class BoxColor extends BoxWeight {
    String color;

    BoxColor(double l, double h, double w, double weight, String color) {
        super(l, h, w, weight);
        this.color = color;
    }
}

public class Main {
    public static void main(String[] args) {
        BoxWeight b1 = new BoxWeight();
        System.out.println(b1.l + " " + b1.h + " " + b1.w + " " + b1.weight);
        BoxWeight b2 = new BoxWeight(2, 3, 4, 8);
        System.out.println(b2.l + " " + b2.h + " " + b2.w + " " + b2.weight);
        BoxPrice p = new BoxPrice(2, 3, 4, 8, 400);
        System.out.println(p.l + " " + p.weight + " " + p.cost);
        BoxColor c = new BoxColor(2, 3, 4, 8, "red");
        System.out.println(c.w + " " + c.weight + " " + c.color);
    }
}`;

const PRIV_CODE = `class Box {
    private double l = 5;
    public double getL() { return l; }
}

class BoxWeight extends Box {
    void show() {
        System.out.println(getL());   // fine: through a public method
        System.out.println(l);        // not accessible from the child
    }
}

public class Main {
    public static void main(String[] args) { new BoxWeight().show(); }
}`;

const IHS_CODE = `import java.util.*;

class InstrumentedHashSet extends HashSet<String> {
    int addCount = 0;                                   // how many items were ever added

    @Override public boolean add(String s) {
        addCount++;
        return super.add(s);
    }
    @Override public boolean addAll(Collection<? extends String> c) {
        addCount += c.size();
        return super.addAll(c);                         // HashSet's addAll calls add() for each item
    }
}

public class Main {
    public static void main(String[] args) {
        InstrumentedHashSet cities = new InstrumentedHashSet();
        cities.addAll(List.of("Pune", "Delhi", "Agra"));
        System.out.println(cities.addCount);            // we added 3 items
    }
}`;

const EX_BIKE = `class Vehicle {
    int wheels;
    Vehicle(int wheels) { this.wheels = wheels; }
}

class Bike extends Vehicle {
    boolean hasCarrier;
    Bike(boolean hasCarrier) {
        super(2);                      // a bike always has 2 wheels
        this.hasCarrier = hasCarrier;
    }
}

public class Main {
    public static void main(String[] args) {
        Bike b = new Bike(true);
        System.out.println(b.wheels + " " + b.hasCarrier);
    }
}`;

const EX_CUBE_BAD = `class Box {
    double l, h, w;
    Box(double side) { l = h = w = side; }
}

class Cube extends Box {
    String label;
}

public class Main {
    public static void main(String[] args) { }
}`;

const EX_CUBE_ERR = `Main.java:6: error: constructor Box in class Box cannot be applied to given types;
class Cube extends Box {
^
  required: double
  found:    no arguments
  reason: actual and formal argument lists differ in length`;

const EX_CUBE = `class Box {
    double l, h, w;
    Box(double side) { l = h = w = side; }
}

class Cube extends Box {
    String label;
    Cube(double side, String label) {
        super(side);                   // Box has no Box(), so we must call Box(double)
        this.label = label;
    }
}

public class Main {
    public static void main(String[] args) {
        Cube c = new Cube(3, "dice");
        System.out.println(c.l + " " + c.h + " " + c.w + " " + c.label);
    }
}`;

/** One object being built: its parts (Box part, BoxWeight part, ...) and what has been printed. */
function Build({ title, parts, out }: { title: string; parts: [string, string, Tone][]; out: string[] }) {
  const gap = 10;
  const pw = (390 - gap * (parts.length - 1)) / parts.length;
  return (
    <Svg w={660} h={150} label={`Building ${title}`}>
      <rect className="sv-plain" x={10} y={10} width={410} height={130} rx={12} />
      <T x={215} y={34} kind="tm">
        {title}
      </T>
      {parts.map(([lab, val, tone], i) => (
        <Box key={i} x={20 + i * (pw + gap)} y={48} w={pw} h={78} tone={tone} label={lab} sub={[val]} />
      ))}
      <Console x={440} y={10} w={210} h={130} lines={out} />
    </Svg>
  );
}

function InheritanceBody() {
  return (
    <>
      <Scenario
        title="The courier counter grows a product line"
        cast={[
          ["Box", "any parcel: length, height, width"],
          ["BoxWeight", "a parcel that was weighed: everything a Box has, plus weight"],
          ["BoxPrice", "a weighed parcel with a quoted price: adds cost"],
          ["BoxColor", "a weighed parcel in a coloured gift wrap: adds color"],
        ]}
      >
        <p>
          The counter started with plain boxes. Then it started weighing them, then quoting prices, then offering gift wrap.
          Each new kind of parcel is still a box, so nobody rewrites the length, height and width code. Each new class{" "}
          <em>extends</em> the one above it and adds only what is new.
        </p>
      </Scenario>

      <Callout kind="analogy" title="Analogy">
        <p>
          Parents pass money, traits and values to their children, and the children add things of their own. In code,{" "}
          <code>BoxWeight extends Box</code>: every <code>BoxWeight</code> has <code>l, h, w</code> from <code>Box</code>, plus
          its own <code>weight</code>.
        </p>
      </Callout>

      <Figure
        caption={
          <>
            UML convention: the hollow triangle sits on the parent. A child knows its parent. A parent knows nothing about its
            children, and siblings (<code>BoxPrice</code>, <code>BoxColor</code>) know nothing about each other.
          </>
        }
      >
        <Tree
          label="Box hierarchy with arrows pointing from child to parent"
          sub={{ Box: ["l, h, w"], BoxWeight: ["+ weight"], BoxPrice: ["+ cost"], BoxColor: ["+ color"] }}
          tone={{ Box: "accent", BoxWeight: "green", BoxPrice: "amber", BoxColor: "blue" }}
          line={{ Box: "1-2", BoxWeight: "12-13", BoxPrice: "22-23", BoxColor: "31-32" }}
        >
          <T x={500} y={110} kind="lab">
            EXTENDS · ARROW POINTS TO PARENT
          </T>
          <T x={112} y={150}>
            BoxPrice → BoxWeight → Box
          </T>
          <T x={112} y={166}>
            is multilevel
          </T>
          <T x={530} y={150}>
            two children of one
          </T>
          <T x={530} y={166}>
            parent: hierarchical
          </T>
        </Tree>
      </Figure>

      <Code
        code={INH_CODE}
        hl="12,17,22,26,31"
        output={`-1.0 -1.0 -1.0 -1.0
Box class constructor
2.0 3.0 4.0 8.0
Box class constructor
2.0 8.0 400.0
Box class constructor
4.0 8.0 red`}
      />

      <p>
        Every class in the picture is in the code with the same fields. <code>BoxWeight</code> never declares <code>l</code>,{" "}
        yet <L line={43} /> reads <code>b1.l</code>: it came from <code>Box</code>. A child sets up its parent's fields by
        calling the parent's constructor with <code>super(...)</code> (<L line={17} />), then sets its own (<L line={18} />).{" "}
        <code>BoxPrice</code> and <code>BoxColor</code> pass four values up to <code>BoxWeight</code> (<L line={26} />,{" "}
        <L line={35} />), which passes three of them on to <code>Box</code>. That is why "Box class constructor" prints for
        every parcel built with real sizes.
      </p>

      <h2>What happens when you build a child</h2>
      <p>Step through it. The parent part of the object is always filled in before the child part.</p>
      <Stepper code="steps" after={<Code id="steps" code={INH_CODE} />}>
        <Step
          line="42"
          caption={
            <>
              <code>new BoxWeight()</code>. Memory for the <em>whole</em> object is allocated, the Box part included, and every
              field starts at its default, 0.0.
            </>
          }
        >
          <Build title="b1 = new BoxWeight()" parts={[["BOX PART", "l=0 h=0 w=0", "plain"], ["BOXWEIGHT PART", "weight = 0", "plain"]]} out={[]} />
        </Step>
        <Step
          line="4,15"
          caption={
            <>
              <code>BoxWeight()</code> doesn't call <code>super(...)</code>, so Java inserts <code>super()</code> as its first
              line. <code>Box()</code> on <L line={4} /> runs first and marks the sizes as "not set yet".
            </>
          }
        >
          <Build title="b1 = new BoxWeight()" parts={[["BOX PART", "l=-1 h=-1 w=-1", "accent"], ["BOXWEIGHT PART", "weight = 0", "plain"]]} out={[]} />
        </Step>
        <Step line="15,43" caption={<>Back in <code>BoxWeight()</code>, the child sets its own field. Then <L line={43} /> prints all four.</>}>
          <Build
            title="b1 = new BoxWeight()"
            parts={[["BOX PART", "l=-1 h=-1 w=-1", "green"], ["BOXWEIGHT PART", "weight = -1", "accent"]]}
            out={["-1.0 -1.0 -1.0 -1.0"]}
          />
        </Step>
        <Step
          line="6-8,17,44"
          caption={
            <>
              <code>new BoxWeight(2, 3, 4, 8)</code>. This constructor calls <code>super(l, h, w)</code> itself, so the
              three-argument <code>Box</code> constructor runs and prints its line.
            </>
          }
        >
          <Build
            title="b2 = new BoxWeight(2, 3, 4, 8)"
            parts={[["BOX PART", "l=2 h=3 w=4", "accent"], ["BOXWEIGHT PART", "weight = 0", "plain"]]}
            out={["-1.0 -1.0 -1.0 -1.0", "Box class constructor"]}
          />
        </Step>
        <Step line="18,45" caption={<>Then the child sets <code>weight</code>, and <L line={45} /> prints the parcel.</>}>
          <Build
            title="b2 = new BoxWeight(2, 3, 4, 8)"
            parts={[["BOX PART", "l=2 h=3 w=4", "green"], ["BOXWEIGHT PART", "weight = 8", "accent"]]}
            out={["-1.0 -1.0 -1.0 -1.0", "Box class constructor", "2.0 3.0 4.0 8.0"]}
          />
        </Step>
        <Step
          line="6-8,17-18,26,46"
          caption={
            <>
              <code>new BoxPrice(2, 3, 4, 8, 400)</code> is two levels deep. <code>BoxPrice</code> calls <code>BoxWeight</code>,
              which calls <code>Box</code>. Box finishes first, then BoxWeight.
            </>
          }
        >
          <Build
            title="p = new BoxPrice(2, 3, 4, 8, 400)"
            parts={[["BOX", "l=2 h=3 w=4", "green"], ["BOXWEIGHT", "weight = 8", "green"], ["BOXPRICE", "cost = 0", "plain"]]}
            out={["Box class constructor", "2.0 3.0 4.0 8.0", "Box class constructor"]}
          />
        </Step>
        <Step
          line="27,47"
          caption={
            <>
              Last, <code>BoxPrice</code> sets <code>cost</code>. <code>BoxColor</code> on <L line={48} /> goes through exactly
              the same chain and adds <code>color</code>.
            </>
          }
        >
          <Build
            title="p = new BoxPrice(2, 3, 4, 8, 400)"
            parts={[["BOX", "l=2 h=3 w=4", "green"], ["BOXWEIGHT", "weight = 8", "green"], ["BOXPRICE", "cost = 400", "accent"]]}
            out={["2.0 3.0 4.0 8.0", "Box class constructor", "2.0 8.0 400.0"]}
          />
        </Step>
      </Stepper>

      <Callout kind="rule" title="Overriding in one line">
        <p>
          A child can give its <em>own version</em> of a method it inherits, with the same name and parameters. That is called{" "}
          <strong>overriding</strong>, and the child's version is an <strong>override</strong>. Writing <code>@Override</code>{" "}
          above it asks the compiler to check that the parent really has that method.{" "}
          <Later href="#/oop-java/polymorphism" lesson="Polymorphism">The full rules</Later>
        </p>
      </Callout>

      <h2>What a child does and doesn't get</h2>
      <Points>
        <li>
          <strong>Private members</strong> are <em>not</em> inherited. A private field still takes up space inside every child
          object, because the parent's methods need it. But it is not a member of the child, so the child's code can't name it.
          Reach it through the parent's public or protected methods (<code>getL()</code>).
        </li>
        <li>
          <strong>Constructors</strong> are never inherited. The child calls them with <code>super(...)</code>.
        </li>
        <li>
          <strong>Static members</strong> are inherited (accessible), but a static method can't be overridden. A child static method with the same name only <em>hides</em> the parent's.
        </li>
        <li>
          Every class without <code>extends</code> silently extends <code>java.lang.Object</code>. That's not multiple
          inheritance: <code>Object</code> just sits at the top of every chain.
        </li>
      </Points>
      <Code
        id="priv"
        code={PRIV_CODE}
        hl="2,9"
        outputKind="compile"
        output={`Main.java:9: error: l has private access in Box
        System.out.println(l);        // not accessible from the child
                           ^`}
      />
      <p>
        The <code>l</code> declared on <L code="priv" line={2} /> lives inside every <code>BoxWeight</code>, which is why{" "}
        <code>getL()</code> on <L code="priv" line={8} /> can return it. But <L code="priv" line={9} /> names it directly from the
        child, and <code>private</code> means "only code inside <code>Box</code>".
      </p>

      <h2>Types of inheritance</h2>
      <Table
        head={["Type", "Shape", "With classes", "Example"]}
        rows={[
          ["Single", "B extends A", "✓", "BoxWeight → Box"],
          ["Multilevel", "C → B → A", "✓", "BoxPrice → BoxWeight → Box"],
          ["Hierarchical", "B → A, C → A", "✓", "BoxPrice, BoxColor → BoxWeight"],
          ["Multiple", "C extends A, B", "✗ (interfaces only)", "class Car implements Engine, Media"],
          ["Hybrid", "a mix including multiple", "✗ (interfaces only)", "class + several interfaces"],
        ]}
      />

      <Callout kind="trap" title="Why no multiple inheritance of classes?">
        <p>
          Thought experiment: <code>class C extends A, B</code>, and both <code>A</code> and <code>B</code> have a field{" "}
          <code>n</code>. What does <code>c.n</code> print? Nobody can say, so Java forbids it. Interfaces get around this because
          they carry no instance state. Their default-method clashes have strict rules (see Interfaces).
        </p>
      </Callout>
      <Callout kind="warn" title={<>Use inheritance only for a real "is-a"</>}>
        <p>
          A <code>BoxPrice</code> <em>is a</em> weighed box, so <code>extends</code> fits. <code>Car extends Engine</code> is
          wrong: a car <em>has</em> an engine. That's{" "}
          <Later href="#/oop-java/composition" lesson="Composition & Relationships">composition (one object holding another as a field)</Later>.
        </p>
        <p>
          Inheritance also ties the child tightly to the parent's <em>insides</em>. If the parent changes how it works, a child
          that used to be correct can break. This is called the <strong>fragile base class</strong> problem.
        </p>
      </Callout>

      <Deep title="Fragile base class: a set that counts twice">
        <p>
          We want a set of cities that also counts how many cities were ever added. We extend <code>HashSet</code> and bump a
          counter in both <code>add</code> and <code>addAll</code>. (The <code>&lt;String&gt;</code> means "a set of
          Strings";{" "}
          <Later href="#/oop-java/generics" lesson="Generics & a Custom ArrayList">generics</Later> explain the angle brackets.)
        </p>
        <Code id="ihs" code={IHS_CODE} hl="11-12" output={`6`} />
        <p>
          We added 3 cities, but the count says 6. <code>HashSet</code>'s own <code>addAll</code> (which <L code="ihs" line={12} />{" "}
          calls) adds each item by calling <code>add()</code>. That is <em>our</em> overridden <code>add</code> on{" "}
          <L code="ihs" line={6} />, so every city is counted twice.
        </p>
        <p>
          Nothing in <code>HashSet</code>'s public API says <code>addAll</code> uses <code>add</code>. That's an internal
          detail, and a future version could change it. The fix is to stop extending: keep a <code>HashSet</code> as a private
          field and pass calls to it. That is{" "}
          <Later href="#/oop-java/composition" lesson="Composition & Relationships">composition</Later>.
        </p>
      </Deep>

      <Exercise
        title="Write it · a Bike is a Vehicle"
        hint={<>The child's constructor should call <code>super(2)</code> as its first line.</>}
        solution={<Code id="ex-bike" code={EX_BIKE} hl="9" output={`2 true`} />}
      >
        <p>
          Write <code>Vehicle</code> with an <code>int wheels</code> field and a constructor <code>Vehicle(int wheels)</code>.
          Then write <code>Bike extends Vehicle</code> with a <code>boolean hasCarrier</code> field. <code>Bike(boolean
          hasCarrier)</code> should always give the bike 2 wheels. Print both fields of <code>new Bike(true)</code>.
        </p>
      </Exercise>
      <Exercise
        title="Write it · fix the Cube"
        hint={<>Which constructor does Java call for you when a child doesn't write <code>super(...)</code>? Does <code>Box</code> have it?</>}
        solution={
          <>
            <p>
              Without a constructor, <code>Cube</code> gets a default one that calls <code>super()</code>. <code>Box</code> has
              no <code>Box()</code>, so it fails:
            </p>
            <Code id="ex-cube-bad" code={EX_CUBE_BAD} outputKind="compile" output={EX_CUBE_ERR} />
            <p>Give <code>Cube</code> a constructor that calls <code>Box(double)</code> itself:</p>
            <Code id="ex-cube" code={EX_CUBE} hl="8-11" output={`3.0 3.0 3.0 dice`} />
          </>
        }
      >
        <p>
          This doesn't compile. Find out why, then give <code>Cube</code> a constructor <code>Cube(double side, String
          label)</code> so that <code>new Cube(3, "dice")</code> works.
        </p>
        <Code id="ex-cube-task" code={EX_CUBE_BAD} />
      </Exercise>

      <Recap
        items={[
          <>
            <code>extends</code> gives the child the parent's non-private fields and methods. Add only what is new.
          </>,
          <>The parent part of an object is built first. A child calls the parent constructor with <code>super(...)</code>, or Java inserts <code>super()</code>.</>,
          <>Private members and constructors are not inherited. A private field still sits inside the child object, but only the parent's code can name it.</>,
          <>Single, multilevel and hierarchical work with classes. Multiple and hybrid need interfaces.</>,
          <>Inherit only for a true "is-a". "Has-a" is composition.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Parent reference, child object  (REFERENCE LESSON for the course)  */
/* ------------------------------------------------------------------ */

const PARENT_REF_CODE = `class Box {
    double l, h, w;
    Box(double l, double h, double w) { this.l = l; this.h = h; this.w = w; }
    double volume() { return l * h * w; }
    String describe() { return "box of volume " + volume(); }
}

class BoxWeight extends Box {
    double weight;
    BoxWeight(double l, double h, double w, double weight) {
        super(l, h, w);
        this.weight = weight;
    }
    @Override String describe() { return "box of volume " + volume() + ", " + weight + "kg"; }
    double shippingCost() { return weight * 10; }
}

public class Main {
    public static void main(String[] args) {
        Box box = new BoxWeight(2, 3, 4, 8);   // parent reference, child object
        System.out.println(box.w);             // Box declares w
        System.out.println(box.describe());    // which describe() runs?
        // box.weight; box.shippingCost();     // compile errors: Box declares neither

        if (box instanceof BoxWeight bw) {     // check the real object, then use it
            System.out.println(bw.shippingCost());
        }
    }
}`;

const EX_WEIGHT = `class Box {
    double l, h, w;
    Box(double l, double h, double w) { this.l = l; this.h = h; this.w = w; }
}

class BoxWeight extends Box {
    double weight;
    BoxWeight(double l, double h, double w, double weight) { super(l, h, w); this.weight = weight; }
}

public class Main {
    static double totalWeight(Box[] parcels) {
        double sum = 0;
        for (Box p : parcels) {
            if (p instanceof BoxWeight bw) {   // only weighed parcels have a weight
                sum += bw.weight;
            }
        }
        return sum;
    }

    public static void main(String[] args) {
        Box[] parcels = { new Box(1, 1, 1), new BoxWeight(2, 3, 4, 8), new BoxWeight(1, 2, 3, 2.5) };
        System.out.println(totalWeight(parcels));
    }
}`;

const EX_DOG = `class Animal {
    String sound() { return "..."; }
}

class Dog extends Animal {
    @Override String sound() { return "Woof"; }
    String fetch() { return "fetched the ball"; }
}

public class Main {
    public static void main(String[] args) {
        Animal a = new Dog();
        System.out.println(a.sound());       // which sound() runs?
        // a.fetch();                        // compile error: Animal has no fetch()
        if (a instanceof Dog d) {
            System.out.println(d.fetch());
        }
    }
}`;

// Two lanes: what the compiler sees (the reference) and what the JVM sees (the object).
function Lanes({ active, verdict, tone }: { active: "compile" | "run"; verdict: string; tone: "green" | "red" }) {
  return (
    <Svg w={640} h={150} label="Compiler lane and JVM lane">
      <Box x={10} y={20} w={290} h={84} tone={active === "compile" ? "accent" : "plain"} label="COMPILER · LOOKS AT" title="Box box" sub={["l, h, w, volume(), describe()"]} />
      <Box x={340} y={20} w={290} h={84} tone={active === "run" ? "accent" : "plain"} label="JVM · LOOKS AT" title="the BoxWeight object" sub={["describe() overridden, weight = 8"]} />
      <Arrow from={[300, 62]} to={[338, 62]} />
      <T x={active === "compile" ? 155 : 485} y={132} kind={tone === "green" ? "g" : "r"}>
        {verdict}
      </T>
    </Svg>
  );
}

function ParentRefBody() {
  return (
    <>
      <Scenario
        title="A courier's parcel counter"
        cast={[
          ["Box", "any parcel: has length, height, width and a volume"],
          ["BoxWeight", "a parcel that was weighed: adds weight and a shipping cost"],
          ["Box box", "the counter's label printer: it only knows how to print plain boxes"],
        ]}
      >
        <p>
          The counter's software was written for plain boxes. A weighed parcel arrives. The software can still take it, because
          every weighed parcel <em>is</em> a box. But through its box-shaped view it can only ask box questions, even though
          the parcel itself knows more. When it asks the parcel to describe itself, the parcel gives its own, fuller answer.
        </p>
      </Scenario>

      <Callout kind="rule" title="The rule">
        <p>
          <strong>
            The reference type (left side) decides <em>what</em> you can call. The object type (right side) decides{" "}
            <em>which version</em> runs.
          </strong>{" "}
          The compiler checks the first. The JVM decides the second, at runtime.
        </p>
      </Callout>

      <Figure
        caption={
          <>
            The reference is a window shaped like its own type. The whole <code>BoxWeight</code> is in memory, but a{" "}
            <code>Box</code>-shaped window only shows the <code>Box</code> part. Calling the overridden <code>describe()</code>{" "}
            still runs the child's code.
          </>
        }
      >
        <Svg w={680} h={280} label="A Box reference looking at a BoxWeight object">
          <T x={115} y={20} kind="lab">
            REFERENCE · COMPILE TIME
          </T>
          <Box x={20} y={32} w={190} h={68} tone="accent" title="Box box" sub={['"what can I call?"']} mono={false} line={20} />
          <Box x={20} y={120} w={190} h={64} tone="green" label="ALLOWED" sub={["l, h, w", "volume(), describe()"]} line="2,4-5" />
          <Box x={20} y={198} w={190} h={68} tone="red" label="COMPILE ERROR" sub={["box.weight", "box.shippingCost()"]} line={23} />
          <Arrow from={[212, 66]} to={[326, 92]} tone="accent" head="accent" label="points to" />
          <T x={500} y={20} kind="lab">
            OBJECT · RUNTIME
          </T>
          <rect className="sv-plain" x={330} y={32} width={340} height={234} rx={12} />
          <T x={500} y={58} kind="t">
            new BoxWeight(2, 3, 4, 8)
          </T>
          <Box x={350} y={74} w={300} h={98} tone="blue" label="BOX PART · VISIBLE THROUGH box" sub={["l = 2   h = 3   w = 4", "describe() → BoxWeight's override"]} line="2-3,14" />
          <Box x={350} y={184} w={300} h={66} tone="red" label="CHILD PART · HIDDEN FROM box" sub={["weight = 8   shippingCost()"]} line="9,15" />
        </Svg>
      </Figure>

      <Code
        code={PARENT_REF_CODE}
        hl="20"
        output={`4.0
box of volume 24.0, 8.0kg
80.0`}
      />

      <p>
        Read it against the picture. <L line={20} /> makes a <code>BoxWeight</code> but keeps it in a <code>Box</code> variable.{" "}
        <L line={21} /> works because <code>Box</code> declares <code>w</code>. <L line={22} /> compiles because <code>Box</code>{" "}
        declares <code>describe()</code>, yet it prints the weight, because the object is a <code>BoxWeight</code> and its
        override (its own version, marked <code>@Override</code>) on <L line={14} /> runs. <L line={23} /> would not compile:{" "}
        <code>Box</code> has no <code>weight</code>.
      </p>
      <p>
        <L line={25} /> asks "is the real object a <code>BoxWeight</code>?" If yes, <code>bw</code> is a new{" "}
        <code>BoxWeight</code> variable pointing at the same object, and it exists only where the check is true (inside the{" "}
        <code>if</code>). This short form is called <strong>pattern matching for instanceof</strong> (Java 16).
      </p>

      <h2>What happens on each call</h2>
      <p>Step through the two checks Java makes. The matching lines light up in the code.</p>
      <Stepper
        code="steps"
        after={<Code id="steps" code={PARENT_REF_CODE} />}
      >
        <Step line="20" caption={<>The variable is declared as <strong>Box</strong>. That is all the compiler will ever know about it.</>}>
          <Lanes active="compile" verdict="type of box = Box" tone="green" />
        </Step>
        <Step line="5,22" caption={<><code>box.describe()</code>: the compiler asks "does <strong>Box</strong> declare <code>describe()</code>?" Yes, so it compiles.</>}>
          <Lanes active="compile" verdict="✓ compiles" tone="green" />
        </Step>
        <Step line="14,22" caption={<>At runtime the JVM looks at the <strong>actual object</strong>, a BoxWeight, and runs its override. This is called <Later href="#/oop-java/polymorphism" lesson="Polymorphism">dynamic method dispatch (the JVM picks the method body from the real object)</Later>.</>}>
          <Lanes active="run" verdict="runs BoxWeight.describe()" tone="green" />
        </Step>
        <Step line="23" caption={<><code>box.shippingCost()</code>: the compiler asks Box again. Box has no such method, so it stops here. The object never gets asked.</>}>
          <Lanes active="compile" verdict="✗ compile error" tone="red" />
        </Step>
        <Step line="25-26" caption={<>To reach child-only members, check the real object with <code>instanceof</code>. Inside the <code>if</code>, <code>bw</code> is a BoxWeight reference.</>}>
          <Lanes active="run" verdict="✓ bw.shippingCost() = 80.0" tone="green" />
        </Step>
      </Stepper>

      <h2>The reverse is a compile error</h2>
      <p>
        Every <code>BoxWeight</code> is a <code>Box</code>, but not every <code>Box</code> is a <code>BoxWeight</code>. A{" "}
        <code>BoxWeight</code> reference promises a <code>weight</code>, and a plain <code>Box</code> object doesn't have one.
      </p>
      <Compare>
        <Side kind="good" title="Upcast · automatic, always safe">
          <Code id="up" code={`Box b = new BoxWeight(2, 3, 4, 8);`} />
          <p>Child object, parent reference. You lose access to the child's extras, never correctness.</p>
        </Side>
        <Side kind="bad" title="Parent object, child reference">
          <Code
            id="down"
            code={`BoxWeight b = new Box(2, 3, 4);`}
            outputKind="compile"
            output={`error: incompatible types: Box cannot be converted to BoxWeight`}
          />
          <p>The child's constructor never ran, so there is no <code>weight</code> to read.</p>
        </Side>
      </Compare>

      <Callout kind="trap" title="Trap · forcing it with a cast">
        <p>
          <code>BoxWeight b = (BoxWeight) new Box(2, 3, 4);</code> <em>compiles</em>, because a <code>Box</code> might be a{" "}
          <code>BoxWeight</code>. At runtime the JVM checks the real object and throws <code>ClassCastException</code>. Check with{" "}
          <code>instanceof</code> before you downcast, as on <L line="25" />.
        </p>
      </Callout>
      <Callout kind="trap" title="Trap · fields are not polymorphic">
        <p>
          If a child declares a field with the same name as the parent's, <code>parentRef.field</code> reads the{" "}
          <em>parent's</em> field. Only methods are chosen at runtime.
        </p>
      </Callout>

      <Points>
        <li>
          This rule is why <code>List&lt;String&gt; names = new ArrayList&lt;&gt;();</code> is good style: code against the
          interface, swap the implementation later.
        </li>
      </Points>

      <Exercise
        title="Write it · total weight at the counter"
        hint={<>Loop over the array. Only a <code>BoxWeight</code> has <code>weight</code>, so check with <code>instanceof</code> first.</>}
        solution={<Code id="ex-weight" code={EX_WEIGHT} hl="15-17" output={`10.5`} />}
      >
        <p>
          Using the <code>Box</code> and <code>BoxWeight</code> classes from this lesson, write{" "}
          <code>static double totalWeight(Box[] parcels)</code>. It adds up the weight of the weighed parcels and skips plain
          boxes. Test it on one plain box and two weighed parcels of 8 kg and 2.5 kg.
        </p>
      </Exercise>
      <Exercise
        title="Write it · Animal and Dog"
        hint={<>Which lines does the compiler check against <code>Animal</code>? Which version runs at runtime?</>}
        solution={<Code id="ex-dog" code={EX_DOG} hl="12-13,15-16" output={`Woof\nfetched the ball`} />}
      >
        <p>
          Write <code>Animal</code> with <code>String sound()</code> returning <code>"..."</code>, and <code>Dog extends
          Animal</code> that overrides <code>sound()</code> to return <code>"Woof"</code> and adds <code>String fetch()</code>.
          In <code>main</code>, store a <code>Dog</code> in an <code>Animal</code> variable, print its sound, then call{" "}
          <code>fetch()</code> safely.
        </p>
      </Exercise>

      <Recap
        items={[
          <>Left side (reference type) = what you may call. Checked by the compiler.</>,
          <>Right side (object type) = which overridden version runs. Chosen by the JVM.</>,
          <>Upcasting is automatic. Downcasting needs a cast, and an <code>instanceof</code> check to be safe.</>,
          <>Fields and static methods follow the reference type. Only instance methods are dynamic.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* super and constructor order                                         */
/* ------------------------------------------------------------------ */

const SUPER_CODE = `class Box {
    double l, h, w;
    Box(double l, double h, double w) {
        this.l = l; this.h = h; this.w = w;
        System.out.println("1. Box constructor");
    }
    String info() { return "Box " + l + "x" + h + "x" + w; }
}

class BoxWeight extends Box {
    double weight;
    BoxWeight(double l, double h, double w, double weight) {
        super(l, h, w);                         // immediate parent only
        this.weight = weight;
        System.out.println("2. BoxWeight constructor");
    }
    @Override String info() { return super.info() + ", " + weight + "kg"; }
}

class BoxPrice extends BoxWeight {
    double cost;
    BoxPrice(double l, double h, double w, double weight, double cost) {
        super(l, h, w, weight);                 // BoxWeight passes the rest up
        this.cost = cost;
        System.out.println("3. BoxPrice constructor");
    }
    @Override String info() { return super.info() + ", Rs " + cost; }
}

public class Main {
    public static void main(String[] args) {
        BoxPrice p = new BoxPrice(2, 3, 4, 8, 400);
        System.out.println(p.info());
    }
}`;

const ORDER_CODE = `class Box {
    static { System.out.println("Box static block"); }
    double l = 2;
    { System.out.println("Box instance block, l = " + l); }
    Box() { System.out.println("Box constructor, describe() says: " + describe()); }
    String describe() { return "plain box"; }
}

class BoxWeight extends Box {
    static { System.out.println("BoxWeight static block"); }
    double weight = 8;
    { System.out.println("BoxWeight instance block, weight = " + weight); }
    BoxWeight() {
        super();                        // parent's init + constructor run inside this call
        System.out.println("BoxWeight constructor");
    }
    @Override String describe() { return "weight = " + weight; }
}

public class Main {
    public static void main(String[] args) {
        new BoxWeight();
        System.out.println("-- next parcel --");
        new BoxWeight();
    }
}`;

const EX_ORDER = `class A {
    static { System.out.println("A static"); }
    A() { System.out.println("A constructor"); }
}
class B extends A {
    static { System.out.println("B static"); }
    B() { System.out.println("B constructor"); }
}
class C extends B {
    static { System.out.println("C static"); }
    C() { System.out.println("C constructor"); }
}

public class Main {
    public static void main(String[] args) {
        new C();
        new C();
    }
}`;

const EX_COLOR = `class Box {
    double l, h, w;
    Box(double l, double h, double w) { this.l = l; this.h = h; this.w = w; }
    String info() { return "Box " + l + "x" + h + "x" + w; }
}

class BoxWeight extends Box {
    double weight;
    BoxWeight(double l, double h, double w, double weight) { super(l, h, w); this.weight = weight; }
    @Override String info() { return super.info() + ", " + weight + "kg"; }
}

class BoxColor extends BoxWeight {
    String color;
    BoxColor(double l, double h, double w, double weight, String color) {
        super(l, h, w, weight);
        this.color = color;
    }
    @Override String info() { return super.info() + ", wrapped in " + color; }
}

public class Main {
    public static void main(String[] args) {
        System.out.println(new BoxColor(2, 3, 4, 8, "red").info());
    }
}`;

const ORDER_OUT = [
  "Box static block",
  "BoxWeight static block",
  "Box instance block, l = 2.0",
  "Box constructor, describe() says: weight = 0.0",
  "BoxWeight instance block, weight = 8.0",
  "BoxWeight constructor",
  "-- next parcel --",
  "Box instance block, l = 2.0",
  "Box constructor, describe() says: weight = 0.0",
  "BoxWeight instance block, weight = 8.0",
  "BoxWeight constructor",
];

const STAGES: [number, number, number, string][] = [
  [20, 30, 290, "1  Parent static fields + blocks"],
  [330, 30, 290, "2  Child static fields + blocks"],
  [20, 106, 600, "3  Memory allocated, every field set to its default (0, null, false)"],
  [20, 148, 290, "4  Parent field inits + { } blocks"],
  [330, 148, 290, "5  Parent constructor body"],
  [20, 190, 290, "6  Child field inits + { } blocks"],
  [330, 190, 290, "7  Child constructor body"],
];

/** The seven initialisation stages. `active` (1-7) is lit; `done` stages are green. Optional console underneath. */
function Order({ active, done = 0, out, line }: { active?: number; done?: number; out?: string[]; line?: boolean }) {
  const stageLines = ["2", "10", "22", "3-4", "5", "11-12", "15"];
  return (
    <Svg w={640} h={out ? 350 : 232} label="Initialisation order">
      <T x={20} y={20} kind="lab" anchor="start">
        ONCE, WHEN THE CLASSES ARE FIRST USED
      </T>
      <T x={20} y={96} kind="lab" anchor="start">
        EVERY TIME YOU WRITE new BoxWeight()
      </T>
      {STAGES.map(([x, y, w, text], i) => (
        <Box
          key={i}
          x={x}
          y={y}
          w={w}
          h={34}
          rx={7}
          tone={active === i + 1 ? "accent" : i + 1 <= done ? "green" : i < 2 ? "blue" : "plain"}
          title={text}
          line={line ? stageLines[i] : undefined}
          code="ord"
        />
      ))}
      {out && <Console x={20} y={238} w={600} h={104} lines={out} max={3} />}
    </Svg>
  );
}

function SuperOrderBody() {
  return (
    <>
      <Scenario
        title="Quoting a priced parcel at the counter"
        cast={[
          ["Box", "sets the sizes l, h, w and can describe them"],
          ["BoxWeight", "adds the weight, and adds it to the description"],
          ["BoxPrice", "adds the quoted cost, and adds it to the description"],
        ]}
      >
        <p>
          The clerk builds one priced parcel: 2 × 3 × 4, 8 kg, Rs 400. <code>BoxPrice</code> only knows about cost. It hands
          the sizes and weight up to its parent, and the parent hands the sizes up to <em>its</em> parent. Each class fills in
          its own part, top first.
        </p>
      </Scenario>

      <h2>
        Three uses of <code>super</code>
      </h2>
      <Points>
        <li>
          <code>super(args)</code>: call the immediate parent's constructor. It must be the first statement. If you don't write
          one, Java inserts <code>super()</code>, so a parent with no no-arg constructor forces every child to call{" "}
          <code>super(args)</code> explicitly.
        </li>
        <li>
          <code>super.method()</code>: run the parent's version of a method you overrode.
        </li>
        <li>
          <code>super.field</code>: reach a parent field hidden by a child field of the same name.
        </li>
      </Points>

      <Figure
        caption={
          <>
            Calls go up (left), constructors finish top-down (right). <code>BoxPrice</code> can only talk to{" "}
            <code>BoxWeight</code>; it relies on it to pass the sizes on to <code>Box</code>.
          </>
        }
      >
        <Svg w={700} h={256} label="super calls going up, constructors finishing top-down">
          <Box x={200} y={20} w={240} h={56} tone="accent" title="Box" sub={["l, h, w · info()"]} line="3-7" />
          <Box x={200} y={100} w={240} h={56} tone="green" title="BoxWeight" sub={["+ weight · info()"]} line="12-17" />
          <Box x={200} y={180} w={240} h={56} tone="amber" title="BoxPrice" sub={["+ cost · info()"]} line="22-27" />
          <Arrow d="M200 208 L160 208 L160 136 L198 136" tone="accent" head="accent" />
          <Arrow d="M200 120 L160 120 L160 56 L198 56" tone="accent" head="accent" />
          <T x={152} y={176} kind="sm" anchor="end">
            super(2, 3, 4, 8)
          </T>
          <T x={152} y={92} kind="sm" anchor="end">
            super(2, 3, 4)
          </T>
          <Arrow from={[452, 40]} to={[452, 214]} tone="green" head="green" />
          <T x={466} y={52} kind="g" anchor="start">
            1. Box constructor
          </T>
          <T x={466} y={132} kind="g" anchor="start">
            2. BoxWeight constructor
          </T>
          <T x={466} y={212} kind="g" anchor="start">
            3. BoxPrice constructor
          </T>
        </Svg>
      </Figure>

      <Code
        code={SUPER_CODE}
        hl="13,17,23,27"
        output={`1. Box constructor
2. BoxWeight constructor
3. BoxPrice constructor
Box 2.0x3.0x4.0, 8.0kg, Rs 400.0`}
      />
      <p>
        <L line={23} /> sends four values to <code>BoxWeight</code>, and <L line={13} /> sends three of them to <code>Box</code>.
        Nothing prints until <code>Box</code>'s constructor finishes, so the numbers come out 1, 2, 3. The description is built
        the same way: <code>BoxPrice.info()</code> on <L line={27} /> asks <code>super.info()</code> for the start of the string,
        which itself asks <code>Box.info()</code> (<L line={17} />), and each level appends its own part.
      </p>
      <Callout kind="warn" title={<>No <code>super.super</code></>}>
        <p>
          You can only go one level up. <code>BoxPrice</code> can't skip <code>BoxWeight</code> to reach <code>Box</code>{" "}
          directly. It relies on <code>BoxWeight</code> to pass things up.
        </p>
      </Callout>

      <h2>The full initialisation order</h2>
      <Figure
        caption={
          <>
            Steps 4 to 7 happen because the child constructor's first act is <code>super(...)</code>. The child's own fields
            aren't set until step 6.
          </>
        }
      >
        <Order line />
      </Figure>
      <p>
        This program has every stage in it: static blocks, field initialisers, instance blocks and constructors in both classes.
        Box's constructor also calls <code>describe()</code>, which <code>BoxWeight</code> overrides. Step through it and watch
        the console.
      </p>
      <Stepper code="ord" after={<Code id="ord" code={ORDER_CODE} hl="5,17" output={ORDER_OUT.join("\n")} />}>
        <Step line="2,22" caption={<><L code="ord" line={22} /> is the first use of <code>BoxWeight</code>, so the JVM <em>initialises</em> both classes, parent first. Initialising a class means running its static field setters and static blocks. Box's static block runs.</>}>
          <Order active={1} out={ORDER_OUT.slice(0, 1)} />
        </Step>
        <Step line="10" caption={<>Then the child's static block. Static work happens once per class, not once per object.</>}>
          <Order active={2} done={1} out={ORDER_OUT.slice(0, 2)} />
        </Step>
        <Step line="3,11,22" caption={<>Now <code>new</code> allocates the object. Every field holds its default: <code>l = 0.0</code>, <code>weight = 0.0</code>. Nothing prints.</>}>
          <Order active={3} done={2} out={ORDER_OUT.slice(0, 2)} />
        </Step>
        <Step line="3-4,14" caption={<>The <code>BoxWeight()</code> constructor starts with <code>super()</code>. Before Box's constructor body, Box's field initialiser (<code>l = 2</code>) and instance block run.</>}>
          <Order active={4} done={3} out={ORDER_OUT.slice(0, 3)} />
        </Step>
        <Step
          line="5,17"
          caption={
            <>
              Box's constructor body calls <code>describe()</code>. The object is a BoxWeight, so the override on{" "}
              <L code="ord" line={17} /> runs. But <code>weight</code> hasn't been set yet: it prints <strong>0.0</strong>, not
              8.0.
            </>
          }
        >
          <Order active={5} done={4} out={ORDER_OUT.slice(0, 4)} />
        </Step>
        <Step line="11-12" caption={<>Back in the child: only now does <code>weight = 8</code> run, followed by the child's instance block.</>}>
          <Order active={6} done={5} out={ORDER_OUT.slice(0, 5)} />
        </Step>
        <Step line="15" caption={<>Finally the rest of the child's constructor body.</>}>
          <Order active={7} done={6} out={ORDER_OUT.slice(0, 6)} />
        </Step>
        <Step line="23-24" caption={<>The second <code>new BoxWeight()</code> repeats steps 3 to 7. The static blocks don't run again.</>}>
          <Order done={7} out={ORDER_OUT} />
        </Step>
      </Stepper>

      <Callout kind="trap" title="Trap · overridable method in a constructor">
        <p>
          If the parent constructor calls a method the child overrides, the child's version runs at step 5,{" "}
          <em>before</em> the child's fields are set at step 6, so it sees <code>null</code> or 0. That is the{" "}
          <code>weight = 0.0</code> line above. See "Calling an overridable method from a constructor" and "Initialisation order
          across a hierarchy" in Interview Traps.
        </p>
      </Callout>
      <Callout kind="modern" title="Modern Java">
        <p>
          "<code>super(...)</code> must be the first statement" holds up to Java 24. Java 25's flexible constructor bodies (JEP
          513) allow statements before <code>super(...)</code>, such as validating arguments, as long as they don't use{" "}
          <code>this</code>. For interviews, give the classic rule and mention the change.
        </p>
      </Callout>
      <Deep title="Loading vs initialising a class">
        <p>
          Static blocks run when a class is <strong>initialised</strong>, not when it is loaded. Loading only reads the{" "}
          <code>.class</code> file into memory, and the JVM may do it early. Initialisation happens on first real use: the first{" "}
          <code>new</code>, the first static method call, or the first read or write of a static field (compile-time
          constants excepted). A parent is always initialised before its child.
        </p>
      </Deep>

      <Exercise
        title="Write it · three generations"
        hint={<>Static blocks: once per class, parent first. Constructors: once per object, parent first.</>}
        solution={
          <Code
            id="ex-order"
            code={EX_ORDER}
            hl="16-17"
            output={`A static
B static
C static
A constructor
B constructor
C constructor
A constructor
B constructor
C constructor`}
          />
        }
      >
        <p>
          Write classes <code>A</code>, <code>B extends A</code> and <code>C extends B</code>. Give each a static block and a
          no-arg constructor that print the class name. In <code>main</code>, create two <code>C</code> objects. Write down the
          nine lines you expect <em>before</em> you run it.
        </p>
      </Exercise>
      <Exercise
        title="Write it · describe the gift wrap"
        hint={<>Start the string with <code>super.info()</code>, then append your own part.</>}
        solution={<Code id="ex-color" code={EX_COLOR} hl="19" output={`Box 2.0x3.0x4.0, 8.0kg, wrapped in red`} />}
      >
        <p>
          Add <code>BoxColor extends BoxWeight</code> to this lesson's <code>Box</code>/<code>BoxWeight</code> pair, with a{" "}
          <code>String color</code>. Override <code>info()</code> so that <code>new BoxColor(2, 3, 4, 8, "red").info()</code>{" "}
          returns <code>Box 2.0x3.0x4.0, 8.0kg, wrapped in red</code>. Don't repeat any code from the parents.
        </p>
      </Exercise>

      <Recap
        items={[
          <>
            <code>super(args)</code> calls the immediate parent's constructor, first. No call written means <code>super()</code> is
            inserted.
          </>,
          <>
            <code>super.method()</code> runs the parent's version. There is no <code>super.super</code>.
          </>,
          <>Order: parent static, child static, then per object: defaults, parent fields + blocks, parent constructor, child fields + blocks, child constructor.</>,
          <>Never call an overridable method from a constructor: the child's fields aren't set yet.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Polymorphism                                                        */
/* ------------------------------------------------------------------ */

const OVERLOAD_CODE = `public class Main {
    static int fee(int kg, int zone)            { return kg * 10 + zone * 5; }
    static int fee(int kg, int zone, int extra) { return kg * 10 + zone * 5 + extra; }
    static double fee(double kg, int zone)      { return kg * 10 + zone * 5; }
    static void label(long id)    { System.out.println("long version"); }
    static void label(Integer id) { System.out.println("Integer version"); }
    static void label(int... ids) { System.out.println("varargs version"); }

    public static void main(String[] args) {
        System.out.println(fee(2, 3));
        System.out.println(fee(2, 3, 40));
        System.out.println(fee(2.5, 3));
        label(7);           // no label(int): widening to long beats boxing to Integer
    }
}`;

const DISPATCH_CODE = `class Box {
    double l, h, w;
    Box(double l, double h, double w) { this.l = l; this.h = h; this.w = w; }
    String describe() { return "Box " + l + "x" + h + "x" + w; }
}
class BoxWeight extends Box {
    double weight;
    BoxWeight(double l, double h, double w, double weight) { super(l, h, w); this.weight = weight; }
    @Override String describe() { return "BoxWeight " + weight + "kg"; }
}
class BoxPrice extends BoxWeight {
    double cost;
    BoxPrice(double l, double h, double w, double weight, double cost) { super(l, h, w, weight); this.cost = cost; }
    @Override String describe() { return "BoxPrice Rs " + cost; }
}
class BoxColor extends BoxWeight {
    String color;
    BoxColor(double l, double h, double w, double weight, String color) { super(l, h, w, weight); this.color = color; }
    // no describe() here: BoxColor inherits BoxWeight's
}

public class Main {
    public static void main(String[] args) {
        Box[] parcels = { new Box(2, 3, 4), new BoxWeight(2, 3, 4, 8),
                          new BoxPrice(2, 3, 4, 8, 400), new BoxColor(2, 3, 4, 8, "red") };
        for (Box p : parcels) {
            System.out.println(p.describe());   // one line, the right version for each parcel
        }
    }
}`;

const RULES_CODE = `class Box {
    static void greeting() { System.out.println("Hey, I am in Box greeting"); }
    Box create() { return new Box(); }
}
class BoxWeight extends Box {
    static void greeting() { System.out.println("Hey, I am in BoxWeight greeting"); }  // hides
    @Override BoxWeight create() { return new BoxWeight(); }   // covariant return type
}

public class Main {
    public static void main(String[] args) {
        Box b = new BoxWeight();
        b.greeting();                                      // chosen by the reference type
        BoxWeight.greeting();
        System.out.println(b.create().getClass().getSimpleName());
    }
}`;

const NARROW_CODE = `class Box {
    public String describe() { return "box"; }
}
class BoxWeight extends Box {
    @Override protected String describe() { return "weighed box"; }
}
public class Main {
    public static void main(String[] args) { }
}`;

const LADDER: [string, string][] = [
  ["Phase 1", "exact or widening only"],
  ["Phase 2", "+ boxing (int → Integer)"],
  ["Phase 3", "+ varargs (int...)"],
];

/** The three overload-resolution phases. Each phase gets a tone; `verdict` is written under phase `at` (0-2). */
function Ladder({ tones, verdict, at, good }: { tones: Tone[]; verdict?: string; at?: number; good?: boolean }) {
  return (
    <Svg w={640} h={verdict ? 104 : 74} label="Overload resolution phases">
      {LADDER.map(([t, s], i) => (
        <g key={i}>
          <Box x={6 + i * 214} y={12} w={190} h={50} rx={8} tone={tones[i]} title={t} sub={[s]} />
          {i < 2 && <Arrow from={[198 + i * 214, 37]} to={[218 + i * 214, 37]} tone="accent" head="accent" />}
        </g>
      ))}
      {verdict && at !== undefined && (
        <T x={101 + at * 214} y={90} kind={good ? "g" : "r"}>
          {verdict}
        </T>
      )}
    </Svg>
  );
}

const NULL_CODE = `public class Main {
    static void print(Object o) { System.out.println("Object version"); }
    static void print(String s) { System.out.println("String version"); }

    public static void main(String[] args) {
        print(null);       // null fits both: String is more specific
        print(42);         // an int is not a String: only print(Object) applies
    }
}`;

const AMB_CODE = `public class Main {
    static void f(int a, long b) { System.out.println("int, long"); }
    static void f(long a, int b) { System.out.println("long, int"); }

    public static void main(String[] args) {
        f(1, 1);
    }
}`;

const TWO_STEP_CODE = `class Box {
    void ship(Object to) { System.out.println("Box.ship(Object)"); }
    void ship(String to) { System.out.println("Box.ship(String)"); }
}
class BoxWeight extends Box {
    @Override void ship(Object to) { System.out.println("BoxWeight.ship(Object)"); }
}

public class Main {
    public static void main(String[] args) {
        Box b = new BoxWeight();
        Object city = "Pune";        // holds a String, but its declared type is Object
        b.ship(city);                // step 1 (compiler): ship(Object)  step 2 (JVM): BoxWeight's body
        b.ship("Pune");              // step 1: ship(String)  step 2: BoxWeight has none, Box's runs
    }
}`;

const EX_AREA = `public class Main {
    static int area(int side)          { return side * side; }
    static int area(int l, int w)      { return l * w; }
    static double area(double radius)  { return 3.14 * radius * radius; }

    public static void main(String[] args) {
        System.out.println(area(4));
        System.out.println(area(4, 5));
        System.out.println(area(2.0));
    }
}`;

const EX_SHAPES = `class Shape {
    double area() { return 0; }
}
class Square extends Shape {
    double side;
    Square(double side) { this.side = side; }
    @Override double area() { return side * side; }
}
class Rect extends Shape {
    double l, w;
    Rect(double l, double w) { this.l = l; this.w = w; }
    @Override double area() { return l * w; }
}

public class Main {
    public static void main(String[] args) {
        Shape[] shapes = { new Square(3), new Rect(2, 5), new Square(1) };
        double total = 0;
        for (Shape s : shapes) total += s.area();   // the right area() for each shape
        System.out.println(total);
    }
}`;

const EX_PAY = `public class Main {
    static void pay(long amount)    { System.out.println("long"); }
    static void pay(Integer amount) { System.out.println("Integer"); }
    static void pay(Object amount)  { System.out.println("Object"); }

    public static void main(String[] args) {
        pay(5);        // int
        pay('a');      // char
        pay("5");      // String
    }
}`;

const DISPATCH_SUB: Record<Cls, string[]> = {
  Box: ["describe()"],
  BoxWeight: ["+ weight · describe()"],
  BoxPrice: ["+ cost · describe()"],
  BoxColor: ["+ color · no describe()"],
};

/** Dispatch on the family tree: the object's class is blue, the class whose describe() runs is green. */
function Dispatch({ obj, found, printed }: { obj: Cls; found: Cls; printed: string }) {
  const tone: Partial<Record<Cls, Tone>> = { [obj]: "blue", [found]: "green" };
  return (
    <Tree label={`Dispatching describe() on a ${obj}`} sub={DISPATCH_SUB} tone={tone} h={340}>
      <T x={20} y={326} kind="lab" anchor="start">
        Box p → {obj} object
      </T>
      <T x={620} y={326} kind="g" anchor="end">
        {`prints "${printed}"`}
      </T>
      {obj !== found && (
        <T x={492} y={206} kind="r" anchor="start">
          not here, go up
        </T>
      )}
    </Tree>
  );
}

function PolymorphismBody() {
  return (
    <>
      <Scenario
        title="Fees and labels at the parcel counter"
        cast={[
          ["fee(...)", "the fee calculator: one name, several parameter lists (overloading)"],
          ["label(...)", "the tracking-label printer: shows which overload the compiler picks"],
          ["Box", "a plain parcel, describes its sizes"],
          ["BoxWeight", "a weighed parcel, describes its weight"],
          ["BoxPrice", "a priced parcel, describes its cost"],
          ["BoxColor", "a gift-wrapped parcel that keeps BoxWeight's description"],
        ]}
      >
        <p>
          The clerk always says "fee" and "describe", whatever the parcel. The <em>compiler</em> picks the right{" "}
          <code>fee</code> from the arguments typed in. The <em>JVM</em> picks the right <code>describe()</code> from the parcel
          actually on the counter. Same words, different forms.
        </p>
      </Scenario>

      <Table
        head={["", "Compile-time (static, early binding)", "Runtime (dynamic, late binding)"]}
        rows={[
          ["Achieved by", <>Method <strong>overloading</strong> (and constructor overloading)</>, <>Method <strong>overriding</strong></>],
          ["Decided by", "The compiler, from the declared argument types", "The JVM, from the actual object"],
          ["Where", "Usually within one class", "Across a parent and child"],
          ["Signature", "Same name, different parameter list", "Same name, same parameters"],
          ["Return type", "May differ, but can't be the only difference", "Same, or a subtype (covariant)"],
        ]}
      />

      <h2>Overloading</h2>
      <p>
        Same method name, different number, type or order of parameters. The return type alone doesn't count, because the
        compiler couldn't tell which method you meant. Java doesn't let you overload operators; <code>+</code> for String
        concatenation is built into the language.
      </p>
      <Code
        id="ov"
        code={OVERLOAD_CODE}
        hl="2-4,13"
        output={`35
75
40.0
long version`}
      />
      <p>
        <L code="ov" line={10} /> has two ints, so it matches <L code="ov" line={2} />. <L code="ov" line={11} /> has three, so{" "}
        <L code="ov" line={3} />. <L code="ov" line={12} /> starts with a double, so <L code="ov" line={4} />, which returns a
        double: <code>40.0</code>. <L code="ov" line={13} /> is the interesting one: there is no <code>label(int)</code>.
      </p>

      <h3>How the compiler picks an overload</h3>
      <p>
        The compiler looks for a match in three phases and stops at the first phase that finds one. Each phase allows one more
        kind of conversion. <strong>Widening</strong> means moving to a bigger primitive type (<code>int</code> to{" "}
        <code>long</code>). <strong>Boxing</strong> means wrapping a primitive in its class (<code>int</code> to{" "}
        <code>Integer</code>).
      </p>
      <Stepper code="ovs" after={<Code id="ovs" code={OVERLOAD_CODE} />}>
        <Step line="5-7,13" caption={<><code>label(7)</code>: the argument is an <code>int</code>. The candidates are the three <code>label</code> methods.</>}>
          <Ladder tones={["plain", "plain", "plain"]} />
        </Step>
        <Step line="5,13" caption={<>Phase 1 allows an exact match or widening, but no boxing and no varargs. There is no <code>label(int)</code>, but an <code>int</code> widens to a <code>long</code>, so <code>label(long)</code> matches. The search stops. Output: <code>long version</code>.</>}>
          <Ladder tones={["green", "plain", "plain"]} verdict="✓ label(long)" at={0} good />
        </Step>
        <Step line="6,13" caption={<>Delete <L code="ovs" line={5} /> and compile again: phase 1 finds nothing. Phase 2 also allows boxing, so <code>7</code> becomes an <code>Integer</code>. Output: <code>Integer version</code>.</>}>
          <Ladder tones={["red", "green", "plain"]} verdict="✓ label(Integer)" at={1} good />
        </Step>
        <Step line="7,13" caption={<>Delete <L code="ovs" line={6} /> too: only phase 3 allows varargs, so it is the last resort. Output: <code>varargs version</code>.</>}>
          <Ladder tones={["red", "red", "green"]} verdict="✓ label(int...)" at={2} good />
        </Step>
      </Stepper>

      <h3>Two matches in one phase: the most specific wins</h3>
      <p>
        Sometimes one phase finds several methods. Then the compiler picks the <strong>most specific</strong> one. Method A is
        more specific than method B if anything you could pass to A, you could also pass to B. <code>print(String)</code> is
        more specific than <code>print(Object)</code>, because every <code>String</code> is an <code>Object</code>.
      </p>
      <Code id="nul" code={NULL_CODE} hl="6" output={`String version\nObject version`} />
      <p>
        <code>null</code> on <L code="nul" line={6} /> can be a <code>String</code> or an <code>Object</code>, so both methods
        match. The more specific <code>print(String)</code> wins. On <L code="nul" line={7} />, <code>42</code> can't be a{" "}
        <code>String</code>, so only <code>print(Object)</code> is left (after boxing <code>42</code> to an{" "}
        <code>Integer</code> in phase 2).
      </p>
      <p>If no method is more specific than all the others, the call is ambiguous and won't compile:</p>
      <Code
        id="amb"
        code={AMB_CODE}
        hl="6"
        outputKind="compile"
        output={`Main.java:6: error: reference to f is ambiguous
        f(1, 1);
        ^
  both method f(int,long) in Main and method f(long,int) in Main match`}
      />
      <p>
        Both methods match in phase 1 with one widening each. For <code>f(int, long)</code> to be more specific, its second
        parameter (a <code>long</code>) would have to fit into <code>f(long, int)</code>'s <code>int</code>. It doesn't, and the
        same fails the other way round. Writing <code>f(1, 1L)</code> leaves only one match and fixes it.
      </p>

      <h2>Overriding and dynamic method dispatch</h2>
      <p>
        Back to the parcels. Each class in the family describes itself its own way, and the label printer loops over all of
        them with one line of code.
      </p>
      <Figure caption={<>The object's class (blue) is where the JVM starts looking. It walks up the arrows until it finds <code>describe()</code> (green).</>}>
        <Tree
          label="Box family with describe() overrides"
          code="disp"
          sub={DISPATCH_SUB}
          tone={{ Box: "accent", BoxWeight: "green", BoxPrice: "amber", BoxColor: "blue" }}
          line={{ Box: "4", BoxWeight: "9", BoxPrice: "14", BoxColor: "19" }}
        />
      </Figure>
      <Code
        id="disp"
        code={DISPATCH_CODE}
        hl="27"
        output={`Box 2.0x3.0x4.0
BoxWeight 8.0kg
BoxPrice Rs 400.0
BoxWeight 8.0kg`}
      />
      <Stepper code="dsp" after={<Code id="dsp" code={DISPATCH_CODE} />}>
        <Step line="4,27" caption={<>First parcel: a plain <code>Box</code>. The compiler only checked that <code>Box</code> declares <code>describe()</code>. The JVM looks at the object, finds <code>Box.describe()</code>.</>}>
          <Dispatch obj="Box" found="Box" printed="Box 2.0x3.0x4.0" />
        </Step>
        <Step line="9,27" caption={<>Same line of code, but <code>p</code> now points to a <code>BoxWeight</code>. Its override runs.</>}>
          <Dispatch obj="BoxWeight" found="BoxWeight" printed="BoxWeight 8.0kg" />
        </Step>
        <Step line="14,27" caption={<>A <code>BoxPrice</code>: the JVM starts at <code>BoxPrice</code> and finds an override right there.</>}>
          <Dispatch obj="BoxPrice" found="BoxPrice" printed="BoxPrice Rs 400.0" />
        </Step>
        <Step line="19,9,27" caption={<>A <code>BoxColor</code> has no <code>describe()</code> of its own, so the JVM walks up to <code>BoxWeight</code> and runs that one.</>}>
          <Dispatch obj="BoxColor" found="BoxWeight" printed="BoxWeight 8.0kg" />
        </Step>
      </Stepper>
      <p>
        The loop on <L code="disp" line="26-28" /> never checks types with <code>if</code>/<code>else</code>. Add a{" "}
        <code>BoxFragile</code> tomorrow and the loop doesn't change.
      </p>
      <Callout kind="tip" title={<><code>@Override</code></>}>
        <p>
          The annotation asks the compiler to check that you really override something. Misspell the name or change a parameter,
          and you get an error instead of a silent new method.
        </p>
      </Callout>

      <h2>Overriding rules interviewers probe</h2>
      <Points>
        <li>
          Access can stay the same or widen, never narrow: overriding a <code>public</code> method as <code>protected</code>{" "}
          doesn't compile.
        </li>
        <li>
          An override can't throw broader{" "}
          <Later href="#/oop-java/exceptions" lesson="Exceptions">
            <em>checked</em> exceptions (errors the compiler makes you handle or declare with <code>throws</code>)
          </Later>{" "}
          than the parent method declares.
        </li>
        <li>
          The return type may be a subtype (covariant return): if the parent returns <code>Box</code>, the child may return{" "}
          <code>BoxWeight</code>.
        </li>
        <li>
          <code>private</code> methods aren't inherited, so they can't be overridden. A child method with the same name is a
          brand-new method.
        </li>
        <li>
          <code>static</code> methods can't be overridden, only hidden. <code>final</code> methods can't be overridden at all.
        </li>
      </Points>
      <Code
        id="narrow"
        code={NARROW_CODE}
        hl="5"
        outputKind="compile"
        output={`Main.java:5: error: describe() in BoxWeight cannot override describe() in Box
    @Override protected String describe() { return "weighed box"; }
                               ^
  attempting to assign weaker access privileges; was public`}
      />
      <Code
        id="rules"
        code={RULES_CODE}
        hl="6-7,13"
        output={`Hey, I am in Box greeting
Hey, I am in BoxWeight greeting
BoxWeight`}
      />
      <p>
        <L code="rules" line={13} /> calls a static method through a <code>Box</code> reference, so <code>Box</code>'s version runs
        even though the object is a <code>BoxWeight</code>. <L code="rules" line={7} /> narrows the return type from{" "}
        <code>Box</code> to <code>BoxWeight</code>, which is allowed.
      </p>
      <Callout kind="trap" title="Trap · static methods are hidden, not overridden">
        <p>
          For a static method, the version is chosen by the <em>declared type or class name</em>, never by the object.{" "}
          <code>b.greeting()</code> runs <code>Box</code>'s because <code>b</code> is declared as <code>Box</code>;{" "}
          <code>BoxWeight.greeting()</code> runs the child's. This is called <strong>method hiding</strong>.
        </p>
      </Callout>

      <h2>When is each call decided?</h2>
      <p>
        "Overloading is compile time, overriding is runtime" is a good first answer, but a call actually goes through{" "}
        <strong>two steps</strong>:
      </p>
      <Points>
        <li>
          <strong>Step 1, compiler:</strong> it picks the method <em>signature</em> (name + parameter types), using only the
          declared types of the reference and the arguments. This is where overloading is settled.
        </li>
        <li>
          <strong>Step 2, JVM:</strong> for an instance method that can be overridden, it picks the <em>body</em> for that
          signature from the real object's class. This is dynamic dispatch.
        </li>
      </Points>
      <Code id="two" code={TWO_STEP_CODE} hl="13-14" output={`BoxWeight.ship(Object)\nBox.ship(String)`} />
      <p>
        On <L code="two" line={13} />, <code>city</code> really holds a String, but its declared type is <code>Object</code>, so
        step 1 picks <code>ship(Object)</code>. Step 2 sees a <code>BoxWeight</code> object and runs its override. On{" "}
        <L code="two" line={14} />, step 1 picks <code>ship(String)</code>; <code>BoxWeight</code> doesn't override that one, so{" "}
        <code>Box</code>'s body runs.
      </p>
      <p>
        <code>static</code>, <code>private</code> and <code>final</code> methods can't be overridden, so step 2 has only one
        choice and the compiler fixes the body too. Fields are also chosen by the declared type. These are called{" "}
        <strong>early (static) binding</strong>; overridden instance methods use <strong>late (dynamic) binding</strong>.
      </p>
      <Deep title={<><code>final</code> classes and speed</>}>
        <p>
          A <code>final</code> class can't be extended, which makes all its methods effectively final. <code>abstract</code> and{" "}
          <code>final</code> together on a class is illegal. Older advice says <code>final</code> methods are faster because
          they can be inlined. Today's JIT compiler inlines non-final methods too, so use <code>final</code> as a design
          decision, not a speed trick.
        </p>
      </Deep>

      <Exercise
        title="Write it · area overloads"
        hint={<>Three methods, all named <code>area</code>. They must differ in the number or types of parameters.</>}
        solution={<Code id="ex-area" code={EX_AREA} hl="2-4" output={`16\n20\n12.56`} />}
      >
        <p>
          Write three static <code>area</code> methods: one for a square (<code>int side</code>), one for a rectangle (
          <code>int l, int w</code>) and one for a circle (<code>double radius</code>, use 3.14). Call each and print the
          results for 4, (4, 5) and 2.0.
        </p>
      </Exercise>
      <Exercise
        title="Write it · one loop, many shapes"
        hint={<>Give the parent a default <code>area()</code> and override it in each child. The loop variable's type is the parent.</>}
        solution={<Code id="ex-shapes" code={EX_SHAPES} hl="19" output={`20.0`} />}
      >
        <p>
          Write <code>Shape</code> with <code>double area()</code> returning 0, and two children, <code>Square</code> and{" "}
          <code>Rect</code>, that override it. Put a 3×3 square, a 2×5 rectangle and a 1×1 square in a <code>Shape[]</code>, and
          add up their areas in one loop without any <code>if</code>.
        </p>
      </Exercise>
      <Exercise
        title="Write it · predict the overload"
        hint={<>A <code>char</code> widens to <code>long</code> in phase 1. A <code>String</code> is neither a <code>long</code> nor an <code>Integer</code>.</>}
        solution={
          <>
            <Code id="ex-pay" code={EX_PAY} output={`long\nlong\nObject`} />
            <p>
              <code>5</code> and <code>'a'</code> both widen to <code>long</code> in phase 1, so boxing is never tried.{" "}
              <code>"5"</code> only fits <code>Object</code>.
            </p>
          </>
        }
      >
        <p>
          Write <code>pay(long)</code>, <code>pay(Integer)</code> and <code>pay(Object)</code>, each printing its parameter type.
          Before running, write down what <code>pay(5)</code>, <code>pay('a')</code> and <code>pay("5")</code> print. Then run it
          and check.
        </p>
      </Exercise>

      <Recap
        items={[
          <>Overloading = same name, different parameters, chosen by the compiler. Overriding = same signature in a child, chosen by the JVM.</>,
          <>Overload resolution: phase 1 (exact or widening), phase 2 (+ boxing), phase 3 (+ varargs). The first phase with a match wins; inside it, the most specific method wins, or the call is ambiguous.</>,
          <>A call is decided in two steps: the compiler fixes the signature from declared types, then the JVM picks the body from the real object.</>,
          <>Dispatch starts at the object's class and walks up until it finds the method.</>,
          <>Overrides may widen access and narrow the return type, never the reverse. Static methods are hidden, not overridden.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Encapsulation vs abstraction                                        */
/* ------------------------------------------------------------------ */

const BANK_CODE = `class BankAccount {
    private long balancePaise;               // money in paise (Rs 1 = 100 paise): exact, unlike double

    BankAccount(long openingPaise) {
        if (openingPaise < 0) throw new IllegalArgumentException("opening balance can't be negative");
        this.balancePaise = openingPaise;
    }

    public long getBalancePaise() { return balancePaise; }

    public void deposit(long paise) {
        if (paise <= 0) throw new IllegalArgumentException("deposit must be positive");
        balancePaise += paise;
    }

    public void withdraw(long paise) {
        if (paise <= 0) throw new IllegalArgumentException("withdrawal must be positive");
        if (paise > balancePaise) throw new IllegalArgumentException("not enough money");
        balancePaise -= paise;
    }
}

public class Main {
    public static void main(String[] args) {
        BankAccount acc = new BankAccount(100_000);     // Rs 1000
        acc.deposit(50_000);                            // + Rs 500
        try {
            acc.withdraw(-5_000);                       // negative amount
        } catch (IllegalArgumentException e) {
            System.out.println("refused: " + e.getMessage());
        }
        try {
            acc.withdraw(900_000);                      // Rs 9000: more than the balance
        } catch (IllegalArgumentException e) {
            System.out.println("refused: " + e.getMessage());
        }
        acc.withdraw(20_000);                           // Rs 200
        System.out.println(acc.getBalancePaise());      // paise left
        // acc.balancePaise = -5000;   // compile error: balancePaise is private
    }
}`;

const BANK_BAD_CODE = `class BankAccount {
    private long balancePaise = 150_000;
    public void withdraw(long paise) {
        if (paise > balancePaise) throw new IllegalArgumentException("not enough money");
        balancePaise -= paise;                          // only one check
    }
    public long getBalancePaise() { return balancePaise; }
}

public class Main {
    public static void main(String[] args) {
        BankAccount acc = new BankAccount();
        acc.withdraw(-50_000);
        System.out.println(acc.getBalancePaise());
    }
}`;

const BANK_ERR_CODE = `class BankAccount {
    private long balancePaise;
}

public class Main {
    public static void main(String[] args) {
        BankAccount acc = new BankAccount();
        acc.balancePaise = -5000;
    }
}`;

const DOUBLE_CODE = `public class Main {
    public static void main(String[] args) {
        System.out.println(0.1 + 0.2);
        long paise = 10 + 20;
        System.out.println(paise);
    }
}`;

const EX_THERMO = `class Thermostat {
    private int targetC = 24;

    public int getTargetC() { return targetC; }

    public void setTargetC(int c) {
        if (c < 16 || c > 30) throw new IllegalArgumentException("target must be 16 to 30, got " + c);
        targetC = c;
    }
}

public class Main {
    public static void main(String[] args) {
        Thermostat t = new Thermostat();
        t.setTargetC(20);
        System.out.println(t.getTargetC());
        try {
            t.setTargetC(5);
        } catch (IllegalArgumentException e) {
            System.out.println("refused: " + e.getMessage());
        }
        System.out.println(t.getTargetC());
    }
}`;

const EX_TRANSFER = `class BankAccount {
    private long balancePaise;

    BankAccount(long openingPaise) {
        if (openingPaise < 0) throw new IllegalArgumentException("opening balance can't be negative");
        this.balancePaise = openingPaise;
    }

    public long getBalancePaise() { return balancePaise; }

    public void deposit(long paise) {
        if (paise <= 0) throw new IllegalArgumentException("deposit must be positive");
        balancePaise += paise;
    }

    public void withdraw(long paise) {
        if (paise <= 0) throw new IllegalArgumentException("withdrawal must be positive");
        if (paise > balancePaise) throw new IllegalArgumentException("not enough money");
        balancePaise -= paise;
    }

    public void transferTo(BankAccount other, long paise) {
        withdraw(paise);          // throws first if the amount is bad: nothing has moved yet
        other.deposit(paise);
    }
}

public class Main {
    public static void main(String[] args) {
        BankAccount shop = new BankAccount(100_000);
        BankAccount supplier = new BankAccount(0);
        shop.transferTo(supplier, 30_000);
        System.out.println(shop.getBalancePaise() + " " + supplier.getBalancePaise());
        try {
            shop.transferTo(supplier, 500_000);
        } catch (IllegalArgumentException e) {
            System.out.println("refused: " + e.getMessage());
        }
        System.out.println(shop.getBalancePaise() + " " + supplier.getBalancePaise());
    }
}`;

/** One call to the account: what was asked, which guard decided, and the balance after. */
function Ledger({ call, check, ok, balance }: { call: string; check: string; ok: boolean; balance: string }) {
  return (
    <Svg w={640} h={112} label={`${call}: ${check}`}>
      <Box x={10} y={20} w={225} h={72} tone="plain" label="CALL" sub={[call]} />
      <Arrow from={[237, 56]} to={[258, 56]} />
      <Box x={260} y={20} w={220} h={72} tone={ok ? "green" : "red"} label="GUARD" sub={[check]} />
      <Arrow from={[482, 56]} to={[503, 56]} />
      <Box x={505} y={20} w={125} h={72} tone="accent" label="BALANCE" title={balance} />
    </Svg>
  );
}

function EncapAbsBody() {
  return (
    <>
      <Scenario
        title="The courier's business account"
        cast={[
          ["BankAccount", "the account: keeps the balance to itself and enforces its own rules"],
          ["Main", "the counter clerk: can only deposit, withdraw and check the balance"],
        ]}
      >
        <p>
          At the end of the day the clerk banks the takings. The clerk never edits the balance directly. They ask the account to
          deposit or withdraw, and the account checks the amount itself. That is encapsulation. The clerk also doesn't need to
          know how the bank stores money, only which buttons exist. That is abstraction.
        </p>
      </Scenario>

      <h2>Three words, three ideas</h2>
      <Points>
        <li>
          <strong>Abstraction</strong> is the simple outside view: the few operations a user needs, with the details left out.
          Any class's public methods form one. The clerk sees <code>deposit</code>, <code>withdraw</code> and{" "}
          <code>getBalancePaise</code>, nothing else.
        </li>
        <li>
          <strong>Encapsulation</strong> is bundling the data with the code that uses it, and letting only that code change the
          data. The balance and the rules about it live together in <code>BankAccount</code>.
        </li>
        <li>
          <strong>Information hiding</strong> (data hiding) is keeping the details that might change out of sight, so changing
          them later doesn't break other code. Making fields <code>private</code> is the usual way.
        </li>
      </Points>
      <Table
        head={["", "Abstraction", "Encapsulation"]}
        rows={[
          ["Question it answers", <><em>What</em> can I do with this object?</>, <><em>Who</em> may touch its data, and how?</>],
          ["Seen from", "Outside: the user of the class", "Inside: the author of the class"],
          [
            "Java tools",
            <>
              Public methods; also{" "}
              <Later href="#/oop-java/abstract" lesson="Abstract Classes">abstract classes</Later> and{" "}
              <Later href="#/oop-java/interfaces" lesson="Interfaces">interfaces</Later>
            </>,
            <>Classes, <code>private</code> fields, methods that check their input</>,
          ],
          ["Example", "You drive a car with a wheel and pedals", "The engine is sealed under the bonnet"],
        ]}
      />
      <Callout kind="warn" title={<><code>private</code> is not security</>}>
        <p>
          <code>private</code> is a rule the compiler checks so other classes can't depend on your internals. It doesn't stop a
          determined person: anyone with the program can read its memory or use reflection. Real secrets, like a PIN, need real
          security, such as never storing the PIN itself, only a scrambled fingerprint of it (a hash) kept on the bank's server.
        </p>
      </Callout>
      <Callout kind="analogy" title="Analogy">
        <p>
          <code>ArrayList</code> shows all three. Abstraction: you call <code>add</code>, <code>get</code> and{" "}
          <code>remove</code> without caring how they work. Encapsulation and hiding: its internal array is{" "}
          <code>private</code>, so only its own methods can resize it, and Java's authors could change it without breaking your
          code.
        </p>
      </Callout>

      <h2>Encapsulation done properly</h2>
      <p>
        A getter and setter for every field is <em>not</em> encapsulation by itself. The point is that the object enforces its
        own rules: don't give direct access to the data, give controlled ways to use it.
      </p>
      <p>
        Two design choices in the code below. Money is a <code>long</code> count of <strong>paise</strong> (Rs 1 = 100 paise),
        because <code>double</code> can't store most decimals exactly. And a bad request <code>throw</code>s an exception,
        which stops the method before it changes anything. The caller can catch it with <code>try</code>/<code>catch</code>{" "}
        (<Later href="#/oop-java/exceptions" lesson="Exception Handling">exceptions</Later>).
      </p>
      <Figure caption={<>The only way in is through the public methods, and each one checks its input before touching <code>balancePaise</code>.</>}>
        <Svg w={660} h={260} label="BankAccount capsule with a private balance and guarded public methods">
          <Box x={10} y={88} w={130} h={64} tone="plain" title="Main" sub={["acc"]} line="25-38" />
          <Hot line={39}>
            <T x={75} y={190} kind="r">
              acc.balancePaise = -5000
            </T>
            <T x={75} y={208} kind="r">
              ✗ compile error
            </T>
          </Hot>
          <rect className="sv-plain" x={190} y={14} width={460} height={232} rx={16} />
          <T x={420} y={36} kind="lab">
            BANKACCOUNT · THE CAPSULE
          </T>
          <Box x={205} y={50} w={225} h={50} tone="green" title="getBalancePaise()" sub={["read only"]} line={9} />
          <Box x={205} y={110} w={225} h={50} tone="green" title="deposit(paise)" sub={["paise > 0 ?"]} line="11-14" />
          <Box x={205} y={170} w={225} h={62} tone="green" title="withdraw(paise)" sub={["0 < paise ≤ balance ?"]} line="16-20" />
          <Box x={470} y={105} w={165} h={64} tone="red" label="PRIVATE" title="balancePaise" line={2} />
          <Arrow from={[140, 106]} to={[203, 76]} />
          <Arrow from={[140, 120]} to={[203, 134]} />
          <Arrow from={[140, 134]} to={[203, 198]} />
          <Arrow from={[430, 76]} to={[468, 124]} />
          <Arrow from={[430, 134]} to={[468, 137]} />
          <Arrow from={[430, 198]} to={[468, 150]} />
        </Svg>
      </Figure>
      <Code
        id="main"
        code={BANK_CODE}
        hl="2,17-18"
        output={`refused: withdrawal must be positive
refused: not enough money
130000`}
      />
      <p>
        <L line={2} /> locks the balance away. <L line={5} /> refuses a negative opening balance, <L line={12} /> refuses a
        non-positive deposit, and <L line="17-18">lines 17 and 18</L> check the amount <em>before</em> touching the balance.
        The final balance is 130000 paise, which is Rs 1300. The commented <L line={39} /> wouldn't compile:
      </p>
      <Code
        id="err"
        code={BANK_ERR_CODE}
        hl="8"
        outputKind="compile"
        output={`Main.java:8: error: balancePaise has private access in BankAccount
        acc.balancePaise = -5000;
           ^`}
      />

      <h2>Every call goes through a guard</h2>
      <Stepper code="bk" after={<Code id="bk" code={BANK_CODE} />}>
        <Step line="4-6,25" caption={<>Opening the account with Rs 1000: the constructor checks the amount is not negative.</>}>
          <Ledger call="new BankAccount(100_000)" check="opening ≥ 0 ✓" ok balance="100000" />
        </Step>
        <Step line="11-13,26" caption={<><code>deposit(50_000)</code>: positive, so it's added.</>}>
          <Ledger call="deposit(50_000)" check="paise > 0 ✓" ok balance="150000" />
        </Step>
        <Step line="17,28-30" caption={<>A negative withdrawal would <em>increase</em> the balance. The guard throws, the balance is untouched, and the <code>catch</code> prints the reason.</>}>
          <Ledger call="withdraw(-5_000)" check="paise > 0 ✗ → throws" ok={false} balance="150000" />
        </Step>
        <Step line="18,33-35" caption={<>Rs 9000 is more than the balance. The second guard throws.</>}>
          <Ledger call="withdraw(900_000)" check="paise ≤ balance ✗ → throws" ok={false} balance="150000" />
        </Step>
        <Step line="16-19,37" caption={<>Positive and not more than the balance: both checks pass.</>}>
          <Ledger call="withdraw(20_000)" check="both checks ✓" ok balance="130000" />
        </Step>
        <Step line="9,38" caption={<>The only way to see the balance is the read-only getter.</>}>
          <Ledger call="getBalancePaise()" check="no check needed" ok balance="130000" />
        </Step>
      </Stepper>

      <h2>Check every input</h2>
      <p>
        A common mistake is checking only <code>paise &lt;= balance</code>. Then withdrawing a negative amount{" "}
        <em>increases</em> the balance.
      </p>
      <Compare>
        <Side kind="bad" title="One check: a negative amount adds money">
          <Code id="bad" code={BANK_BAD_CODE} hl="4-5" output={`200000`} />
        </Side>
        <Side kind="good" title="Every input checked">
          <Code
            id="good"
            code={`if (paise <= 0) throw new IllegalArgumentException("withdrawal must be positive");
if (paise > balancePaise) throw new IllegalArgumentException("not enough money");`}
          />
          <p>
            <code>withdraw(-50_000)</code> throws and the balance stays put.
          </p>
        </Side>
      </Compare>

      <Deep title={<>Why not <code>double</code> for money?</>}>
        <p>
          A <code>double</code> stores numbers in binary, and most decimals like 0.1 have no exact binary form, just as 1/3 has
          no exact decimal form. Small errors appear and add up:
        </p>
        <Code id="dbl" code={DOUBLE_CODE} output={`0.30000000000000004\n30`} />
        <p>
          Counting whole paise in a <code>long</code> is exact. For rates and interest, Java's <code>BigDecimal</code> class
          stores exact decimals.
        </p>
      </Deep>

      <Callout kind="trap" title="Trap · leaking a mutable field">
        <p>
          <code>{"public List<String> getItems() { return items; }"}</code> hands callers the real list, and they can clear it.
          Return <code>List.copyOf(items)</code> or <code>Collections.unmodifiableList(items)</code> instead.
        </p>
      </Callout>

      <Exercise
        title="Write it · a thermostat that guards itself"
        hint={<>Make the field private. The setter checks the range and throws <code>IllegalArgumentException</code> if it's wrong.</>}
        solution={<Code id="ex-thermo" code={EX_THERMO} hl="2,7" output={`20\nrefused: target must be 16 to 30, got 5\n20`} />}
      >
        <p>
          Write a <code>Thermostat</code> with a target temperature in °C, starting at 24. Anyone may read it, but it may only
          be set to a value from 16 to 30. Set it to 20 and print it, then try 5, catch the exception, and show the target is
          still 20.
        </p>
      </Exercise>
      <Exercise
        title="Write it · transfer between accounts"
        hint={<>Reuse <code>withdraw</code> and <code>deposit</code>. Which one should run first, so nothing moves if the amount is bad?</>}
        solution={
          <>
            <Code id="ex-transfer" code={EX_TRANSFER} hl="22-25" output={`70000 30000\nrefused: not enough money\n70000 30000`} />
            <p>
              <code>withdraw</code> runs first. If it throws, <code>deposit</code> never runs, so no money appears from nowhere.
            </p>
          </>
        }
      >
        <p>
          Add <code>public void transferTo(BankAccount other, long paise)</code> to this lesson's <code>BankAccount</code>.
          Don't touch <code>other.balancePaise</code> directly. Move Rs 300 from an account with Rs 1000 to an empty one, then
          try moving Rs 5000 and show neither balance changed.
        </p>
      </Exercise>

      <Recap
        items={[
          <>Abstraction = the simple outside view (<em>what</em> you can do). Any public API is one; interfaces and abstract classes are tools for it.</>,
          <>Encapsulation = data bundled with its code, and only that code may change it.</>,
          <>Information hiding = keep changeable details private. <code>private</code> is a compile-time rule, not security.</>,
          <>The object enforces its own rules: validate every input, throw on bad requests, never hand out a mutable internal field.</>,
          <>Store money as whole paise in a <code>long</code> (or <code>BigDecimal</code>), never <code>double</code>.</>,
        ]}
      />
    </>
  );
}

export const PILLARS: Lesson[] = [
  {
    id: "inheritance",
    title: "Inheritance",
    module: "OOP 3 · The Four Pillars",
    lede: (
      <>
        A child class reuses its parent's fields and methods (all but the private ones and the constructors), then adds its own. Use it only when the child truly <em>is a</em> kind of the parent.
      </>
    ),
    meta: (
      <>
        <span>
          <b>Also in:</b> GFG "Inheritance", Notion "Inheritance"
        </span>
        <span>
          <b>Level:</b> Beginner → Intermediate
        </span>
      </>
    ),
    Body: InheritanceBody,
  },
  {
    id: "parent-ref",
    title: "Parent Reference, Child Object",
    module: "OOP 3 · The Four Pillars",
    lede: "The single most important rule in OOP 3. Get this right and most polymorphism questions become easy.",
    meta: (
      <span>
        <b>Level:</b> Intermediate · asked constantly
      </span>
    ),
    Body: ParentRefBody,
  },
  {
    id: "super-order",
    title: "super & Constructor Order",
    module: "OOP 3 · The Four Pillars",
    heading: (
      <>
        <code>super</code> and the order things run in
      </>
    ),
    lede: (
      <>
        <code>super</code> is how a child reaches its immediate parent. Constructors always finish parent-first, because a parent knows nothing about its children.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: SuperOrderBody,
  },
  {
    id: "polymorphism",
    title: "Polymorphism",
    module: "OOP 3 · The Four Pillars",
    lede: '"Poly" means many and "morph" means forms: one action, represented in different ways. Java has two kinds, decided at two different times.',
    meta: (
      <>
        <span>
          <b>Also in:</b> GFG "Polymorphism", Notion "Polymorphism"
        </span>
        <span>
          <b>Level:</b> Intermediate
        </span>
      </>
    ),
    Body: PolymorphismBody,
  },
  {
    id: "encap-abs",
    title: "Encapsulation vs Abstraction",
    module: "OOP 3 · The Four Pillars",
    heading: "Encapsulation, abstraction and data hiding",
    lede: "Most learners confuse these two. They're related, and interviewers love asking you to tell them apart.",
    meta: (
      <>
        <span>
          <b>Also in:</b> GFG, Notion "Encapsulation"
        </span>
        <span>
          <b>Level:</b> Intermediate
        </span>
      </>
    ),
    Body: EncapAbsBody,
  },
];
