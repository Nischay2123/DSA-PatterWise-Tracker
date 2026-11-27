import { Arrow, Box, Callout, Code, Compare, Figure, L, Points, Recap, Scenario, Side, Step, Stepper, Svg, T, Table, type Lesson } from "../kit";

/* ------------------------------------------------------------------ */
/* OOP 7 · Lesson 1 · Collections & Vector                             */
/* ------------------------------------------------------------------ */

const COLL_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<Integer> orders = new ArrayList<>();      // interface on the left
        orders.add(45); orders.add(5); orders.add(15); orders.add(56);
        System.out.println(orders);                   // keeps insertion order

        orders = new LinkedList<>(orders);            // swap the implementation, same API
        orders.add(1);
        System.out.println(orders.getClass().getSimpleName() + " " + orders);

        List<Integer> shared = new Vector<>(orders);  // also a List
        System.out.println(shared.contains(15) + " " + shared.size());

        orders.remove(1);                             // removes the element at INDEX 1
        System.out.println(orders);
        orders.remove(Integer.valueOf(1));            // removes the VALUE 1
        System.out.println(orders);
    }
}`;

const COLL_OUT = `[45, 5, 15, 56]
LinkedList [45, 5, 15, 56, 1]
true 5
[45, 15, 56, 1]
[45, 15, 56]`;

/** A list drawn as numbered cells. `gone` = index being removed (red). */
function Cells({ kind, items, gone, verdict }: { kind: string; items: number[]; gone?: number; verdict: string }) {
  const x0 = 150;
  return (
    <Svg w={560} h={120} label={`${kind} holding ${items.join(", ")}`}>
      <Box x={10} y={24} w={124} h={44} tone="accent" sub={[kind]} />
      {items.map((v, i) => (
        <g key={i}>
          <Box x={x0 + i * 64} y={24} w={56} h={44} tone={i === gone ? "red" : "blue"} sub={[String(v)]} />
          <T x={x0 + i * 64 + 28} y={86} kind="lab">
            [{i}]
          </T>
        </g>
      ))}
      <T x={280} y={112} kind={gone !== undefined ? "r" : "g"}>
        {verdict}
      </T>
    </Svg>
  );
}

function CollectionsBody() {
  return (
    <>
      <Scenario
        title="A bakery's order board"
        cast={[
          ["List", "the contract the board's software is written against: add, remove, size, contains"],
          ["ArrayList", "the first board: a resizable array of order numbers"],
          ["LinkedList", "a replacement board; the software doesn't notice the swap"],
          ["Vector", "an old, synchronised board kept for a shared screen"],
        ]}
      >
        <p>
          The bakery writes order numbers on a board: 45, 5, 15, 56. Later they swap the board for a different kind, and a
          second screen keeps its own copy. Because all the code talks to the board through the <code>List</code> interface,
          none of it has to change. Then a clerk tries to cross out order number 1, and crosses out the wrong one.
        </p>
      </Scenario>

      <p>
        Before the framework, every data structure had its own unrelated API. Now <code>Stack</code>, <code>LinkedList</code>,{" "}
        <code>PriorityQueue</code> and the rest share common methods such as <code>add</code>, <code>remove</code>,{" "}
        <code>size</code>, <code>isEmpty</code> and <code>contains</code>, because they implement the same interfaces. It's OOP
        applied at scale: a few interfaces, many classes implementing them, and code written against the interface.
      </p>

      <Figure
        caption={
          <>
            Interfaces extend interfaces (<code>List</code> extends <code>Collection</code>); classes implement them.{" "}
            <code>Map</code> doesn't extend <code>Collection</code>, a standard interview gotcha. It still belongs to the
            framework, and you can view a map's keys, values and entries as collections.
          </>
        }
      >
        <Svg w={680} h={292} label="Collection interface hierarchy, with Map separate">
          <Box x={165} y={10} w={140} h={36} title="Iterable" />
          <Box x={165} y={74} w={140} h={36} tone="accent" title="Collection" />
          <Arrow from={[235, 74]} to={[235, 48]} head="tri" />
          <Box x={20} y={140} w={120} h={36} tone="accent" title="List" line={5} />
          <Box x={175} y={140} w={120} h={36} tone="accent" title="Set" />
          <Box x={330} y={140} w={120} h={36} tone="accent" title="Queue" />
          <Arrow from={[80, 140]} to={[205, 112]} head="tri" />
          <Arrow from={[235, 140]} to={[235, 112]} head="tri" />
          <Arrow from={[390, 140]} to={[265, 112]} head="tri" />
          <Box x={20} y={192} w={120} h={26} tone="blue" sub={["ArrayList"]} line={5} />
          <Box x={20} y={224} w={120} h={26} tone="blue" sub={["LinkedList"]} line={9} />
          <Box x={20} y={256} w={120} h={26} tone="blue" sub={["Vector → Stack"]} line={13} />
          <Box x={175} y={192} w={120} h={26} sub={["HashSet"]} />
          <Box x={175} y={224} w={120} h={26} sub={["LinkedHashSet"]} />
          <Box x={175} y={256} w={120} h={26} sub={["TreeSet"]} />
          <Box x={330} y={192} w={120} h={26} sub={["PriorityQueue"]} />
          <Box x={330} y={224} w={120} h={26} sub={["ArrayDeque"]} />
          <Box x={330} y={256} w={120} h={26} sub={["LinkedList"]} />
          <rect className="sv-zone" x={480} y={60} width={190} height={222} rx={10} />
          <Box x={525} y={78} w={100} h={36} tone="amber" title="Map" />
          <Box x={510} y={128} w={130} h={26} sub={["HashMap"]} />
          <Box x={510} y={160} w={130} h={26} sub={["LinkedHashMap"]} />
          <Box x={510} y={192} w={130} h={26} sub={["TreeMap"]} />
          <T x={575} y={242} kind="r">
            NOT a Collection
          </T>
          <T x={575} y={264}>
            key → value pairs
          </T>
        </Svg>
      </Figure>

      <Code code={COLL_CODE} hl="5,16,18" output={COLL_OUT} />

      <p>
        <L line={5} /> declares the variable as <code>List</code>, the interface, so <L line={9} /> can swap in a{" "}
        <code>LinkedList</code> and every later call still compiles. <L line={13} /> shows that the legacy{" "}
        <code>Vector</code> is a <code>List</code> too. <L line={16} /> and <L line={18} /> look alike but call different
        methods.
      </p>

      <h2>Step through the board</h2>
      <Stepper code="coll-steps" after={<Code id="coll-steps" code={COLL_CODE} output={COLL_OUT} />}>
        <Step line="5-7" caption={<>An <code>ArrayList</code> behind a <code>List</code> variable. A list keeps insertion order.</>}>
          <Cells kind="ArrayList" items={[45, 5, 15, 56]} verdict="prints [45, 5, 15, 56]" />
        </Step>
        <Step line="9-11" caption={<>Swap the implementation: <code>new LinkedList&lt;&gt;(orders)</code> copies the elements. Same API, so <code>add(1)</code> works unchanged.</>}>
          <Cells kind="LinkedList" items={[45, 5, 15, 56, 1]} verdict="prints LinkedList [45, 5, 15, 56, 1]" />
        </Step>
        <Step line="13-14" caption={<><code>shared</code> is a separate <code>Vector</code> copy. It answers the same <code>List</code> questions: contains 15, size 5.</>}>
          <Cells kind="Vector" items={[45, 5, 15, 56, 1]} verdict="prints true 5" />
        </Step>
        <Step line="16-17" caption={<><code>orders.remove(1)</code>: the literal <code>1</code> is an <code>int</code>, and <code>remove(int index)</code> matches exactly, so it wins over boxing. Index 1 holds the value 5.</>}>
          <Cells kind="LinkedList" items={[45, 5, 15, 56, 1]} gone={1} verdict="removes INDEX 1 → [45, 15, 56, 1]" />
        </Step>
        <Step line="18-19" caption={<><code>Integer.valueOf(1)</code> is an object, so <code>remove(Object o)</code> is chosen and the value 1 goes.</>}>
          <Cells kind="LinkedList" items={[45, 15, 56, 1]} gone={3} verdict="removes VALUE 1 → [45, 15, 56]" />
        </Step>
      </Stepper>

      <Callout kind="trap" title="Trap · remove(int) vs remove(Object)">
        <p>
          On a {"List<Integer>"}, <code>list.remove(1)</code> picks the <code>remove(int index)</code> overload, because an exact
          match beats boxing. To remove the value 1, write <code>list.remove(Integer.valueOf(1))</code>. It's overload resolution
          from OOP 3 again.
        </p>
      </Callout>

      <h2>ArrayList vs Vector</h2>
      <Table
        head={["", "ArrayList", "Vector"]}
        rows={[
          ["Synchronised", "✗", "✓ every method"],
          ["Thread safety", "Not safe if threads share it", "Only one thread uses it at a time"],
          ["Speed", "Faster", "Slower: it locks on every call"],
          ["Growth", "About 1.5× when full", "2× when full"],
          ["Status", "The default choice", "Legacy (Java 1.0)"],
        ]}
      />

      <Callout kind="modern" title="Older Java vs. modern Java">
        <p>
          Vector is "thread-safe" only one method at a time. A check-then-act sequence like{" "}
          <code>if (!v.contains(x)) v.add(x)</code> can still race, and iterating while another thread modifies it still fails.
          For shared lists today, use <code>Collections.synchronizedList</code> with your own locking around compound actions, or{" "}
          <code>CopyOnWriteArrayList</code>. Don't pick Vector for new code.
        </p>
      </Callout>

      <Recap
        items={[
          <>Declare with the interface (<code>{"List<Integer> orders"}</code>) so you can swap the implementation freely.</>,
          <><code>Map</code> is part of the framework but does not extend <code>Collection</code>.</>,
          <>On a {"List<Integer>"}, <code>remove(1)</code> removes an index; <code>remove(Integer.valueOf(1))</code> removes a value.</>,
          <>Vector locks every call, is slower, and still races on compound actions. Use ArrayList, or a concurrent list.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* OOP 7 · Lesson 2 · Enums                                            */
/* ------------------------------------------------------------------ */

const ENUM_CODE = `interface Greeter { void hello(); }

