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
/* Shared drawing helper: a row of array cells                         */
/* ------------------------------------------------------------------ */

// Cells before `used` are live (tone), the rest are spare capacity (plain, faded text).
function Cells({
  x,
  y,
  vals,
  used,
  hi,
  tone = "blue",
  w = 50,
  idx = true,
}: {
  x: number;
  y: number;
  vals: ReactNode[];
  used: number;
  hi?: number[];
  tone?: Tone;
  w?: number;
  idx?: boolean;
}) {
  return (
    <g>
      {vals.map((v, i) => (
        <g key={i}>
          <rect className={`sv-${hi?.includes(i) ? "accent" : i < used ? tone : "plain"}`} x={x + i * w} y={y} width={w} height={40} rx={4} />
          <T x={x + i * w + w / 2} y={y + 25} kind={i < used ? "tm" : "sm"}>
            {v}
          </T>
          {idx && (
            <T x={x + i * w + w / 2} y={y + 56} kind="lab">
              {i}
            </T>
          )}
        </g>
      ))}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 1 · Generics, built from a custom ArrayList                  */
/* ------------------------------------------------------------------ */

const GROW_CODE = `import java.util.Arrays;

class CustomArrayList {
    private int[] data = new int[2];     // private: only the methods can touch it
    private int size = 0;                // also the index of the next free slot

    void add(int num) {
        if (size == data.length) {       // full: double and copy
            data = Arrays.copyOf(data, data.length * 2);
            System.out.println("resized to " + data.length);
        }
        data[size++] = num;
    }
    int remove() { return data[--size]; }
    int get(int i) { return data[i]; }
    int size() { return size; }
}

public class Main {
    public static void main(String[] args) {
        CustomArrayList marks = new CustomArrayList();
        for (int i = 1; i <= 5; i++) marks.add(i * 10);
        System.out.println(marks.get(4) + " size=" + marks.size());
        System.out.println(marks.remove() + " size=" + marks.size());
    }
}`;

const GEN_CODE = `import java.util.Arrays;

class CustomGenArrayList<T> {
    private Object[] data = new Object[2];     // can't write new T[2]
    private int size = 0;

    void add(T item) {
        if (size == data.length) data = Arrays.copyOf(data, size * 2);
        data[size++] = item;
    }
    @SuppressWarnings("unchecked")
    T get(int i) { return (T) data[i]; }       // the cast is safe: only T ever goes in

    T remove() {
        @SuppressWarnings("unchecked") T item = (T) data[--size];
        data[size] = null;                     // let the GC collect it (easy to forget)
        return item;
    }
}

public class Main {
    public static void main(String[] args) {
        CustomGenArrayList<String> names = new CustomGenArrayList<>();
        names.add("Kunal");
        names.add("Rahul");
        names.add("Arpit");
        String first = names.get(0);           // no cast needed by the caller
        System.out.println(first + " " + names.remove());
        // names.add(42);                      // compile error: type safety
    }
}`;

const ERASURE_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<String> a = new ArrayList<>();
        List<Integer> b = new ArrayList<>();
        System.out.println(a.getClass() == b.getClass());   // erased: same runtime class
    }
}`;

const FIRST_CODE = `import java.util.*;

public class Main {
    static <T> T first(List<T> xs) {        // <T> before the return type: this method's own type parameter
        return xs.get(0);
    }

    public static void main(String[] args) {
        List<String> names = List.of("Kunal", "Rahul");
        List<Integer> marks = List.of(70, 85);
        String n = first(names);            // T is inferred as String
        int m = first(marks);               // T is inferred as Integer
        System.out.println(n + " " + m);
        // int bad = first(names);          // compile error: String cannot be converted to int
    }
}`;

const BOUND_CODE = `import java.util.*;

class Stats<T extends Number> {                  // T must be Number or a subclass
    private final List<T> values = new ArrayList<>();
    void add(T v) { values.add(v); }
    double sum() {
        double s = 0;
        for (T v : values) s += v.doubleValue();  // allowed because T is a Number
        return s;
    }
}

public class Main {
    public static void main(String[] args) {
        Stats<Integer> st = new Stats<>();
        st.add(4); st.add(5);
        System.out.println(st.sum());
        // new Stats<String>();                  // compile error: String isn't a Number
    }
}`;

const INV_CODE = `import java.util.*;

public class Main {
    public static void main(String[] args) {
        List<Integer> marks = new ArrayList<>(List.of(70, 85));
        List<Number> nums = marks;          // not allowed
        nums.add(2.5);                      // ...because this would put a Double into marks
    }
}`;

const ARR_CODE = `public class Main {
    public static void main(String[] args) {
        Integer[] marks = {70, 85};
        Number[] nums = marks;              // compiles: arrays are covariant
        nums[0] = 2.5;                      // a Double into an Integer[]
        System.out.println("never printed");
    }
}`;

const STRICT_CODE = `import java.util.*;

public class Main {
    static double total(List<Number> nums) {        // no wildcard
        double s = 0;
        for (Number n : nums) s += n.doubleValue();
        return s;
    }
    public static void main(String[] args) {
        System.out.println(total(List.of(1, 2.5, 3L)));   // compiles: Java builds a List<Number> here
        List<Integer> marks = List.of(70, 85, 90);
        System.out.println(total(marks));                 // an existing List<Integer>
    }
}`;

const WILD_CODE = `import java.util.*;

public class Main {
    static double total(List<? extends Number> nums) {   // reads Numbers out: producer
        double s = 0;
        for (Number n : nums) s += n.doubleValue();
        // nums.add(1);                                  // compile error: can't write
        return s;
    }
    static void fill(List<? super Integer> out) {        // writes Integers in: consumer
        out.add(1); out.add(2);
    }

