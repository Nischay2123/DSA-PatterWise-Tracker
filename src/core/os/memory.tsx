import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Figure, Flow, Later, OSTabs, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// OS-4 · Memory. Every C program here was compiled with `clang -Wall -O0` and run on
// macOS (Apple Silicon); the outputs are real. Numericals (translations, EAT, FIFO / LRU /
// OPT / Clock tables) were checked with a small Python script. Linux-only tool output is
// labelled as a sample.

/* ------------------------------------------------------------------ */
/* Lesson 1: address spaces, base and bounds, segmentation             */
/* ------------------------------------------------------------------ */

const TWOCOPIES = String.raw`#include <stdio.h>
#include <unistd.h>
#include <sys/wait.h>

int counter = 7;                 // initialised global (data): one fixed virtual address

int main(void) {
    pid_t pid = fork();          // now two copies of this program run
    if (pid == 0) {              // the child copy
        counter = 200;
        printf("child : &counter = %p  counter = %d\n", (void *)&counter, counter);
        return 0;
    }
    counter = 100;               // the parent copy
    wait(NULL);                  // let the child print first
    printf("parent: &counter = %p  counter = %d\n", (void *)&counter, counter);
    return 0;
}`;

const LAYOUT = String.raw`#include <stdio.h>
#include <stdlib.h>

int counter = 7;                       // initialised global: data segment

int main(void) {
    int local = 5;                     // lives on the stack
    int *box = malloc(sizeof(int));    // lives on the heap
    printf("code  (main)    : %p\n", (void *)main);
    printf("data  (counter) : %p\n", (void *)&counter);
    printf("heap  (box)     : %p\n", (void *)box);
    printf("stack (local)   : %p\n", (void *)&local);
    free(box);
    return 0;
}`;

const MMU_BB = `// What the MMU does on EVERY instruction fetch, load and store.
// base and bounds are two CPU registers; the OS reloads them on each context switch.
uint32_t translate(uint32_t va) {
    if (va >= bounds)              // 1. protection: is va inside my 16 KB?
        trap(SEGFAULT);            //    no: the OS takes over and kills the process
    return va + base;              // 2. relocation: slide it to where I really live
}`;

const OUTOFBOUNDS = String.raw`#include <stdio.h>

int main(void) {
    int *p = (int *)0x10;        // an address this process never mapped
    printf("about to write to %p\n", (void *)p);
    fflush(stdout);
    *p = 42;                     // the MMU's check fails here
    printf("never printed\n");
    return 0;
}`;

const SEGMENT = String.raw`#include <stdio.h>
#include <stdint.h>

// Toy machine: 14-bit virtual addresses (16 KB). The top 2 bits pick the segment.
#define SEG_SHIFT 12
#define OFF_MASK  0xFFF                  // low 12 bits = offset inside the segment
#define SEG_MAX   0x1000                 // so a segment is at most 4 KB

typedef struct { const char *name; uint32_t base, size; int grows_down; } segment;

segment A[4] = {                         // process A's segment table
    {"code",  0x8000, 0x800, 0},         // 00
    {"heap",  0xA000, 0xC00, 0},         // 01
    {"none",  0,      0,     0},         // 10 (unused)
    {"stack", 0x6000, 0x800, 1},         // 11: base is the TOP, grows down
};

void translate(uint32_t va) {
    segment *s = &A[va >> SEG_SHIFT];    // which segment?
    uint32_t off = va & OFF_MASK;        // how far into it?
    if (!s->grows_down) {
        if (off >= s->size) {            // bounds check
            printf("VA 0x%04X: %s offset 0x%03X >= size 0x%03X -> SEGFAULT\n", va, s->name, off, s->size);
            return;
        }
        printf("VA 0x%04X: %-5s offset  0x%03X -> PA 0x%04X\n", va, s->name, off, s->base + off);
    } else {
        int back = SEG_MAX - off;        // distance below the top: 0x1000 - 0xC00 = 0x400
        if (back > (int)s->size) {
            printf("VA 0x%04X: %s needs 0x%03X > size 0x%03X -> SEGFAULT\n", va, s->name, back, s->size);
            return;
        }
        printf("VA 0x%04X: %-5s offset -0x%03X -> PA 0x%04X\n", va, s->name, back, s->base - back);
    }
}

int main(void) {
    translate(0x0100);                   // code
    translate(0x1000);                   // heap: where counter lives
    translate(0x3C00);                   // stack
    translate(0x1F00);                   // past the end of the heap
    return 0;
}`;

const SLACK = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <malloc/malloc.h>       // macOS; on Linux: <malloc.h> and malloc_usable_size

int main(void) {
    size_t asks[] = {1, 13, 17, 100, 1000};
    for (int i = 0; i < 5; i++) {
        void *p = malloc(asks[i]);
        size_t got = malloc_size(p);
        printf("malloc(%4zu) -> block of %4zu bytes, %3zu wasted\n", asks[i], got, got - asks[i]);
        free(p);
    }
    return 0;
}`;

const SEG_HEAD = ["segment", "top bits", "base", "size", "grows"];
const SEG_A = [
  ["code", "00", "0x8000", "0x800 (2 KB)", "up"],
  ["heap", "01", "0xA000", "0xC00 (3 KB)", "up"],
  ["(unused)", "10", "—", "0", "—"],
  ["stack", "11", "0x6000 (top)", "0x800 (2 KB)", "down"],
];

function bbRegs(running: string, base: string, va: string, check: string, pa: string) {
  return [
    ["running", running],
    ["base", base],
    ["bounds", "0x4000 (16 KB)"],
    ["VA asked for", va],
    ["check VA < bounds", check],
    ["PA", pa],
  ];
}

function AddressSpacesBody() {
  return (
    <>
      <Scenario
        title="Two copies of one program, one address"
        cast={[
          ["counter", "a tiny C program; its global variable counter (= 7) sits at virtual address 0x1000 on our toy machine"],
          ["Process A", "the first copy: it sets counter = 100"],
          ["Process B", "a second copy running at the same time: it sets counter = 200"],
          ["MMU", "memory-management unit: hardware inside the CPU that translates every address a program uses"],
          ["OS", "decides where each process really lives in RAM and reloads the MMU on every context switch"],
          ["toy machine", "each address space is 16 KB (0x0000–0x3FFF); physical RAM is 64 KB (0x0000–0xFFFF)"],
        ]}
      >
        <p>
          You start the same program twice. Both copies print the <em>same</em> address for <code>counter</code>, yet one copy
          sees 100 and the other sees 200. If that address were a real place in RAM, the second write would overwrite the
          first. This lesson explains the trick behind it: every address a program sees is <strong>virtual</strong>, and
          hardware translates it to a <strong>physical</strong> address, separately for each process. We build the
          translation up in two steps, <em>base and bounds</em> and then <em>segmentation</em>, always with A, B and address
          0x1000.
        </p>
      </Scenario>

      <h2>Proof first: same address, different values</h2>
      <p>
        <code>fork()</code> (from <a href="#/os/fork-exec">OS-3</a>) makes a second copy of a running process; in fork1.c
        the two copies' <code>requests</code> already went separate ways (101 vs 100). This time each copy writes its own value
        into <code>counter</code> and also prints <em>where</em> <code>counter</code> lives.
      </p>
      <Code
        id="two"
        file="twocopies.c"
        code={TWOCOPIES}
        output={`child : &counter = 0x10409c000  counter = 200
parent: &counter = 0x10409c000  counter = 100
--- second run ---
child : &counter = 0x100510000  counter = 200
parent: &counter = 0x100510000  counter = 100`}
        note="Real run on macOS (Apple Silicon), twice. The address moves between runs (ASLR places the program at a random spot each time), but inside one run both copies print the same address with different values."
      />
      <p>
        Same virtual address, two different values. Each process has its own <strong>address space</strong>: a private
        range of addresses, 0 up to some maximum, that the hardware maps onto physical RAM differently for each process.
      </p>

      <h2>Why bother with virtual memory?</h2>
      <Points>
        <li>
          <strong>Isolation (protection).</strong> A cannot read or overwrite B's memory or the kernel's. A bug, or an
          attacker, inside one process cannot reach into another.
        </li>
        <li>
          <strong>The illusion of a big, private memory.</strong> Every program believes it owns one clean, contiguous range
          of addresses starting at 0. In reality RAM is shared by many processes, is chopped into pieces, and may be
          smaller than all of them together.
        </li>
        <li>
          <strong>Ease.</strong> The compiler and linker can put <code>main</code> and the globals at the same addresses in
          every program; nobody needs to know where in RAM it will land. It also makes later tricks possible: loading
          pages only when they are used, swapping to disk, sharing library code.
        </li>
      </Points>
      <Callout kind="analogy" title="Analogy: flat numbers in two buildings">
        <p>
          "Flat 101" exists in building A and in building B. A resident only ever says "flat 101". The postman (the MMU)
          knows which building the letter comes from and turns "flat 101" into the real door. Two residents can both live in
          flat 101 without ever meeting.
        </p>
      </Callout>

      <h2>What lives in an address space</h2>
      <p>From low addresses to high, a process's address space holds:</p>
      <Points>
        <li><strong>Code</strong> (also called <em>text</em>): the machine instructions. Read-only.</li>
        <li><strong>Data</strong>: global and static variables such as <code>counter</code>. Initialised ones (<code>counter = 7</code>) go in <em>data</em>, zero ones in <em>bss</em>; <a href="#/os/c-memory">C and memory</a> covers text, data and bss in detail.</li>
        <li><strong>Heap</strong>: memory from <code>malloc</code>. It grows <em>up</em>, towards higher addresses.</li>
        <li>A big <strong>free gap</strong>.</li>
        <li><strong>Stack</strong>: local variables and function calls. It grows <em>down</em>, towards the heap.</li>
      </Points>
      <Code
        id="layout"
        file="layout2.c"
        code={LAYOUT}
        output={`code  (main)    : 0x100d644f8
data  (counter) : 0x100d6c000
heap  (box)     : 0x1014811a0
stack (local)   : 0x16f09a758
--- second run ---
code  (main)    : 0x1007b44f8
data  (counter) : 0x1007bc000
heap  (box)     : 0x100fd91a0
stack (local)   : 0x16f64a758`}
        note="Real macOS run. Every address changes between runs (ASLR), but the order code < data < heap < stack never does."
      />
      <p>
        Real addresses are 64-bit and hard to read, so from here on we use a <strong>toy machine</strong>: each address
        space is 16 KB (0x0000–0x3FFF) and RAM is 64 KB. In the toy, A's code starts at 0x0000 and the stack ends at 0x3FFF.
        Our toy machine has no separate data segment: globals and heap share segment 01, so <code>counter</code> sits at{" "}
        <strong>0x1000</strong>, the start of that region.
      </p>

      <h2>Base and bounds: the first translation hardware</h2>
      <p>
        The simplest MMU has two registers. <strong>base</strong> holds where the process's 16 KB slot starts in physical
        memory. <strong>bounds</strong> (also called <em>limit</em>) holds the size of the address space. On every memory
        access the MMU does two things: check, then add. If the check fails, the MMU raises an <strong>exception</strong>{" "}
        (in the terms of <a href="#/os/what-is-os">What an OS does</a>: synchronous, caused by the current instruction)
        and the kernel takes over. OSTEP, and this course's code comments, loosely say the MMU "traps".
      </p>
      <p>
        This is <strong>dynamic relocation</strong>: the address is moved to its real place at run time, on every access,
        by hardware. The older alternative, <strong>static relocation</strong>, had the loader rewrite every address in the
        program once, when copying it into RAM. That needs no hardware, but it gives no protection (the program can still
        form any address it likes) and the program can't be moved once it is running.
      </p>
      <Stepper code="mmu" after={<Code id="mmu" file="MMU (pseudo-code)" lang="c" code={MMU_BB} />}>
        <Step line={3} caption={<>A is running. When the OS switched to A it loaded A's values into the MMU: base 0x8000, bounds 0x4000. A's code reads <code>counter</code> at VA 0x1000.</>}>
          <Rows title="MMU registers" head={["", "value"]} rows={bbRegs("A", "0x8000", "0x1000", "—", "—")} hl={[4]} />
        </Step>
        <Step line="4" caption={<><b>Check:</b> 0x1000 &lt; 0x4000, so the address is inside A's 16 KB. No trap.</>}>
          <Rows title="MMU registers" head={["", "value"]} rows={bbRegs("A", "0x8000", "0x1000", "0x1000 < 0x4000 ✓", "—")} hl={[5]} />
        </Step>
        <Step line={6} caption={<><b>Add:</b> PA = 0x1000 + 0x8000 = <b>0x9000</b>. RAM at 0x9000 holds A's counter (100).</>}>
          <Rows title="MMU registers" head={["", "value"]} rows={bbRegs("A", "0x8000", "0x1000", "0x1000 < 0x4000 ✓", "0x9000")} hl={[6]} />
        </Step>
        <Step line={3} caption={<>Timer interrupt. The OS saves A's base and bounds in A's process control block (PCB) and loads B's: base <b>0xC000</b>. B reads the same VA 0x1000.</>}>
          <Rows title="MMU registers" head={["", "value"]} rows={bbRegs("B", "0xC000", "0x1000", "—", "—")} hl={[1, 2]} />
        </Step>
        <Step line="4,6" caption={<>Same check passes; PA = 0x1000 + 0xC000 = <b>0xD000</b>. B's counter (200) lives there. Same VA, different PA: that is the whole trick.</>}>
          <Rows title="MMU registers" head={["", "value"]} rows={bbRegs("B", "0xC000", "0x1000", "0x1000 < 0x4000 ✓", "0xD000")} hl={[6]} />
        </Step>
        <Step line="4-5" caption={<>Back on A, a buggy pointer reads VA 0x4400. 0x4400 ≥ 0x4000: the MMU raises an exception, the CPU jumps into the OS, and the OS kills A with a segmentation fault. B is untouched.</>}>
          <Rows title="MMU registers" head={["", "value"]} rows={bbRegs("A", "0x8000", "0x4400", "0x4400 ≥ 0x4000 ✗ trap", "none")} hl={[5]} />
        </Step>
      </Stepper>
      <Figure caption={<>Where A and B really live under base and bounds. Both use VA 0x1000 for <code>counter</code>; A's lands at 0x9000, B's at 0xD000. Each slot is the full 16 KB, gap included.</>}>
        <Svg w={680} h={330} label="Two 16 KB address spaces mapped into 64 KB of physical memory by base and bounds">
          <T x={95} y={18} kind="t">Process A (virtual)</T>
          <T x={340} y={18} kind="t">Physical RAM (64 KB)</T>
          <T x={585} y={18} kind="t">Process B (virtual)</T>
          <Box x={20} y={30} w={150} h={44} tone="blue" title="code" sub={["0x0000"]} />
          <Box x={20} y={78} w={150} h={44} tone="green" title="data + heap" sub={["0x1000: counter"]} />
          <Box x={20} y={126} w={150} h={96} dashed title="free gap" sub={["reserved, unused"]} />
          <Box x={20} y={226} w={150} h={44} tone="amber" title="stack" sub={["ends at 0x3FFF"]} />
          <Box x={255} y={30} w={170} h={56} title="OS kernel" sub={["0x0000–0x3FFF"]} />
          <Box x={255} y={90} w={170} h={56} dashed title="free" sub={["0x4000–0x7FFF"]} />
          <Box x={255} y={150} w={170} h={56} tone="accent" title="A's slot" sub={["0x8000–0xBFFF"]} />
          <Box x={255} y={210} w={170} h={56} tone="accent" title="B's slot" sub={["0xC000–0xFFFF"]} />
          <Box x={510} y={30} w={150} h={44} tone="blue" title="code" sub={["0x0000"]} />
          <Box x={510} y={78} w={150} h={44} tone="green" title="data + heap" sub={["0x1000: counter"]} />
          <Box x={510} y={126} w={150} h={96} dashed title="free gap" sub={["reserved, unused"]} />
          <Box x={510} y={226} w={150} h={44} tone="amber" title="stack" sub={["ends at 0x3FFF"]} />
          <Arrow from={[170, 100]} to={[255, 178]} tone="accent" head="accent" />
          <Arrow from={[510, 100]} to={[425, 238]} tone="accent" head="accent" />
          <T x={95} y={292} kind="sm">16 KB: 0x0000–0x3FFF</T>
          <T x={585} y={292} kind="sm">16 KB: 0x0000–0x3FFF</T>
          <T x={340} y={296} kind="a">A: 0x1000 + 0x8000 = 0x9000</T>
          <T x={340} y={318} kind="a">B: 0x1000 + 0xC000 = 0xD000</T>
        </Svg>
      </Figure>
      <Flow
        caption={<>The OS's part: on every context switch it swaps the MMU's registers. Only kernel mode may write base and bounds; if A could, it would just point its base at B.</>}
        chart={`sequenceDiagram
  participant A as Process A
  participant OS
  participant MMU
  participant B as Process B
  A->>MMU: load VA 0x1000
  MMU-->>A: PA 0x9000 (base 0x8000)
  Note over OS: timer interrupt
  OS->>OS: save A base and bounds in A's PCB
  OS->>MMU: base = 0xC000, bounds = 0x4000
  B->>MMU: load VA 0x1000
  MMU-->>B: PA 0xD000 (base 0xC000)`}
      />
      <Callout kind="trap" title="Trap: bounds is a size, not the last address">
        <p>
          With bounds 0x4000 the legal VAs are 0x0000 to <strong>0x3FFF</strong>. VA 0x4000 itself is out. Some books store
          the bounds as a physical end address (base + size) and check after adding; the answer is the same.
        </p>
      </Callout>
      <p>
        A real Mac uses page tables (next lesson), not base and bounds, but the effect of touching an address you don't own is
        exactly the same: trap, then the OS kills you.
      </p>
      <Code
        id="oob"
        file="outofbounds.c"
        code={OUTOFBOUNDS}
        output={`about to write to 0x10
