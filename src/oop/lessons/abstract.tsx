import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Figure, L, Points, Recap, Scenario, Side, Step, Stepper, Svg, T, Table, type Lesson } from "../kit";

/* ------------------------------------------------------------------ */
/* Abstract classes                                                    */
/* ------------------------------------------------------------------ */

const PARENT_CODE = `abstract class Parent {
    int age;
    final int VALUE;

    Parent(int age) {                     // abstract classes CAN have constructors
        this.age = age;
        VALUE = 3478;
    }

    abstract void career();               // no body: each child must decide
    abstract void partner();

    final void lifePlan() {               // template method: the order is fixed here
        System.out.println("Life plan at " + age + ":");
        career();                         // step 1, filled in by the child
        partner();                        // step 2, filled in by the child
    }

    static void hello() { System.out.println("static method in an abstract class: fine"); }
    void normal()       { System.out.println("this is a normal method"); }
}

class Son extends Parent {
    Son(int age) { super(age); }
    @Override void career()  { System.out.println("I am going to be a doctor"); }
    @Override void partner() { System.out.println("I love Pepper Potts"); }
}

class Daughter extends Parent {
    Daughter(int age) { super(age); }
    @Override void career()  { System.out.println("I am going to be a coder"); }
    @Override void partner() { System.out.println("I love Iron Man"); }
}

public class Main {
    public static void main(String[] args) {
        Parent son = new Son(30);             // abstract type as the reference: fine
        Parent daughter = new Daughter(28);
        son.career();
        daughter.career();
        son.normal();
        Parent.hello();
        System.out.println(son.age + " " + son.VALUE);
        daughter.lifePlan();                  // Parent fixes the order, Daughter fills the steps
        // new Parent(45);                    // compile error: Parent is abstract
    }
}`;

const ABSTRACT_FINAL_CODE = `abstract final class Parent {         // illegal combination
    abstract void career();
}

public class Main {
    public static void main(String[] args) { }
}`;

// The Son object as `new Son(30)` builds it.
function SonObject({ age, value, active, note }: { age: string; value: string; active: "son" | "parent" | "done"; note: string }) {
  return (
    <Svg w={620} h={170} label="The Son object being constructed">
      <Box x={10} y={30} w={170} h={64} tone={active === "done" ? "accent" : "plain"} label="REFERENCE" title="Parent son" sub={[active === "done" ? "→ the Son object" : "not assigned yet"]} />
      <rect className="sv-plain" x={220} y={14} width={390} height={142} rx={12} />
      <T x={415} y={36} kind="t">
        new Son(30)
      </T>
      <Box x={240} y={50} w={170} h={90} tone={active === "parent" ? "accent" : "blue"} label="PARENT PART" sub={[`age = ${age}`, `VALUE = ${value}`]} />
      <Box x={424} y={50} w={170} h={90} tone={active === "son" ? "accent" : "green"} label="SON PART" sub={["career(): doctor", "partner(): Pepper"]} />
      {active === "done" && <Arrow from={[182, 62]} to={[218, 62]} tone="accent" head="accent" />}
      <T x={100} y={130} kind="sm">
        {note}
      </T>
    </Svg>
  );
}

