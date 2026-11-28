import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Figure, Hot, L, Later, Points, Recap, Scenario, Side, Step, Stepper, Svg, T, Table, type Lesson } from "../kit";

/* ------------------------------------------------------------------ */
/* Access modifiers                                                    */
/* ------------------------------------------------------------------ */

const ACCOUNT_CODE = `package bank;

public class Account {
    private long balancePaise;               // only Account itself (Rs 1 = 100 paise)
    String branch = "Pune";                  // default: anyone in package bank
    protected void audit() {                 // package bank + subclasses anywhere
        System.out.println("audit: balance " + balancePaise + " paise");
    }
    public void deposit(long paise) {        // everyone
        balancePaise += paise;
    }
}`;

const TELLER_CODE = `package bank;

public class Teller {                        // same package as Account
    public void open(Account a) {
        a.deposit(50_000);                   // Rs 500, public
        a.audit();                           // protected: same package is enough
        System.out.println(a.branch);        // default: same package
        // a.balancePaise = 0;               // private: compile error even here
    }
}`;

const OUTSIDER_CODE = `package app;

import bank.Account;
import bank.Teller;

public class Main {
    public static void main(String[] args) {
        Account a = new Account();
        new Teller().open(a);
        a.deposit(25_000);    // public: fine from anywhere
        a.audit();            // protected, and Main is not a subclass
        a.branch = "Delhi";   // default, and Main is in another package
        a.balancePaise = 0;   // private
    }
}`;

const LOAN_CODE = `package loans;

import bank.Account;

public class LoanAccount extends Account {
    void review(LoanAccount other, Account plain) {
        audit();              // inherited
        this.audit();         // through my own type
        other.audit();        // other is a LoanAccount too
        plain.audit();        // plain could be any kind of Account
    }
}`;

const EX_COUNTER_OK = `class Counter {
    private int count;                       // only Counter can change it
    public int getCount() { return count; }  // anyone can read it
    public void increment() { count++; }
}

public class Main {
    public static void main(String[] args) {
        Counter c = new Counter();
        c.increment();
        c.increment();
        System.out.println(c.getCount());
    }
}`;

const EX_COUNTER = `class Counter {
    private int count;                       // only Counter can change it
    public int getCount() { return count; }  // anyone can read it
    public void increment() { count++; }
}

public class Main {
    public static void main(String[] args) {
        Counter c = new Counter();
        c.increment();
        c.increment();
        System.out.println(c.getCount());
        c.count = 5;
    }
}`;

const EX_SAV_ACCOUNT = `package bank;

public class Account {
    private long balancePaise;
    protected void audit() {
        System.out.println("audit: balance " + balancePaise + " paise");
    }
}`;

const EX_SAVINGS = `package savings;

import bank.Account;

public class SavingsAccount extends Account {
    void yearEnd(SavingsAccount mine, Account any) {
        this.audit();       // my own object
        mine.audit();       // declared as SavingsAccount
        any.audit();        // declared as plain Account
    }
}`;

// One picture per step: package bank on the left, package loans on the right,
// and the object the call goes through.
function ProtectedFig({ target, ok, call }: { target: "self" | "other" | "plain" | "none"; ok?: boolean; call?: string }) {
  return (
    <Svg w={660} h={236} label="Protected access from package loans">
      <T x={20} y={20} kind="lab" anchor="start">
        PACKAGE bank
      </T>
      <rect className="sv-zone" x={10} y={28} width={250} height={196} rx={10} />
      <Box x={30} y={44} w={210} h={62} tone="amber" title="Account" sub={["protected audit()"]} code="loan" line={3} />
      <Box
        x={30}
        y={130}
        w={210}
        h={62}
        dashed
        tone={target === "plain" ? "red" : "plain"}
        title="some other subclass?"
        sub={["not LoanAccount"]}
        mono={false}
      />
      <T x={300} y={20} kind="lab" anchor="start">
        PACKAGE loans
      </T>
      <rect className="sv-zone" x={290} y={28} width={360} height={196} rx={10} />
      <Box
        x={310}
        y={44}
        w={230}
        h={62}
        tone={target === "self" || target === "other" ? "green" : "accent"}
        title="LoanAccount"
        sub={["extends Account"]}
        code="loan"
        line={5}
      />
      <Arrow from={[310, 75]} to={[242, 75]} head="tri" />
      {target === "plain" && <Arrow from={[310, 96]} to={[242, 150]} tone="red" head="red" label="plain may be this" labelAt={[290, 140]} />}
      {call && (
        <>
          <T x={470} y={150} kind="tm">
            {call}
          </T>
          <T x={470} y={180} kind={ok ? "g" : "r"}>
            {ok ? "✓ compiles" : "✗ protected access in Account"}
          </T>
        </>
      )}
    </Svg>
  );
}