    public static void main(String[] args) {
        List<Integer> marks = List.of(70, 85, 90);
        List<Double> prices = List.of(9.5, 0.5);
        System.out.println(total(marks) + " " + total(prices));

        List<Number> sink = new ArrayList<>();
        List<Object> bag = new ArrayList<>();
        fill(sink);
        fill(bag);
        System.out.println(sink + " " + bag);
    }
}`;

// One frame of the growing list: the int[] with its capacity, size, and what was printed.
function Grow({
  vals,
  size,
  hi,
  old,
  note,
  printed,
}: {
  vals: number[];
  size: number;
  hi?: number[];
  old?: number[];
  note: string;
  printed?: string;
}) {
  const cap = vals.length;
  return (
    <Svg w={640} h={old ? 210 : 150} label="The data array of the custom ArrayList">
      {old && (
        <>
          <T x={20} y={22} kind="lab" anchor="start">
            OLD ARRAY · FULL, LEFT FOR THE GC
          </T>
          <Cells x={20} y={32} vals={old} used={old.length} tone="red" idx={false} />
          <Arrow from={[70, 76]} to={[70, 102]} tone="accent" head="accent" label="Arrays.copyOf" labelAt={[150, 94]} />
        </>
      )}
      <g transform={old ? "translate(0 72)" : undefined}>
        <T x={20} y={22} kind="lab" anchor="start">
          {`DATA · CAPACITY ${cap} · SIZE ${size}`}
        </T>
        <Cells x={20} y={32} vals={vals} used={size} hi={hi} />
        <T x={20 + cap * 50 + 16} y={57} kind="s" anchor="start">
          {note}
        </T>
        {printed && (
          <T x={20} y={118} kind="g" anchor="start">
            {`prints: ${printed}`}
          </T>
        )}
      </g>
    </Svg>
  );
}

function GenericsBody() {
  return (
    <>
      <Scenario
        title="A class register that never runs out of rows"
        cast={[
          ["CustomArrayList", "a register for test marks: an int[] that doubles when it fills up"],
          ["CustomGenArrayList<T>", "the same register for anything: marks, names, students"],
          ["Stats<T extends Number>", "a class-average calculator that only accepts numbers"],
        ]}
      >
        <p>
          A teacher keeps marks in a register with a fixed number of rows. When it fills up she copies everything into a
          register twice the size and carries on. Then she wants a second register for names, and a plain{" "}
          <code>int</code> register can't hold them. Generics let one register design hold any type, while the compiler
          still stops her writing a mark in the names register.
        </p>
      </Scenario>

      <h2>Step 1: an ArrayList that grows</h2>
      <p>
        An ArrayList is an ordinary array with encapsulation around it. When the array fills up, it creates a bigger one
        (here it doubles) and copies everything across. Copying is occasional, so adding is constant time on average
        (amortised O(1)). Step through the five <code>add</code> calls and watch the array.
      </p>

      <Stepper after={<Code code={GROW_CODE} hl="8-9" output={`resized to 4\nresized to 8\n50 size=5\n50 size=4`} />}>
        <Step line="4-5,21" caption={<><code>new CustomArrayList()</code> starts with room for 2 ints. <code>size</code> is 0: nothing is stored yet, and it is also the next free slot.</>}>
          <Grow vals={[0, 0]} size={0} note="int slots start at 0" />
        </Step>
        <Step line="12,22" caption={<><code>add(10)</code>: there is room, so <code>data[size++] = 10</code> writes slot 0 and moves size to 1.</>}>
          <Grow vals={[10, 0]} size={1} hi={[0]} note="size → 1" />
        </Step>
        <Step line="12,22" caption={<><code>add(20)</code> fills slot 1. Now <code>size == data.length</code>: the array is full.</>}>
          <Grow vals={[10, 20]} size={2} hi={[1]} note="full" />
        </Step>
        <Step line="8-10,22" caption={<><code>add(30)</code> finds the array full. <code>Arrays.copyOf</code> makes a new array of length 4 and copies 10 and 20 into it. <code>data</code> now points to the new one.</>}>
          <Grow old={[10, 20]} vals={[10, 20, 0, 0]} size={2} note="capacity 2 → 4" printed="resized to 4" />
        </Step>
        <Step line="12,22" caption={<>Only now is 30 written, into slot 2. The resize happened once; the next add is cheap again.</>}>
          <Grow vals={[10, 20, 30, 0]} size={3} hi={[2]} note="size → 3" />
        </Step>
        <Step line="12,22" caption={<><code>add(40)</code> fills slot 3. Full again.</>}>
          <Grow vals={[10, 20, 30, 40]} size={4} hi={[3]} note="full" />
        </Step>
        <Step line="8-12,22" caption={<><code>add(50)</code>: copy into a length-8 array, print, then write 50 into slot 4. Five adds cost only two copies.</>}>
          <Grow old={[10, 20, 30, 40]} vals={[10, 20, 30, 40, 50, 0, 0, 0]} size={5} hi={[4]} note="4 → 8" printed="resized to 8" />
        </Step>
        <Step line="15-16,23" caption={<><code>get(4)</code> reads slot 4 directly, O(1). <code>size()</code> is 5, not the capacity 8.</>}>
          <Grow vals={[10, 20, 30, 40, 50, 0, 0, 0]} size={5} hi={[4]} note="get(4) = 50" printed="50 size=5" />
        </Step>
        <Step line="14,24" caption={<><code>remove()</code> does <code>--size</code> first, then returns <code>data[4]</code>. The 50 is still in the array, but it is past <code>size</code>, so the list treats the slot as free.</>}>
          <Grow vals={[10, 20, 30, 40, 50, 0, 0, 0]} size={4} note="slot 4 is free again" printed="50 size=4" />
        </Step>
      </Stepper>

      <p>
        The fields on <L line="4-5" /> are <code>private</code>, so nobody outside can break the rule that{" "}
        <code>size</code> counts the live slots. <L line={8} /> is the only place the array is replaced. The order on{" "}
        <L line={24} /> matters: Java evaluates <code>+</code> left to right, so <code>remove()</code> runs before{" "}
        <code>size()</code> and the line prints the new size, 4.
      </p>

      <h2>Step 2: make it generic</h2>
      <p>
        This register only stores <code>int</code>. To store Strings, Students or anything else, pass the type in as a
        parameter: <code>{"CustomGenArrayList<T>"}</code>. Generics are also called "parameterised types".
      </p>

      <Figure
        caption={
          <>
            The type parameter only exists for the compiler. It checks every <code>add</code> against <code>String</code>{" "}
            and inserts the cast in <code>get</code>. At runtime the list is just an <code>Object[]</code>. This is the state
            after <L line="24-28" code="gen">lines 24-28</L>: three adds grew it to 4 slots, and <code>remove()</code> nulled
            slot 2.
          </>
        }
      >
        <Svg w={660} h={200} label="Compile-time view versus runtime view of the generic list">
          <T x={150} y={20} kind="lab">
            COMPILE TIME · T = String
          </T>
          <Box x={20} y={32} w={260} h={50} tone="accent" title={"CustomGenArrayList<String>"} code="gen" line={23} />
          <Box x={20} y={96} w={125} h={60} tone="green" label="ALLOWED" sub={['add("Kunal")']} code="gen" line="24-26" />
          <Box x={155} y={96} w={125} h={60} tone="red" label="COMPILE ERROR" sub={["add(42)"]} code="gen" line={29} />
          <Arrow from={[282, 57]} to={[350, 57]} tone="accent" head="accent" label="erased" />
          <T x={500} y={20} kind="lab">
            RUNTIME · ONLY Object[] REMAINS
          </T>
          <Box x={355} y={32} w={290} h={50} tone="blue" title="Object[] data" sub={["capacity 4 · size 2"]} code="gen" line="4,8" />
          <Cells x={380} y={96} vals={['"Kunal"', '"Rahul"', "null", "null"]} used={2} w={60} />
          <T x={500} y={190} kind="s">
            slot 2 held "Arpit" until remove() set it to null
          </T>
        </Svg>
      </Figure>

      <Code id="gen" code={GEN_CODE} hl="3,4,12" output="Kunal Arpit" />

      <p>
        <L line={4} code="gen" /> stores <code>Object[]</code> because Java can't create a <code>T[]</code>.{" "}
        <L line={12} code="gen" /> casts back to <code>T</code>, which is safe because <code>add</code> only accepts{" "}
        <code>T</code>. The caller on <L line={27} code="gen" /> gets a <code>String</code> with no cast.{" "}
        <L line={16} code="gen" /> is the detail people forget: without it, the removed object stays reachable from the
        array and the garbage collector can't free it.
      </p>

      <Compare>
        <Side kind="good" title="The right type">
          <Code id="add-ok" code={`names.add("Arpit");`} />
          <p>
            <code>T</code> is <code>String</code>, so <code>add</code> takes a <code>String</code>.
          </p>
        </Side>
        <Side kind="bad" title="The wrong type">
          <Code id="add-bad" code={`names.add(42);`} outputKind="compile" output="error: incompatible types: int cannot be converted to String" />
          <p>Caught at compile time. Without generics this would only fail later, at a cast.</p>
        </Side>
      </Compare>

      <h2>The rules of generics</h2>
      <Points>
        <li>
          <strong>No primitives:</strong> <code>{"List<int>"}</code> isn't allowed. Use <code>{"List<Integer>"}</code>. Java
          converts <code>int</code> to <code>Integer</code> and back for you; this is called <em>autoboxing</em>.
        </li>
        <li>
          <strong>
            No <code>new T()</code> or <code>new T[]</code>:
          </strong>{" "}
          at runtime Java doesn't know what <code>T</code> is. Store <code>Object[]</code> and cast, as on{" "}
          <L line={4} code="gen" />.
        </li>
        <li>
          <strong>Type erasure:</strong> generics are checked by the compiler and then erased. The bytecode has plain{" "}
          <code>Object</code> (or the bound), so <code>{"List<String>"}</code> and <code>{"List<Integer>"}</code> are the
          same class at runtime.
        </li>
        <li>
          Because of erasure you can't overload <code>{"void f(List<String>)"}</code> with{" "}
          <code>{"void f(List<Integer>)"}</code>: both erase to <code>f(List)</code>.
        </li>
      </Points>

      <Code id="erasure" code={ERASURE_CODE} hl="7" output="true" />

      <Deep title="What erasure forbids, as compiler errors (optional)">
        <Compare>
          <Side kind="bad" title="new T[] does not compile">
            <Code id="newT" code={`class Box<T> { T[] data = new T[2]; }`} outputKind="compile" output="error: generic array creation" />
          </Side>
          <Side kind="bad" title="Overloads that erase to the same method">
            <Code
              id="clash"
              code={`static void f(List<String> list) { }\nstatic void f(List<Integer> list) { }`}
              outputKind="compile"
              output="error: name clash: f(List<Integer>) and f(List<String>) have the same erasure"
            />
          </Side>
        </Compare>
      </Deep>

      <h2>Generic methods</h2>
      <p>
        A whole class doesn't have to be generic. A single method can have its own type parameter. Write{" "}
        <code>{"<T>"}</code> just before the return type, as on <L line={4} code="first" />.
      </p>
      <p>
        You never pass <code>T</code> yourself. Java looks at the argument and works it out, which is called{" "}
        <em>type inference</em>. Below, <code>first(names)</code> gives back a <code>String</code> and{" "}
        <code>first(marks)</code> an <code>Integer</code>, from the same method.
      </p>
      <Figure caption={<>One method, two calls. The compiler picks <code>T</code> from the list you pass in.</>}>
        <Svg w={640} h={150} label="Type inference for a generic method">
          <Box x={20} y={20} w={220} h={52} tone="blue" title="first(names)" sub={["names: List<String>"]} code="first" line={11} />
          <Box x={20} y={84} w={220} h={52} tone="blue" title="first(marks)" sub={["marks: List<Integer>"]} code="first" line={12} />
          <Box x={300} y={50} w={180} h={56} tone="accent" title="<T> T first(List<T>)" code="first" line="4-6" />
          <Arrow from={[242, 46]} to={[298, 70]} label="T = String" labelAt={[268, 40]} />
          <Arrow from={[242, 110]} to={[298, 88]} label="T = Integer" labelAt={[268, 128]} />
          <T x={560} y={70} kind="g">
            {'"Kunal"'}
          </T>
          <T x={560} y={96} kind="g">
            70
          </T>
        </Svg>
      </Figure>
      <Code id="first" code={FIRST_CODE} hl="4" output="Kunal 70" />
      <p>
        <L line={11} code="first" /> needs no cast. Un-commenting <L line={14} code="first" /> fails to compile, because{" "}
        <code>T</code> is <code>String</code> there. <code>Collections.max</code> and <code>List.of</code> are generic methods
        you already use.
      </p>

      <h2>Bounded types</h2>
      <p>
        <code>{"<T extends Number>"}</code> limits what <code>T</code> can be. In return, the class may call{" "}
        <code>Number</code> methods on a <code>T</code>, like <code>doubleValue()</code> on <L line={8} code="bound" />.
        (Here <code>extends</code> means "is or is a subtype of".)
      </p>
      <Code id="bound" code={BOUND_CODE} hl="3,8" output="9.0" />
      <p>
        <L line={17} code="bound" /> prints <code>9.0</code>, the sum of 4 and 5 as a double. <L line={18} code="bound" /> would
        not compile:
      </p>
      <Code id="bound-bad" code={`new Stats<String>();`} outputKind="compile" output="error: type argument String is not within bounds of type-variable T" />

      <h2>Generics are invariant</h2>
      <p>
        <code>Integer</code> is a subtype of <code>Number</code>. You might expect <code>{"List<Integer>"}</code> to be a
        subtype of <code>{"List<Number>"}</code> too. It is not. <em>Invariant</em> means: different type arguments give
        unrelated types, whatever the relation between the arguments.
      </p>
      <p>
        The why is on <L line={7} code="inv" />. If the assignment on <L line={6} code="inv" /> were allowed,{" "}
        <code>nums</code> and <code>marks</code> would be the same list, and <code>nums.add(2.5)</code> would put a Double
        inside a list of Integers.
      </p>
      <Figure
        caption={
          <>
            Two names for one list. The compiler stops the assignment, so the Double can never get in. Arrays allow it and only
            fail when the program runs.
          </>
        }
      >
        <Svg w={640} h={160} label="Why List of Integer is not a List of Number">
          <Box x={20} y={20} w={190} h={50} tone="blue" title="marks" sub={["List<Integer>"]} code="inv" line={5} />
          <Box x={20} y={90} w={190} h={50} tone="red" title="nums" sub={["List<Number>"]} code="inv" line={6} />
          <Box x={300} y={50} w={150} h={56} tone="plain" title="[70, 85, 2.5?]" code="inv" line={7} />
          <Arrow from={[212, 45]} to={[298, 70]} />
          <Arrow from={[212, 115]} to={[298, 90]} tone="red" head="red" dashed />
          <T x={545} y={72} kind="r">
            ✗ compile error
          </T>
          <T x={545} y={92} kind="s">
            the Double never gets in
          </T>
        </Svg>
      </Figure>
      <Compare>
        <Side kind="good" title="Generics: caught at compile time">
          <Code
            id="inv"
            code={INV_CODE}
            hl="6"
            outputKind="compile"
            output={`Main.java:6: error: incompatible types: List<Integer> cannot be converted to List<Number>
        List<Number> nums = marks;          // not allowed
                            ^`}
          />
        </Side>
        <Side kind="bad" title="Arrays: fail at runtime">
          <Code
            id="arr"
            code={ARR_CODE}
            hl="4-5"
            outputKind="runtime"
            output={`Exception in thread "main" java.lang.ArrayStoreException: java.lang.Double
	at Main.main(Main.java:5)`}
          />
          <p>
            Arrays are <em>covariant</em>: an <code>Integer[]</code> is a <code>Number[]</code>. So the bad write compiles, and
            the JVM catches it only when <L line={5} code="arr" /> runs.
          </p>
        </Side>
      </Compare>

      <h2>Wildcards: when you need them</h2>
      <p>
        Invariance bites when a method takes a list. <code>total</code> below takes a <code>{"List<Number>"}</code>. Passing a
        fresh <code>List.of(1, 2.5, 3L)</code> works, because Java builds that new list as a <code>{"List<Number>"}</code> to
        fit. But an <em>existing</em> <code>{"List<Integer>"}</code> variable is rejected:
      </p>
      <Code
        id="strict"
        code={STRICT_CODE}
        hl="4,12"
        outputKind="compile"
        output={`Main.java:12: error: incompatible types: List<Integer> cannot be converted to List<Number>
        System.out.println(total(marks));                 // an existing List<Integer>
                                 ^`}
      />
      <p>
        A <em>wildcard</em> <code>?</code> means "some type I don't name". <code>{"List<? extends Number>"}</code> means "a list
        of Number or of some subtype of Number". It accepts <code>{"List<Integer>"}</code>, <code>{"List<Double>"}</code> and{" "}
        <code>{"List<Number>"}</code>.
      </p>
      <p>
        The price: you can read Numbers out, but you can't add to it. Java doesn't know if it's really a list of Integers or
        of Doubles, so any <code>add</code> could be the bad write from above.
      </p>

      <Figure
        caption={
          <>
            Producer extends, consumer super. <code>total</code> only takes Numbers <em>out</em>, so any list of a Number
            subtype will do. <code>fill</code> only puts Integers <em>in</em>, so any list that can hold an Integer will do.
          </>
        }
      >
        <Svg w={660} h={170} label="PECS: reading from extends, writing into super">
          <Box x={20} y={30} w={220} h={56} tone="blue" title={"List<? extends Number>"} sub={["marks, prices"]} code="wild" line="4,15-17" />
          <Arrow from={[242, 58]} to={[400, 58]} tone="green" head="green" label="read: Number" />
          <Box x={405} y={30} w={235} h={56} tone="green" title="total(nums)" sub={["245.0 and 10.0"]} code="wild" line="4-9" />
          <Box x={405} y={100} w={235} h={56} tone="green" title="fill(out)" sub={["out.add(1); out.add(2);"]} code="wild" line="10-12" />
          <Arrow from={[403, 128]} to={[244, 128]} tone="accent" head="accent" label="write: Integer" />
          <Box x={20} y={100} w={220} h={56} tone="amber" title={"List<? super Integer>"} sub={["sink, bag"]} code="wild" line="10,19-22" />
        </Svg>
      </Figure>

      <Code id="wild" code={WILD_CODE} hl="4,10" output={`245.0 10.0\n[1, 2] [1, 2]`} />

      <p>
        <L line={17} code="wild" /> passes the existing <code>marks</code> and <code>prices</code> lists: 70 + 85 + 90 = 245
        and 9.5 + 0.5 = 10. Un-commenting <L line={7} code="wild" /> fails to compile: you can't add to an{" "}
        <code>? extends</code> list. <L line="21-22" code="wild" /> pass a <code>{"List<Number>"}</code> and a{" "}
        <code>{"List<Object>"}</code> where <code>{"? super Integer"}</code> is expected. Both can hold Integers, so{" "}
        <code>fill</code> may add to them.
      </p>

      <Callout kind="tip" title="PECS: producer extends, consumer super">
        <p>
          If a parameter only <em>produces</em> Ts for you (you read from it), take <code>? extends T</code>. If it only{" "}
          <em>consumes</em> Ts (you write into it), take <code>? super T</code>. If you do both, use plain <code>T</code>.{" "}
          <code>Collections.copy(dest, src)</code> uses both wildcards.
        </p>
      </Callout>

      <Exercise
        title="Write it"
        hint={<>Two type parameters: <code>{"class Pair<A, B>"}</code>. <code>swap()</code> returns a <code>{"Pair<B, A>"}</code>.</>}
        solution={
          <Code
            id="ex-pair"
            code={`class Pair<A, B> {
    private final A first;
    private final B second;
    Pair(A first, B second) { this.first = first; this.second = second; }
    A getFirst()  { return first; }
    B getSecond() { return second; }
    Pair<B, A> swap() { return new Pair<>(second, first); }
    @Override public String toString() { return "(" + first + ", " + second + ")"; }
}
public class Main {
    public static void main(String[] args) {
        Pair<String, Integer> p = new Pair<>("Kunal", 89);
        Pair<Integer, String> q = p.swap();
        int marks = q.getFirst();
        System.out.println(p + " " + q + " " + marks);
    }
}`}
            output="(Kunal, 89) (89, Kunal) 89"
          />
        }
      >
        Write a generic <code>{"Pair<A, B>"}</code> holding a name and a mark, with getters and a <code>swap()</code> that returns
        the pair the other way round. Show that <code>q.getFirst()</code> needs no cast.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Bound <code>T</code> so you can call <code>compareTo</code>: <code>{"<T extends Comparable<T>>"}</code>.</>}
        solution={
          <Code
            id="ex-max"
            code={`import java.util.*;

