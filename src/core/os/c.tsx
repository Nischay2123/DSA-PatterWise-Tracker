import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Figure, Flow, Later, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// OS-2. Every program was compiled with clang -Wall -O0 (Apple clang 21) on an
// Apple M4 running macOS and run there; outputs and addresses are real (ASLR
// changes the addresses on every run). valgrind and gdb outputs are labelled
// Linux samples.

/* ------------------------------------------------------------------ */
/* Lesson 1: C for Java developers                                     */
/* ------------------------------------------------------------------ */

const FIRST = String.raw`#include <stdio.h>

int main(void) {
    int marks[3] = {91, 78, 85};
    int total = 0;
    for (int i = 0; i < 3; i++)
        total += marks[i];
    printf("average = %d\n", total / 3);
    return 0;
}`;

const PTR_BASIC = String.raw`#include <stdio.h>

int main(void) {
    int marks[3] = {91, 78, 85};
    int *p = &marks[0];                  // p holds the address of marks[0]

    printf("*p       = %d\n", *p);       // follow p: marks[0]
    printf("*(p + 1) = %d\n", *(p + 1)); // one int further: marks[1]
    printf("p[2]     = %d\n", p[2]);     // same as *(p + 2): marks[2]

    *p = 95;                             // write through the pointer
    printf("marks[0] = %d\n", marks[0]);
    return 0;
}`;

const PTR = String.raw`#include <stdio.h>
#include <stdint.h>

int main(void) {
    int marks[3] = {91, 78, 85};
    int *p = marks;                     // p holds the address of marks[0]

    printf("p          = %p  *p       = %d\n", (void *)p, *p);
    printf("p + 1      = %p  *(p + 1) = %d\n", (void *)(p + 1), *(p + 1));
    printf("p + 2      = %p  p[2]     = %d\n", (void *)(p + 2), p[2]);
    printf("(int)p + 1 = %#x\n", (int)p + 1);          // a NUMBER, not a pointer
    printf("(uintptr_t)p + 1 = %#lx\n", (unsigned long)((uintptr_t)p + 1));
    printf("sizeof(int) = %zu, sizeof(int *) = %zu\n", sizeof(int), sizeof(int *));

    *p = 95;                            // write through the pointer
    printf("marks[0] is now %d\n", marks[0]);
    return 0;
}`;

const PTR_OUT = `ptr.c:11:34: warning: cast to smaller integer type 'int' from 'int *' [-Wpointer-to-int-cast]
   11 |     printf("(int)p + 1 = %#x\\n", (int)p + 1);          // a NUMBER, not a pointer
      |                                  ^~~~~~
1 warning generated.
p          = 0x16f28e748  *p       = 91
p + 1      = 0x16f28e74c  *(p + 1) = 78
p + 2      = 0x16f28e750  p[2]     = 85
(int)p + 1 = 0x6f28e749
(uintptr_t)p + 1 = 0x16f28e749
sizeof(int) = 4, sizeof(int *) = 8
marks[0] is now 95`;

const DECAY = String.raw`#include <stdio.h>

int sum(int arr[], int n) {             // arr is really an int *
    printf("inside sum: sizeof(arr)   = %zu\n", sizeof(arr));
    int s = 0;
    for (int i = 0; i < n; i++) s += arr[i];
    return s;
}

int main(void) {
    int marks[3] = {91, 78, 85};
    printf("in main:    sizeof(marks) = %zu\n", sizeof(marks));
    printf("count = %zu\n", sizeof(marks) / sizeof(marks[0]));
    printf("sum = %d\n", sum(marks, 3));
    return 0;
}`;

const STR = String.raw`#include <stdio.h>
#include <string.h>

int main(void) {
    char name[] = "Asha";              // 5 bytes: 'A' 's' 'h' 'a' '\0'
    printf("sizeof = %zu, strlen = %zu\n", sizeof(name), strlen(name));
    for (int i = 0; i < 5; i++)
        if (name[i]) printf("name[%d] = '%c' = %d\n", i, name[i], name[i]);
        else         printf("name[%d] = '\\0' = 0   <- end marker\n", i);

    char copy[16];
    strcpy(copy, name);                // copies up to and including '\0'
    copy[0] = 'U';
    printf("%s %s, same? %s\n", name, copy, strcmp(name, copy) == 0 ? "yes" : "no");
    return 0;
}`;

const ARGV = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char **argv) {
    printf("argc = %d, argv = %p\n", argc, (void *)argv);
    for (int i = 0; i <= argc; i++)
        printf("argv[%d] at %p -> %p \"%s\"\n", i, (void *)&argv[i], (void *)argv[i],
               argv[i] ? argv[i] : "(NULL)");
    printf("argv[1][0] = '%c', mark + 5 = %d\n", argv[1][0], atoi(argv[2]) + 5);
    return 0;
}`;

const ARGV_OUT = `argc = 3, argv = 0x16f8fade0
argv[0] at 0x16f8fade0 -> 0x16f8fb0a0 "./grades"
argv[1] at 0x16f8fade8 -> 0x16f8fb0a9 "Asha"
argv[2] at 0x16f8fadf0 -> 0x16f8fb0ae "91"
argv[3] at 0x16f8fadf8 -> 0x0 "(NULL)"
argv[1][0] = 'A', mark + 5 = 96`;

const FNPTR = String.raw`#include <stdio.h>

int add_bonus(int m) { return m + 5; }
int cap_at_90(int m) { return m > 90 ? 90 : m; }

int main(void) {
    int (*rule)(int) = add_bonus;   // rule is a pointer to a function: int -> int
    printf("add_bonus: %d\n", rule(91));
    rule = cap_at_90;               // point it at a different function
    printf("cap_at_90: %d\n", rule(91));
    return 0;
}`;

const QSORT = String.raw`#include <stdio.h>
#include <stdlib.h>

int ascending(const void *a, const void *b) {   // like Comparator.compare in Java
    int x = *(const int *)a, y = *(const int *)b; // turn the untyped addresses back into int *
    return (x > y) - (x < y);                     // -1, 0 or 1
}

int main(void) {
    int marks[3] = {91, 78, 85};
    qsort(marks, 3, sizeof marks[0], ascending);  // qsort calls ascending for each comparison
    printf("sorted: %d %d %d\n", marks[0], marks[1], marks[2]);
    return 0;
}`;

const CONST_C = String.raw`#include <stdio.h>

int count_a(const char *s) {   // const: promises not to change the chars
    int n = 0;
    for (; *s; s++)
        if (*s == 'a') n++;
    // s[0] = 'X';             // uncomment: compile error, s points to const char
    return n;
}

int main(void) {
    const int max_mark = 100;
    printf("a's in Asha: %d, max = %d\n", count_a("Asha"), max_mark);
    return 0;
}`;

const VOL = String.raw`#include <signal.h>
#include <stdio.h>
#include <unistd.h>

int done = 0;                        // vol2.c: volatile sig_atomic_t done = 0;

void on_alarm(int sig) { done = 1; } // runs "outside" main's normal flow

int main(void) {
    signal(SIGALRM, on_alarm);
    alarm(1);                        // ask the kernel for SIGALRM in 1 second
    while (!done) { }                // spin until the handler sets done
    printf("done after the alarm\n");
    return 0;
}`;

const ENDIAN = String.raw`#include <stdio.h>

int main(void) {
    unsigned int x = 0x11223344;               // 4 bytes: 11 22 33 44
    unsigned char *b = (unsigned char *)&x;    // look at x one byte at a time
    for (int i = 0; i < 4; i++)
        printf("byte at x + %d: 0x%02x\n", i, b[i]);
    printf("this machine is %s-endian\n", b[0] == 0x44 ? "little" : "big");
    return 0;
}`;

const MINMAX = String.raw`#include <stdio.h>

void min_max(const int *arr, int n, int *min, int *max) {
    *min = *max = arr[0];
    for (int i = 1; i < n; i++) {
        if (arr[i] < *min) *min = arr[i];
        if (arr[i] > *max) *max = arr[i];
    }
}

int main(void) {
    int marks[5] = {91, 78, 85, 66, 99};
    int lo, hi;
    min_max(marks, 5, &lo, &hi);      // pass the ADDRESSES of lo and hi
    printf("min = %d, max = %d\n", lo, hi);
    return 0;
}`;

const MYSTRLEN = String.raw`#include <stdio.h>

int my_strlen(const char *s) {
    const char *p = s;
    while (*p != '\0')    // walk until the end marker
        p++;
    return p - s;         // pointer difference = number of chars between them
}

int main(void) {
    printf("%d %d %d\n", my_strlen("Asha"), my_strlen(""), my_strlen("Ravi Kumar"));
    return 0;
}`;

const APPLY = String.raw`#include <stdio.h>

int add_bonus(int m) { return m + 5; }
int cap_at_90(int m) { return m > 90 ? 90 : m; }

void apply(int *arr, int n, int (*f)(int)) {
    for (int i = 0; i < n; i++)
        arr[i] = f(arr[i]);
}

int main(void) {
    int marks[3] = {91, 78, 88};
    apply(marks, 3, add_bonus);
    printf("%d %d %d\n", marks[0], marks[1], marks[2]);
    apply(marks, 3, cap_at_90);
    printf("%d %d %d\n", marks[0], marks[1], marks[2]);
    return 0;
}`;

const STUDENT = String.raw`#include <stdio.h>
#include <string.h>

struct student {                       // like a Java class with only public fields
    char name[16];
    int mark;
};

void bonus_copy(struct student s) {    // gets a COPY of all 20 bytes
    s.mark += 5;
}

void bonus_ptr(struct student *s) {    // gets the ADDRESS of the caller's struct
    s->mark += 5;                      // s->mark is (*s).mark
}

int main(void) {
    struct student asha;
    strcpy(asha.name, "Asha");
    asha.mark = 91;
    printf("sizeof(struct student) = %zu\n", sizeof(struct student));

    bonus_copy(asha);
    printf("after bonus_copy: %s %d\n", asha.name, asha.mark);
    bonus_ptr(&asha);
    printf("after bonus_ptr:  %s %d\n", asha.name, asha.mark);
    return 0;
}`;

const SWAP = String.raw`#include <stdio.h>

void swap_wrong(int a, int b) { int t = a; a = b; b = t; }
void swap(int *a, int *b)     { int t = *a; *a = *b; *b = t; }

int main(void) {
    int x = 91, y = 78;
    swap_wrong(x, y);
    printf("swap_wrong: x=%d y=%d\n", x, y);
    swap(&x, &y);
    printf("swap:       x=%d y=%d\n", x, y);
    return 0;
}`;

const GRADE_H = `#ifndef GRADE_H
#define GRADE_H

char letter(int mark);     // declaration only: "this function exists somewhere"

#endif`;

const GRADE_C = `#include "grade.h"

char letter(int mark) {    // the definition
    return mark >= 90 ? 'A' : mark >= 75 ? 'B' : 'C';
}`;

const MAIN_C = String.raw`#include <stdio.h>
#include "grade.h"

int main(void) {
    printf("91 -> %c, 78 -> %c\n", letter(91), letter(78));
    return 0;
}`;

const MAKEFILE = `CFLAGS = -Wall -g

grades: main.o grade.o
	$(CC) $(CFLAGS) -o grades main.o grade.o

main.o: main.c grade.h
grade.o: grade.c grade.h

clean:
	rm -f grades *.o`;

