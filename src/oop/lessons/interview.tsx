import { Children, isValidElement, useState, type ReactElement, type ReactNode } from "react";
import { cx } from "../../cx";
import { Arrow, Box, Callout, Code, Figure, L, QA, Recap, Svg, T, Trap, type Lesson } from "../kit";

/* ------------------------------------------------------------------ */
/* Interview traps: 40 predict-the-output cards, filterable by module */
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

const T28 = `interface A {
    static void greeting() { System.out.println("Hey I am static method"); }
}
public class Main implements A {
    public static void main(String[] args) {
        A.greeting();          // fine
        Main.greeting();       // ???
    }
}`;

const T29 = `interface A { default void fun() { System.out.println("A"); } }
interface B { default void fun() { System.out.println("B"); } }
public class Main implements A, B {
    public static void main(String[] args) {
        new Main().fun();
    }
}`;

const T30 = `interface Engine {
    int PRICE = 78000;      // looks like an instance field...
}
public class Main implements Engine {
    public static void main(String[] args) {
        PRICE = 90000;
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
    @Override public Human clone() throws CloneNotSupportedException {
        return (Human) super.clone();      // default: shallow
    }
}
public class Main {
    public static void main(String[] args) throws Exception {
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

const T36 = `public class Main {
    enum Week { Monday, Tuesday }
    public static void main(String[] args) {
        System.out.println(Week.valueOf("Monday"));
        System.out.println(Week.valueOf("monday"));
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
        <p>There's no <code>test(int)</code>, so Java looks for the closest match in this order: exact match, then <b>widening</b> (<code>int</code> to <code>long</code> beats <code>int</code> to <code>double</code>), then <b>boxing</b> (<code>Integer</code>), then varargs. Widening wins over boxing.</p>
      </Trap>
      <Trap n={16} tag="OOP 3" q={Q} title="Overloading is decided at compile time" code={T16} output={"Object version\nString version\nString version"}>
        <p>The overload is chosen from the <b>declared</b> type at compile time, so <code>o</code> (declared <code>Object</code>) picks the Object version even though it holds a String. For <code>null</code>, Java picks the most specific type that fits: <code>String</code> is more specific than <code>Object</code>.</p>
      </Trap>
      <Trap n={17} tag="OOP 3" q={Q} title="Calling an overridable method from a constructor" code={T17} output={"Child show, name = null"}>
        <p>The parent constructor runs <em>before</em> the child's field initialisers. Dynamic dispatch still sends <code>show()</code> to <code>Child</code>, which reads <code>name</code> before it has been set. Never call overridable methods from a constructor.</p>
      </Trap>
      <Trap n={18} tag="OOP 3" q={Q} title="Overriding a private method" code={T18} output={"Parent secret"}>
        <p>Private methods are not inherited, so <code>Child.secret()</code> is a brand-new method, not an override. Calls inside <code>Parent</code> stay bound to <code>Parent.secret()</code>. Putting <code>@Override</code> on the child's method would fail to compile.</p>
      </Trap>
      <Trap n={19} tag="OOP 4" q={Q} title="Making an overriding method less visible" code={T19} outputKind="compile" output={"Main.java:6: error: show() in Child cannot override show() in Parent\n    protected void show() { }\n                   ^\n  attempting to assign weaker access privileges; was public\n1 error"}>
        <p>An override may keep or widen access (<code>protected</code> to <code>public</code>) but never narrow it. Otherwise code holding a <code>Parent</code> reference could call a method the <code>Child</code> refused to expose.</p>
      </Trap>
      <Trap n={20} tag="OOP 3" q={Q} title="Initialisation order across a hierarchy" code={T20} output={"1 Parent static block\n2 Child static block\n3 Parent instance block\n4 Parent constructor\n5 Child instance block\n6 Child constructor\n--- second object ---\n3 Parent instance block\n4 Parent constructor\n5 Child instance block\n6 Child constructor"}>
        <p>Static blocks run once, parent first, when the classes are loaded. For every object: the parent's instance blocks and constructor run, then the child's. That's why <code>super(...)</code> has to happen before the child's own setup.</p>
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
      <Trap n={28} tag="OOP 5" q={Q} title="Calling a static interface method" code={T28} outputKind="compile" output={"Main.java:7: error: cannot find symbol\n        Main.greeting();       // ???\n            ^\n  symbol:   method greeting()\n  location: class Main\n1 error"}>
        <p>Static interface methods are <b>not</b> inherited by implementing classes or sub-interfaces. Call them only through the interface name, <code>A.greeting()</code>. That's also why a static interface method must have a body.</p>
      </Trap>
      <Trap n={29} tag="OOP 5" q={Q} title="Two interfaces with the same default method" code={T29} outputKind="compile" output={"Main.java:3: error: types A and B are incompatible;\npublic class Main implements A, B {\n       ^\n  class Main inherits unrelated defaults for fun() from types A and B\n1 error"}>
        <p>The compiler won't guess. You must override <code>fun()</code> in <code>Main</code>, and you may delegate with <code>A.super.fun()</code>. Contrast this with abstract methods: when two interfaces declare the same <em>abstract</em> method (like <code>start()</code> in <code>Engine</code> and <code>Media</code>), a single implementation satisfies both, which is exactly the problem the <code>NiceCar</code> example (Composition lesson) solves.</p>
      </Trap>
      <Trap n={30} tag="OOP 5" q={Q} title="Changing an interface variable" code={T30} outputKind="compile" output={"Main.java:6: error: cannot assign a value to static final variable PRICE\n        PRICE = 90000;\n        ^\n1 error"}>
        <p>Every field in an interface is implicitly <code>public static final</code>: a constant that must be initialised and can never be reassigned.</p>
      </Trap>
      <Trap n={31} tag="OOP 6" q={Q} title="Catching the general exception first" code={T31} outputKind="compile" output={"Main.java:7: error: exception ArithmeticException has already been caught\n        } catch (ArithmeticException e) {\n          ^\n1 error"}>
        <p>Catch blocks are tried top to bottom. <code>Exception</code> already catches every <code>ArithmeticException</code>, so the second block could never run and the compiler rejects it. Order catches from most specific to most general.</p>
      </Trap>
      <Trap n={32} tag="OOP 6" q={Q} title={<>Does <code>finally</code> run after <code>return</code>?</>} code={T32} output={"finally runs\n1"}>
        <p>Yes. <code>finally</code> runs whether the <code>try</code> block finishes normally, returns, or throws. The only exceptions are things like <code>System.exit()</code> or the JVM crashing.</p>
      </Trap>
      <Trap n={33} tag="OOP 6" q={Q} title={<>Is <code>clone()</code> a deep copy?</>} code={T33} output={"100\nfalse"}>
        <p><code>Object.clone()</code> makes a new object but copies fields as-is, so the array <em>reference</em> is shared and a change through the twin shows up in the original. For a deep copy, clone the array too (<code>twin.arr = arr.clone()</code>). Also, <code>clone()</code> does not call any constructor, and forgetting <code>implements Cloneable</code> throws <code>CloneNotSupportedException</code>.</p>
        <Figure caption={<><code>clone()</code> made a second <code>Human</code>, so <code>kunal == twin</code> is false. But both <code>arr</code> fields point to the same array, so <L line={12} code="trap-33" /> shows up in <code>kunal</code>.</>}>
          <Svg w={580} h={170} label="Two Human objects sharing one int array after a shallow clone">
            <Box x={10} y={14} w={190} h={60} tone="blue" label="KUNAL" title="arr" line={10} code="trap-33" />
            <Box x={10} y={96} w={190} h={60} tone="blue" label="TWIN · A NEW OBJECT" title="arr" line={11} code="trap-33" />
            <Box x={350} y={52} w={220} h={64} tone="red" label="ONE SHARED int[]" title="{100, 4, 5}" line={12} code="trap-33" />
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
      <Trap n={36} tag="OOP 7" q={Q} title={<><code>valueOf</code> with the wrong case</>} code={T36} outputKind="runtime" output={"Monday\nException in thread \"main\" java.lang.IllegalArgumentException: No enum constant Main.Week.monday\n\tat java.base/java.lang.Enum.valueOf(Enum.java:293)\n\tat Main$Week.valueOf(Main.java:2)\n\tat Main.main(Main.java:5)"}>
        <p><code>valueOf</code> needs the exact constant name, case included. Anything else throws <code>IllegalArgumentException</code> at runtime. When the input comes from users, normalise it first or loop over <code>values()</code> and compare names.</p>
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
      </TrapList>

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
/* 30 interview questions                                             */
/* ------------------------------------------------------------------ */

function QABody() {
  return (
    <>
      <p>
        Built from the GeeksforGeeks interview list (rewritten for Java, with corrections), frequently asked interview topics,
        and common senior-level follow-ups. Each answer is short enough to say out loud. Click a question to open it.
      </p>

      <h2>Basic</h2>
      <QA level="basic" q="1. What is OOP, and how is it different from procedural programming?">
        <p>
          OOP organises a program around objects that bundle data with the methods that work on it. Procedural code keeps data
          and functions separate and passes data around. OOP gives you encapsulation to protect data, inheritance and
          composition for reuse, and polymorphism so new types can be added without rewriting old code. The cost: more design
          up front, and more structure than a small script needs.
        </p>
      </QA>
      <QA level="basic" q="2. Class vs object? How much memory does a class take?">
        <p>
          A class is a blueprint, a logical construct. An object is an instance of it, a physical reality on the heap. Declaring
          a class allocates no object memory: its metadata and method code are loaded once, when the class is first used, into
          the method area (Metaspace). Every <code>new</code> allocates heap memory for one object's fields.
        </p>
        <p>
          See <a href="#/oop-java/objects-memory">Objects, new &amp; Memory</a>.
        </p>
      </QA>
      <QA level="basic" q="3. What are the four pillars?">
        <p>
          <strong>Encapsulation</strong>: bundle data and methods, restrict access. <strong>Inheritance</strong>: reuse a
          parent's members (is-a). <strong>Polymorphism</strong>: one call, many behaviours (overloading and overriding).{" "}
          <strong>Abstraction</strong>: expose what, hide how (abstract classes and interfaces).
        </p>
      </QA>
      <QA level="basic" q="4. Encapsulation vs abstraction vs data hiding?">
        <p>
          Abstraction solves design-level problems: it decides what an object exposes. Encapsulation solves
          implementation-level problems: it wraps the data and controls access to it. Data hiding is the narrow security part,
          making fields <code>private</code>. Encapsulation achieves data hiding.
        </p>
      </QA>
      <QA level="basic" q="5. What is a constructor? What kinds are there? Can it be overloaded, private or inherited?">
        <p>
          A constructor initialises a new object. It has the class name and no return type. Kinds: default (supplied by Java
          only if you write none), no-arg, parameterised, copy (you write it yourself), and private (Singleton, factories).
          Constructors can be overloaded and chained with <code>this(...)</code>. They are never inherited: a child calls them
          with <code>super(...)</code>.
        </p>
      </QA>
      <QA level="basic" q="6. Is Java pass-by-value or pass-by-reference?">
        <p>
          Always pass-by-value. For objects the value copied is the reference, so a method can change the object's fields but
          can't make the caller's variable point to a different object. That's why swapping two <code>Integer</code> parameters
          inside a method has no effect (trap #01).
        </p>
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
        <p>
          <strong>Overloading</strong>: same name, different parameter list, usually in one class, chosen at compile time from
          the declared types. The return type alone can't distinguish overloads. <strong>Overriding</strong>: a child redefines
          a parent's method with the same signature, chosen at runtime from the actual object. It can't reduce visibility or
          throw broader checked exceptions, and it may use a covariant return type.
        </p>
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
        <p>
          <code>private</code>: the class only. Default (no keyword): the package. <code>protected</code>: the package plus
          subclasses elsewhere, but in another package only through the subclass's own type, never on a plain parent object
          (trap #22). <code>public</code>: everyone. Top-level classes can only be <code>public</code> or default.
        </p>
      </QA>
      <QA level="basic" q="9. Can you call a method without creating an object?">
        <p>
          Yes, if it's <code>static</code>: <code>Math.max(2, 3)</code>, or <code>main</code> itself. Static methods belong to
          the class, can't use <code>this</code>, and can only reach instance members through an object reference.
        </p>
      </QA>
      <QA level="basic" q="10. Which kinds of inheritance does Java support, and why not multiple?">
        <p>
          Single, multilevel and hierarchical, with classes. Multiple and hybrid only through interfaces. With two parent
          classes that both define the same field or method, a call would be ambiguous, so Java forbids it. Interfaces carry no
          instance state, and their default-method clashes must be resolved explicitly (Q18).
        </p>
      </QA>

      <h2>Intermediate</h2>
      <QA level="mid" q="11. Abstract class or interface: how do you choose?">
        <p>
          Use an abstract class for an is-a family that shares state or code, and needs constructors or non-public members. Use
          an interface for a capability that unrelated classes can have (<code>Comparable</code>, <code>Runnable</code>), or
          whenever a class needs several of them. Since Java 8 interfaces can carry default behaviour, so when in doubt start
          with an interface.
        </p>
      </QA>
      <QA level="mid" q="12. Can you override static, private or final methods?">
        <p>
          None of them. Static methods are <em>hidden</em>, not overridden: the call is chosen by the reference type (trap #14).
          Private methods aren't inherited, so a same-named child method is a new method (trap #18). Final methods are
          explicitly closed to overriding.
        </p>
      </QA>
      <QA
        level="mid"
        q={
          <>
            13. <code>Parent p = new Child();</code> What can you call on <code>p</code>, and what runs?
          </>
        }
      >
        <p>
          You can call only what <code>Parent</code> declares: the compiler checks the reference type. For an overridden
          method, <code>Child</code>'s version runs (dynamic method dispatch). Fields are not polymorphic: <code>p.field</code>{" "}
          reads <code>Parent</code>'s field. <code>Child c = new Parent();</code> doesn't compile, and forcing it with a cast
          throws <code>ClassCastException</code>. Full walkthrough: <a href="#/oop-java/parent-ref">Parent Reference, Child Object</a>.
        </p>
      </QA>
      <QA level="mid" q="14. Static vs dynamic binding?">
        <p>
          Static (early) binding happens at compile time: overloaded methods, static, private and final methods, and all field
          access. Dynamic (late) binding happens at runtime, for overridden instance methods, through the JVM's virtual method
          table.
        </p>
      </QA>
      <QA
        level="mid"
        q={
          <>
            15. <code>this</code> vs <code>super</code>?
          </>
        }
      >
        <p>
          <code>this</code> is the current object: it tells fields from parameters, calls sibling constructors with{" "}
          <code>this(...)</code>, and can be passed or returned. <code>super</code> is the immediate parent:{" "}
          <code>super(...)</code> calls its constructor (first statement, inserted automatically if missing),{" "}
          <code>super.m()</code> calls its version of a method, and <code>super.x</code> reaches a hidden field. Neither can be
          used in a static context, and there's no <code>super.super</code>.
        </p>
      </QA>
      <QA
        level="mid"
        q={
          <>
            16. <code>==</code> vs <code>equals()</code>? What is the equals/hashCode contract?
          </>
        }
      >
        <p>
          <code>==</code> compares references (the same object?). <code>equals</code> compares meaning, if the class overrides
          it. Contract: equal objects must have equal hash codes, because hash-based collections find the bucket by{" "}
          <code>hashCode</code> before calling <code>equals</code> (trap #23). Override both together, using the same fields,
          and handle <code>null</code> and other types in <code>equals</code>.
        </p>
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
        <p>
          <strong>Association</strong>: one object uses another, and both live independently (teacher and student).{" "}
          <strong>Aggregation</strong>: a weak has-a, where the part is passed in and survives the whole (department and
          professors). <strong>Composition</strong>: a strong has-a, where the part is created and owned by the whole and dies
          with it (house and rooms).
        </p>
      </QA>
      <QA level="mid" q="18. What is the diamond problem, and how does Java handle it?">
        <p>
          If D inherits from B and C, which both inherit from A, which version of A's method does D get? Java forbids multiple
          class inheritance, so it can't happen with classes. With interface default methods it can. Rules: a class method wins
          over any default; a more specific interface wins; otherwise D must override, and can pick one with{" "}
          <code>B.super.m()</code>.
        </p>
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
        <p>
          A shallow copy duplicates the object but shares the objects its fields point to; <code>Object.clone()</code> is
          shallow (trap #33). A deep copy also copies those inner mutable objects, so the two are fully independent. Prefer copy
          constructors over <code>clone()</code>, which needs <code>Cloneable</code>, a cast and a checked exception, and skips
          constructors.
        </p>
      </QA>
      <QA level="mid" q="20. Can an abstract class have a constructor? Why, if you can't instantiate it?">
        <p>
          Yes. It runs through <code>super(...)</code> whenever a concrete subclass is created, and initialises the fields the
          abstract class declares (trap #27). What's illegal is an <em>abstract</em> constructor, and{" "}
          <code>abstract static</code> or <code>abstract final</code> methods.
        </p>
      </QA>
      <QA level="mid" q="21. Static nested class vs inner class?">
        <p>
          A static nested class doesn't need an outer object (<code>new Outer.Nested()</code>) and can't touch the outer
          object's instance fields. An inner class is tied to an outer instance (<code>outer.new Inner()</code>), can read its
          private fields, and keeps a hidden reference to it. "Static" there doesn't mean the nested class's objects share
          fields.
        </p>
      </QA>
      <QA
        level="mid"
        q={
          <>
            22. Why are <code>String</code> and the wrappers final and immutable?
          </>
        }
      >
        <p>
          Security and safety: strings are used for class names, file paths and keys. If they could change, or be subclassed
          with altered <code>equals</code>/<code>hashCode</code>, a <code>HashMap</code> key could silently break and
          validation could be bypassed. Immutability also makes them thread-safe and lets the JVM share literals (the string
          pool) and cache small <code>Integer</code> values (trap #25).
        </p>
      </QA>

      <h2>Advanced</h2>
      <QA level="adv" q="23. When should you prefer composition over inheritance?">
        <p>
          When the relationship is has-a, when behaviour must change at runtime, or when inheriting would force you to disable
          a parent method. That last case breaks Liskov: <code>Penguin extends Bird</code> with a throwing <code>fly()</code>.
          The NiceCar example in <a href="#/oop-java/composition">Composition</a> swaps its engine object at runtime, which
          inheritance can never do.
        </p>
      </QA>
      <QA level="adv" q="24. Explain SOLID with a violation for each.">
        <ul>
          <li>
            <strong>S</strong>ingle responsibility: a <code>User</code> class that also sends emails and saves to the database.
          </li>
          <li>
            <strong>O</strong>pen/closed: an if/else on payment type that you edit for each new type.
          </li>
          <li>
            <strong>L</strong>iskov substitution: <code>Square extends Rectangle</code> breaking <code>setWidth</code>.
          </li>
          <li>
            <strong>I</strong>nterface segregation: a fat <code>Printer</code> interface forcing every printer to implement{" "}
            <code>fax()</code>.
          </li>
          <li>
            <strong>D</strong>ependency inversion: <code>new MySQLDatabase()</code> hard-coded inside a service instead of an
            injected interface.
          </li>
        </ul>
      </QA>
      <QA level="adv" q="25. Write a thread-safe Singleton.">
        <p>
          Simplest: <code>enum Registry {"{ INSTANCE; }"}</code>, which is also safe against serialization and reflection. Lazy:
          the holder idiom below, where the JVM's class loading does the locking. Or double-checked locking with a{" "}
          <code>volatile</code> field. The basic lazy null-check version isn't thread-safe.
        </p>
        <Code
          id="qa-25"
          code={`class Config {
    private Config() { }
    private static class Holder { static final Config INSTANCE = new Config(); }
    static Config get() { return Holder.INSTANCE; }   // Holder loads on first call
}`}
          hl="3"
        />
      </QA>
      <QA level="adv" q="26. How do you make a class immutable?">
        <p>
          Make the class <code>final</code>. Make every field <code>private final</code>, set in the constructor. Provide no
          setters; "modifiers" return new objects. Defensively copy mutable inputs (<code>List.copyOf</code>), and never expose
          mutable internals. Or use a <code>record</code>, and still copy mutable components in its compact constructor (trap
          #39 shows what goes wrong without it).
        </p>
        <Code
          id="qa-26"
          code={`record Team(String name, List<String> members) {
    Team { members = List.copyOf(members); }   // defensive, unmodifiable copy
}`}
          hl="2"
        />
      </QA>
      <QA level="adv" q="27. Checked vs unchecked exceptions, and how they interact with overriding.">
        <p>
          Checked exceptions (<code>Exception</code> but not <code>RuntimeException</code>) must be caught or declared, and
          represent recoverable conditions. Unchecked ones (<code>RuntimeException</code>) usually signal bugs. An override may
          throw fewer or narrower checked exceptions than the parent, never new or broader ones. Unchecked exceptions are
          unrestricted.
        </p>
      </QA>
      <QA
        level="adv"
        q={
          <>
            28. What is type erasure? What does <code>? extends</code> vs <code>? super</code> mean?
          </>
        }
      >
        <p>
          Generics are checked at compile time, then erased to <code>Object</code> or their bound, so there's no{" "}
          <code>new T()</code>, no <code>{"List<int>"}</code>, and no overloading that differs only in a type argument (trap
          #38). PECS, "producer extends, consumer super": use <code>? extends T</code> for a source you read from and{" "}
          <code>? super T</code> for a sink you write to.
        </p>
        <Code
          id="qa-28"
          code={`static double total(List<? extends Number> src) {      // read Numbers out
    double t = 0; for (Number n : src) t += n.doubleValue(); return t;
}
static void fill(List<? super Integer> sink) { sink.add(42); }   // put Integers in`}
        />
      </QA>
      <QA level="adv" q="29. Records and sealed classes: what problems do they solve?">
        <p>
          Records remove the boilerplate of data classes: they generate the constructor, accessors, <code>equals</code>,{" "}
          <code>hashCode</code> and <code>toString</code>, and are final. Sealed classes restrict who can extend a type (
          <code>permits</code>), so a <code>switch</code> over its subtypes can be checked for completeness by the compiler.
          Together they model fixed sets of data shapes cleanly.
        </p>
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
      <QA level="adv" q="30. GFG also asks about destructors, friend functions and virtual functions. What's the Java answer?">
        <p>
          Those are C++ ideas. Java has no destructors: the garbage collector reclaims memory, and resources are released with
          try-with-resources (<code>finalize</code> is deprecated). There are no friend functions: package-private access is the
          closest equivalent. Every non-static, non-private, non-final Java method is effectively virtual, and an abstract
          method is Java's "pure virtual" function.
        </p>
      </QA>

      <Recap
        items={[
          <>Answer in two or three sentences: the rule, then the reason, then a one-line example.</>,
          <>Most "what runs?" questions reduce to: compile time looks at the reference, runtime looks at the object.</>,
          <>Know the C++-only ideas (destructors, friends, virtual) and the Java equivalent for each.</>,
          <>When a question has a modern answer (records, sealed types, enum Singleton), mention it.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Mastery checklist (ticks saved in localStorage "oop_checks")       */
/* ------------------------------------------------------------------ */

// [id, lesson to revisit, text]. Ids c1..c24 match the old page, so saved ticks carry over.
const CHECKS: [string, ReactNode, [string, string, ReactNode][]][] = [
  [
    "f",
    "Foundations (OOP 1–2)",
    [
      ["c1", "objects-memory", <>Draw stack, heap and Metaspace for <code>Student a = new Student(); Student b = a;</code></>],
      ["c2", "wrappers-final", <>Explain why swapping two Integers in a method does nothing</>],
      ["c3", "constructors", <>Write a class with no-arg, parameterised and copy constructors chained with <code>this(...)</code></>],
      ["c4", "wrappers-final", <>Explain what <code>final</code> on a reference does and doesn't protect</>],
      ["c5", "static", <>Say when a static block runs and why <code>main</code> is static</>],
      ["c6", "inner-classes", <>Create both a static nested and an inner class object from <code>main</code></>],
      ["c7", "singleton", <>Write a thread-safe Singleton in two different ways</>],
    ],
  ],
  [
    "p",
    "The pillars (OOP 3–4)",
    [
      ["c8", "parent-ref", <>Predict what a parent reference to a child object can call, and which version runs</>],
      ["c9", "super-order", <>List the full initialisation order for <code>new Child()</code></>],
      ["c10", "polymorphism", <>Resolve an overload call using exact → widening → boxing → varargs</>],
      ["c11", "polymorphism", <>State the overriding rules (access, exceptions, covariant return, static, private, final)</>],
      ["c12", "encap-abs", <>Explain encapsulation vs abstraction vs data hiding in two sentences</>],
      ["c13", "access", <>Explain the protected-from-another-package rule and why it exists</>],
      ["c14", "object-class", <>Write a correct <code>equals</code> and <code>hashCode</code>, and say what breaks without the second</>],
    ],
  ],
  [
    "a",
    "Abstraction and beyond (OOP 5–7)",
    [
      ["c15", "abstract", <>Answer every row of the abstract-class rules table</>],
      ["c16", "interfaces", <>Use default, static and private interface methods correctly</>],
      ["c17", "interfaces", <>Resolve a default-method diamond with all three rules</>],
      ["c18", "composition", <>Refactor an inheritance design into composition (NiceCar)</>],
      ["c19", "generics", <>Build a generic class with a bounded type and explain type erasure</>],
      ["c20", "comparing-lambdas", <>Write <code>compareTo</code> and a <code>Comparator</code> lambda without the subtraction bug</>],
      ["c21", "exceptions", <>Order catch blocks correctly and write a custom checked exception</>],
      ["c22", "cloning", <>Write shallow and deep copies and explain which fields differ</>],
      ["c23", "enums", <>Write an enum with fields, a constructor and an interface</>],
      ["c24", "records-sealed", <>Write an immutable record with a defensive copy, and a sealed hierarchy with an exhaustive switch</>],
    ],
  ],
];
const TOTAL = CHECKS.reduce((n, [, , items]) => n + items.length, 0);
const KEY = "oop_checks";

function loadTicks(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function level(n: number) {
  return n >= TOTAL - 3 ? "Interview ready" : n >= TOTAL * 0.6 ? "Intermediate" : n >= TOTAL * 0.3 ? "Getting there" : "Beginner";
}

function ChecklistBody() {
  const [ticks, setTicks] = useState(loadTicks);
  const n = Object.values(ticks).filter(Boolean).length;
  const toggle = (id: string, v: boolean) => {
    const next = { ...ticks, [id]: v };
    setTicks(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage blocked: ticks last for this visit only */
    }
  };
  return (
    <>
      <p>
        Tick only what you can do without looking. Your ticks are saved in this browser. Each item links to the lesson that
        teaches it.
      </p>
      <Callout kind="tip" title="Your level">
        <p className="score" aria-live="polite">
          {n} of {TOTAL} · {level(n)}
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
    heading: "40 interview traps",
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
    title: "30 Interview Questions",
    module: "Interview",
    heading: "30 interview questions",
    lede: "Questions and model answers, from fresher basics to senior design rounds.",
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