public class Main {
    static <T extends Comparable<T>> T max(List<T> xs) {
        T best = xs.get(0);
        for (T x : xs) if (x.compareTo(best) > 0) best = x;
        return best;
    }
    public static void main(String[] args) {
        System.out.println(max(List.of(70, 95, 85)));
        System.out.println(max(List.of("Kunal", "Rahul", "Karan")));
    }
}`}
            output={`95
Rahul`}
          />
        }
      >
        Write a generic method <code>max(List&lt;T&gt; xs)</code> that returns the largest element. It must work for a list of
        marks and for a list of names.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>The method only <em>writes</em> Integers in. Which PECS word is that?</>}
        solution={
          <>
            <Code
              id="ex-addall"
              code={`import java.util.*;

public class Main {
    static void addAll(List<? super Integer> out, int n) {
        for (int i = 1; i <= n; i++) out.add(i);
    }
    public static void main(String[] args) {
        List<Integer> ints = new ArrayList<>();
        List<Number> nums = new ArrayList<>();
        List<Object> objs = new ArrayList<>();
        addAll(ints, 3); addAll(nums, 2); addAll(objs, 1);
        System.out.println(ints + " " + nums + " " + objs);
    }
}`}
              output="[1, 2, 3] [1, 2] [1]"
            />
            <p>
              <code>{"? extends Number"}</code> would not work: Java couldn't be sure the list accepts an Integer (it might be a
              list of Doubles), so <code>out.add(i)</code> would not compile.
            </p>
          </>
        }
      >
        Write <code>addAll(out, n)</code> that adds 1 to n into <code>out</code>. It must accept a <code>{"List<Integer>"}</code>,
        a <code>{"List<Number>"}</code> and a <code>{"List<Object>"}</code>. Then explain why <code>{"? extends Number"}</code>{" "}
        would not work.
      </Exercise>

      <Recap
        items={[
          <>An ArrayList is an array that doubles and copies when full. Adding is amortised O(1).</>,
          <>
            Generics move type checks to compile time: <code>names.add(42)</code> fails before the program runs.
          </>,
          <>
            Erasure: at runtime <code>T</code> is gone. So no primitives, no <code>new T[]</code>, no overloads that differ
            only in type argument.
          </>,
          <>
            A generic method declares its own <code>{"<T>"}</code> before the return type; Java infers <code>T</code> from the
            arguments.
          </>,
          <>
            Generics are invariant: <code>{"List<Integer>"}</code> is not a <code>{"List<Number>"}</code> (compile error).
            Arrays are covariant and fail at runtime with <code>ArrayStoreException</code>.
          </>,
          <>
            <code>{"<T extends Number>"}</code> bounds a type and unlocks its methods. PECS: read with{" "}
            <code>? extends</code>, write with <code>? super</code>.
          </>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 2 · Comparable, Comparator & lambdas                          */
/* ------------------------------------------------------------------ */

const SORT_CODE = `import java.util.*;

class Student implements Comparable<Student> {
    final String name;
    final float marks;
    Student(String name, float marks) { this.name = name; this.marks = marks; }

    @Override public int compareTo(Student o) {
        return Float.compare(this.marks, o.marks);    // NOT (int)(this.marks - o.marks)
    }
    @Override public String toString() { return name + "=" + marks; }
}

public class Main {
    public static void main(String[] args) {
        Student[] list = {
            new Student("Kunal", 89.76f), new Student("Rahul", 99.52f),
            new Student("Karan", 89.50f), new Student("Sachin", 77.52f)
        };
        Arrays.sort(list);                                   // uses compareTo
        System.out.println(Arrays.toString(list));

        Arrays.sort(list, Comparator.comparingDouble((Student s) -> s.marks).reversed());
        System.out.println(Arrays.toString(list));

        Arrays.sort(list, (a, b) -> a.name.compareTo(b.name));   // a lambda Comparator
        System.out.println(Arrays.toString(list));
    }
}`;

const TRACE_CODE = `import java.util.*;

class Student {
    final String name; final float marks;
    Student(String name, float marks) { this.name = name; this.marks = marks; }
    public String toString() { return name + "=" + marks; }
}

public class Main {
    public static void main(String[] args) {
        Student[] list = {
            new Student("Kunal", 89.76f), new Student("Rahul", 99.52f),
            new Student("Karan", 89.50f), new Student("Sachin", 77.52f)
        };
        Arrays.sort(list, (a, b) -> {
            int r = Float.compare(a.marks, b.marks);
            System.out.println("compare(" + a.name + ", " + b.name + ") = " + r);
            return r;
        });
        System.out.println(Arrays.toString(list));
    }
}`;

const CAST_BUG_CODE = `import java.util.*;

class Student implements Comparable<Student> {
    final String name; final float marks;
    Student(String name, float marks) { this.name = name; this.marks = marks; }
    public int compareTo(Student o) { return (int) (this.marks - o.marks); }
    public String toString() { return name + "=" + marks; }
}

public class Main {
    public static void main(String[] args) {
        Student kunal = new Student("Kunal", 89.76f), karan = new Student("Karan", 89.50f);
        System.out.println(kunal.compareTo(karan));          // 0.26 becomes 0: "equal"
        Student[] list = { kunal, karan };
        Arrays.sort(list);
        System.out.println(Arrays.toString(list));           // wrong order
        System.out.println(Integer.MIN_VALUE - 1);           // ints: a - b can overflow
    }
}`;

const LAMBDA_CODE = `import java.util.*;
import java.util.function.*;

@FunctionalInterface
interface Operation { int operation(int a, int b); }   // exactly one abstract method

public class Main {
    static int operate(int a, int b, Operation op) { return op.operation(a, b); }