exit status 139`}
        note={<>Run as <code>./outofbounds; echo "exit status $?"</code> on macOS. 139 = 128 + 11: the process was killed by signal 11, <code>SIGSEGV</code>. An interactive shell also prints "segmentation fault".</>}
      />
      <p>
        <strong>Why base and bounds is not enough.</strong> A really uses 2 KB of code, 3 KB of heap and 2 KB of stack: 7 KB.
        But its slot is the whole 16 KB, so the 9 KB gap sits in RAM doing nothing. The address space must also fit in RAM
        in one piece, and A and B cannot share their identical code.
      </p>

      <h2>Segmentation: one base and bounds per segment</h2>
      <p>
        Fix: give each logical piece, each <strong>segment</strong>, its own base and size, and place them in RAM
        independently. The hardware needs to know which segment an address belongs to, so it uses the{" "}
        <strong>top 2 bits</strong> of the 14-bit VA: <code>00</code> code, <code>01</code> heap, <code>11</code> stack
        (<code>10</code> unused). The low 12 bits are the <strong>offset</strong> inside the segment, so a segment can be up
        to 4 KB.
      </p>
      <Compare>
        <Side title="A's segment table">
          <Rows head={SEG_HEAD} rows={SEG_A} />
        </Side>
        <Side title="B's segment table">
          <Rows
            head={SEG_HEAD}
            rows={[
              ["code", "00", "0xC000", "0x800 (2 KB)", "up"],
              ["heap", "01", "0xE000", "0xC00 (3 KB)", "up"],
              ["(unused)", "10", "—", "0", "—"],
              ["stack", "11", "0x5000 (top)", "0x800 (2 KB)", "down"],
            ]}
            note="Same program, different bases. B's counter (VA 0x1000) lands at 0xE000."
          />
        </Side>
      </Compare>
      <p>
        The stack is special: it grows <em>down</em>. Its base is the <strong>top</strong> of its region, and an address at
        offset <code>off</code> sits <code>4 KB − off</code> bytes below that top. The check becomes "that distance ≤ size".
        Step through four of A's addresses:
      </p>
      <Stepper code="seg" after={<Code id="seg" file="segment.c" code={SEGMENT} output={`VA 0x0100: code  offset  0x100 -> PA 0x8100
VA 0x1000: heap  offset  0x000 -> PA 0xA000
VA 0x3C00: stack offset -0x400 -> PA 0x5C00
VA 0x1F00: heap offset 0xF00 >= size 0xC00 -> SEGFAULT`} note="Real run. The four addresses are the four steps above." />}>
        <Step line="38,19-20" caption={<>VA <b>0x0100</b> = <code>00</code> 0001 0000 0000 in binary. Top bits 00 → <b>code</b>; offset = 0x100.</>}>
          <Rows title="A's segment table" head={SEG_HEAD} rows={SEG_A} hl={[1]} />
        </Step>
        <Step line="22,26" caption={<>Check 0x100 &lt; size 0x800 ✓. PA = base + offset = 0x8000 + 0x100 = <b>0x8100</b>.</>}>
          <Rows title="A's segment table" head={SEG_HEAD} rows={SEG_A} hl={[1]} />
        </Step>
        <Step line="39,26" caption={<>VA <b>0x1000</b> (counter) = <code>01</code> 0000 0000 0000. Heap, offset 0. PA = 0xA000 + 0 = <b>0xA000</b>. For B the same VA gives 0xE000.</>}>
          <Rows title="A's segment table" head={SEG_HEAD} rows={SEG_A} hl={[2]} />
        </Step>
        <Step line="40,28" caption={<>VA <b>0x3C00</b> = <code>11</code> 1100 0000 0000. Stack, offset 0xC00. It grows down, so it sits 0x1000 − 0xC00 = <b>0x400</b> bytes below the top. 0x400 ≤ size 0x800 ✓.</>}>
          <Rows title="A's segment table" head={SEG_HEAD} rows={SEG_A} hl={[4]} />
        </Step>
        <Step line={33} caption={<>PA = top − distance = 0x6000 − 0x400 = <b>0x5C00</b>. A's stack occupies physical 0x5800–0x5FFF.</>}>
          <Rows title="A's segment table" head={SEG_HEAD} rows={SEG_A} hl={[4]} />
        </Step>
        <Step line="41,22-23" caption={<>VA <b>0x1F00</b> = <code>01</code> 1111 0000 0000: heap, offset 0xF00 = 3840. The heap is only 0xC00 = 3072 bytes: 3840 ≥ 3072, so the MMU traps. This is where the name <em>segmentation fault</em> comes from.</>}>
          <Rows title="A's segment table" head={SEG_HEAD} rows={SEG_A} hl={[2]} />
        </Step>
      </Stepper>
      <Points>
        <li>Only the 7 KB A really uses takes RAM, not 16 KB. Huge, mostly-empty (<em>sparse</em>) address spaces become cheap.</li>
        <li>Each segment gets <strong>protection bits</strong> (read / write / execute). A read-execute code segment can be shared: A and B point their code base at the same physical copy.</li>
        <li>On a context switch the OS now saves and restores the whole segment table, not just two registers.</li>
      </Points>
      <Deep title="Segmentation today (optional)">
        <p>
          x86-64 still has segment registers, but sets their base to 0 for code and data (a "flat" model); only FS and GS are
          used, to point at thread-local storage. Every modern OS uses <strong>paging</strong> (next lesson) instead. The
          error name survived: a page-table violation is still reported as <code>SIGSEGV</code>, "segmentation fault".
        </p>
      </Deep>

      <h2>Fragmentation: internal vs external</h2>
      <Compare>
        <Side title="Internal fragmentation">
          <p>
            Waste <strong>inside</strong> an allocated block: you were given more than you asked for. Base and bounds wastes
            A's 9 KB gap. <code>malloc</code> rounds every request up to a size class:
          </p>
          <Code
            id="slack"
            file="slack.c"
            code={SLACK}
            output={`malloc(   1) -> block of   16 bytes,  15 wasted
malloc(  13) -> block of   16 bytes,   3 wasted
malloc(  17) -> block of   32 bytes,  15 wasted
malloc( 100) -> block of  112 bytes,  12 wasted
malloc(1000) -> block of 1024 bytes,  24 wasted`}
            note="Real macOS run: its allocator hands out multiples of 16 bytes for small requests. glibc on Linux has similar classes."
          />
        </Side>
        <Side title="External fragmentation">
          <p>
            Waste <strong>between</strong> blocks: enough free memory in total, but split into holes that are each too small.
            Segments have different sizes, so as they come and go, RAM turns into a patchwork of odd-sized holes.
          </p>
          <p>
            Example below: 57 KB free in total, yet a 25 KB request fails because the biggest hole is 20 KB.
          </p>
          <p>
            <strong>Compaction</strong> (sliding segments together and updating their bases) fixes it but stops the world to copy
            memory. Paging avoids the problem by making every piece the same size.
          </p>
        </Side>
      </Compare>

      <h2>Managing free space: first, best and worst fit</h2>
      <p>
        Both the OS (placing segments in RAM) and <code>malloc</code> (placing blocks in the heap) keep a{" "}
        <strong>free list</strong> of holes. On a request they choose a hole, <strong>split</strong> it (hand out the front,
        keep the rest on the list), and on <code>free</code> they <strong>coalesce</strong> a block with free neighbours into
        one bigger hole. Suppose the free list holds four holes and a 12 KB request arrives, then a 25 KB one:
      </p>
      <Flow
        caption={<>The free list before the requests, in address order.</>}
        chart={`flowchart LR
  H["head"] --> F1["hole 1<br/>20 KB"] --> F2["hole 2<br/>4 KB"] --> F3["hole 3<br/>30 KB"] --> F4["hole 4<br/>15 KB"] --> N["NULL"]`}
      />
      <Table
        head={["Policy", "12 KB goes into", "Holes after", "Then 25 KB?"]}
        rows={[
          ["First fit: first hole big enough", "hole 1 (20 KB)", "8, 4, 30, 15", "fits in 30 KB ✓"],
          ["Best fit: smallest hole that fits", "hole 4 (15 KB)", "20, 4, 30, 3", "fits in 30 KB ✓"],
          ["Worst fit: largest hole", "hole 3 (30 KB)", "20, 4, 18, 15", "no hole ≥ 25 KB ✗"],
        ]}
      />
      <Points>
        <li><strong>First fit</strong>: fast (stops early), but small splinters pile up at the front of the list.</li>
        <li><strong>Best fit</strong>: smallest leftover, but scans the whole list and leaves tiny useless slivers (the 3 KB hole).</li>
        <li><strong>Worst fit</strong>: tries to keep leftovers usable, but eats the big holes. Here it fails the 25 KB request with 57 KB free.</li>
        <li>No policy wins on every workload; simulations usually show first and best fit beating worst fit.</li>
      </Points>
      <Deep title="How real allocators do it (optional)">
        <p>
          Real <code>malloc</code>s (glibc's ptmalloc, jemalloc, macOS's allocator) keep <strong>segregated lists</strong>: one
          list per size class (16, 32, 48, … bytes), so most requests are a quick pop. That rounding is exactly the internal
          fragmentation <code>slack.c</code> showed. The Linux kernel hands out physical pages with a <strong>buddy
          allocator</strong> (blocks of 2<sup>k</sup> pages that split in halves and merge back with their "buddy").
        </p>
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Who wins the write?" tag="address space" q="In twocopies.c, the child writes 200 to counter at the same address where the parent wrote 100. What does the parent print?">
        <p>
          <code>counter = 100</code>. The two processes have separate address spaces, so the same virtual address maps to
          different physical memory. The child's write never reaches the parent.
        </p>
      </Trap>
      <Trap n={2} title="The edge of the slot" tag="base and bounds" q="Base 0x8000, bounds 0x4000. Translate VA 0x3FFF and VA 0x4000.">
        <p>
          0x3FFF &lt; 0x4000 → PA 0xBFFF, the last byte of A's slot. 0x4000 is not &lt; 0x4000 → trap. Bounds is a size, so
          the last legal VA is bounds − 1.
        </p>
      </Trap>
      <Trap n={3} title="Two stack addresses" tag="segmentation" q="With A's segment table, translate VA 0x3800 and VA 0x37FF.">
        <p>
          0x3800: segment 11 (stack), offset 0x800, distance below top = 0x1000 − 0x800 = 0x800 ≤ 0x800 ✓ → PA 0x6000 − 0x800 ={" "}
          <strong>0x5800</strong>, the lowest byte of the stack. 0x37FF: offset 0x7FF, distance 0x801 &gt; 0x800 →{" "}
          <strong>segfault</strong>. One byte apart, one valid and one not.
        </p>
      </Trap>
      <Trap n={4} title="17 bytes" tag="fragmentation" q="On this Mac, how many bytes does malloc(17) really reserve, and what kind of fragmentation is the rest?">
        <p>
          32 bytes (from <code>slack.c</code>): 15 bytes of <strong>internal</strong> fragmentation, wasted inside a block you
          own.
        </p>
      </Trap>

      <h2>Your turn: work these on paper</h2>
      <p>Fresh numbers, not the lesson's. Try each one fully before you open the solution.</p>
      <Exercise
        title="Base and bounds"
        hint={<>Check first (VA &lt; bounds?), add only if the check passes. Bounds is a size.</>}
        solution={
          <Rows
            head={["VA", "check VA < 0x1200", "PA"]}
            rows={[
              ["0x0450", "✓", "0x3000 + 0x0450 = 0x3450"],
              ["0x11FF", "✓", "0x41FF (the last byte of C's slot)"],
              ["0x1200", "✗ (equal is out)", "trap"],
              ["0x2000", "✗", "trap"],
            ]}
          />
        }
      >
        <p>Process C runs with base = 0x3000 and bounds = 0x1200. Translate VA 0x0450, 0x11FF, 0x1200 and 0x2000, or say "trap".</p>
      </Exercise>
      <Exercise
        title="Segmentation with a new table"
        hint={<>Write each VA in binary: the top 2 of the 14 bits pick the segment, the low 12 bits are the offset. For the stack, distance below the top = 0x1000 − offset.</>}
        solution={
          <Rows
            head={["VA", "segment, offset", "check", "PA"]}
            rows={[
              ["0x0123", "00 code, 0x123", "0x123 < 0x600 ✓", "0x2000 + 0x123 = 0x2123"],
              ["0x1880", "01 heap, 0x880", "0x880 < 0x900 ✓", "0x7880"],
              ["0x1950", "01 heap, 0x950", "0x950 ≥ 0x900 ✗", "segfault"],
              ["0x3D00", "11 stack, 0xD00", "distance 0x300 ≤ 0x400 ✓", "0x9000 − 0x300 = 0x8D00"],
              ["0x3B00", "11 stack, 0xB00", "distance 0x500 > 0x400 ✗", "segfault"],
            ]}
          />
        }
      >
        <p>Same toy machine (14-bit VA, top 2 bits = segment). Process C's segment table:</p>
        <Rows
          head={SEG_HEAD}
          rows={[
            ["code", "00", "0x2000", "0x600", "up"],
            ["heap", "01", "0x7000", "0x900", "up"],
            ["(unused)", "10", "—", "0", "—"],
            ["stack", "11", "0x9000 (top)", "0x400", "down"],
          ]}
        />
        <p>Translate 0x0123, 0x1880, 0x1950, 0x3D00 and 0x3B00, or say "segfault".</p>
      </Exercise>
      <Exercise
        title="First, best and worst fit"
        hint={<>Keep the list in address order. After each request, shrink the hole you used; a hole that hits 0 disappears.</>}
        solution={
          <>
            <Rows
              head={["Policy", "12 KB", "10 KB", "9 KB", "holes left", "then 16 KB?"]}
              rows={[
                ["First fit", "20 → 8 left", "10 → 0", "18 → 9 left", "4, 8, 9, 7, 9, 12, 15", "✗ largest is 15"],
                ["Best fit", "12 → 0", "10 → 0", "9 → 0", "4, 20, 18, 7, 15", "✓ goes into 18"],
                ["Worst fit", "20 → 8 left", "18 → 8 left", "15 → 6 left", "10, 4, 8, 8, 7, 9, 12, 6", "✗ largest is 12"],
              ]}
            />
            <p>Here best fit wins because every request happened to match a hole exactly; on another list it can lose. That is the point: no policy wins on every workload.</p>
          </>
        }
      >
        <p>
          Free holes in address order: 10, 4, 20, 18, 7, 9, 12, 15 KB. Requests arrive in this order: 12 KB, 10 KB, 9 KB, then
          16 KB. For first fit, best fit and worst fit, say which hole each request takes and whether the 16 KB request succeeds.
        </p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="Why do we need virtual memory?">
        <p><strong>Definition.</strong> Virtual memory gives every process its own private address space that hardware translates to physical memory.</p>
        <p><strong>Mechanism.</strong> The MMU translates every address using per-process state (base and bounds, a segment table, or a page table) that only the kernel can change; the OS swaps that state on each context switch.</p>
        <p><strong>Trade-off.</strong> A translation on every access (made cheap by the TLB) plus memory for the mapping tables and more kernel work, in exchange for isolation, simple fixed addresses for the linker, lazy allocation, swapping and sharing.</p>
        <p><strong>Real system.</strong> Two copies of our program print the same <code>&amp;counter</code> with different values. Chrome runs each site in its own process, so a compromised tab cannot read another tab's memory.</p>
      </QA>
      <QA level="basic" q="With base 0x8000 and bounds 16 KB, translate VA 0x1000. What exactly does the MMU do?">
        <p><strong>Definition.</strong> Base and bounds is dynamic relocation (translation at run time, by hardware, on every access) with one pair of registers per CPU; static relocation by the loader rewrote addresses once and gave no protection.</p>
        <p><strong>Mechanism.</strong> On every fetch, load and store: if VA ≥ bounds, raise an exception; otherwise PA = VA + base. 0x1000 &lt; 0x4000, so PA = 0x9000.</p>
        <p><strong>Trade-off.</strong> Very fast and simple, but the whole address space, gap included, must sit in RAM in one piece; no sharing; no growth.</p>
        <p><strong>Real system.</strong> Early time-sharing machines worked this way; today the same check-then-translate idea runs per page.</p>
      </QA>
      <QA level="basic" q="Internal vs external fragmentation?">
        <p><strong>Definition.</strong> Internal: wasted space inside an allocated unit. External: free space split into holes too small to use.</p>
        <p><strong>Mechanism.</strong> Internal comes from rounding up (malloc size classes, fixed slots, the last partial page). External comes from variable-size allocations coming and going (segments, malloc blocks).</p>
        <p><strong>Trade-off.</strong> Fixed-size units (pages) remove external fragmentation but bring internal fragmentation of up to one unit; compaction removes external fragmentation but costs a big copy.</p>
        <p><strong>Real system.</strong> <code>malloc(17)</code> reserves 32 bytes on macOS (internal); worst fit leaving 57 KB free but no 25 KB hole (external).</p>
      </QA>
      <QA level="mid" q="How does segmentation handle a stack that grows downward? Translate VA 0x3C00 for A.">
        <p><strong>Definition.</strong> Each segment has a "grows positive?" bit; for the stack it is off, and its base is the top of its region.</p>
        <p><strong>Mechanism.</strong> Top bits 11 select the stack; offset 0xC00; distance below the top = max segment size − offset = 0x1000 − 0xC00 = 0x400; check 0x400 ≤ size 0x800; PA = 0x6000 − 0x400 = 0x5C00.</p>
        <p><strong>Trade-off.</strong> One more bit and a subtraction in hardware, in exchange for letting heap and stack grow towards each other in the virtual space.</p>
        <p><strong>Real system.</strong> Paging made this unnecessary; Linux simply maps more stack pages below the current lowest one when a fault lands just under it.</p>
      </QA>
      <QA level="mid" q="Segmentation vs paging?">
        <p><strong>Definition.</strong> Segmentation splits memory into a few variable-size logical pieces; paging splits it into many fixed-size pages.</p>
        <p><strong>Mechanism.</strong> Segmentation: segment number + offset, one base/size per segment. Paging: page number + offset, a page table entry per page (next lesson).</p>
        <p><strong>Trade-off.</strong> Segments are few and match the program's structure, but cause external fragmentation and are awkward for sparse heaps. Pages have no external fragmentation and make swapping one page at a time easy, at the cost of large page tables and a little internal fragmentation.</p>
        <p><strong>Real system.</strong> All mainstream OSes (Linux, Windows, macOS) use paging; x86-64 keeps segments only in a vestigial flat form.</p>
      </QA>
      <QA level="mid" q="First fit, best fit or worst fit: which is best?">
        <p><strong>Definition.</strong> Rules for choosing a free hole: first that fits, smallest that fits, largest.</p>
        <p><strong>Mechanism.</strong> For holes 20, 4, 30, 15 KB and a 12 KB request they pick 20, 15 and 30 KB; a following 25 KB request then fails only under worst fit.</p>
        <p><strong>Trade-off.</strong> First fit is fastest; best fit wastes least per request but leaves slivers and searches everything; worst fit tends to destroy big holes. None is best for every workload.</p>
        <p><strong>Real system.</strong> Production allocators avoid the search entirely with per-size-class lists, and the kernel uses a buddy allocator.</p>
      </QA>

      <Callout kind="do" title="Optional extras: reading, lectures and simulators (after the exercises above)">
        <p>
          <strong>Read</strong> OSTEP ch 13 (Address Spaces), 14 (Memory API, skim), 15 (Address Translation), 16
          (Segmentation), 17 (Free-Space Management). <strong>Watch (optional, pick one):</strong> the first lectures of
          Mythili Vutukuru's memory block (L7–11 cover all of OS-4), or the Gate Smashers OS videos titled on contiguous
          allocation, fixed and variable partitioning, first/best/worst fit and internal/external fragmentation (Hindi).
        </p>
        <p>
          <strong>relocation.py</strong> (ch 15). Run <code>python3 relocation.py -s 1</code>, then <code>-s 2</code> and{" "}
          <code>-s 3</code>. For each VA decide in or out of bounds (VA &lt; limit) and compute PA = VA + base by hand, then
          add <code>-c</code> to check. Two questions with fixed answers: with <code>-s 0 -n 10</code>, which <code>-l</code>{" "}
          keeps every address in bounds? (One more than the largest VA in the trace; <code>-l 1024</code>, the whole 1 KB
          address space, always works.) With <code>-s 1 -n 10 -l 100</code>, what is the largest base that still fits in the default
          16 KB of physical memory? (16384 − 100 = <strong>16284</strong>.)
        </p>
      </Callout>
      <Deep title="segmentation.py: a worked run (optional)">
      <Code id="segpy" file="Terminal" code={`python3 segmentation.py -a 128 -p 512 -b 0 -l 20 -B 512 -L 20 -A 0,19,20,107,108,127`} />
      <Rows
        title="segmentation.py: answers worked by hand (check with -c)"
        head={["VA", "top bit → segment", "valid?", "PA"]}
        rows={[
          [0, "0 → seg 0 (grows up)", "0 < 20 ✓", 0],
          [19, "0 → seg 0", "19 < 20 ✓", 19],
          [20, "0 → seg 0", "20 ≥ 20 ✗ violation", "—"],
          [107, "1 → seg 1 (grows down)", "128 − 107 = 21 > 20 ✗", "—"],
          [108, "1 → seg 1", "128 − 108 = 20 ≤ 20 ✓", "512 − 20 = 492"],
          [127, "1 → seg 1", "1 ≤ 20 ✓", "511"],
        ]}
        hl={[2, 5]}
        note="The 7-bit address space (128 bytes) uses its top bit (64) to pick the segment. Highest legal VA in seg 0: 19; lowest in seg 1: 108. Also try malloc.py (ch 17): python3 malloc.py -n 10 -H 0 -p BEST -s 0, then -p WORST and -p FIRST; predict the free list after each step, then check with -c."
      />
      </Deep>

      <Recap
        items={[
          <>Every address a program uses is virtual; the MMU translates it per process. Same VA in A and B → different PA.</>,
          <>Address space layout: code, data, heap (grows up), gap, stack (grows down).</>,
          <>Base and bounds: if VA ≥ bounds trap, else PA = VA + base. The OS reloads both on every context switch.</>,
          <>Segmentation: top bits pick a segment, each with its own base, size, direction and protection. Stack: PA = top − (max − offset).</>,
          <>Internal fragmentation = waste inside a block; external = holes between blocks. Paging removes external.</>,
          <>First fit is fast, best fit leaves slivers, worst fit eats big holes.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain, with twocopies.c, why two processes can use the same virtual address for different data.</>,
          <>You can draw a process's address space (code, data, heap, stack) and say which way heap and stack grow.</>,
          <>Given base, bounds and a VA, you translate it or say "trap", including the edge case VA = bounds.</>,
          <>Given A's segment table, you translate 0x0100, 0x1000, 0x3C00 and 0x1F00 by hand (0x8100, 0xA000, 0x5C00, fault).</>,
          <>You can define internal vs external fragmentation with one example each and run first/best/worst fit on a free list.</>,
          <>You can translate the base-and-bounds and segmentation examples on this page by hand. Checking more cases with relocation.py and segmentation.py <code>-c</code> is optional.</>,
          <>You solved the three "Your turn" exercises (base and bounds, a new segment table, first/best/worst fit) before opening the solutions.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 2: paging and the TLB                                        */
/* ------------------------------------------------------------------ */

const TRANSLATE = String.raw`#include <stdio.h>
#include <stdint.h>