function AccessBody() {
  return (
    <>
      <Scenario
        title="A bank and the people who touch an account"
        cast={[
          ["Account", "the account itself (package bank): owns the balance"],
          ["Teller", "bank staff (same package bank): can see internal details"],
          ["LoanAccount", "a specialised account built by the loans team (package loans): a subclass"],
          ["Main", "a customer app (package app): an outsider, gets only the public counter"],
        ]}
      >
        <p>
          The balance is the account's own secret. The branch code is fine for bank staff, but not for outsiders. The audit
          routine is for staff and for specialised accounts that build on <code>Account</code>. Depositing money is open to
          everyone. Four people, four levels of trust: that is exactly what Java's four access levels express.
        </p>
      </Scenario>

      <Figure
        caption={
          <>
            Each level includes everything inside it. A mnemonic: <strong>private</strong> is only me, <strong>default</strong>{" "}
            adds my package friends, <strong>protected</strong> adds my children, <strong>public</strong> is everyone.
          </>
        }
      >
        <Svg w={600} h={262} label="Access levels as nested regions">
          <Hot code="acct" line={9}>
            <rect className="sv-green" x={10} y={10} width={580} height={242} rx={14} />
            <T x={30} y={36} kind="t" anchor="start">
              public
            </T>
            <T x={96} y={36} kind="s" anchor="start">
              everyone, even Main in package app
            </T>
            <T x={570} y={36} kind="sm" anchor="end">
              deposit()
            </T>
          </Hot>
          <Hot code="acct" line={6}>
            <rect className="sv-amber" x={36} y={50} width={528} height={188} rx={12} />
            <T x={56} y={76} kind="t" anchor="start">
              protected
            </T>
            <T x={140} y={76} kind="s" anchor="start">
              + subclasses in any package (LoanAccount)
            </T>
            <T x={544} y={76} kind="sm" anchor="end">
              audit()
            </T>
          </Hot>
          <Hot code="acct" line={5}>
            <rect className="sv-accent" x={62} y={90} width={476} height={134} rx={10} />
            <T x={82} y={116} kind="t" anchor="start">
              default
            </T>
            <T x={146} y={116} kind="s" anchor="start">
              (no keyword) + package bank (Teller)
            </T>
            <T x={518} y={116} kind="sm" anchor="end">
              branch
            </T>
          </Hot>
          <Hot code="acct" line={4}>
            <rect className="sv-red" x={88} y={130} width={424} height={80} rx={8} />
            <T x={108} y={158} kind="t" anchor="start">
              private
            </T>
            <T x={168} y={158} kind="s" anchor="start">
              only Account itself
            </T>
            <T x={492} y={158} kind="sm" anchor="end">
              balancePaise
            </T>
            <T x={108} y={188} kind="sm" anchor="start">
              sensitive state: balance, password
            </T>
          </Hot>
        </Svg>
      </Figure>

      <Code id="acct" file="bank/Account.java" code={ACCOUNT_CODE} hl="4-6,9" />

      <p>
        One member per level: <L code="acct" line={4} /> is private, <L code="acct" line={5} /> has no keyword so it is
        default (package-private), <L code="acct" line={6} /> is protected and <L code="acct" line={9} /> is public.
      </p>

      <Table
        head={["Modifier", "Same class", "Same package", "Subclass, other package", "Everyone else"]}
        rows={[
          [<code>public</code>, "✓", "✓", "✓", "✓"],
          [<code>protected</code>, "✓", "✓", "✓ through inheritance only", "✗"],
          ["default (none)", "✓", "✓", "✗", "✗"],
          [<code>private</code>, "✓", "✗", "✗", "✗"],
        ]}
      />

      <h2>Inside the package vs outside it</h2>
      <p>
        <code>Teller</code> lives in package <code>bank</code>, so it sees everything except the private balance.{" "}
        <code>Main</code> lives in package <code>app</code> and is not a subclass, so only the public method is left.
      </p>
      <Compare>
        <Side kind="good" title="Same package · compiles">
          <Code id="teller" file="bank/Teller.java" code={TELLER_CODE} hl="6-7" />
          <p>
            <L code="teller" line={6} /> and <L code="teller" line={7} /> are fine: protected and default both include the
            package. <L code="teller" line={8} /> would fail even here, because private means this class only.
          </p>
        </Side>
        <Side kind="bad" title="Other package, not a subclass">
          <Code
            id="outside"
            file="app/Main.java"
            code={OUTSIDER_CODE}
            hl="11-13"
            outputKind="compile"
            output={`app/Main.java:11: error: audit() has protected access in Account
app/Main.java:12: error: branch is not public in Account; cannot be accessed from outside package
app/Main.java:13: error: balancePaise has private access in Account`}
          />
          <p>
            Only <L code="outside" line={10} /> survives. Delete <L code="outside" line="11-13">lines 11 to 13</L> and it runs:
            the teller's visit prints <code>audit: balance 50000 paise</code> and <code>Pune</code>.
          </p>
        </Side>
      </Compare>

      <h2>The important point about protected</h2>
      <Callout kind="rule" title="The rule">
        <p>
          In a <em>different</em> package, a subclass may use a protected member only through <strong>its own type</strong>:
          inherited (<code>audit()</code>, <code>this.audit()</code>) or on a reference of the subclass type. It may not use it
          on a plain <code>Account</code> reference.
        </p>
      </Callout>
      <p>
        <code>LoanAccount</code> is in package <code>loans</code>. Step through its four calls and see which compile.
      </p>

      <Stepper
        code="loan"
        after={
          <Code
            id="loan"
            file="loans/LoanAccount.java"
            code={LOAN_CODE}
            hl="10"
            outputKind="compile"
            output={`loans/LoanAccount.java:10: error: audit() has protected access in Account
        plain.audit();        // plain could be any kind of Account
             ^`}
          />
        }
      >
        <Step line="3,5" caption={<><code>LoanAccount</code> extends <code>Account</code> from another package. It inherits <code>audit()</code>, but the default <code>branch</code> does not cross the package line (<code>branch is not public in Account; cannot be accessed from outside package</code>).</>}>
          <ProtectedFig target="none" />
        </Step>
        <Step line="7" caption={<><code>audit()</code> runs on <em>this</em> object, which is a LoanAccount. Using an inherited member is exactly what protected allows.</>}>
          <ProtectedFig target="self" ok call="audit()" />
        </Step>
        <Step line="8" caption={<><code>this.audit()</code> is the same call written out. <code>this</code> has type LoanAccount.</>}>
          <ProtectedFig target="self" ok call="this.audit()" />
        </Step>
        <Step line="9" caption={<><code>other</code> is declared as <strong>LoanAccount</strong>. Whatever it really is, it is LoanAccount or a subclass of it, so it belongs to this family. Compiles.</>}>
          <ProtectedFig target="other" ok call="other.audit()" />
        </Step>
        <Step line="10" caption={<><code>plain</code> is declared as <strong>Account</strong>. It might be some other team's subclass that LoanAccount knows nothing about. Java refuses: compile error.</>}>
          <ProtectedFig target="plain" ok={false} call="plain.audit()" />
        </Step>
      </Stepper>

      <p>
        The reasoning: sibling subclasses know nothing about each other. Letting <code>LoanAccount</code> poke another
        subclass's protected internals through an <code>Account</code> reference would be unsafe. The same applies to{" "}
        <code>new Account().audit()</code> written inside <code>LoanAccount</code>: that object is a plain Account, not "me".
        The <a href="#/oop-java/traps">Interview Traps</a> lesson compiles this case across two real packages too.
      </p>

      <h2>When to use which</h2>
      <Points>
        <li>
          <code>private</code>: the default choice for fields, and for helper methods that are internal details, like{" "}
          <code>balancePaise</code>.
        </li>
        <li>
          <code>public</code>: the operations other code should use, like <code>deposit()</code>. Making everything public is
          very dangerous: anyone could set the balance.
        </li>
        <li>
          <code>protected</code>: hooks meant for subclasses to use or override, like <code>audit()</code>.
        </li>
        <li>default: classes and helpers shared inside one package only, like <code>branch</code>.</li>
      </Points>

      <Callout kind="trap" title="Interview follow-ups">
        <p>
          A top-level class can only be <code>public</code> or default, never <code>private</code> or <code>protected</code>{" "}
          (<code>private class X {"{}"}</code> gives <code>error: modifier private not allowed here</code>). Only one public
          top-level class is allowed per file, and the file must share its name. An override can't make a method less visible
          (see "Making an overriding method less visible" in the <a href="#/oop-java/traps">Interview Traps</a>).
        </p>
      </Callout>

      <Exercise
        title="Write it · a counter only it can change"
        hint={<>Private field, public getter, public <code>increment()</code>. Then try assigning the field from <code>Main</code>.</>}
        solution={
          <>
            <Code id="ex-counter-ok" code={EX_COUNTER_OK} hl="2-4" output={`2`} />
            <p>Adding <code>c.count = 5;</code> to <code>main</code> fails to compile:</p>
            <Code
              id="ex-counter"
              code={EX_COUNTER}
              hl="13"
              outputKind="compile"
              output={`Main.java:13: error: count has private access in Counter
        c.count = 5;
         ^`}
            />
          </>
        }
      >
        <p>
          Write a <code>Counter</code> whose count anyone can read, but which only changes through <code>increment()</code>.
          Increment it twice and print it. Then add <code>c.count = 5;</code> to <code>main</code> and read the compiler's
          message.
        </p>
      </Exercise>
      <Exercise
        title="Write it · protected from another package"
        hint={<>Apply the rule: from another package, a subclass may use <code>audit()</code> only through its own type.</>}
        solution={
          <>
            <Code id="ex-sav" file="savings/SavingsAccount.java" code={EX_SAVINGS} hl="9" outputKind="compile" output={`savings/SavingsAccount.java:9: error: audit() has protected access in Account
        any.audit();        // declared as plain Account
           ^`} />
            <p>
              <code>this</code> and <code>mine</code> are SavingsAccounts, so lines 7 and 8 compile. <code>any</code> is declared
              as plain <code>Account</code>, so line 9 is refused.
            </p>
          </>
        }
      >
        <p>
          Put this <code>Account</code> in <code>bank/Account.java</code>. In a new package <code>savings</code>, write{" "}
          <code>SavingsAccount extends Account</code> with a method <code>void yearEnd(SavingsAccount mine, Account any)</code>{" "}
          that calls <code>this.audit()</code>, <code>mine.audit()</code> and <code>any.audit()</code>. Predict which line fails,
          then compile both files with <code>javac -d out bank/Account.java savings/SavingsAccount.java</code>.
        </p>
        <Code id="ex-sav-acct" file="bank/Account.java" code={EX_SAV_ACCOUNT} />
      </Exercise>

      <Recap
        items={[
          <>private: this class. default: + same package. protected: + subclasses anywhere. public: everyone.</>,
          <>Each level includes all the narrower ones, so they nest like boxes.</>,
          <>From another package, a subclass reaches a protected member only through its own type, never through a parent-type reference.</>,
          <>Fields private, operations public, subclass hooks protected. Top-level classes: public or default only.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The Object class                                                    */
/* ------------------------------------------------------------------ */

const STUDENT_CODE = `import java.util.*;

final class Student {
    final int roll;
    final String name;
    Student(int roll, String name) { this.roll = roll; this.name = name; }

    @Override public boolean equals(Object o) {
        if (this == o) return true;                       // same object
        if (!(o instanceof Student s)) return false;      // handles null and other types
        return roll == s.roll && Objects.equals(name, s.name);
    }
    @Override public int hashCode() { return Objects.hash(roll, name); }   // same fields as equals
    @Override public String toString() { return "Student(" + roll + ", " + name + ")"; }
}

public class Main {
    public static void main(String[] args) {
        Student a = new Student(12, "Kunal");
        Student b = new Student(12, "Kunal");
        System.out.println(a == b);                  // two objects
        System.out.println(a.equals(b));             // same meaning
        Set<Student> register = new HashSet<>();
        register.add(a);
        System.out.println(register.contains(b));    // hashCode finds the bucket, equals confirms
        register.add(b);                             // already there: ignored
        System.out.println(register.size());
        System.out.println(a.equals(null));
        System.out.println(a + " " + a.getClass().getName() + " " + (a instanceof Object));
        System.out.println(a.hashCode() + " " + b.hashCode());
    }
}`;

const NOHASH_CODE = `import java.util.*;

final class Student {
    final int roll;
    final String name;
    Student(int roll, String name) { this.roll = roll; this.name = name; }

    @Override public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Student s)) return false;
        return roll == s.roll && Objects.equals(name, s.name);
    }
    // no hashCode(): Object's version gives every object its own number
}

public class Main {
    public static void main(String[] args) {
        Student a = new Student(12, "Kunal");
        Student b = new Student(12, "Kunal");
        System.out.println(a.equals(b));
        Set<Student> register = new HashSet<>();
        register.add(a);
        System.out.println(register.contains(b));
        register.add(b);
        System.out.println(register.size());
    }
}`;

const BADEQ_CODE = `class Student {
    int roll = 12;
    @Override public boolean equals(Object obj) {
        return this.roll == ((Student) obj).roll;   // common mistake: no type check
    }
}

public class Main {
    public static void main(String[] args) {
        Student s = new Student();
        System.out.println(s.equals(new Student()));
        System.out.println(s.equals("twelve"));
    }
}`;

const SYM_CODE = `import java.util.*;

class Student {                                      // not final
    final int roll;
    Student(int roll) { this.roll = roll; }
    @Override public boolean equals(Object o) {
        return o instanceof Student s && roll == s.roll;
    }
    @Override public int hashCode() { return Objects.hash(roll); }
}

class GradStudent extends Student {
    final int year;
    GradStudent(int roll, int year) { super(roll); this.year = year; }
    @Override public boolean equals(Object o) {
        return o instanceof GradStudent g && roll == g.roll && year == g.year;
    }
}

public class Main {
    public static void main(String[] args) {
        Student s = new Student(12);
        GradStudent g = new GradStudent(12, 2026);
        System.out.println(s.equals(g));    // a GradStudent is a Student
        System.out.println(g.equals(s));    // a Student is not a GradStudent
    }
}`;

const EX_POINT = `import java.util.*;

final class Point {
    private final int x, y;
    Point(int x, int y) { this.x = x; this.y = y; }

    @Override public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Point p)) return false;
        return x == p.x && y == p.y;
    }
    @Override public int hashCode() { return Objects.hash(x, y); }
    @Override public String toString() { return "(" + x + ", " + y + ")"; }
}

public class Main {
    public static void main(String[] args) {
        Set<Point> visited = new HashSet<>();
        visited.add(new Point(2, 3));
        visited.add(new Point(2, 3));
        visited.add(new Point(3, 2));
        System.out.println(visited.size());
        System.out.println(visited.contains(new Point(2, 3)));
        System.out.println(new Point(2, 3));
    }
}`;

const EX_BOOK = `import java.util.*;

final class Book {
    private final String isbn;
    private final String title;
    Book(String isbn, String title) { this.isbn = isbn; this.title = title; }

    @Override public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Book b)) return false;
        return isbn.equals(b.isbn);                 // only the ISBN decides
    }
    @Override public int hashCode() { return isbn.hashCode(); }   // same field as equals
}

public class Main {
    public static void main(String[] args) {
        Book first = new Book("978-0134685991", "Effective Java");
        Book typo  = new Book("978-0134685991", "Efective Java");
        Set<Book> shelf = new HashSet<>();
        shelf.add(first);
        shelf.add(typo);
        System.out.println(first.equals(typo));
        System.out.println(shelf.size());
    }
}`;

// A HashSet's table: 16 buckets in a row. `items` = what sits in each bucket.
function Buckets({
  top,
  items,
  look,
  verdict,
  verdictOk,
}: {
  top: string;
  items: Record<number, string>;
  look?: number;
  verdict?: string;
  verdictOk?: boolean;
}) {
  const bx = (i: number) => 22 + i * 38;
  return (
    <Svg w={640} h={190} label="A HashSet with 16 buckets">
      <T x={320} y={24} kind="tm">
        {top}
      </T>
      <T x={22} y={56} kind="lab" anchor="start">
        HASHSET register · 16 BUCKETS
      </T>
      {Array.from({ length: 16 }, (_, i) => (
        <g key={i}>
          <rect className={look === i ? "sv-accent" : items[i] ? "sv-blue" : "sv-plain"} x={bx(i)} y={66} width={34} height={44} rx={6} />
          {items[i] && (
            <T x={bx(i) + 17} y={93} kind="sm">
              {items[i]}
            </T>
          )}
          <T x={bx(i) + 17} y={126} kind="sm">
            {i}
          </T>
        </g>
      ))}
      {look !== undefined && <Arrow from={[bx(look) + 17, 36]} to={[bx(look) + 17, 62]} tone="accent" head="accent" />}
      {verdict && (
        <T x={320} y={168} kind={verdictOk ? "g" : "r"}>
          {verdict}
        </T>
      )}
    </Svg>
  );
}

function ObjectClassBody() {
  return (
    <>
      <Scenario
        title="A class register that must not list a student twice"
        cast={[
          ["Student", "one student: a roll number and a name"],
          ["a, b", "two separate Student objects made from the same admission form (roll 12, Kunal)"],
          ["HashSet register", "the register: a set, so each student may appear only once"],
        ]}
      >
        <p>
          The office types Kunal's form in twice by mistake, so there are two <code>Student</code> objects with the same data.
          The register must treat them as the <em>same</em> student. That only works if <code>Student</code> says what "same"
          means (<code>equals</code>) and gives equal students the same filing number (<code>hashCode</code>).
        </p>
      </Scenario>

      <p>
        Every class extends <code>java.lang.Object</code>, so every object has these methods, <code>Student</code> included.
      </p>
      <Table
        head={["Method", "Default behaviour", "Override it?"]}
        rows={[
          [<code>toString()</code>, <code>ClassName@hexHash</code>, "Almost always, for readable output and logs"],
          [<code>equals(Object o)</code>, <>Same as <code>==</code>: same object?</>, "When two objects with the same data should count as equal"],
          [<code>hashCode()</code>, "A number the JVM generates per object", <strong>Whenever you override equals</strong>],
          [<code>getClass()</code>, "The runtime class", <>Can't: it's <code>final</code></>],
          [<code>clone()</code>, "Protected, shallow copy", "Rarely (OOP 6)"],
          [<code>finalize()</code>, "Called by the GC, maybe", "Never: deprecated"],
        ]}
      />

      <h2>== vs equals()</h2>
      <Points>
        <li>
          <code>==</code> on references asks "are these the same object?". On primitives it compares values.
        </li>
        <li>
          <code>equals()</code> asks "do these mean the same thing?", but only if the class overrides it. <code>String</code>,
          the wrappers and the collections all do.
        </li>
      </Points>

      <Code
        code={STUDENT_CODE}
        hl="8-13"
        output={`false
true
true
1
false
Student(12, Kunal) Student true
72859780 72859780`}
      />

      <p>
        <L line={21} /> prints <code>false</code>: <code>a</code> and <code>b</code> are two objects. <L line={22} /> prints{" "}
        <code>true</code> because the override on <L line="8-12">lines 8 to 12</L> compares the data. <L line={9} /> is a fast
        path for the same object. <L line={10} /> uses <code>instanceof</code> with a pattern, which is false for{" "}
        <code>null</code> and for other types, so <L line={28} /> safely prints <code>false</code>. <L line={13} /> builds the
        hash from the <em>same fields</em> that <code>equals</code> compares, so <L line={30} /> prints the same number twice.
      </p>
      <p>
        <L line={23} /> makes the register. <code>Set&lt;Student&gt;</code> means "a set that holds Students", and{" "}
        <code>new HashSet&lt;&gt;()</code> lets Java fill in the type again{" "}
        (<Later href="#/oop-java/generics" lesson="Generics & a Custom ArrayList">generics</Later>). Note the{" "}
        <code>final</code> on <L line={3} />: nobody can extend <code>Student</code>. That keeps the{" "}
        <code>instanceof</code> check in <code>equals</code> safe; the Deep note near the end shows what goes wrong without it.
      </p>

      <h2>The contract, and why it exists</h2>
      <Callout kind="rule" title="The equals contract">
        <p>Any <code>equals</code> you write must behave like "same" does in everyday life. For any non-null x, y, z:</p>
        <Points>
          <li><strong>Reflexive:</strong> <code>x.equals(x)</code> is true.</li>
          <li><strong>Symmetric:</strong> if <code>x.equals(y)</code> then <code>y.equals(x)</code>.</li>
          <li><strong>Transitive:</strong> if <code>x.equals(y)</code> and <code>y.equals(z)</code>, then <code>x.equals(z)</code>.</li>
          <li><strong>Consistent:</strong> asking again gives the same answer, as long as the objects haven't changed.</li>
          <li><strong>Not null:</strong> <code>x.equals(null)</code> is false (never an exception).</li>
        </Points>
        <p>
          And the hashCode rule: if <code>a.equals(b)</code> then <code>a.hashCode() == b.hashCode()</code>. The reverse isn't
          required: different objects may share a hash code (a collision).
        </p>
      </Callout>
      <p>
        The reason is how hash-based collections search. A <code>HashSet</code> does not compare against every element. It
        uses <code>hashCode()</code> to jump to one bucket, then calls <code>equals()</code> only on what is in that bucket.
        Step through <L line={25} />.
      </p>

      <Stepper code="steps" after={<Code id="steps" code={STUDENT_CODE} />}>
        <Step line="24,13" caption={<><code>register.add(a)</code>: the set calls <code>a.hashCode()</code>, which is <code>Objects.hash(12, "Kunal")</code> = <strong>72859780</strong>. It mixes the bits and keeps the last four (16 buckets), giving bucket <strong>3</strong>. <code>a</code> is stored there.</>}>
          <Buckets top="a.hashCode() = 72859780  →  bucket 3" items={{ 3: "a" }} look={3} />
        </Step>
        <Step line="25,13" caption={<><code>register.contains(b)</code>: first <code>b.hashCode()</code>. Same fields, so the same number, <strong>72859780</strong>.</>}>
          <Buckets top="b.hashCode() = 72859780" items={{ 3: "a" }} />
        </Step>
        <Step line="25" caption={<>Same number, same bucket: 3. The other 15 buckets are never looked at. This is why lookups are fast.</>}>
          <Buckets top="b.hashCode() = 72859780  →  bucket 3" items={{ 3: "a" }} look={3} />
        </Step>
        <Step line="8-11,25" caption={<>Only now does <code>equals</code> run, and only against what is in bucket 3: <code>b.equals(a)</code> compares roll and name. True, so <code>contains</code> prints <code>true</code>.</>}>
          <Buckets top="b.equals(a)  →  12 == 12 and Kunal equals Kunal" items={{ 3: "a" }} look={3} verdict="contains(b) = true" verdictOk />
        </Step>
        <Step line="26-27" caption={<><code>register.add(b)</code> repeats the search, finds an equal student in bucket 3 and does nothing. The size stays <strong>1</strong>.</>}>
          <Buckets top="add(b): equal element already in bucket 3" items={{ 3: "a" }} look={3} verdict="size() = 1" verdictOk />
        </Step>
      </Stepper>

      <h2>What goes wrong with equals but no hashCode</h2>
      <p>
        Now delete <code>hashCode()</code> and keep <code>equals()</code>. <code>Object</code>'s <code>hashCode()</code> gives
        each object its own number, so two equal students get different numbers. (Bucket numbers below are an example: identity
        hash codes change from run to run.)
      </p>
      <Stepper
        code="nohash"
        after={
          <Code
            id="nohash"
            code={NOHASH_CODE}
            hl="13"
            output={`true
false
2`}
          />
        }
      >
        <Step line="20" caption={<><code>a.equals(b)</code> is still <code>true</code>. Nothing about equals changed.</>}>
          <Buckets top="a.equals(b) = true" items={{}} />
        </Step>
        <Step line="13,22" caption={<><code>register.add(a)</code>: <code>a.hashCode()</code> is now Object's identity number. Say it lands in bucket 3.</>}>
          <Buckets top="a.hashCode() = identity number  →  bucket 3" items={{ 3: "a" }} look={3} />
        </Step>
        <Step line="23" caption={<><code>contains(b)</code>: <code>b</code> has a <em>different</em> identity number, so it points at a different bucket, say 11. Bucket 11 is empty.</>}>
          <Buckets top="b.hashCode() = another number  →  bucket 11" items={{ 3: "a" }} look={11} />
        </Step>
        <Step line="8-11,23" caption={<>Because bucket 11 is empty, <code>equals</code> is <strong>never called</strong>. Your correct equals method is simply skipped. <code>contains(b)</code> prints <code>false</code>.</>}>
          <Buckets top="equals() never runs" items={{ 3: "a" }} look={11} verdict="contains(b) = false" verdictOk={false} />
        </Step>
        <Step line="24-25" caption={<><code>add(b)</code> puts <code>b</code> into bucket 11. The register now lists Kunal twice: size <strong>2</strong>. The same bug breaks <code>HashMap</code> keys.</>}>
          <Buckets top="add(b) → stored in bucket 11" items={{ 3: "a", 11: "b" }} look={11} verdict="size() = 2  (duplicate student)" verdictOk={false} />
        </Step>
      </Stepper>

      <Callout kind="modern" title="A common broken equals">
        <p>
          A typical beginner <code>equals</code> casts straight away, <code>((Student) obj).roll</code>, and leaves{" "}
          <code>hashCode</code> alone. That breaks in three ways: <code>equals(null)</code> throws{" "}
          <code>NullPointerException</code>, comparing with another type throws <code>ClassCastException</code>, and{" "}
          <code>HashSet</code>/<code>HashMap</code> misbehave as shown above. Use the pattern on <L line="8-13">lines 8 to 13</L>,
          or a <code>record</code>, which writes both for you.
        </p>
      </Callout>
      <Code
        id="badeq"
        code={BADEQ_CODE}
        hl="4"
        outputKind="runtime"
        output={`true
Exception in thread "main" java.lang.ClassCastException: class java.lang.String cannot be cast to class Student`}
        note={
          <>
            <L code="badeq" line={11} /> works. <L code="badeq" line={12} /> passes a <code>String</code>, and the blind cast on{" "}
            <L code="badeq" line={4} /> blows up.
          </>
        }
      />

      <Callout kind="trap" title="Trap · hashCode is not a memory address">
        <p>
          This is a common misconception. The hex after <code>@</code> in the default <code>toString()</code> is the hash code,
          a number the JVM generates; Java never exposes addresses. Two different <code>String</code> objects with the same text
          have the <em>same</em> hash code, because <code>String</code> computes it from its characters. See "Is hashCode() the
          memory address?" and "== versus equals() on Strings" in the Interview Traps.
        </p>
      </Callout>

      <Points>
        <li>
          <code>obj instanceof Type</code> is true for the class and all its parents, so <code>anything instanceof Object</code>{" "}
          is always true (<L line={29} /> prints <code>true</code>), except <code>null</code>, which is never an instance of
          anything.
        </li>
        <li>
          <code>getClass()</code> gives the exact runtime class (<code>Student</code> on <L line={29} />). In <code>equals</code>
          , <code>getClass() != o.getClass()</code> is stricter than <code>instanceof</code>: subclasses are never equal to
          parents.
        </li>
      </Points>

      <Deep title={<>Why <code>Student</code> is <code>final</code>: the symmetry problem</>}>
        <p>
          Suppose <code>Student</code> were not final, and a <code>GradStudent</code> child added a <code>year</code> and its
          own <code>instanceof</code>-based <code>equals</code>:
        </p>
        <Code id="sym" code={SYM_CODE} hl="7,16" output={`true\nfalse`} />
        <p>
          <code>s.equals(g)</code> is true because a <code>GradStudent</code> passes <code>instanceof Student</code>. But{" "}
          <code>g.equals(s)</code> is false because a plain <code>Student</code> is not a <code>GradStudent</code>. That breaks
          symmetry, and a <code>HashSet</code> may then give different answers depending on which object it compares first.
        </p>
        <p>Two fixes:</p>
        <Points>
          <li>
            Make the class <code>final</code> (what we did), or use a <code>record</code>, which is final too. Then{" "}
            <code>instanceof</code> is safe.
          </li>
          <li>
            If subclasses must exist, compare with <code>getClass() != o.getClass()</code> (see the point just above). Then a
            Student and a GradStudent are simply never equal, in either direction.
          </li>
        </Points>
      </Deep>

      <Exercise
        title="Write it · equal points"
        hint={<>Follow the Student pattern: <code>final</code> class, <code>this == o</code>, <code>instanceof</code> pattern, compare fields; <code>Objects.hash</code> of the same fields.</>}
        solution={<Code id="ex-point" code={EX_POINT} hl="3,7-12" output={`2\ntrue\n(2, 3)`} />}
      >
        <p>
          Write a <code>Point</code> with <code>int x, y</code>. Override <code>equals</code>, <code>hashCode</code> and{" "}
          <code>toString</code> (print as <code>(2, 3)</code>). Add (2, 3), (2, 3) again and (3, 2) to a{" "}
          <code>HashSet&lt;Point&gt;</code>. The set's size should be 2.
        </p>
      </Exercise>
      <Exercise
        title="Write it · same book, one copy"
        hint={<>Both <code>equals</code> and <code>hashCode</code> must use the ISBN only. If <code>hashCode</code> also used the title, the two books would land in different buckets.</>}
        solution={<Code id="ex-book" code={EX_BOOK} hl="11,13" output={`true\n1`} />}
      >
        <p>
          A library treats two <code>Book</code> objects as the same book when their ISBN matches, even if one title has a typo.
          Write <code>Book(String isbn, String title)</code> with the right <code>equals</code> and <code>hashCode</code>, and
          show that a <code>HashSet&lt;Book&gt;</code> keeps only one of <code>("978-0134685991", "Effective Java")</code> and{" "}
          <code>("978-0134685991", "Efective Java")</code>.
        </p>
      </Exercise>

      <Recap
        items={[
          <><code>==</code> compares references (same object). <code>equals</code> compares meaning, once you override it.</>,
          <>Override <code>equals</code> and <code>hashCode</code> together, from the same fields.</>,
          <>A HashSet uses hashCode to pick one bucket, then equals inside it. Wrong hashCode means equals never runs.</>,
          <>Safe equals: <code>this == o</code> fast path, then <code>instanceof</code> pattern (handles null), then compare fields, in a <code>final</code> class. Or use a record.</>,
          <>equals must be reflexive, symmetric, transitive and consistent, and <code>x.equals(null)</code> must be false.</>,
        ]}
      />
    </>
  );
}

export const ACCESS: Lesson[] = [
  {
    id: "access",
    title: "Access Modifiers",
    module: "OOP 4 · Access & Object Class",
    lede: (
      <>
        Four levels of visibility. Three are easy; <code>protected</code> has one rule that most people get wrong.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate
      </span>
    ),
    Body: AccessBody,
  },
  {
    id: "object-class",
    title: "The Object Class",
    module: "OOP 4 · Access & Object Class",
    heading: (
      <>
        The <code>Object</code> class
      </>
    ),
    lede: (
      <>
        Every class extends <code>java.lang.Object</code>, so every object has these methods. Two of them, <code>equals</code>{" "}
        and <code>hashCode</code>, come with a contract you must keep.
      </>
    ),
    meta: (
      <span>
        <b>Level:</b> Intermediate · asked constantly
      </span>
    ),
    Body: ObjectClassBody,
  },
];