function AbstractBody() {
  return (
    <>
      <Scenario
        title="Parents who want a career for every child"
        cast={[
          ["Parent", "the abstract idea of a parent: wants career() and partner(), but can't decide them"],
          ["Son", "one child: decides to be a doctor"],
          ["Daughter", "another child: decides to be a coder"],
          ["Main", "the family: talks to each child through the Parent type"],
        ]}
      >
        <p>
          Every parent wants a <code>career()</code> for their child, but each child decides it differently: the son becomes a
          doctor, the daughter a coder. <code>Parent</code> declares <code>career()</code> without a body; each child must supply
          one. Nobody is "just a parent" with no actual child, so you can't create a bare <code>Parent</code>.
        </p>
      </Scenario>

      <Figure
        caption={
          <>
            An abstract class is a template with blanks. <code>Parent</code> fills in what is shared (<code>age</code>,{" "}
            <code>VALUE</code>, <code>normal()</code>, <code>lifePlan()</code>) and leaves <code>career()</code> and{" "}
            <code>partner()</code> blank. Each child fills every blank.
          </>
        }
      >
        <Svg w={620} h={250} label="Abstract Parent with two concrete children">
          <Box x={170} y={14} w={280} h={96} dashed tone="amber" label="ABSTRACT CLASS" title="Parent" sub={["age, VALUE, normal(), lifePlan()", "career() ___   partner() ___"]} line="1-21" />
          <Box x={30} y={160} w={250} h={76} tone="green" title="Son" sub={["career(): doctor", "partner(): Pepper Potts"]} line="23-27" />
          <Box x={340} y={160} w={250} h={76} tone="green" title="Daughter" sub={["career(): coder", "partner(): Iron Man"]} line="29-33" />
          <Arrow from={[155, 158]} to={[250, 112]} head="tri" />
          <Arrow from={[465, 158]} to={[370, 112]} head="tri" />
          <T x={310} y={140} kind="r">
            new Parent(45) ✗
          </T>
        </Svg>
      </Figure>

      <Code
        code={PARENT_CODE}
        hl="10-11,37"
        output={`I am going to be a doctor
I am going to be a coder
this is a normal method
static method in an abstract class: fine
30 3478
Life plan at 28:
I am going to be a coder
I love Iron Man`}
      />

      <p>
        A method's <em>signature</em> is its name and parameter list, like <code>career()</code>.{" "}
        <L line="10-11">Lines 10 and 11</L> are abstract methods: a signature with no body.
      </p>
      <p>
        <L line={37} /> stores a <code>Son</code> in a <code>Parent</code> reference, which is fine: an abstract type works as a
        reference type. <L line={39} /> runs the son's answer because the object is a <code>Son</code>. <L line={42} /> calls a
        static method on the abstract class directly. <L line={45} /> would not compile:{" "}
        <code>Parent is abstract; cannot be instantiated</code>.
      </p>

      <h2>What happens on new Son(30)</h2>
      <p>An abstract class can't be instantiated on its own, yet its constructor still runs, as part of building a child.</p>
      <Stepper code="steps" after={<Code id="steps" code={PARENT_CODE} />}>
        <Step line="37" caption={<><code>new Son(30)</code> allocates one object with room for both the Parent part and the Son part. Fields start at their defaults.</>}>
          <SonObject age="0" value="0" active="son" note="object allocated" />
        </Step>
        <Step line="24" caption={<>The <code>Son</code> constructor starts. Its first act is <code>super(age)</code>, which hands control to Parent.</>}>
          <SonObject age="0" value="0" active="son" note="Son(30) → super(30)" />
        </Step>
        <Step line="5-8" caption={<>The abstract class's constructor runs on the Son object: it sets <code>age = 30</code> and the final <code>VALUE = 3478</code>. This is why abstract classes have constructors.</>}>
          <SonObject age="30" value="3478" active="parent" note="Parent(30) runs" />
        </Step>
        <Step line="37" caption={<>Construction finishes and the reference is stored in <code>son</code>, declared as <code>Parent</code>.</>}>
          <SonObject age="30" value="3478" active="done" note="son = the Son object" />
        </Step>
        <Step line="25,39" caption={<><code>son.career()</code> compiles because Parent declares <code>career()</code>. At runtime the object is a Son, so the doctor line prints.</>}>
          <SonObject age="30" value="3478" active="son" note="runs Son.career()" />
        </Step>
      </Stepper>

      <h2>lifePlan(): a Template Method</h2>
      <p>
        A <em>design pattern</em> is a well-known shape of code that solves a common problem, with a name everyone recognises.
        The <strong>Template Method</strong> pattern is the most natural use of an abstract class.
      </p>
      <p>
        The parent writes one method that fixes the <em>order</em> of the steps. The children only fill in the steps.{" "}
        <L line="13-17">Lines 13 to 17</L> are exactly that: <code>lifePlan()</code> prints a heading, then calls{" "}
        <code>career()</code>, then <code>partner()</code>. <L line={44} /> calls it on the daughter, so her two answers print
        in that fixed order.
      </p>
      <Figure
        caption={
          <>
            <code>lifePlan()</code> lives in <code>Parent</code> and never changes. The two blank steps it calls are filled by
            whichever child the object really is.
          </>
        }
      >
        <Svg w={620} h={170} label="lifePlan calls the abstract steps in a fixed order">
          <Box x={20} y={20} w={200} h={60} tone="amber" label="PARENT · final" title="lifePlan()" line="13-17" />
          <Box x={270} y={20} w={150} h={60} tone="plain" label="STEP 1" title="career()" line={15} />
          <Box x={450} y={20} w={150} h={60} tone="plain" label="STEP 2" title="partner()" line={16} />
          <Arrow from={[222, 50]} to={[268, 50]} />
          <Arrow from={[422, 50]} to={[448, 50]} />
          <Box x={270} y={100} w={150} h={56} tone="green" label="DAUGHTER" sub={["coder"]} line={31} />
          <Box x={450} y={100} w={150} h={56} tone="green" label="DAUGHTER" sub={["Iron Man"]} line={32} />
          <Arrow from={[345, 98]} to={[345, 82]} head="tri" dashed />
          <Arrow from={[525, 98]} to={[525, 82]} head="tri" dashed />
        </Svg>
      </Figure>
      <p>
        <code>lifePlan()</code> is <code>final</code> so no child can change the order. A child that tries gets{" "}
        <code>lifePlan() in Son cannot override lifePlan() in Parent</code>, <code>overridden method is final</code>.
      </p>

      <h2>The rules, each one a past interview question</h2>
      <Table
        head={["Question", "Answer", "Why"]}
        rows={[
          ["Can you create an object of an abstract class?", "✗", <>The <code>abstract</code> keyword itself forbids <code>new</code>. It isn't about missing bodies: see the "zero abstract methods" row.</>],
          ["Can it have a constructor?", "✓", <>It runs through <code>super(...)</code> to set the parent's fields, as in the stepper.</>],
          [<>Can a constructor be <code>abstract</code>?</>, "✗", "Constructors aren't inherited, so no child could implement one."],
          [<><code>abstract static</code> method?</>, "✗", "Static methods can't be overridden, so it could never get a body."],
          ["Static methods in an abstract class?", "✓", <>Call them as <code>Parent.hello()</code>.</>],
          [<><code>abstract final</code> class or method?</>, "✗", <><code>final</code> forbids exactly the inheritance or override that <code>abstract</code> requires.</>],
          [<><code>private abstract</code> method?</>, "✗", "A child couldn't see it to implement it."],
          ["Abstract class with zero abstract methods?", "✓", <>Legal, and still no <code>new</code>: <code>Parent is abstract; cannot be instantiated</code>. Use it to say "only subclasses are real things".</>],
          ["Child that doesn't implement every abstract method?", <>Must itself be <code>abstract</code></>, "Otherwise it would have an unimplemented method."],
          ["Extend two abstract classes?", "✗", "Same single-inheritance rule as any class."],
        ]}
      />
      <p>
        If <code>Son</code> implemented only <code>career()</code>, the compiler would say{" "}
        <code>Son is not abstract and does not override abstract method partner() in Parent</code>.
      </p>

      <Code
        id="final"
        code={ABSTRACT_FINAL_CODE}
        hl="1"
        outputKind="compile"
        output={`Main.java:1: error: illegal combination of modifiers: abstract and final
abstract final class Parent {         // illegal combination
               ^`}
      />

      <Exercise
        title="Write it"
        hint={<>The abstract method has no body; <code>describe()</code> can still call it.</>}
        solution={
          <Code
            id="ex-shape"
            code={`abstract class Shape {
    abstract double area();
    void describe() { System.out.println(getClass().getSimpleName() + " area = " + area()); }
}
class Circle extends Shape {
    final double r;
    Circle(double r) { this.r = r; }
    double area() { return Math.PI * r * r; }
}
class Rect extends Shape {
    final double w, h;
    Rect(double w, double h) { this.w = w; this.h = h; }
    double area() { return w * h; }
}
public class Main {
    public static void main(String[] args) {
        Shape[] shapes = { new Circle(1), new Rect(2, 3) };
        for (Shape s : shapes) s.describe();
    }
}`}
            output={`Circle area = 3.141592653589793
Rect area = 6.0`}
          />
        }
      >
        Write an abstract class <code>Shape</code> with an abstract <code>double area()</code> and a normal method{" "}
        <code>describe()</code> that prints the area. Add <code>Circle(r)</code> and <code>Rect(w, h)</code>, put one of each
        in a <code>Shape[]</code>, and call <code>describe()</code> in a loop.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Three methods: one concrete, two abstract, all called from a <code>final</code> one.</>}
        solution={
          <Code
            id="ex-tea"
            code={`abstract class Tea {
    final void make() {                     // template method
        boilWater();
        addLeaves();
        serve();
    }
    void boilWater() { System.out.println("boil water"); }
    abstract void addLeaves();
    abstract void serve();
}
class MasalaChai extends Tea {
    void addLeaves() { System.out.println("add tea leaves, ginger, cardamom, milk"); }
    void serve()     { System.out.println("serve in a kulhad"); }
}
class GreenTea extends Tea {
    void addLeaves() { System.out.println("add green tea leaves"); }
    void serve()     { System.out.println("serve in a cup"); }
}
public class Main {
    public static void main(String[] args) {
        new MasalaChai().make();
        new GreenTea().make();
    }
}`}
            output={`boil water
add tea leaves, ginger, cardamom, milk
serve in a kulhad
boil water
add green tea leaves
serve in a cup`}
          />
        }
      >
        Write a Template Method. Abstract class <code>Tea</code> has a <code>final void make()</code> that calls{" "}
        <code>boilWater()</code> (same for every tea), then <code>addLeaves()</code>, then <code>serve()</code> (both abstract).
        Write <code>MasalaChai</code> and <code>GreenTea</code>, and call <code>make()</code> on each.
      </Exercise>

      <Callout kind="modern" title="Abstraction is not the abstract keyword">
        <p>
          Abstraction is the idea (show what, hide how); the <code>abstract</code> keyword is one tool for it, and interfaces are
          another. An ATM is abstraction even though you never see a Java keyword.
        </p>
      </Callout>

      <Recap
        items={[
          <>An abstract class is a template: shared code plus abstract methods that every concrete child must fill in.</>,
          <>You can't <code>new</code> it, but you can use it as a reference type, and its constructor runs via <code>super(...)</code>.</>,
          <><code>abstract</code> clashes with <code>final</code>, <code>static</code> and <code>private</code>: all three stop a child from supplying the body.</>,
          <>A child that skips an abstract method must be abstract itself.</>,
          <>Template Method: a <code>final</code> parent method fixes the order of steps; children fill in the abstract steps.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Interfaces                                                          */
/* ------------------------------------------------------------------ */

const CAR_CODE = `interface Engine { void start(); void stop(); void acc(); }
interface Media  { void start(); void stop(); }

class Car implements Engine, Media {
    @Override public void start() { System.out.println("I start engine like a normal car"); }
    @Override public void stop()  { System.out.println("I stop engine like a normal car"); }
    @Override public void acc()   { System.out.println("I accelerate like a normal car"); }
}

public class Main {
    public static void main(String[] args) {
        Engine car = new Car();
        car.acc();

        Media carMedia = new Car();
        // carMedia.acc();   // compile error: a Media reference only sees Media's members
        carMedia.stop();     // meant to stop the music...
    }
}`;

const PAYMENT_CODE = `interface Payment {
    double LIMIT = 100_000;                           // public static final, implicitly

    void pay(double amount);                          // abstract: implementers must write it
    String name();

    default void receipt(double amount) {             // default: inherited, can be overridden
        System.out.println("Paid " + amount + " via " + name() + check(amount));
    }
    private String check(double amount) {             // private helper (Java 9)
        return amount > LIMIT ? " (needs approval)" : "";
    }
    static void info() {                              // static: call as Payment.info()
        System.out.println("All payments are logged");
    }
}

class Upi implements Payment {
    public void pay(double amount) { receipt(amount); }
    public String name() { return "UPI"; }
}

public class Main {
    public static void main(String[] args) {
        Payment p = new Upi();
        p.pay(499);
        p.pay(250_000);
        Payment.info();
        // Upi.info();   // compile error: static interface methods are NOT inherited
    }
}`;

const DIAMOND_CODE = `interface A { default void hello() { System.out.println("Hello from A"); } }
interface B extends A { @Override default void hello() { System.out.println("Hello from B"); } }
interface C extends A { @Override default void hello() { System.out.println("Hello from C"); } }

class Base { public void hello() { System.out.println("Hello from class Base"); } }
class E extends Base implements B { }     // rule 1: the class method wins, no override needed

class F implements A, B { }               // rule 2: B is more specific than A

class D implements B, C {
    @Override public void hello() {       // rule 3: we must resolve it ourselves
        B.super.hello();
        C.super.hello();
        System.out.println("Hello from D");
    }
}

public class Main {
    public static void main(String[] args) {
        new E().hello();
        new F().hello();
        new D().hello();
    }
}`;

// Small hierarchy pictures for the diamond stepper. Solid = extends, dashed = implements.
function Node({ x, y, title, sub, tone = "plain", line }: { x: number; y: number; title: string; sub: string; tone?: "plain" | "accent" | "green" | "red" | "amber" | "blue"; line?: string | number }) {
  return <Box x={x} y={y} w={170} h={52} tone={tone} title={title} sub={[sub]} code="dia" line={line} />;
}

function DiamondFig({ rule, verdict, ok = true }: { rule: "class" | "specific" | "clash" | "fixed"; verdict: string; ok?: boolean }) {
  return (
    <Svg w={600} h={250} label="Which hello() wins">
      {rule === "class" && (
        <>
          <Node x={40} y={20} title="class Base" sub="hello(): class Base" tone="green" line={5} />
          <Node x={300} y={20} title="interface B" sub="default hello(): B" line={2} />
          <Node x={170} y={130} title="class E" sub="which hello()?" tone="accent" line={6} />
          <Arrow from={[220, 128]} to={[140, 74]} head="tri" />
          <Arrow from={[300, 128]} to={[380, 74]} head="tri" dashed />
        </>
      )}
      {rule === "specific" && (
        <>
          <Node x={40} y={14} title="interface A" sub="default hello(): A" line={1} />
          <Node x={300} y={80} title="interface B" sub="default hello(): B" tone="green" line={2} />
          <Node x={40} y={150} title="class F" sub="implements A, B" tone="accent" line={8} />
          <Arrow from={[300, 100]} to={[212, 52]} head="tri" />
          <Arrow from={[125, 148]} to={[125, 68]} head="tri" dashed />
          <Arrow from={[212, 170]} to={[330, 134]} head="tri" dashed />
        </>
      )}
      {(rule === "clash" || rule === "fixed") && (
        <>
          <Node x={215} y={8} title="interface A" sub="default hello(): A" line={1} />
          <Node x={40} y={92} title="interface B" sub="default hello(): B" tone={rule === "fixed" ? "green" : "plain"} line={2} />
          <Node x={390} y={92} title="interface C" sub="default hello(): C" tone={rule === "fixed" ? "green" : "plain"} line={3} />
          <Node x={215} y={168} title="class D" sub={rule === "fixed" ? "own hello()" : "which hello()?"} tone={rule === "fixed" ? "accent" : "red"} line="10-16" />
          <Arrow from={[125, 90]} to={[250, 62]} head="tri" />
          <Arrow from={[475, 90]} to={[350, 62]} head="tri" />
          <Arrow from={[250, 166]} to={[150, 146]} head="tri" dashed />
          <Arrow from={[350, 166]} to={[450, 146]} head="tri" dashed />
        </>
      )}
      <T x={rule === "specific" ? 470 : rule === "class" ? 470 : 300} y={rule === "class" ? 160 : rule === "specific" ? 200 : 244} kind={ok ? "g" : "r"}>
        {verdict}
      </T>
    </Svg>
  );
}

function InterfacesBody() {
  return (
    <>
      <Scenario
        title="A car company, and the design trap inside it"
        cast={[
          ["Engine", "the engine contract: start, stop, accelerate"],
          ["Media", "the music system contract: start, stop"],
          ["Car", "a car that promises to be both an engine and a media player"],
          ["Main", "the driver: uses the car through one contract at a time"],
        ]}
      >
        <p>
          The company writes two contracts, one for engines and one for music systems, and makes <code>Car</code> sign both.
          Both contracts happen to use the words <code>start()</code> and <code>stop()</code>. A single method now satisfies both,
          so stopping the music stops the engine. It compiles, and it's wrong.
        </p>
      </Scenario>

      <h2>The smallest interface</h2>
      <p>
        An <strong>interface</strong> is a list of methods with no bodies: a contract. A class that writes{" "}
        <code>implements Engine</code> promises to give every one of those methods a body. If it forgets one, it doesn't compile.
      </p>
      <Code
        id="if-min"
        code={`interface Engine {
    void start();                          // no body: only a promise
}

class Car implements Engine {              // Car promises to have start()
    public void start() { System.out.println("engine on"); }
}

public class Main {
    public static void main(String[] args) {
        Engine e = new Car();              // an interface can be a variable's type
        e.start();
    }
}`}
        hl="1-3,5"
        output={`engine on`}
      />
      <p>
        <L code="if-min" line="1-3" /> is the contract. <L code="if-min" line={5} /> signs it, and <L code="if-min" line={6} />{" "}
        keeps the promise. The method must be <code>public</code>, because every abstract interface method is public. Leave it out and
        the compiler says "attempting to assign weaker access privileges". <L code="if-min" line={11} /> uses the interface as
        the variable's type, just like a parent class.
      </p>

      <h2>Interface vs abstract class</h2>
      <Table
        head={["", "Abstract class", "Interface"]}
        rows={[
          ["A class can", <><code>extends</code> one</>, <><code>implements</code> many</>],
          ["Instance fields (state)", "✓", <>No: every field is <code>public static final</code></>],
          ["Constructors", "✓", "✗"],
          ["Methods", "Abstract and concrete, any access", <>Abstract (implicitly <code>public abstract</code>), plus <code>default</code> and <code>static</code> (Java 8), plus <code>private</code> (Java 9)</>],
          ["Relationship", <>"is a" with shared code</>, <>"can do" capability (<code>Comparable</code>, <code>Runnable</code>)</>],
          ["Keyword between interfaces", "n/a", <>An interface <code>extends</code> one or more interfaces</>],
        ]}
      />

      <Deep title="A common mix-up about Java 8 (optional)">
        <p>
          "An interface can have only abstract methods" was true before Java 8. <em>Interfaces</em> gained{" "}
          <code>default</code> and <code>static</code> methods in Java 8 and <code>private</code> methods in Java 9. Abstract
          classes could always have static methods, and <code>default</code> isn't a keyword for them.
        </p>
      </Deep>

      <h2>One stop() for two contracts</h2>
      <Figure
        caption={
          <>
            Two contracts ask for a method with the same signature. Java can't tell "engine stop" from "music stop", so one{" "}
            <code>stop()</code> on <code>Car</code> answers both.
          </>
        }
      >
        <Svg w={620} h={250} label="Car implements Engine and Media with a single stop()">
          <Box x={30} y={14} w={230} h={64} tone="blue" label="INTERFACE" title="Engine" sub={["start() stop() acc()"]} line={1} />
          <Box x={360} y={14} w={230} h={64} tone="blue" label="INTERFACE" title="Media" sub={["start() stop()"]} line={2} />
          <rect className="sv-plain" x={150} y={128} width={320} height={110} rx={12} />
          <T x={310} y={150} kind="t">
            class Car
          </T>
          <Box x={170} y={162} w={135} h={60} tone="red" title="stop()" sub={["engine stops"]} line={6} />
          <Box x={315} y={162} w={135} h={60} tone="green" title="acc()" sub={["accelerates"]} line={7} />
          <Arrow from={[215, 160]} to={[145, 80]} head="tri" dashed label="Engine.stop" labelAt={[140, 124]} />
          <Arrow from={[260, 160]} to={[470, 80]} head="tri" dashed label="Media.stop too" labelAt={[440, 124]} />
        </Svg>
      </Figure>

      <Code
        code={CAR_CODE}
        hl="6,17"
        output={`I accelerate like a normal car
I stop engine like a normal car`}
      />
      <p>
        <L line={12} /> uses the car through the <code>Engine</code> contract, so <L line={13} /> can call <code>acc()</code>.{" "}
        <L line={15} /> uses it through <code>Media</code>, which has no <code>acc()</code>: un-commenting <L line={16} /> gives{" "}
        <code>error: cannot find symbol</code>. <L line={17} /> means "stop the music", but the only <code>stop()</code> is on{" "}
        <L line={6} />, and it stops the engine. The fix is in the <a href="#/oop-java/composition">Composition</a> lesson: give
        the car an engine object and a media-player object instead of making the car <em>be</em> both.
      </p>

      <h2>default, static and private methods</h2>
      <p>
        A second, separate example: a payment contract where every payment method prints a receipt the same way.
      </p>
      <Code
        id="pay"
        code={PAYMENT_CODE}
        hl="7,10,13"
        output={`Paid 499.0 via UPI
Paid 250000.0 via UPI (needs approval)
All payments are logged`}
      />
      <p>
        <L code="pay" line={2} /> is a constant even without the keywords. <L code="pay" line="4-5">Lines 4 and 5</L> are
        abstract, so <code>Upi</code> must write them. <L code="pay" line={7} /> is a default method: <code>Upi</code> inherits it
        and calls it on <L code="pay" line={19} />. <L code="pay" line={10} /> is a private helper only the interface's own
        methods can use, which is why 250000 gets "(needs approval)". <L code="pay" line={13} /> is static: call it on the
        interface, as on <L code="pay" line={28} />. Un-commenting <L code="pay" line={29} /> gives{" "}
        <code>error: cannot find symbol</code>, because static interface methods are not inherited.
      </p>
      <Points>
        <li>
          <strong>Why default methods exist:</strong> to add a method to an interface without breaking every class that already
          implements it. That's how Java 8 added <code>forEach</code> to <code>Iterable</code>.
        </li>
        <li>
          Implementations must be <code>public</code>, because interface methods are public and an override can't reduce
          visibility. Dropping <code>public</code> from <code>name()</code> on <L code="pay" line={20} /> gives{" "}
          <code>name() in Upi cannot implement name() in Payment</code>,{" "}
          <code>attempting to assign weaker access privileges; was public</code>.
        </li>
      </Points>
      <Deep title="More interface rules (optional)">
        <Points>
          <li>
            Interface fields are constants: they must be initialised and can't be reassigned. <code>Payment.LIMIT = 5;</code>{" "}
            gives <code>cannot assign a value to static final variable LIMIT</code> (see "Changing an interface variable" in the{" "}
            <a href="#/oop-java/traps">Interview Traps</a>).
          </li>
          <li>
            A <strong>functional interface</strong> has exactly one abstract method, so a lambda can implement it (taught in{" "}
            <a href="#/oop-java/comparing-lambdas">Comparable, Comparator &amp; Lambdas</a>). <code>@FunctionalInterface</code>{" "}
            makes the compiler check that.
          </li>
          <li>
            Nested interfaces (declared inside a class) may be <code>private</code> or <code>protected</code>; top-level ones
            only <code>public</code> or default (package) access.
          </li>
        </Points>
      </Deep>

      <h2>The diamond problem, Java edition</h2>
      <p>
        With classes, a diamond is impossible in Java: a class extends only one class. With default methods, a class can inherit
        two bodies for the same method, so Java has three rules. Step through them; the code is below.
      </p>
      <Callout kind="rule" title="Three rules, checked in order">
        <ol>
          <li>
            <strong>A class always wins.</strong> A method inherited from a superclass beats any interface default.
          </li>
          <li>
            <strong>The more specific interface wins.</strong> If B extends A and both define <code>hello()</code>, B's version is
            used.
          </li>
          <li>
            <strong>Otherwise you must choose.</strong> Override the method and, if you like, delegate with{" "}
            <code>B.super.hello()</code>. If you don't override, it's a compile error.
          </li>
        </ol>
      </Callout>

      <Stepper
        code="dia"
        after={
          <Code
            id="dia"
            code={DIAMOND_CODE}
            hl="6,8,10-11"
            output={`Hello from class Base
Hello from B
Hello from B
Hello from C
Hello from D`}
          />
        }
      >
        <Step line="5-6,20" caption={<><strong>Rule 1.</strong> <code>E</code> gets <code>hello()</code> from its superclass <code>Base</code> and a default from interface <code>B</code>. The class method wins, no override needed. Prints <code>Hello from class Base</code>.</>}>
          <DiamondFig rule="class" verdict="→ Hello from class Base" />
        </Step>
        <Step line="1-2,8,21" caption={<><strong>Rule 2.</strong> <code>F</code> implements both <code>A</code> and <code>B</code>. Since <code>B extends A</code> and overrides <code>hello()</code>, B is more specific. Prints <code>Hello from B</code>.</>}>
          <DiamondFig rule="specific" verdict="→ Hello from B" />
        </Step>
        <Step line="2-3,10" caption={<><strong>Rule 3.</strong> <code>D</code> implements <code>B</code> and <code>C</code>. Neither extends the other, so neither is more specific. Without its own <code>hello()</code>, the compiler says <code>types B and C are incompatible; class D inherits unrelated defaults for hello() from types B and C</code>.</>}>
          <DiamondFig rule="clash" verdict="✗ compile error without an override" ok={false} />
        </Step>
        <Step line="11-14,22" caption={<><code>D</code> overrides <code>hello()</code>. Inside, <code>B.super.hello()</code> and <code>C.super.hello()</code> call each interface's version on purpose. Prints B, then C, then D.</>}>
          <DiamondFig rule="fixed" verdict="✓ D decides: B, C, then D" />
        </Step>
      </Stepper>

      <Exercise
        title="Write it"
        hint={<>A default method can call the abstract <code>name()</code>, because every implementer must write it.</>}
        solution={
          <Code
            id="ex-play"
            code={`interface Playable {
    void play();
    default void pause() { System.out.println(name() + " paused"); }
    String name();
}
class Guitar implements Playable {
    public void play()   { System.out.println("strum strum"); }
    public String name() { return "Guitar"; }
}
class Piano implements Playable {
    public void play()   { System.out.println("plink plonk"); }
    public String name() { return "Piano"; }
    @Override public void pause() { System.out.println("Piano: lift the pedal, then pause"); }
}
public class Main {
    public static void main(String[] args) {
        Playable[] band = { new Guitar(), new Piano() };
        for (Playable p : band) { p.play(); p.pause(); }
    }
}`}
            output={`strum strum
Guitar paused
plink plonk
Piano: lift the pedal, then pause`}
          />
        }
      >
        Write an interface <code>Playable</code> with abstract <code>play()</code> and <code>name()</code>, and a default{" "}
        <code>pause()</code> that prints "&lt;name&gt; paused". <code>Guitar</code> keeps the default; <code>Piano</code>{" "}
        overrides <code>pause()</code>. Loop over a <code>Playable[]</code> calling both methods.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Rule 3 of the diamond: override, then use <code>X.super.powerOn()</code>.</>}
        solution={
          <Code
            id="ex-phone"
            code={`interface Camera { default void powerOn() { System.out.println("Camera lens opens"); } }
interface Phone  { default void powerOn() { System.out.println("Phone screen lights up"); } }

class SmartPhone implements Camera, Phone {
    @Override public void powerOn() {          // required: two unrelated defaults
        Phone.super.powerOn();
        Camera.super.powerOn();
    }
}
public class Main {
    public static void main(String[] args) { new SmartPhone().powerOn(); }
}`}
            output={`Phone screen lights up
Camera lens opens`}
          />
        }
      >
        Interfaces <code>Camera</code> and <code>Phone</code> both have a default <code>powerOn()</code>. Write{" "}
        <code>SmartPhone implements Camera, Phone</code> so it compiles and powering on runs the phone's version, then the
        camera's.
      </Exercise>

      <Recap
        items={[
          <>An interface is a "can do" contract. A class extends one class but implements many interfaces.</>,
          <>Interface fields are <code>public static final</code>; methods are <code>public abstract</code> unless <code>default</code>, <code>static</code> or <code>private</code>.</>,
          <>Implementing methods must be <code>public</code>. Static interface methods are called on the interface, never inherited.</>,
          <>Two contracts with the same method get one shared body: watch for clashes like Engine.stop and Media.stop.</>,
          <>Diamond: class wins, then the more specific interface, otherwise override (optionally with <code>X.super.m()</code>).</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Composition & relationships                                         */
/* ------------------------------------------------------------------ */

const NICECAR_CODE = `interface Engine { void start(); void stop(); }
interface Media  { void start(); void stop(); }

class PowerEngine implements Engine {
    public void start() { System.out.println("Power engine starts"); }
    public void stop()  { System.out.println("Power engine stops"); }
}
class ElectricEngine implements Engine {
    public void start() { System.out.println("Electric engine starts"); }
    public void stop()  { System.out.println("Electric engine stops"); }
}
class CDPlayer implements Media {
    public void start() { System.out.println("Music starts"); }
    public void stop()  { System.out.println("Music stops"); }
}

class NiceCar {
    private Engine engine;                         // HAS-A engine (passed in, swappable)
    private final Media player = new CDPlayer();   // HAS-A media player (made here, never shared)

    NiceCar(Engine engine) { this.engine = engine; }
    void start()      { engine.start(); }
    void startMusic() { player.start(); }
    void stopMusic()  { player.stop(); }           // no longer stops the engine
    void upgradeEngine(Engine e) { this.engine = e; }
}

public class Main {
    public static void main(String[] args) {
        NiceCar car = new NiceCar(new PowerEngine());
        car.start();
        car.startMusic();
        car.stopMusic();
        car.upgradeEngine(new ElectricEngine());   // swap behaviour at runtime
        car.start();
    }
}`;

const RELATIONS_CODE = `import java.util.*;

class Student { final String name; Student(String n) { name = n; } }
class Professor {                                    // association: uses a Student, owns nothing
    final String name;
    Professor(String n) { name = n; }
    void mentor(Student s) { System.out.println(name + " mentors " + s.name); }
}
class Department {                                   // aggregation: professors are passed in
    final List<Professor> staff;
    Department(List<Professor> staff) { this.staff = staff; }
}

class Room { final String type; Room(String t) { type = t; } }
class Hostel {                                       // composition: rooms are created inside
    private final List<Room> rooms = new ArrayList<>();
    Hostel() { rooms.add(new Room("Single")); rooms.add(new Room("Double")); }
    int roomCount() { return rooms.size(); }
}

public class Main {
    public static void main(String[] args) {
        Professor p = new Professor("Dr. Rao");
        p.mentor(new Student("Asha"));

        Department cs = new Department(List.of(p));
        cs = null;                                   // department gone...
        System.out.println(p.name + " still exists");

        Hostel h = new Hostel();
        System.out.println(h.roomCount() + " rooms live and die with the hostel");
    }
}`;

const PENGUIN_BAD = `class Bird { void fly() { System.out.println("flying"); } }

class Penguin extends Bird {
    @Override void fly() { throw new UnsupportedOperationException(); }
}`;

const PENGUIN_GOOD = `class Bird { void eat() { System.out.println("eating"); } }
interface Flyable { void fly(); }

class Sparrow extends Bird implements Flyable {
    public void fly() { System.out.println("flying"); }
}
class Penguin extends Bird { }   // never promises to fly`;

// NiceCar and the engine object its field points at.
function CarMemory({ engine, active }: { engine: "PowerEngine" | "ElectricEngine"; active: "engine" | "player" }) {
  const elec = engine === "ElectricEngine";
  return (
    <Svg w={640} h={210} label="NiceCar's fields pointing at its parts">
      <rect className="sv-plain" x={10} y={20} width={220} height={150} rx={12} />
      <T x={120} y={44} kind="t">
        NiceCar car
      </T>
      <Box x={26} y={58} w={188} h={44} tone={active === "engine" ? "accent" : "plain"} title="engine" mono={false} />
      <Box x={26} y={112} w={188} h={44} tone={active === "player" ? "accent" : "plain"} title="player (final)" mono={false} />
      <Box x={330} y={14} w={190} h={52} tone={elec ? "plain" : "green"} dashed={elec} title="PowerEngine" sub={[elec ? "no reference left" : "starts: Power"]} />
      {elec && <Box x={330} y={78} w={190} h={52} tone="green" title="ElectricEngine" sub={["starts: Electric"]} />}
      <Box x={330} y={142} w={190} h={52} tone="blue" title="CDPlayer" sub={["created inside NiceCar"]} />
      <Arrow from={[214, 80]} to={[328, elec ? 104 : 40]} tone="accent" head="accent" />
      <Arrow from={[214, 134]} to={[328, 168]} />
    </Svg>
  );
}

function CompositionBody() {
  return (
    <>
      <Scenario
        title="NiceCar: the car company fixes its design"
        cast={[
          ["Engine, Media", "the same two contracts as in the Interfaces lesson"],
          ["PowerEngine, ElectricEngine", "two real engines that sign the Engine contract"],
          ["CDPlayer", "a real music system that signs the Media contract"],
          ["NiceCar", "a car that has an engine and has a player, instead of being both"],
          ["Main", "the driver: starts the car, plays music, upgrades the engine"],
        ]}
      >
        <p>
          In the <a href="#/oop-java/interfaces">Interfaces</a> lesson, <code>Car implements Engine, Media</code> meant one{" "}
          <code>stop()</code> for both, so stopping the music stopped the engine. NiceCar <em>holds</em> an engine and a player
          as separate objects. Each <code>stop()</code> lives on its own object, so the clash disappears. And the engine can be
          swapped while the program runs, which inheritance can never do.
        </p>
      </Scenario>

      <Figure
        caption={
          <>
            The diamond sits on the whole (NiceCar). The engine is passed in and can be swapped, so its diamond is hollow
            (aggregation). The player is made inside and never shared, so its diamond is filled (composition). Both are
            "has-a", explained in the next section.
          </>
        }
      >
        <Svg w={640} h={250} label="NiceCar has an Engine and a Media">
          <Box x={230} y={14} w={180} h={60} tone="accent" title="NiceCar" sub={["engine, player"]} line="17-26" />
          <Box x={30} y={110} w={180} h={52} tone="blue" label="INTERFACE" title="Engine" line={1} />
          <Box x={430} y={110} w={180} h={52} tone="blue" label="INTERFACE" title="Media" line={2} />
          <Arrow from={[230, 44]} to={[120, 108]} head="diao" label="aggregation" labelAt={[130, 66]} />
          <Arrow from={[410, 44]} to={[520, 108]} head="dia" label="composition" labelAt={[510, 66]} />
          <Box x={10} y={196} w={150} h={44} tone="green" title="PowerEngine" line="4-7" />
          <Box x={170} y={196} w={160} h={44} tone="green" title="ElectricEngine" line="8-11" />
          <Box x={445} y={196} w={150} h={44} tone="green" title="CDPlayer" line="12-15" />
          <Arrow from={[85, 194]} to={[100, 164]} head="tri" dashed />
          <Arrow from={[250, 194]} to={[150, 164]} head="tri" dashed />
          <Arrow from={[520, 194]} to={[520, 164]} head="tri" dashed />
        </Svg>
      </Figure>

      <Code
        code={NICECAR_CODE}
        hl="18-19,24-25"
        output={`Power engine starts
Music starts
Music stops
Electric engine starts`}
      />
      <p>
        <L line={18} /> and <L line={19} /> are the two "has-a" fields. <L line={24} /> stops only the player, because the player
        is its own object. <L line={25} /> replaces the engine object, so <L line={35} /> starts a different engine than{" "}
        <L line={31} /> did.
      </p>

      <h2>Swapping the engine at runtime</h2>
      <Stepper code="steps" after={<Code id="steps" code={NICECAR_CODE} />}>
        <Step line="30,21" caption={<><code>new NiceCar(new PowerEngine())</code>: the constructor stores the PowerEngine in <code>engine</code>. The field initialiser has already created a CDPlayer for <code>player</code>.</>}>
          <CarMemory engine="PowerEngine" active="engine" />
        </Step>
        <Step line="31,22" caption={<><code>car.start()</code> forwards to whatever <code>engine</code> points at: <code>Power engine starts</code>. This forwarding is called delegation.</>}>
          <CarMemory engine="PowerEngine" active="engine" />
        </Step>
        <Step line="32-33,23-24" caption={<><code>startMusic()</code> and <code>stopMusic()</code> go to the player only. The engine is untouched: the bug from the Interfaces lesson is gone.</>}>
          <CarMemory engine="PowerEngine" active="player" />
        </Step>
        <Step line="34,25" caption={<><code>upgradeEngine(new ElectricEngine())</code> just reassigns the field. The old PowerEngine has no reference left, so it can be garbage collected.</>}>
          <CarMemory engine="ElectricEngine" active="engine" />
        </Step>
        <Step line="35,22" caption={<>The same <code>car.start()</code> call now prints <code>Electric engine starts</code>. Same car, new behaviour, no new class.</>}>
          <CarMemory engine="ElectricEngine" active="engine" />
        </Step>
      </Stepper>

      <h2>Association, aggregation, composition</h2>
      <p>
        A second example, a small university: professors mentor students, departments employ professors, and a hostel is made
        of rooms. Three kinds of "has-a", from weakest to strongest.
      </p>
      <Figure
        caption={
          <>
            The diamond sits on the "whole". Hollow means aggregation, filled means composition. The test: does the whole own
            the part's life on its own, with nobody else holding the part?
          </>
        }
      >
        <Svg w={640} h={236} label="UML notation for association, aggregation and composition">
          <T x={20} y={22} kind="lab" anchor="start">
            ASSOCIATION · USES
          </T>
          <Box x={20} y={32} w={120} h={38} title="Professor" code="rel" line="4-8" />
          <Arrow from={[140, 51]} to={[260, 51]} head="none" />
          <Box x={260} y={32} w={120} h={38} title="Student" code="rel" line={3} />
          <T x={400} y={56} kind="s" anchor="start">
            both live independently
          </T>
          <T x={20} y={102} kind="lab" anchor="start">
            AGGREGATION · WEAK HAS-A
          </T>
          <Box x={20} y={112} w={120} h={38} title="Department" code="rel" line="9-12" />
          <Arrow from={[140, 131]} to={[260, 131]} head="diao" />
          <Box x={260} y={112} w={120} h={38} title="Professor" code="rel" line="4-8" />
          <T x={400} y={136} kind="s" anchor="start">
            part can be shared; survives the whole
          </T>
          <T x={20} y={182} kind="lab" anchor="start">
            COMPOSITION · STRONG HAS-A
          </T>
          <Box x={20} y={192} w={120} h={38} title="Hostel" code="rel" line="15-19" />
          <Arrow from={[140, 211]} to={[260, 211]} head="dia" />
          <Box x={260} y={192} w={120} h={38} title="Room" code="rel" line={14} />
          <T x={400} y={216} kind="s" anchor="start">
            whole alone owns the part's life
          </T>
        </Svg>
      </Figure>
      <Code
        id="rel"
        code={RELATIONS_CODE}
        hl="7,11,17"
        output={`Dr. Rao mentors Asha
Dr. Rao still exists
2 rooms live and die with the hostel`}
      />
      <p>
        <strong>Association:</strong> <L code="rel" line={7} /> uses a <code>Student</code> for one call and keeps nothing.{" "}
        <strong>Aggregation:</strong> <L code="rel" line={11} /> receives professors made elsewhere, so after{" "}
        <L code="rel" line={27} /> drops the department, <code>p</code> is still alive on <L code="rel" line={28} />.{" "}
        <strong>Composition:</strong> <L code="rel" line={17} /> creates the rooms inside the hostel and <L code="rel" line={16} />{" "}
        keeps them private. Nothing outside holds a room, so when the hostel goes, its rooms go with it.
      </p>

      <Callout kind="rule" title="The real test: who owns the part's life?">
        <p>
          Composition means the whole <em>exclusively</em> owns the part: the part belongs to one whole at a time, nobody
          else keeps a reference to it, and it lives only as long as the whole does.
        </p>
        <p>
          Where the part is created is only a hint. A Room made inside Hostel but handed out through a getter and kept
          elsewhere is no longer exclusively owned. A part passed in can still be composition if the whole copies it or the
          caller gives it away for good.
        </p>
        <p>
          That's why NiceCar's <code>engine</code> is <strong>aggregation</strong>: whoever passes it in may keep a reference,
          and <code>upgradeEngine</code> lets the outside world swap it. The <code>player</code> is{" "}
          <strong>composition</strong>: made inside, <code>private final</code>, never handed out.
        </p>
      </Callout>

      <h2>Which one to pick</h2>
      <Callout kind="tip" title={'"Favour composition over inheritance" is the broad meaning'}>
        <p>
          This advice comes from the 1994 book <em>Design Patterns</em> by four authors nicknamed the Gang of Four (GoF). There,
          "composition" means <em>object composition</em> in general: build behaviour by holding other objects and forwarding
          calls to them.
        </p>
        <p>
          That covers both UML aggregation and UML composition. So NiceCar follows the GoF advice with both of its parts, even
          though UML calls the engine link aggregation. Two different meanings of one word: say which one you mean.
        </p>
      </Callout>
      <Table
        head={["Prefer inheritance when…", "Prefer composition when…"]}
        rows={[
          ["The child truly is a kind of the parent, everywhere and always", <>The relationship is "has a" or "uses a"</>],
          ["The child honours every promise the parent makes (the Liskov rule, explained just below)", "Behaviour must change at runtime (swap the engine)"],
          ["The hierarchy is shallow and stable", "You'd otherwise inherit methods you have to disable"],
        ]}
      />

      <Callout kind="trap" title="Classic interview example">
        <p>
          <code>Penguin extends Bird</code> inherits <code>fly()</code> and must throw an exception from it. That breaks the
          Liskov Substitution Principle: code that works for any <code>Bird</code> breaks for a <code>Penguin</code>. Fix: a{" "}
          <code>Flyable</code> interface that only flying birds implement, or a <code>FlyBehaviour</code> field (composition, like
          NiceCar's engine).
        </p>
      </Callout>
      <Compare>
        <Side kind="bad" title="Inherits a promise it can't keep">
          <Code id="penguin-bad" code={PENGUIN_BAD} hl="4" />
        </Side>
        <Side kind="good" title="Only flyers sign the contract">
          <Code id="penguin-good" code={PENGUIN_GOOD} hl="2,7" />
        </Side>
      </Compare>

      <Exercise
        title="Write it"
        hint={<>One field initialised in its declaration and never returned; one field set by a method parameter.</>}
        solution={
          <Code
            id="ex-laptop"
            code={`class Battery {
    int charge = 100;
}
class Mouse {
    final String brand;
    Mouse(String brand) { this.brand = brand; }
}
class Laptop {
    private final Battery battery = new Battery();   // composition: made here, never handed out
    private Mouse mouse;                             // aggregation: plugged in from outside

    void plugIn(Mouse m) { mouse = m; }
    void status() {
        System.out.println("battery " + battery.charge + "%, mouse: " + (mouse == null ? "none" : mouse.brand));
    }
}
public class Main {
    public static void main(String[] args) {
        Mouse logi = new Mouse("Logitech");
        Laptop work = new Laptop();
        work.plugIn(logi);
        work.status();
        work = null;                                 // the laptop (and its battery) is gone...
        System.out.println(logi.brand + " mouse still works");   // ...the mouse is not
    }
}`}
            output={`battery 100%, mouse: Logitech
Logitech mouse still works`}
          />
        }
      >
        Write a <code>Laptop</code> that has a <code>Battery</code> by composition and a <code>Mouse</code> by aggregation. In{" "}
        <code>main</code>, show that the mouse is still usable after the laptop variable is set to <code>null</code>.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Make flying a field of type <code>FlyBehaviour</code>, like NiceCar's engine, plus a setter.</>}
        solution={
          <Code
            id="ex-fly"
            code={`interface FlyBehaviour { void fly(); }
class CanFly implements FlyBehaviour    { public void fly() { System.out.println("flap flap, up I go"); } }
class CannotFly implements FlyBehaviour { public void fly() { System.out.println("I stay on the ground"); } }

class Bird {
    private final String name;
    private FlyBehaviour flying;                     // has-a behaviour, not is-a flyer
    Bird(String name, FlyBehaviour flying) { this.name = name; this.flying = flying; }
    void setFlying(FlyBehaviour f) { flying = f; }
    void fly() { System.out.print(name + ": "); flying.fly(); }
}
public class Main {
    public static void main(String[] args) {
        Bird sparrow = new Bird("Sparrow", new CanFly());
        Bird penguin = new Bird("Penguin", new CannotFly());
        sparrow.fly();
        penguin.fly();
        sparrow.setFlying(new CannotFly());          // hurt wing: swap at runtime
        sparrow.fly();
    }
}`}
            output={`Sparrow: flap flap, up I go
Penguin: I stay on the ground
Sparrow: I stay on the ground`}
          />
        }
      >
        Fix the penguin with composition instead of an interface. Write <code>FlyBehaviour</code> with two implementations,{" "}
        <code>CanFly</code> and <code>CannotFly</code>, and a <code>Bird</code> that holds one. Make a sparrow and a penguin fly,
        then give the sparrow a hurt wing at runtime.
      </Exercise>
      <Exercise
        title="Write it (on paper)"
        solution={
          <Table
            head={["Pair", "Relationship", "Why"]}
            rows={[
              ["Teacher, Student", "Association", "They work together; neither holds or owns the other"],
              ["Team, Player", "Aggregation", "A player can leave and join another team; they outlive the team"],
              ["Order, OrderLine", "Composition", "A line belongs to exactly one order and means nothing without it"],
              ["Human, Heart", "Composition", "Owned by one body for its whole life"],
            ]}
          />
        }
      >
        Classify each pair as association, aggregation or composition, with a one-line reason: Teacher and Student, Team and
        Player, Order and OrderLine, Human and Heart.
      </Exercise>

      <Recap
        items={[
          <>Inheritance is "is-a"; composition is "has-a". Most real designs are "has-a".</>,
          <>Composition keeps each part's methods on its own object (no Engine/Media clash) and lets you swap parts at runtime.</>,
          <>Association uses; aggregation holds parts that may be shared (they can outlive it); composition exclusively owns its parts' lives.</>,
          <>NiceCar's swappable engine is UML aggregation, its private player is UML composition. Both count as GoF "object composition".</>,
          <>If a subclass would have to disable an inherited method, it isn't really "is-a": use an interface or composition.</>,
        ]}
      />
    </>
  );
}

export const ABSTRACT: Lesson[] = [
  {
    id: "abstract",
    title: "Abstract Classes",
    module: "OOP 5 · Abstract & Interfaces",
    lede: (
      <>
        A parent that says <em>what</em> its children must do but leaves the <em>how</em> to them: a template with some blanks.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: AbstractBody,
  },
  {
    id: "interfaces",
    title: "Interfaces",
    module: "OOP 5 · Abstract & Interfaces",
    lede: "An interface is a contract: a list of abilities a class promises to have. A class extends one class but can implement many interfaces.",
    meta: (
      <span>
        <b>Level:</b> Intermediate → Advanced
      </span>
    ),
    Body: InterfacesBody,
  },
  {
    id: "composition",
    title: "Composition & Relationships",
    module: "OOP 5 · Abstract & Interfaces",
    heading: <>Composition over inheritance, and the three "has-a" relationships</>,
    lede: (
      <>
        Inheritance is "is-a". Most real designs are "has-a": a car <em>has</em> an engine. Building objects out of other objects
        is more flexible.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate → Advanced
      </span>
    ),
    Body: CompositionBody,
  },
];