// Toy machine: 16 KB address space, 1 KB pages, 32 KB of RAM.
#define OFFSET_BITS 10                      // 1 KB = 2^10 bytes
#define PAGE_SIZE   (1u << OFFSET_BITS)

// Page tables: index = VPN, value = PFN (-1 = not mapped). 16 pages each.
int pt_A[16] = { 3, 7, -1, -1, -1, -1,  9, -1, -1, -1, -1, -1, -1, -1, -1, 30 };
int pt_B[16] = { 4, 8, -1, -1, -1, -1, 20, -1, -1, -1, -1, -1, -1, -1, -1, 31 };

void translate(const char *who, int *pt, uint32_t va) {
    uint32_t vpn    = va >> OFFSET_BITS;        // top bits: which page
    uint32_t offset = va & (PAGE_SIZE - 1);     // low 10 bits: where in the page
    int pfn = pt[vpn];
    if (pfn < 0) { printf("%s: VA 0x%04X -> VPN %u not mapped: fault\n", who, va, vpn); return; }
    uint32_t pa = ((uint32_t)pfn << OFFSET_BITS) | offset;
    printf("%s: VA 0x%04X -> VPN %2u, offset 0x%03X -> PFN %2d -> PA 0x%04X\n",
           who, va, vpn, offset, pfn, pa);
}

int main(void) {
    translate("A", pt_A, 0x1A2B);
    translate("B", pt_B, 0x1A2B);
    translate("A", pt_A, 0x0404);
    translate("A", pt_A, 0x2000);
    return 0;
}`;

const TWOLEVEL = String.raw`#include <stdio.h>
#include <stdint.h>

// 32-bit x86-style: 10 bits directory index | 10 bits table index | 12 bits offset.
int main(void) {
    uint32_t va = 0x00403A2C;
    uint32_t pdi    = va >> 22;             // top 10 bits
    uint32_t pti    = (va >> 12) & 0x3FF;   // middle 10 bits
    uint32_t offset = va & 0xFFF;           // low 12 bits
    printf("VA 0x%08X -> dir index %u, table index %u, offset 0x%03X\n", va, pdi, pti, offset);

    // Process A's tables (only the entries this walk needs).
    uint32_t dir_entry   = 0x0002A;   // PD[1]: the page table lives in frame 0x2A
    uint32_t table_entry = 0x001F5;   // that table's entry 3: data is in frame 0x1F5
    printf("PD[%u] -> page table in frame 0x%X\n", pdi, dir_entry);
    printf("PT[%u] -> data frame 0x%X\n", pti, table_entry);
    uint32_t pa = (table_entry << 12) | offset;
    printf("PA = 0x%X << 12 | 0x%03X = 0x%08X\n", table_entry, offset, pa);
    return 0;
}`;

const PAGESIZE = String.raw`#include <stdio.h>
#include <stdint.h>
#include <unistd.h>

int main(void) {
    int local = 5;
    long page = sysconf(_SC_PAGESIZE);
    uintptr_t va = (uintptr_t)&local;
    printf("page size        : %ld bytes\n", page);
    printf("&local           : 0x%lx\n", (unsigned long)va);
    printf("VPN    = va/page : 0x%lx\n", (unsigned long)(va / page));
    printf("offset = va%%page : 0x%lx\n", (unsigned long)(va % page));
    return 0;
}`;

const PT_HEAD = ["VPN", "valid", "PFN"];
const PT_A = [
  [0, 1, 3],
  [1, 1, 7],
  ["2–5", 0, "—"],
  [6, 1, 9],
  ["7–14", 0, "—"],
  [15, 1, 30],
];
const PT_B = [
  [0, 1, 4],
  [1, 1, 8],
  ["2–5", 0, "—"],
  [6, 1, 20],
  ["7–14", 0, "—"],
  [15, 1, 31],
];
const PD_ROWS = [
  [0, 0, "—", "nothing mapped in 0x00000000–0x003FFFFF"],
  [1, 1, "0x2A", "page table for 0x00400000–0x007FFFFF"],
  ["2–1022", 0, "—", "the huge gap: no page tables at all"],
  [1023, 1, "0x3B", "page table for the stack at the top"],
];
const PTP_ROWS = [
  [0, 1, "0x1F2"],
  [1, 1, "0x1F3"],
  [2, 0, "—"],
  [3, 1, "0x1F5"],
  ["4–1023", 0, "—"],
];

const VA_BITS = "01101000101011";
const PFN_BITS = "01001";

function PagingBody() {
  return (
    <>
      <Scenario
        title="The same two copies, cut into pages"
        cast={[
          ["toy machine", "16 KB address space, 1 KB pages (16 pages per process), 32 KB of RAM (32 frames). Exactly the OSTEP simulator's -P 1k -a 16k -p 32k"],
          ["Process A", "its page table maps page 6 → frame 9"],
          ["Process B", "the same program; its page table maps page 6 → frame 20"],
          ["orders", "this time the program's data is an array, int orders[256], instead of counter: exactly 1 KB, so it fills page 6 (VA 0x1800–0x1BFF) in both copies"],
          ["0x1A2B", "the virtual address both copies read: a byte inside the orders page"],
          ["TLB", "a tiny cache inside the MMU that remembers recent page → frame translations"],
          ["real machine", "32-bit x86 with 4 KB pages, for the page-table size problem and the two-level walk of VA 0x00403A2C"],
        ]}
      >
        <p>
          Segmentation still left odd-sized holes in RAM. Paging removes them by cutting <em>everything</em> into equal
          pieces: every address space into <strong>pages</strong>, all of RAM into <strong>frames</strong> of the same size.
          A and B both read VA 0x1A2B; we will translate it by hand for each, then make translation fast with the TLB.
        </p>
      </Scenario>

      <h2>Pages and frames</h2>
      <p>
        A <strong>page</strong> is a fixed-size chunk of virtual memory (1 KB on the toy machine). A <strong>frame</strong>{" "}
        (page frame) is a chunk of physical memory of the same size. Each process has a <strong>page table</strong>: an array
        whose index is the <strong>virtual page number (VPN)</strong> and whose entry holds the{" "}
        <strong>physical frame number (PFN)</strong> plus some bits. Any page can go into any free frame, so there is no
        external fragmentation: free-space management is just a list of free frames.
      </p>
      <Compare>
        <Side title="A's page table">
          <Rows head={PT_HEAD} rows={PT_A} hl={[4]} note="Pages 0–1 code, 6 heap (orders), 15 stack. The rest is the unused gap." />
        </Side>
        <Side title="B's page table">
          <Rows head={PT_HEAD} rows={PT_B} hl={[4]} note="Same shape, different frames. Page 6 → frame 20." />
        </Side>
      </Compare>

      <h2>Splitting a virtual address: VPN and offset</h2>
      <p>The split comes straight from the sizes:</p>
      <Points>
        <li>Page size 1 KB = 2<sup>10</sup> bytes → the low <strong>10 bits</strong> are the offset inside the page.</li>
        <li>Address space 16 KB = 2<sup>14</sup> → a VA has 14 bits → the top <strong>4 bits</strong> are the VPN (16 pages).</li>
        <li>RAM 32 KB = 32 frames → a PFN has 5 bits → a physical address has 15 bits.</li>
        <li>Rule: <code>PA = PFN × page_size + offset</code>, which in bits is <code>(PFN &lt;&lt; 10) | offset</code>. The offset is copied unchanged.</li>
      </Points>
      <Figure caption={<>VA 0x1A2B in binary: the top 4 bits pick the page, A's page table swaps 6 for frame 9, and the 10 offset bits come down unchanged. PA = 0x262B.</>}>
        <Svg w={680} h={250} label="Splitting VA 0x1A2B into VPN and offset and building the physical address">
          <T x={170} y={28} kind="sm">VPN 0110 = 6</T>
          <T x={380} y={28} kind="sm">offset 10 0010 1011 = 0x22B</T>
          <T x={20} y={52} kind="t" anchor="start">VA</T>
          <T x={20} y={70} kind="sm" anchor="start">0x1A2B</T>
          {VA_BITS.split("").map((b, i) => (
            <Box key={`v${i}`} x={110 + i * 30} y={36} w={30} h={32} rx={3} tone={i < 4 ? "accent" : "green"} title={b} />
          ))}
          <Box x={110} y={110} w={150} h={50} tone="amber" title="A's page table" sub={["entry 6 → PFN 9"]} />
          <Arrow from={[170, 68]} to={[185, 110]} tone="accent" head="accent" />
          <Arrow from={[185, 160]} to={[155, 190]} tone="accent" head="accent" />
          <Arrow from={[380, 68]} to={[380, 190]} dashed label="copied as is" labelAt={[440, 135]} />
          <T x={20} y={206} kind="t" anchor="start">PA</T>
          <T x={20} y={224} kind="sm" anchor="start">0x262B</T>
          {PFN_BITS.split("").map((b, i) => (
            <Box key={`p${i}`} x={80 + i * 30} y={190} w={30} h={32} rx={3} tone="amber" title={b} />
          ))}
          {VA_BITS.slice(4).split("").map((b, i) => (
            <Box key={`o${i}`} x={230 + i * 30} y={190} w={30} h={32} rx={3} tone="green" title={b} />
          ))}
          <T x={155} y={240} kind="sm">PFN 01001 = 9</T>
          <T x={380} y={240} kind="sm">same offset</T>
        </Svg>
      </Figure>
      <Stepper code="tr" after={<Code id="tr" file="translate.c" code={TRANSLATE} output={`A: VA 0x1A2B -> VPN  6, offset 0x22B -> PFN  9 -> PA 0x262B