// marks[] in memory, p, and where each expression points. `s` = stepper step.
const CELL_X = [250, 370, 490];
function PtrSvg({ s }: { s: number }) {
  const target = s === 2 ? 1 : s === 3 ? 2 : 0;
  const val0 = s >= 5 ? "95" : "91";
  return (
    <Svg w={680} h={230} label="The marks array in memory and the pointer p">
      <Box x={20} y={16} w={200} h={58} tone="blue" label="p   (int *, 8 bytes)" title="0x16f28e748" />
      {s === 4 && <Box x={420} y={16} w={240} h={58} tone="red" label="(int)p + 1   (an int)" title="0x6f28e749" />}
      {["0x16f28e748", "0x16f28e74c", "0x16f28e750"].map((a, i) => (
        <Box
          key={a}
          x={CELL_X[i]}
          y={120}
          w={120}
          h={58}
          tone={s !== 4 && s >= 1 && i === target ? "accent" : "plain"}
          label={a}
          title={`marks[${i}] = ${i === 0 ? val0 : i === 1 ? "78" : "85"}`}
        />
      ))}
      {[0, 1, 2, 3, 4].map((b) => (
        <line key={b} x1={250 + b * 30} y1={180} x2={250 + b * 30} y2={190} className="ln-plain" />
      ))}
      <T x={310} y={206} kind="sm">4 bytes = 1 int</T>
      {s !== 4 && (
        <Arrow
          d={`M220 45 L${CELL_X[target] + 60} 45 L${CELL_X[target] + 60} 118`}
          tone="accent"
          head="accent"
          label={s === 2 ? "p + 1: +4 bytes" : s === 3 ? "p + 2: +8 bytes" : "p"}
          labelAt={[CELL_X[target] + 60, 38]}
        />
      )}
      {s === 4 && <Arrow from={[540, 74]} to={[282, 182]} tone="red" head="red" dashed label="1 byte on, top bits cut off" labelAt={[470, 112]} />}
    </Svg>
  );
}

// char **argv for ./grades Asha 91, with the real addresses.
function ArgvSvg() {
  const strs: [string, string[]][] = [
    ["0x16f8fb0a0", [".", "/", "g", "r", "a", "d", "e", "s", "\\0"]],
    ["0x16f8fb0a9", ["A", "s", "h", "a", "\\0"]],
    ["0x16f8fb0ae", ["9", "1", "\\0"]],
  ];
  const ptrs = ["0x16f8fb0a0", "0x16f8fb0a9", "0x16f8fb0ae", "0x0 (NULL)"];
  const addrs = ["0x16f8fade0", "0x16f8fade8", "0x16f8fadf0", "0x16f8fadf8"];
  return (
    <Svg w={680} h={260} label="char **argv: a pointer to an array of pointers to strings">
      <Box x={10} y={28} w={150} h={58} tone="blue" label="argv (char **)" title="0x16f8fade0" />
      <Arrow from={[160, 57]} to={[196, 57]} tone="accent" head="accent" />
      {ptrs.map((p, i) => (
        <Box key={p} x={198} y={28 + i * 54} w={170} h={48} tone={i === 3 ? "plain" : "amber"} label={`argv[${i}] @ ${addrs[i]}`} title={p} mono={false} />
      ))}
      {strs.map(([addr, cs], i) => (
        <g key={addr}>
          <T x={430} y={40 + i * 54} kind="lab" anchor="start">{addr}</T>
          {cs.map((c, j) => (
            <g key={j}>
              <rect className={c === "\\0" ? "sv-red" : "sv-plain"} x={430 + j * 24} y={46 + i * 54} width={24} height={26} rx={3} />
              <T x={442 + j * 24} y={64 + i * 54} kind="sm">{c}</T>
            </g>
          ))}
          <Arrow from={[368, 52 + i * 54]} to={[428, 59 + i * 54]} />
        </g>
      ))}
      <T x={430} y={234} kind="s" anchor="start">argv[3] is NULL: that is how loops find the end</T>
    </Svg>
  );
}

