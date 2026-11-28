import { Children, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import { cx } from "../../cx";
import { Arrow, Box, Callout, Code, Figure, L, QA, Recap, Svg, T, Trap, type Lesson } from "../kit";
import { CHECKS, CHECK_IDS, CHECK_TOTAL, loadChecks, saveChecks } from "../checks";

/* ------------------------------------------------------------------ */
/* Interview traps: predict-the-output cards, filterable by module    */
/* ------------------------------------------------------------------ */

// Every snippet below was compiled and run on Java 26; outputs and compiler
// messages are pasted from those runs.

const Q = "Predict the output, or say why it won't compile.";

/** Filter chips over a list of <Trap tag> cards. */
function TrapList({ children }: { children: ReactNode }) {
  const [on, setOn] = useState("all");
  const traps = Children.toArray(children).filter(isValidElement) as ReactElement<{ tag?: string }>[];
  const tags = [...new Set(traps.map((t) => t.props.tag ?? ""))].sort();
  return (
    <>
      <div className="filter-row" role="group" aria-label="Filter traps by module">
        {["all", ...tags].map((t) => (
          <button key={t} type="button" aria-pressed={on === t} className={cx("filter-chip", on === t && "is-on")} onClick={() => setOn(t)}>
            {t === "all" ? `All ${traps.length}` : t}
          </button>
        ))}
      </div>
      {traps.filter((t) => on === "all" || t.props.tag === on)}
    </>
  );
}

const T01 = `public class Main {
    static void swap(Integer a, Integer b) {
        Integer temp = a;
        a = b;
        b = temp;
    }
    public static void main(String[] args) {
        Integer a = 10, b = 20;
        swap(a, b);
        System.out.println(a + " " + b);
    }
}`;

const T02 = `class Student {
    String name;
    Student(String name) {
        name = name;          // which 'name' is which?
    }
}
public class Main {
    public static void main(String[] args) {
        Student s = new Student("Kunal");
        System.out.println(s.name);
    }
}`;

const T03 = `class Student { String name = "Kunal"; }
public class Main {
    public static void main(String[] args) {
        Student one = new Student();
        Student two = one;          // copies the reference, not the object
        two.name = "Rahul";
        System.out.println(one.name);
    }
}`;

const T04 = `class Student {
    String name;
    Student(String name) { this.name = name; }
}
public class Main {
    public static void main(String[] args) {
        Student s = new Student();
    }
}`;

const T05 = `class A { String name = "Kunal"; }
public class Main {
    public static void main(String[] args) {
        final A obj = new A();
        obj.name = "Rahul";         // allowed?
        System.out.println(obj.name);
        // obj = new A();           // this line would NOT compile
    }
}`;

const T06 = `class Student {
    static int created = 0;
    String name;
    Student() { this("default person"); }
    Student(String name) { this.name = name; created++; }
}
public class Main {
    public static void main(String[] args) {
        Student s = new Student();
        System.out.println(s.name + " | objects: " + Student.created);
    }
}`;

const T07 = `class Human {
    static void message() { System.out.println("Hello world"); }
}
public class Main {
    public static void main(String[] args) {
        Human h = null;
        h.message();
    }
}`;

const T08 = `class Human {
    static long population;
    String name;
    Human(String name) { this.name = name; population++; }
}
public class Main {
    public static void main(String[] args) {
        Human kunal = new Human("Kunal");
        Human rahul = new Human("Rahul");
        System.out.println(kunal.population + " " + Human.population);
    }
}`;

const T09 = `public class Main {
    class Test {              // not static
        String name;
        Test(String name) { this.name = name; }
    }
    public static void main(String[] args) {
        Test a = new Test("Kunal");
    }
}`;

const T10 = `class Config {
    static int a = 4;
    static int b;
    static {
        System.out.println("static block");
        b = a * 5;
    }
    Config() { System.out.println("constructor"); }
}
public class Main {
    public static void main(String[] args) {
        System.out.println("main starts");
        System.out.println(Config.b);
        new Config();
        new Config();
    }
}`;

const T11 = `class Box { double w = 2; }
class BoxWeight extends Box { double weight = 8; }
public class Main {
    public static void main(String[] args) {
        Box box = new BoxWeight();
        System.out.println(box.w);
        System.out.println(box.weight);
    }
}`;

const T12 = `class Box { }
class BoxWeight extends Box { double weight; }
public class Main {
    public static void main(String[] args) {
        BoxWeight b = new Box();
    }
}`;

const T13 = `class Parent {
    String name = "Parent";
    String getName() { return name; }
}
class Child extends Parent {
    String name = "Child";
    @Override String getName() { return name; }
}
public class Main {
    public static void main(String[] args) {
        Parent p = new Child();
        System.out.println(p.name);
        System.out.println(p.getName());
    }
}`;

const T14 = `class Box {
    static void greeting() { System.out.println("Box greeting"); }
}
class BoxWeight extends Box {
    static void greeting() { System.out.println("BoxWeight greeting"); }
}
public class Main {
    public static void main(String[] args) {
        Box b = new BoxWeight();
        b.greeting();
        BoxWeight.greeting();
    }
}`;

const T15 = `public class Main {
    static void test(double a) { System.out.println("double " + a); }
    static void test(long a)   { System.out.println("long " + a); }
    static void test(Integer a){ System.out.println("Integer " + a); }
    public static void main(String[] args) {
        int i = 88;
        test(i);
    }
}`;

const T16 = `public class Main {
    static void print(Object o) { System.out.println("Object version"); }
    static void print(String s) { System.out.println("String version"); }
    public static void main(String[] args) {
        Object o = "hello";
        print(o);
        print("hello");
        print(null);
    }
}`;

const T17 = `class Parent {
    Parent() { show(); }
    void show() { System.out.println("Parent show"); }
}
class Child extends Parent {
    String name = "Kunal";
    @Override void show() { System.out.println("Child show, name = " + name); }
}
public class Main {
    public static void main(String[] args) {
        new Child();
    }
}`;

const T18 = `class Parent {
    private void secret() { System.out.println("Parent secret"); }
    void callSecret() { secret(); }
}
class Child extends Parent {
    void secret() { System.out.println("Child secret"); }
}
public class Main {
    public static void main(String[] args) {
        Parent p = new Child();
        p.callSecret();
    }
}`;

const T19 = `class Parent {
    public void show() { }
}
class Child extends Parent {
    @Override
    protected void show() { }
}
public class Main {
    public static void main(String[] args) { }
}`;

const T20 = `class Parent {
    static { System.out.println("1 Parent static block"); }
    { System.out.println("3 Parent instance block"); }
    Parent() { System.out.println("4 Parent constructor"); }
}
class Child extends Parent {
    static { System.out.println("2 Child static block"); }
    { System.out.println("5 Child instance block"); }
    Child() { System.out.println("6 Child constructor"); }
}
public class Main {
    public static void main(String[] args) {
        new Child();
        System.out.println("--- second object ---");
        new Child();
    }
}`;

const T21 = `class Animal { }
class Dog extends Animal { }
class Cat extends Animal { }
public class Main {
    public static void main(String[] args) {
        Animal a = new Cat();
        System.out.println(a instanceof Dog);
        Dog d = (Dog) a;     // compiles!
        System.out.println("never printed");
    }
}`;

const T22 = `// ===== one/Base.java =====
package one;
public class Base {
    protected void display() { System.out.println("in Base"); }
}

// ===== two/Derived.java =====
package two;
import one.Base;
public class Derived extends Base {
    public void show() {
        display();                 // OK: inherited, through this
        new Derived().display();   // OK: through a Derived reference
        new Base().display();      // ???
    }
    public static void main(String[] args) { new Derived().show(); }
}`;

const T23 = `import java.util.*;
class Student {
    int roll;
    Student(int roll) { this.roll = roll; }
    @Override public boolean equals(Object o) {
        return o instanceof Student s && s.roll == roll;
    }
    // hashCode() NOT overridden
}
public class Main {
    public static void main(String[] args) {
        Student a = new Student(12), b = new Student(12);
        System.out.println(a.equals(b));
        Set<Student> set = new HashSet<>(List.of(a, b));
        System.out.println(set.size());
        System.out.println(set.contains(new Student(12)));
    }
}`;

const T24 = `public class Main {
    public static void main(String[] args) {
        String a = "Kunal";
        String b = "Kunal";
        String c = new String("Kunal");
        System.out.println(a == b);
        System.out.println(a == c);
        System.out.println(a.equals(c));
    }
}`;

const T25 = `public class Main {
    public static void main(String[] args) {
        Integer a = 127, b = 127;
        Integer c = 128, d = 128;
        System.out.println(a == b);
        System.out.println(c == d);
        System.out.println(c.equals(d));
    }
}`;

const T26 = `class Demo { }
public class Main {
    public static void main(String[] args) {
        Demo d = new Demo();
        System.out.println(d);                                  // ClassName@hex
        System.out.println(Integer.toHexString(d.hashCode()));  // same hex
        String s1 = new String("hi"), s2 = new String("hi");
        System.out.println(s1.hashCode() == s2.hashCode());     // different objects
    }
}`;

const T27 = `abstract class Parent {
    int age;
    Parent(int age) { this.age = age; System.out.println("Parent constructor"); }
    abstract void career();
}
class Son extends Parent {
    Son(int age) { super(age); System.out.println("Son constructor"); }
    void career() { System.out.println("doctor"); }
}
public class Main {
    public static void main(String[] args) {
        Parent p = new Son(30);
        System.out.println(p.age);
        p.career();
    }
}`;

const T28 = `import java.util.*;
public class Main {
    public static void main(String[] args) {
        Object[] boxes = new String[2];              // arrays: allowed
        List<Object> list = new ArrayList<String>(); // generics: allowed?
        boxes[0] = 42;
    }
}`;

const T29 = `interface A { default void fun() { System.out.println("A"); } }
interface B { default void fun() { System.out.println("B"); } }
public class Main implements A, B {
    public static void main(String[] args) {
        new Main().fun();
    }
}`;

const T30 = `public class Main {
    public static void main(String[] args) {
        Integer stock = null;                 // not counted yet
        boolean open = false;
        Integer shown = open ? 0 : stock;     // both sides "look" like Integer
        System.out.println(shown);
    }
}`;

const T31 = `public class Main {
    public static void main(String[] args) {
        try {
            System.out.println(5 / 0);
        } catch (Exception e) {
            System.out.println("general");
        } catch (ArithmeticException e) {
            System.out.println("arithmetic");
        }
    }
}`;

const T32 = `public class Main {
    static int test() {
        try {
            return 1;
        } finally {
            System.out.println("finally runs");
        }
    }
    public static void main(String[] args) {
        System.out.println(test());
    }
}`;

const T33 = `class Human implements Cloneable {
    String name = "Kunal";
    int[] arr = {3, 4, 5};
    @Override public Human clone() {
        try { return (Human) super.clone(); }                 // default: shallow
        catch (CloneNotSupportedException e) { throw new AssertionError(e); }
    }
}
public class Main {
    public static void main(String[] args) {
        Human kunal = new Human();
        Human twin = kunal.clone();
        twin.arr[0] = 100;
        System.out.println(kunal.arr[0]);
        System.out.println(kunal == twin);
    }
}`;

const T34 = `class Student implements Comparable<Student> {
    float marks;
    Student(float marks) { this.marks = marks; }
    @Override public int compareTo(Student o) {
        return (int) (this.marks - o.marks);      // a common way to write it
    }
}
public class Main {
    public static void main(String[] args) {
        Student a = new Student(89.76f), b = new Student(89.50f);
        System.out.println(a.compareTo(b));
        System.out.println(Float.compare(a.marks, b.marks));
    }
}`;

const T35 = `public class Main {
    enum Week {
        MON, TUE, WED;
        Week() { System.out.println("constructor for " + this); }
    }
    public static void main(String[] args) {
        System.out.println("start");
        Week w = Week.TUE;
        System.out.println(w.ordinal() + " " + Week.valueOf("WED"));
        Week again = Week.MON;
    }
}`;

const T36 = `import java.util.*;
class Cake {
    String name;
    Cake(String name) { this.name = name; }
}
public class Main {
    public static void main(String[] args) {
        Set<Cake> menu = new TreeSet<>();
        menu.add(new Cake("vanilla"));
        System.out.println(menu.size());
    }
}`;

const T37 = `import java.util.*;
public class Main {
    public static void main(String[] args) {
        List<Integer> list = new ArrayList<>(List.of(1, 2, 3));
        list.remove(1);
        System.out.println(list);
    }
}`;

const T38 = `import java.util.*;
public class Main {
    static void print(List<String> list)  { System.out.println("strings"); }
    static void print(List<Integer> list) { System.out.println("integers"); }
    public static void main(String[] args) { }
}`;

const T39 = `import java.util.*;
record Team(String name, List<String> members) { }
public class Main {
    public static void main(String[] args) {
        List<String> people = new ArrayList<>(List.of("Kunal"));
        Team t = new Team("A", people);
        people.add("Rahul");
        t.members().add("Arpit");
        System.out.println(t);
    }
}`;

const T40 = `interface Engine { void start(); }
class Car implements Engine {
    public void start() { System.out.println("start"); }
    public void honk()  { System.out.println("honk"); }
}
public class Main {
    public static void main(String[] args) {
        Engine e = new Car();
        e.start();
        e.honk();
    }
}`;

const T41 = `public class Main {
    public static void main(String[] args) {
        String s1 = "Java";
        String s2 = "Ja";
        final String s3 = "Ja";
        System.out.println(s1 == "Ja" + "va");
        System.out.println(s1 == s2 + "va");
        System.out.println(s1 == s3 + "va");
    }
}`;

const T42 = `public class Main {
    public static void main(String[] args) {
        StringBuilder a = new StringBuilder("Kunal");
        StringBuilder b = new StringBuilder("Kunal");
        System.out.println(a.equals(b));
        System.out.println(a.toString().equals(b.toString()));
        System.out.println(a.compareTo(b) == 0);
    }
}`;

const T43 = `import java.util.*;
public class Main {
    public static void main(String[] args) {
        List<String> queue = new ArrayList<>(List.of("Asha", "Ravi", "Kabir", "Meera"));
        for (String name : queue) {
            if (name.equals("Ravi")) queue.remove(name);
        }
        System.out.println(queue);
    }
}`;

const T44 = `import java.util.*;
public class Main {
    public static void main(String[] args) {
        List<String> menu = Arrays.asList("bun", "cake");
        menu.set(0, "tea");
        System.out.println(menu);
        menu.add("donut");
        System.out.println(menu);
    }
}`;

const T45 = `public class Main {
    static int test() {
        try {
            return 1;
        } finally {
            return 2;
        }
    }
    public static void main(String[] args) {
        System.out.println(test());
    }
}`;

const T46 = `import java.util.*;
public class Main {
    public static void main(String[] args) {
        List<String> combo = new ArrayList<>(List.of("bun"));
        Map<List<String>, Integer> price = new HashMap<>();
        price.put(combo, 40);
        combo.add("tea");                     // the key changes after it went in
        System.out.println(price.get(combo));
        System.out.println(price.get(List.of("bun")));
        System.out.println(price.size());
    }
}`;

const T16B = `public class Main {
    static void print(Object o) { System.out.println("Object version"); }
    static void print(String s) { System.out.println("String version"); }
    static void print(Integer i) { System.out.println("Integer version"); }
    public static void main(String[] args) {
        print(null);
    }
}`;

const T28B = `public class Main {
    public static void main(String[] args) {
        Object[] boxes = new String[2];
        boxes[0] = 42;
        System.out.println("never printed");
    }
}`;

// Built once, outside the component, so the lesson heading can count the cards.
const TRAP_LIST = (
      <TrapList>
      <Trap n={1} tag="OOP 1" q={Q} title="Swapping two Integer objects" code={T01} output={"10 20"}>
        <p>Java is always pass-by-value. For objects, the value copied into the method is the reference. <code>swap</code> only re-points its own local copies <code>a</code> and <code>b</code>; the caller's variables never change. A common explanation blames this on <code>Integer</code> being a <code>final</code> class, but <code>final class</code> only stops subclassing. The real reasons are pass-by-value plus the fact that <code>Integer</code> is immutable, so there is no setter you could call instead.</p>
        <Figure caption={<>Inside <code>swap</code> the copies point the other way (dashed). <code>main</code>'s <code>a</code> and <code>b</code> never moved, so it prints <code>10 20</code>.</>}>
          <Svg w={580} h={170} label="main's variables and swap's copies pointing at two Integer objects">
            <Box x={10} y={16} w={180} h={60} tone="blue" label="MAIN'S VARIABLES" title="a, b" line={8} code="trap-1" />
            <Box x={10} y={94} w={180} h={60} tone="amber" label="SWAP'S COPIES" title="a, b" line="2-5" code="trap-1" />
            <Box x={420} y={24} w={150} h={44} title="Integer 10" />
            <Box x={420} y={102} w={150} h={44} title="Integer 20" />
            <Arrow from={[190, 38]} to={[418, 42]} tone="green" head="green" label="a" />
            <Arrow from={[190, 56]} to={[418, 116]} tone="green" head="green" label="b" labelAt={[300, 76]} />
            <Arrow from={[190, 114]} to={[418, 128]} tone="red" head="red" dashed label="a" labelAt={[300, 132]} />
            <Arrow from={[190, 134]} to={[418, 56]} tone="red" head="red" dashed label="b" labelAt={[250, 104]} />
          </Svg>
        </Figure>
      </Trap>
      <Trap n={2} tag="OOP 1" q={Q} title={<>Forgetting <code>this</code> in a constructor</>} code={T02} output={"null"}>
        <p>Inside the constructor the parameter <code>name</code> shadows the field. <code>name = name</code> assigns the parameter to itself, so the field keeps its default value <code>null</code>. Write <code>this.name = name</code>.</p>
      </Trap>
      <Trap n={3} tag="OOP 1" q={Q} title="Two references, one object" code={T03} output={"Rahul"}>
        <p><code>two = one</code> does not create a copy. Both variables point to the same object on the heap, so a change made through either is seen through both.</p>
        <Figure caption={<>One object, two arrows. <L line={6} code="trap-3" /> changes it through <code>two</code>; reading through <code>one</code> sees the change.</>}>
          <Svg w={540} h={140} label="Two references pointing at one Student object">
            <Box x={10} y={16} w={130} h={44} title="one" line={4} code="trap-3" />
            <Box x={10} y={80} w={130} h={44} title="two" line={5} code="trap-3" />
            <Box x={300} y={38} w={230} h={64} tone="blue" label="ONE STUDENT OBJECT" title={'name = "Rahul"'} line={6} code="trap-3" />
            <Arrow from={[140, 38]} to={[298, 62]} tone="accent" head="accent" />
            <Arrow from={[140, 102]} to={[298, 80]} tone="accent" head="accent" />
          </Svg>
        </Figure>
      </Trap>
      <Trap n={4} tag="OOP 1" q={Q} title="The default constructor disappears" code={T04} outputKind="compile" output={"Main.java:7: error: constructor Student in class Student cannot be applied to given types;\n        Student s = new Student();\n                    ^\n  required: String\n  found:    no arguments\n  reason: actual and formal argument lists differ in length\n1 error"}>
        <p>Java adds a no-argument constructor only when a class declares no constructor at all. As soon as you write any constructor, the free one is gone, so <code>new Student()</code> no longer compiles. Add <code>{"Student() {}"}</code> yourself if you need it.</p>
      </Trap>
      <Trap n={5} tag="OOP 1" q={Q} title={<>Changing a <code>final</code> object</>} code={T05} output={"Rahul"}>
        <p><code>final</code> on a reference locks the reference, not the object. You cannot point <code>obj</code> at a new object, but you can change the fields of the object it already points to.</p>
      </Trap>
      <Trap n={6} tag="OOP 1" q={Q} title={<>Does <code>this(...)</code> create a second object?</>} code={T06} output={"default person | objects: 1"}>
        <p><code>this(...)</code> runs another constructor on the <em>same</em> object; it does not create a new one. (It's often described as internally being like <code>new Student(...)</code>. Treat that as an analogy only: only one object is ever created.)</p>
      </Trap>
      <Trap n={7} tag="OOP 2" q={Q} title={<>Calling a static method through <code>null</code></>} code={T07} output={"Hello world"}>
        <p>Static methods belong to the class. The compiler turns <code>h.message()</code> into <code>Human.message()</code> using the reference's declared type, so the <code>null</code> value is never used and there is no NullPointerException. IDEs warn about this style for exactly that reason.</p>
      </Trap>
      <Trap n={8} tag="OOP 2" q={Q} title="A static counter shared by every object" code={T08} output={"2 2"}>
        <p>There is one <code>population</code> for the whole class, not one per object. Reading it through <code>kunal</code> or through <code>Human</code> gives the same value. Prefer <code>Human.population</code>, because it makes the sharing obvious.</p>
        <Figure caption={<>Each object has its own <code>name</code>, but there is one <code>population</code>, stored with the class.</>}>
          <Svg w={560} h={170} label="Two Human objects sharing one static population field">
            <Box x={170} y={12} w={220} h={56} tone="accent" label="CLASS HUMAN · ONE COPY" title="population = 2" line="2,4" code="trap-8" />
            <Box x={10} y={110} w={210} h={50} label="KUNAL" title={'name = "Kunal"'} line={8} code="trap-8" />
            <Box x={340} y={110} w={210} h={50} label="RAHUL" title={'name = "Rahul"'} line={9} code="trap-8" />
            <Arrow from={[115, 108]} to={[230, 70]} dashed label="shares" labelAt={[150, 84]} />
            <Arrow from={[445, 108]} to={[330, 70]} dashed label="shares" labelAt={[410, 84]} />
          </Svg>
        </Figure>
      </Trap>
      <Trap n={9} tag="OOP 2" q={Q} title={<>Creating an inner class from <code>main</code></>} code={T09} outputKind="compile" output={"Main.java:7: error: non-static variable this cannot be referenced from a static context\n        Test a = new Test(\"Kunal\");\n                 ^\n1 error"}>
        <p>A non-static inner class needs an instance of the outer class, and a static method like <code>main</code> has none. Fix it by declaring <code>static class Test</code>, or by writing <code>new Main().new Test("Kunal")</code>. Only nested classes can be static; a top-level class cannot.</p>
      </Trap>
      <Trap n={10} tag="OOP 2" q={Q} title="When does a static block run?" code={T10} output={"main starts\nstatic block\n20\nconstructor\nconstructor"}>
        <p>The static block runs once, when the class is first used (here, on the first read of <code>Config.b</code>), not when <code>main</code> starts and not once per object. Constructors run once per <code>new</code>.</p>
      </Trap>
      <Trap n={11} tag="OOP 3" q={Q} title="Parent reference, child object" code={T11} outputKind="compile" output={"Main.java:7: error: cannot find symbol\n        System.out.println(box.weight);\n                              ^\n  symbol:   variable weight\n  location: variable box of type Box\n1 error"}>
        <p>The <b>reference type</b> decides what you may access. <code>box</code> is typed <code>Box</code>, and <code>Box</code> has no <code>weight</code>, so this fails to compile even though the object really is a <code>BoxWeight</code>.</p>
      </Trap>
      <Trap n={12} tag="OOP 3" q={Q} title="Child reference, parent object" code={T12} outputKind="compile" output={"Main.java:5: error: incompatible types: Box cannot be converted to BoxWeight\n        BoxWeight b = new Box();\n                      ^\n1 error"}>
        <p>A <code>BoxWeight</code> reference promises a <code>weight</code> field, but a plain <code>Box</code> object doesn't have one, so the compiler refuses. Every <code>BoxWeight</code> is a <code>Box</code>; not every <code>Box</code> is a <code>BoxWeight</code>.</p>
      </Trap>
      <Trap n={13} tag="OOP 3" q={Q} title="Are fields polymorphic?" code={T13} output={"Parent\nChild"}>
        <p>Polymorphism applies to overridden <b>methods</b>, not fields. <code>p.name</code> is chosen by the reference type (<code>Parent</code>) at compile time. <code>p.getName()</code> is chosen by the object type (<code>Child</code>) at runtime. The child's field only <em>hides</em> the parent's.</p>
        <Figure caption={<>A <code>Child</code> object holds <em>two</em> <code>name</code> fields. The field read follows the reference type; the method call follows the object.</>}>
          <Svg w={620} h={190} label="A Parent reference to a Child object with two name fields">
            <Box x={10} y={62} w={130} h={50} tone="accent" title="Parent p" line={11} code="trap-13" />
            <rect className="sv-plain" x={240} y={10} width={370} height={170} rx={12} />
            <T x={425} y={32} kind="tm">new Child()</T>
            <Box x={260} y={44} w={330} h={56} tone="blue" label="PARENT PART" title={'name = "Parent"'} line={2} code="trap-13" />
            <Box x={260} y={110} w={330} h={56} tone="green" label="CHILD PART" title={'name = "Child"   getName()'} line="6-7" code="trap-13" />
            <Arrow from={[140, 78]} to={[258, 72]} tone="accent" head="accent" label="p.name" labelAt={[198, 66]} />
            <Arrow from={[140, 98]} to={[258, 138]} tone="green" head="green" label="p.getName()" labelAt={[190, 134]} />
          </Svg>
        </Figure>
      </Trap>
      <Trap n={14} tag="OOP 3" q={Q} title="Overriding a static method" code={T14} output={"Box greeting\nBoxWeight greeting"}>
        <p>Static methods are inherited but cannot be overridden; redeclaring one is <b>method hiding</b>. The call is bound at compile time to the reference type, so <code>b.greeting()</code> runs <code>Box</code>'s version. Adding <code>@Override</code> to the child's method would be a compile error.</p>
        <Figure caption={<>Static calls are bound to the declared type. The <code>BoxWeight</code> object is never consulted.</>}>
          <Svg w={600} h={110} label="The compiler rewrites b.greeting() to Box.greeting()">
            <Box x={10} y={20} w={170} h={56} label="YOU WRITE" title="b.greeting()" line={10} code="trap-14" />
            <Box x={240} y={20} w={190} h={56} tone="accent" label="COMPILER EMITS" title="Box.greeting()" line={2} code="trap-14" />
            <Box x={470} y={20} w={120} h={56} tone="green" label="PRINTS" title="Box greeting" />
            <Arrow from={[180, 48]} to={[238, 48]} />
            <Arrow from={[430, 48]} to={[468, 48]} />
            <T x={300} y={100}>b is declared as Box, so Box's static method is chosen</T>
          </Svg>
        </Figure>
      </Trap>
      <Trap n={15} tag="OOP 3" q={Q} title="Overloading with type promotion" code={T15} output={"long 88"}>
        <p>There's no <code>test(int)</code>, so Java searches in three phases (JLS 15.12.2): first exact match or <b>widening</b> (<code>int</code> to <code>long</code> beats <code>int</code> to <code>double</code>, because it's the more specific fit), then the same plus <b>boxing</b> (<code>Integer</code>), then the same plus varargs. Phase 1 already finds <code>test(long)</code>, so boxing is never tried. See <a href="#/oop-java/polymorphism">Polymorphism</a>.</p>
      </Trap>
      <Trap n={16} tag="OOP 3" q={Q} title="Overloading is decided at compile time" code={T16} output={"Object version\nString version\nString version"}>
        <p>The overload is chosen from the <b>declared</b> type at compile time, so <code>o</code> (declared <code>Object</code>) picks the Object version even though it holds a String. </p>
        <p><code>print(null)</code> is the odd one. <code>null</code> fits both versions, because it can stand for any object. When several versions fit, Java picks the <b>most specific</b> one: the one whose parameter type is a child of the other's. Every <code>String</code> is an <code>Object</code>, but not every <code>Object</code> is a <code>String</code>, so <code>String</code> is more specific and wins.</p>
        <p>If there is no single winner, the call doesn't compile. Add a <code>print(Integer)</code> next to <code>print(String)</code> and neither is a child of the other:</p>
        <Code id="trap-16b" code={T16B} hl="6" outputKind="compile" output={"Main.java:6: error: reference to print is ambiguous\n        print(null);\n        ^\n  both method print(String) in Main and method print(Integer) in Main match\n1 error"} />
      </Trap>
      <Trap n={17} tag="OOP 3" q={Q} title="Calling an overridable method from a constructor" code={T17} output={"Child show, name = null"}>
        <p>The parent constructor runs <em>before</em> the child's field initialisers. Dynamic dispatch still sends <code>show()</code> to <code>Child</code>, which reads <code>name</code> before it has been set. Never call overridable methods from a constructor.</p>
      </Trap>
      <Trap n={18} tag="OOP 3" q={Q} title="Overriding a private method" code={T18} output={"Parent secret"}>
        <p>Private methods are not inherited, so <code>Child.secret()</code> is a brand-new method, not an override. Calls inside <code>Parent</code> stay bound to <code>Parent.secret()</code>. Putting <code>@Override</code> on the child's method would fail to compile.</p>
      </Trap>
      <Trap n={19} tag="OOP 3" q={Q} title="Making an overriding method less visible" code={T19} outputKind="compile" output={"Main.java:6: error: show() in Child cannot override show() in Parent\n    protected void show() { }\n                   ^\n  attempting to assign weaker access privileges; was public\n1 error"}>
        <p>An override may keep or widen access (<code>protected</code> to <code>public</code>) but never narrow it. Otherwise code holding a <code>Parent</code> reference could call a method the <code>Child</code> refused to expose.</p>
      </Trap>
      <Trap n={20} tag="OOP 3" q={Q} title="Initialisation order across a hierarchy" code={T20} output={"1 Parent static block\n2 Child static block\n3 Parent instance block\n4 Parent constructor\n5 Child instance block\n6 Child constructor\n--- second object ---\n3 Parent instance block\n4 Parent constructor\n5 Child instance block\n6 Child constructor"}>
        <p>Static blocks run once, parent first, when the classes are first initialised (first used), not merely loaded. For every object: the parent's instance blocks and constructor run, then the child's. That's why <code>super(...)</code> has to happen before the child's own setup.</p>
      </Trap>
      <Trap n={21} tag="OOP 3" q={Q} title="Downcasting to the wrong type" code={T21} outputKind="runtime" output={"false\nException in thread \"main\" java.lang.ClassCastException: class Cat cannot be cast to class Dog (Cat and Dog are in unnamed module of loader 'app')\n\tat Main.main(Main.java:8)"}>
        <p>The compiler allows the cast because an <code>Animal</code> <em>might</em> be a <code>Dog</code>. At runtime the JVM checks the real object, finds a <code>Cat</code>, and throws <code>ClassCastException</code>. Check with <code>instanceof</code> first.</p>
      </Trap>
      <Trap n={22} tag="OOP 4" q="Two files in two packages, shown as one snippet. Predict the output, or say why it won't compile." title={<><code>protected</code> from another package</>} code={T22} outputKind="compile" output={"two/Derived.java:7: error: display() has protected access in Base\n        new Base().display();      // ???\n                  ^\n1 error"}>
        <p>In a different package, a subclass can use a protected member only through its <b>own</b> type (<code>this</code>, or a <code>Derived</code> reference). Going through a plain <code>Base</code> object is blocked, because that object could be some other subclass the <code>Derived</code> author knows nothing about. This is the most-missed rule about <code>protected</code>.</p>
      </Trap>
      <Trap n={23} tag="OOP 4" q={Q} title={<><code>equals()</code> without <code>hashCode()</code></>} code={T23} output={"true\n2\nfalse"}>
        <p>The contract says equal objects <b>must</b> have equal hash codes. <code>HashSet</code> looks in the bucket for the hash code first, so objects that are "equal" but land in different buckets are stored twice and can't be found. Always override both. (Overriding only <code>equals</code> is a common beginner mistake.)</p>
        <Figure caption={<>Without <code>hashCode()</code>, each object gets its own hash, so the two "equal" students land in different buckets and the lookup searches a third. Bucket numbers are illustrative.</>}>
          <Svg w={600} h={180} label="HashSet buckets with two equal students in different buckets">
            <Box x={10} y={14} w={170} h={42} title="a · roll 12" line={12} code="trap-23" />
            <Box x={10} y={68} w={170} h={42} title="b · roll 12" line={12} code="trap-23" />
            <Box x={10} y={122} w={170} h={42} tone="amber" title="new Student(12)" line={16} code="trap-23" />
            <T x={417} y={16} kind="lab">HASHSET BUCKETS</T>
            <Box x={270} y={60} w={66} h={56} tone="blue" label="0" title="a" line={14} code="trap-23" />
            <Box x={346} y={60} w={66} h={56} label="1" title="·" />
            <Box x={422} y={60} w={66} h={56} tone="blue" label="2" title="b" line={14} code="trap-23" />
            <Box x={498} y={60} w={66} h={56} tone="red" label="3" title="empty" dashed />
            <Arrow from={[180, 35]} to={[300, 58]} tone="accent" head="accent" />
            <Arrow d="M180 89 C 250 20, 420 20, 455 58" tone="accent" head="accent" />
            <Arrow from={[180, 143]} to={[530, 118]} tone="red" head="red" dashed label="contains → false" labelAt={[360, 158]} />
          </Svg>
        </Figure>
      </Trap>
      <Trap n={24} tag="OOP 4" q={Q} title={<><code>==</code> versus <code>equals()</code> on Strings</>} code={T24} output={"true\nfalse\ntrue"}>
        <p><code>==</code> compares references, meaning "same object?". String literals are interned, so <code>a</code> and <code>b</code> share one object, but <code>new String</code> always creates a new one. <code>equals()</code> compares content. Always use <code>equals()</code> for objects.</p>
      </Trap>
      <Trap n={25} tag="OOP 1" q={Q} title="Integer caching" code={T25} output={"true\nfalse\ntrue"}>
        <p>Autoboxing uses <code>Integer.valueOf</code>, which caches the objects for −128 to 127. Inside that range you get the same object, so <code>==</code> happens to be true; outside it you get new objects. Compare wrapper values with <code>equals()</code>.</p>
      </Trap>
      <Trap n={26} tag="OOP 4" q={Q} title={<>Is <code>hashCode()</code> the memory address?</>} code={T26} output={"Demo@1dbd16a6\n1dbd16a6\ntrue"}>
        <p>No. The default <code>toString()</code> prints <code>ClassName@</code> followed by the hash code in hex, and the default hash code is just a number the JVM generates (often random). Two different String objects with the same text have the <em>same</em> hash code, because <code>String</code> computes it from the characters. Java never exposes memory addresses. This is a common misconception. (The hex you see on your machine may differ.)</p>
      </Trap>
      <Trap n={27} tag="OOP 5" q={Q} title="Do abstract classes have constructors?" code={T27} output={"Parent constructor\nSon constructor\n30\ndoctor"}>
        <p>Yes. You can't write <code>new Parent(...)</code>, but its constructor still runs (via <code>super</code>) every time a subclass object is created, to set up the parent's fields. What you can't declare is an <em>abstract</em> constructor, or an <em>abstract static</em> method.</p>
      </Trap>
      <Trap n={28} tag="OOP 6" q={Q} title={<>Is a <code>List&lt;String&gt;</code> a <code>List&lt;Object&gt;</code>?</>} code={T28} outputKind="compile" output={"Main.java:5: error: incompatible types: ArrayList<String> cannot be converted to List<Object>\n        List<Object> list = new ArrayList<String>(); // generics: allowed?\n                            ^\n1 error"}>
        <p>No. A <code>String</code> is an <code>Object</code>, but a list of Strings is <b>not</b> a list of Objects. If it were, you could write <code>list.add(42)</code> through the <code>List&lt;Object&gt;</code> variable and sneak an Integer into a list of Strings. Generics are checked at compile time, so the compiler stops it right there. (Use <code>List&lt;? extends Object&gt;</code> when you only need to read.)</p>
        <p>Arrays made the opposite choice back in Java 1.0: <code>Object[] boxes = new String[2]</code> compiles. The check then happens at run time instead. Delete the generics line and run it:</p>
        <Code id="trap-28b" code={T28B} hl="4" outputKind="runtime" output={"Exception in thread \"main\" java.lang.ArrayStoreException: java.lang.Integer\n\tat Main.main(Main.java:4)"} />
        <p>Same mistake, caught later. That's one reason generics are safer than arrays.</p>
      </Trap>
      <Trap n={29} tag="OOP 5" q={Q} title="Two interfaces with the same default method" code={T29} outputKind="compile" output={"Main.java:3: error: types A and B are incompatible;\npublic class Main implements A, B {\n       ^\n  class Main inherits unrelated defaults for fun() from types A and B\n1 error"}>
        <p>The compiler won't guess. You must override <code>fun()</code> in <code>Main</code>, and you may delegate with <code>A.super.fun()</code>. Contrast this with abstract methods: when two interfaces declare the same <em>abstract</em> method (like <code>start()</code> in <code>Engine</code> and <code>Media</code>), a single implementation satisfies both, which is exactly the problem the <code>NiceCar</code> example (Composition lesson) solves.</p>
      </Trap>
      <Trap n={30} tag="OOP 1" q={Q} title={<>A <code>null</code> Integer inside <code>? :</code></>} code={T30} outputKind="runtime" output={"Exception in thread \"main\" java.lang.NullPointerException: Cannot invoke \"java.lang.Integer.intValue()\" because \"<local1>\" is null\n\tat Main.main(Main.java:5)"}>
        <p>When one side of <code>? :</code> is a primitive <code>int</code> (the literal <code>0</code>) and the other is an <code>Integer</code>, Java makes the whole expression an <code>int</code>. So it unboxes <code>stock</code> by calling <code>stock.intValue()</code>, and <code>stock</code> is <code>null</code>: NullPointerException, even though the result was going into an <code>Integer</code> anyway.</p>
        <p>Fix it by keeping both sides objects: <code>open ? Integer.valueOf(0) : stock</code>. (The message says <code>&lt;local1&gt;</code> because <code>javac</code> wasn't given <code>-g</code>; with it, Java names the variable <code>stock</code>.)</p>
      </Trap>
      <Trap n={31} tag="OOP 6" q={Q} title="Catching the general exception first" code={T31} outputKind="compile" output={"Main.java:7: error: exception ArithmeticException has already been caught\n        } catch (ArithmeticException e) {\n          ^\n1 error"}>
        <p>Catch blocks are tried top to bottom. <code>Exception</code> already catches every <code>ArithmeticException</code>, so the second block could never run and the compiler rejects it. Order catches from most specific to most general.</p>
      </Trap>
      <Trap n={32} tag="OOP 6" q={Q} title={<>Does <code>finally</code> run after <code>return</code>?</>} code={T32} output={"finally runs\n1"}>
        <p>Yes. <code>finally</code> runs whether the <code>try</code> block finishes normally, returns, or throws. The only exceptions are things like <code>System.exit()</code> or the JVM crashing.</p>
      </Trap>
      <Trap n={33} tag="OOP 6" q={Q} title={<>Is <code>clone()</code> a deep copy?</>} code={T33} output={"100\nfalse"}>
        <p><code>Object.clone()</code> makes a new object but copies fields as-is, so the array <em>reference</em> is shared and a change through the twin shows up in the original. For a deep copy, clone the array too (<code>twin.arr = arr.clone()</code>). Also, <code>clone()</code> does not call any constructor, and forgetting <code>implements Cloneable</code> throws <code>CloneNotSupportedException</code>.</p>
        <Figure caption={<><code>clone()</code> made a second <code>Human</code>, so <code>kunal == twin</code> is false. But both <code>arr</code> fields point to the same array, so <L line={13} code="trap-33" /> shows up in <code>kunal</code>.</>}>
          <Svg w={580} h={170} label="Two Human objects sharing one int array after a shallow clone">
            <Box x={10} y={14} w={190} h={60} tone="blue" label="KUNAL" title="arr" line={11} code="trap-33" />
            <Box x={10} y={96} w={190} h={60} tone="blue" label="TWIN · A NEW OBJECT" title="arr" line={12} code="trap-33" />
            <Box x={350} y={52} w={220} h={64} tone="red" label="ONE SHARED int[]" title="{100, 4, 5}" line={13} code="trap-33" />
            <Arrow from={[200, 44]} to={[348, 74]} tone="red" head="red" />
            <Arrow from={[200, 126]} to={[348, 96]} tone="red" head="red" />
          </Svg>
        </Figure>
      </Trap>
      <Trap n={34} tag="OOP 6" q={Q} title="Comparing float marks with a cast" code={T34} output={"0\n1"}>
        <p>The cast throws away the fraction: 0.26 becomes 0, so the two students are treated as equal and sorting can put them in the wrong order. Use <code>Float.compare(this.marks, o.marks)</code>, or <code>Integer.compare</code> for ints, where plain subtraction can also overflow.</p>
      </Trap>
      <Trap n={35} tag="OOP 7" q={Q} title="When does an enum constructor run?" code={T35} output={"start\nconstructor for MON\nconstructor for TUE\nconstructor for WED\n1 WED"}>
        <p>Each constant is a <code>public static final</code> object, created once when the enum is first used, so the constructor runs once per constant and never again. You can't call it yourself: an enum constructor is always private, even when you leave the modifier off.</p>
      </Trap>
      <Trap n={36} tag="OOP 7" q={Q} title={<>A <code>TreeSet</code> of a class that can't be compared</>} code={T36} outputKind="runtime" output={"Exception in thread \"main\" java.lang.ClassCastException: class Cake cannot be cast to class java.lang.Comparable (Cake is in unnamed module of loader 'app'; java.lang.Comparable is in module java.base of loader 'bootstrap')\n\tat java.base/java.util.TreeMap.compare(TreeMap.java:1605)\n\tat java.base/java.util.TreeMap.addEntryToEmptyMap(TreeMap.java:810)\n\tat java.base/java.util.TreeMap.put(TreeMap.java:819)\n\tat java.base/java.util.TreeMap.put(TreeMap.java:568)\n\tat java.base/java.util.TreeSet.add(TreeSet.java:261)\n\tat Main.main(Main.java:9)"}>
        <p>A <code>TreeSet</code> keeps its items sorted, so it must compare them. <code>Cake</code> doesn't implement <code>Comparable</code> and no <code>Comparator</code> was given, so even the very first <code>add</code> fails: TreeSet tries to cast the cake to <code>Comparable</code>. It compiles because <code>TreeSet&lt;E&gt;</code> doesn't require <code>E</code> to be comparable.</p>
        <p>Fix: <code>class Cake implements Comparable&lt;Cake&gt;</code>, or pass a comparator, <code>new TreeSet&lt;&gt;(Comparator.comparing(c -&gt; c.name))</code>. A <code>HashSet</code> would instead need <code>equals</code> and <code>hashCode</code>.</p>
      </Trap>
      <Trap n={37} tag="OOP 7" q={Q} title={<><code>remove(1)</code> on a list of Integers</>} code={T37} output={"[1, 3]"}>
        <p>There are two overloads: <code>remove(int index)</code> and <code>remove(Object o)</code>. The argument <code>1</code> is an <code>int</code>, and an exact match beats boxing, so the element at <b>index</b> 1 is removed, not the value 1. Use <code>list.remove(Integer.valueOf(1))</code> to remove by value.</p>
      </Trap>
      <Trap n={38} tag="OOP 6" q={Q} title="Overloading on generic types" code={T38} outputKind="compile" output={"Main.java:4: error: name clash: print(List<Integer>) and print(List<String>) have the same erasure\n    static void print(List<Integer> list) { System.out.println(\"integers\"); }\n                ^\n1 error"}>
        <p>Generics are erased after compilation. Both methods would become <code>print(List)</code> in the bytecode, so the compiler rejects them as a name clash. Use different method names.</p>
      </Trap>
      <Trap n={39} tag="Modern Java" q={Q} title="A record holding a list" code={T39} output={"Team[name=A, members=[Kunal, Rahul, Arpit]]"}>
        <p>Records make their <em>fields</em> final, but a final field can still point to a mutable list. The record shares the caller's list, and its accessor hands out the same list. Copy it in a compact constructor, <code>members = List.copyOf(members);</code>, to make the record truly immutable.</p>
        <Figure caption={<>The record stored the caller's list, not a copy. Both <L line={7} code="trap-39" /> and <L line={8} code="trap-39" /> change that one list.</>}>
          <Svg w={600} h={160} label="A local list and a record field pointing at the same ArrayList">
            <Box x={10} y={14} w={190} h={50} title="people" line={5} code="trap-39" />
            <Box x={10} y={88} w={190} h={56} label="RECORD t" title="members" line={6} code="trap-39" />
            <Box x={340} y={46} w={250} h={64} tone="red" label="ONE ARRAYLIST" title="[Kunal, Rahul, Arpit]" line="7-8" code="trap-39" />
            <Arrow from={[200, 39]} to={[338, 70]} tone="red" head="red" />
            <Arrow from={[200, 116]} to={[338, 90]} tone="red" head="red" />
          </Svg>
        </Figure>
      </Trap>
      <Trap n={40} tag="OOP 5" q={Q} title="Calling a class method through an interface reference" code={T40} outputKind="compile" output={"Main.java:10: error: cannot find symbol\n        e.honk();\n         ^\n  symbol:   method honk()\n  location: variable e of type Engine\n1 error"}>
        <p>The parent-reference rule from OOP 3 applies to interfaces too. An <code>Engine</code> reference only knows <code>Engine</code>'s methods, even though the object is a <code>Car</code> with a <code>honk()</code> method. Cast after an <code>instanceof</code> check if you really need it.</p>
      </Trap>
      <Trap n={41} tag="OOP 1" q={Q} title="Joining Strings at compile time vs run time" code={T41} output={"true\nfalse\ntrue"}>
        <p><code>"Ja" + "va"</code> is a constant expression, so javac joins it into the literal <code>"Java"</code>, which comes from the pool: the same object as <code>s1</code>. <code>s2 + "va"</code> uses an ordinary variable, so the join happens at run time and makes a new object. <code>s3</code> is <code>final</code> and set from a literal, which makes it a constant too, so javac folds <code>s3 + "va"</code> as well. See <a href="#/oop-java/strings">Strings, the Pool &amp; StringBuilder</a>.</p>
      </Trap>
      <Trap n={42} tag="OOP 1" q={Q} title={<>Comparing two <code>StringBuilder</code>s</>} code={T42} output={"false\ntrue\ntrue"}>
        <p><code>StringBuilder</code> doesn't override <code>equals()</code>, so it keeps <code>Object</code>'s version: "same object?". Two builders with the same text are still two objects. Compare their <code>toString()</code> results, or use <code>compareTo</code> (<code>StringBuilder</code> is <code>Comparable</code> since Java 11). <code>StringBuffer</code> behaves the same way.</p>
      </Trap>
      <Trap n={43} tag="OOP 7" q={Q} title="Removing from a list inside a for-each loop" code={T43} outputKind="runtime" output={"Exception in thread \"main\" java.util.ConcurrentModificationException\n\tat java.base/java.util.ArrayList$Itr.checkForComodification(ArrayList.java:1104)\n\tat java.base/java.util.ArrayList$Itr.next(ArrayList.java:1058)\n\tat Main.main(Main.java:5)"}>
        <p>A for-each loop uses an iterator, which checks on every <code>next()</code> that nobody changed the list behind its back. <code>queue.remove(name)</code> changes it directly, so the next check fails with <code>ConcurrentModificationException</code>. No threads are involved. Use <code>queue.removeIf(n -&gt; n.equals("Ravi"))</code> or an explicit <code>Iterator</code> and its <code>remove()</code>. See <a href="#/oop-java/collections">Lists, Sets and Maps</a>.</p>
      </Trap>
      <Trap n={44} tag="OOP 7" q={Q} title={<><code>add</code> on <code>Arrays.asList</code></>} code={T44} outputKind="runtime" output={"[tea, cake]\nException in thread \"main\" java.lang.UnsupportedOperationException\n\tat java.base/java.util.AbstractList.add(AbstractList.java:155)\n\tat java.base/java.util.AbstractList.add(AbstractList.java:113)\n\tat Main.main(Main.java:7)"}>
        <p><code>Arrays.asList</code> returns a fixed-size view of an array, not a real <code>ArrayList</code>. <code>set</code> works because it just writes into the array, but the array can't grow, so <code>add</code> throws <code>UnsupportedOperationException</code>. Copy it when you need to grow: <code>new ArrayList&lt;&gt;(Arrays.asList(...))</code>.</p>
      </Trap>
      <Trap n={45} tag="OOP 6" q={Q} title={<>A <code>return</code> inside <code>finally</code></>} code={T45} output={"2"}>
        <p><code>return 1</code> sets the answer, then <code>finally</code> runs before the method actually leaves. Its own <code>return 2</code> replaces the pending answer. A <code>return</code> in <code>finally</code> would even swallow an exception thrown in <code>try</code>. Never return from <code>finally</code>; use it only for clean-up. Compare trap #32.</p>
      </Trap>
      <Trap n={46} tag="OOP 7" q={Q} title="A HashMap key that changes" code={T46} output={"null\nnull\n1"}>
        <p>A <code>HashMap</code> files each entry under the key's hash code at the moment of <code>put</code>. Adding "tea" changes the list's hash code, so <code>get(combo)</code> looks in a different bucket and finds nothing. <code>get(List.of("bun"))</code> reaches the right bucket, but <code>equals</code> now compares <code>[bun, tea]</code> with <code>[bun]</code> and says no. The entry is still there (size 1) but no key can reach it. Use keys that never change. See <a href="#/oop-java/hashmap">How HashMap works</a>.</p>
      </Trap>
      </TrapList>
);
export const TRAP_COUNT = Children.count((TRAP_LIST.props as { children: ReactNode }).children);

function TrapsBody() {
  return (
    <>
      <p>
        Each card is a tiny program built around one rule from the lessons. Decide what it prints, or whether it compiles at
        all, before you open the answer.
      </p>
      <Callout kind="tip" title="How interviewers use these">
        <p>
          They rarely ask "what is polymorphism?" on its own. They show five lines and ask what happens. If you can explain{" "}
          <em>why</em> for each card below, you can handle almost any OOP code question.
        </p>
      </Callout>

      {TRAP_LIST}

      <Recap
        items={[
          <>The reference type decides what compiles. The object type decides which overridden method runs. Fields, statics and overloads follow the reference type.</>,
          <>Java is always pass-by-value. For objects the value is the reference, so copying a variable never copies the object.</>,
          <>Construction order: statics once (parent first), then per object the parent's blocks and constructor, then the child's.</>,
          <>Compare objects with <code>equals()</code>, and override <code>hashCode()</code> with it.</>,
          <>A compile error and a runtime exception are different answers. Say which one, and why.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Interview questions                                                */
/* ------------------------------------------------------------------ */

/** One spoken answer: what it is, how it works, what it costs, where you'd see it. */
function Ans({ what, how, cost, eg }: { what: ReactNode; how: ReactNode; cost: ReactNode; eg: ReactNode }) {
  return (
    <div className="ans">
      <p>
        <b>Definition.</b> {what}
      </p>
      <p>
        <b>How it works.</b> {how}
      </p>
      <p>
        <b>Trade-off.</b> {cost}
      </p>
      <p>
        <b>Real example.</b> {eg}
      </p>
    </div>
  );
}

function QABody() {
  return (
    <>
      <p>
        Each answer follows the same four beats, so you can say it out loud in about a minute: what the thing is, how it works,
        what it costs, and where you'd meet it in real code. Don't memorise the sentences. Learn the four beats and say them in
        your own words. Click a question to open it.
      </p>

      <h2>Basic</h2>
      <QA level="basic" q="1. What is OOP, and how is it different from procedural programming?">
        <Ans
          what={<>A way of building programs out of objects, where each object keeps its own data together with the methods allowed to touch that data.</>}
          how={<>Procedural code has data in one place and functions in another, and passes the data around. In OOP you ask an object to do something (<code>account.withdraw(500)</code>) and the object decides how, using its private fields.</>}
          cost={<>You think about classes and their boundaries before writing code. For a 50-line script that's wasted effort; for a codebase ten people change every week, it's what keeps one person's change from breaking another's.</>}
          eg={<>A food-delivery app has <code>Order</code>, <code>Restaurant</code> and <code>Rider</code> classes. Adding a new payment type means adding one class, not hunting through every function that takes "payment data".</>}
        />
      </QA>
      <QA level="basic" q="2. Class vs object? How much memory does a class take?">
        <Ans
          what={<>A class is the design; an object is one thing built from it. <code>Student</code> is the class, the student with roll number 12 is an object.</>}
          how={<>The class's code and details are loaded once, into an area called Metaspace, the first time it's used. Each <code>new Student()</code> takes fresh heap memory for that one object's fields. The class itself takes no per-object memory.</>}
          cost={<>Many objects means many heap allocations and more work for the garbage collector. That's why you reuse objects where it's safe, and why <code>String</code> literals are shared.</>}
          eg={<>One <code>Student</code> class, 60 students in a section: 60 objects on the heap, each with its own name and marks, all sharing one copy of the methods.</>}
        />
        <p>
          See <a href="#/oop-java/objects-memory">Objects, new &amp; Memory</a>.
        </p>
      </QA>
      <QA level="basic" q="3. What are the four pillars?">
        <Ans
          what={<>Encapsulation, inheritance, polymorphism and abstraction: the four ideas OOP is built on.</>}
          how={<><strong>Encapsulation</strong> keeps data private behind methods. <strong>Inheritance</strong> lets a child class reuse a parent's code (is-a). <strong>Polymorphism</strong> lets one call do different things depending on the object. <strong>Abstraction</strong> shows what an object does and hides how.</>}
          cost={<>Each can be overdone: deep inheritance chains are hard to follow, and an interface for every class adds files without adding value. Use them where they remove real duplication or risk.</>}
          eg={<>A <code>Payment</code> interface (abstraction) with <code>Upi</code> and <code>Card</code> classes (polymorphism), each keeping its details private (encapsulation), maybe sharing a base class for logging (inheritance).</>}
        />
      </QA>
      <QA level="basic" q="4. Encapsulation vs abstraction vs data hiding?">
        <Ans
          what={<>Abstraction decides <em>what</em> an object offers to the outside. Encapsulation is <em>how</em> it guards its own data. Data hiding is the specific step of making fields <code>private</code>.</>}
          how={<>Abstraction shows up as an interface or abstract class with a short list of methods. Encapsulation shows up as private fields plus methods that check every change. Data hiding is one part of encapsulation.</>}
          cost={<>Too little encapsulation and any code can put an object in a broken state. Too much abstraction and simple code hides behind layers you have to click through.</>}
          eg={<>A bank's <code>Account</code> offers <code>deposit</code> and <code>withdraw</code> (abstraction). The <code>balance</code> field is private (data hiding), and <code>withdraw</code> refuses to go below zero (encapsulation).</>}
        />
      </QA>
      <QA level="basic" q="5. What is a constructor? What kinds are there? Can it be overloaded, private or inherited?">
        <Ans
          what={<>A special block that sets up a new object. It has the class's name and no return type.</>}
          how={<><code>new</code> makes the memory, then the constructor fills in the fields. Kinds: the default one (Java adds it only if you write none), no-argument, parameterised, and copy constructors you write yourself. They can be overloaded and can call each other with <code>this(...)</code>. They can be <code>private</code>. They are never inherited; a child calls the parent's with <code>super(...)</code>.</>}
          cost={<>A constructor with many parameters is easy to call wrongly (two <code>int</code>s swapped compiles fine). Past three or four, a builder reads better.</>}
          eg={<>A private constructor is how a Singleton stops outsiders calling <code>new</code>, and how utility classes like <code>Math</code> prevent anyone creating an object.</>}
        />
      </QA>
      <QA level="basic" q="6. Is Java pass-by-value or pass-by-reference?">
        <Ans
          what={<>Always pass-by-value. For an object variable, the value that gets copied is the reference (the arrow to the object).</>}
          how={<>The method gets its own copy of the arrow. Through it, the method can change the object's fields, and the caller sees that. But pointing the copy at a new object changes only the copy.</>}
          cost={<>You can't write a <code>swap(a, b)</code> method in Java. In return, a method can never secretly re-point your variables, which makes code easier to reason about.</>}
          eg={<>Swapping two <code>Integer</code> parameters inside a method has no effect on the caller (trap #01).</>}
        />
        <Code
          id="qa-6"
          code={`static void rename(Student s) {
    s.name = "Rahul";            // changes the caller's object
    s = new Student("Arpit");    // re-points only the local copy
}
// Student k = new Student("Kunal"); rename(k);  k.name is "Rahul"`}
          hl="2"
        />
      </QA>
      <QA level="basic" q="7. Overloading vs overriding?">
        <Ans
          what={<><strong>Overloading</strong>: same method name, different parameters. <strong>Overriding</strong>: a child class replaces a parent's method with the same signature.</>}
          how={<>The compiler picks an overload from the declared types of the arguments. The JVM picks an override at run time from the actual object. A different return type alone doesn't make an overload. An override can't be less visible or throw broader checked exceptions, but it may return a more specific type.</>}
          cost={<>Overloads are handy but can surprise you: with <code>null</code> or boxing, the "obvious" version isn't always the one chosen. Overriding gives flexibility at the cost of a small runtime lookup.</>}
          eg={<><code>println</code> has an overload per type (int, String, Object...). <code>toString()</code> is overridden by almost every class you write.</>}
        />
        <Code
          id="qa-7"
          code={`static int sum(String s)      { return s.length(); }   // overloads:
static int sum(int a, int b)  { return a + b; }        // picked at compile time

class Shape  { double area() { return 0; } }
class Circle extends Shape {
    @Override double area() { return Math.PI; }        // override: picked at runtime
}`}
        />
      </QA>
      <QA level="basic" q="8. Explain the access modifiers.">
        <Ans
          what={<>Four levels that decide who may use a class member: <code>private</code>, default (no keyword), <code>protected</code>, <code>public</code>.</>}
          how={<><code>private</code>: only this class. Default: any class in the same package. <code>protected</code>: the package, plus subclasses in other packages, but there only through the subclass's own type (trap #22). <code>public</code>: everyone. A top-level class can only be <code>public</code> or default.</>}
          cost={<>Every <code>public</code> member is a promise you can't easily take back, because other code may depend on it. Start private and open up only when needed.</>}
          eg={<>A library keeps helper classes package-private so users can't depend on them, and makes only the API classes public.</>}
        />
      </QA>
      <QA level="basic" q="9. Can you call a method without creating an object?">
        <Ans
          what={<>Yes, if the method is <code>static</code>: it belongs to the class, not to any one object.</>}
          how={<>You call it on the class name, <code>Math.max(2, 3)</code>. Inside, there is no <code>this</code>, so it can't use instance fields directly; it needs an object passed in.</>}
          cost={<>Static methods can't be overridden and are hard to swap out in tests. Fine for pure helpers, poor for anything with state or behaviour that may change.</>}
          eg={<><code>main</code> is static so the JVM can call it before any object exists. <code>Integer.parseInt</code> and <code>Collections.sort</code> are static helpers.</>}
        />
      </QA>
      <QA level="basic" q="10. Which kinds of inheritance does Java support, and why not multiple?">
        <Ans
          what={<>With classes: single, multilevel and hierarchical. Multiple inheritance only through interfaces.</>}
          how={<>A class <code>extends</code> one parent but may <code>implements</code> many interfaces. If two parent classes both had a <code>name</code> field or a <code>show()</code> method, the child wouldn't know which to use, so Java doesn't allow it for classes.</>}
          cost={<>You sometimes copy a little code, or use composition, where another language would let you inherit from two classes. In exchange, you never debug which parent's field you're reading.</>}
          eg={<><code>class ArrayList extends AbstractList implements List, RandomAccess, Cloneable, Serializable</code>: one parent class, four interfaces. Clashing default methods must be resolved by hand (Q18).</>}
        />
      </QA>

      <h2>Intermediate</h2>
      <QA level="mid" q="11. Abstract class or interface: how do you choose?">
        <Ans
          what={<>An abstract class is a partly built parent for a family of related classes. An interface is a capability any class can sign up for.</>}
          how={<>An abstract class can have fields, constructors and non-public methods, and a class can extend only one. An interface has no instance fields, can have default methods, and a class can implement many.</>}
          cost={<>Extending an abstract class uses up the only "extends" slot. An interface can't hold shared state, so shared fields must be repeated or moved elsewhere.</>}
          eg={<><code>Comparable</code> and <code>Runnable</code> are interfaces because unrelated classes need them. <code>AbstractList</code> is an abstract class that gives list implementations most methods for free. When unsure, start with an interface.</>}
        />
      </QA>
      <QA level="mid" q="12. Can you override static, private or final methods?">
        <Ans
          what={<>No, none of the three.</>}
          how={<>A static method with the same signature in a child <em>hides</em> the parent's; the call is chosen by the reference type (trap #14). A private method isn't inherited, so a same-named child method is a brand-new method (trap #18). A <code>final</code> method is closed to overriding on purpose, and trying is a compile error.</>}
          cost={<>Marking methods final protects important behaviour but blocks subclasses (and some test tools) from adjusting it.</>}
          eg={<>A <code>final</code> template method in a parent fixes the order of steps so no child can skip the validation step.</>}
        />
      </QA>
      <QA
        level="mid"
        q={
          <>
            13. <code>Parent p = new Child();</code> What can you call on <code>p</code>, and what runs?
          </>
        }
      >
        <Ans
          what={<>The variable's type decides what you may call. The object's type decides which overridden version runs.</>}
          how={<>The compiler only allows methods that <code>Parent</code> declares. At run time, if <code>Child</code> overrides one, the JVM runs <code>Child</code>'s version (dynamic dispatch). Fields don't work this way: <code>p.field</code> reads <code>Parent</code>'s field. <code>Child c = new Parent();</code> doesn't compile, and forcing it with a cast throws <code>ClassCastException</code>.</>}
          cost={<>You lose access to child-only methods unless you cast, and a cast without an <code>instanceof</code> check can fail at run time.</>}
          eg={<><code>{"List<String> names = new ArrayList<>();"}</code> is exactly this: you get only <code>List</code> methods, and <code>ArrayList</code>'s code runs.</>}
        />
        <p>
          Full walkthrough: <a href="#/oop-java/parent-ref">Parent Reference, Child Object</a>.
        </p>
      </QA>
      <QA level="mid" q="14. Static vs dynamic binding?">
        <Ans
          what={<>Binding means deciding which method body a call runs. Static (early) binding decides at compile time; dynamic (late) binding decides at run time.</>}
          how={<>The compiler picks which overload (signature) to call; if that method is an overridable instance method, the JVM still picks its body at run time. Static, private and final methods, and all field reads, are fully bound by the compiler. Overridden instance methods are bound by the JVM, which looks up the object's real class in a per-class table of methods.</>}
          cost={<>Dynamic binding costs a tiny lookup, which the JVM usually optimises away. Static binding is fixed: you can't change it by passing a different object.</>}
          eg={<>Trap #14 (static method hiding) and trap #13 (fields aren't polymorphic) both come from static binding.</>}
        />
      </QA>
      <QA
        level="mid"
        q={
          <>
            15. <code>this</code> vs <code>super</code>?
          </>
        }
      >
        <Ans
          what={<><code>this</code> means the current object. <code>super</code> means the parent part of the current object.</>}
          how={<><code>this.name</code> tells a field from a parameter; <code>this(...)</code> calls another constructor of the same class. <code>super(...)</code> calls the parent's constructor and, classically, must be the first statement; Java inserts <code>super()</code> if you don't (Java 25 relaxed the first-statement rule a little). <code>super.m()</code> runs the parent's version of an overridden method.</>}
          cost={<>Neither works in static code, and there's no <code>super.super</code>: you can only reach one level up.</>}
          eg={<>An overriding <code>toString()</code> often starts with <code>super.toString()</code> and adds the child's own fields.</>}
        />
      </QA>
      <QA
        level="mid"
        q={
          <>
            16. <code>==</code> vs <code>equals()</code>? What is the equals/hashCode contract?
          </>
        }
      >
        <Ans
          what={<><code>==</code> asks "same object?". <code>equals()</code> asks "same meaning?", if the class overrides it.</>}
          how={<>The contract: if two objects are equal, their hash codes must be equal too. Hash-based collections first use <code>hashCode</code> to pick a bucket, and only then call <code>equals</code> inside it (trap #23). Override both, using the same fields.</>}
          cost={<>A wrong or missing <code>hashCode</code> doesn't fail loudly; you just get duplicates in a set or a map that can't find its own keys.</>}
          eg={<>Two <code>Point(1, 2)</code> objects should be one key in a <code>HashMap</code>. A <code>record Point(int x, int y)</code> gets both methods right for free.</>}
        />
        <Code
          id="qa-16"
          code={`@Override public boolean equals(Object o) {
    return o instanceof Point p && p.x == x && p.y == y;   // false for null too
}
@Override public int hashCode() { return Objects.hash(x, y); }   // same fields`}
          hl="4"
        />
      </QA>
      <QA level="mid" q="17. Association, aggregation, composition?">
        <Ans
          what={<>Three strengths of "has-a". Association: the objects just know each other. Aggregation: one holds others, but they live on their own. Composition: one owns the others, and they die with it.</>}
          how={<>In code, aggregation usually means the part is passed in from outside; composition means the whole creates the part itself and never hands it out.</>}
          cost={<>Composition gives tight control but makes the parts hard to share. Aggregation allows sharing, so you must think about who else might change the part.</>}
          eg={<>A teacher and students (association). A department and its professors, who stay when the department closes (aggregation). A house and its rooms (composition).</>}
        />
      </QA>
      <QA level="mid" q="18. What is the diamond problem, and how does Java handle it?">
        <Ans
          what={<>If D inherits from B and C, and both have their own version of the same method, which one does D get?</>}
          how={<>With classes it can't happen, since a class has one parent. With interface default methods it can, and Java applies three rules: a method in a class beats any default; a more specific interface beats a less specific one; otherwise D must override the method, and may call one of them with <code>B.super.hi()</code>.</>}
          cost={<>Adding a default method to a widely used interface can break classes that already implement another interface with the same method.</>}
          eg={<>The code below doesn't compile until <code>D</code> overrides <code>hi()</code> (trap #29).</>}
        />
        <Code
          id="qa-18"
          code={`interface B { default String hi() { return "B"; } }
interface C { default String hi() { return "C"; } }
class D implements B, C {
    public String hi() { return B.super.hi(); }   // must override; picks B
}`}
          hl="4"
        />
      </QA>
      <QA level="mid" q="19. Shallow vs deep copy?">
        <Ans
          what={<>A shallow copy duplicates the outer object but shares whatever its fields point to. A deep copy duplicates those inner objects too.</>}
          how={<><code>Object.clone()</code> copies fields as they are, so arrays and lists inside are shared (trap #33). For a deep copy you copy each mutable inner object yourself, usually in a copy constructor.</>}
          cost={<>Shallow is fast but a change through one copy leaks into the other. Deep is safe but slower and must be updated whenever you add a field.</>}
          eg={<>Undo in a drawing app needs a deep copy of the canvas. A shallow copy would change the "saved" version as you keep drawing.</>}
        />
      </QA>
      <QA level="mid" q="20. Can an abstract class have a constructor? Why, if you can't instantiate it?">
        <Ans
          what={<>Yes. You can't call <code>new</code> on the abstract class, but its constructor still runs.</>}
          how={<>Every time a concrete child is created, the child's constructor calls <code>super(...)</code>, which runs the abstract parent's constructor to set up the parent's fields (trap #27).</>}
          cost={<>Logic in that constructor runs for every child, including ones written later by other people, so keep it to field setup. Don't call overridable methods from it (trap #17).</>}
          eg={<>An abstract <code>Employee(String name, int id)</code> constructor checks the id once, and every <code>Manager</code> and <code>Engineer</code> gets that check for free.</>}
        />
      </QA>
      <QA level="mid" q="21. Static nested class vs inner class?">
        <Ans
          what={<>Both are classes declared inside another class. A static nested class stands alone; an inner class belongs to one object of the outer class.</>}
          how={<>You create a static nested one with <code>new Outer.Nested()</code>; it can't see the outer object's fields. An inner one needs an outer object, <code>outer.new Inner()</code>, keeps a hidden link to it, and can read its private fields.</>}
          cost={<>That hidden link costs memory, and it can keep a large outer object alive longer than you meant. Prefer static nested unless you need the outer object.</>}
          eg={<><code>Map.Entry</code> is a static nested interface. The Builder pattern uses a static nested <code>Builder</code> class.</>}
        />
      </QA>
      <QA
        level="mid"
        q={
          <>
            22. Why are <code>String</code> and the wrappers final and immutable?
          </>
        }
      >
        <Ans
          what={<>Once created, a <code>String</code> or <code>Integer</code> can never change, and nobody can subclass them.</>}
          how={<>Every "change" like <code>toUpperCase()</code> returns a new object. Because values can't change, the JVM can safely share one copy of each literal (the string pool) and cache small <code>Integer</code> objects (trap #25).</>}
          cost={<>Building a string piece by piece makes many throwaway objects; that's what <code>StringBuilder</code> is for.</>}
          eg={<>A <code>String</code> used as a <code>HashMap</code> key, a file path or a password check can't be altered after it was checked. If someone could subclass <code>String</code> and change <code>equals</code>, that check could be fooled. See <a href="#/oop-java/strings">Strings, the Pool &amp; StringBuilder</a>.</>}
        />
      </QA>

      <h2>Collections</h2>
      <QA level="mid" q="23. How does a HashMap work inside?">
        <Ans
          what={<>A <code>HashMap</code> stores key-value pairs in an array of buckets, and finds a key without searching every entry.</>}
          how={<>It takes the key's <code>hashCode()</code>, mixes the bits, and keeps the last few bits to choose a bucket (16 buckets at first). Inside that bucket it compares keys with <code>equals</code>. Two keys in one bucket is a collision: they form a short chain, which becomes a small tree past 8 entries. When the map is 75% full, it doubles the buckets and re-files every entry.</>}
          cost={<>Lookups are fast only if <code>hashCode</code> spreads keys well and keys never change. Order isn't kept, and each resize costs a pass over every entry.</>}
          eg={<>A cache from user id to profile in a web app. Full walkthrough with real numbers: <a href="#/oop-java/hashmap">How HashMap works</a>.</>}
        />
      </QA>
      <QA level="mid" q="24. ArrayList vs LinkedList?">
        <Ans
          what={<>Both are lists. <code>ArrayList</code> keeps elements in one array; <code>LinkedList</code> keeps each element in a node linked to its neighbours.</>}
          how={<><code>ArrayList.get(i)</code> jumps straight to cell i, but inserting at the front shifts everything. <code>LinkedList</code> inserts at either end by changing two links, but <code>get(i)</code> walks node by node.</>}
          cost={<><code>LinkedList</code> uses more memory per element and is slow to read by position, so in practice <code>ArrayList</code> wins almost every time. For a queue, <code>ArrayDeque</code> beats both.</>}
          eg={<>A product list on a shopping page, read by position for every screen: <code>ArrayList</code>. A queue of print jobs: <code>ArrayDeque</code>.</>}
        />
      </QA>
      <QA level="mid" q="25. What does fail-fast mean? How do you remove items while looping?">
        <Ans
          what={<>A fail-fast iterator throws <code>ConcurrentModificationException</code> as soon as it notices the collection was changed by something other than itself.</>}
          how={<>The collection counts its changes. The iterator remembers the count when it starts and checks it on every <code>next()</code>. Removing with <code>list.remove(x)</code> inside a for-each loop changes the count, so the next step throws, even with a single thread (trap #43).</>}
          cost={<>It's a best-effort check, not a guarantee: some changes slip past (removing the second-to-last element just ends the loop early). It catches bugs, it doesn't make code thread-safe.</>}
          eg={<>To drop cancelled orders, write <code>orders.removeIf(o -&gt; o.isCancelled())</code> or use the iterator's own <code>remove()</code>. Shared collections like <code>CopyOnWriteArrayList</code> loop over a snapshot and never throw.</>}
        />
      </QA>
      <QA level="mid" q="26. HashMap vs Hashtable vs ConcurrentHashMap?">
        <Ans
          what={<>Three bucket-based maps. <code>HashMap</code> is for one thread, <code>Hashtable</code> is the old thread-safe one, <code>ConcurrentHashMap</code> is the modern thread-safe one.</>}
          how={<><code>Hashtable</code> puts one lock around the whole map, so threads take turns. <code>ConcurrentHashMap</code> locks only the bucket being changed, so threads mostly work in parallel. Only <code>HashMap</code> accepts a <code>null</code> key or value.</>}
          cost={<><code>ConcurrentHashMap</code> is a little slower than <code>HashMap</code> for a single thread, and a loop over it may or may not see changes other threads make meanwhile.</>}
          eg={<>A counter of requests per URL, updated by many server threads: <code>ConcurrentHashMap</code> with <code>merge</code>. <code>Hashtable</code> only appears in old code.</>}
        />
      </QA>

      <h2>Advanced</h2>
      <QA level="adv" q="27. When should you prefer composition over inheritance?">
        <Ans
          what={<>Composition means a class <em>has</em> another object and uses it, instead of <em>being</em> a subclass of it.</>}
          how={<>The class keeps the part in a field, often typed as an interface, and passes work to it. The part can be swapped, even at run time, without touching the class.</>}
          cost={<>A little more code (fields and forwarding calls). Inheritance is shorter, but it locks the relationship at compile time and exposes every public parent method, wanted or not.</>}
          eg={<>The NiceCar example in <a href="#/oop-java/composition">Composition</a> swaps its engine object at run time. <code>Penguin extends Bird</code> with a throwing <code>fly()</code> is the classic case where inheritance was the wrong call (it breaks Liskov).</>}
        />
      </QA>
      <QA level="adv" q="28. Explain SOLID with a violation for each.">
        <Ans
          what={<>Five design rules that keep classes easy to change: single responsibility, open/closed, Liskov substitution, interface segregation, dependency inversion.</>}
          how={
            <>
              <strong>S</strong>: an <code>Invoice</code> that also prints and saves itself has three reasons to change.{" "}
              <strong>O</strong>: an if/else on payment type you edit every month. <strong>L</strong>:{" "}
              <code>Square extends Rectangle</code> breaking <code>setWidth</code>. <strong>I</strong>: a fat{" "}
              <code>Machine</code> interface forcing a basic printer to fake <code>fax()</code>. <strong>D</strong>: an{" "}
              <code>OrderService</code> that creates <code>new MySqlOrderStore()</code> itself instead of depending on an{" "}
              <code>OrderStore</code> interface it owns.
            </>
          }
          cost={<>Applied everywhere, SOLID gives you many tiny classes and interfaces with one implementation each. Apply it where change actually happens.</>}
          eg={<>Each letter has a before/after you can run in <a href="#/oop-java/design">Immutability, SOLID and patterns</a>. Dependency injection is one way to achieve D, not D itself.</>}
        />
      </QA>
      <QA level="adv" q="29. Write a thread-safe Singleton.">
        <Ans
          what={<>A class with exactly one object, shared by everyone, that stays single even when many threads ask for it at once.</>}
          how={<>Simplest: <code>enum Registry {"{ INSTANCE; }"}</code>. For lazy creation, the holder idiom below: the JVM initialises <code>Holder</code> only on the first <code>get()</code>, and class initialisation is already thread-safe. A third option is double-checked locking with a <code>volatile</code> field. The plain "if null, create" version is not thread-safe.</>}
          cost={<>A Singleton is global state: hard to replace in tests and easy to overuse. Passing one shared object in through constructors is often cleaner.</>}
          eg={<>An app-wide configuration loaded once from a file, or a connection pool.</>}
        />
        <Code
          id="qa-25"
          code={`class Config {
    private Config() { }
    private static class Holder { static final Config INSTANCE = new Config(); }
    static Config get() { return Holder.INSTANCE; }   // Holder is initialised on first call
}`}
          hl="3"
        />
      </QA>
      <QA level="adv" q="30. How do you make a class immutable?">
        <Ans
          what={<>An immutable object never changes after construction; every "change" gives you a new object.</>}
          how={<>Make the class <code>final</code> and every field <code>private final</code>, set in the constructor. No setters. Copy mutable inputs on the way in (<code>List.copyOf</code>) and never hand out a mutable field. Or use a <code>record</code>, still copying mutable components in its compact constructor (trap #39).</>}
          cost={<>Every change allocates a new object, which matters in tight loops. In return you get objects that are safe to share between threads and safe as map keys.</>}
          eg={<><code>String</code>, <code>LocalDate</code> and <code>BigDecimal</code> are all immutable: <code>date.plusDays(1)</code> returns a new date.</>}
        />
        <Code
          id="qa-26"
          code={`record Team(String name, List<String> members) {
    Team { members = List.copyOf(members); }   // defensive, unmodifiable copy
}`}
          hl="2"
        />
      </QA>
      <QA level="adv" q="31. Checked vs unchecked exceptions, and how they interact with overriding.">
        <Ans
          what={<>Checked exceptions (subclasses of <code>Exception</code> but not <code>RuntimeException</code>) must be caught or declared. Unchecked ones (<code>RuntimeException</code> and below) need neither.</>}
          how={<>The compiler enforces checked exceptions at every call. An overriding method may throw fewer or narrower checked exceptions than the parent, never new or broader ones, because callers holding a parent reference only prepared for the parent's list.</>}
          cost={<>Checked exceptions force callers to think about failure, but they spread <code>throws</code> clauses through many layers. That's why many modern libraries use only unchecked ones.</>}
          eg={<><code>IOException</code> when a file is missing is checked: the caller can recover, say by asking for another file. <code>NullPointerException</code> is unchecked: it's a bug to fix, not handle.</>}
        />
      </QA>
      <QA
        level="adv"
        q={
          <>
            32. What is type erasure? What does <code>? extends</code> vs <code>? super</code> mean?
          </>
        }
      >
        <Ans
          what={<>Type erasure means generic types are checked by the compiler, then removed: at run time a <code>{"List<String>"}</code> is just a <code>List</code>.</>}
          how={<>Each <code>T</code> becomes <code>Object</code> (or its bound) in the bytecode, with casts added for you. <code>? extends T</code> means "some subtype of T": safe to read T out. <code>? super T</code> means "some supertype of T": safe to put T in. The rule of thumb is "producer extends, consumer super".</>}
          cost={<>No <code>new T()</code>, no <code>{"List<int>"}</code>, and no two overloads that differ only in the type argument (trap #38). In return, old pre-generics code still runs unchanged.</>}
          eg={<><code>Collections.copy(List&lt;? super T&gt; dest, List&lt;? extends T&gt; src)</code> uses both at once.</>}
        />
        <Code
          id="qa-28"
          code={`static double total(List<? extends Number> src) {      // read Numbers out
    double t = 0; for (Number n : src) t += n.doubleValue(); return t;
}
static void fill(List<? super Integer> sink) { sink.add(42); }   // put Integers in`}
        />
      </QA>
      <QA level="adv" q="33. Records and sealed classes: what problems do they solve?">
        <Ans
          what={<>A record is a class whose only job is to carry data. A sealed class or interface lists exactly which classes may extend it.</>}
          how={<>For a record, the compiler writes the constructor, accessors, <code>equals</code>, <code>hashCode</code> and <code>toString</code>, and makes it final. For a sealed type, <code>permits</code> closes the family, so a <code>switch</code> over it can be checked for missing cases without a <code>default</code>.</>}
          cost={<>Records can't have extra instance fields or extend a class. Sealed types make adding a new subtype a deliberate change that breaks every switch that forgot it. That's the point, but it's still work.</>}
          eg={<>API responses and DTOs as records. A payment result as <code>sealed interface Result permits Success, Failure</code>, handled by one exhaustive switch.</>}
        />
        <Code
          id="qa-29"
          code={`sealed interface Shape permits Sq, Ci {}
record Sq(double side) implements Shape {}
record Ci(double r) implements Shape {}

static double area(Shape s) {
    return switch (s) {            // no default: the compiler knows every case
        case Sq q -> q.side() * q.side();
        case Ci c -> Math.PI * c.r() * c.r();
    };
}`}
          hl="1,6"
        />
      </QA>
      <QA level="adv" q="34. Interviewers sometimes ask about destructors, friend functions and virtual functions. What's the Java answer?">
        <Ans
          what={<>Those are C++ ideas. Java has no destructors and no friend functions, and almost every method is "virtual" already.</>}
          how={<>The garbage collector frees memory, and resources like files are closed with try-with-resources (<code>finalize</code> is deprecated). Package-private access is the closest thing to a friend. Every non-static, non-private, non-final method is overridable, and an abstract method is Java's "pure virtual" function.</>}
          cost={<>You don't control exactly when memory is freed. For memory that's fine; for files and connections it's why you must close them yourself.</>}
          eg={<><code>try (var in = new FileInputStream("a.txt")) {"{ ... }"}</code> closes the file at the end of the block, which is the job a destructor does in C++.</>}
        />
      </QA>

      <h2>Rapid-fire (fresher round)</h2>
      <p>Short questions that often open an interview. One or two sentences each is enough.</p>
      <QA level="basic" q="What are serialization, transient and serialVersionUID?">
        <p>
          Serialization turns an object into bytes (to save or send it); the class must implement the marker interface{" "}
          <code>Serializable</code>. A <code>transient</code> field is skipped and comes back as its default value (0, false,
          null), which suits passwords and caches. <code>serialVersionUID</code> is a version number for the class: if the
          saved bytes and the current class disagree, reading fails with <code>InvalidClassException</code>. Declare it
          yourself, or Java computes one that changes whenever you edit the class.
        </p>
      </QA>
      <QA level="basic" q="final vs finally vs finalize?">
        <p>
          <code>final</code> is a keyword: a final variable can't be reassigned, a final method can't be overridden, a final
          class can't be extended. <code>finally</code> is the block after <code>try</code> that always runs, used for clean-up.{" "}
          <code>finalize()</code> was a method the garbage collector might call before freeing an object; it's unreliable and
          deprecated for removal, so use try-with-resources instead.
        </p>
      </QA>
      <QA level="basic" q="Can you overload main?">
        <p>
          Yes. You can write <code>main(int x)</code> next to <code>main(String[] args)</code>, but the JVM starts the program
          with <code>main(String[] args)</code> only. The other versions are ordinary methods you call yourself.
        </p>
      </QA>
      <QA level="basic" q="What are the ways to create an object?">
        <p>
          <code>new</code>; reflection (<code>Class.forName("Student").getDeclaredConstructor().newInstance()</code>);{" "}
          <code>clone()</code>; and deserialization. Factory methods like <code>List.of</code> and builders also hand you
          objects, but they use <code>new</code> inside. <code>clone()</code> and deserialization skip the constructor.
        </p>
      </QA>
      <QA level="basic" q="What properties must equals() have?">
        <p>
          <strong>Reflexive</strong>: <code>x.equals(x)</code> is true. <strong>Symmetric</strong>: if x equals y, y equals x.{" "}
          <strong>Transitive</strong>: if x equals y and y equals z, x equals z. <strong>Consistent</strong>: same answer every
          time while nothing changes. And <code>x.equals(null)</code> is always false. Plus: equal objects need equal hash
          codes.
        </p>
      </QA>
      <QA level="basic" q="Collection vs Collections?">
        <p>
          <code>Collection</code> is the interface that <code>List</code>, <code>Set</code> and <code>Queue</code> extend.{" "}
          <code>Collections</code> is a helper class of static methods such as <code>sort</code>, <code>max</code>,{" "}
          <code>reverse</code> and <code>unmodifiableList</code>.
        </p>
      </QA>
      <QA level="basic" q="String vs StringBuilder vs StringBuffer?">
        <p>
          <code>String</code> is immutable. <code>StringBuilder</code> is a changeable string, the one to use when building text
          in a loop. <code>StringBuffer</code> is the same but every method is synchronised, so it's slower; you rarely need it.
        </p>
      </QA>
      <QA level="basic" q="What is a marker interface?">
        <p>
          An interface with no methods that just tags a class, so other code can check <code>instanceof</code>.{" "}
          <code>Serializable</code> and <code>Cloneable</code> are the classic ones. Today annotations usually do this job.
        </p>
      </QA>
      <QA level="basic" q="Can a constructor be final, static or abstract?">
        <p>
          No, all three are compile errors (<code>modifier final not allowed here</code>). Constructors aren't inherited, so
          there's nothing to override, hide or leave unimplemented.
        </p>
      </QA>
      <QA level="basic" q="What default values do fields and local variables get?">
        <p>
          Fields get defaults: 0 for numbers, <code>false</code> for boolean, <code>'\u0000'</code> for char, <code>null</code>{" "}
          for objects. Local variables get none: reading one before assigning it is a compile error.
        </p>
      </QA>

      <Recap
        items={[
          <>Four beats per answer: definition, how it works, trade-off, real example.</>,
          <>Most "what runs?" questions reduce to: compile time looks at the reference, runtime looks at the object.</>,
          <>For collections, know HashMap's bucket walk, why ArrayList usually wins, and what fail-fast means.</>,
          <>When a question has a modern answer (records, sealed types, enum Singleton), mention it.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Mastery checklist (ticks shared with each lesson's "Done when")     */
/* ------------------------------------------------------------------ */

function level(n: number) {
  return n >= CHECK_TOTAL - 3 ? "Interview ready" : n >= CHECK_TOTAL * 0.6 ? "Intermediate" : n >= CHECK_TOTAL * 0.3 ? "Getting there" : "Beginner";
}

function ChecklistBody() {
  const [ticks, setTicks] = useState(loadChecks);
  // Only checklist items count: older saves may hold other keys.
  const n = CHECK_IDS.filter((id) => ticks[id]).length;
  const toggle = (id: string, v: boolean) => {
    // From what's saved, not this copy: a lesson's Done-when may have ticked some since.
    const next = { ...loadChecks(), [id]: v };
    setTicks(next);
    saveChecks(next);
  };
  return (
    <>
      <p>
        Tick only what you can do without looking. Your ticks are saved in this browser. Each item links to the lesson that
        teaches it, and the same items are that lesson's "Done when" list, so a tick in either place counts in both.
      </p>
      <Callout kind="tip" title="Your level">
        <p className="score" aria-live="polite">
          {n} of {CHECK_TOTAL} · {level(n)}
        </p>
      </Callout>
      {CHECKS.map(([key, heading, items]) => (
        <section key={key}>
          <h2>{heading}</h2>
          {items.map(([id, lesson, text]) => (
            <label key={id} className="check">
              <input type="checkbox" checked={!!ticks[id]} onChange={(e) => toggle(id, e.target.checked)} />
              <span>
                {text} <a href={`#/oop-java/${lesson}`}>Review →</a>
              </span>
            </label>
          ))}
        </section>
      ))}
      <Recap
        items={[
          <>Untick anything you had to look up, and revisit its lesson.</>,
          <>"Interview ready" means at most three gaps. Close those with the traps and questions.</>,
          <>Re-test yourself a week later: what you can still do cold is what you know.</>,
        ]}
      />
    </>
  );
}

export const INTERVIEW: Lesson[] = [
  {
    id: "traps",
    title: "Interview Traps",
    module: "Interview",
    heading: `${TRAP_COUNT} interview traps`,
    lede: "Predict the output, or say why it won't compile. Every answer is the real output or compiler message.",
    meta: (
      <span>
        <b>Filter:</b> by module · <b>Checked on:</b> Java 26
      </span>
    ),
    Body: TrapsBody,
  },
  {
    id: "qa",
    title: "Interview Questions",
    module: "Interview",
    heading: "34 interview questions and a rapid-fire round",
    lede: "Questions and model answers, from fresher basics to senior design rounds, each in four beats you can say out loud.",
    meta: (
      <span>
        <span className="lvl lvl-basic">BASIC</span> fresher · <span className="lvl lvl-mid">INTER</span> 1–3 years ·{" "}
        <span className="lvl lvl-adv">ADV</span> senior and design rounds
      </span>
    ),
    Body: QABody,
  },
  {
    id: "checklist",
    title: "Mastery Checklist",
    module: "Interview",
    heading: "Mastery checklist",
    lede: "A self-check across every module. Tick only what you can do without looking.",
    Body: ChecklistBody,
  },
];