B: VA 0x1A2B -> VPN  6, offset 0x22B -> PFN 20 -> PA 0x522B
A: VA 0x0404 -> VPN  1, offset 0x004 -> PFN  7 -> PA 0x1C04
A: VA 0x2000 -> VPN 8 not mapped: fault`} note="Real run. The shifts and masks are exactly what the MMU does in hardware." />}>
        <Step line={13} caption={<><b>VPN</b> = 0x1A2B &gt;&gt; 10. In decimal: 0x1A2B = 6699, and 6699 / 1024 = <b>6</b> remainder 555.</>}>
          <Rows title="A's page table" head={PT_HEAD} rows={PT_A} />
        </Step>
        <Step line={14} caption={<><b>Offset</b> = 0x1A2B &amp; 0x3FF (the low 10 bits) = 0x22B = <b>555</b>.</>}>
          <Rows title="A's page table" head={PT_HEAD} rows={PT_A} />
        </Step>
        <Step line={15} caption={<>Look up entry 6 in A's page table: valid, <b>PFN 9</b>.</>}>
          <Rows title="A's page table" head={PT_HEAD} rows={PT_A} hl={[4]} />
        </Step>
        <Step line={17} caption={<><b>PA</b> = 9 &lt;&lt; 10 | 0x22B = 0x2400 + 0x22B = <b>0x262B</b> (9 × 1024 + 555 = 9771).</>}>
          <Rows title="A's page table" head={PT_HEAD} rows={PT_A} hl={[4]} />
        </Step>
        <Step line={24} caption={<>B translates the same VA. Same VPN 6 and offset, but B's entry 6 says <b>PFN 20</b>: PA = 20 × 1024 + 555 = <b>0x522B</b>.</>}>
          <Rows title="B's page table" head={PT_HEAD} rows={PT_B} hl={[4]} />
        </Step>
        <Step line="26,16" caption={<>A reads VA 0x2000: VPN 8, entry invalid. The MMU raises a fault; the OS sends <code>SIGSEGV</code>.</>}>
          <Rows title="A's page table" head={PT_HEAD} rows={PT_A} hl={[5]} />
        </Step>
      </Stepper>
      <Callout kind="tip" title="Tip: hex to binary in the exam">
        <p>
          Each hex digit is 4 bits. With 1 KB pages the offset is 10 bits, which does not line up with hex digits, so write the
          address in binary first. With 4 KB pages (12 bits) the offset is simply the last 3 hex digits: 0x00403A2C → offset
          0xA2C, VPN 0x00403.
        </p>
      </Callout>

      <h2>What a page-table entry holds</h2>
      <Figure caption={<>A 32-bit x86 page-table entry. The top 20 bits are the frame number; the low bits are flags the MMU checks and sets.</>}>
        <Svg w={680} h={100} label="Fields of a 32-bit x86 page-table entry">
          <T x={135} y={14} kind="sm">31…12</T>
          <T x={295} y={14} kind="sm">11…7</T>
          <T x={365} y={14} kind="sm">6</T>
          <T x={415} y={14} kind="sm">5</T>
          <T x={485} y={14} kind="sm">4…3</T>
          <T x={555} y={14} kind="sm">2</T>
          <T x={605} y={14} kind="sm">1</T>
          <T x={650} y={14} kind="sm">0</T>
          <Box x={20} y={22} w={230} h={40} rx={3} tone="amber" title="PFN (20 bits)" />
          <Box x={250} y={22} w={90} h={40} rx={3} title="other" />
          <Box x={340} y={22} w={50} h={40} rx={3} tone="red" title="D" />
          <Box x={390} y={22} w={50} h={40} rx={3} tone="blue" title="A" />
          <Box x={440} y={22} w={90} h={40} rx={3} title="cache" />
          <Box x={530} y={22} w={50} h={40} rx={3} tone="green" title="U/S" />
          <Box x={580} y={22} w={50} h={40} rx={3} tone="green" title="R/W" />
          <Box x={630} y={22} w={40} h={40} rx={3} tone="accent" title="P" />
          <T x={135} y={82} kind="sm">frame number</T>
          <T x={295} y={82} kind="sm">global, PAT</T>
          <T x={365} y={82} kind="sm">dirty</T>
          <T x={415} y={82} kind="sm">accessed</T>
          <T x={485} y={82} kind="sm">PCD/PWT</T>
          <T x={555} y={82} kind="sm">user?</T>
          <T x={605} y={82} kind="sm">write?</T>
          <T x={650} y={82} kind="sm">present</T>
        </Svg>
      </Figure>
      <Table
        head={["Bit", "Means", "Set by", "Used for"]}
        rows={[
          ["Valid", "this page is part of the address space at all", "OS", "unused gap pages → segfault; cheap sparse address spaces"],
          ["Present (P)", "the page is in RAM right now (not swapped out)", "OS", "P = 0 → page fault, OS loads it (next lesson)"],
          ["Protection (R/W, U/S; NX in 64-bit entries)", "may it be written? used by user code? executed?", "OS", "code is read-only, kernel pages hidden from users"],
          ["Dirty (D)", "written since it was loaded", "hardware sets, OS clears", "a clean page can be evicted without writing it to disk"],
          ["Accessed (A)", "read or written recently", "hardware sets, OS clears", "the Clock replacement policy"],
          ["PFN", "which frame holds the page", "OS", "the translation itself"],
        ]}
      />
      <Callout kind="trap" title="Trap: valid is not present">
        <p>
          <strong>Invalid</strong> means the program never had this page: touching it is a bug → <code>SIGSEGV</code>.{" "}
          <strong>Not present</strong> means the page is legal but currently on disk: the OS quietly loads it and the program
          never notices. x86 hardware has only the P bit; Linux keeps "valid" in its own list of memory regions.
        </p>
      </Callout>

      <h2>The page-table size problem</h2>
      <p>On the real 32-bit machine (4 KB pages, 4-byte entries) a single flat page table is big, and mostly empty:</p>
      <Table
        head={["Machine", "Entries", "Entry size", "Table per process"]}
        rows={[
          ["32-bit VA, 4 KB pages", "2³² / 2¹² = 2²⁰ ≈ 1 million", "4 B", "4 MB"],
          ["100 such processes", "", "", "400 MB just for page tables"],
          ["48-bit VA (x86-64), 4 KB pages", "2⁴⁸ / 2¹² = 2³⁶", "8 B", "512 GB: impossible"],
        ]}
      />
      <p>
        Almost every entry describes the gap between heap and stack and is invalid. The fix: don't store the empty parts.
      </p>

      <h2>Multi-level page tables</h2>
      <p>
        Chop the big table into page-sized pieces (1024 entries × 4 B = 4 KB each). A small <strong>page directory</strong>{" "}
        (one page, 1024 entries) points at those pieces. If a whole piece would be invalid, it is simply not allocated and its
        directory entry is marked invalid. On 32-bit x86 the VA splits <strong>10 | 10 | 12</strong>: directory index, table
        index, offset. A register (CR3 on x86) holds the directory's frame and is reloaded on every context switch. Walk A's
        address 0x00403A2C:
      </p>
      <Stepper code="two" after={<Code id="two" file="twolevel.c" code={TWOLEVEL} output={`VA 0x00403A2C -> dir index 1, table index 3, offset 0xA2C
PD[1] -> page table in frame 0x2A
PT[3] -> data frame 0x1F5
PA = 0x1F5 << 12 | 0xA2C = 0x001F5A2C`} note="Real run. The table contents are made-up but consistent: only the two entries this walk reads are filled in." />}>
        <Step line="6-9" caption={<>Split the VA. 0x00403A2C &gt;&gt; 22 = <b>1</b> (directory index). (0x00403A2C &gt;&gt; 12) &amp; 0x3FF = 0x403 &amp; 0x3FF = <b>3</b> (table index). Low 12 bits = <b>0xA2C</b>.</>}>
          <Rows title="VA 0x00403A2C" head={["field", "bits", "value"]} rows={[["directory index", "31–22", 1], ["table index", "21–12", 3], ["offset", "11–0", "0xA2C"]]} />
        </Step>
        <Step line="13,15" caption={<>Memory read #1: CR3 points at A's page directory. Entry 1 is valid: the page table for this 4 MB region lives in frame <b>0x2A</b>. Entries 0 and 2–1022 are invalid, so those 1022 page tables were never allocated.</>}>
          <Rows title="A's page directory (frame in CR3)" head={["index", "valid", "PT frame", "covers"]} rows={PD_ROWS} hl={[2]} />
        </Step>
        <Step line="14,16" caption={<>Memory read #2: in the page table at frame 0x2A, entry 3 is valid: the data lives in frame <b>0x1F5</b>.</>}>
          <Rows title="page table in frame 0x2A" head={["index", "valid", "PFN"]} rows={PTP_ROWS} hl={[4]} />
        </Step>
        <Step line="17-18" caption={<>PA = 0x1F5 &lt;&lt; 12 | 0xA2C = <b>0x001F5A2C</b>. Memory read #3 fetches the data itself. Without a TLB one load cost three memory reads.</>}>
          <Rows title="result" head={["", "value"]} rows={[["PFN", "0x1F5"], ["offset", "0xA2C"], ["PA", "0x001F5A2C"]]} hl={[3]} />
        </Step>
      </Stepper>
      <Points>
        <li><strong>Saving:</strong> A uses one region low and its stack at the top: 1 directory + 2 page tables = 12 KB instead of 4 MB.</li>
        <li><strong>Cost:</strong> a TLB miss now takes 2 extra memory reads instead of 1. Each extra level adds one.</li>
        <li><strong>x86-64</strong> uses 4 levels for 48-bit addresses (9 + 9 + 9 + 9 + 12 bits; 512 entries × 8 B = one 4 KB page per table) and 5 levels for 57-bit addresses.</li>
      </Points>
      <h3>How many levels does a machine need?</h3>
      <p>
        Every table in the tree must fit in one page. So one level can eat only as many VPN bits as one page has entries:
      </p>
      <Points>
        <li><strong>Entries per page</strong> = page size / entry size. 4 KB / 8 B = 512 = 2<sup>9</sup>, so each level eats <strong>9 bits</strong>.</li>
        <li><strong>VPN bits</strong> = VA bits − offset bits. x86-64: 48 − 12 = 36.</li>
        <li><strong>Levels</strong> = VPN bits ÷ bits per level, rounded <em>up</em>. 36 / 9 = <strong>4</strong> levels. With 57-bit addresses: 45 / 9 = 5.</li>
        <li>32-bit x86 check: 4 KB / 4 B = 1024 entries = 10 bits per level, VPN = 20 bits, 20 / 10 = 2 levels. That is the 10 | 10 | 12 split above.</li>
      </Points>
      <p>
        If the division is not exact, round up; the top-level table is then only partly used. 46-bit VA, 8 KB pages, 4-byte
        entries: offset 13 bits, VPN 33 bits, 8192 / 4 = 2048 = 2<sup>11</sup> entries per page, 33 / 11 = 3 levels exactly.
      </p>

      <h2>Segmented paging: segments on top, pages underneath</h2>
      <p>
        Segmentation matched the program's shape (code, heap, stack) but left odd-sized holes in RAM. Paging removed the holes
        but needs a table entry for every page of the address space. <strong>Segmented paging</strong> combines them: the VA
        is split into <strong>segment | page | offset</strong>, and <em>each segment gets its own small page table</em>. The
        segment table entry holds where that page table lives and how many pages the segment has (its length).
      </p>
      <p>
        On our toy machine (14-bit VA, 1 KB pages), keep lesson 1's top 2 bits for the segment; the next 2 bits are the page
        inside the segment (a segment has at most 4 pages = 4 KB); the low 10 bits are the offset. A's heap segment (01) has
        3 pages:
      </p>
      <Compare>
        <Side title="A's segment table">
          <Rows head={["segment", "page table at", "length (pages)"]} rows={[["00 code", "PT-code", 2], ["01 heap", "PT-heap", 3], ["11 stack", "PT-stack", 1]]} hl={[2]} />
        </Side>
        <Side title="PT-heap (A's heap page table)">
          <Rows head={["page", "PFN"]} rows={[[0, 14], [1, 15], [2, 9]]} hl={[3]} />
        </Side>
      </Compare>
      <Rows
        title="Translating VA 0x1A2B = 01 10 10 0010 1011"
        head={["step", "work", "result"]}
        rows={[
          ["split", "top 2 bits 01, next 2 bits 10, low 10 bits 0x22B", "segment 1 (heap), page 2, offset 0x22B"],
          ["length check", "page 2 < length 3", "✓"],
          ["page table", "PT-heap[2]", "PFN 9"],
          ["PA", "9 × 1024 + 0x22B", "0x262B (the same frame as in the flat table)"],
          ["VA 0x1F00", "01 11 …: heap, page 3", "3 ≥ length 3 → segfault, as in lesson 1"],
        ]}
        hl={[4]}
      />
      <Points>
        <li><strong>Win:</strong> no page-table entries for the big gap between heap and stack, and no external fragmentation in RAM (everything is still in frames).</li>
        <li><strong>Cost:</strong> two lookups (segment table, then page table) on a TLB miss, and a segment's page table is still sized to the whole segment.</li>
        <li><strong>Real system:</strong> 32-bit x86 did exactly this (segments first, then paging). x86-64 keeps the segments flat, so only paging is left.</li>
      </Points>

      <Deep title="Inverted page tables (optional)">
      <p>
        <strong>Inverted page tables</strong> flip the idea around: one table for the whole machine with one entry per{" "}
        <em>physical frame</em>, saying which process (PID) and which VPN currently live there, so its size scales with RAM
        rather than with the number and size of address spaces. To translate, the MMU must search for the entry tagged (PID,
        VPN), which is done with a hash table instead of indexing. The catch: shared pages are awkward (one frame, one entry,
        but two owners), which is why only a few architectures (IBM PowerPC, IA-64) used them.
      </p>
      </Deep>

      <h2>The TLB: caching translations</h2>
      <p>
        Two or three memory reads per load would make every program several times slower. The{" "}
        <strong>translation lookaside buffer (TLB)</strong> is a small, very fast cache inside the MMU holding recent VPN →
        PFN translations with their bits (a few dozen entries in the first level, one or two thousand in the second, on
        current CPUs).
      </p>
      <Flow
        caption={<>What happens on every memory access, for A's VA 0x1A2B.</>}
        chart={`flowchart TD
  V["A loads VA 0x1A2B<br/>VPN 6, offset 0x22B"] --> L{"VPN 6 in the TLB?"}
  L -- "hit" --> P{"protection OK?"}
  P -- "yes" --> PA["PA = (9 #lt;#lt; 10) | 0x22B = 0x262B<br/>read memory"]
  P -- "no" --> F["protection fault → OS"]
  L -- "miss" --> W["walk the page table in memory<br/>1 read per level"]
  W --> VAL{"present bit = 1?"}
  VAL -- "yes" --> INS["put 6 → 9 into the TLB"]
  INS --> L
  VAL -- "no" --> PF["exception to the OS<br/>the OS decides: segfault or page fault"]`}
      />
      <p>
        The hardware checks only the present bit. When it is 0, the OS looks the address up in its own records and decides:
        a page that was never part of the program means segfault; a legal page that is on disk means "load it" (next lesson).
      </p>
      <p>
        It works because of <strong>locality</strong>. A sums <code>orders[0..255]</code>: 256 ints of 4 bytes = 1 KB =
        exactly page 6 on the toy machine.
      </p>
      <Rows
        title="TLB results for one pass over orders (all 256 ints live in page 6)"
        head={["elements", "page", "TLB"]}
        rows={[
          ["orders[0] (VA 0x1800)", "6", "miss → walk, insert 6 → 9"],
          ["orders[1..255] (up to VA 0x1BFC)", "6", "255 hits"],
          ["total", "1 page", "1 miss / 256 accesses = 99.6% hits"],
        ]}
        hl={[3]}
        note="Spatial locality: neighbours share a page, so one miss pays for 255 hits. Temporal locality: a second pass is all hits while the entry stays cached."
      />
      <p>
        On a miss, x86 and ARM walk the page table in <strong>hardware</strong>. Older RISC chips (MIPS) trapped to an OS
        handler that walked the table in <strong>software</strong> and filled the TLB itself.
      </p>

      <h2>Effective access time: the classic numerical</h2>
      <p>
        TLB lookup 20 ns, one memory access 100 ns, TLB hit ratio 90%. A hit costs the TLB lookup plus the data access. A miss
        costs the lookup, one memory read per page-table level, then the data access.
      </p>
      <Table
        head={["", "Single-level table", "Two-level table"]}
        rows={[
          ["TLB hit", "20 + 100 = 120 ns", "20 + 100 = 120 ns"],
          ["TLB miss", "20 + 100 + 100 = 220 ns", "20 + 100 + 100 + 100 = 320 ns"],
          ["EAT = 0.9 × hit + 0.1 × miss", "108 + 22 = 130 ns", "108 + 32 = 140 ns"],
          ["No TLB at all", "200 ns", "300 ns"],
        ]}
      />
      <p>
        General form: <code>EAT = h × (t + m) + (1 − h) × (t + (L + 1) × m)</code> for L levels. The TLB turns a 2× or 3×
        slowdown into 1.3× or 1.4×; real hit ratios are above 99%, so real overhead is smaller still.
      </p>
      <Callout kind="trap" title="Trap: two conventions for the miss">
        <p>
          Some questions assume the TLB is searched in parallel with the page table, so a miss does not pay the 20 ns: miss =
          200 ns and EAT = 0.9 × 120 + 0.1 × 200 = <strong>128 ns</strong>. Read the wording and say your assumption out loud.
        </p>
      </Callout>

      <h3>Working backwards: find the hit ratio</h3>
      <p>
        Exams often give the EAT and ask for h. Write the formula, then solve for h. Single-level, TLB 20 ns, memory 100 ns, and
        we want EAT = 125 ns:
      </p>
      <Rows
        head={["step", "work"]}
        rows={[
          ["formula", "EAT = h × 120 + (1 − h) × 220"],
          ["expand", "120h + 220 − 220h = 220 − 100h"],
          ["set equal", "220 − 100h = 125"],
          ["solve", "h = 95 / 100 = 0.95, so 95% of lookups must hit the TLB"],
        ]}
        hl={[4]}
      />

      <h3>Putting page faults into the same formula</h3>
      <p>
        A page whose present bit is 0 needs the OS to fetch it from disk first (a <strong>page fault</strong>,{" "}
        <Later href="#/os/virtual-memory" lesson="Virtual memory: page faults and replacement">for now: "the page is on disk, the OS loads it, and the access is retried"</Later>).
        That costs milliseconds, so even rare faults dominate. With fault probability p per access and service time s:
      </p>
      <p><code>EAT = (1 − p) × (EAT without faults) + p × s</code></p>
      <Rows
        title="Example: TLB 20 ns, memory 100 ns, h = 90%, single level, p = 1 in a million, s = 8 ms"
        head={["step", "work", "value"]}
        rows={[
          ["EAT without faults", "0.9 × 120 + 0.1 × 220", "130 ns"],
          ["fault part", "10⁻⁶ × 8,000,000 ns", "8 ns"],
          ["total", "(1 − 10⁻⁶) × 130 + 8", "≈ 138 ns"],
        ]}
        hl={[3]}
        note="One fault per million accesses already adds 6% to every access. The (1 − p) barely matters: 130 × 10⁻⁶ is 0.00013 ns."
      />

      <h2>The TLB and context switches</h2>
      <p>
        A and B both use VPN 6 for different frames. If B ran while the TLB still held A's "6 → 9", B would read A's memory.
        Two fixes:
      </p>
      <Compare>
        <Side title="Flush on every switch">
          <p>Simple and safe, but B starts with an empty TLB and misses on every first touch of every page.</p>
        </Side>
        <Side title="Tag entries with an ASID">
          <Rows
            head={["ASID", "VPN", "PFN", "valid"]}
            rows={[
              ["1 (A)", 6, 9, 1],
              ["2 (B)", 6, 20, 1],
              ["1 (A)", 1, 7, 1],
            ]}
            note="An address-space ID per entry. A lookup must match VPN and the current ASID, so A's and B's entries coexist."
          />
        </Side>
      </Compare>
      <Deep title="PCIDs, huge pages and your Mac's 16 KB pages (optional)">
      <Callout kind="modern" title="Modern hardware">
        <p>
          x86 calls ASIDs <strong>PCIDs</strong>; ARM has 8- or 16-bit ASIDs. They became important after Meltdown, when Linux
          started switching page tables on every system call (KPTI). <strong>Huge pages</strong> (2 MB or 1 GB on x86) let one
          TLB entry cover far more memory, which is why databases (Postgres <code>huge_pages</code>) and JVMs (
          <code>-XX:+UseLargePages</code>) use them. Apple Silicon uses 16 KB base pages:
        </p>
      </Callout>
      <Code
        id="psz"
        file="pagesize.c"
        code={PAGESIZE}
        output={`page size        : 16384 bytes
