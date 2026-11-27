import type { ReactNode } from "react";
import { Arrow, Box, Callout, Code, Compare, Figure, Hot, L, Points, Recap, Scenario, Side, Step, Stepper, Svg, T, Table, type Lesson, type Tone } from "../kit";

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

      <h2>What a child does and doesn't get</h2>
      <Points>
        <li>
          <strong>Private members</strong> are part of the child object, but the child's code can't touch them. Use the parent's
          public or protected methods (<code>getL()</code>). Put simply: the subclass <em>includes</em> them but cannot{" "}
          <em>access</em> them.
        </li>
        <li>
          <strong>Constructors</strong> are never inherited. The child calls them with <code>super(...)</code>.
        </li>
        <li>
          <strong>Static members</strong> are inherited (accessible) but hidden, not overridden.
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
          wrong: a car <em>has</em> an engine. That's composition (OOP 5). GeeksforGeeks' interview list also notes the costs of
          inheritance: tight coupling between parent and child, and a fragile hierarchy when the parent changes.
        </p>
      </Callout>

      <Recap
        items={[
          <>
            <code>extends</code> gives the child every field and method of the parent. Add only what is new.
          </>,
          <>The parent part of an object is built first. A child calls the parent constructor with <code>super(...)</code>, or Java inserts <code>super()</code>.</>,
          <>Private members are inside the child object but not accessible to child code. Constructors are not inherited.</>,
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
        System.out.println(box.describe());    // BoxWeight's version runs
        // box.weight; box.shippingCost();     // compile errors: Box declares neither

        if (box instanceof BoxWeight bw) {     // check the real object, then use it
            System.out.println(bw.shippingCost());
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
        override on <L line={14} /> runs. <L line={23} /> would not compile: <code>Box</code> has no <code>weight</code>.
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
        <Step line="14,22" caption={<>At runtime the JVM looks at the <strong>actual object</strong>, a BoxWeight, and runs its override. This is dynamic method dispatch.</>}>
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
        <Step line="2,22" caption={<><L code="ord" line={22} /> is the first use of <code>BoxWeight</code>, so the JVM loads both classes, parent first. Box's static block runs.</>}>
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
  ["1 Exact", "int → int"],
  ["2 Widening", "int → long → double"],
  ["3 Boxing", "int → Integer"],
  ["4 Varargs", "int..."],
];

/** The overload-resolution ladder. Each rung gets a tone; `verdict` is written under rung `at` (0-3). */
function Ladder({ tones, verdict, at, good }: { tones: Tone[]; verdict?: string; at?: number; good?: boolean }) {
  return (
    <Svg w={640} h={verdict ? 104 : 74} label="Overload resolution order">
      {LADDER.map(([t, s], i) => (
        <g key={i}>
          <Box x={6 + i * 164} y={12} w={140} h={50} rx={8} tone={tones[i]} title={t} sub={[s]} />
          {i < 3 && <Arrow from={[148 + i * 164, 37]} to={[168 + i * 164, 37]} tone="accent" head="accent" />}
        </g>
      ))}
      {verdict && at !== undefined && (
        <T x={76 + at * 164} y={90} kind={good ? "g" : "r"}>
          {verdict}
        </T>
      )}
    </Svg>
  );
}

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
        When there is no exact match, the compiler tries three more phases in a fixed order and stops at the first that works.
        Phase 2 is often called "type promotion".
      </p>
      <Stepper code="ovs" after={<Code id="ovs" code={OVERLOAD_CODE} />}>
        <Step line="5-7,13" caption={<><code>label(7)</code>: the argument is an <code>int</code>. The candidates are the three <code>label</code> methods.</>}>
          <Ladder tones={["plain", "plain", "plain", "plain"]} />
        </Step>
        <Step line="13" caption={<>Phase 1, exact match: is there a <code>label(int)</code>? No.</>}>
          <Ladder tones={["red", "plain", "plain", "plain"]} verdict="✗ no label(int)" at={0} />
        </Step>
        <Step line="5,13" caption={<>Phase 2, widening: an <code>int</code> fits in a <code>long</code>, so <code>label(long)</code> matches. The search stops. Output: <code>long version</code>.</>}>
          <Ladder tones={["red", "green", "plain", "plain"]} verdict="✓ label(long)" at={1} good />
        </Step>
        <Step line="6,13" caption={<>Delete <L code="ovs" line={5} /> and compile again: phase 2 finds nothing, phase 3 boxes <code>7</code> into an <code>Integer</code>. Output: <code>Integer version</code>.</>}>
          <Ladder tones={["red", "red", "green", "plain"]} verdict="✓ label(Integer)" at={2} good />
        </Step>
        <Step line="7,13" caption={<>Delete <L code="ovs" line={6} /> too: varargs is the last resort. Output: <code>varargs version</code>.</>}>
          <Ladder tones={["red", "red", "red", "green"]} verdict="✓ label(int...)" at={3} good />
        </Step>
      </Stepper>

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
        <code>BoxFragile</code> tomorrow and the loop doesn't change. The Notion notes make the same point with a{" "}
        <code>Payment</code> parameter: UPI, card, PayPal and Bitcoin all work through one{" "}
        <code>processPayment(Payment p)</code>.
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
          An override can't throw broader <em>checked</em> exceptions than the parent method declares.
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
      <Callout kind="modern" title="Older Java vs. modern Java">
        <p>
          Many notes say that for static methods "the parent version will run always". More precisely, the version is chosen by
          the <em>reference or class name</em>: <code>BoxWeight.greeting()</code> runs the child's. That's method hiding. Older
          advice also says <code>final</code> methods are faster because they can be inlined. Today's JIT inlines non-final
          methods too, so use <code>final</code> as a design decision, not a speed trick.
        </p>
      </Callout>

      <h2>
        <code>final</code> and binding
      </h2>
      <Points>
        <li>
          <strong>Early (static) binding</strong>, decided at compile time: overloaded methods, and <code>static</code>,{" "}
          <code>private</code> and <code>final</code> methods, plus all field access.
        </li>
        <li>
          <strong>Late (dynamic) binding</strong>, decided at runtime: overridden instance methods.
        </li>
        <li>
          A <code>final</code> class can't be extended, which makes all its methods effectively final. <code>abstract</code> and{" "}
          <code>final</code> together on a class is illegal.
        </li>
      </Points>

      <Recap
        items={[
          <>Overloading = same name, different parameters, chosen by the compiler. Overriding = same signature in a child, chosen by the JVM.</>,
          <>Overload resolution order: exact, widening, boxing, varargs. The first phase that matches wins.</>,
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
    private double balance;              // nobody outside can set this directly
    private final String pin;            // no getter at all, on purpose

    BankAccount(double opening, String pin) {
        if (opening < 0) throw new IllegalArgumentException("opening balance can't be negative");
        this.balance = opening;
        this.pin = pin;
    }

    public double getBalance() { return balance; }

    public void deposit(double amount) {
        if (amount <= 0) throw new IllegalArgumentException("deposit must be positive");
        balance += amount;
    }

    public boolean withdraw(double amount, String pin) {
        if (!this.pin.equals(pin) || amount <= 0 || amount > balance) return false;
        balance -= amount;
        return true;
    }
}

public class Main {
    public static void main(String[] args) {
        BankAccount acc = new BankAccount(1000, "4321");
        acc.deposit(500);
        System.out.println(acc.withdraw(200, "0000"));    // wrong PIN
        System.out.println(acc.withdraw(-50, "4321"));    // negative amount is rejected
        System.out.println(acc.withdraw(200, "4321"));
        System.out.println(acc.getBalance());
        // acc.balance = -5000;   // compile error: balance is private
    }
}`;

const BANK_BAD_CODE = `class BankAccount {
    private double balance = 1500;
    public boolean withdraw(double amount) {
        if (amount <= balance) { balance -= amount; return true; }   // only one check
        return false;
    }
    public double getBalance() { return balance; }
}

public class Main {
    public static void main(String[] args) {
        BankAccount acc = new BankAccount();
        acc.withdraw(-500);
        System.out.println(acc.getBalance());
    }
}`;

const BANK_ERR_CODE = `class BankAccount {
    private double balance;
}

public class Main {
    public static void main(String[] args) {
        BankAccount acc = new BankAccount();
        acc.balance = -5000;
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
          ["BankAccount", "the account: keeps the balance and PIN to itself, and enforces its own rules"],
          ["Main", "the counter clerk: can only deposit, withdraw and check the balance"],
        ]}
      >
        <p>
          At the end of the day the clerk banks the takings. The clerk never edits the balance directly. They ask the account to
          deposit or withdraw, and the account checks the PIN and the amount itself. That is encapsulation. The clerk also doesn't
          need to know how the bank stores money, only which buttons exist. That is abstraction.
        </p>
      </Scenario>

      <Table
        head={["", "Abstraction", "Encapsulation"]}
        rows={[
          ["Solves", "Design-level problems", "Implementation-level problems"],
          ["Focus", <>External behaviour: <em>what</em> it does</>, <>Internal working: <em>how</em> it's kept safe</>],
          ["Another way to say it", <>The process of <em>gaining</em> information</>, <>The process of <em>containing</em> information</>],
          ["Achieved with", "Abstract classes, interfaces", <>Classes, <code>private</code> fields, getters and setters</>],
          ["Example", "You drive a car without knowing how the engine works", "The engine is sealed inside the bonnet; you get a pedal"],
        ]}
      />
      <p>
        <strong>Data hiding</strong> is narrower than both: it's about data <em>security</em>, making fields <code>private</code>.
        Encapsulation <em>achieves</em> data hiding, and also bundles the behaviour that uses the data.
      </p>
      <Callout kind="analogy" title="Analogy">
        <p>
          <code>ArrayList</code> is both. Abstraction: you call <code>add</code>, <code>get</code> and <code>remove</code> without
          caring how they work. Encapsulation: its internal array is <code>private</code>, so you can't break it from outside, and
          only its methods can resize it.
        </p>
      </Callout>

      <h2>Encapsulation done properly</h2>
      <p>
        A getter and setter for every field is <em>not</em> encapsulation by itself. The point is that the object enforces its
        own rules. The Notion notes put it well: don't give direct access to your data; give controlled ways to interact with it.
        Some fields shouldn't have a getter at all.
      </p>
      <Figure caption={<>The only way in is through the public methods, and each one checks its input. <code>pin</code> has no getter at all.</>}>
        <Svg w={660} h={260} label="BankAccount capsule with private fields and guarded public methods">
          <Box x={10} y={88} w={130} h={64} tone="plain" title="Main" sub={["acc"]} line="27-32" />
          <Hot line={33}>
            <T x={75} y={190} kind="r">
              acc.balance = -5000
            </T>
            <T x={75} y={208} kind="r">
              ✗ compile error
            </T>
          </Hot>
          <rect className="sv-plain" x={190} y={14} width={460} height={232} rx={16} />
          <T x={420} y={36} kind="lab">
            BANKACCOUNT · THE CAPSULE
          </T>
          <Box x={205} y={50} w={225} h={50} tone="green" title="getBalance()" sub={["read only"]} line={11} />
          <Box x={205} y={110} w={225} h={50} tone="green" title="deposit(amount)" sub={["amount > 0 ?"]} line="13-16" />
          <Box x={205} y={170} w={225} h={62} tone="green" title="withdraw(amount, pin)" sub={["pin ok · 0 < amt ≤ balance ?"]} line="18-22" />
          <Box x={470} y={60} w={165} h={64} tone="red" label="PRIVATE" title="balance" line={2} />
          <Box x={470} y={150} w={165} h={64} tone="red" label="PRIVATE · NO GETTER" title="pin" line={3} />
          <Arrow from={[140, 106]} to={[203, 76]} />
          <Arrow from={[140, 120]} to={[203, 134]} />
          <Arrow from={[140, 134]} to={[203, 198]} />
          <Arrow from={[430, 76]} to={[468, 88]} />
          <Arrow from={[430, 134]} to={[468, 100]} />
          <Arrow from={[430, 198]} to={[468, 110]} />
          <Arrow from={[430, 206]} to={[468, 186]} />
        </Svg>
      </Figure>
      <Code
        id="main"
        code={BANK_CODE}
        hl="2-3,19"
        output={`false
false
true
1300.0`}
      />
      <p>
        <L line="2-3" /> lock the data away. <L line={6} /> refuses a negative opening balance, <L line={14} /> refuses a
        non-positive deposit, and <L line={19} /> checks the PIN <em>and</em> the amount before touching the balance. The
        commented <L line={33} /> wouldn't compile:
      </p>
      <Code
        id="err"
        code={BANK_ERR_CODE}
        hl="8"
        outputKind="compile"
        output={`Main.java:8: error: balance has private access in BankAccount
        acc.balance = -5000;
           ^`}
      />

      <h2>Every call goes through a guard</h2>
      <Stepper code="bk" after={<Code id="bk" code={BANK_CODE} />}>
        <Step line="6-8,27" caption={<>Opening the account: the constructor checks the opening amount is not negative.</>}>
          <Ledger call='new BankAccount(1000, "4321")' check="opening ≥ 0 ✓" ok balance="1000.0" />
        </Step>
        <Step line="14-15,28" caption={<><code>deposit(500)</code>: positive, so it's added.</>}>
          <Ledger call="deposit(500)" check="amount > 0 ✓" ok balance="1500.0" />
        </Step>
        <Step line="19,29" caption={<>Wrong PIN: the guard returns <code>false</code> and the balance is untouched.</>}>
          <Ledger call='withdraw(200, "0000")' check="pin matches ✗ → false" ok={false} balance="1500.0" />
        </Step>
        <Step line="19,30" caption={<>A negative amount would <em>increase</em> the balance. The guard rejects it.</>}>
          <Ledger call='withdraw(-50, "4321")' check="amount > 0 ✗ → false" ok={false} balance="1500.0" />
        </Step>
        <Step line="19-21,31" caption={<>Right PIN, positive, not more than the balance: all checks pass.</>}>
          <Ledger call='withdraw(200, "4321")' check="all checks ✓ → true" ok balance="1300.0" />
        </Step>
        <Step line="11,32" caption={<>The only way to see the balance is the read-only getter.</>}>
          <Ledger call="getBalance()" check="no check needed" ok balance="1300.0" />
        </Step>
      </Stepper>

      <h2>A bug in the source notes</h2>
      <p>
        One of the Notion "best example" <code>withdraw</code> methods only checks <code>amount &lt;= balance</code>, so
        withdrawing a negative amount <em>increases</em> the balance. Validate every input, as above.
      </p>
      <Compare>
        <Side kind="bad" title="One check: a negative amount adds money">
          <Code id="bad" code={BANK_BAD_CODE} hl="4" output={`2000.0`} />
        </Side>
        <Side kind="good" title="Every input checked">
          <Code id="good" code={`if (!this.pin.equals(pin) || amount <= 0 || amount > balance) return false;`} />
          <p>
            <code>withdraw(-500)</code> returns <code>false</code> and the balance stays put.
          </p>
        </Side>
      </Compare>

      <Callout kind="trap" title="Trap · leaking a mutable field">
        <p>
          <code>{"public List<String> getItems() { return items; }"}</code> hands callers the real list, and they can clear it.
          Return <code>List.copyOf(items)</code> or <code>Collections.unmodifiableList(items)</code> instead.
        </p>
      </Callout>

      <Recap
        items={[
          <>Abstraction = <em>what</em> an object does (design). Encapsulation = <em>how</em> its data is kept safe (implementation).</>,
          <>Data hiding (<code>private</code> fields) is one part of encapsulation.</>,
          <>Encapsulation means the object enforces its own rules. Getters and setters for everything are not enough.</>,
          <>Validate every input, and never hand out a mutable internal field.</>,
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
        A child class gets everything its parent has, then adds its own. Use it only when the child truly <em>is a</em> kind of the parent.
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