    public static void main(String[] args) {
        List<Integer> arr = List.of(1, 2, 3, 4, 5);
        arr.forEach(item -> System.out.print(item * 2 + " "));
        System.out.println();

        Consumer<Integer> fun = item -> System.out.print(item + ";");
        arr.forEach(fun);
        System.out.println();

        Operation sum = (a, b) -> a + b;
        Operation prod = (a, b) -> a * b;
        System.out.println(operate(5, 3, sum) + " " + operate(5, 3, prod));

        Predicate<String> isLong = s -> s.length() > 4;          // T -> boolean
        Function<String, Integer> len = String::length;          // method reference
        Supplier<String> hi = () -> "hi";                        // () -> T
        System.out.println(isLong.test("Kunal") + " " + len.apply("Rahul") + " " + hi.get());
    }
}`;

const STU: Record<string, string> = { Kunal: "89.76", Rahul: "99.52", Karan: "89.5", Sachin: "77.52" };

// The array during the sort; `cmp` = the two students the comparator is asked about.
function SortFrame({ order, cmp, sorted, result }: { order: string[]; cmp?: [string, string]; sorted: number; result?: string }) {
  return (
    <Svg w={640} h={150} label="The Student array during Arrays.sort">
      <T x={20} y={20} kind="lab" anchor="start">
        {`LIST · FIRST ${sorted} IN ORDER`}
      </T>
      {order.map((n, i) => {
        const on = cmp?.includes(n);
        return (
          <Box
            key={n}
            x={20 + i * 150}
            y={32}
            w={140}
            h={56}
            tone={on ? "accent" : i < sorted ? "green" : "plain"}
            title={n}
            sub={[STU[n]]}
          />
        );
      })}
      {cmp && (
        <T x={320} y={126} kind={result?.startsWith("-") ? "a" : "g"}>
          {`compare(${cmp[0]}, ${cmp[1]}) = ${result}`}
        </T>
      )}
    </Svg>
  );
}

function ComparingBody() {
  return (
    <>
      <Scenario
        title="Ranking a class three ways"
        cast={[
          ["Student", "one student with a name and marks; knows its natural order (by marks)"],
          ["Comparable<Student>", "the order built into Student: lowest marks first"],
          ["Comparator<Student>", "an order supplied from outside: top marks first, or alphabetical"],
          ["Operation", "a one-method interface, so a lambda can stand in for it"],
        ]}
      >
        <p>
          A teacher has four students: Kunal 89.76, Rahul 99.52, Karan 89.5, Sachin 77.52. For the report card she sorts
          them by marks. For the prize list she wants top marks first. For the attendance sheet she wants them
          alphabetical. <code>kunal &gt; rahul</code> means nothing to Java, so each order has to be spelled out.
        </p>
      </Scenario>

      <Table
        head={["", <code key="a">{"Comparable<T>"}</code>, <code key="b">{"Comparator<T>"}</code>]}
        rows={[
          ["Where", "Implemented by the class itself", "A separate object, often a lambda"],
          ["Method", <code key="c">compareTo(T other)</code>, <code key="d">compare(T a, T b)</code>],
          ["How many orders", 'One "natural" order', "As many as you like"],
          ["Result", "Negative: first is smaller · 0: equal · positive: first is bigger", "Same contract"],
        ]}
      />

      <Figure caption="The three sorts in the code below, and the order each one produces.">
        <Svg w={660} h={190} label="Three orders of the same four students">
          <Box x={20} y={14} w={180} h={46} tone="blue" label="NATURAL · compareTo" sub={["Arrays.sort(list)"]} line="8-9,20" />
          <T x={220} y={42} kind="tm" anchor="start">
            Sachin 77.52, Karan 89.5, Kunal 89.76, Rahul 99.52
          </T>
          <Box x={20} y={72} w={180} h={46} tone="amber" label="COMPARATOR · reversed" sub={["by marks, high first"]} line={23} />
          <T x={220} y={100} kind="tm" anchor="start">
            Rahul 99.52, Kunal 89.76, Karan 89.5, Sachin 77.52
          </T>
          <Box x={20} y={130} w={180} h={46} tone="green" label="COMPARATOR · lambda" sub={["by name"]} line={26} />
          <T x={220} y={158} kind="tm" anchor="start">
            Karan, Kunal, Rahul, Sachin
          </T>
        </Svg>
      </Figure>

      <Code
        code={SORT_CODE}
        hl="9,23,26"
        output={`[Sachin=77.52, Karan=89.5, Kunal=89.76, Rahul=99.52]
[Rahul=99.52, Kunal=89.76, Karan=89.5, Sachin=77.52]
[Karan=89.5, Kunal=89.76, Rahul=99.52, Sachin=77.52]`}
      />

      <p>
        <L line={20} /> has no comparator, so <code>Arrays.sort</code> calls the <code>compareTo</code> on{" "}
        <L line="8-9" />. <L line={23} /> builds a Comparator from a key (<code>s.marks</code>) and flips it with{" "}
        <code>reversed()</code>. <L line={26} /> writes the Comparator as a lambda: <code>String</code> already has a{" "}
        <code>compareTo</code> that orders alphabetically, so the lambda just asks the names.
      </p>

      <h2>What the sort asks your Comparator</h2>
      <p>
        Sorting never looks at marks itself. It picks two students and asks your code "who comes first?". The trace below
        is the real sequence of calls Java made for these four students, logged from inside the lambda.
      </p>

      <Stepper
        code="trace"
        after={
          <Code
            id="trace"
            code={TRACE_CODE}
            hl="15-19"
            output={`compare(Rahul, Kunal) = 1
compare(Karan, Rahul) = -1
compare(Karan, Rahul) = -1
compare(Karan, Kunal) = -1
compare(Sachin, Kunal) = -1
compare(Sachin, Karan) = -1
[Sachin=77.52, Karan=89.5, Kunal=89.76, Rahul=99.52]`}
          />
        }
      >
        <Step line="11-13" caption={<>The array starts in the order it was written. No comparisons yet.</>}>
          <SortFrame order={["Kunal", "Rahul", "Karan", "Sachin"]} sorted={1} />
        </Step>
        <Step line="15-18" caption={<><code>compare(Rahul, Kunal)</code> returns 1: positive, so Rahul is bigger. Kunal, Rahul is already ascending.</>}>
          <SortFrame order={["Kunal", "Rahul", "Karan", "Sachin"]} cmp={["Rahul", "Kunal"]} result="1" sorted={2} />
        </Step>
        <Step line="15-18" caption={<><code>compare(Karan, Rahul)</code> returns -1: Karan is smaller, so the sorted run stops after two. The rest will be inserted one at a time.</>}>
          <SortFrame order={["Kunal", "Rahul", "Karan", "Sachin"]} cmp={["Karan", "Rahul"]} result="-1" sorted={2} />
        </Step>
        <Step line="15-18" caption={<>To insert Karan, the sort binary-searches the sorted part. It asks about Rahul again (-1), then Kunal (-1): Karan goes before both.</>}>
          <SortFrame order={["Kunal", "Rahul", "Karan", "Sachin"]} cmp={["Karan", "Kunal"]} result="-1" sorted={2} />
        </Step>
        <Step line="15-18" caption={<>Karan is moved to the front. Now Sachin: <code>compare(Sachin, Kunal)</code> is -1, so look further left.</>}>
          <SortFrame order={["Karan", "Kunal", "Rahul", "Sachin"]} cmp={["Sachin", "Kunal"]} result="-1" sorted={3} />
        </Step>
        <Step line="15-18" caption={<><code>compare(Sachin, Karan)</code> is -1 too. Sachin goes first.</>}>
          <SortFrame order={["Karan", "Kunal", "Rahul", "Sachin"]} cmp={["Sachin", "Karan"]} result="-1" sorted={3} />
        </Step>
        <Step line="20" caption={<>Six questions, four students sorted. Java chose which pairs to ask. Your Comparator only has to answer each one consistently.</>}>
          <SortFrame order={["Sachin", "Karan", "Kunal", "Rahul"]} sorted={4} />
        </Step>
      </Stepper>

      <h2>A common bug: comparing by subtraction</h2>
      <p>
        A common <code>compareTo</code> returns <code>(int)(this.marks - o.marks)</code>. The cast drops the fraction, so
        89.76 and 89.50 compare as <strong>equal</strong> and can come out in the wrong order. With ints, <code>a - b</code>{" "}
        can also overflow. See <a href="#/oop-java/traps">Interview traps</a> #34, "Comparing float marks with a cast".
      </p>
      <Compare>
        <Side kind="bad" title="Subtract and cast">
          <Code id="cast-bug" code={CAST_BUG_CODE} hl="6" output={`0\n[Kunal=89.76, Karan=89.5]\n2147483647`} />
          <p>
            Kunal minus Karan is 0.26, cast to 0. The sort thinks they tie and leaves Kunal first. The last line shows an
            int subtraction wrapping round to a huge positive number.
          </p>
        </Side>
        <Side kind="good" title="Let the library compare">
          <Code id="cast-ok" code={`return Float.compare(this.marks, o.marks);`} />
          <p>
            Use <code>Float.compare</code>, <code>Integer.compare</code> or <code>Comparator.comparing…</code>, as on{" "}
            <L line={9} />. They never truncate or overflow.
          </p>
        </Side>
      </Compare>

      <h2>Lambdas</h2>
      <p>
        A lambda is a function without a name: <code>{"(parameters) -> body"}</code>. It can only be used where Java expects
        a <strong>functional interface</strong>, an interface with exactly one abstract method. The lambda becomes that
        method's body. The Comparator on <L line={26} /> was one: <code>compare</code> is Comparator's single abstract
        method.
      </p>

      <Figure
        caption={
          <>
            <code>Operation</code> has one abstract method, so <code>{"(a, b) -> a + b"}</code> fills it in. When{" "}
            <code>operate</code> calls <code>op.operation(5, 3)</code>, the lambda's body runs.
          </>
        }
      >
        <Svg w={660} h={170} label="A lambda supplying the body of a functional interface method">
          <Box x={20} y={20} w={300} h={56} tone="blue" label="FUNCTIONAL INTERFACE" title="int operation(int a, int b)" code="lambda" line="4-5" />
          <Box x={20} y={98} w={300} h={56} tone="green" label="LAMBDA = THE BODY" title={"(a, b) -> a + b"} code="lambda" line={19} />
          <Arrow from={[170, 96]} to={[170, 78]} tone="green" head="green" />
          <Box x={380} y={20} w={260} h={56} tone="accent" label="CALL" title="operate(5, 3, sum)" code="lambda" line="8,21" />
          <Box x={380} y={98} w={260} h={56} tone="plain" label="RUNS" title="5 + 3 = 8" code="lambda" line={21} />
          <Arrow from={[510, 78]} to={[510, 96]} tone="accent" head="accent" />
        </Svg>
      </Figure>

      <Code id="lambda" code={LAMBDA_CODE} hl="5,19-20" output={`2 4 6 8 10 \n1;2;3;4;5;\n8 15\ntrue 5 hi`} />

      <p>
        <L line={12} code="lambda" /> passes a lambda straight to <code>forEach</code>, which expects a{" "}
        <code>Consumer</code>. <L line={15} code="lambda" /> stores the same kind of lambda in a variable first.{" "}
        <L line="19-20" code="lambda" /> are two different bodies for the one <code>Operation</code> method, so{" "}
        <L line={21} code="lambda" /> prints 8 and 15. <L line={24} code="lambda" /> is a method reference:{" "}
        <code>String::length</code> is short for <code>{"s -> s.length()"}</code>.
      </p>

      <Table
        head={["Built-in interface", "Shape", "Use"]}
        rows={[
          [<code key="a">{"Consumer<T>"}</code>, "T → nothing", <code key="b">forEach</code>],
          [<code key="c">{"Supplier<T>"}</code>, "nothing → T", "lazy values, factories"],
          [<code key="d">{"Function<T,R>"}</code>, "T → R", <code key="e">map</code>],
          [
            <code key="f">{"Predicate<T>"}</code>,
            "T → boolean",
            <span key="g">
              <code>filter</code>, <code>removeIf</code>
            </span>,
          ],
        ]}
      />

      <Exercise
        title="Write it"
        hint={<>Build the Comparator from a key with <code>Comparator.comparing</code>, then add a tie-breaker with{" "}
          <code>thenComparing</code>.</>}
        solution={<Code id="ex-words" code={`import java.util.*;