&local           : 0x16d8ca748
VPN    = va/page : 0x5b632
offset = va%page : 0x2748`}
        note="Real macOS run; the address changes every run. In your ARM64 Ubuntu VM, getconf PAGESIZE prints 4096 (generic kernel), so this program prints 4096 there."
      />
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="An unmapped page" tag="translation" q="In translate.c, what happens for A's VA 0x2000?">
        <p>0x2000 &gt;&gt; 10 = 8. A's entry 8 is invalid, so the program prints "VPN 8 not mapped: fault". On real hardware that is an exception and a <code>SIGSEGV</code>.</p>
      </Trap>
      <Trap n={2} title="Sizing a table" tag="numerical" q="64 KB address space, 4 KB pages, 4-byte entries. How many VPN bits, offset bits, entries, and bytes of page table?">
        <p>64 KB = 2¹⁶ → 16-bit VA. 4 KB = 2¹² → 12 offset bits, 4 VPN bits, 16 entries × 4 B = <strong>64 bytes</strong>.</p>
      </Trap>
      <Trap n={3} title="Better TLB" tag="EAT" q="Two-level table, TLB 20 ns, memory 100 ns, hit ratio 98%. EAT?">
        <p>0.98 × 120 + 0.02 × 320 = 117.6 + 6.4 = <strong>124 ns</strong>.</p>
      </Trap>
      <Trap n={4} title="Counting reads" tag="2-level" q="32-bit x86, two-level table, TLB miss on a load. How many memory accesses in total?">
        <p><strong>3</strong>: page directory entry, page table entry, then the data. With 4-level x86-64 paging it is 5.</p>
      </Trap>

      <h2>Your turn: work these on paper</h2>
      <Exercise
        title="Translate with a new page table"
        hint={<>4 KB pages → 12 offset bits = the last 3 hex digits. The first hex digit is the VPN.</>}
        solution={
          <>
            <p>64 KB = 2¹⁶ → 16-bit VA; 4 KB = 2¹² → 12 offset bits; VPN = 4 bits; 16 entries.</p>
            <Rows
              head={["VA", "VPN", "offset", "PFN", "PA"]}
              rows={[
                ["0x2ABC", 2, "0xABC", "11 = 0xB", "0xBABC"],
                ["0x1004", 1, "0x004", "invalid", "fault (segfault)"],
                ["0x3FFF", 3, "0xFFF", 2, "0x2FFF"],
                ["0x0010", 0, "0x010", 5, "0x5010"],
              ]}
            />
          </>
        }
      >
        <p>
          A 64 KB address space with 4 KB pages. The page table maps VPN 0 → frame 5, VPN 2 → frame 11, VPN 3 → frame 2; every
          other entry is invalid. How many VPN and offset bits are there? Translate 0x2ABC, 0x1004, 0x3FFF and 0x0010.
        </p>
      </Exercise>
      <Exercise
        title="How many levels?"
        hint={<>bits per level = log₂(page size / entry size); levels = ⌈VPN bits / bits per level⌉.</>}
        solution={
          <Rows
            head={["machine", "offset", "VPN bits", "bits per level", "levels"]}
            rows={[
              ["32-bit, 4 KB, 4 B", 12, 20, "1024 entries → 10", "20 / 10 = 2"],
              ["48-bit, 16 KB, 8 B", 14, 34, "2048 entries → 11", "34 / 11 = 3.09 → 4"],
              ["40-bit, 4 KB, 4 B", 12, 28, "1024 entries → 10", "28 / 10 = 2.8 → 3"],
            ]}
            note="The second one is Apple Silicon's setup: 4 levels, with a top-level table that has only 2 used entries (34 − 3 × 11 = 1 bit)."
          />
        }
      >
        <p>Each page table must fit in one page. How many levels are needed for: (a) 32-bit VA, 4 KB pages, 4-byte entries; (b) 48-bit VA, 16 KB pages, 8-byte entries; (c) 40-bit VA, 4 KB pages, 4-byte entries?</p>
      </Exercise>
      <Exercise
        title="EAT forwards, backwards, and with faults"
        hint={<>Two levels: a miss costs t + 3m (two table reads plus the data). For (c), add p × s to the answer of (a).</>}
        solution={
          <Points>
            <li>(a) Hit = 10 + 80 = 90 ns. Miss = 10 + 80 + 80 + 80 = 250 ns. EAT = 0.95 × 90 + 0.05 × 250 = 85.5 + 12.5 = <strong>98 ns</strong>.</li>
            <li>(b) 90h + 250(1 − h) = 250 − 160h = 106, so h = 144 / 160 = <strong>0.90</strong>.</li>
            <li>(c) (1 − 2 × 10⁻⁶) × 98 + 2 × 10⁻⁶ × 5,000,000 = 98 + 10 ≈ <strong>108 ns</strong>. Two faults per million accesses cost more than all the TLB misses together.</li>
          </Points>
        }
      >
        <p>Two-level page table, TLB lookup 10 ns, memory access 80 ns (TLB searched first, as in this lesson).</p>
        <p>(a) EAT for a TLB hit ratio of 95%? (b) What hit ratio gives EAT = 106 ns? (c) Back at 95%, add page faults: probability 2 × 10⁻⁶ per access, 5 ms to service. New EAT?</p>
      </Exercise>
      <Exercise
        title="Segmented paging"
        hint={<>Split the 14 bits as 2 | 2 | 10. Check the page number against the segment's length before using the page table.</>}
        solution={
          <Rows
            head={["VA", "binary split", "segment, page, offset", "PA"]}
            rows={[
              ["0x0404", "00 | 01 | 00 0000 0100", "code, 1, 0x004", "PFN 7 → 7 × 1024 + 4 = 0x1C04"],
              ["0x0C00", "00 | 11 | 00 0000 0000", "code, 3", "3 ≥ length 2 → segfault"],
              ["0x1404", "01 | 01 | 00 0000 0100", "heap, 1, 0x004", "PFN 15 → 15 × 1024 + 4 = 0x3C04"],
            ]}
            note="0x1C04 is the same answer translate.c printed for A's VA 0x0404 with the flat table."
          />
        }
      >
        <p>
          Use A's segmented-paging tables from this lesson, plus PT-code: page 0 → frame 3, page 1 → frame 7 (code length 2).
          Translate 0x0404, 0x0C00 and 0x1404.
        </p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is paging? Page vs frame?">
        <p><strong>Definition.</strong> Paging divides virtual memory into fixed-size pages and physical memory into frames of the same size; a per-process page table maps each page to a frame.</p>
        <p><strong>Mechanism.</strong> The MMU splits each VA into VPN and offset, looks the VPN up (TLB first, then the page table) and glues the PFN to the unchanged offset.</p>
        <p><strong>Trade-off.</strong> No external fragmentation and easy swapping per page; in exchange, page tables cost memory and a TLB is needed for speed, and the last page of a region wastes up to a page.</p>
        <p><strong>Real system.</strong> Linux x86-64 uses 4 KB pages with a 4-level table; Apple Silicon uses 16 KB pages.</p>
      </QA>
      <QA level="basic" q="Translate VA 0x1A2B: 16 KB address space, 1 KB pages, VPN 6 maps to frame 9.">
        <p><strong>Definition.</strong> offset bits = log₂(page size) = 10; VPN bits = 14 − 10 = 4.</p>
        <p><strong>Mechanism.</strong> VPN = 0x1A2B &gt;&gt; 10 = 6, offset = 0x1A2B &amp; 0x3FF = 0x22B, PA = 9 &lt;&lt; 10 | 0x22B = 0x262B.</p>
        <p><strong>Trade-off.</strong> Bigger pages mean fewer VPN bits and smaller tables but more internal fragmentation.</p>
        <p><strong>Real system.</strong> paging-linear-translate.py with <code>-P 1k -a 16k -p 32k</code> generates exactly this kind of question.</p>
      </QA>
      <QA level="mid" q="Why multi-level page tables?">
        <p><strong>Definition.</strong> A tree of page-sized tables, indexed by successive slices of the VPN.</p>
        <p><strong>Mechanism.</strong> 32-bit x86: 10 bits index the page directory, 10 bits a page table, 12 bits are the offset. Invalid directory entries mean whole page tables are never allocated.</p>
        <p><strong>Trade-off.</strong> A sparse process needs kilobytes instead of 4 MB, but each TLB miss costs one memory read per level, and the walk logic is more complex.</p>
        <p><strong>Real system.</strong> x86-64: 4 levels (9-9-9-9-12), 5 levels for 57-bit addresses; the walk is done by a hardware page walker with its own caches.</p>
      </QA>
      <QA level="basic" q="What is an inverted page table?">
        <p><strong>Definition.</strong> One system-wide table with one entry per physical frame, recording which (PID, VPN) occupies it.</p>
        <p><strong>Mechanism.</strong> Translation hashes (PID, VPN) to find the matching entry; its position in the table is the PFN.</p>
        <p><strong>Trade-off.</strong> Size grows with RAM, not with address spaces (tiny for huge 64-bit spaces), but every lookup is a hash search and sharing a frame between processes is hard.</p>
        <p><strong>Real system.</strong> IBM PowerPC and IA-64 used hashed/inverted tables; x86 and ARM use multi-level tables plus the TLB.</p>
      </QA>
      <QA level="mid" q="What is a TLB and what is effective access time? Compute it for 20 ns / 100 ns / 90%.">
        <p><strong>Definition.</strong> The TLB is a small hardware cache of recent VPN → PFN translations.</p>
        <p><strong>Mechanism.</strong> Hit: 20 + 100 = 120 ns. Miss with one level: 20 + 100 + 100 = 220 ns. EAT = 0.9 × 120 + 0.1 × 220 = 130 ns; with two levels the miss is 320 ns and EAT = 140 ns.</p>
        <p><strong>Trade-off.</strong> A TLB is tiny because it must answer in about a cycle; programs with poor locality (random access over huge memory) miss a lot.</p>
        <p><strong>Real system.</strong> Huge pages raise TLB reach; Postgres and the JVM can use them for large heaps and buffer pools.</p>
      </QA>
      <QA level="mid" q="What happens to the TLB on a context switch?">
        <p><strong>Definition.</strong> TLB entries are only meaningful for one address space.</p>
        <p><strong>Mechanism.</strong> Either flush the whole TLB on each switch, or tag each entry with an ASID and match on it.</p>
        <p><strong>Trade-off.</strong> Flushing is simple but every switch starts cold; ASIDs keep entries warm but are a limited resource the OS must recycle.</p>
        <p><strong>Real system.</strong> x86 PCID and ARM ASIDs; Linux uses PCID to soften the cost of KPTI after Meltdown.</p>
      </QA>
      <QA level="adv" q="How do you choose a page size?">
        <p><strong>Definition.</strong> The unit of mapping, protection and swapping.</p>
        <p><strong>Mechanism.</strong> Larger pages → fewer entries, smaller tables, more TLB reach; smaller pages → less internal fragmentation and finer-grained swapping and copy-on-write.</p>
        <p><strong>Trade-off.</strong> 4 KB is the historical compromise; huge pages win for big, densely used memory (databases, JVM heaps) and lose for small, sparse processes.</p>
        <p><strong>Real system.</strong> x86: 4 KB, 2 MB, 1 GB; Apple Silicon: 16 KB base pages; Linux transparent huge pages promote 4 KB pages to 2 MB automatically.</p>
      </QA>

      <Callout kind="do" title="Optional extras: reading, lectures and simulators (after the exercises above)">
        <p>
          <strong>Read</strong> OSTEP ch 18 (Paging: Introduction), 19 (TLBs), 20 (Advanced Page Tables).{" "}
          <strong>Watch (optional, pick one):</strong> Mythili Vutukuru's paging lectures (within L7–11), or the Gate Smashers
          videos titled on paging, page table entry, multilevel paging, inverted paging and TLB (Hindi).
        </p>
        <p>
          <strong>paging-linear-translate.py</strong> (ch 18). First size some tables, adding <code>-p 512m -v -n 0</code> to each
          (512 MB of RAM, no addresses, just the table): <code>-P 1k -a 1m</code> → 1024 entries, <code>-P 1k -a 2m</code> → 2048,{" "}
          <code>-P 1k -a 4m</code> → 4096; <code>-P 2k -a 1m</code> → 512, <code>-P 4k -a 1m</code> → 256 (entries = address space
          / page size). Then the toy machine of this lesson:{" "}
          <code>python3 paging-linear-translate.py -P 1k -a 16k -p 32k -v -u 50</code>. With <code>-v</code> it prints the page
          table; an entry like <code>0x80000009</code> means valid (top bit set) with PFN 9, <code>0x00000000</code> means
          invalid. For each VA: VPN = top 4 bits, offset = low 10, PA = PFN × 1024 + offset or "invalid". Check with{" "}
          <code>-c</code>. Repeat with <code>-u 0, 25, 75, 100</code>: more valid pages, more valid translations.
        </p>
        <p>
          <strong>paging-multilevel-translate.py</strong> (ch 20). Its machine: 32-byte pages, 32 KB address space (15-bit VA
          = 5 bits directory index | 5 bits table index | 5 bits offset), 4 KB of RAM (128 frames, 7-bit PFN). Each directory or
          table entry is one byte: top bit valid, low 7 bits a frame number. Run <code>python3 paging-multilevel-translate.py -s 0</code>,
          find the byte at PDBR page + directory index, then the byte at that frame + table index, then the data byte. Do all 10
          addresses, then check with <code>-c</code>; repeat with <code>-s 1</code> and <code>-s 2</code>.
        </p>
      </Callout>

      <Recap
        items={[
          <>Page = fixed chunk of virtual memory; frame = same-size chunk of RAM; page table maps VPN → PFN per process.</>,
          <>offset bits = log₂(page size); VPN = VA &gt;&gt; offset bits; PA = (PFN &lt;&lt; offset bits) | offset.</>,
          <>PTE bits: valid, present, protection, dirty, accessed, PFN. Invalid → segfault; not present → page fault.</>,
          <>Flat tables are huge (4 MB per 32-bit process); multi-level tables skip empty regions but add a read per level on a miss.</>,
          <>TLB caches translations; EAT = h(t + m) + (1 − h)(t + (L + 1)m) → 130 ns single-level, 140 ns two-level for 20/100/90%.</>,
          <>Context switch: flush the TLB or tag entries with ASIDs.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Without a calculator, you split 0x1A2B (1 KB pages) into VPN 6 and offset 0x22B and get PA 0x262B from A's table and 0x522B from B's.</>,
          <>You walk 0x00403A2C through a two-level table (directory 1, table 3, offset 0xA2C) and say how many memory reads a TLB miss costs.</>,
          <>You compute EAT for 20 ns / 100 ns / 90% as 130 ns (single-level) and 140 ns (two-level), and state the parallel-lookup variant (128 ns).</>,
          <>You can name each PTE bit and who sets it, and explain why a TLB needs ASIDs or a flush on a context switch.</>,
          <>You solved this lesson's in-page Exercises before opening the solutions. Running <code>paging-linear-translate.py -P 1k -a 16k -p 32k -v -u 50</code> and <code>paging-multilevel-translate.py -s 0</code> with <code>-c</code> is optional.</>,
          <>You can find the number of page-table levels for a given VA size, translate a segmented-paging address, and solve EAT for the hit ratio, with page faults included.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 3: virtual memory, page faults and replacement               */
/* ------------------------------------------------------------------ */

const LAZY = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/resource.h>

#define MB (1024L * 1024)

void report(const char *when) {
    char cmd[64];
    struct rusage ru;
    getrusage(RUSAGE_SELF, &ru);
    printf("%-26s minor faults %7ld   RSS(KB): ", when, ru.ru_minflt);
    fflush(stdout);
    snprintf(cmd, sizeof cmd, "ps -o rss= -p %d", getpid());
    system(cmd);                              // ask ps for our resident size
}

int main(void) {
    long page = sysconf(_SC_PAGESIZE);
    report("start");

    char *big = malloc(1024 * MB);            // ask for 1 GB
    if (!big) { perror("malloc"); return 1; }
    report("after malloc(1 GB)");

    for (long i = 0; i < 256 * MB; i += page) // write 1 byte in each page of the first 256 MB
        big[i] = 1;
    report("after touching 256 MB");

    for (long i = 256 * MB; i < 512 * MB; i += page)
        big[i] = 1;
    report("after touching 512 MB");
    return 0;
}`;