function CBasicsBody() {
  return (
    <>
      <Scenario
        title="Porting your Java marks calculator to C"
        cast={[
          ["marks[3]", "three ints, {91, 78, 85}, sitting next to each other in memory"],
          ["p", "an int * (pointer to int): a variable that holds the address of marks[0]"],
          ["struct student", "Asha's record: a 16-byte name and an int mark, like a Java class with only fields"],
          ["./grades Asha 91", "the command line; C hands it to main as argc and char **argv"],
        ]}
      >
        <p>
          In Java you would write a <code>Student</code> class, an <code>int[]</code> of marks and{" "}
          <code>main(String[] args)</code>. Here you write the same small program in C. Everything Java did for you (knowing an
          array's length, freeing memory, checking indexes, making strings) is now visible, and you do it yourself. The OS course
          needs exactly this: <code>fork</code>, <code>exec</code>, page tables and locks are all C interfaces.
        </p>
      </Scenario>

      <h2>Java and C, side by side</h2>
      <Table
        head={["Java", "C"]}
        rows={[
          [<code>class Student {"{"} String name; int mark; {"}"}</code>, <><code>struct student {"{"} char name[16]; int mark; {"}"};</code> plus separate functions</>],
          [<><code>new Student()</code>: always on the heap, freed by the garbage collector</>, <>a local <code>struct student s;</code> lives on the stack; <code>malloc</code> puts one on the heap, and you must <code>free</code> it</>],
          ["references: no arithmetic, null is checked", <>pointers: raw addresses; <code>p + 1</code> is legal; using NULL crashes</>],
          [<><code>String</code>: an object that knows its length</>, <><code>char[]</code> ending in a zero byte <code>'\0'</code>; <code>strlen</code> counts until it finds it</>],
          [<>arrays know <code>.length</code>; bad index → exception</>, "arrays are just memory: no length, no check; a bad index is undefined behaviour"],
          ["exceptions", <>return values (<code>-1</code>, <code>NULL</code>) plus the global <code>errno</code></>],
          [<><code>javac</code> → bytecode → JVM</>, <><code>clang</code> → machine code → runs directly on the CPU</>],
          [<><code>boolean</code></>, <><code>int</code>: 0 is false, anything else is true</>],
          [<><code>main(String[] args)</code>, args[0] is the first argument</>, <><code>main(int argc, char **argv)</code>, argv[0] is the program name</>],
          ["packages and imports", <>header files and <code>#include</code>; one global namespace</>],
          [<><code>int</code> is always 32 bits</>, <>sizes depend on the platform; ask with <code>sizeof</code> (int is 4, pointers are 8 on our machines)</>],
        ]}
      />

      <h2>Compile and run</h2>
      <p>
        No JVM: <code>clang</code> turns the file straight into a program for your CPU and OS. On a Mac, <code>gcc</code> is just
        another name for clang. Use <code>-Wall</code> (all warnings: read them, they catch real bugs), <code>-g</code> (keep line
        numbers for debuggers) and <code>-O0</code> (no optimisation, so the program does exactly what you wrote).
      </p>
      <Code id="first" file="first.c" code={FIRST} />
      <Code id="first-run" file="Terminal" code={`$ clang -Wall -g -O0 first.c -o first
$ ./first`} output={`average = 84`} note="254 / 3 = 84 because int / int drops the remainder, exactly like Java." />
      <Flow
        caption={<>What <code>clang first.c -o first</code> does. You can stop after each stage: <code>-E</code> (preprocess only), <code>-S</code> (assembly), <code>-c</code> (object file).</>}
        chart={`flowchart LR
  S["first.c"] --> P["preprocessor<br/>pastes stdio.h in"]
  P --> C["compiler<br/>C → assembly"]
  C --> A["assembler<br/>→ first.o"]
  A --> L["linker<br/>+ libc's printf"]
  L --> X["first<br/>Mach-O (Mac) / ELF (Linux)"]`}
      />

      <h2>Pointers: variables that hold addresses</h2>
      <p>
        Memory is one long row of bytes, and each byte has a number: its <strong>address</strong>. <code>int marks[3]</code>{" "}
        takes 12 bytes in a row (4 per int). A <strong>pointer</strong> is a variable whose value is an address.{" "}
        <code>int *p</code> reads "p points to an int".
      </p>
      <p>
        Two operators do all the work. <code>&amp;x</code> gives the address of x. <code>*p</code> follows the address in p to
        the value stored there (called <strong>dereferencing</strong>). You can read through a pointer and also write through it.
      </p>
      <Code id="ptrbasic" file="ptrbasic.c" code={PTR_BASIC} output={`*p       = 91
*(p + 1) = 78
p[2]     = 85
marks[0] = 95`} note="clang -Wall ptrbasic.c -o ptrbasic && ./ptrbasic" />
      <p>
        The key rule: <strong>adding 1 to a pointer moves it by the size of what it points to</strong>, not by one byte. An int
        is 4 bytes, so <code>p + 1</code> is 4 bytes further on: the next int, <code>marks[1]</code>. And <code>p[2]</code> is just
        a shorter way to write <code>*(p + 2)</code>: array indexing <em>is</em> pointer arithmetic. Finally,{" "}
        <code>*p = 95</code> changed <code>marks[0]</code>, because p and marks name the same memory.
      </p>

      <h3>Your first real use: swap</h3>
      <p>
        <strong>C passes every argument by value</strong>: a function gets its own copy. So a function that swaps its two
        parameters swaps only the copies. To change the caller's variables, pass their addresses and write through them:
      </p>
      <Compare>
        <Side kind="bad" title="swap_wrong gets copies; swap gets addresses">
          <Code id="swap" file="swap.c" code={SWAP} output={`swap_wrong: x=91 y=78
swap:       x=78 y=91`} />
        </Side>
        <Side title="Java does the same, quietly">
          <p>
            Java also passes by value, but the value of an object variable is a reference, so a method can change the object's
            fields. It still can't swap two of the caller's variables. In C you decide every time: pass the value (a copy) or
            pass <code>&amp;x</code> (its address).
          </p>
        </Side>
      </Compare>
      <Flow
        caption={<>Inside <code>swap(&amp;x, &amp;y)</code>: a and b hold the addresses of main's x and y, so <code>*a</code> and <code>*b</code> are x and y themselves.</>}
        chart={`flowchart LR
  A["swap's a = address of x"] --> X["main's x: 91 then 78"]
  B["swap's b = address of y"] --> Y["main's y: 78 then 91"]`}
      />

      <h3>Seeing the real addresses</h3>
      <p>
        Now print the addresses themselves. Two things in the program need a word first. <code>printf</code> fills each{" "}
        <code>%</code> code with the next argument:
      </p>
      <Table
        head={["Code", "Prints"]}
        rows={[
          [<code>%d</code>, "an int, in decimal"],
          [<><code>%c</code> / <code>%s</code></>, <>one char / a string (printed up to its end marker <code>'\0'</code>)</>],
          [<code>%p</code>, <>an address, in hex (<code>0x…</code>). Write the pointer as <code>(void *)p</code>: that is just the form <code>%p</code> expects</>],
          [<code>%zu</code>, <>a size, the kind of number <code>sizeof</code> gives</>],
        ]}
      />
      <p>
        The second thing is a <strong>cast</strong>: <code>(int)p</code> converts the address into a plain int, an ordinary
        number. Watch what <code>(int)p + 1</code> does differently from <code>p + 1</code>:
      </p>
      <Stepper code="ptr" after={<Code id="ptr" file="ptr.c" code={PTR} output={PTR_OUT} note="clang -Wall ptr.c -o ptr && ./ptr on an Apple M4. The warning is printed by the compiler; the rest by the program. Addresses differ on every run and every machine (ASLR, explained in the next lesson)." />}>
        <Step line={6} caption={<><code>int *p = marks;</code> An array's name used as a value is the address of its first element (the same as <code>&amp;marks[0]</code>), so p now holds <code>0x16f28e748</code>.</>}>
          <PtrSvg s={0} />
        </Step>
        <Step line={8} caption={<><code>*p</code> follows p to marks[0] and reads 4 bytes: 91.</>}>
          <PtrSvg s={1} />
        </Step>
        <Step line={9} caption={<><code>p + 1</code> is <code>0x16f28e74c</code>: 4 more than p, because p points to 4-byte ints. <code>*(p + 1)</code> is 78.</>}>
          <PtrSvg s={2} />
        </Step>
        <Step line={10} caption={<><code>p + 2</code> is 8 bytes on, and <code>p[2]</code> is 85.</>}>
          <PtrSvg s={3} />
        </Step>
        <Step line="11-12" caption={<><code>(int)p + 1</code>: the cast turns the address into an ordinary number, so <code>+ 1</code> adds just 1, one byte. Worse, an int has only 32 bits but this address needs more, so the top part is cut off: 0x<b>1</b>6f28e748 becomes 0x6f28e748 (hence the compiler's warning), and the result is 0x6f28e749. It no longer points at anything useful.</>}>
          <PtrSvg s={4} />
        </Step>
        <Step line="15-16" caption={<><code>*p = 95;</code> writes through the pointer. marks[0] is now 95.</>}>
          <PtrSvg s={5} />
        </Step>
      </Stepper>
      <Callout kind="analogy" title="House numbers">
        <p>
          A pointer is a house number written on a slip of paper. <code>*p</code> means "go to that house". If every house is 4 plots
          wide, "the next house" (<code>p + 1</code>) is 4 plots down the road, while "plot number + 1" (<code>(int)p + 1</code>) is
          the middle of the same house.
        </p>
      </Callout>
      <Deep title="The casts in ptr.c: void *, uintptr_t, %#x">
        <Table
          head={["In the code", "Meaning"]}
          rows={[
            [<code>(void *)p</code>, <>converts p to <code>void *</code>, an <em>untyped address</em>: any pointer fits in it, but you can't dereference it or do arithmetic on it until you cast it back. <code>%p</code> is defined only for <code>void *</code>, hence the casts</>],
            [<code>uintptr_t</code>, <>from <code>&lt;stdint.h&gt;</code>: an unsigned integer type guaranteed big enough to hold any address (64 bits here). <code>(uintptr_t)p + 1</code> gives <code>0x16f28e749</code>: all 64 bits kept, one byte into marks[0]. Use it, never <code>int</code>, when you need byte arithmetic on an address</>],
            [<><code>%#x</code> / <code>%#lx</code></>, <>an unsigned int / unsigned long (64-bit) in hex; the <code>#</code> adds the <code>0x</code></>],
            ["32 vs 64 bits", <>on a 64-bit machine addresses are 8 bytes (<code>sizeof(int *)</code> is 8) but an int is 4, so <code>(int)p</code> drops the top 4 bytes. On an old 32-bit machine the same cast happened to work, which is why old code is full of it</>],
          ]}
        />
      </Deep>

      <h2>Arrays decay to pointers</h2>
      <p>
        When you pass an array to a function, C passes only the address of its first element. The function receives an{" "}
        <code>int *</code>; the length is lost. That's why C functions always take the length as a separate argument, and why{" "}
        <code>sizeof</code> gives different answers inside and outside:
      </p>
      <Code id="decay" file="decay.c" code={DECAY} output={`decay.c:4:55: warning: sizeof on array function parameter will return size of 'int *' instead of 'int[]' [-Wsizeof-array-argument]
1 warning generated.
in main:    sizeof(marks) = 12
count = 3
inside sum: sizeof(arr)   = 8
sum = 254`} note="Warning shortened to its first line. In main, marks is a real 12-byte array; inside sum, arr is an 8-byte pointer." />

      <h2>Strings are char arrays ending in '\0'</h2>
      <p>
        C has no String type. A string is a run of <code>char</code>s (1 byte each) followed by a zero byte, written{" "}
        <code>'\0'</code>. Every string function (<code>strlen</code>, <code>strcpy</code>, <code>printf("%s")</code>) walks forward
        until it hits that zero. Forget it, and they keep reading whatever memory comes next.
      </p>
      <Code id="str" file="str.c" code={STR} output={`sizeof = 5, strlen = 4
name[0] = 'A' = 65
name[1] = 's' = 115
name[2] = 'h' = 104
name[3] = 'a' = 97
name[4] = '\\0' = 0   <- end marker
Asha Usha, same? no`} note={<>Compare strings with <code>strcmp</code> (0 means equal), never <code>==</code>, which compares two addresses: the same mistake as <code>==</code> on Java Strings.</>} />

      <h2>char **argv, drawn as boxes</h2>
      <p>
        <code>main(int argc, char **argv)</code> receives the command line. <code>argv</code> points to an array of pointers; each of
        those points to one string. So <code>argv</code> is a pointer to a pointer to char: <code>char **</code>. The array ends with
        a NULL pointer. Run <code>./grades Asha 91</code>:
      </p>
      <Code id="argv" file="grades.c" code={ARGV} output={ARGV_OUT} note="Real run. The three strings sit back to back: './grades' plus its '\0' is 9 bytes, so 'Asha' starts at …0a9; 'Asha\0' is 5 bytes, so '91' starts at …0ae." />
      <Figure caption={<>The same run as boxes. <code>argv[1]</code> is a <code>char *</code> pointing at "Asha", and <code>argv[1][0]</code> is the char <code>'A'</code>. <code>atoi("91")</code> turns the text into the number 91.</>}>
        <ArgvSvg />
      </Figure>

      <h2>Structs, and pass-by-value vs pass-by-pointer</h2>
      <p>
        A <code>struct</code> groups fields, like a Java class without methods. Pass-by-value (from swap) applies to whole
        structs too: a function gets a copy of all the bytes. To let a function change the caller's struct, pass its address
        and write through the pointer. <code>s-&gt;mark</code> is shorthand for{" "}
        <code>(*s).mark</code>.
      </p>
      <Code id="student" file="student.c" code={STUDENT} output={`sizeof(struct student) = 20
after bonus_copy: Asha 91
after bonus_ptr:  Asha 96`} />
      <Flow
        caption={<>What each call receives, using Asha's struct at some stack address A.</>}
        chart={`flowchart LR
  M["main: asha<br/>{Asha, 91} at address A"] -- "bonus_copy(asha)<br/>copies 20 bytes" --> C["s: a separate copy<br/>mark 91 → 96, then thrown away"]
  M -- "bonus_ptr(#38;asha)<br/>copies 8-byte address A" --> P["s = A<br/>s->mark += 5 changes main's asha"]`}
      />

      <h2>Function pointers: passing behaviour around</h2>
      <p>
        A function's machine code also sits at an address, so a pointer can hold it. Then you can pass a function to another
        function, like passing a lambda or a <code>Comparator</code> in Java. The syntax <code>int (*rule)(int)</code> reads
        "rule is a pointer to a function that takes an int and returns an int".
      </p>
      <Code id="fnptr" file="fnptr.c" code={FNPTR} output={`add_bonus: 96
cap_at_90: 90`} />
      <Flow
        caption={<>The same call <code>rule(91)</code> runs different code depending on which function rule points at.</>}
        chart={`flowchart LR
  R["rule"] -- "first" --> A["add_bonus: 91 → 96"]
  R -. "after rule = cap_at_90" .-> C["cap_at_90: 91 → 90"]`}
      />
      <p>
        You will meet them all through the OS course: <code>signal(SIGINT, on_sigint)</code> hands the kernel a function to call
        on Ctrl-C, and <code>pthread_create(&amp;t, NULL, worker, arg)</code> starts a thread running <code>worker</code>.
      </p>
      <Deep title="qsort: C's Comparator">
        <p>
          The library's <code>qsort</code> sorts any array, so it can't know your element type. It passes your comparison
          function two <em>untyped</em> addresses (<code>const void *</code>), which you convert back to <code>int *</code>.
        </p>
        <Code id="qs" file="qs.c" code={QSORT} output={`sorted: 78 85 91`} />
      </Deep>

      <h2>const and volatile, briefly</h2>
      <p>
        <strong>const</strong> means "this must not change through this name", checked by the compiler, like Java's{" "}
        <code>final</code>. On a pointer parameter, <code>const char *s</code> is a promise: "I only read your string". That is
        why <code>strlen</code> and <code>printf</code> take <code>const char *</code>.
      </p>
      <Code id="cnst" file="cnst.c" code={CONST_C} output={`a's in Asha: 1, max = 100`} note="1, not 2: the first letter is a capital A." />
      <Code id="cnst-err" file="Terminal" code={`$ clang -Wall cnst_err.c   # assigns to s[0] and to max_mark`} output={`cnst_err.c:4:10: error: read-only variable is not assignable
    4 |     s[0] = 'X';
      |     ~~~~ ^
cnst_err.c:10:14: error: cannot assign to variable 'max_mark' with const-qualified type 'const int'
   10 |     max_mark = 99;
      |     ~~~~~~~~ ^
2 errors generated.`} outputKind="compile" note="Real clang output, trimmed by one 'note' line." />
      <p>
        <strong>volatile</strong> tells the compiler: "this variable can change behind your back, so read it from memory every
        time". Normally the compiler assumes only the code it can see changes a variable, and an optimised build may keep a copy
        in a register or remove the check entirely. A signal handler is exactly the code it can't see:
      </p>
      <Code id="vol" file="vol.c" code={VOL} />
      <Compare>
        <Side kind="bad" title="plain int, clang -O2">
          <Code id="vol-plain" file="Terminal" code={`$ clang -O2 vol.c -o vol && time ./vol`} output={`done after the alarm
real 0.00`} note="Real run: it printed at once without waiting the second. The optimiser decided done never changes inside the loop and deleted the loop." />
        </Side>
        <Side title="volatile sig_atomic_t, clang -O2">
          <Code id="vol-fixed" file="Terminal" code={`$ clang -O2 vol2.c -o vol2 && time ./vol2`} output={`done after the alarm
real 1.01`} note="Real run: waits for the alarm, as intended. sig.c in What an OS does uses the same type." />
        </Side>
      </Compare>
      <Callout kind="trap" title="C's volatile is not Java's volatile">
        <p>
          In Java, <code>volatile</code> makes a field safe to share between threads. In C it does <em>not</em>: it only stops the
          compiler caching the value. For threads, C uses locks and atomics (<Later href="#/os/threads-locks" lesson="Threads, races and locks">a lock: one key for a shared room</Later>).
        </p>
      </Callout>

      <h2>Endianness: which byte comes first</h2>
      <p>
        An int is 4 bytes, so in which order are they stored? <strong>Little-endian</strong> machines put the lowest byte at the
        lowest address; <strong>big-endian</strong> machines put the highest byte first. Almost every CPU you will use (x86-64,
        and ARM as Apple and Android run it) is little-endian. Check yours by looking at an int one byte at a time:
      </p>
      <Code id="endian" file="endian.c" code={ENDIAN} output={`byte at x + 0: 0x44
byte at x + 1: 0x33
byte at x + 2: 0x22
byte at x + 3: 0x11
this machine is little-endian`} note="Real run on an Apple M4. x86-64 Windows and Linux PCs print the same." />
      <Rows
        title="0x11223344 in memory, address x to x + 3"
        head={["", "x + 0", "x + 1", "x + 2", "x + 3"]}
        rows={[["little-endian (x86-64, ARM)", "44", "33", "22", "11"], ["big-endian (network byte order)", "11", "22", "33", "44"]]}
      />
      <p>
        Why it matters: network protocols send numbers big-endian ("network byte order"), so socket code converts with{" "}
        <code>htonl</code> / <code>htons</code> (host to network) and <code>ntohl</code> / <code>ntohs</code>. Java hides this:
        its <code>DataOutputStream</code> always writes big-endian.
      </p>

      <h2>Header files and make, briefly</h2>
      <p>
        Bigger programs are split into files. A <strong>header</strong> (<code>.h</code>) holds declarations, "this function exists
        and takes an int", so other files can call it. The <code>.c</code> file holds the definition. The{" "}
        <code>#ifndef GRADE_H</code> lines are an <strong>include guard</strong>: they stop the header being pasted in twice.{" "}
        <code>make</code> reads a Makefile of rules (target: what it depends on, then the command) and rebuilds a target only when
        one of its dependencies is newer than it.
      </p>
      <Compare>
        <Side title="grade.h">
          <Code id="gh" file="grade.h" code={GRADE_H} />
        </Side>
        <Side title="grade.c">
          <Code id="gc" file="grade.c" code={GRADE_C} />
        </Side>
      </Compare>
      <Code id="mainc" file="main.c" code={MAIN_C} />
      <Code id="mk" file="Makefile.txt" code={MAKEFILE} note="Save it as Makefile. The command lines must start with a real Tab." />
      <Code id="mk-run" file="Terminal" code={`$ make && ./grades
$ touch grade.c && make     # only grade.c changed`} output={`cc -Wall -g   -c -o main.o main.c
cc -Wall -g   -c -o grade.o grade.c
cc -Wall -g -o grades main.o grade.o
91 -> A, 78 -> B
cc -Wall -g   -c -o grade.o grade.c
cc -Wall -g -o grades main.o grade.o`} note="Real run with macOS make. The second make recompiled only grade.c and relinked." />
      <Deep title="Where do the cc -c lines come from?">
      <p>
        Notice that <code>main.o: main.c grade.h</code> has no command line. make has <strong>built-in rules</strong>: it knows that
        to build any <code>x.o</code> from <code>x.c</code> it runs <code>$(CC) $(CFLAGS) -c -o x.o x.c</code> (<code>CC</code> defaults to{" "}
        <code>cc</code>, which is clang on a Mac and gcc on Linux). Your line only adds the extra dependency on{" "}
        <code>grade.h</code>, so editing the header also rebuilds main.o. That built-in rule is where the output's{" "}
        <code>cc -Wall -g   -c -o main.o main.c</code> comes from.
      </p>
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Three ways to add one" tag="pointers" q={<>An <code>int *p</code> holds <code>0x1000</code>. What are <code>p + 1</code>, <code>(char *)p + 1</code> and <code>(uintptr_t)p + 1</code>?</>}>
        <p>
          <code>0x1004</code> (next int), <code>0x1001</code> (next char: chars are 1 byte) and <code>0x1001</code> (a plain number
          plus 1). Pointer arithmetic always scales by the size of the pointed-to type. <code>(int)p + 1</code> would also give
          0x1001 here, but on a 64-bit machine casting to <code>int</code> can lose the top half of a real address.
        </p>
      </Trap>
      <Trap n={2} title="Changing a string literal" tag="memory" code={`char arr[] = "Asha";     // a writable copy on the stack
char *lit  = "Asha";     // points at the read-only literal in the binary
arr[0] = 'U';
printf("%s\\n", arr);
lit[0] = 'U';
printf("%s\\n", lit);`} output={`Usha
zsh: bus error  ./lit`} outputKind="runtime">
        <p>
          <code>arr</code> is a 5-byte array initialised with a copy, so changing it is fine. <code>lit</code> points into the
          program's read-only data; writing there makes the CPU fault, and the kernel kills the process (on macOS with SIGBUS,
          exit status 138; on Linux it is SIGSEGV and zsh prints "zsh: segmentation fault").
        </p>
      </Trap>
      <Trap n={3} title="One equals sign" tag="C vs Java" code={`int mark = 78;
if (mark = 100)
    printf("full marks! mark = %d\\n", mark);`} output={`assign.c:5:14: warning: using the result of an assignment as a condition without parentheses [-Wparentheses]
full marks! mark = 100`}>
        <p>
          Java refuses to compile this (an int isn't a boolean). C accepts it: <code>mark = 100</code> assigns 100 and has the value
          100, which is non-zero, so true. Only <code>-Wall</code> warns you. Always compile with warnings on.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="How is a C pointer different from a Java reference?">
        <p>
          <strong>Definition:</strong> both name an object indirectly; a C pointer is a raw memory address, a Java reference is an
          opaque handle. <strong>Mechanism:</strong> with pointers you can do arithmetic (<code>p + 1</code> moves by{" "}
          <code>sizeof(*p)</code>), cast between types and point anywhere, including freed memory; the JVM checks null and bounds
          and its GC may move objects and update references. <strong>Trade-off:</strong> pointers give speed and direct control of
          memory layout (what an OS needs), at the cost of crashes and security bugs. <strong>Real system:</strong> the Linux kernel
          and every JVM are written in C/C++ precisely because they must manage raw memory.
        </p>
      </QA>
      <QA level="mid" q="What is undefined behaviour, and why does C have it?">
        <p>
          <strong>Definition:</strong> operations the C standard gives no meaning to: reading past an array, using freed memory,
          signed integer overflow, dereferencing NULL. <strong>Mechanism:</strong> the compiler assumes they never happen, so it adds
          no checks; at run time anything can result: a crash, garbage, or silently working (until it doesn't).{" "}
          <strong>Trade-off:</strong> no bounds checks make C fast and small, but bugs are silent. <strong>Real system:</strong>{" "}
          OpenSSL's Heartbleed bug read past a buffer and leaked server memory; tools like AddressSanitizer (next lesson) add the
          checks back while testing.
        </p>
      </QA>
      <QA level="mid" q="Why do C functions take an array and a separate length?">
        <p>
          <strong>Definition:</strong> arrays "decay" to a pointer to their first element when passed. <strong>Mechanism:</strong> only
          the 8-byte address is copied, so <code>sizeof(arr)</code> inside the function is 8, not the array size.{" "}
          <strong>Trade-off:</strong> passing big arrays is cheap (no copy), but the length must travel separately or be marked by a
          sentinel. <strong>Real system:</strong> <code>read(fd, buf, n)</code>, <code>main(argc, argv)</code> and C strings (ended
          by <code>'\0'</code>) all solve the same missing-length problem.
        </p>
      </QA>
      <QA level="basic" q="What goes in a header file, and why the #ifndef lines?">
        <p>
          <strong>Definition:</strong> a header holds declarations (function signatures, struct definitions, constants) shared by
          several .c files. <strong>Mechanism:</strong> <code>#include</code> literally pastes the file in; the include guard defines a
          name the first time so a second paste is skipped, avoiding "redefinition" errors. <strong>Trade-off:</strong> simple, but
          every file re-reads every header, which slows big builds. <strong>Real system:</strong> <code>&lt;unistd.h&gt;</code>{" "}
          declares <code>fork</code>, <code>read</code> and <code>write</code>; their code lives in libc.
        </p>
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Write it: two results through pointers"
        hint={<>A C function returns one value. To give back two, the caller passes the addresses of two variables, and the function writes through them, just like swap.</>}
        solution={<Code id="ex-minmax" file="minmax.c" code={MINMAX} output={`min = 66, max = 99`} />}
      >
        <p>
          Write <code>void min_max(const int *arr, int n, int *min, int *max)</code> that finds the smallest and largest of n
          marks. Test it on {"{"}91, 78, 85, 66, 99{"}"}.
        </p>
      </Exercise>
      <Exercise
        title="Write it: your own strlen"
        hint={<>Walk a second pointer forward until it reaches <code>'\0'</code>. Subtracting two pointers into the same array gives the number of elements between them.</>}
        solution={<Code id="ex-strlen" file="mystrlen.c" code={MYSTRLEN} output={`4 0 10`} note="The empty string is just the single byte '\0', so its length is 0." />}
      >
        <p>Write <code>int my_strlen(const char *s)</code> without using the library. Test it on "Asha", "" and "Ravi Kumar".</p>
      </Exercise>
      <Exercise
        title="Write it: apply a rule to every mark"
        hint={<>The third parameter has the same type as <code>rule</code> in fnptr.c: <code>int (*f)(int)</code>. Call it like a normal function.</>}
        solution={<Code id="ex-apply" file="apply.c" code={APPLY} output={`96 83 93
90 83 90`} />}
      >
        <p>
          Write <code>void apply(int *arr, int n, int (*f)(int))</code> that replaces every element with <code>f(element)</code>.
          Apply <code>add_bonus</code> and then <code>cap_at_90</code> to {"{"}91, 78, 88{"}"} and predict both lines first.
        </p>
      </Exercise>

      <Callout kind="do" title="Optional extras">
        <p>
          If you have never written C: <a href="https://cs50.harvard.edu/x/weeks/1/">CS50x Week 1</a> (lecture plus the problem
          set). OSTEP Appendix F, "Laboratory: Tutorial" (compiling, make, gdb). Draw <code>char **argv</code> for{" "}
          <code>./grades Ravi 78</code> on paper, with made-up addresses that respect the string lengths.
        </p>
      </Callout>

      <Recap
        items={[
          <><code>&amp;x</code> is x's address; <code>*p</code> is the value at p; <code>p[i]</code> is <code>*(p + i)</code>.</>,
          <><code>p + 1</code> moves by <code>sizeof(*p)</code> (4 for int); <code>(int)p + 1</code> is a number plus one byte, and truncates on 64-bit.</>,
          <>Arrays decay to pointers when passed: pass the length too.</>,
          <>Strings are <code>char</code> arrays ending in <code>'\0'</code>; compare with <code>strcmp</code>.</>,
          <><code>argv</code> is <code>char **</code>: a pointer to an array of string pointers, ending with NULL.</>,
          <>C passes everything by value; pass an address to let a function change your variable.</>,
          <>A function pointer holds a function's address (<code>int (*f)(int)</code>); <code>const</code> forbids changes, <code>volatile</code> forces re-reads (not thread safety).</>,
          <>x86-64 and ARM are little-endian: the lowest byte sits at the lowest address. Networks use big-endian.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Using the real addresses above, you can explain why <code>p + 1</code> is …74c but <code>(int)p + 1</code> is 0x6f28e749.</>,
          <>You can draw <code>char **argv</code> for any command line by hand, with the NULL at the end.</>,
          <>You can write <code>swap(int *a, int *b)</code> and explain why <code>swap_wrong</code> fails.</>,
          <>You built a two-file program with a header and a Makefile.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 2: memory                                                    */
/* ------------------------------------------------------------------ */

const LAYOUT = String.raw`#include <stdio.h>
#include <stdlib.h>

int class_size = 3;                 // initialised global   -> data
int total_marks;                    // uninitialised global -> bss (starts as 0)

int main(void) {
    int mark = 91;                                  // local      -> stack
    int *on_heap = malloc(3 * sizeof(int));         // malloc     -> heap
    static int calls;                               // static local -> bss too

    printf("text  (code)  main         %p\n", (void *)main);
    printf("data          &class_size  %p\n", (void *)&class_size);
    printf("bss           &total_marks %p\n", (void *)&total_marks);
    printf("bss           &calls       %p\n", (void *)&calls);
    printf("heap          on_heap      %p\n", (void *)on_heap);
    printf("stack         &mark        %p\n", (void *)&mark);
    printf("stack         &on_heap     %p\n", (void *)&on_heap);
    free(on_heap);
    return 0;
}`;

const FRAMES = String.raw`#include <stdio.h>

int add_bonus(int mark, int bonus) {
    int result = mark + bonus;          // lives in add_bonus's frame
    printf("add_bonus: &mark=%p &result=%p\n", (void *)&mark, (void *)&result);
    return result;
}

int grade(int mark) {
    int with_bonus = add_bonus(mark, 5);
    printf("grade:     &mark=%p &with_bonus=%p\n", (void *)&mark, (void *)&with_bonus);
    return with_bonus;
}

int main(void) {
    int mark = 91;
    printf("main:      &mark=%p\n", (void *)&mark);
    printf("final = %d\n", grade(mark));
    return 0;
}`;

const LIST = String.raw`#include <stdio.h>
#include <stdlib.h>

struct node {
    int mark;
    struct node *next;
};

struct node *push(struct node *head, int mark) {
    struct node *n = malloc(sizeof *n);   // 16 bytes on the heap
    if (n == NULL) { perror("malloc"); exit(1); }
    n->mark = mark;
    n->next = head;                       // new node points at the old head
    return n;                             // and becomes the new head
}

void free_list(struct node *head) {
    while (head != NULL) {
        struct node *next = head->next;   // save it BEFORE freeing head
        free(head);
        head = next;
    }
}

int main(void) {
    struct node *head = NULL;
    head = push(head, 91);
    head = push(head, 78);
    head = push(head, 85);
    for (struct node *p = head; p != NULL; p = p->next)
        printf("%p: mark=%d next=%p\n", (void *)p, p->mark, (void *)p->next);
    free_list(head);
    return 0;
}`;

const GROW = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int *marks = calloc(3, sizeof *marks);         // 3 ints, every byte set to 0
    if (marks == NULL) return 1;
    printf("after calloc:  %d %d %d\n", marks[0], marks[1], marks[2]);
    marks[0] = 91; marks[1] = 78; marks[2] = 85;

    int *bigger = realloc(marks, 5 * sizeof *marks); // grow the block to 5 ints
    if (bigger == NULL) { free(marks); return 1; }   // on failure the old block is still yours
    marks = bigger;                                  // the block may have MOVED
    marks[3] = 66; marks[4] = 70;

    printf("after realloc:");
    for (int i = 0; i < 5; i++) printf(" %d", marks[i]);
    printf("\n");
    free(marks);
    return 0;
}`;

const VEC = String.raw`#include <stdio.h>
#include <stdlib.h>

struct vec { int *data; int size, cap; };

void push_mark(struct vec *v, int mark) {
    if (v->size == v->cap) {                       // full: double the capacity
        int new_cap = v->cap ? 2 * v->cap : 1;
        int *p = realloc(v->data, new_cap * sizeof *p);
        if (p == NULL) { perror("realloc"); exit(1); }
        v->data = p;
        v->cap = new_cap;
        printf("grew to %d\n", new_cap);
    }
    v->data[v->size++] = mark;
}

int main(void) {
    struct vec v = {NULL, 0, 0};                   // realloc(NULL, n) acts like malloc(n)
    int in[5] = {91, 78, 85, 66, 99};
    for (int i = 0; i < 5; i++) push_mark(&v, in[i]);
    printf("size %d, cap %d, last %d\n", v.size, v.cap, v.data[v.size - 1]);
    free(v.data);
    return 0;
}`;

const DUP_BUG = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

char *dup_name(const char *s) {
    char *copy = malloc(strlen(s));
    strcpy(copy, s);
    return copy;
}

int main(void) {
    char *n = dup_name("Asha");
    printf("%s\n", n);
    free(n);
    return 0;
}`;

const DUP = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

char *dup_name(const char *s) {
    char *copy = malloc(strlen(s) + 1);   // +1 for the '\0'
    if (copy == NULL) return NULL;
    strcpy(copy, s);
    return copy;                          // the caller must free it
}

int main(void) {
    char *n = dup_name("Asha");
    n[0] = 'U';
    printf("%s\n", n);
    free(n);
    return 0;
}`;

const LEAK = `#include <stdlib.h>

struct node { int mark; struct node *next; };

int main(void) {
    struct node *head = NULL;
    for (int i = 0; i < 3; i++) {
        struct node *n = malloc(sizeof *n);
        n->mark = 90 + i;
        n->next = head;
        head = n;
    }
    head = NULL;          // the only pointer to the list is gone: 48 bytes leaked
    return 0;
}`;

const UAF = String.raw`#include <stdio.h>
#include <stdlib.h>

struct node { int mark; struct node *next; };

int main(void) {
    struct node *n = malloc(sizeof *n);
    n->mark = 91;
    free(n);                       // memory goes back to malloc
    printf("mark = %d\n", n->mark); // ...but we still read it
    return 0;
}`;

const DFREE = `#include <stdlib.h>

struct node { int mark; struct node *next; };

int main(void) {
    struct node *n = malloc(sizeof *n);
    free(n);
    free(n);              // second free of the same block
    return 0;
}`;

const OVERFLOW = `#include <stdlib.h>

int main(void) {
    int *marks = malloc(3 * sizeof(int));  // room for marks[0..2]
    for (int i = 0; i <= 3; i++)           // <= writes marks[3]: one past the end
        marks[i] = 90 + i;
    free(marks);
    return 0;
}`;

const DANGLE = `#include <stdio.h>

int *make_mark(void) {
    int mark = 91;           // lives in make_mark's stack frame
    return &mark;            // the frame is gone after return
}

int main(void) {
    int *p = make_mark();
    printf("first read:  %d\\n", *p);
    printf("second read: %d\\n", *p);
    return 0;
}`;

const GDB = `$ gcc -g -O0 list.c -o list
$ gdb -q ./list
(gdb) break push
(gdb) run
(gdb) next
(gdb) next
(gdb) next
(gdb) next
(gdb) print *n
(gdb) bt
(gdb) continue
(gdb) print head->mark
(gdb) quit`;

const GDB_OUT = `Reading symbols from ./list...
Breakpoint 1 at 0x7c4: file list.c, line 10.
Starting program: /home/you/os-labs/list
[Thread debugging using libthread_db enabled]
Using host libthread_db library "/lib/aarch64-linux-gnu/libthread_db.so.1".

Breakpoint 1, push (head=0x0, mark=91) at list.c:10
10	    struct node *n = malloc(sizeof *n);   // 16 bytes on the heap
11	    if (n == NULL) { perror("malloc"); exit(1); }
12	    n->mark = mark;
13	    n->next = head;                       // new node points at the old head
14	    return n;                             // and becomes the new head
$1 = {mark = 91, next = 0x0}
#0  push (head=0x0, mark=91) at list.c:14
#1  0x0000aaaaaaaa08f0 in main () at list.c:27
Continuing.

Breakpoint 1, push (head=0xaaaaaaab12a0, mark=78) at list.c:10
10	    struct node *n = malloc(sizeof *n);   // 16 bytes on the heap
$2 = 91`;

// Segments of the process, top = high addresses. Real addresses from layout.c.
function LayoutSvg() {
  const seg = (y: number, h: number, tone: "blue" | "green" | "amber" | "accent" | "plain", name: string, what: string) => (
    <Box x={30} y={y} w={230} h={h} tone={tone} title={name} sub={[what]} mono={false} />
  );
  const addr = (y: number, lines: string[]) =>
    lines.map((l, i) => (
      <T key={l} x={290} y={y + i * 17} kind="sm" anchor="start">
        {l}
      </T>
    ));
  return (
    <Svg w={680} h={430} label="Process memory layout with real addresses from layout.c">
      <T x={30} y={14} kind="lab" anchor="start">HIGH ADDRESSES</T>
      {seg(22, 64, "blue", "stack", "locals, return addresses")}
      {addr(46, ["&mark      0x16b50e748", "&on_heap   0x16b50e740"])}
      <Arrow from={[145, 88]} to={[145, 118]} tone="accent" head="accent" label="grows down" labelAt={[210, 108]} />
      <rect className="sv-zone" x={30} y={92} width={230} height={86} rx={9} />
      <T x={145} y={138} kind="s">free: room to grow</T>
      <Arrow from={[145, 182]} to={[145, 150]} tone="green" head="green" label="grows up" labelAt={[210, 172]} />
      {seg(184, 56, "green", "heap", "malloc / free")}
      {addr(208, ["on_heap    0x104e511a0"])}
      {seg(252, 44, "amber", "bss", "globals without a value (zeroed)")}
      {addr(270, ["&calls       0x1048f8004", "&total_marks 0x1048f8008"])}
      {seg(296, 44, "amber", "data", "globals with a value")}
      {addr(322, ["&class_size  0x1048f8000"])}
      {seg(340, 44, "accent", "text", "machine code (read-only)")}
      {addr(366, ["main         0x1048f0598"])}
      <rect className="sv-zone" x={30} y={392} width={230} height={30} rx={9} />
      <T x={145} y={412} kind="sm">0x0 … 0x100000000 unmapped</T>
      <T x={290} y={412} kind="s" anchor="start">NULL lands here, so *NULL always faults</T>
    </Svg>
  );
}

// Stack frames of frames.c; depth = frames currently on the stack (1..3), gone = frames popped.
function FramesSvg({ depth, gone = 0 }: { depth: number; gone?: number }) {
  const frames: [string, string[]][] = [
    ["main", ["mark = 91 @ 0x16b5a2748"]],
    ["grade", ["mark = 91 @ 0x16b5a271c", "with_bonus @ 0x16b5a2718"]],
    ["add_bonus", ["mark = 91 @ 0x16b5a26ec", "result = 96 @ 0x16b5a26e4"]],
  ];
  return (
    <Svg w={680} h={300} label="Stack frames growing downward">
      <T x={40} y={16} kind="lab" anchor="start">HIGH ADDRESSES ↑</T>
      {frames.map(([f, sub], i) => {
        const live = i < depth;
        const popped = !live && i < depth + gone;
        if (!live && !popped) return null;
        return (
          <Box
            key={f}
            x={40}
            y={26 + i * 86}
            w={330}
            h={78}
            tone={popped ? "plain" : i === depth - 1 ? "accent" : "blue"}
            dashed={popped}
            label={popped ? `${f} (popped: now free space)` : `${f}'s frame`}
            sub={sub}
          />
        );
      })}
      <Arrow from={[400, 26 + (depth - 1) * 86 + 78]} to={[372, 26 + (depth - 1) * 86 + 78]} tone="red" head="red" />
      <T x={404} y={30 + (depth - 1) * 86 + 78} kind="r" anchor="start">stack pointer (sp)</T>
      <T x={404} y={60} kind="s" anchor="start">each call pushes a frame:</T>
      <T x={404} y={78} kind="s" anchor="start">arguments, locals, saved registers</T>
      <T x={404} y={96} kind="s" anchor="start">and the return address</T>
      <T x={40} y={292} kind="lab" anchor="start">LOW ADDRESSES ↓ (the stack grows this way)</T>
    </Svg>
  );
}

// The linked list: head on the stack, nodes on the heap. n = nodes pushed, freed = nodes freed.
const NODES: [string, string, string][] = [
  ["0x1017711c0", "85", "0x1017711b0"],
  ["0x1017711b0", "78", "0x1017711a0"],
  ["0x1017711a0", "91", "0x0 (NULL)"],
];
function ListSvg({ n, freed = 0 }: { n: number; freed?: number }) {
  const shown = NODES.slice(3 - n);
  return (
    <Svg w={680} h={230} label="Linked list: head pointer on the stack, nodes on the heap">
      <T x={20} y={14} kind="lab" anchor="start">STACK (main's frame)</T>
      <Box x={20} y={22} w={200} h={54} tone="blue" label="head (struct node *)" title={n === 0 ? "NULL" : shown[0][0]} />
      <T x={20} y={124} kind="lab" anchor="start">HEAP (malloc'd, 16 bytes each)</T>
      {n > 0 && <Arrow d="M120 76 L120 130" tone={freed ? "red" : "accent"} head={freed ? "red" : "accent"} />}
      {shown.map(([addr, mark, next], i) => {
        const gone = i < freed;
        return (
          <g key={addr}>
            <Box x={20 + i * 220} y={132} w={180} h={70} tone={gone ? "red" : "green"} dashed={gone} label={addr} title={gone ? "freed" : `mark = ${mark}`} sub={[`next = ${next}`]} />
            {i < shown.length - 1 && <Arrow from={[200 + i * 220, 167]} to={[238 + i * 220, 167]} />}
          </g>
        );
      })}
    </Svg>
  );
}

function CMemoryBody() {
  return (
    <>
      <Scenario
        title="A linked list of marks that has to run clean under valgrind"
        cast={[
          ["layout.c", "prints where each kind of variable lives: code, globals, heap, stack"],
          ["struct node", "{ int mark; struct node *next; }: 16 bytes, made with malloc"],
          ["head", "a pointer in main's stack frame, pointing at the first heap node"],
          ["ASan · valgrind · leaks", "bug detectors: AddressSanitizer works everywhere clang does, valgrind in the Linux lab, leaks is macOS's own leak finder"],
        ]}
      >
        <p>
          Java hides memory: you write <code>new</code>, and the garbage collector cleans up. In C you decide where every byte
          lives and when it dies. This lesson draws a running process's memory with real addresses, builds a linked list with{" "}
          <code>malloc</code> and <code>free</code>, then breaks it in the four classic ways and catches each bug with a tool. The
          memory picture here is the one virtual memory (<a href="#/os/address-spaces">OS-4</a>) explains.
        </p>
      </Scenario>

      <h2>The memory layout of a process</h2>
      <p>
        Every running program gets one <strong>address space</strong>: a private range of addresses, split into regions.{" "}
        <strong>Text</strong> holds the machine code. <strong>Data</strong> holds globals that have a starting value;{" "}
        <strong>bss</strong> holds globals without one (the OS fills them with zeros). The <strong>heap</strong> is where{" "}
        <code>malloc</code> hands out memory; the <strong>stack</strong> holds each function call's local variables. Ask a real
        program where things are:
      </p>
      <Code id="layout" file="layout.c" code={LAYOUT} output={`text  (code)  main         0x1048f0598
data          &class_size  0x1048f8000
bss           &total_marks 0x1048f8008
bss           &calls       0x1048f8004
heap          on_heap      0x104e511a0
stack         &mark        0x16b50e748
stack         &on_heap     0x16b50e740`} note="Real run on macOS (Apple M4). A second run printed different numbers (main at 0x102840598) but the same order: ASLR moves each region randomly at every start to make attacks harder." />
      <Figure caption={<>The same run, drawn. Code at the bottom, then globals, then the heap growing up; the stack at the top growing down. On Linux x86-64 the numbers look different (code near <code>0x55…</code>, stack near <code>0x7ffd…</code>) but the order is the same.</>}>
        <LayoutSvg />
      </Figure>
      <Table
        head={["Region", "Holds", "Lives until", "Who manages it"]}
        rows={[
          ["text", "the compiled functions (main, push…)", "program exit", "loader maps it from the file, read-only"],
          ["data / bss", "globals and static variables", "program exit", "loader; bss is zero-filled"],
          ["heap", "malloc'd blocks: list nodes, buffers", "you call free (or exit)", "you, with malloc and free"],
          ["stack", "locals, arguments, return addresses", "the function returns", "automatic: each call pushes, each return pops"],
        ]}
      />

      <h2>The stack: one frame per call</h2>
      <p>
        Each time a function is called, it gets a <strong>stack frame</strong>: space for its arguments, its locals, saved
        registers and the <strong>return address</strong> (where to continue in the caller). Calling pushes a frame; returning pops
        it, just by moving the stack pointer. Nothing is erased. On ARM64 and x86 the stack grows towards lower addresses:
      </p>
      <Stepper code="frames" after={<Code id="frames" file="frames.c" code={FRAMES} output={`main:      &mark=0x16b5a2748
add_bonus: &mark=0x16b5a26ec &result=0x16b5a26e4
grade:     &mark=0x16b5a271c &with_bonus=0x16b5a2718
final = 96`} note="Real run. add_bonus prints before grade because grade prints only after add_bonus returns." />}>
        <Step line="15-17" caption={<><code>main</code> runs in the first frame. Its <code>mark</code> is at <code>0x16b5a2748</code>.</>}>
          <FramesSvg depth={1} />
        </Step>
        <Step line="9-10" caption={<><code>grade(mark)</code> pushes a new frame <em>below</em> main's. Its own <code>mark</code> (a copy: pass-by-value) is at <code>0x16b5a271c</code>, 44 bytes lower.</>}>
          <FramesSvg depth={2} />
        </Step>
        <Step line="3-5" caption={<><code>add_bonus</code> pushes a third frame, lower again: <code>result</code> at <code>0x16b5a26e4</code>. Three copies of "mark" now exist, one per frame.</>}>
          <FramesSvg depth={3} />
        </Step>
        <Step line="6" caption={<><code>return result;</code> puts 96 in a register and pops the frame. The bytes are still there, but the space is free for the next call to overwrite.</>}>
          <FramesSvg depth={2} gone={1} />
        </Step>
        <Step line="11-12, 18" caption={<><code>grade</code> prints and returns 96; its frame is popped too. Back in main: <code>final = 96</code>.</>}>
          <FramesSvg depth={1} gone={2} />
        </Step>
      </Stepper>
      <Callout kind="analogy" title="Stack vs heap">
        <p>
          The stack is a pile of trays: each call puts one on top and must take it off before its caller can continue. Fast and
          automatic, but a tray can't outlive its call. The heap is a warehouse: you rent a shelf (<code>malloc</code>), keep it as
          long as you like, and must hand back the key (<code>free</code>).
        </p>
      </Callout>
      <Compare>
        <Side title="Stack">
          <ul>
            <li>Allocation is one instruction (move sp)</li>
            <li>Freed automatically on return</li>
            <li>Small: 8 MB for the main thread on Linux and macOS</li>
            <li>Too deep recursion → stack overflow (Java's StackOverflowError)</li>
            <li>One stack per thread</li>
          </ul>
        </Side>
        <Side title="Heap">
          <ul>
            <li><code>malloc</code> searches free lists: slower</li>
            <li>Lives until you <code>free</code> it</li>
            <li>Large: limited by virtual memory</li>
            <li>Mistakes → leaks, use-after-free, double free</li>
            <li>Shared by all threads of the process</li>
          </ul>
        </Side>
      </Compare>

      <h2>malloc and free</h2>
      <p>
        <code>malloc(n)</code> returns a pointer to n usable bytes on the heap, or NULL if it can't. <code>free(p)</code> gives them
        back. malloc is a library, not the kernel: it asks the OS for big chunks (with the <code>brk</code> or <code>mmap</code>{" "}
        system calls) and carves them into small blocks, keeping freed blocks on lists for reuse. So <code>free</code> usually does{" "}
        <em>not</em> return memory to the OS; it returns it to malloc.
      </p>

      <h2>A linked list with malloc and free</h2>
      <Stepper code="list" after={<Code id="list" file="list.c" code={LIST} output={`0x1017711c0: mark=85 next=0x1017711b0
0x1017711b0: mark=78 next=0x1017711a0
0x1017711a0: mark=91 next=0x0`} note="Real run on macOS. The nodes are 16 bytes apart because malloc rounded each 16-byte request to its smallest block." />}>
        <Step line="26" caption={<>The list starts empty: <code>head</code> is a pointer variable on main's stack, holding NULL.</>}>
          <ListSvg n={0} />
        </Step>
        <Step line="27, 10-14" caption={<><code>push(head, 91)</code>: malloc returns 16 bytes at <code>0x1017711a0</code>; we store 91 and next = the old head (NULL), and return the node as the new head.</>}>
          <ListSvg n={1} />
        </Step>
        <Step line="28" caption={<><code>push(head, 78)</code>: a new node at <code>…1b0</code> whose next points to the 91 node. New nodes go on the front.</>}>
          <ListSvg n={2} />
        </Step>
        <Step line="29-31" caption={<><code>push(head, 85)</code>, then the loop follows <code>next</code> pointers until NULL, printing 85, 78, 91.</>}>
          <ListSvg n={3} />
        </Step>
        <Step line="18-21" caption={<><code>free_list</code>: save <code>head-&gt;next</code> first, then free head, then move on. Reading <code>head-&gt;next</code> <em>after</em> freeing head would be a use-after-free.</>}>
          <ListSvg n={3} freed={1} />
        </Step>
        <Step line="32" caption={<>All three nodes are freed: every malloc has a matching free. This is what "runs clean under valgrind" means. main's <code>head</code> still holds <code>0x1017711c0</code>: a dangling pointer. Never use it again (set it to NULL if the program goes on).</>}>
          <ListSvg n={3} freed={3} />
        </Step>
      </Stepper>

      <p>In the Linux lab, valgrind confirms that every block was freed:</p>
      <Code id="vg-list" file="Terminal" code={`$ gcc -g list.c -o list && valgrind --leak-check=full ./list`} output={`==3012== Memcheck, a memory error detector
==3012== Copyright (C) 2002-2022, and GNU GPL'd, by Julian Seward et al.
==3012== Using Valgrind-3.22.0 and LibVEX; rerun with -h for copyright info
==3012== Command: ./list
==3012==
0x4a9d0e0: mark=85 next=0x4a9d090
0x4a9d090: mark=78 next=0x4a9d040
0x4a9d040: mark=91 next=0x0
==3012==
==3012== HEAP SUMMARY:
==3012==     in use at exit: 0 bytes in 0 blocks
==3012==   total heap usage: 4 allocs, 4 frees, 1,072 bytes allocated
==3012==
==3012== All heap blocks were freed -- no leaks are possible
==3012==
==3012== For lists of detected and suppressed errors, rerun with: -s
==3012== ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)`} note="Sample output on Ubuntu 24.04; your pid and addresses will differ. 4 allocs, not 3: the extra one is glibc's 1,024-byte stdout buffer, which the first printf allocates (3 × 16 + 1,024 = 1,072). glibc frees it at exit when valgrind asks, so it isn't a leak." />

      <h2>calloc and realloc</h2>
      <p>
        Two more allocation calls. <code>calloc(n, size)</code> allocates n items and sets every byte to 0 (malloc leaves
        whatever garbage was there). <code>realloc(p, new_size)</code> resizes a block: it grows it in place if there is room,
        or allocates a bigger block, copies your data across, frees the old one and returns the new address. That is how
        Java's <code>ArrayList</code> grows, done by hand.
      </p>
      <Code id="grow" file="grow.c" code={GROW} output={`after calloc:  0 0 0
after realloc: 91 78 85 66 70`} note="Real run; also clean under -fsanitize=address." />
      <Flow
        caption={<>What <code>realloc(marks, 5 * sizeof *marks)</code> does when there is no room right after the block.</>}
        chart={`flowchart LR
  O["old block: 3 ints<br/>91 78 85"] -- "1. malloc 5 ints elsewhere" --> N["new block: 5 ints"]
  O -- "2. copy 12 bytes" --> N
  O -- "3. free the old block" --> F["freed"]
  N -- "4. return the new address" --> R["marks = bigger"]`}
      />
      <Callout kind="trap" title="Trap: p = realloc(p, n)">
        <p>
          If realloc fails it returns NULL and the old block is still allocated. Writing <code>marks = realloc(marks, n)</code>{" "}
          overwrites your only pointer to it with NULL: a leak, plus a crash on the next use. Keep the result in a second
          variable, check it, then assign, as grow.c does. And after a successful realloc, never use the <em>old</em> address:
          the block may have moved.
        </p>
      </Callout>

      <h2>Four classic memory bugs, and the tools that catch them</h2>
      <p>
        Without tools, these bugs are silent or random. Here is what each did on the Mac with a plain build, then with{" "}
        <strong>AddressSanitizer</strong> (ASan): compile with <code>clang -g -fsanitize=address</code>, and the compiler adds a
        check before every memory access, plus "poisoned" guard zones around every heap block.
      </p>
      <Table
        head={["Bug", "Plain run (real, macOS)", "ASan (macOS + Linux)", "valgrind (Linux)", "leaks (macOS)"]}
        rows={[
          ["memory leak", "runs fine, exit 0", "✗ on macOS (Linux only)", "✓", "✓"],
          ["use after free", "printed mark = 5 (garbage)", "✓", "✓", "✗"],
          ["double free", "crashed: zsh: trace trap, exit 133", "✓", "✓", "✗"],
          ["heap buffer overflow", "runs fine, exit 0 (!)", "✓", "✓", "✗"],
        ]}
      />

      <h3>1. Leak: losing the last pointer</h3>
      <Code id="leak" file="leak.c" code={LEAK} />
      <p>
        ASan's leak checker doesn't run on macOS (<code>detect_leaks is not supported on this platform</code>). macOS has its own
        tool, <code>leaks</code>, which stops the program at exit and scans memory for blocks nothing points to:
      </p>
      <Code id="leaks-run" file="Terminal" code={`$ clang -g leak.c -o leak_plain && leaks --atExit -- ./leak_plain`} output={`Process 94992: 3 leaks for 96 total leaked bytes.

STACK OF 1 INSTANCE OF 'ROOT LEAK: <malloc in main>':
2   dyld                                  0x19c61fe80 start + 6688
1   leak_plain                            0x100648444 main + 52  leak.c:8
0   libsystem_malloc.dylib                0x19c81c630 _malloc_zone_malloc_instrumented_or_legacy + 152
====
    3 (96 bytes) ROOT LEAK: <malloc in main 0x7ad7004060> [32]
       2 (64 bytes) <malloc in main 0x7ad7004040> [32]
          1 (32 bytes) <malloc in main 0x7ad7004020> [32]`} note="Real output, header lines trimmed. leaks reports 32-byte blocks because running under leaks turns on malloc stack logging, which uses 32-byte blocks; normally they are 16 (list.c's nodes were 16 bytes apart). The tree shows the root (the first node nobody points to) holding the other two." />
      <Deep title="Same leak under valgrind (Linux)">
      <Code id="vg-leak" file="Terminal" code={`$ gcc -g leak.c -o leak && valgrind --leak-check=full ./leak`} output={`==3020== HEAP SUMMARY:
==3020==     in use at exit: 48 bytes in 3 blocks
==3020==   total heap usage: 3 allocs, 0 frees, 48 bytes allocated
==3020==
==3020== 48 (16 direct, 32 indirect) bytes in 1 blocks are definitely lost in loss record 2 of 2
==3020==    at 0x4885250: malloc (vg_replace_malloc.c:446)
==3020==    by 0x1087A3: main (leak.c:8)
==3020==
==3020== LEAK SUMMARY:
==3020==    definitely lost: 16 bytes in 1 blocks
==3020==    indirectly lost: 32 bytes in 2 blocks
==3020==      possibly lost: 0 bytes in 0 blocks
==3020==    still reachable: 0 bytes in 0 blocks
==3020==         suppressed: 0 bytes in 0 blocks`} note="Sample output on Linux (Ubuntu 24.04, valgrind 3.22); your pid and addresses will differ. 'Definitely lost' is the head node no pointer reaches; 'indirectly lost' are the nodes reachable only through it." />
      </Deep>

      <h3>2. Use after free</h3>
      <Code id="uaf" file="uaf.c" code={UAF} output={`=================================================================
==95164==ERROR: AddressSanitizer: heap-use-after-free on address 0x602000000930 at pc 0x0001000188bc bp 0x00016fde6700 sp 0x00016fde66f8
READ of size 4 at 0x602000000930 thread T0
    #0 0x0001000188b8 in main uaf.c:10
    #1 0x00019c61fe7c in start+0x1a1c (dyld:arm64e+0x31e7c)

0x602000000930 is located 0 bytes inside of 16-byte region [0x602000000930,0x602000000940)
freed by thread T0 here:
    #0 0x000100895258 in free+0x7c (libclang_rt.asan_osx_dynamic.dylib:arm64e+0x41258)
    #1 0x00010001886c in main uaf.c:9
    #2 0x00019c61fe7c in start+0x1a1c (dyld:arm64e+0x31e7c)

previously allocated by thread T0 here:
    #0 0x000100895164 in malloc+0x78 (libclang_rt.asan_osx_dynamic.dylib:arm64e+0x41164)
    #1 0x000100018804 in main uaf.c:7
    #2 0x00019c61fe7c in start+0x1a1c (dyld:arm64e+0x31e7c)

SUMMARY: AddressSanitizer: heap-use-after-free uaf.c:10 in main`} outputKind="runtime" note="Real output of clang -g -fsanitize=address uaf.c on macOS, trimmed after SUMMARY (a map of 'shadow bytes' follows). Read it as three answers: the bad read (line 10), where it was freed (line 9), where it was allocated (line 7). Without ASan the same program printed 'mark = 5'." />
      <Deep title="Same bug under valgrind (Linux)">
      <Code id="vg-uaf" file="Terminal" code={`$ valgrind ./uaf`} output={`==3031== Invalid read of size 4
==3031==    at 0x108820: main (uaf.c:10)
==3031==  Address 0x4a9a040 is 0 bytes inside a block of size 16 free'd
==3031==    at 0x4887B40: free (vg_replace_malloc.c:989)
==3031==    by 0x10881B: main (uaf.c:9)
==3031==  Block was alloc'd at
==3031==    at 0x4885250: malloc (vg_replace_malloc.c:446)
==3031==    by 0x108807: main (uaf.c:7)`} note="Sample output on Linux; same three answers, different wording. valgrind needs no recompiling but runs the program 20–50× slower; ASan needs -fsanitize=address and runs about 2× slower." />
      </Deep>

      <h3>3. Double free</h3>
      <Code id="dfree" file="dfree.c" code={DFREE} output={`==95175==ERROR: AddressSanitizer: attempting double-free on 0x602000000930 in thread T0:
    #0 0x000100a41258 in free+0x7c (libclang_rt.asan_osx_dynamic.dylib:arm64e+0x41258)
    #1 0x0001000b4598 in main dfree.c:8
    #2 0x00019c61fe7c in start+0x1a1c (dyld:arm64e+0x31e7c)

0x602000000930 is located 0 bytes inside of 16-byte region [0x602000000930,0x602000000940)
freed by thread T0 here:
    #0 0x000100a41258 in free+0x7c (libclang_rt.asan_osx_dynamic.dylib:arm64e+0x41258)
    #1 0x0001000b4590 in main dfree.c:7
    #2 0x00019c61fe7c in start+0x1a1c (dyld:arm64e+0x31e7c)

previously allocated by thread T0 here:
    #0 0x000100a41164 in malloc+0x78 (libclang_rt.asan_osx_dynamic.dylib:arm64e+0x41164)
    #1 0x0001000b4584 in main dfree.c:6
    #2 0x00019c61fe7c in start+0x1a1c (dyld:arm64e+0x31e7c)

SUMMARY: AddressSanitizer: double-free dfree.c:8 in main`} outputKind="runtime" note="Real ASan output on macOS. A double free corrupts malloc's free lists; attackers use it to make malloc hand out memory they control. The habit that prevents it: set the pointer to NULL right after free (free(NULL) is allowed and does nothing)." />
      <Deep title="Same bug under valgrind (Linux)">
      <Code id="vg-dfree" file="Terminal" code={`$ valgrind ./dfree`} output={`==3040== Invalid free() / delete / delete[] / realloc()
==3040==    at 0x4887B40: free (vg_replace_malloc.c:989)
==3040==    by 0x1087E3: main (dfree.c:8)
==3040==  Address 0x4a9a040 is 0 bytes inside a block of size 16 free'd
==3040==    at 0x4887B40: free (vg_replace_malloc.c:989)
==3040==    by 0x1087D7: main (dfree.c:7)
==3040==  Block was alloc'd at
==3040==    at 0x4885250: malloc (vg_replace_malloc.c:446)
==3040==    by 0x1087C7: main (dfree.c:6)`} note="Sample output on Linux (valgrind 3.22); pids and addresses will differ. Same three answers as ASan: the second free (line 8), the first free (line 7), the malloc (line 6). Without any tool, the plain build died with 'zsh: trace trap' (exit 133): macOS's malloc noticed the corruption and aborted." />
      </Deep>

      <h3>4. Heap buffer overflow</h3>
      <Code id="overflow" file="overflow.c" code={OVERFLOW} output={`==95183==ERROR: AddressSanitizer: heap-buffer-overflow on address 0x60200000093c at pc 0x000102260614 bp 0x00016db9e6f0 sp 0x00016db9e6e8
WRITE of size 4 at 0x60200000093c thread T0
    #0 0x000102260610 in main overflow.c:6
    #1 0x00019c61fe7c in start+0x1a1c (dyld:arm64e+0x31e7c)

0x60200000093c is located 0 bytes after 12-byte region [0x602000000930,0x60200000093c)
allocated by thread T0 here:
    #0 0x000102a21164 in malloc+0x78 (libclang_rt.asan_osx_dynamic.dylib:arm64e+0x41164)
    #1 0x00010226058c in main overflow.c:4
    #2 0x00019c61fe7c in start+0x1a1c (dyld:arm64e+0x31e7c)

SUMMARY: AddressSanitizer: heap-buffer-overflow overflow.c:6 in main`} outputKind="runtime" note="Real ASan output on macOS, trimmed after SUMMARY. The plain build ran and exited 0: it silently overwrote 4 bytes of someone else's memory. '0 bytes after 12-byte region' = marks[3], just past the end." />
      <Deep title="Same bug under valgrind (Linux)">
      <Code id="vg-overflow" file="Terminal" code={`$ valgrind ./overflow`} output={`==3052== Invalid write of size 4
==3052==    at 0x1087F0: main (overflow.c:6)
==3052==  Address 0x4a9a04c is 0 bytes after a block of size 12 alloc'd
==3052==    at 0x4885250: malloc (vg_replace_malloc.c:446)
==3052==    by 0x1087C7: main (overflow.c:4)`} note="Sample output on Linux; your pid and addresses will differ. valgrind keeps a small no-go zone around every block, so the write to marks[3] lands in it and is reported." />
      </Deep>
      <Callout kind="warn" title="Stack overflows are worse">
        <p>
          The same off-by-one on a local array (<code>char name[8]; strcpy(name, user_input);</code>) can overwrite the saved return
          address in the frame. That is the classic "stack smashing" attack: the function returns into the attacker's code. Modern
          defences are stack canaries, non-executable stacks and ASLR, but the fix is to bound every copy:{" "}
          <code>snprintf(name, sizeof name, "%s", user_input)</code> writes at most 7 chars plus the <code>'\0'</code>. Avoid{" "}
          <code>strncpy</code> for this: when the input is too long it stops at the limit <em>without</em> writing the{" "}
          <code>'\0'</code>, so the next <code>printf("%s")</code> reads past the end anyway.
        </p>
      </Callout>

      <h2>gdb basics</h2>
      <p>
        A debugger runs your program under control: stop at a line, step one line at a time, print any variable, show the chain
        of calls. Compile with <code>-g -O0</code>. The six commands you need: <code>break</code> (stop at a function or line),{" "}
        <code>run</code>, <code>next</code> (run one line), <code>step</code> (go into a call), <code>print</code> (show a value or{" "}
        <code>*pointer</code>) and <code>bt</code> (backtrace: the stack frames). Run it in your Linux lab; on a Mac outside
        the lab, lldb has the same commands with shorter names (table below).
      </p>
      <Deep title="A full gdb session on list.c (sample, Linux)">
      <Code id="gdb" file="Terminal" code={GDB} output={GDB_OUT} note="Sample session on Ubuntu (ARM64), commands shown above and gdb's replies below in order; your addresses will differ. bt shows the two frames from the stack section: push called from main at line 27." />
      </Deep>
      <Table
        head={["gdb (Linux lab)", "lldb (on the Mac)", "What it does"]}
        rows={[
          [<code>break push</code>, <code>b push</code>, "stop when push is called"],
          [<code>run</code>, <code>run</code>, "start the program"],
          [<><code>next</code> / <code>step</code></>, <><code>next</code> / <code>step</code></>, "one line / into the call"],
          [<code>print *n</code>, <code>p *n</code>, "show the struct n points to"],
          [<code>bt</code>, <code>bt</code>, "stack frames, innermost first"],
          [<code>continue</code>, <code>c</code>, "run to the next breakpoint"],
        ]}
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="Returning a local's address" tag="stack" code={DANGLE} output={`dangle.c:5:13: warning: address of stack memory associated with local variable 'mark' returned [-Wreturn-stack-address]
first read:  91
second read: 1`}>
        <p>
          <code>mark</code> lived in make_mark's frame, which was popped on return. The first read happened to find 91 still there;
          the first <code>printf</code> call then reused that stack space, so the second read found garbage (1). Same pointer, two
          different values: a dangling pointer. Return heap memory (malloc) or let the caller pass a buffer instead.
        </p>
      </Trap>
      <Trap n={2} title="sizeof(struct node)" tag="padding" q={<><code>struct node {"{"} int mark; struct node *next; {"}"}</code>: 4 bytes plus 8 bytes. What does <code>sizeof</code> say?</>} output={`sizeof(int)=4 sizeof(struct node *)=8 sizeof(struct node)=16`}>
        <p>
          16, not 12. An 8-byte pointer must start at an address divisible by 8, so the compiler inserts 4 bytes of padding after{" "}
          <code>mark</code>. That's why valgrind counts 16 bytes per node, and why <code>malloc(sizeof *n)</code> beats writing a
          number by hand.
        </p>
      </Trap>
      <Trap n={3} title="The tempting free_list" tag="use after free" code={`void free_list(struct node *head) {
    for (; head != NULL; head = head->next)
        free(head);
}`}>
        <p>
          After <code>free(head)</code> the loop reads <code>head-&gt;next</code> from freed memory: a use-after-free on every
          iteration. It often "works" in a plain build; ASan reports heap-use-after-free on the first step. Save next first, as{" "}
          <code>list.c</code> does.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Describe the memory layout of a process.">
        <p>
          <strong>Definition:</strong> one address space split into text (code), data (initialised globals), bss (zeroed globals),
          heap and stack. <strong>Mechanism:</strong> the loader maps text and data from the executable, the heap grows up as malloc
          asks the kernel for memory (<code>brk</code>/<code>mmap</code>), and the stack grows down one frame per call; shared
          libraries and mmap'd files sit in between. <strong>Trade-off:</strong> ASLR randomises each region's start for security,
          so addresses differ every run. <strong>Real system:</strong> our layout.c printed text at 0x1048f0598, heap at
          0x104e511a0 and stack at 0x16b50e748 on macOS.
        </p>
      </QA>
      <QA level="basic" q="Stack vs heap: what goes where, and why?">
        <p>
          <strong>Definition:</strong> the stack holds call frames (locals, arguments, return addresses); the heap holds memory with
          a lifetime you choose. <strong>Mechanism:</strong> stack allocation is moving the stack pointer and is freed on return;
          heap allocation goes through malloc's free lists and lasts until free. <strong>Trade-off:</strong> the stack is fast and
          automatic but small (8 MB) and can't outlive the call; the heap is flexible but slower and error-prone (leaks, double free).{" "}
          <strong>Real system:</strong> in Java, locals and references are on the thread's stack (size set by <code>-Xss</code>),
          while every object is on the GC-managed heap (<code>-Xmx</code>).
        </p>
      </QA>
      <QA level="mid" q="How would you find a memory leak in a C program? In a Java service?">
        <p>
          <strong>Definition:</strong> a leak is memory still allocated that nothing can reach any more (C), or still reachable but
          never needed again (Java). <strong>Mechanism:</strong> in C, valgrind (Linux) or <code>leaks</code> (macOS) scan memory at
          exit for unreachable blocks and print the malloc call site; ASan's LeakSanitizer does the same on Linux. In Java, take a
          heap dump and look for growing collections in a profiler. <strong>Trade-off:</strong> valgrind needs no rebuild but is very
          slow; sanitizers need a rebuild but are fast enough for tests. <strong>Real system:</strong> our leak.c: valgrind said "16
          direct, 32 indirect"; leaks drew the same three-node tree.
        </p>
      </QA>
      <QA level="adv" q="What actually happens on a segmentation fault?">
        <p>
          <strong>Definition:</strong> a process touched an address it may not use (unmapped, or read-only for a write).{" "}
          <strong>Mechanism:</strong> the CPU's page-table check fails (page tables come in <a href="#/os/paging">OS-4</a>), it
          raises a page-fault exception into the kernel, the kernel
          finds no valid mapping for that address and sends the process SIGSEGV (or SIGBUS on macOS for some cases), whose default
          action is to terminate it. <strong>Trade-off:</strong> the same fault mechanism is used deliberately for lazy allocation and
          copy-on-write, where the kernel fixes the mapping and retries. <strong>Real system:</strong> writing to a string literal
          ended with "bus error"; dereferencing NULL always faults because the lowest addresses are left unmapped.
        </p>
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Write it: a growable array of marks"
        hint={<>Keep <code>data</code>, <code>size</code> and <code>cap</code> in a struct. When size reaches cap, realloc to twice the capacity (start at 1). <code>realloc(NULL, n)</code> behaves like <code>malloc(n)</code>.</>}
        solution={<Code id="ex-vec" file="vec.c" code={VEC} output={`grew to 1
grew to 2
grew to 4
grew to 8
size 5, cap 8, last 99`} note="Real run, clean under -fsanitize=address. Doubling means n pushes cost about n copies in total, which is why ArrayList grows by a factor too." />}
      >
        <p>
          Write <code>push_mark(struct vec *v, int mark)</code> that appends to a heap array and doubles its capacity when full.
          Push 91, 78, 85, 66, 99, then free everything.
        </p>
      </Exercise>
      <Exercise
        title="Find the bug"
        hint={<>Count the bytes "Asha" needs, including the end marker.</>}
        solution={
          <>
            <p>
              <code>strlen("Asha")</code> is 4, but the copy needs 5 bytes: 4 letters plus <code>'\0'</code>. strcpy writes the
              fifth byte past the block, a heap buffer overflow. ASan reports it (real run):
            </p>
            <Code id="ex-dup-asan" file="Terminal" code={`$ clang -g -fsanitize=address dup_bug.c && ./a.out`} output={`ERROR: AddressSanitizer: heap-buffer-overflow on address 0x602000000934
WRITE of size 5 at 0x602000000934 thread T0
0x602000000934 is located 0 bytes after 4-byte region [0x602000000930,0x602000000934)
SUMMARY: AddressSanitizer: heap-buffer-overflow dup_bug.c:7 in dup_name`} outputKind="runtime" note="Trimmed to the key lines." />
            <p>The fix: <code>malloc(strlen(s) + 1)</code>.</p>
            <Code id="ex-dup" file="dup.c" code={DUP} output={`Usha`} />
          </>
        }
      >
        <p>This function should return a heap copy of a string. What is wrong, which tool catches it, and how do you fix it?</p>
        <Code id="ex-dup-bug" file="dup_bug.c" code={DUP_BUG} />
      </Exercise>
      <Exercise
        title="Where does it live?"
        solution={
          <Table
            head={["Variable", "Region", "Why"]}
            rows={[
              [<code>int limit = 100;</code>, "data", "a global with a starting value"],
              [<code>static int count;</code>, "bss", "static, no starting value: zero-filled"],
              [<>a local <code>int i</code> in main</>, "stack", "a local lives in its function's frame"],
              [<>the 40 bytes from <code>malloc(40)</code></>, "heap", "malloc hands out heap memory"],
              [<>the pointer variable holding those 40 bytes' address, a local</>, "stack", "the pointer itself is a local; only what it points to is on the heap"],
              [<>the code of <code>main</code></>, "text", "machine code, read-only"],
            ]}
          />
        }
      >
        <p>
          For a program with a global <code>int limit = 100;</code>, a global <code>static int count;</code>, and in main a local{" "}
          <code>int i</code> and <code>int *buf = malloc(40);</code>: in which region does each live, including{" "}
          <code>buf</code> itself, the 40 bytes, and main's code?
        </p>
      </Exercise>

      <Callout kind="do" title="Optional extras">
        <p>
          <a href="https://cs50.harvard.edu/x/weeks/4/">CS50x Week 4 (Memory)</a>: lecture and problem set. OSTEP Appendix F (gdb
          section) and Mythili's "Intro to Linux tools" lab. In the lab: plant each of the four bugs in <code>list.c</code>, read
          valgrind's report, and step through <code>push</code> in gdb with <code>break</code>, <code>next</code>,{" "}
          <code>print *n</code> and <code>bt</code>.
        </p>
      </Callout>

      <Recap
        items={[
          <>Layout, low to high: text, data, bss, heap (grows up), free space, stack (grows down). ASLR shifts them each run.</>,
          <>Each call pushes a frame (locals, arguments, return address); return pops it. Never return a local's address.</>,
          <><code>malloc</code> is a library on top of <code>brk</code>/<code>mmap</code>; every malloc needs exactly one free. <code>calloc</code> zeroes; <code>realloc</code> may move the block (keep the old pointer until it succeeds).</>,
          <>Leak, use-after-free, double free, overflow: plain runs hide them; ASan (Mac and Linux), valgrind (Linux) and leaks (Mac) catch them.</>,
          <>gdb: break, run, next, step, print, bt.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can draw a process's memory layout (text, data, bss, heap, stack) and place each variable of layout.c in it.</>,
          <>You can explain stack vs heap: speed, size, lifetime, and which one a Java object lives in.</>,
          <>Your linked list runs clean under <code>-fsanitize=address</code> (works with clang on a Mac or gcc in the lab); <code>valgrind --leak-check=full</code> in the Linux lab is optional.</>,
          <>You stepped through <code>push</code> in gdb and printed <code>*n</code> and the backtrace.</>,
          <>You can name what each of the four bugs looks like in a plain run and which tool catches it.</>,
        ]}
      />
    </>
  );
}

export const OS_C: CoreLesson[] = [
  {
    id: "c-basics",
    title: "C for Java developers",
    module: "OS-2 · C for Java developers",
    step: "OS-2",
    tier: 1,
    lede: "Pointers, arrays, strings, argv, structs and function pointers, each compared with the Java you know and run with real addresses, plus const, volatile and endianness.",
    Body: CBasicsBody,
  },
  {
    id: "c-memory",
    title: "Memory in C: stack, heap, malloc, valgrind",
    module: "OS-2 · C for Java developers",
    step: "OS-2",
    tier: 1,
    lede: "Where every byte of a process lives, a linked list built with malloc and free, and the four memory bugs caught by AddressSanitizer and valgrind.",
    Body: CMemoryBody,
  },
];