public class Main {
    public static void main(String[] args) {
        String[] words = { "pear", "fig", "apple", "kiwi", "date" };
        Arrays.sort(words, Comparator.comparing(String::length).thenComparing(Comparator.naturalOrder()));
        System.out.println(Arrays.toString(words));
    }
}`} output="[fig, date, kiwi, pear, apple]" />}
      >
        Sort <code>{'{ "pear", "fig", "apple", "kiwi", "date" }'}</code> by length, and words of the same length
        alphabetically. Use one line with <code>Arrays.sort</code>.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Use <code>Integer.compare</code> inside <code>compareTo</code>, never subtraction.</>}
        solution={
          <Code
            id="ex-book"
            code={`import java.util.*;

class Book implements Comparable<Book> {
    final String title; final int year;
    Book(String title, int year) { this.title = title; this.year = year; }
    @Override public int compareTo(Book o) { return Integer.compare(year, o.year); }
    @Override public String toString() { return title + "(" + year + ")"; }
}
public class Main {
    public static void main(String[] args) {
        List<Book> shelf = new ArrayList<>(List.of(
            new Book("Godaan", 1936), new Book("Gitanjali", 1910), new Book("Malgudi Days", 1943), new Book("Discovery of India", 1946)));
        Collections.sort(shelf);                                  // natural order: by year
        System.out.println(shelf);
        shelf.sort((a, b) -> a.title.compareTo(b.title));         // lambda: by title
        System.out.println(shelf);
    }
}`}
            output={`[Gitanjali(1910), Godaan(1936), Malgudi Days(1943), Discovery of India(1946)]
[Discovery of India(1946), Gitanjali(1910), Godaan(1936), Malgudi Days(1943)]`}
          />
        }
      >
        Write <code>Book</code> (title, year) whose natural order is by year. Sort a list of four books by that order, then
        re-sort it by title with a lambda Comparator.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Your interface needs exactly one abstract method, <code>boolean test(int n)</code>.</>}
        solution={<Code id="ex-check" code={`@FunctionalInterface
interface Check { boolean test(int n); }

public class Main {
    static int count(int[] a, Check c) {
        int k = 0;
        for (int x : a) if (c.test(x)) k++;
        return k;
    }
    public static void main(String[] args) {
        int[] a = { -3, 4, 7, 10, 0, -8 };
        Check isEven = n -> n % 2 == 0;
        Check isPositive = n -> n > 0;
        System.out.println(count(a, isEven) + " " + count(a, isPositive));
    }
}`} output="4 3" />}
      >
        Write your own functional interface <code>Check</code> and a method <code>count(int[] a, Check c)</code> that counts the
        elements passing the check. Using lambdas, count the even numbers and the positive numbers in{" "}
        <code>{'{ -3, 4, 7, 10, 0, -8 }'}</code>.
      </Exercise>

      <Recap
        items={[
          <>
            <code>Comparable</code> = one natural order inside the class. <code>Comparator</code> = any number of orders
            from outside.
          </>,
          <>The result's sign is the whole contract: negative, zero, positive.</>,
          <>
            Never compare by subtracting and casting. Use <code>Float.compare</code>, <code>Integer.compare</code>,{" "}
            <code>Comparator.comparing</code>.
          </>,
          <>A lambda is the body of a functional interface's single abstract method.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 3 · Exception handling                                        */
/* ------------------------------------------------------------------ */

const EXC_CODE = `class NameTakenException extends Exception {        // custom CHECKED exception
    NameTakenException(String message) { super(message); }
}

public class Main {
    static int split(int bill, int people) {
        try {
            if (people <= 0) throw new IllegalArgumentException("need at least 1 person");
            return bill / people;
        } finally {
            System.out.println("split(" + bill + ", " + people + ") done");
        }
    }
    static void register(String name) throws NameTakenException {   // must be declared
        if (name.equals("Kunal")) throw new NameTakenException("Kunal is already a member");
        System.out.println("registered " + name);
    }

    public static void main(String[] args) {
        try {
            System.out.println(split(10, 2));
            System.out.println(split(3, 0));
            System.out.println("never printed");
        } catch (IllegalArgumentException e) {        // specific first...
            System.out.println("caught: " + e.getMessage());
        } catch (Exception e) {                       // ...general last
            System.out.println("something else");
        } finally {
            System.out.println("this will always execute");
        }

        try {
            register("Rahul");
            register("Kunal");
        } catch (NameTakenException e) {
            System.out.println("custom: " + e.getMessage());
        }
    }
}`;

const OVERRIDE_CODE = `import java.io.*;

class Reader {
    void read() throws FileNotFoundException { }
}
class NetReader extends Reader {
    @Override void read() throws IOException { }    // broader than FileNotFoundException
}

public class Main {
    public static void main(String[] args) { }
}`;

const FIN_RET_CODE = `public class Main {
    static int pick() {
        try {
            return 1;
        } finally {
            return 2;               // replaces the 1
        }
    }
    public static void main(String[] args) {
        System.out.println(pick());
    }
}`;

const MULTI_CODE = `public class Main {
    static void setSeat(String input) {
        int[] seats = new int[3];
        try {
            seats[Integer.parseInt(input)] = 1;
            System.out.println("seat " + input + " booked");
        } catch (NumberFormatException | ArrayIndexOutOfBoundsException e) {   // one handler, two types
            System.out.println("bad seat '" + input + "': " + e.getClass().getSimpleName());
        }
    }
    public static void main(String[] args) {
        setSeat("1");
        setSeat("abc");
        setSeat("7");
    }
}`;

const REAL_CODE = `import java.io.IOException;

class MemberStoreException extends RuntimeException {    // custom UNCHECKED exception
    MemberStoreException(String message, Throwable cause) { super(message, cause); }
}

class Ledger implements AutoCloseable {
    void write(String line) throws IOException { throw new IOException("disk full"); }
    @Override public void close() throws IOException { throw new IOException("close failed"); }
}

public class Main {
    static void save(String name) {
        try (Ledger ledger = new Ledger()) {
            ledger.write(name);
        } catch (IOException e) {
            throw new MemberStoreException("could not save " + name, e);   // chain the cause
        }
    }