const LAZY_OUT = `start                      minor faults     323   RSS(KB):   1616
after malloc(1 GB)         minor faults     326   RSS(KB):   1632
after touching 256 MB      minor faults   16712   RSS(KB): 263776
after touching 512 MB      minor faults   33098   RSS(KB): 525920`;

const REP_HEAD3 = ["#", "ref", "F1", "F2", "F3", "result", "evicted"];
const M = "MISS";
const H = "hit";
const FIFO3 = [
  [1, 1, 1, "·", "·", M, ""],
  [2, 2, 1, 2, "·", M, ""],
  [3, 3, 1, 2, 3, M, ""],
  [4, 4, 4, 2, 3, M, 1],
  [5, 1, 4, 1, 3, M, 2],
  [6, 2, 4, 1, 2, M, 3],
  [7, 5, 5, 1, 2, M, 4],
  [8, 1, 5, 1, 2, H, ""],
  [9, 2, 5, 1, 2, H, ""],
  [10, 3, 5, 3, 2, M, 1],
  [11, 4, 5, 3, 4, M, 2],
  [12, 5, 5, 3, 4, H, ""],
];
const LRU3 = [
  [1, 1, 1, "·", "·", M, ""],
  [2, 2, 1, 2, "·", M, ""],
  [3, 3, 1, 2, 3, M, ""],
  [4, 4, 4, 2, 3, M, 1],
  [5, 1, 4, 1, 3, M, 2],
  [6, 2, 4, 1, 2, M, 3],
  [7, 5, 5, 1, 2, M, 4],
  [8, 1, 5, 1, 2, H, ""],
  [9, 2, 5, 1, 2, H, ""],
  [10, 3, 3, 1, 2, M, 5],
  [11, 4, 3, 4, 2, M, 1],
  [12, 5, 3, 4, 5, M, 2],
];
const OPT3 = [
  [1, 1, 1, "·", "·", M, ""],
  [2, 2, 1, 2, "·", M, ""],
  [3, 3, 1, 2, 3, M, ""],
  [4, 4, 1, 2, 4, M, "3 (next use: step 10)"],
  [5, 1, 1, 2, 4, H, ""],
  [6, 2, 1, 2, 4, H, ""],
  [7, 5, 1, 2, 5, M, "4 (next use: step 11)"],
  [8, 1, 1, 2, 5, H, ""],
  [9, 2, 1, 2, 5, H, ""],
  [10, 3, 3, 2, 5, M, "1 (never used again)"],
  [11, 4, 4, 2, 5, M, "3 (never used again)"],
  [12, 5, 4, 2, 5, H, ""],
];
const FIFO4 = [
  [1, 1, 1, "·", "·", "·", M, ""],
  [2, 2, 1, 2, "·", "·", M, ""],
  [3, 3, 1, 2, 3, "·", M, ""],
  [4, 4, 1, 2, 3, 4, M, ""],
  [5, 1, 1, 2, 3, 4, H, ""],
  [6, 2, 1, 2, 3, 4, H, ""],
  [7, 5, 5, 2, 3, 4, M, 1],
  [8, 1, 5, 1, 3, 4, M, 2],
  [9, 2, 5, 1, 2, 4, M, 3],
  [10, 3, 5, 1, 2, 3, M, 4],
  [11, 4, 4, 1, 2, 3, M, 5],
  [12, 5, 4, 5, 2, 3, M, 1],
];
const CLOCK3 = [
  [1, 1, "1 (1)", "·", "·", "F2", M, ""],
  [2, 2, "1 (1)", "2 (1)", "·", "F3", M, ""],
  [3, 3, "1 (1)", "2 (1)", "3 (1)", "F1", M, ""],
  [4, 4, "4 (1)", "2 (0)", "3 (0)", "F2", M, "1: every bit was 1, hand cleared all, came back"],
  [5, 1, "4 (1)", "1 (1)", "3 (0)", "F3", M, "2: bit 0"],
  [6, 2, "4 (1)", "1 (1)", "2 (1)", "F1", M, "3: bit 0"],
  [7, 5, "5 (1)", "1 (0)", "2 (0)", "F2", M, "4: full sweep again"],
  [8, 1, "5 (1)", "1 (1)", "2 (0)", "F2", H, "hit sets 1's bit"],
  [9, 2, "5 (1)", "1 (1)", "2 (1)", "F2", H, "hit sets 2's bit"],
  [10, 3, "5 (0)", "3 (1)", "2 (0)", "F3", M, "1: full sweep, back to F2"],
  [11, 4, "5 (0)", "3 (1)", "4 (1)", "F1", M, "2: bit 0"],
  [12, 5, "5 (1)", "3 (1)", "4 (1)", "F1", H, ""],
];
const hits = (rows: (string | number)[][]) => rows.flatMap((r, i) => (r.includes(H) ? [i + 1] : []));
// Exercise string 7,0,1,2,0,3,0,4,2,3,0,3,2 (13 refs), checked with a Python simulator.
const REP_HEAD4 = ["#", "ref", "F1", "F2", "F3", "F4", "result", "evicted"];
const X_FIFO3 = [[1,7,7,"·","·",M,""],[2,0,7,0,"·",M,""],[3,1,7,0,1,M,""],[4,2,2,0,1,M,7],[5,0,2,0,1,H,""],[6,3,2,3,1,M,0],[7,0,2,3,0,M,1],[8,4,4,3,0,M,2],[9,2,4,2,0,M,3],[10,3,4,2,3,M,0],[11,0,0,2,3,M,4],[12,3,0,2,3,H,""],[13,2,0,2,3,H,""]]; // 10 misses
const X_FIFO4 = [[1,7,7,"·","·","·",M,""],[2,0,7,0,"·","·",M,""],[3,1,7,0,1,"·",M,""],[4,2,7,0,1,2,M,""],[5,0,7,0,1,2,H,""],[6,3,3,0,1,2,M,7],[7,0,3,0,1,2,H,""],[8,4,3,4,1,2,M,0],[9,2,3,4,1,2,H,""],[10,3,3,4,1,2,H,""],[11,0,3,4,0,2,M,1],[12,3,3,4,0,2,H,""],[13,2,3,4,0,2,H,""]]; // 7 misses
const X_LRU3 = [[1,7,7,"·","·",M,""],[2,0,7,0,"·",M,""],[3,1,7,0,1,M,""],[4,2,2,0,1,M,7],[5,0,2,0,1,H,""],[6,3,2,0,3,M,1],[7,0,2,0,3,H,""],[8,4,4,0,3,M,2],[9,2,4,0,2,M,3],[10,3,4,3,2,M,0],[11,0,0,3,2,M,4],[12,3,0,3,2,H,""],[13,2,0,3,2,H,""]]; // 9 misses
const X_LRU4 = [[1,7,7,"·","·","·",M,""],[2,0,7,0,"·","·",M,""],[3,1,7,0,1,"·",M,""],[4,2,7,0,1,2,M,""],[5,0,7,0,1,2,H,""],[6,3,3,0,1,2,M,7],[7,0,3,0,1,2,H,""],[8,4,3,0,4,2,M,1],[9,2,3,0,4,2,H,""],[10,3,3,0,4,2,H,""],[11,0,3,0,4,2,H,""],[12,3,3,0,4,2,H,""],[13,2,3,0,4,2,H,""]]; // 6 misses
const X_OPT3 = [[1,7,7,"·","·",M,""],[2,0,7,0,"·",M,""],[3,1,7,0,1,M,""],[4,2,2,0,1,M,7],[5,0,2,0,1,H,""],[6,3,2,0,3,M,1],[7,0,2,0,3,H,""],[8,4,2,4,3,M,0],[9,2,2,4,3,H,""],[10,3,2,4,3,H,""],[11,0,2,0,3,M,4],[12,3,2,0,3,H,""],[13,2,2,0,3,H,""]]; // 7 misses
const X_OPT4 = [[1,7,7,"·","·","·",M,""],[2,0,7,0,"·","·",M,""],[3,1,7,0,1,"·",M,""],[4,2,7,0,1,2,M,""],[5,0,7,0,1,2,H,""],[6,3,3,0,1,2,M,7],[7,0,3,0,1,2,H,""],[8,4,3,0,4,2,M,1],[9,2,3,0,4,2,H,""],[10,3,3,0,4,2,H,""],[11,0,3,0,4,2,H,""],[12,3,3,0,4,2,H,""],[13,2,3,0,4,2,H,""]]; // 6 misses