enum Week implements Greeter {                 // enums can implement interfaces
    Monday(true), Tuesday(true), Wednesday(true), Thursday(true),
    Friday(true), Saturday(false), Sunday(false);

    private final boolean working;             // enums can have fields

    Week(boolean working) {                    // implicitly private
        this.working = working;
        System.out.println("Constructor called for " + this);
    }

    boolean isWorking() { return working; }
    @Override public void hello() { System.out.println("hey how are you"); }
}

public class Main {
    public static void main(String[] args) {
        Week week = Week.Monday;               // first use: ALL constructors run, once
        week.hello();
        System.out.println(Week.valueOf("Monday") + " | Friday's ordinal = " + Week.Friday.ordinal());

        for (Week day : Week.values()) {
            if (!day.isWorking()) System.out.println(day + " is a holiday");
        }

        switch (week) {                        // enums work in switch
            case Saturday, Sunday -> System.out.println("weekend");
            default -> System.out.println("weekday");
        }
        System.out.println(week == Week.Monday);   // compare enums with ==
    }
}`;

const ENUM_OUT = `Constructor called for Monday
Constructor called for Tuesday
Constructor called for Wednesday
Constructor called for Thursday
Constructor called for Friday
Constructor called for Saturday
Constructor called for Sunday
hey how are you
Monday | Friday's ordinal = 4
Saturday is a holiday
Sunday is a holiday
weekday
true`;

const JAVAP_OUT = `final class Week extends java.lang.Enum<Week> implements Greeter {
  public static final Week Monday;
  public static final Week Tuesday;
  public static final Week Wednesday;
  public static final Week Thursday;
  public static final Week Friday;
  public static final Week Saturday;
  public static final Week Sunday;
  private final boolean working;
  private static final Week[] $VALUES;
  public static Week[] values();
  public static Week valueOf(java.lang.String);
  private Week(boolean);
  boolean isWorking();
  public void hello();
  private static Week[] $values();
  static {};
}`;

const DAYS: [string, boolean][] = [
  ["Monday", true],
  ["Tuesday", true],
  ["Wednesday", true],
  ["Thursday", true],
  ["Friday", true],
  ["Saturday", false],
  ["Sunday", false],
];

/** The Week class's seven static objects. `made` = how many exist so far. */
function WeekHeap({ made, hot = [], refTo, verdict }: { made: number; hot?: number[]; refTo?: number; verdict?: string }) {
  return (
    <Svg w={680} h={214} label={`Week class with ${made} of 7 constant objects created`}>
      <rect className="sv-zone" x={8} y={10} width={664} height={128} rx={10} />
      <T x={20} y={30} kind="lab" anchor="start">
        {made === 0 ? "WEEK CLASS · LOADING" : "WEEK CLASS · public static final FIELDS"}
      </T>
      {DAYS.map(([name, working], i) => {
        const x = 18 + i * 93;
        return i < made ? (
          <Box key={name} x={x} y={44} w={85} h={80} tone={hot.includes(i) ? "accent" : working ? "blue" : "green"} label={`#${i}`} sub={[name, working ? "working" : "holiday"]} />
        ) : (
          <Box key={name} x={x} y={44} w={85} h={80} dashed label={`#${i}`} sub={["not yet"]} mono={false} />
        );
      })}
      {refTo !== undefined && (
        <>
          <Box x={18} y={166} w={110} h={34} tone="accent" sub={["Week week"]} />
          <Arrow from={[73, 166]} to={[18 + refTo * 93 + 42, 126]} tone="accent" head="accent" />
        </>
      )}
      {verdict && (
        <T x={refTo !== undefined ? 400 : 340} y={188} kind="g">
          {verdict}
        </T>
      )}
    </Svg>
  );
}