    public static void main(String[] args) {
        try {
            save("Rahul");
        } catch (MemberStoreException e) {
            System.out.println(e.getMessage());
            System.out.println("cause: " + e.getCause().getMessage());
            for (Throwable s : e.getCause().getSuppressed())
                System.out.println("suppressed: " + s.getMessage());
        }
    }
}`;

const EXC_OUT = [
  "split(10, 2) done",
  "5",
  "split(3, 0) done",
  "caught: need at least 1 person",
  "this will always execute",
  "registered Rahul",
  "custom: Kunal is already a member",
];

// Call stack on the left, console on the right. `top` = frame above main, `ex` = exception in flight.
function Stack({ top, ex, at, out }: { top?: string; ex?: string; at?: "top" | "main"; out: number }) {
  return (
    <Svg w={660} h={200} label="Call stack and console output">
      <T x={150} y={18} kind="lab">
        CALL STACK
      </T>
      {top && <Box x={20} y={70} w={260} h={50} tone={at === "top" ? "red" : "blue"} title={top} />}
      <Box x={20} y={130} w={260} h={50} tone={at === "main" ? "red" : "plain"} title="main(args)" />
      {ex && (
        <>
          <rect className="sv-red" x={20} y={28} width={260} height={32} rx={6} />
          <T x={150} y={49} kind="r">
            {ex}
          </T>
        </>
      )}
      <T x={490} y={18} kind="lab">
        CONSOLE
      </T>
      <rect className="sv-plain" x={320} y={28} width={330} height={160} rx={8} />
      {EXC_OUT.slice(0, out).map((l, i) => (
        <T key={i} x={334} y={52 + i * 20} kind={i === out - 1 ? "g" : "sm"} anchor="start">
          {l}
        </T>
      ))}
    </Svg>
  );
}

function ExceptionsBody() {
  return (
    <>
      <Scenario
        title="A club treasurer's app"
        cast={[
          ["split", "splits a bill between people; zero people is a bad argument, so it throws an unchecked exception"],
          ["register", "signs up a new member; a taken name is an expected problem, so it throws a checked one"],
          ["NameTakenException", "our own checked exception: \"that name is already a member\""],
          ["Main", "the front desk: catches what goes wrong and always tidies up"],
        ]}
      >
        <p>
          The treasurer splits a 10-rupee bill between 2 people, then by mistake between 0 people. Later she signs up Rahul,
          then tries to sign up Kunal, who is already a member. Each problem is an <em>object</em> thrown up the call stack
          until some <code>catch</code> handles it.
        </p>
      </Scenario>

      <h2>Exceptions are a class hierarchy</h2>
      <Figure
        caption={
          <>
            <code>split(3, 0)</code> throws <code>IllegalArgumentException</code> ("you passed me a bad argument"). It is a{" "}
            <code>RuntimeException</code>, which is an <code>Exception</code>, which is a <code>Throwable</code>. A{" "}
            <code>catch</code> for a parent type also catches every child type. That is why catch order matters.
          </>
        }
      >
        <Svg w={700} h={330} label="Exception class hierarchy">
          <Box x={280} y={10} w={140} h={38} tone="plain" title="Throwable" />
          <Box x={40} y={90} w={170} h={38} tone="red" title="Error" />
          <Box x={440} y={90} w={170} h={38} tone="accent" title="Exception" line="26" />
          <Arrow from={[125, 90]} to={[320, 50]} head="tri" />
          <Arrow from={[525, 90]} to={[380, 50]} head="tri" />
          <T x={125} y={152} kind="sm">
            StackOverflowError
          </T>
          <T x={125} y={170} kind="sm">
            OutOfMemoryError
          </T>
          <T x={125} y={198} kind="s">
            JVM-level problems.
          </T>
          <T x={125} y={214} kind="s">
            Don't catch these.
          </T>
          <Box x={250} y={175} w={190} h={38} tone="amber" title="IOException" />
          <Box x={250} y={225} w={190} h={38} tone="amber" title="NameTakenException" line="1-3,15" />
          <Arrow from={[345, 175]} to={[490, 130]} head="tri" />
          <Arrow d="M440 244 L460 244 L460 130" head="tri" />
          <T x={345} y={290} kind="s">
            CHECKED: the compiler makes
          </T>
          <T x={345} y={306} kind="s">
            you catch or declare them
          </T>
          <Box x={480} y={175} w={200} h={38} tone="green" title="RuntimeException" />
          <Box x={470} y={245} w={222} h={38} tone="green" title="IllegalArgumentException" line="8,24" />
          <Arrow from={[580, 175]} to={[560, 130]} head="tri" />
          <Arrow from={[580, 245]} to={[580, 215]} head="tri" />
          <T x={580} y={300} kind="sm">
            Arithmetic, NullPointer…
          </T>
          <T x={580} y={318} kind="s">
            UNCHECKED
          </T>
        </Svg>
      </Figure>

      <Table
        head={["Keyword", "Meaning"]}
        rows={[
          [<code key="a">try</code>, "The code that might fail"],
          [<code key="b">catch</code>, "What to do if a given type is thrown. Order: most specific first."],
          [
            <code key="c">finally</code>,
            <span key="d">
              Runs no matter what: normal end, <code>return</code>, or exception
            </span>,
          ],
          [
            <code key="e">throw</code>,
            <span key="f">
              Actually raise one: <code>throw new IllegalArgumentException("…")</code>
            </span>,
          ],
          [<code key="g">throws</code>, 'In a method signature: "callers must deal with this"'],
        ]}
      />

      <h2>Follow the exception</h2>
      <p>Step through the program. Watch the call stack on the left and what has been printed on the right.</p>

      <Stepper after={<Code code={EXC_CODE} hl="8,14,24" output={EXC_OUT.join("\n")} />}>
        <Step line="9-11,21" caption={<><code>split(10, 2)</code> computes <code>10 / 2</code> and starts to return 5. Before the frame leaves, its <code>finally</code> runs and prints.</>}>
          <Stack top="split(10, 2)" out={1} />
        </Step>
        <Step line="21" caption={<>Back in <code>main</code>, the returned 5 is printed. So <code>finally</code> output comes <em>before</em> the value it delayed.</>}>
          <Stack out={2} />
        </Step>
        <Step line="8,22" caption={<><code>split(3, 0)</code>: 0 people makes no sense, so it throws a new <code>IllegalArgumentException</code>. Line 9 never runs.</>}>
          <Stack top="split(3, 0)" ex="IllegalArgumentException" at="top" out={2} />
        </Step>
        <Step line="10-11" caption={<><code>split</code> has no <code>catch</code>, but it has a <code>finally</code>. It runs on the way out, then the frame is popped with the exception still flying.</>}>
          <Stack top="split(3, 0)" ex="IllegalArgumentException" at="top" out={3} />
        </Step>
        <Step line="22-23" caption={<>The exception lands in <code>main</code> at line 22. The rest of the <code>try</code> is skipped: "never printed" is never printed.</>}>
          <Stack ex="IllegalArgumentException" at="main" out={3} />
        </Step>
        <Step line="24-25" caption={<>Catch blocks are tried top to bottom. <code>IllegalArgumentException</code> matches the first one, so the second is skipped.</>}>
          <Stack out={4} />
        </Step>
        <Step line="28-29" caption={<>The <code>finally</code> runs after the catch. It would have run even if nothing had been thrown.</>}>
          <Stack out={5} />
        </Step>
        <Step line="33,16" caption={<><code>register("Rahul")</code> passes the check and prints.</>}>
          <Stack top={'register("Rahul")'} out={6} />
        </Step>
        <Step line="15,34-36" caption={<><code>register("Kunal")</code> throws the checked <code>NameTakenException</code>. It travels up to <code>main</code> and the matching catch prints its message.</>}>
          <Stack ex="NameTakenException" at="main" out={7} />
        </Step>
      </Stepper>

      <p>
        <L line={14} /> declares <code>throws NameTakenException</code>. Because the exception is checked, the compiler
        insists on it. Remove it and the program does not compile:
      </p>
      <Code
        id="unreported"
        code={`static void register(String name) {          // no throws clause
    if (name.equals("Kunal")) throw new NameTakenException("Kunal is already a member");
}`}
        outputKind="compile"
        output="error: unreported exception NameTakenException; must be caught or declared to be thrown"
      />

      <h2>Traps</h2>
      <Compare>
        <Side kind="bad" title="General catch first">
          <Code
            id="order-bad"
            code={`try {
    System.out.println(3 / 0);
} catch (Exception e) {
    System.out.println("general");
} catch (ArithmeticException e) {
    System.out.println("specific");
}`}
            outputKind="compile"
            output="error: exception ArithmeticException has already been caught"
          />
          <p>The second block could never run, so Java refuses to compile it. See <a href="#/oop-java/traps">Interview traps</a> #31, "Catching the general exception first".</p>
        </Side>
        <Side kind="good" title="Specific first, general last">
          <p>
            As on <L line="24-27" />: <code>IllegalArgumentException</code> gets its own handler, and{" "}
            <code>Exception</code> catches whatever is left.
          </p>
        </Side>
      </Compare>

      <Callout kind="trap" title="Trap · finally runs even after return">
        <Code
          id="fin-ret"
          code={`static int pick() {
    try {
        return 1;
    } finally {
        System.out.println("finally runs first");
    }
}
// System.out.println(pick());`}
          output={`finally runs first\n1`}
        />
        <p>
          The return value is ready, but the method can't leave until <code>finally</code> has run. Same as{" "}
          <code>split(10, 2)</code> above. See <a href="#/oop-java/traps">Interview traps</a> #32, "Does finally run after return?".
        </p>
      </Callout>
      <Deep title="Worse: return inside finally (optional)">
        <p>
          If <code>finally</code> itself returns, its value <em>replaces</em> the try's return. It would also silently throw
          away an exception from the try. <code>javac -Xlint</code> warns:{" "}
          <code>finally clause cannot complete normally</code>. Never return from <code>finally</code>.
        </p>
        <Code id="fin-ret2" code={FIN_RET_CODE} hl="4,6" output="2" />
      </Deep>

      <Callout kind="trap" title="Trap · overriding and checked exceptions">
        <p>
          An overriding method can't throw new or broader <em>checked</em> exceptions. Code that calls{" "}
          <code>read()</code> through a <code>Reader</code> reference only prepared for <code>FileNotFoundException</code>; a
          surprise <code>IOException</code> would slip past it. Narrower or fewer is fine.
        </p>
        <Code
          id="override"
          code={OVERRIDE_CODE}
          hl="4,7"
          outputKind="compile"
          output={`Main.java:7: error: read() in NetReader cannot override read() in Reader
    @Override void read() throws IOException { }    // broader than FileNotFoundException
                   ^
  overridden method does not throw IOException`}
        />
      </Callout>

      <h2>Multi-catch: one handler for several types</h2>
      <p>
        When two unrelated exceptions need the same handling, list them with <code>|</code> in one <code>catch</code>. Here a
        seat number can be "abc" (not a number) or 7 (no such seat).
      </p>
      <Code
        id="multi"
        code={MULTI_CODE}
        hl="7"
        output={`seat 1 booked
bad seat 'abc': NumberFormatException
bad seat '7': ArrayIndexOutOfBoundsException`}
      />
      <p>
        <L code="multi" line={7} /> catches both. The types in a multi-catch can't be parent and child of each other: that
        would be the same as catching only the parent.
      </p>

      <h2>Checked or unchecked: a guideline, not a law</h2>
      <Table
        head={["", "Checked", "Unchecked"]}
        rows={[
          ["Which classes", <><code>Exception</code> but not <code>RuntimeException</code></>, <><code>RuntimeException</code> and its children</>],
          ["Compiler", "Forces catch or declare", "Leaves it to you"],
          ["Usual use", "Problems a caller can reasonably handle: a taken name, a missing file", "Bugs and bad arguments: 0 people, a null, a bad index"],
          ["Upside", <>Visible in the signature; callers can't forget it</>, "Signatures stay clean"],
          ["Downside", <>Clutters every method on the way up; awkward inside lambdas (a <code>Function</code> can't throw one)</>, "Easy to forget to handle"],
        ]}
      />
      <p>
        The old rule "checked = recoverable" is a guideline. Many modern libraries throw only unchecked exceptions and document
        them instead. Pick checked when most callers really can do something useful about it.
      </p>

      <h2>Exceptions in real code</h2>
      <p>
        Three habits that interviewers look for. The <code>Ledger</code> below fails to write, and then fails to close too.
        It uses try-with-resources (from{" "}
        <a href="#/oop-java/wrappers-final">Wrappers, final &amp; GC</a>): <code>close()</code> runs automatically at the end
        of the <code>try</code>.
      </p>
      <Points>
        <li>
          <strong>Chain the cause.</strong> When you turn one exception into another, pass the original in:{" "}
          <code>new X(message, e)</code>. Then <code>getCause()</code> still shows what really went wrong.
        </li>
        <li>
          <strong>Never swallow.</strong> An empty <code>{"catch { }"}</code> hides the failure; the program carries on with bad
          data. At least log it, or rethrow.
        </li>
        <li>
          <strong>Custom unchecked exceptions</strong> extend <code>RuntimeException</code>. They give a failure a clear name
          without forcing every caller to declare it.
        </li>
      </Points>
      <Figure caption={<>One failure, with its full story attached: the wrapper, the cause inside it, and the close failure stored as "suppressed".</>}>
        <Svg w={660} h={150} label="An exception chain with a cause and a suppressed exception">
          <Box x={20} y={40} w={200} h={64} tone="green" label="UNCHECKED" title="MemberStoreException" sub={["could not save Rahul"]} code="real" line="3-5,17" />
          <Arrow from={[222, 72]} to={[258, 72]} label="getCause()" labelAt={[240, 60]} />
          <Box x={260} y={40} w={180} h={64} tone="amber" label="CAUSE" title="IOException" sub={["disk full"]} code="real" line={8} />
          <Arrow from={[442, 72]} to={[478, 72]} label="getSuppressed()" labelAt={[460, 128]} />
          <Box x={480} y={40} w={170} h={64} tone="plain" label="SUPPRESSED" title="IOException" sub={["close failed"]} code="real" line={9} />
        </Svg>
      </Figure>
      <Code
        id="real"
        code={REAL_CODE}
        hl="3,17"
        output={`could not save Rahul
cause: disk full
suppressed: close failed`}
      />
      <p>
        <L code="real" line={3} /> is a custom unchecked exception, so <code>save</code> needs no <code>throws</code>.{" "}
        <L code="real" line={17} /> wraps the <code>IOException</code> and keeps it as the cause, which{" "}
        <L code="real" line={26} /> prints.
      </p>
      <Compare>
        <Side kind="bad" title="Swallowed: nobody ever knows">
          <Code id="swallow" code={`try {\n    ledger.write(name);\n} catch (IOException e) {\n}`} hl="3-4" />
        </Side>
        <Side kind="good" title="Wrapped, with the cause kept">
          <Code id="wrap" code={`} catch (IOException e) {\n    throw new MemberStoreException("could not save " + name, e);\n}`} hl="2" />
        </Side>
      </Compare>
      <Deep title="Suppressed exceptions in try-with-resources (optional)">
        <p>
          The write failed first ("disk full"). Then try-with-resources called <code>close()</code>, which also failed ("close
          failed"). Java can throw only one exception, so it throws the first and attaches the second to it as{" "}
          <em>suppressed</em>.
        </p>
        <p>
          <L code="real" line="27-28" /> read it back with <code>getSuppressed()</code>. With an old-style{" "}
          <code>{"finally { close(); }"}</code>, the close failure would have <em>replaced</em> "disk full", and you would debug
          the wrong problem.
        </p>
      </Deep>

      <h2>final vs finally vs finalize</h2>
      <p>Three similar words, three unrelated things. Freshers get asked this almost every time.</p>
      <Table
        head={["", "What it is", "Used for"]}
        rows={[
          [<code key="a">final</code>, "A keyword on variables, methods and classes", "Can't reassign / can't override / can't extend"],
          [<code key="b">finally</code>, <>A block after <code>try</code></>, "Clean-up code that runs whether or not an exception was thrown"],
          [<code key="c">finalize()</code>, <>A method of <code>Object</code></>, <>Once called by the garbage collector before freeing an object. Deprecated since Java 9 and marked for removal; use try-with-resources instead</>],
        ]}
      />

      <Exercise
        title="Write it"
        hint={<>Extend <code>Exception</code> (not <code>RuntimeException</code>) so the compiler forces callers to deal with it.</>}
        solution={
          <Code
            id="ex-bank"
            code={`class InsufficientFundsException extends Exception {
    InsufficientFundsException(String message) { super(message); }
}
public class Main {
    static int withdraw(int balance, int amount) throws InsufficientFundsException {
        if (amount > balance)
            throw new InsufficientFundsException("need " + amount + ", have " + balance);
        return balance - amount;
    }
    public static void main(String[] args) {
        try {
            int left = withdraw(500, 200);
            System.out.println("left " + left);
            withdraw(left, 400);
        } catch (InsufficientFundsException e) {
            System.out.println("declined: " + e.getMessage());
        }
    }
}`}
            output={`left 300
declined: need 400, have 300`}
          />
        }
      >
        Write a checked <code>InsufficientFundsException</code> and a method <code>withdraw(balance, amount)</code> that throws
        it when the amount is too big. In <code>main</code>, withdraw 200 from 500, then 400 from what is left, and print the
        message when it fails.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Catch <code>NumberFormatException</code> and throw a new exception with the old one as its second argument.</>}
        solution={
          <Code
            id="ex-age"
            code={`public class Main {
    static int parseAge(String text) {
        try {
            int age = Integer.parseInt(text);
            if (age < 0) throw new IllegalArgumentException("age can't be negative: " + age);
            return age;
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("not a number: " + text, e);   // keep the cause
        }
    }
    public static void main(String[] args) {
        System.out.println(parseAge("19"));
        try {
            parseAge("nineteen");
        } catch (IllegalArgumentException e) {
            System.out.println(e.getMessage() + " | cause: " + e.getCause().getClass().getSimpleName());
        }
    }
}`}
            output={`19
not a number: nineteen | cause: NumberFormatException`}
          />
        }
      >
        Write <code>parseAge(String text)</code> that returns the age, or throws <code>IllegalArgumentException</code> for a
        negative number or for text that isn't a number. In the second case, chain the original{" "}
        <code>NumberFormatException</code> as the cause.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Implement <code>AutoCloseable</code> and put the object in the brackets after <code>try</code>.</>}
        solution={
          <>
            <Code
              id="ex-door"
              code={`class Door implements AutoCloseable {
    Door() { System.out.println("door opened"); }
    void walkThrough() { throw new IllegalStateException("tripped on the mat"); }
    @Override public void close() { System.out.println("door closed"); }
}
public class Main {
    public static void main(String[] args) {
        try (Door d = new Door()) {
            d.walkThrough();
        } catch (IllegalStateException e) {
            System.out.println("caught: " + e.getMessage());
        }
    }
}`}
              output={`door opened
door closed
caught: tripped on the mat`}
            />
            <p>The door is closed before the catch runs: try-with-resources closes the resource first.</p>
          </>
        }
      >
        Write a <code>Door</code> that prints "door opened" when created and "door closed" in <code>close()</code>. Its{" "}
        <code>walkThrough()</code> throws an <code>IllegalStateException</code>. Use try-with-resources so the door always
        closes, and predict the order of the three lines.
      </Exercise>

      <Recap
        items={[
          <>Exceptions are objects in a class hierarchy. A catch for a parent also catches its children.</>,
          <>An exception climbs the call stack, skipping the rest of each try, until a matching catch handles it.</>,
          <>
            <code>finally</code> always runs: normal end, <code>return</code>, or exception passing through.
          </>,
          <>Checked = catch or declare; unchecked = usually a bug or bad argument. It's a guideline with trade-offs, not a law.</>,
          <>Catch specific types before general ones; use multi-catch for shared handling. Never return from <code>finally</code>.</>,
          <>In real code: chain the cause, never swallow, prefer clear custom unchecked exceptions.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 4 · Cloning: shallow vs deep                                  */
/* ------------------------------------------------------------------ */

const CLONE_CODE = `import java.util.Arrays;

class Human implements Cloneable {             // marker interface: allows clone()
    int age;
    String name;
    int[] inventory;

    Human(int age, String name) {
        this.age = age; this.name = name;
        this.inventory = new int[]{3, 4, 5};
    }

    Human shallowCopy() {
        try {
            return (Human) super.clone();      // copies the fields as they are
        } catch (CloneNotSupportedException e) {
            throw new AssertionError(e);       // can't happen: Human is Cloneable
        }
    }

    @Override public Human clone() {           // public, and no throws clause
        try {
            Human twin = (Human) super.clone();
            twin.inventory = inventory.clone(); // deep: give the twin its own array
            return twin;
        } catch (CloneNotSupportedException e) {
            throw new AssertionError(e);       // can't happen: Human is Cloneable
        }
    }
}

public class Main {
    public static void main(String[] args) {
        Human kunal = new Human(34, "Kunal");

        Human shallow = kunal.shallowCopy();
        shallow.inventory[0] = 100;
        System.out.println("after shallow: " + Arrays.toString(kunal.inventory));

        kunal.inventory[0] = 3;                // reset
        Human deep = kunal.clone();
        deep.inventory[0] = 100;
        System.out.println("after deep:    " + Arrays.toString(kunal.inventory));
        System.out.println(deep.name + " " + (deep != kunal));
    }
}`;

const COPY_CTOR_CODE = `class Human {
    final int age;
    final String name;
    final int[] inventory;

    Human(int age, String name) {
        this.age = age; this.name = name;
        this.inventory = new int[]{3, 4, 5};
    }
    Human(Human other) {                       // copy constructor
        this.age = other.age;
        this.name = other.name;
        this.inventory = other.inventory.clone();
    }
}
// Human twin = new Human(kunal);
// twin.inventory[0] = 100;
// kunal.inventory is still [3, 4, 5]`;

// Heap picture: kunal, optionally shallow and deep, and the arrays they point to.
function Heap({
  kArr,
  shallow,
  deepArr,
  hot,
  printed,
}: {
  kArr: string;
  shallow?: "on" | "faded";
  deepArr?: string;
  hot?: "k" | "d";
  printed?: string;
}) {
  const obj = (x: number, name: string, tone: Tone, dashed?: boolean) => (
    <Box x={x} y={30} w={180} h={64} tone={tone} dashed={dashed} title={name} sub={['34, "Kunal", inventory ●']} />
  );
  return (
    <Svg w={660} h={printed ? 240 : 215} label="Objects and the arrays they point to">
      <T x={330} y={18} kind="lab">
        HEAP
      </T>
      {obj(20, "kunal", "blue")}
      {shallow && obj(240, "shallow", shallow === "on" ? "amber" : "plain", shallow === "faded")}
      {deepArr && obj(460, "deep", "green")}
      <Box x={35} y={150} w={150} h={44} tone={hot === "k" ? "red" : "blue"} title={kArr} />
      <Arrow from={[110, 94]} to={[110, 148]} tone="accent" head="accent" />
      {shallow && <Arrow d="M330 94 L330 120 L160 148" tone={shallow === "on" ? "red" : "plain"} head={shallow === "on" ? "red" : "plain"} dashed={shallow === "faded"} />}
      {deepArr && (
        <>
          <Box x={475} y={150} w={150} h={44} tone={hot === "d" ? "accent" : "green"} title={deepArr} />
          <Arrow from={[550, 94]} to={[550, 148]} tone="green" head="green" />
        </>
      )}
      {printed && (
        <T x={20} y={228} kind="g" anchor="start">
          {`prints: ${printed}`}
        </T>
      )}
    </Svg>
  );
}

function CloningBody() {
  return (
    <>
      <Scenario
        title="Copying a game character"
        cast={[
          ["Human", "a character: age, name, and an inventory array of item counts"],
          ["kunal", "the original character"],
          ["shallow", "a copy made with plain super.clone(): shares the inventory"],
          ["deep", "a copy that also clones the inventory: has its own"],
        ]}
      >
        <p>
          A game lets you duplicate your character. The copy has the same age and name and the same items. Then the copy
          picks up 100 potions. Does the original suddenly have 100 potions too? With a shallow copy, yes, because both
          characters hold the <em>same</em> inventory array. A deep copy gives the twin a bag of its own.
        </p>
      </Scenario>

      <Figure
        caption={
          <>
            Both versions copy the primitive and String fields. Strings are shared too, but they're immutable, so sharing them
            is harmless. Only the mutable array differs.
          </>
        }
      >
        <Svg w={640} h={230} label="Shallow copy shares the array, deep copy has its own">
          <T x={150} y={20} kind="lab">
            SHALLOW · super.clone()
          </T>
          <Box x={20} y={34} w={110} h={56} tone="blue" title="kunal" sub={["inventory ●"]} line={34} />
          <Box x={170} y={34} w={110} h={56} tone="amber" title="shallow" sub={["inventory ●"]} line="15,36" />
          <Box x={85} y={150} w={130} h={44} tone="red" title="[100, 4, 5]" line={37} />
          <Arrow from={[100, 90]} to={[140, 148]} tone="accent" head="accent" />
          <Arrow from={[200, 90]} to={[160, 148]} tone="accent" head="accent" />
          <T x={150} y={216}>
            one array, two owners
          </T>
          <T x={485} y={20} kind="lab">
            DEEP · copy the inner objects too
          </T>
          <Box x={350} y={34} w={110} h={56} tone="blue" title="kunal" sub={["inventory ●"]} line={34} />
          <Box x={510} y={34} w={110} h={56} tone="green" title="deep" sub={["inventory ●"]} line="23-24,41" />
          <Box x={340} y={150} w={130} h={44} tone="green" title="[3, 4, 5]" line={40} />
          <Box x={500} y={150} w={130} h={44} tone="green" title="[100, 4, 5]" line={42} />
          <Arrow from={[405, 90]} to={[405, 148]} tone="accent" head="accent" />
          <Arrow from={[565, 90]} to={[565, 148]} tone="accent" head="accent" />
          <T x={485} y={216}>
            each object has its own array
          </T>
        </Svg>
      </Figure>

      <h2>Change the copy, check the original</h2>
      <Stepper after={<Code code={CLONE_CODE} hl="15,21,24,27" output={`after shallow: [100, 4, 5]\nafter deep:    [3, 4, 5]\nKunal true`} />}>
        <Step line="8-10,34" caption={<><code>new Human(34, "Kunal")</code> runs the constructor, which creates the inventory array <code>[3, 4, 5]</code>.</>}>
          <Heap kArr="[3, 4, 5]" />
        </Step>
        <Step line="13-15,36" caption={<><code>super.clone()</code> makes a new object and copies each field as it is. <code>inventory</code> holds a reference, so the copy gets the same reference: one array, two owners.</>}>
          <Heap kArr="[3, 4, 5]" shallow="on" />
        </Step>
        <Step line="37" caption={<><code>shallow.inventory[0] = 100</code> follows shallow's reference and writes into the shared array.</>}>
          <Heap kArr="[100, 4, 5]" shallow="on" hot="k" />
        </Step>
        <Step line="38" caption={<>Printing <code>kunal.inventory</code> shows 100. We only touched the copy, but the original changed.</>}>
          <Heap kArr="[100, 4, 5]" shallow="on" hot="k" printed="after shallow: [100, 4, 5]" />
        </Step>
        <Step line="40" caption={<>Reset the shared array to 3. (The shallow copy still points at it; we're done with it.)</>}>
          <Heap kArr="[3, 4, 5]" shallow="faded" />
        </Step>
        <Step line="21-25,41" caption={<><code>kunal.clone()</code> starts with the same <code>super.clone()</code>, then line 24 replaces the twin's reference with <code>inventory.clone()</code>: a brand-new array.</>}>
          <Heap kArr="[3, 4, 5]" shallow="faded" deepArr="[3, 4, 5]" />
        </Step>
        <Step line="42" caption={<><code>deep.inventory[0] = 100</code> writes into deep's own array. Kunal's is untouched.</>}>
          <Heap kArr="[3, 4, 5]" shallow="faded" deepArr="[100, 4, 5]" hot="d" />
        </Step>
        <Step line="43-44" caption={<>Kunal still has <code>[3, 4, 5]</code>. <code>deep.name</code> is "Kunal" (the String is shared, safely), and <code>deep != kunal</code> because they are different objects.</>}>
          <Heap kArr="[3, 4, 5]" shallow="faded" deepArr="[100, 4, 5]" printed="after deep:    [3, 4, 5] · Kunal true" />
        </Step>
      </Stepper>

      <Points>
        <li>
          Without <code>implements Cloneable</code> on <L line={3} />, <code>super.clone()</code> throws{" "}
          <code>CloneNotSupportedException</code> at runtime (<code>java.lang.CloneNotSupportedException: Human</code>).{" "}
          <code>Cloneable</code> has no methods: it's a <em>marker interface</em>.
        </li>
        <li>
          <code>super.clone()</code> declares the checked <code>CloneNotSupportedException</code>. Since <code>Human</code>{" "}
          implements <code>Cloneable</code>, it can never actually happen. So the public <code>clone()</code> on{" "}
          <L line="21-29" /> drops the <code>throws</code> clause, catches it, and throws <code>AssertionError</code> ("this
          should be impossible"). Callers don't have to handle an exception that can't occur (<em>Effective Java</em>, item 13).
        </li>
        <li>
          <code>clone()</code> creates the object <strong>without calling any constructor</strong>, so validation you put
          in constructors is skipped.
        </li>
      </Points>

      <Callout kind="modern" title="Older Java vs. modern Java">
        <p>
          Older code often presents <code>clone()</code> as the faster alternative to a copy constructor. Modern guidance (
          <em>Effective Java</em>, item 13) prefers a <strong>copy constructor or static factory</strong>: no casts, no
          checked exception, no hidden constructor bypass, and it works with <code>final</code> fields. Know{" "}
          <code>clone()</code> for the interview; write copy constructors in real code.
        </p>
      </Callout>

      <Compare>
        <Side kind="plain" title="Interview answer · clone()">
          <p>
            <code>implements Cloneable</code>, override <code>clone()</code>, call <code>super.clone()</code>, cast, then
            deep-copy each mutable field by hand (<L line={24} />), and turn the impossible checked exception into an{" "}
            <code>AssertionError</code> (<L line="26-28" />).
          </p>
        </Side>
        <Side kind="good" title="Real code · copy constructor">
          <Code id="copy-ctor" file="Human.java" code={COPY_CTOR_CODE} hl="10-14" />
          <p>
            Same deep copy, with <code>final</code> fields and no cast. Run it and Kunal's inventory stays{" "}
            <code>[3, 4, 5]</code>.
          </p>
        </Side>
      </Compare>

      <Exercise
        title="Write it"
        hint={<>Strings are immutable, so share the name. The list is mutable, so make a new one.</>}
        solution={<Code id="ex-team" code={`import java.util.*;

class Team {
    final String name;
    final List<String> players;
    Team(String name, List<String> players) { this.name = name; this.players = new ArrayList<>(players); }
    Team(Team other) {                                   // copy constructor
        this.name = other.name;                          // String: immutable, safe to share
        this.players = new ArrayList<>(other.players);   // new list, same (immutable) Strings
    }
}
public class Main {
    public static void main(String[] args) {
        Team india = new Team("India", List.of("Rohit", "Virat"));
        Team copy = new Team(india);
        copy.players.add("Bumrah");
        System.out.println(india.players + " " + copy.players);
    }
}`} output="[Rohit, Virat] [Rohit, Virat, Bumrah]" />}
      >
        Write a <code>Team</code> with a <code>name</code> and a <code>{"List<String>"}</code> of players, plus a copy
        constructor. Copy India's team, add a player to the copy, and show the original list didn't change.
      </Exercise>
      <Exercise
        title="Write it"
        hint={<>Same shape as <code>Human.clone()</code>: <code>super.clone()</code>, cast, replace the list, catch, throw{" "}
          <code>AssertionError</code>.</>}
        solution={<Code id="ex-playlist" code={`import java.util.*;

class Playlist implements Cloneable {
    String title;
    ArrayList<String> songs = new ArrayList<>();

    Playlist(String title) { this.title = title; }

    @Override public Playlist clone() {
        try {
            Playlist copy = (Playlist) super.clone();
            copy.songs = new ArrayList<>(songs);         // deep: its own list
            return copy;
        } catch (CloneNotSupportedException e) {
            throw new AssertionError(e);
        }
    }
}
public class Main {
    public static void main(String[] args) {
        Playlist road = new Playlist("Road trip");
        road.songs.add("Kun Faya Kun");
        Playlist mine = road.clone();
        mine.songs.add("Tum Hi Ho");
        System.out.println(road.songs + " " + mine.songs);
    }
}`} output="[Kun Faya Kun] [Kun Faya Kun, Tum Hi Ho]" />}
      >
        Write <code>Playlist implements Cloneable</code> with a title and an <code>{"ArrayList<String>"}</code> of songs.
        Override a public <code>clone()</code> with no <code>throws</code> clause that deep-copies the list. Clone a playlist,
        add a song to the clone, and print both lists.
      </Exercise>

      <Recap
        items={[
          <>A shallow copy copies references, so inner mutable objects are shared between original and copy.</>,
          <>A deep copy also copies those inner objects. Change the copy and the original stays the same.</>,
          <>
            <code>super.clone()</code> needs <code>Cloneable</code> and skips constructors. A public <code>clone()</code> catches
            the impossible <code>CloneNotSupportedException</code> and throws <code>AssertionError</code>.
          </>,
          <>Prefer a copy constructor in real code. Immutable fields like Strings can safely be shared.</>,
        ]}
      />
    </>
  );
}

export const GENERICS: Lesson[] = [
  {
    id: "generics",
    title: "Generics & a Custom ArrayList",
    module: "OOP 6 · Generics, Lambdas, Exceptions",
    heading: "Generics, built from a custom ArrayList",
    lede: (
      <>
        Build your own ArrayList for <code>int</code>, hit the wall of "it only stores ints", then use generics to fix it.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: GenericsBody,
  },
  {
    id: "comparing-lambdas",
    title: "Comparable, Comparator & Lambdas",
    module: "OOP 6 · Generics, Lambdas, Exceptions",
    heading: "Comparing objects, and lambdas",
    lede: (
      <>
        <code>kunal &gt; rahul</code> means nothing to Java. You tell it how to compare, either inside the class (
        <code>Comparable</code>) or from outside (<code>Comparator</code>), and a lambda is the shortest way to write the
        second.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: ComparingBody,
  },
  {
    id: "exceptions",
    title: "Exception Handling",
    module: "OOP 6 · Generics, Lambdas, Exceptions",
    lede: (
      <>
        Exceptions are objects too: classes in a hierarchy, which is exactly why <code>catch</code> order matters.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: ExceptionsBody,
  },
  {
    id: "cloning",
    title: "Cloning: Shallow vs Deep",
    module: "OOP 6 · Generics, Lambdas, Exceptions",
    heading: "Cloning: shallow vs deep copy",
    lede: (
      <>
        Copying an object is easy. Copying the objects <em>inside</em> it is the part people forget.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate → Advanced
      </span>
    ),
    Body: CloningBody,
  },
];