function VirtualMemoryBody() {
  return (
    <>
      <Scenario
        title="A asks for 1 GB, touches much less, and its pages fight over 3 frames"
        cast={[
          ["Process A", "our program again: it calls malloc(1 GB) but writes only part of it"],
          ["page-fault handler", "OS code that runs when the MMU finds a page that is valid but not present in RAM"],
          ["swap", "an area on disk where the OS parks dirty anonymous pages it evicted from RAM"],
          ["3 frames", "for the replacement part: all the RAM A is allowed to use"],
          ["1,2,3,4,1,2,5,1,2,3,4,5", "the reference string: the pages A touches, in order. Every policy in the main text runs on it; the exercises at the end use fresh strings"],
        ]}
      >
        <p>
          Until now every valid page sat in RAM. Real systems are lazier and more crowded: A's 1 GB <code>malloc</code> gets no
          RAM at all until A writes to it, and when RAM runs out the OS must pick a page to throw out. We will watch A's page
          faults happen for real, then run FIFO, LRU, OPT and Clock on the same reference string and count misses.
        </p>
      </Scenario>

      <h2>Demand paging: load a page when it is first touched</h2>
      <p>
        With <strong>demand paging</strong> a valid page may live on disk with its <strong>present</strong> bit 0. Touching it
        causes a <strong>page fault</strong>: an exception that jumps into the OS, which brings the page in and restarts the instruction. This
        lets programs be bigger than RAM, start faster (only touched pages are loaded) and lets more processes share RAM.
      </p>
      <Points>
        <li><strong>Minor (soft) fault</strong>: no disk read needed. A brand-new page gets a zero-filled frame, or the page is already in RAM (in the <em>page cache</em>, the RAM where the kernel keeps file contents it has read; a shared library; or the shared page a <a href="#/os/fork-exec">copy-on-write fork</a> must copy).</li>
        <li><strong>Major (hard) fault</strong>: the page must be read from disk (swap or the program file). A disk read costs about 100 µs on an SSD and 10 ms on a hard disk, against 100 ns for memory: 1,000 to 100,000 times slower.</li>
        <li><strong>Swap</strong>: disk space (a swap partition or swap file) where evicted pages wait.</li>
      </Points>
      <p>
        When a page is not present, the hardware ignores the rest of its PTE, so the OS reuses those bits to store the
        page's <strong>swap slot</strong>: where on disk to find it. Not every evicted page goes to swap. A{" "}
        <strong>clean file-backed</strong> page (program code, a file read through the page cache) is simply dropped, because
        it can be read again from its file. A <strong>dirty anonymous</strong> page (heap, stack: no file behind it) must be
        written to swap first, or its contents would be lost. In your VM:
      </p>
      <Code
        id="swap"
        file="Terminal"
        code={`free -h
swapon --show`}
        output={`               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       612Mi       2.6Gi       1.0Mi       812Mi       3.2Gi
Swap:          2.0Gi          0B       2.0Gi
NAME      TYPE SIZE USED PRIO
/swap.img file   2G   0B   -2`}
        note="Sample output in an Ubuntu ARM64 VM; your sizes will differ. Some VMs (OrbStack's, for example) have no swap at all: then the Swap line shows 0B and swapon prints nothing. buff/cache is the page cache: clean file pages the kernel can drop at any moment."
      />

      <h2>The page-fault path, step by step</h2>
      <Flow
        caption={<>A touches a page that is not present. The hardware checks only the present bit; deciding "valid or not" is the OS's job, using its own list of A's memory regions (the trap in the paging lesson: valid is not present).</>}
        chart={`flowchart TD
  A1["A loads from page 6"] --> T{"TLB hit?"}
  T -- "yes" --> OK["read memory"]
  T -- "no" --> W["hardware walks the page table"]
  W --> P{"present bit = 1?"}
  P -- "yes" --> FILL["fill TLB, retry"] --> OK
  P -- "no" --> TRAP["page fault:<br/>exception into the OS"]
  TRAP --> V{"OS: is the address in one<br/>of A's valid regions?"}
  V -- "no" --> SEG["SIGSEGV: kill A"]
  V -- "yes" --> FR{"free frame?"}
  FR -- "no" --> EV["pick a victim<br/>write it to swap if dirty"] --> RD
  FR -- "yes" --> RD["read page from disk<br/>A sleeps, others run"]
  RD --> UP["PTE: present = 1, PFN set"]
  UP --> RETRY["restart the instruction"] --> T`}
      />
      <Flow
        caption={<>The same fault as a timeline. The OS does not spin while the disk works: A is Blocked and the scheduler runs B. As with the SSD read in What an OS does, the interrupt only makes A Ready; A continues when the scheduler next picks it.</>}
        chart={`sequenceDiagram
  participant A as Process A
  participant MMU
  participant OS
  participant Disk
  A->>MMU: load VA in page 6
  MMU->>MMU: TLB miss, PTE present = 0
  MMU->>OS: page fault exception
  OS->>OS: find free frame or evict a victim
  OS->>Disk: read page 6 from swap
  Note over OS: A blocked, B runs
  Disk-->>OS: I/O done interrupt
  OS->>OS: PTE present = 1, PFN = frame, A Ready
  OS->>A: scheduler picks A: return from exception
  A->>MMU: same load again, now succeeds`}
      />
      <Callout kind="warn" title="Restart, not continue">
        <p>
          The faulting instruction never finished, so after the fault the CPU runs it again from the start. Hardware must make
          instructions restartable. This matches the table in <a href="#/os/what-is-os">What an OS does</a>: a page fault
          is an <em>exception</em> (a fault: the instruction re-executes), while a system call is a <em>trap</em> (execution
          continues with the next instruction). Many books loosely call both traps.
        </p>
      </Callout>
      <p>
        <strong>Numerical.</strong> Memory 100 ns, servicing a fault 8 ms, fault rate p. EAT = (1 − p) × 100 + p × 8,000,000 ns.
        To stay within 10% (EAT ≤ 110 ns): p ≤ 10 / 7,999,900 ≈ 1.25 × 10⁻⁶, about one fault per 800,000 accesses. Faults
        must be rare.
      </p>

      <h2>Why malloc(1 GB) succeeds instantly</h2>
      <p>
        A big <code>malloc</code> asks the kernel for a fresh range of addresses (<code>mmap</code>). The kernel just records
        "these 1 GB of addresses are valid, anonymous, zero-filled". No frame is given and no PTE is filled in. Only on the{" "}
        <em>first write</em> to each page does a minor fault grab a free frame, zero it and map it. This is{" "}
        <strong>lazy allocation</strong>, and resident memory (RSS) grows one page at a time.
      </p>
      <Stepper code="lazy" after={<Code id="lazy" file="lazy.c" code={LAZY} output={LAZY_OUT} note="Real macOS run (16 KB pages). The fault counts are stable to within a few; RSS for the last line sometimes comes out lower on a busy Mac because macOS compresses idle pages in RAM." />}>
        <Step line={20} caption={<>Start: the program, libc and stack take 1616 KB of RAM; 323 minor faults happened while loading.</>}>
          <Rows title="A's big buffer" head={["range", "pages (16 KB)", "state"]} rows={[["(no buffer yet)", "—", "—"]]} />
        </Step>
        <Step line="22-24" caption={<><code>malloc(1 GB)</code> returns at once. The kernel only noted a 1 GB region: RSS +16 KB, 3 more faults. 65,536 pages are valid but not present.</>}>
          <Rows title="A's big buffer" head={["range", "pages (16 KB)", "state"]} rows={[["0–256 MB", "16,384", "valid, not present"], ["256–512 MB", "16,384", "valid, not present"], ["512 MB–1 GB", "32,768", "valid, not present"]]} />
        </Step>
        <Step line="26-28" caption={<>One write per page in the first 256 MB: every first write is a minor fault (zero-fill). 16712 − 326 = <b>16,386</b> faults: 256 MB / 16 KB = 16,384, plus 2 from <code>report()</code> itself. RSS +262,144 KB = 256 MB.</>}>
          <Rows title="A's big buffer" head={["range", "pages (16 KB)", "state"]} rows={[["0–256 MB", "16,384", "present (in RAM)"], ["256–512 MB", "16,384", "valid, not present"], ["512 MB–1 GB", "32,768", "valid, not present"]]} hl={[1]} />
        </Step>
        <Step line="30-32" caption={<>The next 256 MB: another 16,386 faults, RSS 525,920 KB. The last 512 MB was never touched and never cost any RAM.</>}>
          <Rows title="A's big buffer" head={["range", "pages (16 KB)", "state"]} rows={[["0–256 MB", "16,384", "present"], ["256–512 MB", "16,384", "present"], ["512 MB–1 GB", "32,768", "valid, not present: still free"]]} hl={[2]} />
        </Step>
      </Stepper>
      <Callout kind="trap" title="Trap: a non-NULL pointer is a promise, not memory">
        <p>
          Linux by default <strong>overcommits</strong>: it hands out more virtual memory than RAM + swap, betting that programs
          won't touch it all. If they do, the <strong>OOM killer</strong> picks a process (usually the biggest) and kills it. So{" "}
          <code>malloc</code> returning non-NULL does not mean the memory exists yet; the failure shows up later, at a write.
        </p>
      </Callout>

      <h2>Counting faults with /usr/bin/time</h2>
      <p>
        The <code>time</code> program in <code>/usr/bin</code> (not the shell's built-in <code>time</code>) also counts a
        program's page faults. The flag differs per OS:
      </p>
      <OSTabs
        mac={
          <>
            <Code
              id="timel"
              file="Terminal"
              code={`/usr/bin/time -l ./lazy > /dev/null      # macOS spelling`}
              output={`        0.15 real         0.01 user         0.04 sys
           538574848  maximum resident set size
               35208  page reclaims
                  22  page faults
                   0  swaps
                   4  voluntary context switches
                2312  involuntary context switches`}
              note="Real macOS run, trimmed. 'page reclaims' are minor faults (the 32,768 pages lazy touched, plus startup and the ps children it runs); 'page faults' are major faults that needed I/O."
            />
          </>
        }
        linux={
          <>
            <Code
              id="timev"
              file="Terminal"
              code={`/usr/bin/time -v ./lazy > /dev/null      # Linux (GNU time), in your VM`}
              output={`	Command being timed: "./lazy"
	User time (seconds): 0.03
	System time (seconds): 0.12
	Percent of CPU this job got: 97%
	Elapsed (wall clock) time (h:mm:ss or m:ss): 0:00.16
	Maximum resident set size (kbytes): 527104
	Major (requiring I/O) page faults: 0
	Minor (reclaiming a frame) page faults: 131302
	Voluntary context switches: 4
	Involuntary context switches: 6
	Page size (bytes): 4096
	Exit status: 0`}
              note="Sample output in an Ubuntu ARM64 VM, trimmed; your numbers will differ. getconf PAGESIZE prints 4096 there (generic kernel), so touching 512 MB costs 131,072 minor faults: expect 4× the Mac's fault counts (with transparent huge pages off; see the caveat below)."
            />
          </>
        }
        windows={
          <>
            <p>Run it in WSL2 (Ubuntu), where <code>/usr/bin/time</code> is GNU time. If it is missing: <code>sudo apt install time</code>.</p>
            <Code
              id="timevw"
              file="Terminal"
              code={`/usr/bin/time -v ./lazy > /dev/null      # inside WSL2 Ubuntu (GNU time)`}
              output={`	Command being timed: "./lazy"
	User time (seconds): 0.03
	System time (seconds): 0.12
	Percent of CPU this job got: 97%
	Elapsed (wall clock) time (h:mm:ss or m:ss): 0:00.16
	Maximum resident set size (kbytes): 527104
	Major (requiring I/O) page faults: 0
	Minor (reclaiming a frame) page faults: 131302
	Voluntary context switches: 4
	Involuntary context switches: 6
	Page size (bytes): 4096
	Exit status: 0`}
              note="Sample output from Ubuntu (shown from an ARM64 VM; WSL2 on an x86 PC looks the same), trimmed; your numbers will differ. getconf PAGESIZE prints 4096 there (generic kernel), so touching 512 MB costs 131,072 minor faults: expect 4× the Mac's fault counts (with transparent huge pages off; see the caveat below)."
            />
          </>
        }
      />
      <Callout kind="warn" title="Caveat: transparent huge pages change the count">
        <p>
          "Minor faults ≈ touched bytes / page size" assumes one fault per 4 KB (or 16 KB) page. Linux can also back a big,
          aligned region with 2 MB <strong>huge pages</strong> on the first touch (transparent huge pages, THP). Then one fault
          maps 2 MB, and touching 512 MB may cost only a few hundred faults (512 MB / 2 MB = 256) instead of 131,072. Check
          the mode with <code>cat /sys/kernel/mm/transparent_hugepage/enabled</code>: the word in [brackets] is the active
          one. <code>[always]</code> means expect far fewer faults; <code>[madvise]</code> or <code>[never]</code> means lazy.c
          gets ordinary 4 KB pages.
        </p>
      </Callout>

      <h2>Why an idle JVM with -Xmx8g shows about 10 GB virtual but little resident</h2>
      <p>
        <strong>Virtual size</strong> (VSZ, VIRT) counts every address range a process has reserved. <strong>Resident
        size</strong> (RSS, RES) counts pages actually in RAM. At startup the JVM <em>reserves</em> the whole maximum heap as
        one range (so the garbage collector can use simple address arithmetic), plus about 1 GB for class metadata, about 240
        MB for compiled code and space for GC tables and thread stacks. It <em>commits</em> only a little, and committed pages
        become resident only when touched.
      </p>
      <Deep title="See it yourself: jcmd on an idle JVM (optional)">
      <Code
        id="jcmd"
        file="Terminal"
        code={`java -Xmx8g -XX:NativeMemoryTracking=summary Idle &     # Idle just sleeps
jcmd <pid> VM.native_memory summary scale=MB
ps -o rss= -p <pid>`}
        output={`Total: reserved=9816MB, committed=88MB
       malloc: 22MB #5844, peak=22MB #5846
       mmap:   reserved=9794MB, committed=66MB

-                 Java Heap (reserved=8200MB, committed=12MB)
-                     Class (reserved=1024MB, committed=0MB)
-                    Thread (reserved=38MB, committed=0MB)
-                      Code (reserved=244MB, committed=7MB)
-                        GC (reserved=227MB, committed=51MB)

21904`}
        note="Real run, OpenJDK 26 on macOS, trimmed. 9.6 GB reserved, 88 MB committed, 21.4 MB resident (the last line, 21904 KB). On Linux, top shows VIRT ≈ 10 GB for this JVM. On macOS, ps reports a VSZ of hundreds of GB for almost every process (476 GB for this JVM, mostly the shared system-library region), so it is useless here."
      />
      </Deep>
      <Callout kind="tip" title="Interview tip: three words">
        <p>
          <strong>Reserved</strong> (address range claimed, no RAM), <strong>committed</strong> (the OS has promised backing),{" "}
          <strong>resident</strong> (pages in RAM now). An <em>idle</em> JVM with <code>-Xmx8g</code> shows only tens or hundreds of
          MB resident, because heap pages become resident only when objects are first put there. Under real load the heap fills
          up, and resident memory grows towards the heap size <em>plus</em> the JVM's native memory (class metadata, compiled
          code, GC tables, thread stacks), so an 8 GB heap can mean 9 GB or more resident. In a container, the cgroup memory limit counts the
          process's anonymous memory (heap, stacks, native allocations) plus the page cache it uses; resident size (RSS) is only a
          rough guide to that number. Set{" "}
          <code>-Xmx</code> well under the limit, or the kernel's OOM killer ends the JVM (exit code 137).
        </p>
      </Callout>

      <h2>Page replacement: who gets evicted?</h2>
      <p>
        When a fault needs a frame and none is free, the OS evicts a <strong>victim</strong> (writing it to swap first if it
        is dirty). The goal is the fewest misses. Our string <code>1,2,3,4,1,2,5,1,2,3,4,5</code> with <strong>3
        frames</strong>; every miss is a page fault. Highlighted rows are hits.
      </p>
      <Rows title="FIFO: evict the page that came in first → 9 misses" head={REP_HEAD3} rows={FIFO3} hl={hits(FIFO3)} note="FIFO keeps a queue of arrival order. At step 10, page 1 arrived earliest among {5, 1, 2} (step 5), so it goes." />
      <Rows title="LRU: evict the page unused for the longest time → 10 misses" head={REP_HEAD3} rows={LRU3} hl={hits(LRU3)} note="At step 10 the last uses were 5 at step 7, 1 at step 8, 2 at step 9: 5 is least recently used. One step later 5 would have been a hit." />
      <Rows title="OPT (Bélády's optimal): evict the page used farthest in the future → 7 misses" head={REP_HEAD3} rows={OPT3} hl={hits(OPT3)} note="Needs to know the future, so no real OS can run it; it is the yardstick. When two pages are never used again, either choice gives the same count." />
      <Table
        head={["Policy", "3 frames", "4 frames"]}
        rows={[
          ["FIFO", "9 misses", "10 misses (!)"],
          ["LRU", "10 misses", "8 misses"],
          ["OPT", "7 misses", "6 misses"],
        ]}
      />
      <Callout kind="trap" title="Trap: LRU does not always beat FIFO">
        <p>
          On this string LRU (10) loses to FIFO (9). The string keeps cycling through 5 pages with only 3 frames, and that is
          LRU's worst case: it evicts exactly the page that is about to come back. LRU shines when the recent past predicts the
          near future, which is true for most real programs, not for loops bigger than memory.
        </p>
      </Callout>

      <h2>Belady's anomaly: more frames, more faults</h2>
      <Rows title="FIFO with 4 frames → 10 misses, one MORE than with 3" head={["#", "ref", "F1", "F2", "F3", "F4", "result", "evicted"]} rows={FIFO4} hl={hits(FIFO4)} />
      <p>
        Why: FIFO with 4 frames does not keep a superset of what it keeps with 3. After step 7, 3 frames hold {"{5, 1, 2}"} but 4
        frames hold {"{5, 2, 3, 4}"}: page 1 is missing, so step 8 misses with 4 frames and hits with 3. LRU and OPT are{" "}
        <strong>stack algorithms</strong>: the set kept with n frames is always inside the set kept with n + 1, so adding
        frames can never add misses (LRU 10 → 8, OPT 7 → 6).
      </p>

      <h2>Clock: LRU on a budget</h2>
      <p>
        Exact LRU would need a timestamp or list update on every memory access, billions per second: no hardware does that.
        Hardware does set the <strong>accessed (use) bit</strong> in the PTE. <strong>Clock</strong> arranges the frames in a
        circle with a hand. On a miss: if the frame under the hand has use = 1, clear it to 0 (a second chance) and move on; if
        use = 0, evict that page. A hit just sets use = 1. Cells show <em>page (use bit)</em>; "hand" is where it points
        after the step.
      </p>
      <Rows title="Clock with 3 frames → 9 misses" head={["#", "ref", "F1", "F2", "F3", "hand", "result", "victim and why"]} rows={CLOCK3} hl={hits(CLOCK3)} />
      <p>
        Here Clock behaves exactly like FIFO (9 misses): every time the hand came round, all bits were set, so it cleared them
        and evicted the oldest page. With a real workload, a hot set of pages keeps getting touched, keeps its bits at 1 and
        survives, while cold pages are evicted: close to LRU at almost no cost. Real kernels also prefer <strong>clean</strong>{" "}
        victims (dirty bit 0), because evicting a dirty page costs a disk write. Linux uses an active and an inactive list, a
        cousin of this idea.
      </p>

      <h2>Thrashing and the working set</h2>
      <p>
        <strong>Thrashing</strong>: the system spends its time moving pages between RAM and disk instead of running programs.
        It happens when the processes' combined active memory does not fit in RAM.
      </p>
      <Flow
        caption={<>The thrashing feedback loop, and why an old, naive scheduler made it worse.</>}
        chart={`flowchart LR
  M["more processes than<br/>RAM can hold"] --> F["each gets too few frames"]
  F --> PF["a page fault on almost<br/>every access"]
  PF --> D["processes wait on disk<br/>CPU sits idle"]
  D --> S["scheduler sees an idle CPU<br/>and admits more work"]
  S --> M`}
      />
      <p>
        The <strong>working set</strong> W(t, Δ) is the set of distinct pages a process touched in its last Δ references.
        With Δ = 4 on our string:
      </p>
      <Rows
        title="Working set, Δ = 4"
        head={["after step", "last 4 refs", "working set", "size", "fits in 3 frames?"]}
        rows={[
          [4, "1, 2, 3, 4", "{1, 2, 3, 4}", 4, "no → misses"],
          [7, "4, 1, 2, 5", "{1, 2, 4, 5}", 4, "no → misses"],
          [9, "2, 5, 1, 2", "{1, 2, 5}", 3, "yes → steps 8, 9 hit in every policy"],
          [12, "2, 3, 4, 5", "{2, 3, 4, 5}", 4, "no"],
        ]}
        hl={[3]}
      />
      <Points>
        <li><strong>Rule:</strong> a process runs well only when its working set fits in its frames. If the sum of all working sets exceeds RAM, the OS should suspend (swap out) whole processes rather than let everyone thrash.</li>
        <li><strong>Page-fault frequency</strong> control: fault rate too high → give the process more frames; too low → take some away.</li>
        <li><strong>Symptoms</strong> on Linux: <code>vmstat 1</code> shows large <code>si</code>/<code>so</code> (swap in/out) and high <code>wa</code> (I/O wait) while CPU user time collapses.</li>
      </Points>
      <Deep title="What production systems do (optional)">
      <Callout kind="modern" title="What production systems do">
        <p>
          Many servers run with little or no swap so that a memory-hungry service fails fast (OOM kill and restart) instead of
          thrashing for minutes. Kubernetes evicts pods under memory pressure. macOS and Linux (zram, zswap) compress pages in
          RAM before swapping, which is why <code>lazy.c</code>'s RSS sometimes came out lower than what it touched.
        </p>
      </Callout>
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Right after malloc" tag="lazy allocation" q="lazy.c has just called malloc(1 GB) and not written anything. Roughly how much does RSS grow?">
        <p>Almost nothing: 1616 → 1632 KB in the real run. The kernel only recorded a valid range; frames arrive on the first write to each page.</p>
      </Trap>
      <Trap n={2} title="Give FIFO more RAM" tag="Belady" q="FIFO, string 1,2,3,4,1,2,5,1,2,3,4,5. 3 frames give 9 misses. How many with 4 frames?">
        <p><strong>10</strong>. Belady's anomaly: FIFO is not a stack algorithm, so more frames can mean more faults.</p>
      </Trap>
      <Trap n={3} title="The impossible best" tag="OPT" q="Same string, OPT with 3 frames. How many misses?">
        <p><strong>7</strong> (5 hits: steps 5, 6, 8, 9, 12). No real policy can beat this on this string.</p>
      </Trap>
      <Trap n={4} title="Touching twice" tag="page faults" q="lazy.c writes one byte in each of 16,384 pages, then (imagine) writes a second byte in each of the same pages. How many extra faults does the second pass cause?">
        <p>Zero (as long as there is enough RAM). The pages are present after the first pass; only the first touch of a page faults.</p>
      </Trap>

      <h2>Your turn: a page-replacement problem set</h2>
      <p>
        A new reference string, so you can't lean on the tables above: <strong>7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2</strong>{" "}
        (13 references). Frames start empty, and every first load counts as a miss. Draw the table yourself, then compare.
      </p>
      <Exercise
        title="FIFO with 3 and 4 frames"
        hint={<>Keep a queue of arrival order. A hit does not move a page in the queue.</>}
        solution={
          <>
            <Rows title="FIFO, 3 frames → 10 misses, 3 hits" head={REP_HEAD3} rows={X_FIFO3} hl={hits(X_FIFO3)} />
            <Rows title="FIFO, 4 frames → 7 misses, 6 hits" head={REP_HEAD4} rows={X_FIFO4} hl={hits(X_FIFO4)} note="More frames, fewer misses here: Belady's anomaly needs a special string, it is not the normal case." />
          </>
        }
      >
        <p>Run FIFO on the string with 3 frames, then with 4. Count the misses for each.</p>
      </Exercise>
      <Exercise
        title="LRU with 3 and 4 frames"
        hint={<>At each eviction, look <em>back</em>: which page in the frames was used longest ago?</>}
        solution={
          <>
            <Rows title="LRU, 3 frames → 9 misses, 4 hits" head={REP_HEAD3} rows={X_LRU3} hl={hits(X_LRU3)} note="Step 6 (ref 3): last uses were 2 at step 4, 0 at step 5, 1 at step 3, so 1 goes." />
            <Rows title="LRU, 4 frames → 6 misses, 7 hits" head={REP_HEAD4} rows={X_LRU4} hl={hits(X_LRU4)} />
          </>
        }
      >
        <p>Same string, LRU, with 3 frames and with 4 frames.</p>
      </Exercise>
      <Exercise
        title="OPT, and comparing all three"
        hint={<>At each eviction, look <em>forward</em>: which page in the frames is needed farthest in the future (or never)?</>}
        solution={
          <>
            <Rows title="OPT, 3 frames → 7 misses, 6 hits" head={REP_HEAD3} rows={X_OPT3} hl={hits(X_OPT3)} note="Step 8 (ref 4): next uses are 2 at step 9, 3 at step 10, 0 at step 11, so 0 goes." />
            <Rows title="OPT, 4 frames → 6 misses, 7 hits" head={REP_HEAD4} rows={X_OPT4} hl={hits(X_OPT4)} />
            <Table
              head={["Policy", "3 frames", "4 frames"]}
              rows={[
                ["FIFO", "10", "7"],
                ["LRU", "9", "6"],
                ["OPT", "7", "6"],
              ]}
            />
            <p>On this string LRU beats FIFO, and with 4 frames LRU already matches OPT: the string has strong locality (0, 2 and 3 keep coming back), the case where LRU shines.</p>
          </>
        }
      >
        <p>Same string, OPT, with 3 and 4 frames. Then make a table of all six miss counts. Which policy is best on this string, and does any of them show Belady's anomaly?</p>
      </Exercise>
      <Exercise
        title="Hit ratio, and how many frames are enough"
        hint={<>Hit ratio = hits / total references. Try LRU again with one more frame.</>}
        solution={
          <Points>
            <li>FIFO, 3 frames: 9 misses, 3 hits → 3 / 12 = <strong>25%</strong>.</li>
            <li>LRU, 3 frames: 7 misses, 5 hits → 5 / 12 ≈ <strong>41.7%</strong>. (OPT, for comparison: 6 hits, 50%.)</li>
            <li>LRU, 4 frames: 6 misses, 6 hits → 6 / 12 = <strong>50%</strong>. So <strong>4 frames</strong> is the fewest that reaches 50% with LRU.</li>
          </Points>
        }
      >
        <p>
          Reference string <strong>2, 3, 2, 1, 5, 2, 4, 5, 3, 2, 5, 2</strong> (12 references). (a) Hit ratio under FIFO with 3
          frames? (b) Under LRU with 3 frames? (c) What is the fewest number of frames for which LRU reaches a hit ratio of at
          least 50%?
        </p>
      </Exercise>
      <Exercise
        title="Row by row or column by column?"
        hint={<>Each row of the array is exactly one page. Ask: does the next access land on the same page as the last one?</>}
        solution={
          <>
            <p>A row is 256 × 4 B = 1 KB = exactly one page, so the array spans 256 pages, row i in page i.</p>
            <Points>
              <li><strong>Loop A (row by row):</strong> the 256 accesses of a row all hit one page. One fault per row: <strong>256 faults</strong>.</li>
              <li><strong>Loop B (column by column):</strong> consecutive accesses a[0][j], a[1][j], a[2][j] … each land on a different page. 256 pages cycle through 3 frames, so LRU has always just evicted the page needed next: every access faults, <strong>256 × 256 = 65,536 faults</strong>.</li>
              <li>Loop B would drop to 256 faults only if all 256 pages fit at once (256 frames). Same work, 256× the faults: always walk a C or Java 2D array along its rows.</li>
            </Points>
          </>
        }
      >
        <p>
          <code>int a[256][256]</code> is stored row by row (row-major, as in C and Java). An int is 4 bytes, a page is 1 KB, and
          the program gets 3 frames for the array (LRU), none of it loaded at first. Ignore the code and the loop variables. How
          many page faults does each loop cause?
        </p>
        <Code
          id="rowcol"
          lang="c"
          file="two loops (fragment)"
          code={`// Loop A: row by row
for (int i = 0; i < 256; i++)
    for (int j = 0; j < 256; j++)
        a[i][j] = 0;

// Loop B: column by column
for (int j = 0; j < 256; j++)
    for (int i = 0; i < 256; i++)
        a[i][j] = 0;`}
        />
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="Walk me through what happens on a page fault.">
        <p><strong>Definition.</strong> A page fault is the exception the MMU raises when a valid page is not present in RAM.</p>
        <p><strong>Mechanism.</strong> TLB miss → page walk → PTE present = 0 → exception → OS checks the address is valid (else SIGSEGV) → finds a free frame or evicts a victim (writing it back if dirty) → reads the page from swap or file while the process sleeps → sets PTE present and PFN → restarts the instruction.</p>
        <p><strong>Trade-off.</strong> Lets programs use more memory than RAM and start fast, but a major fault costs about 100 µs to 10 ms, so the fault rate must be tiny (about one per million accesses for a 10% slowdown).</p>
        <p><strong>Real system.</strong> Linux counts these as <code>majflt</code>/<code>minflt</code>; <code>/usr/bin/time -v</code> prints both.</p>
      </QA>
      <QA level="basic" q="Compare FIFO, LRU and OPT.">
        <p><strong>Definition.</strong> FIFO evicts the oldest arrival; LRU the least recently used; OPT the page whose next use is farthest away.</p>
        <p><strong>Mechanism.</strong> On 1,2,3,4,1,2,5,1,2,3,4,5 with 3 frames: FIFO 9, LRU 10, OPT 7 misses.</p>
        <p><strong>Trade-off.</strong> FIFO is trivial but ignores use and suffers Belady's anomaly; LRU tracks use and is usually good, but exact LRU is too expensive in hardware; OPT needs the future and is only a benchmark.</p>
        <p><strong>Real system.</strong> Kernels approximate LRU with the accessed bit (Clock, Linux's active/inactive lists); databases use similar ideas for their buffer pools.</p>
      </QA>
      <QA level="mid" q="What is Belady's anomaly and which algorithms suffer from it?">
        <p><strong>Definition.</strong> Giving a process more frames increases its page faults.</p>
        <p><strong>Mechanism.</strong> FIFO with 1,2,3,4,1,2,5,1,2,3,4,5: 9 misses with 3 frames, 10 with 4, because the 4-frame contents are not a superset of the 3-frame contents.</p>
        <p><strong>Trade-off.</strong> Stack algorithms (LRU, OPT) can't show it, because the pages kept with n frames are always kept with n + 1; FIFO and random can.</p>
        <p><strong>Real system.</strong> One reason no kernel uses plain FIFO; Clock adds the use bit on top of FIFO order.</p>
      </QA>
      <QA level="mid" q="Why does malloc(1 GB) succeed instantly, even on a machine with less free RAM?">
        <p><strong>Definition.</strong> Lazy (demand-zero) allocation: virtual memory is handed out at once, physical frames on first touch.</p>
        <p><strong>Mechanism.</strong> malloc calls mmap; the kernel records a valid region without frames. Each first write causes a minor fault that maps a zeroed frame. Our run: RSS +16 KB after malloc, +256 MB after touching 256 MB, with 16,384 faults (16 KB pages).</p>
        <p><strong>Trade-off.</strong> Fast and memory-efficient for sparse use, but Linux overcommits, so running out shows up later as an OOM kill rather than a NULL return.</p>
        <p><strong>Real system.</strong> <code>vm.overcommit_memory</code> controls this on Linux; Redis and databases warn about it in their docs.</p>
      </QA>
      <QA level="mid" q="What is thrashing? What is the working set?">
        <p><strong>Definition.</strong> Thrashing: so much paging that little useful work gets done. Working set: the pages a process used in its last Δ references.</p>
        <p><strong>Mechanism.</strong> If the sum of working sets exceeds RAM, nearly every access faults, processes block on disk, the CPU idles, and a naive scheduler adds more load.</p>
        <p><strong>Trade-off.</strong> The cure is fewer runnable processes (suspend or kill some) or more RAM; giving each process its working set keeps the fault rate low.</p>
        <p><strong>Real system.</strong> On Linux, <code>vmstat</code> shows high si/so and I/O wait; production often prefers OOM kills over swap storms.</p>
      </QA>
      <QA level="adv" q="Why can a JVM with -Xmx8g show about 10 GB virtual but only a few hundred MB resident?">
        <p><strong>Definition.</strong> Virtual size counts reserved address ranges; resident size counts pages in RAM.</p>
        <p><strong>Mechanism.</strong> The JVM reserves the full 8 GB heap plus about 1 GB of class space, 240 MB of code cache, GC tables and thread stacks (our jcmd: 9816 MB reserved), commits a little (88 MB), and pages become resident only when touched (21.4 MB idle). Under load the picture changes: resident memory climbs towards the full heap plus native memory.</p>
        <p><strong>Trade-off.</strong> Reserving a contiguous range up front makes GC address math simple and costs nothing physical; but tools that report virtual size mislead, and container limits apply to resident memory.</p>
        <p><strong>Real system.</strong> Use <code>jcmd VM.native_memory</code> and RSS, not VIRT, when sizing JVM containers.</p>
      </QA>
      <QA level="adv" q="Minor vs major faults: how would you tell if a slow service is paging?">
        <p><strong>Definition.</strong> A minor fault is satisfied without I/O; a major fault waits for disk.</p>
        <p><strong>Mechanism.</strong> Minor: first touch of a zero page, copy-on-write, page already in the page cache. Major: reading swap or a file page from disk.</p>
        <p><strong>Trade-off.</strong> Thousands of minor faults per second are normal; even tens of major faults per second on a latency-sensitive path hurt.</p>
        <p><strong>Real system.</strong> <code>/usr/bin/time -v</code>, <code>vmstat 1</code> (si/so), <code>sar -B</code> (majflt/s), or the majflt field in <code>/proc/&lt;pid&gt;/stat</code>.</p>
      </QA>

      <Callout kind="do" title="Optional extras: reading, lectures and simulators (after the exercises above)">
        <p>
          <strong>Read</strong> OSTEP ch 21 (Swapping: Mechanisms) and 22 (Swapping: Policies). <strong>Watch (optional, pick
          one):</strong> Mythili Vutukuru's lectures 7–11 (English), or the Gate Smashers paging and page-replacement videos
          (FIFO, LRU, Optimal, Belady's anomaly, thrashing; Hindi).
        </p>
        <p>
          <strong>paging-policy.py.</strong> Fill each table by hand first, then check with <code>-c</code>. The answers below
          are the ones worked out on this page. Then run <code>--policy=CLOCK -b 1</code> (one use bit, as on this page;
          the default is <code>-b 2</code>) with a few seeds (<code>-s 0</code>, <code>-s 1</code>, <code>-s 2</code>). The
          simulator's Clock picks its victim among the candidate pages at random, so expect its miss counts to differ from the
          hand trace and from seed to seed.
        </p>
        <p>
          <strong>Measure.</strong> In your ARM64 Ubuntu VM, compile <code>lazy.c</code> and run it under{" "}
          <code>/usr/bin/time -v</code>; check that minor faults ≈ touched bytes / 4096 (run <code>getconf PAGESIZE</code> first, and{" "}
          <code>cat /sys/kernel/mm/transparent_hugepage/enabled</code>: with <code>[always]</code>, huge pages make the count far smaller). Watch <code>vmstat 1</code> in another terminal while it runs.
        </p>
      </Callout>
      <Code
        id="ppol"
        file="Terminal"
        code={`python3 paging-policy.py -a 1,2,3,4,1,2,5,1,2,3,4,5 --policy=FIFO -C 3 -c
python3 paging-policy.py -a 1,2,3,4,1,2,5,1,2,3,4,5 --policy=FIFO -C 4 -c
python3 paging-policy.py -a 1,2,3,4,1,2,5,1,2,3,4,5 --policy=LRU  -C 3 -c
python3 paging-policy.py -a 1,2,3,4,1,2,5,1,2,3,4,5 --policy=OPT  -C 3 -c`}
      />
      <Rows
        title="Expected final stats (worked by hand on this page)"
        head={["command", "hits", "misses", "hit rate"]}
        rows={[
          ["FIFO -C 3", 3, 9, "25.00%"],
          ["FIFO -C 4", 2, 10, "16.67%"],
          ["LRU -C 3", 2, 10, "16.67%"],
          ["OPT -C 3", 5, 7, "41.67%"],
        ]}
        hl={[2]}
      />

      <Recap
        items={[
          <>Demand paging: valid pages may be on disk (present = 0); touching one causes a page fault and the instruction restarts.</>,
          <>Fault path: TLB miss → walk → not present → exception → frame (evict, write back if dirty) → disk read → PTE update → retry.</>,
          <><code>malloc(1 GB)</code> only reserves addresses; each first write is a minor fault. RSS grows page by page.</>,
          <>VSZ = reserved, RSS = resident. -Xmx8g reserves ~10 GB; idle it touches little, under load RSS nears heap + native memory.</>,
          <>On 1,2,3,4,1,2,5,1,2,3,4,5 with 3 frames: FIFO 9, LRU 10, OPT 7, Clock 9. FIFO with 4 frames: 10 (Belady).</>,
          <>Thrashing = working sets don't fit in RAM; fix by running fewer processes or adding memory.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can draw the page-fault path from TLB miss to restarted instruction without notes, and say minor vs major.</>,
          <>You fill the FIFO, LRU and OPT tables for 1,2,3,4,1,2,5,1,2,3,4,5 with 3 frames (9, 10, 7 misses) and show Belady with 4 frames (10).</>,
          <>You can explain why <code>malloc(1 GB)</code> succeeds instantly and predict lazy.c's RSS before and after touching pages.</>,
          <>You can explain why <code>-Xmx8g</code> shows about 10 GB virtual but little resident, using reserved / committed / resident.</>,
          <>You can define thrashing and the working set and say what an OS does about thrashing.</>,
          <>You solved this lesson's in-page Exercises before opening the solutions. Checking with paging-policy.py <code>-c</code> and measuring page faults with <code>/usr/bin/time -v</code> in the Linux lab are optional.</>,
          <>On 7,0,1,2,0,3,0,4,2,3,0,3,2 you get FIFO 10/7, LRU 9/6 and OPT 7/6 misses (3/4 frames), and you can count faults for row-major vs column-major array loops.</>,
        ]}
      />
    </>
  );
}

export const OS_MEMORY: CoreLesson[] = [
  {
    id: "address-spaces",
    title: "Address spaces and segmentation",
    module: "OS-4 · Memory",
    step: "OS-4",
    tier: 1,
    lede: "Why every process sees its own private memory: virtual addresses, base-and-bounds relocation, segmentation, fragmentation and free-space management, all on two copies of one program.",
    Body: AddressSpacesBody,
  },
  {
    id: "paging",
    title: "Paging and the TLB",
    module: "OS-4 · Memory",
    step: "OS-4",
    tier: 1,
    lede: "Translate addresses by hand through single-level, multi-level and segmented page tables, know every bit of a page-table entry, and compute TLB effective access time forwards, backwards and with page faults.",
    Body: PagingBody,
  },
  {
    id: "virtual-memory",
    title: "Virtual memory: page faults and replacement",
    module: "OS-4 · Memory",
    step: "OS-4",
    tier: 1,
    lede: "Watch real page faults as malloc(1 GB) gets touched, walk the fault path, and run FIFO, LRU, OPT and Clock on one reference string, Belady's anomaly and thrashing included.",
    Body: VirtualMemoryBody,
  },
];