function EnumsBody() {
  return (
    <>
      <Scenario
        title="An office calendar"
        cast={[
          ["Week", "the seven days, each knowing whether it's a working day"],
          ["Greeter", "anything that can say hello; every day can"],
          ["Main", "the calendar app: picks today, lists holidays, decides weekday or weekend"],
        ]}
      >
        <p>
          The office has exactly seven days, and Saturday and Sunday are holidays. Nobody should be able to invent an eighth
          day, or pass the string <code>"Funday"</code> where a day is expected. Each day also carries a fact about itself:
          is it a working day?
        </p>
      </Scenario>

      <p>
        An enum is a class with a fixed set of objects created for you, one per constant. Because it's a class, it can have
        fields, constructors, methods and interfaces. Why not <code>public static final String MONDAY = "Monday"</code>?
        Because then any string can sneak in where a day is expected. With an enum, the compiler accepts only the real
        constants: type safety.
      </p>

      <Code code={ENUM_CODE} hl="4-5,20" output={ENUM_OUT} />

      <p>
        <L line="4-5" /> list the seven constants; each <code>(true)</code> or <code>(false)</code> is an argument to the
        constructor on <L line={9} />. <L line={7} /> gives every day a field, <L line={3} /> makes every day a{" "}
        <code>Greeter</code>. Notice the output: all seven "Constructor called" lines come first, before{" "}
        <code>hey how are you</code>, even though <L line={20} /> only asks for Monday.
      </p>

      <h2>What an enum really is</h2>
      <p>
        Run <code>javap -p</code> on the compiled <code>Week.class</code> and the enum turns out to be an ordinary final class:
      </p>
      <Code id="javap" file="javap -p Week" code={JAVAP_OUT} hl="2-8,13" />
      <p>
        One <code>public static final Week</code> field per constant. A <code>private</code> constructor. A hidden{" "}
        <code>$VALUES</code> array behind <code>values()</code>. A <code>static {"{}"}</code> block that builds all seven objects
        when the class is first used. Here is that moment, step by step.
      </p>

      <Stepper code="enum-steps" after={<Code id="enum-steps" code={ENUM_CODE} output={ENUM_OUT} />}>
        <Step line={20} caption={<><code>Week.Monday</code> is the first time the program touches <code>Week</code>. The JVM loads the class and runs its static initialiser before handing anything back.</>}>
          <WeekHeap made={0} />
        </Step>
        <Step line="4,9-11" caption={<><code>Monday(true)</code> runs the constructor with <code>working = true</code>. It prints "Constructor called for Monday" and gets ordinal 0.</>}>
          <WeekHeap made={1} hot={[0]} />
        </Step>
        <Step line="4-5,9-11" caption={<>The other six follow in declaration order, each calling the constructor once. Saturday and Sunday get <code>false</code>. Seven objects, seven printed lines.</>}>
          <WeekHeap made={7} hot={[1, 2, 3, 4, 5, 6]} />
        </Step>
        <Step line="20-21" caption={<>Only now does <code>week</code> get its value: a reference to the Monday object. <code>hello()</code> prints "hey how are you".</>}>
          <WeekHeap made={7} hot={[0]} refTo={0} />
        </Step>
        <Step line="22,24-25" caption={<><code>valueOf("Monday")</code> and <code>values()</code> hand back the same seven objects. No constructor runs again. Friday sits at ordinal 4.</>}>
          <WeekHeap made={7} hot={[4, 5, 6]} refTo={0} verdict="no new objects" />
        </Step>
        <Step line={32} caption={<>There is exactly one Monday object, so <code>week == Week.Monday</code> compares two references to it: <code>true</code>.</>}>
          <WeekHeap made={7} hot={[0]} refTo={0} verdict="week == Week.Monday → true" />
        </Step>
      </Stepper>

      <h2>Rules to remember</h2>
      <Points>
        <li>
          Each constant is a <code>public static final</code> object of the enum's type, created exactly once, when the enum is
          first used.
        </li>
        <li>
          The constructor is <strong>always private</strong>. Writing no modifier doesn't make it package-private, and{" "}
          <code>public</code> or <code>protected</code> is a compile error. Nobody can create extra objects; that's why an enum
          makes a perfect Singleton.
        </li>
        <li>
          An enum can't <code>extends</code> anything, because it already extends <code>java.lang.Enum</code>. It can implement
          interfaces, and you can't subclass an enum.
        </li>
        <li>
          <code>values()</code> gives every constant in order, <code>ordinal()</code> gives the position starting at 0, and{" "}
          <code>valueOf("Monday")</code> turns a name into the constant.
        </li>
      </Points>

      <Compare>
        <Side kind="bad" title="A public constructor">
          <Code
            id="enum-pub"
            code={`enum Week {
    Monday(true), Saturday(false);
    private final boolean working;
    public Week(boolean working) { this.working = working; }
}`}
            hl="4"
            outputKind="compile"
            output={`Main.java:4: error: modifier public not allowed here`}
          />
        </Side>
        <Side kind="bad" title="An enum that extends a class">
          <Code
            id="enum-ext"
            code={`class Calendar { }
enum Week extends Calendar { Monday }`}
            hl="2"
            outputKind="compile"
            output={`Main.java:2: error: '{' expected`}
          />
        </Side>
      </Compare>

      <Callout kind="trap" title="Trap · valueOf with the wrong case">
        <p>
          <code>Week.valueOf("monday")</code> throws: the match is case-sensitive and exact.
        </p>
        <Code id="enum-vo" code={`Week day = Week.valueOf("monday");`} outputKind="runtime" output={`Exception in thread "main" java.lang.IllegalArgumentException: No enum constant Week.monday`} />
      </Callout>
      <Callout kind="trap" title="Trap · storing ordinal()">
        <p>
          Don't store <code>ordinal()</code> in a database: inserting a new constant shifts every number after it. Store{" "}
          <code>name()</code> instead.
        </p>
      </Callout>
      <Callout kind="modern" title="Common simplification">
        <p>
          A common mental model, <code>public static final Week Monday = new Week();</code>, is a good picture, but you can't
          actually write <code>new Week()</code>, even inside the enum. The compiler passes a hidden name and ordinal to{" "}
          <code>Enum</code>'s constructor (that's why <code>javap</code> shows only <code>Week(boolean)</code>: the extra two
          parameters are synthetic). For enum-keyed data, prefer <code>EnumMap</code> and <code>EnumSet</code>, which are faster
          than <code>HashMap</code> and <code>HashSet</code>.
        </p>
      </Callout>

      <Recap
        items={[
          <>An enum is a final class with one <code>public static final</code> object per constant.</>,
          <>All constants are built once, together, the first time the enum is used.</>,
          <>The constructor is always private; an enum can implement interfaces but never extend a class.</>,
          <>Compare with <code>==</code>; persist <code>name()</code>, not <code>ordinal()</code>; <code>valueOf</code> is case-sensitive.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Modern Java · Lesson 1 · Records & sealed classes                   */
/* ------------------------------------------------------------------ */

const REC_CODE = `import java.util.*;

record User(String name, int age, List<String> roles) {
    User {                                         // compact constructor: validate and normalise
        if (age < 0) throw new IllegalArgumentException("Age cannot be negative");
        roles = List.copyOf(roles);                // defensive copy: immutable for real
    }
    boolean isAdult() { return age >= 18; }        // records can have methods
}

public class Main {
    public static void main(String[] args) {
        List<String> roles = new ArrayList<>(List.of("admin"));
        User a = new User("Kunal", 25, roles);
        User b = new User("Kunal", 25, List.of("admin"));

        System.out.println(a);
        System.out.println(a.name() + " " + a.isAdult());
        System.out.println(a.equals(b) + " " + (a.hashCode() == b.hashCode()));

        roles.add("hacker");                       // changing the original list...
        System.out.println(a.roles());             // ...doesn't affect the record
        try {
            new User("X", -1, List.of());
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage());
        }
    }
}`;

const SHAPE_CODE = `sealed interface Shape permits Circle, Square, Rectangle {}
record Circle(double r) implements Shape {}                 // records are final
record Square(double side) implements Shape {}
final class Rectangle implements Shape {
    final double w, h;
    Rectangle(double w, double h) { this.w = w; this.h = h; }
}

public class Main {
    static double area(Shape s) {
        return switch (s) {                       // pattern switch
            case Circle c    -> Math.PI * c.r() * c.r();
            case Square sq   -> sq.side() * sq.side();
            case Rectangle r -> r.w * r.h;
            // no default needed: the compiler knows these are ALL the shapes
        };
    }
    public static void main(String[] args) {
        System.out.printf("%.2f %.2f %.2f%n", area(new Circle(1)), area(new Square(3)), area(new Rectangle(2, 5)));
    }
}`;

type ShapeName = "Circle" | "Square" | "Rectangle";
/** The sealed Shape family. `hit` = the case that matches; `tri` = what happens to an outsider. */
function ShapeTree({ hit, tri = "blocked", verdict, bad }: { hit?: ShapeName; tri?: "blocked" | "added"; verdict: string; bad?: boolean }) {
  const kids: [ShapeName, number, number, string, string, number][] = [
    ["Circle", 10, 150, "record Circle", "Math.PI·r·r", 2],
    ["Square", 175, 150, "record Square", "side·side", 3],
    ["Rectangle", 340, 170, "final Rectangle", "w·h", 4],
  ];
  return (
    <Svg w={640} h={196} label="Sealed Shape with three permitted subtypes">
      <Box x={230} y={12} w={180} h={40} tone="accent" title="sealed Shape" line={1} code="shape-steps" />
      {kids.map(([name, x, w, t, f, ln]) => (
        <g key={name}>
          <Box x={x} y={100} w={w} h={56} tone={hit === name ? "green" : "blue"} sub={[t, f]} line={ln} code="shape-steps" />
          <Arrow from={[x + w / 2, 100]} to={[300 + (x - 175) / 10, 54]} head="tri" />
        </g>
      ))}
      <Box x={525} y={100} w={105} h={56} tone={tri === "added" ? "amber" : "red"} dashed sub={["Triangle", tri === "added" ? "in permits" : "not permitted"]} />
      <Arrow from={[577, 100]} to={[360, 54]} tone="red" head={tri === "added" ? "tri" : "red"} dashed />
      <T x={320} y={184} kind={bad ? "r" : "g"}>
        {verdict}
      </T>
    </Svg>
  );
}

function RecordsSealedBody() {
  return (
    <>
      <h2>Records: data classes in one line</h2>
      <Scenario
        title="A sign-up service"
        cast={[
          ["User", "an account: name, age and the roles it was granted"],
          ["Main", "the sign-up code: creates users, compares them, rejects bad input"],
        ]}
      >
        <p>
          The service creates accounts and must never let a user's roles change behind its back. Two accounts with the same
          details should count as equal, and a negative age should be refused at the door.
        </p>
      </Scenario>
      <p>
        <code>record User(String name, int age) {"{}"}</code> gives you private final fields, a constructor, accessors{" "}
        <code>name()</code> and <code>age()</code> (not <code>getName()</code>), and correct <code>equals</code>,{" "}
        <code>hashCode</code> and <code>toString</code>. That's everything the{" "}
        <a href="#/oop-java/object-class">Object Class</a> lesson asked you to write by hand.
      </p>

      <Figure caption={<>One header line, and the compiler writes the rest. Hover a generated member to see where the code uses it.</>}>
        <Svg w={660} h={214} label="Members the compiler generates for record User">
          <Box x={130} y={10} w={400} h={40} tone="accent" sub={["record User(String name, int age, List<String> roles)"]} line={3} />
          <Box x={10} y={88} w={200} h={50} tone="blue" label="FIELDS" sub={["private final × 3"]} line={3} />
          <Box x={230} y={88} w={200} h={50} tone="blue" label="CONSTRUCTOR" sub={["+ your compact body"]} line="4-7,14-15" />
          <Box x={450} y={88} w={200} h={50} tone="blue" label="ACCESSORS" sub={["name() age() roles()"]} line="18,22" />
          <Box x={120} y={156} w={200} h={50} tone="green" label="toString" sub={["User[name=Kunal, ...]"]} line={17} />
          <Box x={340} y={156} w={200} h={50} tone="green" label="equals + hashCode" sub={["compare all components"]} line={19} />
          <Arrow from={[260, 50]} to={[110, 86]} />
          <Arrow from={[330, 50]} to={[330, 86]} />
          <Arrow from={[400, 50]} to={[550, 86]} />
        </Svg>
      </Figure>

      <Code
        id="rec"
        code={REC_CODE}
        hl="4-7"
        output={`User[name=Kunal, age=25, roles=[admin]]
Kunal true
true true
[admin]
Age cannot be negative`}
      />
      <p>
        The compact constructor on <L code="rec" line="4-7" /> has no parameter list: it runs before the fields are assigned,
        so it can validate (<L code="rec" line={5} />) and replace a parameter (<L code="rec" line={6} />). <L code="rec" line={19} />{" "}
        prints <code>true true</code> although <code>a</code> and <code>b</code> are different objects with different list
        instances: generated <code>equals</code> compares components. <L code="rec" line="21-22" /> mutates the caller's list,
        and the record still says <code>[admin]</code>, because it holds its own copy.
      </p>

      <Points>
        <li>
          A record is implicitly <code>final</code> and already extends <code>java.lang.Record</code>, so it can't extend
          anything. It can implement interfaces.
        </li>
        <li>No extra instance fields beyond the components. Static fields and methods are fine.</li>
        <li>
          Immutability is <strong>shallow</strong>: a <code>List</code> component can still be mutated unless you copy it in the
          compact constructor, as on <L code="rec" line={6} />. See "A record holding a list" in the <a href="#/oop-java/traps">interview traps</a>.
        </li>
        <li>Use records for DTOs, API responses, map keys and value objects; not for entities whose state changes.</li>
      </Points>

      <h2>Sealed classes: a closed family</h2>
      <Scenario
        title="A drawing app's area tool"
        cast={[
          ["Shape", "anything the app can draw; the family is closed"],
          ["Circle", "a circle of radius r"],
          ["Square", "a square of a given side"],
          ["Rectangle", "a w by h rectangle, written as a plain final class"],
          ["Main", "the area tool: one switch that must handle every shape"],
        ]}
      >
        <p>
          The app supports exactly three shapes. The area tool is one <code>switch</code>. When the team adds a fourth shape,
          they want the compiler to point at every switch that forgot it, instead of finding out from a user.
        </p>
      </Scenario>
      <p>
        <code>sealed</code> lists exactly which classes may extend a class or interface. Each permitted subclass must say how
        it continues: <code>final</code> (no further children), <code>sealed</code> (its own closed list) or{" "}
        <code>non-sealed</code> (open again). Records are implicitly <code>final</code>, so <code>Circle</code> and{" "}
        <code>Square</code> qualify as they are.
      </p>

      <Stepper code="shape-steps" after={<Code id="shape-steps" code={SHAPE_CODE} hl="1,11" output={`3.14 9.00 10.00`} />}>
        <Step line={1} caption={<><code>permits</code> closes the family: Circle, Square, Rectangle and nobody else. Each is final (<L code="shape-steps" line="2-4" />).</>}>
          <ShapeTree verdict="the compiler knows every Shape" />
        </Step>
        <Step line="11-12,19" caption={<><code>area(new Circle(1))</code>: the switch tests the patterns top to bottom. <code>case Circle c</code> matches and binds <code>c</code>.</>}>
          <ShapeTree hit="Circle" verdict="π · 1 · 1 = 3.14" />
        </Step>
        <Step line="13,19" caption={<><code>area(new Square(3))</code> matches <code>case Square sq</code>.</>}>
          <ShapeTree hit="Square" verdict="3 · 3 = 9.00" />
        </Step>
        <Step line="14,19" caption={<><code>area(new Rectangle(2, 5))</code> matches <code>case Rectangle r</code>. A plain class works in a pattern just like a record.</>}>
          <ShapeTree hit="Rectangle" verdict="2 · 5 = 10.00" />
        </Step>
        <Step line="15-16" caption={<>No <code>default</code>. The compiler checked that three cases cover all three permitted types, so the switch is <strong>exhaustive</strong>.</>}>
          <ShapeTree verdict="3 cases = 3 permitted types ✓" />
        </Step>
        <Step line={1} caption={<>Now add <code>Triangle</code> to <code>permits</code>. The same switch stops compiling until it gets a <code>case Triangle</code>. That's the point.</>}>
          <ShapeTree tri="added" bad verdict="error: the switch expression does not cover all possible input values" />
        </Step>
      </Stepper>

      <Compare>
        <Side kind="bad" title="Triangle added, switch not updated">
          <Code
            id="shape-tri"
            code={`sealed interface Shape permits Circle, Square, Rectangle, Triangle {}
record Circle(double r) implements Shape {}
record Square(double side) implements Shape {}
record Rectangle(double w, double h) implements Shape {}
record Triangle(double base, double height) implements Shape {}

public class Main {
    static double area(Shape s) {
        return switch (s) {
            case Circle c    -> Math.PI * c.r() * c.r();
            case Square sq   -> sq.side() * sq.side();
            case Rectangle r -> r.w() * r.h();
        };
    }
}`}
            hl="1,9"
            outputKind="compile"
            output={`Main.java:9: error: the switch expression does not cover all possible input values`}
          />
        </Side>
        <Side kind="bad" title="Triangle not in permits">
          <Code
            id="shape-np"
            code={`sealed interface Shape permits Circle, Square {}
record Circle(double r) implements Shape {}
record Square(double side) implements Shape {}
record Triangle(double base, double height) implements Shape {}   // not in permits`}
            hl="4"
            outputKind="compile"
            output={`Main.java:4: error: class is not allowed to extend sealed class: Shape (as it is not listed in its 'permits' clause)`}
          />
        </Side>
      </Compare>

      <Callout kind="tip" title="Why sealed matters">
        <p>
          Polymorphism (OOP 3) lets you add new types without touching old code. Sealed hierarchies are the opposite trade-off:
          the set of types is fixed, so the compiler can check that a <code>switch</code> covers every case. Add a{" "}
          <code>Triangle</code> to <code>permits</code> and every non-exhaustive switch stops compiling, which is exactly what
          you want.
        </p>
      </Callout>

      <Recap
        items={[
          <>A record = private final fields, canonical constructor, accessors, <code>equals</code>/<code>hashCode</code>/<code>toString</code>, for free.</>,
          <>Validate and defensively copy in the compact constructor; record immutability is only shallow.</>,
          <><code>sealed ... permits</code> fixes the subtypes; each must be <code>final</code>, <code>sealed</code> or <code>non-sealed</code>.</>,
          <>A switch over a sealed type needs no <code>default</code>, and breaks loudly when a new subtype appears.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Modern Java · Lesson 2 · Immutability & design habits               */
/* ------------------------------------------------------------------ */

const EMP_CODE = `import java.util.*;

final class Employee {
    private final String name;
    private final int age;
    private final List<String> skills;

    Employee(String name, int age, List<String> skills) {
        this.name = name;
        this.age = age;
        this.skills = List.copyOf(skills);        // copy in (and it's unmodifiable)
    }
    String name() { return name; }
    List<String> skills() { return skills; }      // safe: List.copyOf can't be modified
    Employee withAge(int newAge) { return new Employee(name, newAge, skills); }
    @Override public String toString() { return name + "(" + age + ") " + skills; }
}

public class Main {
    public static void main(String[] args) {
        List<String> s = new ArrayList<>(List.of("Java"));
        Employee e = new Employee("Kunal", 25, s);
        s.add("Hacking");                          // doesn't leak in
        Employee older = e.withAge(26);
        System.out.println(e + " | " + older);
        try {
            e.skills().add("Go");
        } catch (UnsupportedOperationException ex) {
            System.out.println("skills can't be modified from outside");
        }
    }
}`;

const EMP_OUT = `Kunal(25) [Java] | Kunal(26) [Java]
skills can't be modified from outside`;

/** Memory for the Employee example. stage 1..5 follows the stepper. */
function EmpMem({ stage }: { stage: number }) {
  const sList = stage >= 3 ? "[Java, Hacking]" : "[Java]";
  return (
    <Svg w={660} h={214} label="Caller list, Employee objects and their skills list">
      <Box x={10} y={20} w={80} h={34} tone="accent" sub={["s"]} />
      <Box x={370} y={14} w={280} h={46} tone={stage === 3 ? "amber" : "plain"} label="ArrayList · CALLER'S" sub={[sList]} />
      <Arrow from={[90, 37]} to={[368, 37]} />
      {stage >= 2 && (
        <>
          <Box x={10} y={88} w={80} h={34} tone="accent" sub={["e"]} />
          <Box x={120} y={80} w={210} h={50} tone="blue" label="Employee" sub={["Kunal, 25, skills ●"]} line="8-12" code="emp-steps" />
          <Arrow from={[90, 105]} to={[118, 105]} />
          <Box x={370} y={96} w={280} h={46} tone={stage === 5 ? "red" : "green"} label="UNMODIFIABLE · EMPLOYEE'S" sub={[stage === 5 ? "add(\"Go\") → refused" : "[Java]"]} line={11} code="emp-steps" />
          <Arrow from={[330, 110]} to={[368, 116]} tone="green" head="green" />
        </>
      )}
      {stage >= 4 && (
        <>
          <Box x={10} y={164} w={80} h={34} tone="accent" sub={["older"]} />
          <Box x={120} y={156} w={210} h={50} tone="blue" label="Employee" sub={["Kunal, 26, skills ●"]} line={15} code="emp-steps" />
          <Arrow from={[90, 181]} to={[118, 181]} />
          <Arrow from={[330, 176]} to={[400, 144]} tone="green" head="green" label="same list" labelAt={[400, 178]} />
        </>
      )}
    </Svg>
  );
}

function DesignBody() {
  return (
    <>
      <Scenario
        title="An HR system's employee records"
        cast={[
          ["Employee", "an immutable employee record: name, age, skills"],
          ["Main", "HR code that builds a record, keeps editing its own skills list, and ages an employee by a year"],
        ]}
      >
        <p>
          HR builds an employee from a skills list it keeps using afterwards. Later it adds "Hacking" to that list and tries to
          sneak "Go" in through the getter. Neither should touch the stored record. A birthday doesn't edit the record either:
          it produces a new one.
        </p>
      </Scenario>
      <p>
        This is what interviewers at product companies actually check once you know the syntax: can you design classes that
        are hard to misuse?
      </p>

      <h2>Recipe for an immutable class</h2>
      <Points>
        <li>Make the class <code>final</code> (<L code="emp" line={3} />), so no subclass can add mutable behaviour.</li>
        <li>Make every field <code>private final</code> (<L code="emp" line="4-6" />), and set them all in the constructor.</li>
        <li>
          Provide no setters. A "change" returns a <strong>new</strong> object (<code>withAge(26)</code>, <L code="emp" line={15} />),
          as <code>String</code> and <code>LocalDate</code> do.
        </li>
        <li>
          Defensively copy mutable inputs on the way in (<L code="emp" line={11} />), and never hand out a mutable field on the
          way out (<L code="emp" line={14} />).
        </li>
      </Points>
      <Code id="emp" code={EMP_CODE} hl="11" output={EMP_OUT} />

      <h2>Watch the copy protect the object</h2>
      <Stepper code="emp-steps" after={<Code id="emp-steps" code={EMP_CODE} output={EMP_OUT} />}>
        <Step line={21} caption={<>The caller builds its own mutable <code>ArrayList</code> holding "Java".</>}>
          <EmpMem stage={1} />
        </Step>
        <Step line="11,22" caption={<>The constructor doesn't keep the caller's list. <code>List.copyOf</code> makes a <strong>separate, unmodifiable</strong> list. Two lists now exist.</>}>
          <EmpMem stage={2} />
        </Step>
        <Step line={23} caption={<>The caller adds "Hacking" to its own list. The employee's copy is a different object, so it still says <code>[Java]</code>.</>}>
          <EmpMem stage={3} />
        </Step>
        <Step line="15,24" caption={<><code>withAge(26)</code> builds a new Employee. Its <code>List.copyOf</code> gets an already-unmodifiable list and returns that same list, so both employees share it. Safe, since nobody can change it.</>}>
          <EmpMem stage={4} />
        </Step>
        <Step line="14,27" caption={<>The getter hands out the unmodifiable list. <code>add("Go")</code> throws <code>UnsupportedOperationException</code>, caught on <L code="emp-steps" line="28-29" />.</>}>
          <EmpMem stage={5} />
        </Step>
      </Stepper>

      <Compare>
        <Side kind="bad" title="Without the copy">
          <Code
            id="emp-bad"
            code={`import java.util.*;

final class Employee {
    private final List<String> skills;
    Employee(List<String> skills) { this.skills = skills; }   // keeps the caller's list
    List<String> skills() { return skills; }
}

public class Main {
    public static void main(String[] args) {
        List<String> s = new ArrayList<>(List.of("Java"));
        Employee e = new Employee(s);
        s.add("Hacking");
        e.skills().add("Go");
        System.out.println(e.skills());
    }
}`}
            hl="5"
            output={`[Java, Hacking, Go]`}
          />
          <p>
            <code>final</code> only stops the field from pointing elsewhere. The list it points at is the caller's, so both
            leaks get in.
          </p>
        </Side>
        <Side kind="good" title="With List.copyOf">
          <Code id="emp-good" code={`this.skills = List.copyOf(skills);`} hl="1" />
          <p>
            One line closes both holes: the caller's later edits can't reach the copy, and the copy itself rejects{" "}
            <code>add</code>. The record <code>User</code> in the <a href="#/oop-java/records-sealed">previous lesson</a> does the
            same in its compact constructor.
          </p>
        </Side>
      </Compare>

      <p>
        Why bother: immutable objects can be shared between threads without locks, are safe as <code>HashMap</code> keys, and
        can never be in a half-updated state.
      </p>

      <h2>SOLID in one table</h2>
      <Table
        head={["Principle", "Means", "Violation you'd spot in an interview"]}
        rows={[
          [<><strong>S</strong>ingle responsibility</>, "One reason to change per class", <>A <code>User</code> class that also sends email and writes to the database</>],
          [<><strong>O</strong>pen/closed</>, "Add behaviour by adding classes, not editing old ones", <>An <code>if/else</code> chain on payment type that grows every month</>],
          [<><strong>L</strong>iskov substitution</>, "A child must work anywhere its parent does", <><code>Penguin.fly()</code> throws; <code>Square extends Rectangle</code> breaks <code>setWidth</code></>],
          [<><strong>I</strong>nterface segregation</>, "Small, focused interfaces", <>A <code>Printer</code> interface that forces <code>fax()</code> on a basic printer</>],
          [<><strong>D</strong>ependency inversion</>, "Depend on interfaces; receive dependencies from outside", <><code>new MySQLDatabase()</code> hard-coded inside a service class</>],
        ]}
      />

      <h2>Seven habits</h2>
      <Points>
        <li>Keep fields private.</li>
        <li>
          Let the object enforce its own rules: <code>account.withdraw(500)</code>, never <code>account.balance = -500</code>.
        </li>
        <li>Prefer immutability; add setters only when something truly must change.</li>
        <li>Keep classes focused. A "User + Payment + Email + DB" class is a god object.</li>
        <li>
          Program to interfaces: <code>{"List<String> names = new ArrayList<>();"}</code>
        </li>
        <li>Prefer composition to deep hierarchies. If a hierarchy is more than about three levels deep, reconsider it.</li>
        <li>
          Aim for <strong>high cohesion</strong> (a class's parts belong together) and <strong>low coupling</strong> (classes
          depend on each other as little as possible).
        </li>
      </Points>

      <h2>Patterns you've already met</h2>
      <Table
        head={["Pattern", "Where it appeared in this course"]}
        rows={[
          ["Singleton", "OOP 2 · Singleton (holder idiom, enum)"],
          ["Strategy", <>Comparators and the <code>Operation</code> lambdas (OOP 6); NiceCar's swappable engine (OOP 5)</>],
          ["Template method", <>Abstract <code>Parent</code> with <code>career()</code> left for children (OOP 5)</>],
          ["Iterator", <>Every <code>for (T x : collection)</code> (OOP 7)</>],
          ["Factory", <><code>List.of(...)</code>, <code>Integer.valueOf(...)</code>, <code>getInstance()</code></>],
        ]}
      />

      <Recap
        items={[
          <>Immutable = <code>final</code> class, <code>private final</code> fields, no setters, "changes" return new objects.</>,
          <><code>final</code> on a field freezes the reference, not the object. Copy mutable inputs in, never hand them out.</>,
          <><code>List.copyOf</code> does both jobs at once: a private copy that also rejects modification.</>,
          <>SOLID, cohesion and coupling are what design interviews probe once syntax is settled.</>,
        ]}
      />
    </>
  );
}

const MODERN = "Modern Java";
const OOP7 = "OOP 7 · Collections & Enums";

export const COLLECTIONS: Lesson[] = [
  {
    id: "collections",
    title: "Collections & Vector",
    module: OOP7,
    heading: "The Collections Framework, and ArrayList vs Vector",
    lede: "The Collections Framework is OOP applied at scale: a few interfaces, many classes implementing them, and code written against the interface.",
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: CollectionsBody,
  },
  {
    id: "enums",
    title: "Enums",
    module: OOP7,
    heading: "Enums are classes",
    lede: "An enum is a class with a fixed set of objects created for you, one per constant. Because it's a class, it can have fields, constructors, methods and interfaces.",
    meta: (
      <>
        <span>
          <b>Also in:</b> Notion "Enum Classes in Java"
        </span>
        <span>
          <b>Level:</b> Intermediate
        </span>
      </>
    ),
    Body: EnumsBody,
  },
  {
    id: "records-sealed",
    title: "Records & Sealed Classes",
    module: MODERN,
    heading: "Records and sealed classes",
    lede: "Two features from Java 16–17 that older Java courses predate. Both now come up in interviews for Java roles.",
    meta: (
      <>
        <span>
          <b>Source:</b> Notion "Records in Java", "Sealed Classes in Java"
        </span>
        <span>
          <b>Needs:</b> Java 16+ (records), Java 17+ (sealed), Java 21 (pattern switch)
        </span>
        <span>
          <b>Level:</b> Intermediate
        </span>
      </>
    ),
    Body: RecordsSealedBody,
  },
  {
    id: "design",
    title: "Immutability & Design Habits",
    module: MODERN,
    heading: "Immutability, SOLID and design habits",
    lede: "What interviewers at product companies actually check once you know the syntax: can you design classes that are hard to misuse?",
    meta: (
      <>
        <span>
          <b>Source:</b> Notion "Immutable Objects &amp; Design Habits", GFG interview list, senior interview research
        </span>
        <span>
          <b>Level:</b> Advanced
        </span>
      </>
    ),
    Body: DesignBody,
  },
];
