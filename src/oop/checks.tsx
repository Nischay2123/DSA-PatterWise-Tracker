import type { ReactNode } from "react";
import { readJSON, writeJSON, type Checks } from "../core/progress";

// The OOP Mastery checklist. Each item names the lesson that teaches it, so the
// same items are that lesson's "Done when" list: ticking one in the lesson or on
// the Mastery checklist page is the same tick (localStorage "oop_checks").
// A small file of its own so the Study plan page can count OOP progress without
// loading the whole OOP course.
// [id, lesson to revisit, text]. Ids never change (c1..c24 match the old page); new ids continue after the highest, so saved ticks carry over.
export const CHECKS: [string, ReactNode, [string, string, ReactNode][]][] = [
  [
    "f",
    "Foundations (OOP 1–2)",
    [
      ["c25", "why-classes", <>Explain class vs object with the Student example, and why one <code>Student[]</code> beats parallel arrays</>],
      ["c1", "objects-memory", <>Draw stack, heap and Metaspace for <code>Student a = new Student(); Student b = a;</code></>],
      ["c2", "wrappers-final", <>Explain why swapping two Integers in a method does nothing</>],
      ["c3", "constructors", <>Write a class with no-arg, parameterised and copy constructors chained with <code>this(...)</code></>],
      ["c4", "wrappers-final", <>Explain what <code>final</code> on a reference does and doesn't protect</>],
      ["c32", "strings", <>Draw stack, heap and string pool for <code>a = "Kunal"; b = "Kunal"; c = new String("Kunal"); d = c.intern();</code> and predict every <code>==</code></>],
      ["c33", "strings", <>Give four reasons String is immutable, why <code>+=</code> in a loop is slow, and when <code>StringBuffer</code> beats <code>StringBuilder</code></>],
      ["c26", "packages", <>Say what <code>import</code> really does and how the JVM finds a class on the classpath</>],
      ["c5", "static", <>Say when a static block runs and why <code>main</code> is static</>],
      ["c6", "inner-classes", <>Create both a static nested and an inner class object from <code>main</code></>],
      ["c7", "singleton", <>Write a thread-safe Singleton in two different ways</>],
    ],
  ],
  [
    "p",
    "Pillars, access and the Object class (OOP 3–4)",
    [
      ["c27", "inheritance", <>List what a child class does and doesn't get from its parent, and why Java has no multiple inheritance of classes</>],
      ["c8", "parent-ref", <>Predict what a parent reference to a child object can call, and which version runs</>],
      ["c9", "super-order", <>List the full initialisation order for <code>new Child()</code></>],
      ["c10", "polymorphism", <>Resolve an overload call in three phases: exact or widening, then + boxing, then + varargs, and pick the most specific</>],
      ["c11", "polymorphism", <>State the overriding rules (access, exceptions, covariant return, static, private, final)</>],
      ["c12", "encap-abs", <>Explain encapsulation vs abstraction vs data hiding in two sentences</>],
      ["c13", "access", <>Explain the protected-from-another-package rule and why it exists</>],
      ["c14", "object-class", <>Write a correct <code>equals</code> and <code>hashCode</code>, and say what breaks without the second</>],
    ],
  ],
  [
    "a",
    "Abstraction, generics and collections (OOP 5–7 + Modern Java)",
    [
      ["c15", "abstract", <>Answer every row of the abstract-class rules table</>],
      ["c16", "interfaces", <>Use default, static and private interface methods correctly</>],
      ["c17", "interfaces", <>Resolve a default-method diamond with all three rules</>],
      ["c18", "composition", <>Refactor an inheritance design into composition (NiceCar)</>],
      ["c19", "generics", <>Build a generic class with a bounded type and explain type erasure</>],
      ["c20", "comparing-lambdas", <>Write <code>compareTo</code> and a <code>Comparator</code> lambda without the subtraction bug</>],
      ["c21", "exceptions", <>Order catch blocks correctly and write a custom checked exception</>],
      ["c22", "cloning", <>Write shallow and deep copies and explain which fields differ</>],
      ["c28", "collections", <>Draw the Collection hierarchy (List, Set, Queue, Map) and say why <code>list.remove(1)</code> and <code>list.remove(Integer.valueOf(1))</code> differ</>],
      ["c34", "collections", <>Pick ArrayList or LinkedList and the right Set or Map for a job, and remove items while looping without a <code>ConcurrentModificationException</code></>],
      ["c35", "hashmap", <>Walk <code>put</code> and <code>get</code> through a HashMap: hashCode, bucket, equals, a collision, and the resize at 0.75 load</>],
      ["c36", "hashmap", <>Compare HashMap, Hashtable and ConcurrentHashMap on thread safety, locking and <code>null</code></>],
      ["c23", "enums", <>Write an enum with fields, a constructor and an interface</>],
      ["c24", "records-sealed", <>Write an immutable record with a defensive copy, and a sealed hierarchy with an exhaustive switch</>],
      ["c29", "design", <>Write an immutable class with the recipe (final class, private final fields, defensive copies) and name the five SOLID principles</>],
      ["c37", "design", <>Give a before/after for each SOLID letter, and explain why dependency injection is a way to get dependency inversion, not the same thing</>],
      ["c38", "patterns", <>Write Strategy (with a lambda), Observer and Builder from memory, and say why <code>List.of</code> is a static factory method, not the Factory Method pattern</>],
    ],
  ],
  [
    "i",
    "Interview",
    [
      ["c30", "traps", <>Predict 10 traps from the Interview Traps lesson without looking, with at least 8 right</>],
      ["c31", "qa", <>Answer 10 of the interview questions aloud, 2 minutes each, hitting the model answer's key points</>],
    ],
  ],
];
export const CHECK_IDS = CHECKS.flatMap(([, , items]) => items.map(([id]) => id));
export const CHECK_TOTAL = CHECK_IDS.length;

/** The checklist items that belong to one lesson, in checklist order. */
export function checksFor(lessonId: string): [string, ReactNode][] {
  return CHECKS.flatMap(([, , items]) => items.filter(([, lesson]) => lesson === lessonId).map(([id, , text]) => [id, text] as [string, ReactNode]));
}

const KEY = "oop_checks";
export const loadChecks = (): Checks => readJSON<Checks>(KEY, {});
export const saveChecks = (checks: Checks) => writeJSON(KEY, checks);
