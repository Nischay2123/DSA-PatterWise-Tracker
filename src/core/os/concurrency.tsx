import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Figure, Flow, Gantt, OSTabs, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// OS-5 · Concurrency. Every C program was compiled with `clang -Wall -O0 -pthread` and run
// on a 10-core Apple Silicon Mac; Java with JDK 26. Outputs are real and, for races,
// vary from run to run. Linux-only tools (helgrind) are shown as labelled samples.

/* ------------------------------------------------------------------ */
/* Lesson 1: threads, races and locks                                  */
/* ------------------------------------------------------------------ */

const RACE = String.raw`#include <stdio.h>
#include <pthread.h>
#include <time.h>

#define N 1000000
int counter = 0;                       // shared by both threads

void *worker(void *arg) {
    for (int i = 0; i < N; i++)
        counter++;                     // load, add 1, store: three steps
    return NULL;
}

int main(void) {
    struct timespec a, b;
    clock_gettime(CLOCK_MONOTONIC, &a);
    pthread_t t1, t2;
    pthread_create(&t1, NULL, worker, NULL);
    pthread_create(&t2, NULL, worker, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    clock_gettime(CLOCK_MONOTONIC, &b);
    double ms = (b.tv_sec - a.tv_sec) * 1e3 + (b.tv_nsec - a.tv_nsec) / 1e6;
    printf("counter = %d (expected %d) in %.0f ms\n", counter, 2 * N, ms);
    return 0;
}`;

const ASM = `.main
.top
mov 2000, %ax    # load:  copy counter (memory address 2000) into register ax
add $1, %ax      # add:   ax = ax + 1 (only the register changes)
mov %ax, 2000    # store: copy ax back into counter
sub  $1, %bx     # loop bookkeeping: bx = iterations left
test $0, %bx
jgt .top
halt`;

const LOCKED = String.raw`#include <stdio.h>
#include <pthread.h>
#include <time.h>

#define N 1000000
int counter = 0;
pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;

void *worker(void *arg) {
    for (int i = 0; i < N; i++) {
        pthread_mutex_lock(&lock);   // only one thread past this line at a time
        counter++;                   // the critical section
        pthread_mutex_unlock(&lock);
    }
    return NULL;
}

int main(void) {
    struct timespec a, b;
    clock_gettime(CLOCK_MONOTONIC, &a);
    pthread_t t1, t2;
    pthread_create(&t1, NULL, worker, NULL);
    pthread_create(&t2, NULL, worker, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    clock_gettime(CLOCK_MONOTONIC, &b);
    double ms = (b.tv_sec - a.tv_sec) * 1e3 + (b.tv_nsec - a.tv_nsec) / 1e6;
    printf("counter = %d (expected %d) in %.0f ms\n", counter, 2 * N, ms);
    return 0;
}`;

const PETERSON = String.raw`#include <stdio.h>
#include <pthread.h>

#define N 1000000
volatile int flag[2] = {0, 0};   // flag[i] = 1: thread i wants to enter
volatile int turn = 0;           // whose turn it is to wait
int counter = 0;

void lock(int me) {
    int other = 1 - me;
    flag[me] = 1;                // I want in
    turn = other;                // but you go first if you also want in
    while (flag[other] == 1 && turn == other)
        ;                        // spin
}
void unlock(int me) { flag[me] = 0; }

void *worker(void *arg) {
    int me = *(int *)arg;
    for (int i = 0; i < N; i++) {
        lock(me);
        counter++;
        unlock(me);
    }
    return NULL;
}

int main(void) {
    pthread_t t[2];
    int id[2] = {0, 1};
    for (int i = 0; i < 2; i++) pthread_create(&t[i], NULL, worker, &id[i]);
    for (int i = 0; i < 2; i++) pthread_join(t[i], NULL);
    printf("counter = %d (expected %d)\n", counter, 2 * N);
    return 0;
}`;

const SPIN = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <pthread.h>
#include <stdatomic.h>
#include <time.h>

#define N 1000000                     // increments per thread
int counter = 0;

// 1. Test-and-set spinlock: atomically "set flag to 1, tell me what it was".
atomic_flag tas = ATOMIC_FLAG_INIT;
void tas_lock(void)   { while (atomic_flag_test_and_set(&tas)) ; }   // was 1? someone holds it: spin
void tas_unlock(void) { atomic_flag_clear(&tas); }

// 2. Compare-and-swap spinlock: "if it is 0, make it 1" as one step.
atomic_int cas = 0;
void cas_lock(void) {
    int expected = 0;
    while (!atomic_compare_exchange_weak(&cas, &expected, 1))
        expected = 0;                  // CAS failed and wrote the current value here: reset and retry
}
void cas_unlock(void) { atomic_store(&cas, 0); }

// 3. Mutex: a waiting thread sleeps in the kernel instead of spinning.
pthread_mutex_t mtx = PTHREAD_MUTEX_INITIALIZER;
void mtx_lock(void)   { pthread_mutex_lock(&mtx); }
void mtx_unlock(void) { pthread_mutex_unlock(&mtx); }

void (*lock)(void), (*unlock)(void);   // function pointers: main points them at one pair above

void *worker(void *arg) {
    for (int i = 0; i < N; i++) { lock(); counter++; unlock(); }
    return NULL;
}

int main(int argc, char **argv) {
    if (argc < 3 || atoi(argv[2]) < 1 || atoi(argv[2]) > 64) {
        fprintf(stderr, "usage: ./spin mutex|tas|cas THREADS(1-64)\n");
        return 1;
    }
    const char *kind = argv[1];
    int threads = atoi(argv[2]);
    if (!strcmp(kind, "tas"))      lock = tas_lock, unlock = tas_unlock;
    else if (!strcmp(kind, "cas")) lock = cas_lock, unlock = cas_unlock;
    else                           lock = mtx_lock, unlock = mtx_unlock;

    struct timespec a, b;
    clock_gettime(CLOCK_MONOTONIC, &a);
    pthread_t t[64];
    for (int i = 0; i < threads; i++) pthread_create(&t[i], NULL, worker, NULL);
    for (int i = 0; i < threads; i++) pthread_join(t[i], NULL);
    clock_gettime(CLOCK_MONOTONIC, &b);
    double ms = (b.tv_sec - a.tv_sec) * 1e3 + (b.tv_nsec - a.tv_nsec) / 1e6;
    printf("%-5s %2d threads: counter = %8d  %5.0f ms\n", kind, threads, counter, ms);
    return 0;
}`;

const LOCAL = String.raw`#include <stdio.h>
#include <pthread.h>
#include <time.h>

#define N 1000000
int counter = 0;
pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;

void *worker(void *arg) {
    int mine = 0;                    // private: lives on this thread's stack
    for (int i = 0; i < N; i++)
        mine++;                      // no sharing, no lock needed
    pthread_mutex_lock(&lock);       // lock once, not a million times
    counter += mine;
    pthread_mutex_unlock(&lock);
    return NULL;
}

int main(void) {
    struct timespec a, b;
    clock_gettime(CLOCK_MONOTONIC, &a);
    pthread_t t1, t2;
    pthread_create(&t1, NULL, worker, NULL);
    pthread_create(&t2, NULL, worker, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    clock_gettime(CLOCK_MONOTONIC, &b);
    double ms = (b.tv_sec - a.tv_sec) * 1e3 + (b.tv_nsec - a.tv_nsec) / 1e6;
    printf("counter = %d (expected %d) in %.0f ms\n", counter, 2 * N, ms);
    return 0;
}`;

const TRACE_HEAD = ["#", "thread", "instruction", "T1's ax", "T2's ax", "counter @2000"];
const TRACE = [
  [1, "T1", "mov 2000, %ax", 0, "–", 0],
  [2, "T1", "add $1, %ax", 1, "–", 0],
  [3, "T2", "mov 2000, %ax", "1 (saved)", 0, 0],
  [4, "T2", "add $1, %ax", "1 (saved)", 1, 0],
  [5, "T1", "mov %ax, 2000", 1, "1 (saved)", 1],
  [6, "T2", "mov %ax, 2000", "1 (saved)", 1, 1],
];
const trace = (n: number) => <Rows head={TRACE_HEAD} rows={TRACE.slice(0, n)} hl={[n]} />;

function ThreadsLocksBody() {
  return (
    <>
      <Scenario
        title="Two threads, one counter, a million increments each"
        cast={[
          ["counter", "a global int that both threads read and write"],
          ["T1, T2", "two threads of one process; each runs worker(), which does counter++ one million times"],
          ["ax", "a CPU register. Each thread has its own copy, saved and restored on every switch"],
          ["mutex", "the lock that fixes the bug"],
          ["expected", "2,000,000. Watch what we really get"],
        ]}
      >
        <p>
          The simplest concurrent program you can write: two threads add 1 to the same variable, a million times each. The
          answer should be 2,000,000. It isn't, and it changes every run. This lesson explains exactly why, fixes it with a
          lock, and then looks inside the lock: how hardware instructions make it work. (Building a lock from plain loads and
          stores, Peterson's algorithm, is an optional extra.)
        </p>
      </Scenario>

      <h2>Threads: what is shared and what isn't</h2>
      <p>
        You met threads in the <a href="#/os/process">process lesson</a>; here is the short version, then the bug they
        bring. A <strong>thread</strong> is an independent flow of execution inside a process. Threads of one process{" "}
        <strong>share</strong> the address space (code, globals such as <code>counter</code>, the heap) and open files.
        Each thread has its <strong>own</strong> program counter, registers and stack. The OS keeps these in a thread
        control block (TCB), the per-thread cousin of the PCB.
      </p>
      <Figure caption={<>One process, two threads. Everything on the left is shared; each thread's registers (including <code>ax</code>) and stack are private. That is why two threads can both touch <code>counter</code>.</>}>
        <Svg w={680} h={270} label="Shared address space with two thread stacks and private registers">
          <Box x={20} y={20} w={300} h={236} dashed />
          <T x={170} y={40} kind="lab">one address space (shared)</T>
          <Box x={40} y={50} w={260} h={34} tone="blue" title="code: worker()" />
          <Box x={40} y={90} w={260} h={34} tone="green" title="data: counter" />
          <Box x={40} y={130} w={260} h={34} title="heap" />
          <Box x={40} y={170} w={260} h={34} tone="amber" title="stack of T1" />
          <Box x={40} y={210} w={260} h={34} tone="amber" title="stack of T2" />
          <Box x={400} y={60} w={250} h={76} tone="accent" title="T1 (TCB)" sub={["own PC, SP, registers", "ax = T1's copy"]} />
          <Box x={400} y={160} w={250} h={76} tone="accent" title="T2 (TCB)" sub={["own PC, SP, registers", "ax = T2's copy"]} />
          <Arrow from={[400, 110]} to={[300, 187]} tone="accent" head="accent" />
          <Arrow from={[400, 210]} to={[300, 227]} tone="accent" head="accent" />
        </Svg>
      </Figure>
      <Points>
        <li>Switching between two threads of the same process keeps the page table, so there is no TLB flush: cheaper than a process switch.</li>
        <li><strong>Concurrency</strong>: several tasks in progress at once, possibly taking turns on one core. <strong>Parallelism</strong>: literally running at the same instant on different cores. Our bug appears in both cases.</li>
      </Points>
      <p>
        Two pthread calls do all the thread work in this lesson. <code>pthread_create(&amp;t1, NULL, worker, NULL)</code> is
        Java's <code>t1 = new Thread(worker); t1.start();</code>: its arguments are where to store the new thread's id, the
        thread attributes (<code>NULL</code> = defaults), the function the thread runs, and the one <code>void *</code>{" "}
        argument handed to that function. <code>pthread_join(t1, NULL)</code> is <code>t1.join()</code>: wait until t1
        finishes; the second argument can receive the function's return value. Compile with <code>-pthread</code>.
      </p>
      <Code
        id="race"
        file="race.c"
        code={RACE}
        output={`counter = 1034870 (expected 2000000) in 3 ms
counter = 1030204 (expected 2000000) in 3 ms
counter = 1076100 (expected 2000000) in 2 ms
counter = 1020157 (expected 2000000) in 2 ms`}
        note="Real runs on a 10-core Mac, compiled with clang -Wall -O0 -pthread. Every run gives a different wrong answer; here about half the increments vanished."
      />

      <h2>Why counter++ is not atomic</h2>
      <p>
        <code>counter++</code> looks like one step but the CPU does three: <strong>load</strong> counter into a register,{" "}
        <strong>add</strong> 1 to the register, <strong>store</strong> the register back. Here is what clang really emits on
        this Mac:
      </p>
      <Code
        id="arm"
        file="inc.s (clang -O0 -S, ARM64)"
        lang="text"
        code={`ldr	w8, [x9]        ; load counter into register w8
add	w8, w8, #1      ; add 1 (only the register changes)
str	w8, [x9]        ; store w8 back into counter`}
        note="Real compiler output for counter++ (comments added). On x86-64 it is movl / addl / movl: the same three steps."
      />
      <p>
        A timer interrupt can switch threads between any two instructions. OSTEP's <code>x86.py</code> simulator models this
        with a tiny assembly language; its program <code>looping-race-nolock.s</code> is exactly our loop. Run it with two
        threads, one iteration each (<code>bx=1</code>), counter starting at 0, and a switch every 2 instructions (
        <code>-i 2</code>):
      </p>
      <Stepper code="asm" after={<Code id="asm" file="looping-race-nolock.s (x86.py)" lang="text" code={ASM} />}>
        <Step line={3} caption={<>T1 loads counter (0) into <b>its</b> ax.</>}>{trace(1)}</Step>
        <Step line={4} caption={<>T1 adds 1: T1's ax = 1. Memory still holds 0. Two instructions done: the timer fires, the OS saves T1's registers (ax = 1) in T1's TCB and switches to T2.</>}>{trace(2)}</Step>
        <Step line={3} caption={<>T2 loads counter. Memory still says <b>0</b>, because T1 never stored its 1.</>}>{trace(3)}</Step>
        <Step line={4} caption={<>T2 adds 1: T2's ax = 1. Switch back to T1; the OS restores T1's ax = 1.</>}>{trace(4)}</Step>
        <Step line={5} caption={<>T1 stores its ax: counter = 1.</>}>{trace(5)}</Step>
        <Step line={5} caption={<>T2 stores its ax: counter = 1 again. Two increments ran, counter went up by one: a <b>lost update</b>. Do this a million times and you get our ~1,000,000.</>}>{trace(6)}</Step>
      </Stepper>
      <Flow
        caption={<>The same interleaving as a timeline. The window between T1's load and T1's store is where T2 must not run.</>}
        chart={`sequenceDiagram
  participant T1
  participant M as counter (memory)
  participant T2
  T1->>M: load 0 into T1.ax
  T1->>T1: T1.ax = 1
  Note over T1,T2: timer interrupt, switch to T2
  T2->>M: load 0 into T2.ax
  T2->>T2: T2.ax = 1
  Note over T1,T2: switch back to T1
  T1->>M: store 1
  Note over T1,T2: switch to T2
  T2->>M: store 1 (overwrites, one update lost)`}
      />
      <h3>How wrong can the answer be?</h3>
      <p>
        With 2 threads that each do N increments, the final counter can be <strong>anywhere from 2 to 2N</strong> (for N ≥ 2).
        2N is the lucky case: no switch ever lands inside a load-add-store. The surprise is the bottom. Here is the schedule
        that gives 2:
      </p>
      <Rows
        title="The worst schedule (N increments each)"
        head={["step", "what runs", "counter after"]}
        rows={[
          [1, "T1 loads 0 into its ax, then is switched out", 0],
          [2, "T2 runs N − 1 full increments", "N − 1"],
          [3, "T1 stores its stale ax + 1, wiping out all of T2's work", 1],
          [4, "T2 starts its last increment: loads 1, then is switched out", 1],
          [5, "T1 runs its remaining N − 1 increments", "N"],
          [6, "T2 stores its stale 1 + 1, wiping out all of T1's work", 2],
        ]}
        hl={[6]}
        note="Checked by trying every interleaving for N = 2 and N = 3 (min 2, max 4 and 6). With N = 1 the range is 1 to 2."
      />
      <p>
        You will never see 2 in a real run, because it needs very unlucky timing; you saw about 1,000,000. But "the answer
        can be anything in [2, 2N]" is what an exam expects.
      </p>
      <Points>
        <li><strong>Race condition</strong>: the result depends on the timing of threads. Here, on where the switch lands.</li>
        <li><strong>Critical section</strong>: code that touches shared data and must not run in two threads at once: the load-add-store.</li>
        <li><strong>Mutual exclusion</strong>: guaranteeing at most one thread is inside the critical section.</li>
        <li><strong>Atomic</strong>: happens all at once or not at all, as seen by every other thread.</li>
      </Points>
      <Callout kind="trap" title="Trap: volatile does not make ++ atomic">
        <p>
          <code>volatile int counter</code> only stops the compiler from caching the value in a register; it is still load,
          add, store, and still loses updates. The same goes for Java: <code>count++</code> on a <code>volatile</code> field is
          not atomic. Use a lock or an atomic type (<code>atomic_int</code> in C, <code>AtomicInteger</code> in Java).
        </p>
      </Callout>

      <h2>Fixing it with a mutex</h2>
      <p>
        A <strong>mutex</strong> (mutual-exclusion lock) has two operations: <code>lock</code> (wait until free, then take it)
        and <code>unlock</code>. Wrap the critical section:
      </p>
      <Code
        id="locked"
        file="locked.c"
        code={LOCKED}
        hl="11-13"
        output={`counter = 2000000 (expected 2000000) in 14 ms
counter = 2000000 (expected 2000000) in 13 ms
counter = 2000000 (expected 2000000) in 14 ms`}
        note="Real runs. Correct every time, but about 6× slower than the broken 2–3 ms."
      />
      <p>
        Why slower: every lock and unlock is an atomic instruction, the cache line holding the lock (the small block of
        memory a core caches as one unit) bounces between the two cores' caches, and the threads now take turns instead of running together. Keep critical sections short, and lock as rarely as
        you can. Here the real fix is for each thread to count in a local variable and add it to <code>counter</code> once, under
        the lock, at the end.
      </p>

      <h2>The critical-section problem: three requirements</h2>
      <p>Why does the mutex work, and what would any other lock have to do? Every correct solution to the critical-section problem must guarantee:</p>
      <Points>
        <li><strong>Mutual exclusion</strong>: if T1 is inside, T2 is not.</li>
        <li><strong>Progress</strong>: if nobody is inside and someone wants in, one of the threads that want in gets in, soon. Threads not interested can't block the decision.</li>
        <li><strong>Bounded waiting</strong>: once T2 asks, there is a limit on how many times T1 can enter before T2 does. No thread starves.</li>
      </Points>
      <Table
        head={["Attempt", "Mutual exclusion", "Progress", "Bounded waiting", "Problem"]}
        rows={[
          ["Disable interrupts", "✓ (1 CPU only)", "✓", "✓", "useless on multi-core; a privileged instruction, so user code can't (priv.c got SIGILL)"],
          ["Strict alternation (turn only)", "✓", "✗", "✓", "T1 can't enter twice in a row even if T2 never wants to"],
          ["Flags only (flag[me] = 1, wait while flag[other])", "✓", "✗", "✓", "both set flags → both wait forever"],
          ["Peterson (flags + turn)", "✓", "✓", "✓", "breaks on modern CPUs unless you add fences (optional section below)"],
          ["Test-and-set spinlock (below)", "✓", "✓", "✗", "an unlucky thread can lose every race"],
          ["Ticket lock (optional section below)", "✓", "✓", "✓", "still spins"],
        ]}
      />

      <Deep title="Peterson's algorithm, and why it breaks on your laptop (optional)">
      <p>
        This section answers a puzzle: can you build a lock out of plain loads and stores, with no special hardware? It is
        a classic exam topic, but nothing later in the course depends on it.
      </p>
      <p>
        Peterson's algorithm builds a two-thread lock from two variables:{" "}
        <code>flag[i]</code> ("thread i wants in") and <code>turn</code> ("who should wait if both want in"). To enter,
        raise your flag, politely give the turn away, then wait only while the other thread wants in <em>and</em> has the
        turn.
      </p>
      <Points>
        <li><strong>Mutual exclusion</strong>: if both wait at the loop, <code>turn</code> holds one value, so exactly one of them gets through.</li>
        <li><strong>Progress</strong>: if the other thread doesn't want in, its flag is 0 and you enter at once.</li>
        <li><strong>Bounded waiting</strong>: when the other thread comes back, it sets <code>turn</code> to you, so you go next. You wait at most one turn.</li>
      </Points>
      <Code
        id="pet"
        file="peterson.c"
        code={PETERSON}
        hl="9-16"
        output={`counter = 2000000 (expected 2000000)
counter = 1999995 (expected 2000000)
counter = 1999999 (expected 2000000)
counter = 1999999 (expected 2000000)
counter = 1999970 (expected 2000000)
counter = 1999996 (expected 2000000)`}
        note="Real runs on Apple Silicon (ARM64). Over 30 runs, 21 gave a wrong total: mutual exclusion failed a handful of times per run."
      />
      <p>
        The proof assumed every thread sees memory operations in program order. Modern CPUs don't promise that: a core puts
        its stores into a private <strong>store buffer</strong> and lets later loads run before those stores reach memory.
        x86 allows exactly this store→load reordering too, so Peterson fails on Intel and AMD chips as well; ARM reorders
        even more. So this happens:
      </p>
      <Flow
        caption={<>Both stores are still sitting in their cores' store buffers when both loads run. Each thread sees the other's flag as 0 and walks in.</>}
        chart={`sequenceDiagram
  participant T1 as T1 (core 1)
  participant M as memory
  participant T2 as T2 (core 2)
  T1->>T1: flag[0] = 1 (in store buffer)
  T2->>T2: flag[1] = 1 (in store buffer)
  T1->>M: load flag[1]
  M-->>T1: 0, so enter
  T2->>M: load flag[0]
  M-->>T2: 0, so enter
  Note over T1,T2: both inside the critical section
  T1->>M: buffered stores drain, too late`}
      />
      <p>
        The fix is to forbid that reordering. With C11 atomics every access is <em>sequentially consistent</em> (the compiler
        adds the needed barrier instructions):
      </p>
      <Code
        id="petfix"
        lang="c" file="peterson_atomic.c (changes only)"
        code={`#include <stdatomic.h>
_Atomic int flag[2] = {0, 0};   // was: volatile int flag[2]
_Atomic int turn = 0;            // was: volatile int turn`}
        output={`counter = 2000000 (expected 2000000)
counter = 2000000 (expected 2000000)
counter = 2000000 (expected 2000000)`}
        note="Real runs: 0 wrong out of 30. A full fence (atomic_thread_fence(memory_order_seq_cst)) after turn = other also fixed it. In Java you'd need two volatile int fields (or an AtomicIntegerArray) plus volatile int turn: a volatile int[] only makes the array reference volatile, not its elements."
      />
      <Callout kind="modern" title="Peterson today">
        <p>
          Peterson is a teaching tool: it works only for two threads, spins, and needs fences anyway. Real locks are built on
          atomic hardware instructions, next.
        </p>
      </Callout>
      </Deep>

      <h2>Hardware help: test-and-set and compare-and-swap</h2>
      <p>
        How can a mutex make "check that it's free, then take it" safe, when that is itself two steps? The CPU helps. An{" "}
        <strong>atomic instruction</strong> does a read-modify-write as one indivisible step, even across cores (the hardware
        keeps every other core off that memory until it finishes). What two of them do, written as C. Test-and-set is also called{" "}
        <strong>TSL</strong> (test-and-set-lock), as Tanenbaum and Gate Smashers call it:
      </p>
      <Code
        id="tasdef"
        file="semantics (pseudo-code: each runs as ONE indivisible step)"
        lang="c"
        code={`int TestAndSet(int *p) {              // x86: xchg, ARM: swp
    int old = *p;
    *p = 1;
    return old;                         // 0 means "it was free and now it's mine"
}

int CompareAndSwap(int *p, int expected, int new) {   // x86: lock cmpxchg
    int old = *p;
    if (old == expected) *p = new;      // only if nobody changed it meanwhile
    return old;
}`}
      />
      <Flow
        caption={<>A test-and-set spinlock. The test and the set can't be split, so two threads can never both see 0.</>}
        chart={`flowchart TD
  S["T1 wants the lock"] --> TS{"TestAndSet(flag)<br/>returned 0?"}
  TS -- "yes: it was free,<br/>now it is 1" --> CS["critical section<br/>counter++"]
  TS -- "no: someone holds it" --> TS
  CS --> U["unlock: flag = 0"]`}
      />
      <Deep title="Measured: spinlocks vs a mutex, a fair ticket lock, and the ABA problem (optional)">
      <p>
        spin.c runs the same counter loop with three locks: a test-and-set spinlock, a compare-and-swap spinlock and a mutex.
        Run it as <code>./spin tas 16</code> (lock kind, number of threads).
      </p>
      <Code
        id="spin"
        file="spin.c"
        code={SPIN}
        hl="11-23"
        output={`mutex  2 threads: counter =  2000000     13 ms
mutex 16 threads: counter = 16000000    241 ms
tas    2 threads: counter =  2000000     32 ms
tas   16 threads: counter = 16000000   7663 ms
cas    2 threads: counter =  2000000     35 ms
cas   16 threads: counter = 16000000   5764 ms`}
        note="Real runs (./spin mutex 2, ./spin tas 16, …) on a 10-core Mac. Timings vary by run; the 16-thread spinlock numbers swing by a second or more."
      />
      <p>
        The same runs under <code>/usr/bin/time -p</code>, which also reports the CPU time the process burned:
      </p>
      <Table
        head={["Lock", "Threads", "Wall time", "CPU time (user + sys)", "What happened"]}
        rows={[
          ["mutex", "2", "13 ms", "0.02 s", "short waits, cheap"],
          ["test-and-set spin", "2", "32 ms", "0.06 s", "fine: 2 threads, 10 cores"],
          ["mutex", "16", "241 ms", "2.07 s", "waiters sleep in the kernel"],
          ["test-and-set spin", "16", "7663 ms", "64.1 s", "16 threads on 10 cores spin while the holder is descheduled"],
          ["compare-and-swap spin", "16", "5764 ms", "42.1 s", "same problem"],
        ]}
      />
      <p>
        The mutex's 2 s of CPU is mostly kernel time (1.88 s sys) spent putting 15 waiters to sleep and waking them, a
        million times over. Sleeping isn't free, but here it was about 30× cheaper than spinning.
      </p>
      <p>
        Test-and-set and CAS spinlocks are unfair: whichever core happens to win the race gets the lock, so an unlucky thread
        can lose again and again (no bounded waiting). A <strong>ticket lock</strong> fixes this with a third atomic
        instruction, <strong>fetch-and-add</strong> (atomically add 1 and return the old value). Each arriving thread takes
        the next ticket number, and the lock serves tickets strictly in arrival order, like the token machine at a bank:
      </p>
      <Code
        id="ticket"
        lang="c"
        file="ticket.c (the lock part; around it is locked.c with lock()/unlock() in place of the mutex, minus the timing)"
        code={`// Ticket lock: like the token machine at a bank counter.
atomic_int next_ticket = 0;            // the next token to hand out
atomic_int now_serving = 0;            // the token being served

void lock(void) {
    int my = atomic_fetch_add(&next_ticket, 1);   // take a token: returns the old value, adds 1
    while (atomic_load(&now_serving) != my)
        ;                                         // spin until my number is called
}
void unlock(void) { atomic_fetch_add(&now_serving, 1); }   // call the next number`}
        output={`counter = 2000000 (expected 2000000)
counter = 2000000 (expected 2000000)
counter = 2000000 (expected 2000000)`}
        note="Real runs. A thread that took ticket 7 waits for at most the threads holding tickets before it: bounded waiting. It still spins, so the spin-vs-sleep trade-off below applies to it too."
      />
      <h3>The ABA problem with compare-and-swap</h3>
      <p>
        CAS asks one question: "is the value still what I saw?" It cannot ask "did anything happen meanwhile?". Suppose T1
        reads the top of a lock-free stack: node <strong>A</strong>. Before T1's CAS runs, T2 pops A, pops B, and pushes A
        back (the same address, maybe reused memory). T1's CAS sees A again, succeeds, and sets the top to B, a node that is
        no longer on the stack.
      </p>
      <p>
        The value went A → B → A, so CAS was fooled. Fixes: pair the pointer with a version counter that every change bumps
        (Java's <code>AtomicStampedReference</code>), or make sure a node's memory is never reused while some thread may still
        be looking at it (garbage collection in Java does this for you).
      </p>
      </Deep>

      <h2>Spinlock vs mutex: spin or sleep?</h2>
      <p>
        A spinlock waits by looping on TestAndSet. A mutex waits by asking the kernel to put the thread to sleep. Which is
        better depends on how long the lock is held:
      </p>
      <p>
        Measured on a 10-core Mac with 16 threads (details in the optional box above): the spinlock took 7.7 s and burned 64
        s of CPU time; the mutex took 0.24 s. With 2 threads both were fast.
      </p>
      <Compare>
        <Side title="Spinlock: loop until free">
          <Points>
            <li>No system call, no sleep: the fastest handover when the lock is held for a few nanoseconds.</li>
            <li>Burns a whole core while waiting. If the holder is preempted, waiters spin for a full time slice.</li>
            <li>Use: tiny critical sections, threads ≤ cores, code that may not sleep (kernel interrupt handlers).</li>
          </Points>
        </Side>
        <Side title="Mutex: sleep until woken">
          <Points>
            <li>A waiter asks the kernel to put it to sleep; unlock wakes it. No CPU burned spinning (the kernel work of sleeping and waking still costs some).</li>
            <li>Sleeping and waking costs a system call and a context switch (microseconds).</li>
            <li>Use: anything that may be held for a while, or more threads than cores. The default choice.</li>
          </Points>
        </Side>
      </Compare>
      <Callout kind="modern" title="Real mutexes are both">
        <p>
          A Linux <code>pthread_mutex</code> is built on a <strong>futex</strong> ("fast user-space mutex"): lock is one CAS in
          user space when the lock is free (no system call at all), and only a contended lock calls into the kernel to sleep.
          glibc's default mutex does <em>not</em> spin: if the CAS finds the lock taken, it goes to sleep straight away. Only the
          adaptive type (<code>PTHREAD_MUTEX_ADAPTIVE_NP</code>, a glibc extension) spins for a short while first. Some other
          locks spin briefly before sleeping by default (two-phase or adaptive locks); the JVM's <code>synchronized</code> does.{" "}
          <code>AtomicInteger.incrementAndGet()</code> is a CAS loop (or a single atomic add instruction on newer CPUs).
        </p>
      </Callout>

      <h2>Locked data structures, briefly</h2>
      <Points>
        <li><strong>One big lock</strong> around the whole structure: simple and correct; doesn't scale, as locked.c showed.</li>
        <li><strong>Approximate (sloppy) counter</strong>: each core counts locally and adds to the global counter every S increments. Reads are slightly stale; throughput scales. Java's <code>LongAdder</code> is this idea.</li>
        <li><strong>Hash table with a lock per bucket</strong>: threads touching different buckets never wait for each other. <code>ConcurrentHashMap</code> works like this (per-bin locks plus CAS).</li>
        <li><strong>Hand-over-hand locking</strong> on a linked list (lock the next node before releasing the current) sounds parallel but is usually slower than one lock because of the lock traffic.</li>
        <li>Rule: start with one lock, measure, and split only the hot spot.</li>
      </Points>

      <h2>Finding races with tools</h2>
      <p>You can't find races by staring at output. Race detectors watch every memory access instead:</p>
      <Code
        id="tsan"
        file="Terminal"
        code={`clang -O0 -g -fsanitize=thread -pthread race.c -o race_tsan && ./race_tsan`}
        output={`==================
WARNING: ThreadSanitizer: data race (pid=91557)
  Write of size 4 at 0x000100ac4000 by thread T2:
    #0 worker race.c:10 (race_tsan:arm64+0x1000006b4)

  Previous write of size 4 at 0x000100ac4000 by thread T1:
    #0 worker race.c:10 (race_tsan:arm64+0x1000006b4)

  Location is global 'counter' at 0x000100ac4000 (race_tsan+0x100008000)
  ...
SUMMARY: ThreadSanitizer: data race race.c:10 in worker
==================
counter = 1004284 (expected 2000000) in 295 ms
ThreadSanitizer: reported 1 warnings`}
        note="Real run on macOS (thread-creation stacks trimmed). It names the variable, the line and both threads. Also works with gcc/clang on Linux."
      />
      <Code
        id="helgrind"
        file="Terminal"
        code={`gcc -g -pthread race.c -o race && valgrind --tool=helgrind ./race`}
        output={`==4117== Possible data race during read of size 4 at 0x10C014 by thread #3
==4117== Locks held: none
==4117==    at 0x1091C9: worker (race.c:10)
==4117==    by 0x485396A: ??? (in /usr/libexec/valgrind/vgpreload_helgrind-arm64-linux.so)
==4117==    by 0x4908AC2: start_thread (pthread_create.c:442)
==4117==
==4117== This conflicts with a previous write of size 4 by thread #2
==4117== Locks held: none
==4117==    at 0x1091D2: worker (race.c:10)
==4117==  Address 0x10c014 is 0 bytes inside data symbol "counter"
...
==4117== ERROR SUMMARY: 2 errors from 2 contexts (suppressed: 0 from 0)`}
        note="Sample output in an Ubuntu ARM64 VM, trimmed; your PIDs and addresses will differ (on an x86-64 machine the path says amd64-linux). valgrind does not run on Apple-Silicon macOS, so do this one in your VM."
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="One thread" tag="race" q="Change race.c to create only T1 (and join only T1). What does it print?">
        <p>Exactly <code>counter = 1000000</code>, every time. With one thread there is nobody to interleave with; a race needs two threads touching the same data, at least one writing.</p>
      </Trap>
      <Trap n={2} title="volatile to the rescue?" tag="atomicity" q="Declare counter as volatile int and run race.c again. Fixed?">
        <p>No. Still a load, an add and a store; still lost updates. <code>volatile</code> controls compiler caching, not atomicity.</p>
      </Trap>
      <Trap n={3} title="Switch less often" tag="x86.py" q="looping-race-nolock.s, two threads, bx=1, counter starting at 0, but -i 3 (switch every 3 instructions). Final counter?">
        <p><strong>2</strong>. T1 runs load, add and store before the first switch, so T2 loads 1. With -i 1 or -i 2 the answer is 1. Check with <code>-c</code>.</p>
      </Trap>
      <Trap n={4} title="More spinners than cores" tag="spinlock" q="./spin tas 16 on a 10-core machine: roughly how does it compare with ./spin mutex 16?">
        <p>Far slower: 7.7 s vs 0.24 s here, burning 64 s of CPU. Threads spin on cores while the lock holder waits for a core.</p>
      </Trap>

      <h2>Your turn</h2>
      <Exercise
        title="How low can it go?"
        hint={<>Follow the six-step worst schedule in "How wrong can the answer be?" with N = 5.</>}
        solution={
          <>
            <p><strong>Anywhere from 2 to 10.</strong> 10 when no switch lands inside an increment. 2 with this schedule:</p>
            <Points>
              <li>T1 loads 0 and is switched out. T2 does 4 full increments: counter = 4.</li>
              <li>T1 stores 0 + 1: counter = 1 (T2's 4 are lost). T2 loads 1 for its 5th increment and is switched out.</li>
              <li>T1 does its other 4 increments: counter = 5. T2 stores 1 + 1: counter = <strong>2</strong>.</li>
            </Points>
          </>
        }
      >
        <p>Two threads each run <code>counter++</code> 5 times; counter starts at 0. What are the smallest and largest possible final values? Give a schedule for the smallest.</p>
      </Exercise>
      <Exercise
        title="All possible values"
        hint={<>Each statement is load, add, store. Ask: who stores last, and what did that thread load?</>}
        solution={
          <Rows
            head={["schedule", "final x"]}
            rows={[
              ["T1 runs fully, then T2 (or T2 then T1)", 3],
              ["both load 0; T1 stores 1, then T2 stores 2", 2],
              ["both load 0; T2 stores 2, then T1 stores 1", 1],
            ]}
            note="So x ∈ {1, 2, 3}: minimum 1, maximum 3. Checked by trying every interleaving."
          />
        }
      >
        <p>
          <code>x = 0</code>. Thread T1 runs <code>x = x + 1</code>; thread T2 runs <code>x = x + 2</code>. No locks. List
          every possible final value of x.
        </p>
      </Exercise>
      <Exercise
        title="Write it: correct and fast"
        hint={<>Give each thread a private local variable. Only the final add touches shared memory.</>}
        solution={
          <Code
            id="local"
            file="local.c"
            code={LOCAL}
            hl="10-15"
            output={`counter = 2000000 (expected 2000000) in 3 ms
counter = 2000000 (expected 2000000) in 2 ms
counter = 2000000 (expected 2000000) in 2 ms`}
            note="Real runs on the same Mac: correct every time, and as fast as the broken race.c (2–3 ms) instead of locked.c's 13–14 ms."
          />
        }
      >
        <p>
          Change race.c so the answer is always 2,000,000, but the program locks the mutex only <strong>once per thread</strong>
          instead of a million times. Compile with <code>clang -Wall -O0 -pthread</code> (or <code>gcc</code> in Linux / WSL2)
          and compare the time with locked.c.
        </p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="Process vs thread: what is shared?">
        <p><strong>Definition.</strong> A process is a running program with its own address space; a thread is a flow of execution inside a process.</p>
        <p><strong>Mechanism.</strong> Threads share code, globals, heap and open files; each has its own PC, registers and stack (kept in its TCB).</p>
        <p><strong>Trade-off.</strong> Threads are cheaper to create and switch (no page-table change) and share data easily, but a bug or crash in one affects all, and shared data needs locks.</p>
        <p><strong>Real system.</strong> Chrome uses processes per site for isolation; a Java web server uses a thread pool inside one JVM process.</p>
      </QA>
      <QA level="basic" q="What is a race condition? Why isn't counter++ atomic?">
        <p><strong>Definition.</strong> A race condition is when the result depends on the timing of threads.</p>
        <p><strong>Mechanism.</strong> counter++ is load, add, store; a switch between load and store lets another thread load the old value, so one update is lost (our run: ~1.03M instead of 2M).</p>
        <p><strong>Trade-off.</strong> A lock or atomic fixes it at a cost (locked.c was ~6× slower); avoiding sharing (local counters) is faster still.</p>
        <p><strong>Real system.</strong> Lost updates in hit counters and inventory counts; the database version is the "lost update" anomaly in <a href="#/dbms/isolation">DB-3</a>.</p>
      </QA>
      <QA level="basic" q="What are the three requirements of a critical-section solution?">
        <p><strong>Definition.</strong> Mutual exclusion, progress, bounded waiting.</p>
        <p><strong>Mechanism.</strong> At most one inside; if it's free and someone wants in, someone gets in; a waiting thread is overtaken only a bounded number of times.</p>
        <p><strong>Trade-off.</strong> A simple test-and-set spinlock gives the first two but not bounded waiting; a ticket lock adds fairness at some cost.</p>
        <p><strong>Real system.</strong> Linux replaced its plain spinlocks with ticket and then queued spinlocks to get fairness on many-core machines.</p>
      </QA>
      <QA level="mid" q="Explain Peterson's solution. Does it work on modern CPUs?">
        <p><strong>Definition.</strong> A two-thread lock using a flag per thread and a shared turn variable.</p>
        <p><strong>Mechanism.</strong> flag[me] = 1; turn = other; wait while flag[other] and turn == other. Ties are broken by turn, so it gives all three requirements.</p>
        <p><strong>Trade-off.</strong> It needs sequentially consistent memory. CPUs with store buffers let a thread's load pass its own earlier store, so both can enter; our ARM run lost updates in 21 of 30 runs until flag and turn became C11 atomics.</p>
        <p><strong>Real system.</strong> Nobody ships it; real locks use atomic instructions, and Java/C++ memory models (volatile, seq_cst atomics) exist precisely to forbid these reorderings.</p>
      </QA>
      <QA level="mid" q="What are test-and-set and compare-and-swap? Build a spinlock.">
        <p><strong>Definition.</strong> Atomic read-modify-write instructions: TAS sets a word to 1 and returns the old value; CAS writes a new value only if the word still equals the expected one.</p>
        <p><strong>Mechanism.</strong> lock: <code>while (TestAndSet(&amp;flag)) ;</code> unlock: <code>flag = 0</code>. With CAS: loop until CAS(&amp;flag, 0, 1) succeeds.</p>
        <p><strong>Trade-off.</strong> Correct and fast for short holds, but they spin and are unfair. CAS is more general: it's the basis of lock-free stacks, queues and counters. Its catch is the ABA problem: CAS only checks that the value is the same as before, so a change from A to B and back to A goes unnoticed; a version counter next to the value fixes it.</p>
        <p><strong>Real system.</strong> x86 <code>lock cmpxchg</code>, ARM <code>ldaxr/stlxr</code> or <code>cas</code>; Java <code>AtomicInteger.compareAndSet</code>.</p>
      </QA>
      <QA level="mid" q="Spinlock vs mutex: when would you use each?">
        <p><strong>Definition.</strong> A spinlock busy-waits; a mutex puts waiters to sleep.</p>
        <p><strong>Mechanism.</strong> Spinning costs CPU but no system call; sleeping frees the CPU but costs a context switch on each handover.</p>
        <p><strong>Trade-off.</strong> Spin only if the hold time is shorter than a context switch and threads ≤ cores. Our run: 16 spinning threads on 10 cores took 7.7 s and 64 CPU-seconds vs 0.24 s for a mutex.</p>
        <p><strong>Real system.</strong> The Linux kernel uses spinlocks where it can't sleep. User space uses futex-based mutexes: glibc's default type sleeps as soon as it finds the lock taken (only <code>PTHREAD_MUTEX_ADAPTIVE_NP</code> spins first), while the JVM's <code>synchronized</code> spins briefly before sleeping.</p>
      </QA>
      <QA level="basic" q="Concurrency vs parallelism?">
        <p><strong>Definition.</strong> Concurrency: several tasks in progress, interleaved. Parallelism: several tasks executing at the same instant.</p>
        <p><strong>Mechanism.</strong> One core can be concurrent by switching; parallelism needs several cores.</p>
        <p><strong>Trade-off.</strong> Concurrency is about structure (handling many things), parallelism about speed (doing many things). Races exist in both, which is why the counter bug also shows up on a single core.</p>
        <p><strong>Real system.</strong> Node.js is concurrent on one thread; a parallel stream in Java uses many cores.</p>
      </QA>

      <Callout kind="do" title="Optional extras: reading, lectures and simulators (after the exercises above)">
        <p>
          <strong>Read</strong> OSTEP ch 26 (Concurrency: An Introduction), 27 (Thread API), 28 (Locks), 29 (Locked Data
          Structures). <strong>Watch (optional, pick one):</strong> Mythili Vutukuru L12–16 (the concurrency block; the first two
          match this lesson), or the Gate Smashers process-synchronization videos on race conditions, critical section,
          Peterson's solution and TSL (Hindi).
        </p>
        <p>
          <strong>x86.py</strong> (ch 26 homework). Predict the final value at address 2000, then check with <code>-c</code>:
          the first two answers are 1 and 2 (from this page). For the third, trace by hand with random switches.
        </p>
      </Callout>
      <Code
        id="x86"
        file="Terminal"
        code={`python3 x86.py -p looping-race-nolock.s -t 2 -a bx=1 -M 2000 -i 2 -c      # expect 1 (lost update)
python3 x86.py -p looping-race-nolock.s -t 2 -a bx=1 -M 2000 -i 3 -c      # expect 2
python3 x86.py -p looping-race-nolock.s -t 2 -a bx=3 -M 2000 -r -i 4 -c   # random switches: predict first

# in your Ubuntu VM (ch 27 homework):
gcc -g -pthread main-race.c -o main-race && valgrind --tool=helgrind ./main-race`}
        note="-t threads, -i switch every i instructions, -r randomise switches, -a set registers, -M trace a memory address, -c show the answers. After helgrind flags main-race.c, add a mutex around the shared update and run it again until it reports 0 errors."
      />

      <Recap
        items={[
          <>Threads share code, globals and heap; each has its own registers and stack.</>,
          <>counter++ = load, add, store. A switch in between loses an update: 2 × 1M gave ~1.03M.</>,
          <>Critical section needs mutual exclusion, progress and bounded waiting.</>,
          <>Peterson works only on sequentially consistent memory; store buffers break it unless you use atomics/fences.</>,
          <>TAS and CAS are atomic read-modify-write instructions; spinlocks are built on them.</>,
          <>Spin for tiny holds with threads ≤ cores; otherwise sleep (mutex). 16 spinners on 10 cores: 7.7 s vs 0.24 s.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You ran race.c and locked.c (on a Mac or in the VM) and can explain the wrong total with the load/add/store interleaving.</>,
          <>You can state the three critical-section requirements and say which one a test-and-set spinlock misses.</>,
          <>You can explain why a plain flag-based lock fails and why real locks need atomic instructions (Peterson's lock in the Deep box is optional).</>,
          <>You can explain test-and-set and compare-and-swap in plain words and say when spinning beats sleeping (the 16-thread benchmark is optional).</>,
          <>You solved the "Switch less often" trap card and this lesson's Exercises before opening the answers. Checking with x86.py <code>-c</code>, and running helgrind on main-race.c in the Linux lab, are optional.</>,
          <>You can say why a raced counter can end anywhere from 2 to 2N, list every outcome of x = x + 1 racing x = x + 2, and wrote local.c.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 2: condition variables, semaphores and classic problems      */
/* ------------------------------------------------------------------ */

const CV_IF = String.raw`#include <stdio.h>
#include <assert.h>
#include <pthread.h>

#define ORDERS 100000
int buffer, count = 0;                 // a ONE-slot buffer: count is 0 or 1
pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t empty = PTHREAD_COND_INITIALIZER, full = PTHREAD_COND_INITIALIZER;

void put(int v) { assert(count == 0); buffer = v; count = 1; }
int  get(void)  { assert(count == 1); count = 0; return buffer; }

void *producer(void *arg) {
    for (int i = 0; i < ORDERS + 2; i++) {          // +2: one "stop" (-1) per consumer
        pthread_mutex_lock(&m);
        if (count == 1)                            // BUG: should be while
            pthread_cond_wait(&empty, &m);
        put(i < ORDERS ? i : -1);
        pthread_cond_signal(&full);
        pthread_mutex_unlock(&m);
    }
    return NULL;
}

void *consumer(void *arg) {
    long got = 0;
    for (;;) {
        pthread_mutex_lock(&m);
        if (count == 0)                            // BUG: should be while
            pthread_cond_wait(&full, &m);
        int v = get();
        pthread_cond_signal(&empty);
        pthread_mutex_unlock(&m);
        if (v == -1) break;
        got++;
    }
    printf("%s took %ld orders\n", (char *)arg, got);
    return NULL;
}

int main(void) {
    pthread_t p, c1, c2;
    pthread_create(&c1, NULL, consumer, "C1");
    pthread_create(&c2, NULL, consumer, "C2");
    pthread_create(&p, NULL, producer, NULL);
    pthread_join(p, NULL); pthread_join(c1, NULL); pthread_join(c2, NULL);
    return 0;
}`;

const PC_CV = String.raw`#include <stdio.h>
#include <pthread.h>

#define MAX   4                        // the buffer has 4 slots
#define ORDERS 100000
int buf[MAX], fill_i = 0, use_i = 0, count = 0;
pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t empty = PTHREAD_COND_INITIALIZER;   // "a slot became free"
pthread_cond_t full  = PTHREAD_COND_INITIALIZER;   // "an item arrived"

void put(int v) { buf[fill_i] = v; fill_i = (fill_i + 1) % MAX; count++; }
int  get(void)  { int v = buf[use_i]; use_i = (use_i + 1) % MAX; count--; return v; }

void *producer(void *arg) {
    for (int i = 1; i <= ORDERS + 2; i++) {        // last 2 are stop signals (-1)
        pthread_mutex_lock(&m);
        while (count == MAX)                       // buffer full: sleep
            pthread_cond_wait(&empty, &m);
        put(i <= ORDERS ? i : -1);
        pthread_cond_signal(&full);                // wake one consumer
        pthread_mutex_unlock(&m);
    }
    return NULL;
}

void *consumer(void *arg) {
    long n = 0, sum = 0;
    for (;;) {
        pthread_mutex_lock(&m);
        while (count == 0)                         // buffer empty: sleep
            pthread_cond_wait(&full, &m);
        int v = get();
        pthread_cond_signal(&empty);               // wake the producer
        pthread_mutex_unlock(&m);
        if (v == -1) break;
        n++, sum += v;
    }
    printf("%s: %6ld orders, sum %ld\n", (char *)arg, n, sum);
    return (void *)sum;
}

int main(void) {
    pthread_t p, c1, c2;
    void *s1, *s2;
    pthread_create(&p, NULL, producer, NULL);
    pthread_create(&c1, NULL, consumer, "C1");
    pthread_create(&c2, NULL, consumer, "C2");
    pthread_join(p, NULL);
    pthread_join(c1, &s1);
    pthread_join(c2, &s2);
    printf("total sum %ld, expected %ld\n", (long)s1 + (long)s2, (long)ORDERS * (ORDERS + 1) / 2);
    return 0;
}`;

const SEMINIT = String.raw`#include <stdio.h>
#include <semaphore.h>

int main(void) {
    sem_t s;
    if (sem_init(&s, 0, 4) == -1)      // 0 = shared between threads, initial value 4
        perror("sem_init");
    else
        printf("sem_init ok\n");
    return 0;
}`;

const SEM_COMPAT = `// macOS has no unnamed POSIX semaphores (sem_init fails), so on a Mac we map
// sem_t onto Apple's dispatch semaphores. On Linux this file is just <semaphore.h>.
#ifdef __APPLE__
#include <dispatch/dispatch.h>
typedef dispatch_semaphore_t sem_t;
#define sem_init(s, pshared, value) (*(s) = dispatch_semaphore_create(value), 0)
#define sem_wait(s) dispatch_semaphore_wait(*(s), DISPATCH_TIME_FOREVER)
#define sem_post(s) dispatch_semaphore_signal(*(s))
#else
#include <semaphore.h>
#endif`;

const PC_SEM = String.raw`#include <stdio.h>
#include <pthread.h>
#include "sem_compat.h"

#define MAX   4
#define ORDERS 100000
int buf[MAX], fill_i = 0, use_i = 0;
sem_t empty;                           // free slots: starts at MAX
sem_t full;                            // filled slots: starts at 0
sem_t mutex;                           // binary semaphore guarding buf: starts at 1

void put(int v) { buf[fill_i] = v; fill_i = (fill_i + 1) % MAX; }
int  get(void)  { int v = buf[use_i]; use_i = (use_i + 1) % MAX; return v; }

void *producer(void *arg) {
    for (int i = 1; i <= ORDERS + 2; i++) {
        sem_wait(&empty);              // P(empty): wait for a free slot
        sem_wait(&mutex);              // P(mutex): enter the critical section
        put(i <= ORDERS ? i : -1);
        sem_post(&mutex);              // V(mutex)
        sem_post(&full);               // V(full): one more item
    }
    return NULL;
}

void *consumer(void *arg) {
    long n = 0, sum = 0;
    for (;;) {
        sem_wait(&full);               // P(full): wait for an item
        sem_wait(&mutex);
        int v = get();
        sem_post(&mutex);
        sem_post(&empty);              // V(empty): one more free slot
        if (v == -1) break;
        n++, sum += v;
    }
    printf("%s: %6ld orders, sum %ld\n", (char *)arg, n, sum);
    return (void *)sum;
}

int main(void) {
    sem_init(&empty, 0, MAX);
    sem_init(&full, 0, 0);
    sem_init(&mutex, 0, 1);
    pthread_t p, c1, c2;
    void *s1, *s2;
    pthread_create(&p, NULL, producer, NULL);
    pthread_create(&c1, NULL, consumer, "C1");
    pthread_create(&c2, NULL, consumer, "C2");
    pthread_join(p, NULL);
    pthread_join(c1, &s1);
    pthread_join(c2, &s2);
    printf("total sum %ld, expected %ld\n", (long)s1 + (long)s2, (long)ORDERS * (ORDERS + 1) / 2);
    return 0;
}`;

const RWLOCK = String.raw`#include <stdio.h>
#include <unistd.h>
#include <pthread.h>
#include <time.h>
#include "sem_compat.h"

typedef struct {
    sem_t lock;        // protects readers
    sem_t writelock;   // held by ONE writer, or by the readers as a group
    int readers;       // how many readers are inside
} rwlock_t;

void rw_init(rwlock_t *rw) { rw->readers = 0; sem_init(&rw->lock, 0, 1); sem_init(&rw->writelock, 0, 1); }

void read_lock(rwlock_t *rw) {
    sem_wait(&rw->lock);
    rw->readers++;
    if (rw->readers == 1)          // first reader in locks writers out
        sem_wait(&rw->writelock);
    sem_post(&rw->lock);
}
void read_unlock(rwlock_t *rw) {
    sem_wait(&rw->lock);
    rw->readers--;
    if (rw->readers == 0)          // last reader out lets writers in
        sem_post(&rw->writelock);
    sem_post(&rw->lock);
}
void write_lock(rwlock_t *rw)   { sem_wait(&rw->writelock); }
void write_unlock(rwlock_t *rw) { sem_post(&rw->writelock); }

rwlock_t rw;
int price = 100;                   // the shared menu price
int inside = 0, max_inside = 0;    // readers inside right now / at most
pthread_mutex_t stats = PTHREAD_MUTEX_INITIALIZER;

double now_ms(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1e3 + t.tv_nsec / 1e6;
}

void *reader(void *arg) {
    double end = now_ms() + 300;               // read non-stop for 300 ms
    while (now_ms() < end) {
        read_lock(&rw);
        pthread_mutex_lock(&stats);
        if (++inside > max_inside) max_inside = inside;
        pthread_mutex_unlock(&stats);
        usleep(1000);                          // "read" for 1 ms
        pthread_mutex_lock(&stats); inside--; pthread_mutex_unlock(&stats);
        read_unlock(&rw);
    }
    return NULL;
}

void *writer(void *arg) {
    usleep(10000);                             // arrive 10 ms after the readers
    double t0 = now_ms();
    write_lock(&rw);
    pthread_mutex_lock(&stats);
    printf("writer waited %.0f ms; readers inside while writing: %d\n", now_ms() - t0, inside);
    pthread_mutex_unlock(&stats);
    price = 120;
    write_unlock(&rw);
    return NULL;
}

int main(void) {
    rw_init(&rw);
    pthread_t r[8], w;
    for (int i = 0; i < 8; i++) pthread_create(&r[i], NULL, reader, NULL);
    pthread_create(&w, NULL, writer, NULL);
    for (int i = 0; i < 8; i++) pthread_join(r[i], NULL);
    pthread_join(w, NULL);
    printf("max readers inside at once: %d, final price %d\n", max_inside, price);
    return 0;
}`;

const PHILO = String.raw`#include <stdio.h>
#include <unistd.h>
#include <signal.h>
#include <pthread.h>

#define N 5
pthread_mutex_t fork_[N];              // fork i sits between philosopher i and i+1

int left(int p)  { return p; }
int right(int p) { return (p + 1) % N; }

void on_alarm(int sig) {               // watchdog: nobody finished in 2 s
    const char msg[] = "deadlock: every philosopher holds one fork and waits for the next\n";
    write(1, msg, sizeof msg - 1);
    _exit(1);
}

void *philosopher(void *arg) {
    int p = *(int *)arg;
    for (int meal = 0; meal < 3; meal++) {
        pthread_mutex_lock(&fork_[left(p)]);
        usleep(10000);                 // think a bit while holding the left fork
        pthread_mutex_lock(&fork_[right(p)]);
        usleep(1000);                  // eat
        pthread_mutex_unlock(&fork_[right(p)]);
        pthread_mutex_unlock(&fork_[left(p)]);
    }
    printf("P%d ate 3 meals\n", p);
    return NULL;
}

int main(void) {
    signal(SIGALRM, on_alarm);
    alarm(2);
    pthread_t t[N];
    int id[N];
    for (int i = 0; i < N; i++) pthread_mutex_init(&fork_[i], NULL);
    for (int i = 0; i < N; i++) { id[i] = i; pthread_create(&t[i], NULL, philosopher, &id[i]); }
    for (int i = 0; i < N; i++) pthread_join(t[i], NULL);
    printf("everyone ate\n");
    return 0;
}`;

const MYSEM = String.raw`#include <stdio.h>
#include <unistd.h>
#include <pthread.h>

// A semaphore built from one mutex and one condition variable.
typedef struct {
    int value;                       // never below 0 in this version
    pthread_mutex_t m;
    pthread_cond_t  cv;
} my_sem;

void my_sem_init(my_sem *s, int value) {
    s->value = value;
    pthread_mutex_init(&s->m, NULL);
    pthread_cond_init(&s->cv, NULL);
}

void P(my_sem *s) {                  // wait / down
    pthread_mutex_lock(&s->m);
    while (s->value == 0)            // nothing left: sleep (while, not if)
        pthread_cond_wait(&s->cv, &s->m);
    s->value--;                      // take one
    pthread_mutex_unlock(&s->m);
}

void V(my_sem *s) {                  // signal / up
    pthread_mutex_lock(&s->m);
    s->value++;                      // give one back
    pthread_cond_signal(&s->cv);     // wake one sleeper, if any
    pthread_mutex_unlock(&s->m);
}

my_sem drivers;                      // 2 drivers free
int busy = 0, max_busy = 0;
pthread_mutex_t stats = PTHREAD_MUTEX_INITIALIZER;

void *order(void *arg) {
    P(&drivers);                     // get a driver (sleep if both are busy)
    pthread_mutex_lock(&stats);
    if (++busy > max_busy) max_busy = busy;
    pthread_mutex_unlock(&stats);
    usleep(10000);                   // deliver for 10 ms
    pthread_mutex_lock(&stats); busy--; pthread_mutex_unlock(&stats);
    V(&drivers);                     // driver is free again
    return NULL;
}

int main(void) {
    my_sem s;
    my_sem_init(&s, 10);
    for (int i = 0; i < 6; i++) P(&s);
    for (int i = 0; i < 4; i++) V(&s);
    printf("S = 10, 6 P, 4 V -> value %d\n", s.value);

    my_sem_init(&drivers, 2);
    pthread_t t[6];
    for (int i = 0; i < 6; i++) pthread_create(&t[i], NULL, order, NULL);
    for (int i = 0; i < 6; i++) pthread_join(t[i], NULL);
    printf("6 orders, 2 drivers: at most %d busy at once\n", max_busy);
    return 0;
}`;

const ST_HEAD = ["thread / variable", "state"];

function CvSemaphoresBody() {
  return (
    <>
      <Scenario
        title="An order queue with one producer and two dispatchers"
        cast={[
          ["P", "the producer thread: takes orders from the app and puts order numbers into the buffer"],
          ["C1, C2", "two consumer threads (dispatchers) that take orders out and assign drivers"],
          ["buffer", "4 slots. In the first demo it has 1 slot, so the bug shows up quickly"],
          ["m", "the mutex that protects the buffer and its count"],
          ["empty, full", "two condition variables (later, two semaphores): 'a slot is free' and 'an order is waiting'"],
        ]}
      >
        <p>
          A lock stops P and the consumers from corrupting the buffer. But they also need to <em>wait</em>: a consumer must
          wait while the buffer is empty, the producer while it is full. Spinning in a loop would waste a core. This lesson
          gives threads a way to sleep until something becomes true, shows the famous bug that appears when you check with{" "}
          <code>if</code>, then solves the classic problems: producer-consumer, readers-writers and dining philosophers.
        </p>
      </Scenario>

      <h2>Condition variables: sleep until something is true</h2>
      <p>
        A <strong>condition variable (CV)</strong> is a queue of sleeping threads, always used together with a mutex.
      </p>
      <Points>
        <li><code>pthread_cond_wait(&amp;cv, &amp;m)</code>: <em>atomically</em> unlocks <code>m</code> and puts the caller to sleep on <code>cv</code>. When woken, it re-locks <code>m</code> before returning.</li>
        <li><code>pthread_cond_signal(&amp;cv)</code>: wake one thread sleeping on <code>cv</code>, if any. <code>pthread_cond_broadcast</code> wakes them all.</li>
        <li>Rules: hold the mutex when you wait and when you change the condition; check the condition in a <code>while</code> loop.</li>
      </Points>
      <Flow
        caption={<>A consumer's life around one wait. Note the "ready" state: being signalled does not mean running, and it does not mean the buffer is still non-empty when you finally run.</>}
        chart={`stateDiagram-v2
  [*] --> Running
  Running --> Sleeping: count == 0, cond_wait releases m
  Sleeping --> Ready: P signals full
  Ready --> Running: scheduler picks C1, wait re-locks m
  Running --> Running: while loop re-checks count
  Running --> [*]: count > 0, get an order`}
      />

      <h2>Why the wait sits in a while, not an if</h2>
      <p>
        Here is the order queue with a 1-slot buffer, one producer, two consumers, and <code>if</code> around each wait. It
        crashes (the output is under the code). Step through one interleaving that causes it:
      </p>
      <Stepper
        code="cvif"
        after={
          <Code
            id="cvif"
            file="cv_if.c"
            code={CV_IF}
            hl="16,29"
            output={`Assertion failed: (count == 1), function get, file cv_if.c, line 11.
exit status 134`}
            note="Real run on macOS. Out of 20 runs it crashed anywhere from a few to all 20 times, depending on machine load (exit 134 = killed by SIGABRT); the other runs happened to finish. Races don't fail every time, which is what makes them dangerous."
          />
        }
      >
        <Step line="28-30" caption={<>C1 locks <code>m</code>, sees count == 0 and calls wait: it sleeps on <code>full</code> and the wait releases <code>m</code>.</>}>
          <Rows head={ST_HEAD} rows={[["C1", "asleep on full"], ["C2", "ready"], ["P", "ready"], ["count", "0"]]} hl={[1]} />
        </Step>
        <Step line="15-20" caption={<>P locks <code>m</code>, puts order 7 (count = 1) and signals <code>full</code>. C1 moves to <b>ready</b>: it still has to re-lock <code>m</code> before its wait returns.</>}>
          <Rows head={ST_HEAD} rows={[["C1", "ready (woken, needs m)"], ["C2", "ready"], ["P", "unlocks m"], ["count", "1 (order 7)"]]} hl={[1, 4]} />
        </Step>
        <Step line="28-33" caption={<>Before C1 gets a core, <b>C2</b> runs. It locks <code>m</code>, sees count == 1 (no wait needed), takes order 7 (count = 0) and unlocks. C2 stole the order C1 was woken for.</>}>
          <Rows head={ST_HEAD} rows={[["C1", "ready (woken, needs m)"], ["C2", "took order 7"], ["P", "ready"], ["count", "0"]]} hl={[2, 4]} />
        </Step>
        <Step line="30-31" caption={<>C1 finally runs: re-locks <code>m</code> and returns from wait at line 30. With <code>if</code> it does not check again and calls <code>get()</code> with count == 0. The assert on line 11 fires.</>}>
          <Rows head={ST_HEAD} rows={[["C1", "get() on an empty buffer: assertion fails"], ["C2", "—"], ["P", "—"], ["count", "0"]]} hl={[1]} />
        </Step>
        <Step line={29} caption={<>With <code>while</code>, C1 re-checks: count == 0, so it simply waits again. Correct.</>}>
          <Rows head={ST_HEAD} rows={[["C1", "re-checks, sleeps again"], ["C2", "—"], ["P", "will produce order 8"], ["count", "0"]]} hl={[1]} />
        </Step>
      </Stepper>
      <Code
        id="cvwhile"
        lang="c" file="cv_while.c (changes only)"
        code={`        while (count == 1)                         // re-check after every wake-up
            pthread_cond_wait(&empty, &m);
...
        while (count == 0)                         // re-check after every wake-up
            pthread_cond_wait(&full, &m);`}
        output={`C2 took 49999 orders
C1 took 50001 orders`}
        note="Real run: 0 crashes in 20 runs. The split between C1 and C2 changes every run."
      />
      <Points>
        <li><strong>Mesa semantics</strong>: a signal is only a hint that the condition <em>may</em> be true. Another thread can run first and change it (as C2 did). Every real system (pthreads, Java) works this way.</li>
        <li><strong>Spurious wakeups</strong>: POSIX allows <code>pthread_cond_wait</code> to return even if nobody signalled. A <code>while</code> handles that too.</li>
        <li>Hoare semantics (the woken thread runs immediately) would make <code>if</code> safe, but almost nobody implements it.</li>
      </Points>
      <Callout kind="warn" title="Also: one condition variable is not enough">
        <p>
          If producer and consumers share a single CV, a consumer's signal may wake the other consumer instead of the
          producer; now everyone sleeps. Use two CVs (<code>empty</code> for the producer, <code>full</code> for consumers), or{" "}
          <code>broadcast</code>.
        </p>
      </Callout>

      <h2>Producer-consumer with a bounded buffer: mutex + 2 CVs</h2>
      <p>The real queue: 4 slots used as a circular buffer, <code>while</code> on both sides, two CVs.</p>
      <Code
        id="pccv"
        file="pc_cv.c"
        code={PC_CV}
        hl="17-18,30-31"
        output={`C2:  51953 orders, sum 2587945252
C1:  48047 orders, sum 2412104748
total sum 5000050000, expected 5000050000
--- second run ---
C2:  54044 orders, sum 2674081541
C1:  45956 orders, sum 2325968459
total sum 5000050000, expected 5000050000`}
        note="Real runs. Each order is delivered exactly once (the sums match 1 + 2 + … + 100000); who gets which order varies."
      />
      <Flow
        caption={<>The buffer fills up: P sleeps on empty until a consumer frees a slot.</>}
        chart={`sequenceDiagram
  participant P
  participant B as buffer (4 slots)
  participant C1
  P->>B: put orders 1, 2, 3, 4 (count = 4)
  P->>B: order 5? count == MAX
  Note over P: wait(empty), releases m, sleeps
  C1->>B: get order 1 (count = 3)
  C1-->>P: signal(empty)
  Note over P: re-locks m, while re-checks: 3 < 4
  P->>B: put order 5 (count = 4)
  P-->>C1: signal(full)`}
      />

      <h2>Semaphores</h2>
      <p>
        A <strong>semaphore</strong> is an integer with two atomic operations (Dijkstra's P and V):
      </p>
      <Points>
        <li><code>sem_wait</code> (P, "down"): if the value is 0, sleep until it isn't; then decrement it.</li>
        <li><code>sem_post</code> (V, "up"): increment the value and wake one sleeper, if any.</li>
        <li>The initial value is the meaning: <strong>1</strong> = a lock (a <em>binary</em> semaphore); <strong>N</strong> = N identical resources (a <em>counting</em> semaphore); <strong>0</strong> = "wait until someone tells you" (ordering).</li>
        <li>Some textbooks let the value go negative, so that −3 means "three threads are waiting". Same behaviour, different bookkeeping.</li>
      </Points>
      <h3>Build one yourself: a semaphore from a lock and a condition variable</h3>
      <p>
        A semaphore is nothing magic. It is an integer, a mutex that protects it, and a condition variable to sleep on while
        the integer is 0. P waits in a <code>while</code> (the rule from above) and then takes one; V gives one back and
        wakes a sleeper. The demo uses it two ways: as a plain counter (S = 10, then 6 P and 4 V), and to let at most 2 of 6
        orders have a driver at the same time.
      </p>
      <Code
        id="mysem"
        file="mysem.c"
        code={MYSEM}
        hl="18-31"
        output={`S = 10, 6 P, 4 V -> value 8
6 orders, 2 drivers: at most 2 busy at once`}
        note="Real runs on macOS (clang -Wall -O0 -pthread), same output every run. Works unchanged on Linux and in WSL2: it uses only a mutex and a condition variable."
      />
      <p>
        This version never lets the value go below 0: a P that finds 0 simply sleeps. The textbook version with negative values
        would instead decrement first and sleep if the result is negative; then −3 records "three threads are asleep".
      </p>
      <OSTabs
        title="The real POSIX semaphores on your machine"
        mac={
          <>
            <p>macOS has no unnamed POSIX semaphores. This compiles (with a deprecation warning) and fails at run time:</p>
            <Code id="seminit" file="seminit.c" code={SEMINIT} output={`sem_init: Function not implemented`} note="Real macOS run." />
            <p>To run the semaphore programs below on a Mac, save this header next to them. It maps <code>sem_t</code> onto Apple's dispatch semaphores on macOS, and just includes <code>&lt;semaphore.h&gt;</code> elsewhere:</p>
            <Code id="compat" file="sem_compat.h" code={SEM_COMPAT} />
          </>
        }
        linux={<p><code>sem_init</code> works: <code>seminit.c</code> (a 10-line program that calls <code>sem_init(&amp;s, 0, 4)</code>) prints "sem_init ok". The programs below include <code>sem_compat.h</code>; on Linux you can simply replace that line with <code>#include &lt;semaphore.h&gt;</code> (or save the header from the macOS tab, which does exactly that).</p>}
        windows={<p>Do the semaphore labs in WSL2 (Ubuntu). There <code>sem_init</code> works exactly as on Linux, so replace <code>#include "sem_compat.h"</code> with <code>#include &lt;semaphore.h&gt;</code> (or save the header from the macOS tab).</p>}
      />
      <p>
        Producer-consumer with three semaphores: <code>empty</code> counts free slots (starts at 4), <code>full</code> counts
        orders waiting (starts at 0), <code>mutex</code> guards the buffer (starts at 1).
      </p>
      <Stepper code="pcsem" after={<Code id="pcsem" file="pc_sem.c" code={PC_SEM} output={`C1:  50301 orders, sum 2530588873
C2:  49699 orders, sum 2469461127
total sum 5000050000, expected 5000050000`} note="Real macOS run through sem_compat.h; the same file runs unchanged on Linux with real POSIX semaphores." />}>
        <Step line="8-10,42-44" caption={<>Start: 4 free slots, 0 orders, buffer unlocked. <code>empty</code> is a <b>counting</b> semaphore (0–4); <code>mutex</code> is a <b>binary</b> one (0 or 1).</>}>
          <Rows head={["semaphore", "value", "meaning"]} rows={[["empty", 4, "free slots"], ["full", 0, "orders waiting"], ["mutex", 1, "buffer unlocked"], ["buffer", "[ , , , ]", ""]]} />
        </Step>
        <Step line="17-21" caption={<>P runs the loop 4 times: each P(empty) takes a slot, each V(full) announces an order.</>}>
          <Rows head={["semaphore", "value", "meaning"]} rows={[["empty", 0, "no free slot"], ["full", 4, "4 orders waiting"], ["mutex", 1, ""], ["buffer", "[1, 2, 3, 4]", ""]]} hl={[1, 2]} />
        </Step>
        <Step line={17} caption={<>P wants to add order 5: <code>sem_wait(&amp;empty)</code> finds 0, so P sleeps. No spinning, no lock held.</>}>
          <Rows head={["semaphore", "value", "meaning"]} rows={[["empty", "0 (P asleep)", "P waits for a slot"], ["full", 4, ""], ["mutex", 1, ""], ["buffer", "[1, 2, 3, 4]", ""]]} hl={[1]} />
        </Step>
        <Step line="29-33" caption={<>C1: P(full) 4 → 3, P(mutex), takes order 1, V(mutex), then V(empty) 0 → 1, which wakes P.</>}>
          <Rows head={["semaphore", "value", "meaning"]} rows={[["empty", "1 → wakes P", ""], ["full", 3, ""], ["mutex", 1, ""], ["buffer", "[ , 2, 3, 4]", "C1 has order 1"]]} hl={[1]} />
        </Step>
        <Step line="17-21" caption={<>P finishes its wait (empty 1 → 0) and puts order 5 into the freed slot (the buffer is circular).</>}>
          <Rows head={["semaphore", "value", "meaning"]} rows={[["empty", 0, ""], ["full", 4, ""], ["mutex", 1, ""], ["buffer", "[5, 2, 3, 4]", ""]]} hl={[4]} />
        </Step>
      </Stepper>
      <Callout kind="trap" title="Trap: the order of the two waits matters">
        <p>
          Swap lines 17 and 18 so P takes <code>mutex</code> first, then <code>empty</code>. When the buffer is full, P holds
          the mutex and sleeps on <code>empty</code>; a consumer then sleeps on <code>mutex</code> and can never post{" "}
          <code>empty</code>. Deadlock. Rule: wait for the resource (empty / full) first, take the mutex last, and hold it only
          around the buffer access.
        </p>
      </Callout>

      <h2>Mutex vs binary semaphore vs spinlock</h2>
      <Table
        head={["", "Mutex", "Binary semaphore", "Spinlock"]}
        rows={[
          ["Waiting", "sleeps", "sleeps", "busy-waits (burns CPU)"],
          ["Owner", "only the thread that locked may unlock", "no owner: any thread may post", "usually the locker unlocks"],
          ["Typical use", "protect shared data", "signal between threads, count resources (counting version)", "very short sections on multi-core; kernel code that can't sleep"],
          ["Extras", "recursion, priority inheritance, error checking", "a value > 1 means N resources", "none: smallest and fastest when uncontended"],
          ["Pitfall", "unlocking from another thread is an error", "easy to post too often and let two threads in", "terrible when holders get preempted (spin.c: 7.7 s)"],
        ]}
      />
      <p>
        Ownership is the deep difference. In <code>rwlock.c</code> below, the first reader takes <code>writelock</code> and
        the <em>last</em> reader (maybe another thread) releases it. That is legal for a semaphore and illegal for a mutex.
      </p>

      <h2>Priority inversion: when a lock beats the scheduler</h2>
      <p>
        With <a href="#/os/scheduling">priority scheduling</a> the most important ready thread always runs. Locks can quietly
        break that promise. Three threads share one CPU: <strong>H</strong> (high priority), <strong>M</strong> (medium) and{" "}
        <strong>L</strong> (low). H and L both use one mutex; M never touches it.
      </p>
      <Rows
        title="The setup (times in ms, preemptive priority scheduling)"
        head={["thread", "priority", "arrives", "CPU needed", "uses the lock?"]}
        rows={[
          ["L", "low", 0, 3, "yes: locks at once, holds it for all 3 ms"],
          ["H", "high", 1, 2, "yes: needs it at once"],
          ["M", "medium", 2, 4, "no"],
        ]}
      />
      <Points>
        <li><strong>t = 0:</strong> L runs and takes the lock.</li>
        <li><strong>t = 1:</strong> H arrives, preempts L, asks for the lock and blocks: L holds it. L runs again.</li>
        <li><strong>t = 2:</strong> M arrives. M beats L, so M runs for 4 ms. L can't run, so it can't unlock, so H can't run.</li>
        <li>H, the most important thread, waits for M, a thread that has nothing to do with the lock. That is{" "}<strong>priority inversion</strong>.</li>
      </Points>
      <Gantt
        title="Without a fix: H finishes at 9"
        slots={[
          { label: "L", from: 0, to: 2 },
          { label: "M", from: 2, to: 6 },
          { label: "L", from: 6, to: 7 },
          { label: "H", from: 7, to: 9 },
        ]}
        note="L runs 0–2 (H blocked on the lock at t = 1), M takes 2–6, L finishes and unlocks at 7, only then H runs."
      />
      <p>
        <strong>Priority inheritance</strong> fixes it: while H is waiting for a lock that L holds, L temporarily runs at H's
        priority. M can no longer push L aside, L finishes its critical section quickly, unlocks, drops back to low, and H
        runs.
      </p>
      <Gantt
        title="With priority inheritance: H finishes at 5"
        slots={[
          { label: "L", from: 0, to: 3 },
          { label: "H", from: 3, to: 5 },
          { label: "M", from: 5, to: 9 },
        ]}
        note="At t = 1 H blocks and L inherits H's priority, so M (arriving at 2) can't preempt it. L unlocks at 3; H runs 3–5; M runs last. M still finishes at 9 either way."
      />
      <p>
        <strong>Priority ceiling</strong> is the other fix. Each lock gets a <em>ceiling</em>: the priority of the most
        important thread that ever uses it (here, H's). Whoever takes the lock runs at the ceiling right away, without waiting
        for H to show up. Here it gives the same timeline: L runs at H's level from t = 0 and nobody can cut in until it unlocks
        at 3. The cost: you must know in advance which threads use which lock.
      </p>
      <Callout kind="analogy" title="True story: Mars Pathfinder, 1997">
        <p>
          A few days after landing on Mars in July 1997, NASA's Pathfinder lander began rebooting itself again and again. Its
          real-time OS (VxWorks, an OS built for machines with hard deadlines) ran a high-priority bus-management task and a low-priority weather-data task that shared a
          mutex, plus a medium-priority communications task.
        </p>
        <p>
          Exactly the story above: the weather task held the mutex, the communications task kept it off the CPU, and the
          bus task waited too long. A watchdog timer saw that the bus task had not finished in time and reset the whole
          computer. Engineers reproduced it on a copy of the lander on Earth. The mutex had been created with priority
          inheritance turned off; they sent a small update that turned it on, and the resets stopped.
        </p>
      </Callout>
      <p>
        In POSIX you choose this per mutex with <code>pthread_mutexattr_setprotocol</code>: <code>PTHREAD_PRIO_INHERIT</code>{" "}
        for inheritance, <code>PTHREAD_PRIO_PROTECT</code> for a ceiling. Only a lock with an <em>owner</em> can do this, which
        is one more reason a mutex is not just a binary semaphore: a semaphore has no owner whose priority could be raised.
      </p>

      <h2>Reader-writer locks</h2>
      <p>
        Eight dispatcher threads constantly read the menu price; an admin thread occasionally changes it. Readers don't
        interfere with each other, so they may share; a writer needs everyone out. Classic solution: the{" "}
        <em>first</em> reader in locks writers out, the <em>last</em> reader out lets them in.
      </p>
      <p>Walk two readers and the writer through the lock (R1, R2 are two of the dispatchers, W is the admin):</p>
      <Stepper
        code="rw"
        after={
          <Code
            id="rw"
            file="rwlock.c"
            code={RWLOCK}
            hl="15-30"
            output={`writer waited 290 ms; readers inside while writing: 0
max readers inside at once: 8, final price 120`}
            note="Real macOS run (same result in 6 of 6 runs). With only 4 readers the writer sometimes slipped in early, because all 4 happened to be outside at the same moment."
          />
        }
      >
        <Step line="15-20" caption={<>R1 calls <code>read_lock</code>: readers 0 → 1. It is the first reader, so it takes <code>writelock</code> (1 → 0) on behalf of all readers.</>}>
          <Rows head={["", "value"]} rows={[["readers", "1"], ["writelock", "0 (held by the readers)"], ["inside", "R1"], ["waiting", "—"]]} hl={[1, 2]} />
        </Step>
        <Step line="16-17,20" caption={<>R2 calls <code>read_lock</code>: readers 1 → 2. Not the first, so it skips <code>writelock</code> and walks straight in. Readers share.</>}>
          <Rows head={["", "value"]} rows={[["readers", "2"], ["writelock", "0 (held by the readers)"], ["inside", "R1, R2"], ["waiting", "—"]]} hl={[1, 3]} />
        </Step>
        <Step line={29} caption={<>W calls <code>write_lock</code>: <code>sem_wait(&amp;writelock)</code> finds 0, so W sleeps.</>}>
          <Rows head={["", "value"]} rows={[["readers", "2"], ["writelock", "0 (held by the readers)"], ["inside", "R1, R2"], ["waiting", "W"]]} hl={[4]} />
        </Step>
        <Step line="22-24,27" caption={<>R1 calls <code>read_unlock</code>: readers 2 → 1. Not the last reader, so <code>writelock</code> stays taken. (If a new reader R3 arrived now, readers would go back to 2 and W would keep waiting: that is how starvation happens.)</>}>
          <Rows head={["", "value"]} rows={[["readers", "1"], ["writelock", "0 (held by the readers)"], ["inside", "R2"], ["waiting", "W"]]} hl={[1]} />
        </Step>
        <Step line="24-26" caption={<>R2 calls <code>read_unlock</code>: readers 1 → 0. Last reader out posts <code>writelock</code>, which wakes W. Note: R1 took the semaphore and R2 released it, which a mutex would not allow.</>}>
          <Rows head={["", "value"]} rows={[["readers", "0"], ["writelock", "1 → W wakes"], ["inside", "—"], ["waiting", "W"]]} hl={[2]} />
        </Step>
        <Step line={29} caption={<>W's wait returns with <code>writelock</code> = 0, now held by W alone. It sets price = 120; any reader arriving now blocks in <code>read_lock</code> until <code>write_unlock</code> (line 30).</>}>
          <Rows head={["", "value"]} rows={[["readers", "0"], ["writelock", "0 (held by W)"], ["inside", "W (writing)"], ["waiting", "—"]]} hl={[3]} />
        </Step>
      </Stepper>
      <p>
        Up to 8 readers shared the lock, and the writer was never inside with a reader. But the writer arrived at 10 ms and
        waited <strong>290 ms</strong>, until the readers stopped at 300 ms: there was always at least one reader inside, so{" "}
        <code>writelock</code> was never released. This is <strong>writer starvation</strong>. Fix: a{" "}
        <strong>turnstile</strong> semaphore that every reader passes through and a waiting writer holds closed.
      </p>
      <Code
        id="rwfair"
        lang="c" file="rwlock_fair.c (changes only)"
        code={`sem_t turnstile;   // new field, initialised to 1 in rw_init

void read_lock(rwlock_t *rw) {
    sem_wait(&rw->turnstile);      // pass through the gate...
    sem_post(&rw->turnstile);      // ...and leave it open behind you
    sem_wait(&rw->lock);
    ...                            // rest unchanged
}
void write_lock(rwlock_t *rw)   { sem_wait(&rw->turnstile); sem_wait(&rw->writelock); }  // close the gate, wait for readers to drain
void write_unlock(rwlock_t *rw) { sem_post(&rw->turnstile); sem_post(&rw->writelock); }`}
        output={`writer waited 1 ms; readers inside while writing: 0
max readers inside at once: 8, final price 120`}
        note="Real run, 3 of 3 runs: 1 ms. The writer now waits only for the readers already inside to finish their 1 ms read."
      />
      <Deep title="Reader-writer locks in real libraries (optional)">
      <Callout kind="modern" title="In real libraries">
        <p>
          <code>pthread_rwlock_t</code> exists (glibc prefers readers by default; an attribute switches to writer preference).
          Java has <code>ReentrantReadWriteLock</code> (pass <code>true</code> for a fair one) and <code>StampedLock</code> with
          optimistic reads. The Linux kernel often uses RCU instead, where readers take no lock at all.
        </p>
      </Callout>
      </Deep>

      <h2>Dining philosophers</h2>
      <p>
        Five philosophers sit at a round table with one fork between each pair. To eat, a philosopher needs both forks next to
        them. Everyone picks up the left fork, then the right:
      </p>
      <Code
        id="philo"
        file="philo.c"
        code={PHILO}
        hl="21-23"
        output={`deadlock: every philosopher holds one fork and waits for the next`}
        note="Real run, 4 of 4 runs. Each philosopher grabs the left fork, pauses 10 ms, and by then every right fork is someone else's left fork. The alarm(2) watchdog ends the demo."
      />
      <Flow
        caption={<>The wait cycle: P0 holds fork 0 and wants fork 1, held by P1, who wants fork 2… back to P4, who wants fork 0.</>}
        chart={`flowchart LR
  P0["P0"] -- "wants" --> F1["fork 1"]
  F1 -- "held by" --> P1["P1"]
  P1 -- "wants" --> F2["fork 2"]
  F2 -- "held by" --> P2["P2"]
  P2 -- "wants" --> F3["fork 3"]
  F3 -- "held by" --> P3["P3"]
  P3 -- "wants" --> F4["fork 4"]
  F4 -- "held by" --> P4["P4"]
  P4 -- "wants" --> F0["fork 0"]
  F0 -- "held by" --> P0`}
      />
      <p>Fix: break the symmetry. Let the last philosopher reach for the right fork first:</p>
      <Code
        id="philofix"
        lang="c" file="philo_fixed.c (changes only)"
        code={`        int first = left(p), second = right(p);
        if (p == N - 1) first = right(p), second = left(p);   // the fix: P4 reaches right first
        pthread_mutex_lock(&fork_[first]);
        usleep(10000);
        pthread_mutex_lock(&fork_[second]);
        usleep(1000);                  // eat
        pthread_mutex_unlock(&fork_[second]);
        pthread_mutex_unlock(&fork_[first]);`}
        output={`P3 ate 3 meals
P2 ate 3 meals
P1 ate 3 meals
P0 ate 3 meals
P4 ate 3 meals
everyone ate`}
        note="Real run. P4 now competes with P0 for fork 0 first, so the cycle can't close. Other fixes: let at most 4 sit down at once (a semaphore initialised to 4), or pick up both forks together under one lock."
      />

      <h2>Monitors in one paragraph</h2>
      <p>
        A <strong>monitor</strong> packages shared data with one mutex and some condition variables, so that every method
        automatically runs holding the lock. You can't forget to lock, because the language does it. Java builds a monitor
        into every object: <code>synchronized</code> is the lock, and <code>wait()</code>, <code>notify()</code> and{" "}
        <code>notifyAll()</code> are condition-variable operations on that object's single wait queue. Java monitors have Mesa
        semantics too, so the rule is the same: <code>while (count == 0) wait();</code>. Here is the 1-slot order queue from
        cv_while.c as a Java monitor, with the main thread as producer and two consumer threads. You will write more of it in{" "}
        <a href="#/os/java-threads">OS-6</a>.
      </p>
      <Deep title="The order queue as a Java monitor (optional; OS-6 does this properly)">
      <Code
        id="monitor"
        file="OrderQueue.java"
        code={`public class OrderQueue {                    // a monitor: data + lock + wait set
    private int order, count = 0;            // a one-slot buffer, like cv_while.c

    synchronized void put(int o) throws InterruptedException {
        while (count == 1) wait();           // releases the monitor and sleeps
        order = o; count = 1;
        notifyAll();                         // wake everyone; each re-checks its while
    }

    synchronized int get() throws InterruptedException {
        while (count == 0) wait();
        count = 0;
        notifyAll();
        return order;
    }

    public static void main(String[] args) throws Exception {
        OrderQueue q = new OrderQueue();
        int[] taken = new int[2];
        Thread[] c = new Thread[2];
        for (int i = 0; i < 2; i++) {
            int id = i;
            c[i] = new Thread(() -> {
                try { while (q.get() != -1) taken[id]++; }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            });
            c[i].start();
        }
        for (int o = 1; o <= 100000; o++) q.put(o);
        q.put(-1); q.put(-1);                // one stop signal per consumer
        for (Thread t : c) t.join();
        System.out.println("C1 took " + taken[0] + ", C2 took " + taken[1] + ", total " + (taken[0] + taken[1]));
    }
}`}
        hl="4-15"
        output={`C1 took 58342, C2 took 41658, total 100000
--- second run ---
C1 took 60764, C2 took 39236, total 100000`}
        note="Real runs, JDK 26. Every order is taken exactly once; the split changes every run. notifyAll is used because both kinds of waiter (producer, consumers) share the object's single wait set: notify could wake the wrong kind."
      />
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Only one consumer" tag="CV" q="Run cv_if.c with one producer and only C1 (no C2). Does the if-bug still crash?">
        <p>
          In practice, no: nobody can steal the order between the signal and C1's return, so the condition is still true. It is
          still wrong code, because POSIX allows spurious wakeups. Always use <code>while</code>.
        </p>
      </Trap>
      <Trap n={2} title="Swap two lines" tag="semaphores" q={"In pc_sem.c, the producer does sem_wait(&mutex) before sem_wait(&empty). What happens once the buffer fills?"}>
        <p>Deadlock: P sleeps on <code>empty</code> while holding <code>mutex</code>; consumers block on <code>mutex</code> and never post <code>empty</code>.</p>
      </Trap>
      <Trap n={3} title="Starving writer" tag="RW lock" q="In rwlock.c, 8 readers read non-stop for 300 ms; the writer arrives at 10 ms. About how long does it wait?">
        <p>About 290 ms: until the readers stop. Some reader is always inside, so the last-reader-out never happens. The turnstile version: about 1 ms.</p>
      </Trap>
      <Trap n={4} title="All left-handed" tag="philosophers" q="philo.c: every philosopher locks left, sleeps 10 ms, then locks right. Output?">
        <p>The watchdog line: deadlock. Each holds one fork and waits forever for the next.</p>
      </Trap>

      <h2>Your turn: semaphore numericals</h2>
      <p>
        Exam convention for these: P subtracts 1 and V adds 1, and the value may go negative (the textbook version). A
        negative value −k means k threads are asleep on the semaphore.
      </p>
      <Exercise
        title="Final value"
        hint={<>Each P is −1 and each V is +1, whatever the order, as long as every operation completes.</>}
        solution={
          <Points>
            <li>(a) 10 − 6 + 4 = <strong>8</strong> (mysem.c printed exactly this).</li>
            <li>(b) 7 − 20 + 15 = <strong>2</strong>.</li>
            <li>(c) 0 − 3 + 5 = <strong>2</strong>. In the textbook version the value went down to −3 on the way (three threads asleep) before the V's brought it back up.</li>
          </Points>
        }
      >
        <p>
          (a) A counting semaphore S starts at 10. Then 6 P and 4 V operations are done. Final value? (b) S = 7, then 20 P and
          15 V. (c) S = 0; three threads each do P, then five V's are done.
        </p>
      </Exercise>
      <Exercise
        title="What does a negative value mean?"
        hint={<>Track the value after each operation, and who is inside versus asleep.</>}
        solution={
          <Rows
            head={["after", "value", "inside", "asleep on S"]}
            rows={[
              ["T1: P", 0, "T1", "—"],
              ["T2: P", -1, "T1", "T2"],
              ["T3: P", -2, "T1", "T2, T3"],
              ["T4: P", -3, "T1", "T2, T3, T4"],
              ["T1: V", -2, "T2 (woken)", "T3, T4"],
            ]}
            note="−3 means three threads are waiting. With POSIX sem_t (and mysem.c) the value would just stay at 0 while the same three threads sleep; sem_getvalue never reports a negative number on Linux."
          />
        }
      >
        <p>
          S = 1 is used as a lock. T1, T2, T3 and T4 each call P(S), in that order, before anyone calls V. What is the value
          after each P, and what does the final value tell you? Then T1 calls V(S): what changes?
        </p>
      </Exercise>
      <Exercise
        title="Min and max of a shared variable"
        hint={<>With S = 2, two threads can be inside at once, so their load-add-store can interleave. Try to lose two updates.</>}
        solution={
          <>
            <p><strong>Maximum 3</strong>: the increments never overlap.</p>
            <p>
              <strong>Minimum 1</strong>: T1 enters and loads x = 0, then is switched out. T2 enters, does x = 1 and leaves (V).
              T3 now enters (only T1 and T3 are inside, so S allows it), does x = 2 and leaves. T1 finally stores its stale
              0 + 1: x = <strong>1</strong>.
            </p>
            <p>With S = 1 only one thread is ever inside, so x is always <strong>3</strong>. A semaphore guards a critical section only when it starts at 1.</p>
          </>
        }
      >
        <p>
          <code>x = 0</code> and a counting semaphore S = 2. Three threads each run <code>P(S); x = x + 1; V(S);</code>, where{" "}
          <code>x = x + 1</code> is load, add, store. What are the smallest and largest possible final values of x? What if
          S started at 1?
        </p>
      </Exercise>
      <Exercise
        title="Priority inversion timeline"
        hint={<>Draw the CPU timeline twice. Without the fix, M runs as soon as it arrives. With inheritance, L runs at H's priority from the moment H blocks.</>}
        solution={
          <>
            <Gantt
              title="No fix: H finishes at 12"
              slots={[
                { label: "L", from: 0, to: 3 },
                { label: "M", from: 3, to: 8 },
                { label: "L", from: 8, to: 9 },
                { label: "H", from: 9, to: 12 },
              ]}
            />
            <Gantt
              title="Priority inheritance: H finishes at 7"
              slots={[
                { label: "L", from: 0, to: 4 },
                { label: "H", from: 4, to: 7 },
                { label: "M", from: 7, to: 12 },
              ]}
            />
            <p>H's response time (finish − arrival) drops from 12 − 2 = 10 ms to 7 − 2 = 5 ms. M finishes at 12 either way.</p>
          </>
        }
      >
        <p>
          Preemptive priority scheduling, one CPU. L (low) arrives at 0, needs 4 ms and holds the lock the whole time. H
          (high) arrives at 2, needs 3 ms and needs the lock at once. M (medium) arrives at 3, needs 5 ms and no lock. When
          does H finish, without a fix and with priority inheritance?
        </p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="Why must a condition-variable wait sit in a while loop and not an if?">
        <p><strong>Definition.</strong> pthread and Java CVs have Mesa semantics: a signal makes a waiter runnable but doesn't hand it the lock immediately.</p>
        <p><strong>Mechanism.</strong> Between the signal and the waiter re-locking the mutex, another thread can run and change the state; we saw C2 take the order C1 was woken for. Spurious wakeups can also happen.</p>
        <p><strong>Trade-off.</strong> The while costs one extra check per wake-up and removes a whole class of bugs.</p>
        <p><strong>Real system.</strong> cv_if.c crashed in anywhere from a few to all of 20 runs, depending on load; the while version in 0 of 20. Java's documentation for <code>Object.wait</code> says the same: always wait in a loop.</p>
      </QA>
      <QA level="mid" q="Solve producer-consumer with semaphores. Which initial values, and does the order of waits matter?">
        <p><strong>Definition.</strong> empty = N (free slots), full = 0 (items), mutex = 1 (buffer lock).</p>
        <p><strong>Mechanism.</strong> Producer: P(empty), P(mutex), put, V(mutex), V(full). Consumer: P(full), P(mutex), get, V(mutex), V(empty).</p>
        <p><strong>Trade-off.</strong> Semaphores encode the counts directly, so no while loops are needed, but a wrong order (P(mutex) before P(empty)) deadlocks when the buffer is full.</p>
        <p><strong>Real system.</strong> Java's <code>ArrayBlockingQueue</code> solves the same problem with one lock and two conditions (notFull, notEmpty).</p>
      </QA>
      <QA level="mid" q="Mutex vs binary semaphore vs spinlock?">
        <p><strong>Definition.</strong> A mutex is an owned lock that sleeps; a binary semaphore is an unowned 0/1 counter that sleeps; a spinlock busy-waits.</p>
        <p><strong>Mechanism.</strong> Only a mutex's owner may unlock it; any thread may post a semaphore; a spinlock loops on an atomic instruction.</p>
        <p><strong>Trade-off.</strong> Use a mutex for mutual exclusion (ownership enables priority inheritance and error checking), a semaphore for signalling and counting, a spinlock only for tiny sections with threads ≤ cores.</p>
        <p><strong>Real system.</strong> The Linux kernel has all three (mutex, semaphore, spinlock_t); in rwlock.c the last reader releases a semaphore that another reader took.</p>
      </QA>
      <QA level="mid" q="Code a reader-writer lock. What is writer starvation and how do you fix it?">
        <p><strong>Definition.</strong> Many readers or one writer at a time.</p>
        <p><strong>Mechanism.</strong> A readers count protected by <code>lock</code>; the first reader waits on <code>writelock</code>, the last posts it; writers wait on <code>writelock</code>.</p>
        <p><strong>Trade-off.</strong> Readers overlap, so as long as one is inside the writer never gets in (290 ms wait in our run). A turnstile that waiting writers close fixes it (1 ms), at the cost of readers queueing behind a writer.</p>
        <p><strong>Real system.</strong> <code>pthread_rwlock_t</code>, Java <code>ReentrantReadWriteLock(true)</code>, and RCU in the Linux kernel for read-mostly data.</p>
      </QA>
      <QA level="mid" q="Dining philosophers: why does it deadlock and how do you fix it?">
        <p><strong>Definition.</strong> Five threads, five shared locks, each thread needs its two neighbours' locks.</p>
        <p><strong>Mechanism.</strong> If everyone takes the left fork first, each holds one and waits for the next: a circular wait (philo.c deadlocked 4 of 4 runs).</p>
        <p><strong>Trade-off.</strong> Break symmetry (one philosopher picks right first), admit at most 4 at once, or take both forks under one lock. The first is cheapest; the last reduces parallelism.</p>
        <p><strong>Real system.</strong> The same idea as global lock ordering in the deadlock lesson: always lock accounts in id order.</p>
      </QA>
      <QA level="basic" q="What is a monitor? How does Java implement it?">
        <p><strong>Definition.</strong> A monitor bundles shared data, a mutex and condition variables, so every method runs with the lock held.</p>
        <p><strong>Mechanism.</strong> In Java every object is a monitor: <code>synchronized</code> acquires it; <code>wait</code> / <code>notify</code> / <code>notifyAll</code> operate on its one wait set.</p>
        <p><strong>Trade-off.</strong> Harder to forget the lock, but one wait set per object means <code>notify</code> can wake the wrong kind of waiter; <code>ReentrantLock</code> with several <code>Condition</code>s fixes that.</p>
        <p><strong>Real system.</strong> Producer-consumer with <code>synchronized</code> + <code>wait/notifyAll</code> is <a href="#/os/java-patterns">OS-6</a>'s first exercise.</p>
      </QA>
      <QA level="adv" q="Why must you hold the mutex when you call wait, and when you change the condition?">
        <p><strong>Definition.</strong> To avoid a lost wakeup.</p>
        <p><strong>Mechanism.</strong> Without the mutex, C1 checks count == 0, then P puts an order and signals before C1 has gone to sleep; the signal finds nobody, and C1 then sleeps forever. cond_wait releases the mutex and sleeps as one atomic step, so this gap can't exist.</p>
        <p><strong>Trade-off.</strong> Signalling while holding the lock can cause a brief extra wait for the woken thread; most implementations optimise this.</p>
        <p><strong>Real system.</strong> Java throws <code>IllegalMonitorStateException</code> if you call <code>wait()</code> outside <code>synchronized</code>.</p>
      </QA>

      <Callout kind="do" title="Optional extras: reading, lectures and labs (after the exercises above)">
        <p>
          <strong>Read</strong> OSTEP ch 30 (Condition Variables) and 31 (Semaphores). <strong>Watch (optional, pick
          one):</strong> Mythili Vutukuru L12–16 (concurrency block), or the Gate Smashers videos on semaphores,
          producer-consumer, readers-writers and dining philosophers (Hindi).
        </p>
        <p>
          <strong>OSTEP ch 30 homework</strong> (in your VM, after <code>make</code>): run{" "}
          <code>./main-two-cvs-if -p 1 -c 2 -m 1 -l 100 -v</code> until it fails, then <code>./main-two-cvs-while</code> with
          the same flags. Flags: <code>-p</code> producers, <code>-c</code> consumers, <code>-m</code> buffer size,{" "}
          <code>-l</code> items each producer makes, <code>-v</code> trace; <code>-P</code> / <code>-C</code> take sleep
          strings that pause producers / consumers at chosen points to force a particular interleaving.
        </p>
        <p>
          <strong>Mythili's pthreads lab</strong> (in your VM; skip it if your plan says Essentials only): producer-consumer with a mutex and
          condition variables, then the same with semaphores (<code>sem_init</code> works on Linux). Start from her starter
          code; test with several producers and consumers and check every item is consumed exactly once, like pc_cv.c's sums.
        </p>
        <p>
          <strong>Tier 2 (optional):</strong> The Little Book of Semaphores, ch 3 (signalling, rendezvous, mutex, multiplex,
          barrier, turnstile) and 4.1–4.4 (producer-consumer, readers-writers, no-starve mutex, dining philosophers).
        </p>
      </Callout>

      <Recap
        items={[
          <>A CV lets a thread sleep until a condition may be true: wait atomically releases the mutex; signal wakes one waiter.</>,
          <>Always <code>while (!condition) wait</code>: a woken thread may find the condition false again (Mesa semantics, spurious wakeups).</>,
          <>Bounded buffer = mutex + 2 CVs, or 3 semaphores (empty = N, full = 0, mutex = 1). Wait for the slot before the mutex.</>,
          <>Mutex: owned, sleeps. Binary semaphore: unowned, sleeps, also signals. Spinlock: busy-waits.</>,
          <>RW lock: first reader in locks writers out, last reader out lets them in; a turnstile prevents writer starvation.</>,
          <>Dining philosophers deadlock through a circular wait; break the symmetry.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain, with the two-consumer trace, why a CV wait sits in a <code>while</code>, and show cv_if.c failing.</>,
          <>You can write producer-consumer with a mutex + 2 CVs and with 3 semaphores from memory, with correct initial values and wait order.</>,
          <>You can code a reader-writer lock from memory and explain writer starvation and the turnstile fix.</>,
          <>You can fill the mutex vs binary semaphore vs spinlock table, including ownership.</>,
          <>You can explain the dining-philosophers deadlock and give two fixes.</>,
          <>You can build a semaphore from a mutex and a condition variable, solve the semaphore-value exercises, and explain priority inversion with priority inheritance and priority ceiling (Mars Pathfinder).</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 3: deadlock                                                  */
/* ------------------------------------------------------------------ */

const TRANSFER = String.raw`#include <stdio.h>
#include <unistd.h>
#include <signal.h>
#include <pthread.h>

typedef struct { const char *name; int id; int balance; pthread_mutex_t m; } account;
account A = {"A", 1, 1000, PTHREAD_MUTEX_INITIALIZER};
account B = {"B", 2, 1000, PTHREAD_MUTEX_INITIALIZER};

void transfer(const char *who, account *from, account *to, int amount) {
    pthread_mutex_lock(&from->m);
    printf("%s: locked %s, now wants %s\n", who, from->name, to->name);
    usleep(1000);                       // a little work: gives the other thread time to run
    pthread_mutex_lock(&to->m);
    from->balance -= amount;
    to->balance += amount;
    pthread_mutex_unlock(&to->m);
    pthread_mutex_unlock(&from->m);
}

void *t1(void *arg) { transfer("T1", &A, &B, 100); return NULL; }   // A -> B
void *t2(void *arg) { transfer("T2", &B, &A, 50);  return NULL; }   // B -> A

void on_alarm(int sig) {
    const char msg[] = "watchdog: no progress for 2 s -> deadlock\n";
    write(1, msg, sizeof msg - 1);
    _exit(1);
}

int main(void) {
    setbuf(stdout, NULL);               // print each line immediately
    signal(SIGALRM, on_alarm);
    alarm(2);                           // end the demo if it hangs
    pthread_t x, y;
    pthread_create(&x, NULL, t1, NULL);
    pthread_create(&y, NULL, t2, NULL);
    pthread_join(x, NULL);
    pthread_join(y, NULL);
    printf("done: A = %d, B = %d\n", A.balance, B.balance);
    return 0;
}`;

const ORDERED = String.raw`void transfer(const char *who, account *from, account *to, int amount) {
    account *first  = from->id < to->id ? from : to;   // always lock the lower id first
    account *second = from->id < to->id ? to : from;
    pthread_mutex_lock(&first->m);
    printf("%s: locked %s, now wants %s\n", who, first->name, second->name);
    usleep(1000);
    pthread_mutex_lock(&second->m);
    from->balance -= amount;
    to->balance += amount;
    pthread_mutex_unlock(&second->m);
    pthread_mutex_unlock(&first->m);
}`;

const TRYLOCK = String.raw`void transfer(const char *who, account *from, account *to, int amount) {
    int tries = 1;
    unsigned seed = who[1];                              // per-thread random seed
    for (;;) {
        pthread_mutex_lock(&from->m);
        usleep(1000);
        if (pthread_mutex_trylock(&to->m) == 0) break;   // got both: go
        pthread_mutex_unlock(&from->m);                  // can't: give back what we hold
        tries++;
        usleep(rand_r(&seed) % 3000);                    // random back-off, avoids livelock
    }
    printf("%s: got %s and %s after %d tries\n", who, from->name, to->name, tries);
    from->balance -= amount;
    to->balance += amount;
    pthread_mutex_unlock(&to->m);
    pthread_mutex_unlock(&from->m);
}`;

const BANKERS = String.raw`import java.util.*;

public class Bankers {
    // 5 processes, 3 resource types (A, B, C). Total = 10 A, 5 B, 7 C.
    static int[][] alloc = { {1,1,0}, {2,0,1}, {3,0,2}, {0,1,1}, {1,0,0} };
    static int[][] max   = { {5,3,2}, {3,2,2}, {9,0,4}, {2,2,2}, {4,3,3} };
    static int[] avail   = {3, 3, 3};

    static int[] need(int p) {
        int[] n = new int[3];
        for (int r = 0; r < 3; r++) n[r] = max[p][r] - alloc[p][r];
        return n;
    }

    static boolean fits(int[] a, int[] b) {          // a <= b in every column
        for (int r = 0; r < 3; r++) if (a[r] > b[r]) return false;
        return true;
    }

    // Safety algorithm: can every process finish in SOME order?
    static List<String> safeSequence() {
        int[] work = avail.clone();
        boolean[] done = new boolean[5];
        List<String> seq = new ArrayList<>();
        boolean progress = true;
        while (progress) {
            progress = false;
            for (int p = 0; p < 5; p++) {
                if (!done[p] && fits(need(p), work)) {
                    for (int r = 0; r < 3; r++) work[r] += alloc[p][r];   // p finishes, returns all it holds
                    done[p] = true;
                    progress = true;
                    seq.add("P" + p);
                    System.out.println("  P" + p + " needs " + Arrays.toString(need(p)) + " -> runs, Work = " + Arrays.toString(work));
                }
            }
        }
        return seq.size() == 5 ? seq : null;           // null = unsafe
    }

    // Resource-request algorithm: pretend to grant, keep it only if still safe.
    static void request(int p, int[] req) {
        System.out.println("P" + p + " requests " + Arrays.toString(req));
        if (!fits(req, need(p)))  { System.out.println("  error: more than its declared max"); return; }
        if (!fits(req, avail))    { System.out.println("  not available now: P" + p + " waits"); return; }
        for (int r = 0; r < 3; r++) { avail[r] -= req[r]; alloc[p][r] += req[r]; }
        List<String> seq = safeSequence();
        if (seq != null) {
            System.out.println("  safe " + seq + " -> GRANT");
        } else {
            for (int r = 0; r < 3; r++) { avail[r] += req[r]; alloc[p][r] -= req[r]; }   // roll back
            System.out.println("  unsafe -> DENY, P" + p + " waits");
        }
    }

    public static void main(String[] args) {
        System.out.println("Initial state:");
        System.out.println("  safe sequence " + safeSequence());
        request(1, new int[]{1, 0, 1});
        request(4, new int[]{2, 2, 2});
    }
}`;

const BANK_HEAD = ["process", "Allocation A B C", "Max A B C", "Need = Max − Alloc", "done?"];
function bank(done: string[]) {
  const rows = [
    ["P0", "1 1 0", "5 3 2", "4 2 2"],
    ["P1", "2 0 1", "3 2 2", "1 2 1"],
    ["P2", "3 0 2", "9 0 4", "6 0 2"],
    ["P3", "0 1 1", "2 2 2", "2 1 1"],
    ["P4", "1 0 0", "4 3 3", "3 3 3"],
  ];
  return rows.map((r) => [...r, done.includes(r[0]) ? "✓" : ""]);
}

function DeadlockBody() {
  return (
    <>
      <Scenario
        title="Two transfers between the same two accounts"
        cast={[
          ["A, B", "two bank accounts, each a struct with a balance and its own mutex. A has id 1, B has id 2"],
          ["T1", "a thread moving 100 from A to B: locks A, then B"],
          ["T2", "a thread moving 50 from B to A: locks B, then A"],
          ["watchdog", "an alarm(2) timer, so the demo ends instead of hanging forever"],
          ["banker", "in the avoidance section, the OS acting as a careful banker: it grants a request only if everyone can still finish"],
        ]}
      >
        <p>
          Every transfer locks both accounts so the money can't be half-moved. Each transfer is correct on its own. Run two
          of them in opposite directions at the same time and the program freezes forever. This lesson shows that freeze for
          real, names the four conditions behind every deadlock, fixes it by breaking each one, then covers the OS-level
          strategies: avoidance (Banker's algorithm, with a full numerical) and detection.
        </p>
      </Scenario>

      <h2>A real deadlock in 40 lines</h2>
      <Code
        id="xfer"
        file="transfer.c"
        code={TRANSFER}
        hl="11,14"
        output={`T1: locked A, now wants B
T2: locked B, now wants A
watchdog: no progress for 2 s -> deadlock`}
        note="Real run on macOS, exit status 1. The usleep makes the bad interleaving happen every time; without it the program would deadlock only sometimes, which is worse."
      />
      <Flow
        caption={<>What happened. After the second line, each thread waits for a lock the other one holds, and neither will ever let go.</>}
        chart={`sequenceDiagram
  participant T1
  participant A as lock A
  participant B as lock B
  participant T2
  T1->>A: lock (got it)
  T2->>B: lock (got it)
  T1->>B: lock, blocks: T2 holds B
  T2->>A: lock, blocks: T1 holds A
  Note over T1,T2: both asleep forever, the watchdog fires after 2 s`}
      />
      <p>
        <strong>Deadlock</strong>: a set of threads where each one waits for a resource held by another thread in the same
        set, so none can ever continue.
      </p>

      <h2>Coffman's four conditions</h2>
      <p>A deadlock can happen only if all four hold at once. Break any one and it can't happen:</p>
      <Table
        head={["Condition", "In transfer.c", "Prevention: break it by…", "Cost"]}
        rows={[
          ["Mutual exclusion: a resource has one holder at a time", "a mutex has one owner", "making the resource shareable (read-only data needs no lock), spooling it (a printer daemon owns the printer; everyone else just queues jobs), or lock-free structures built on CAS", "only works for some resources; lock-free code is hard"],
          ["Hold and wait: hold one, wait for another", "T1 holds A while waiting for B", "acquiring everything at once (one global lock around the acquisition, or request all up front)", "less concurrency; must know every lock in advance"],
          ["No preemption: nobody can take a held lock away", "nobody can take A from T1", "trylock + back off: release what you hold if the next lock is busy", "wasted work; livelock risk"],
          ["Circular wait: T1 → B → T2 → A → T1", "the two threads lock in opposite orders", "a global lock order: always lock the lower id first", "every code path must follow the order"],
        ]}
      />

      <h2>Resource-allocation graphs</h2>
      <p>
        Draw threads and resources as nodes. An arrow from a resource to a thread means "held by"; from a thread to a resource,
        "waiting for". With one instance of each resource, a <strong>cycle means deadlock</strong>.
      </p>
      <Compare>
        <Side kind="bad" title="transfer.c: cycle → deadlock">
          <Flow
            chart={`flowchart LR
  A["lock A"] -- "held by" --> T1["T1"]
  T1 -- "waits for" --> B["lock B"]
  B -- "held by" --> T2["T2"]
  T2 -- "waits for" --> A`}
          />
        </Side>
        <Side kind="good" title="Lock ordering: no cycle">
          <Flow
            chart={`flowchart LR
  A["lock A"] -- "held by" --> T1["T1"]
  T1 -- "waits for" --> B["lock B (free)"]
  T2["T2"] -- "waits for" --> A`}
          />
        </Side>
      </Compare>
      <Callout kind="trap" title="Trap: several instances per resource">
        <p>
          If a resource type has several identical instances (3 printers, 5 DB connections), a cycle is necessary but{" "}
          <em>not sufficient</em>: some other holder may finish and free an instance, breaking the cycle. That is why the
          multi-instance case needs an algorithm like Banker's.
        </p>
      </Callout>

      <h2>Prevention in code</h2>
      <p>
        <strong>Break circular wait with a lock order.</strong> Both threads lock the account with the lower id first, so the
        cycle can't form. Only <code>transfer()</code> changes:
      </p>
      <Code
        id="ordered"
        lang="c" file="transfer_ordered.c (transfer only; the rest as in transfer.c)"
        code={ORDERED}
        hl="2-3"
        output={`T1: locked A, now wants B
T2: locked A, now wants B
done: A = 950, B = 1050`}
        note="Real run. T2 now waits for A (held by T1) while holding nothing, so T1 can always finish. 1000 − 100 + 50 = 950."
      />
      <p>
        <strong>Break no-preemption with trylock and back-off.</strong> If the second lock is busy, give back the first and
        try again later:
      </p>
      <Code
        id="trylock"
        lang="c" file="transfer_trylock.c (transfer only; also #include <stdlib.h>)"
        code={TRYLOCK}
        hl="7-10"
        output={`T2: got B and A after 1 tries
T1: got A and B after 2 tries
done: A = 950, B = 1050`}
        note="Real run; the number of tries varies (1 to 3 in our runs)."
      />
      <Points>
        <li><strong>Break hold-and-wait</strong>: wrap every multi-lock acquisition in one global <code>acquire</code> lock, or ask for all locks in one call. Simple, but serialises the lock-taking.</li>
        <li><strong>Break mutual exclusion</strong>: for a simple balance you could use an atomic add (CAS) and no lock at all; for a two-account transfer that must be all-or-nothing, you can't easily.</li>
      </Points>

      <h2>Avoidance: the Banker's algorithm</h2>
      <p>
        Prevention restricts how programs lock. <strong>Avoidance</strong> lets them lock freely, but the OS checks every
        request first. Each process declares its <strong>maximum</strong> need up front. A state is <strong>safe</strong> if
        there is some order (a <em>safe sequence</em>) in which every process can get its remaining need, finish and return
        everything. Before granting a request, the OS pretends to grant it and runs the safety check: safe → grant, unsafe →
        make the process wait.
      </p>
      <p>
        Five processes, three resource types. Totals: A = 10, B = 5, C = 7. Currently allocated: 7 A, 2 B, 4 C, so{" "}
        <strong>Available = (3, 3, 3)</strong>.
      </p>
      <Rows title="The state (Need = Max − Allocation)" head={BANK_HEAD} rows={bank([])} />
      <p>
        <strong>Safety algorithm.</strong> Work = Available. Repeatedly find an unfinished process whose Need ≤ Work in every
        column; pretend it runs to the end and returns its Allocation (Work += Allocation). If all finish, the state is safe.
      </p>
      <Stepper code="bank" after={<Code id="bank" file="Bankers.java" code={BANKERS} output={`Initial state:
  P1 needs [1, 2, 1] -> runs, Work = [5, 3, 4]
  P3 needs [2, 1, 1] -> runs, Work = [5, 4, 5]
  P4 needs [3, 3, 3] -> runs, Work = [6, 4, 5]
  P0 needs [4, 2, 2] -> runs, Work = [7, 5, 5]
  P2 needs [6, 0, 2] -> runs, Work = [10, 5, 7]
  safe sequence [P1, P3, P4, P0, P2]
P1 requests [1, 0, 1]
  P1 needs [0, 2, 0] -> runs, Work = [5, 3, 4]
  P3 needs [2, 1, 1] -> runs, Work = [5, 4, 5]
  P4 needs [3, 3, 3] -> runs, Work = [6, 4, 5]
  P0 needs [4, 2, 2] -> runs, Work = [7, 5, 5]
  P2 needs [6, 0, 2] -> runs, Work = [10, 5, 7]
  safe [P1, P3, P4, P0, P2] -> GRANT
P4 requests [2, 2, 2]
  unsafe -> DENY, P4 waits`} note="Real run (javac + java, JDK 26). The hand derivation in the stepper matches it line for line; also checked with a separate Python script." />}>
        <Step line="22,28-29" caption={<>Work = (3, 3, 3). P0 needs (4, 2, 2): 4 &gt; 3 A, no. P1 needs (1, 2, 1) ≤ (3, 3, 3): yes.</>}>
          <Rows head={BANK_HEAD} rows={bank([])} hl={[2]} note="Work = (3, 3, 3)" />
        </Step>
        <Step line="30-33" caption={<>P1 finishes and returns (2, 0, 1): Work = (3, 3, 3) + (2, 0, 1) = <b>(5, 3, 4)</b>. Next, P2 needs (6, 0, 2): 6 &gt; 5 A, not yet.</>}>
          <Rows head={BANK_HEAD} rows={bank(["P1"])} hl={[3]} dim={[2]} note="Work = (5, 3, 4)" />
        </Step>
        <Step line="29-30" caption={<>P3 needs (2, 1, 1) ≤ (5, 3, 4): runs, returns (0, 1, 1). Work = <b>(5, 4, 5)</b>.</>}>
          <Rows head={BANK_HEAD} rows={bank(["P1", "P3"])} hl={[4]} dim={[2]} note="Work = (5, 4, 5)" />
        </Step>
        <Step line="29-30" caption={<>P4 needs (3, 3, 3) ≤ (5, 4, 5): runs, returns (1, 0, 0). Work = <b>(6, 4, 5)</b>. End of the first pass; P0 and P2 are left.</>}>
          <Rows head={BANK_HEAD} rows={bank(["P1", "P3", "P4"])} hl={[5]} dim={[2, 4]} note="Work = (6, 4, 5)" />
        </Step>
        <Step line="26-30" caption={<>Second pass. P0 needs (4, 2, 2) ≤ (6, 4, 5): runs, returns (1, 1, 0). Work = <b>(7, 5, 5)</b>.</>}>
          <Rows head={BANK_HEAD} rows={bank(["P1", "P3", "P4", "P0"])} hl={[1]} dim={[2, 4, 5]} note="Work = (7, 5, 5)" />
        </Step>
        <Step line="29-38" caption={<>P2 needs (6, 0, 2) ≤ (7, 5, 5): runs, returns (3, 0, 2). Work = (10, 5, 7) = the totals. Everyone finished: <b>safe</b>, sequence ⟨P1, P3, P4, P0, P2⟩.</>}>
          <Rows head={BANK_HEAD} rows={bank(["P0", "P1", "P2", "P3", "P4"])} hl={[3]} dim={[1, 2, 4, 5]} note="Work = (10, 5, 7)" />
        </Step>
      </Stepper>
      <p>
        <strong>Requests.</strong> P1 asks for (1, 0, 1). Check 1: ≤ its Need (1, 2, 1) ✓. Check 2: ≤ Available (3, 3, 3) ✓.
        Pretend: Available = (2, 3, 2), P1's Allocation = (3, 0, 2), Need = (0, 2, 0). The safety check still finds ⟨P1, P3, P4,
        P0, P2⟩, so <strong>grant</strong>. Then P4 asks for (2, 2, 2): ≤ its Need (3, 3, 3) ✓ and ≤ Available (2, 3, 2) ✓, but
        pretending leaves Available = (0, 1, 0), and no process's Need fits in that (P1 needs 2 B, everyone else needs A).{" "}
        <strong>Unsafe → deny</strong>: P4 waits, even though the resources are physically free.
      </p>
      <Callout kind="warn" title="Unsafe is not the same as deadlocked">
        <p>
          A safe state guarantees no deadlock. An unsafe state only means deadlock is <em>possible</em> if processes really ask
          for their maximums. Banker's refuses to take the risk. In practice it is rarely used in general-purpose OSes:
          processes don't know their maximum needs, come and go constantly, and the check costs O(n² × m) per request. It is a
          favourite interview numerical and appears in some embedded and real-time systems.
        </p>
      </Callout>

      <h2>How many resources make deadlock impossible?</h2>
      <p>
        A quick formula for the single-resource-type case. <strong>n</strong> processes share <strong>R</strong> identical
        instances of one resource (say tape drives). Each process needs at most <strong>k</strong> at the same time, takes
        them one by one, and gives all of them back only when it finishes.
      </p>
      <p>
        Think of the worst moment: every process holds k − 1 drives and waits for one more. That uses n(k − 1) drives and
        nobody can finish. One extra drive lets someone reach k, finish and return all k, which unblocks the others. So:
      </p>
      <p><code>deadlock is impossible  ⇔  R ≥ n(k − 1) + 1</code></p>
      <Rows
        title="3 processes, each needs up to 2 drives"
        head={["drives R", "worst state", "deadlock possible?"]}
        rows={[
          [3, "P0, P1, P2 hold 1 each and each wants 1 more: 0 free", "yes"],
          ["4 = 3 × (2 − 1) + 1", "same, but 1 drive is free: someone gets it, finishes, returns 2", "no"],
        ]}
        hl={[2]}
      />
      <p>
        If the processes need different maximums k₁, k₂, …, the same argument gives{" "}
        <code>R ≥ (k₁ − 1) + (k₂ − 1) + … + 1</code>.
      </p>

      <h2>Detection and recovery</h2>
      <p>
        The third strategy: let deadlocks happen, notice, and recover. With one instance per resource,{" "}
        <strong>detect</strong> by building a <strong>wait-for graph</strong> (thread → thread it waits on) and looking for a
        cycle. <strong>Recover</strong> by aborting a victim (the youngest, or the one with the least work done), rolling it
        back, or preempting its resources.
      </p>
      <p>
        With several instances per resource, a cycle proves nothing, so the detector runs a Banker-like loop. The difference:
        it uses each process's current <strong>Request</strong> (what it is blocked on right now) instead of Need, and it
        assumes optimistically that a process whose request can be met will finish and return everything. Whoever can never be
        satisfied is deadlocked. Five processes, three resource types (totals A = 4, B = 3, C = 4), Available = (0, 0, 0):
      </p>
      <Rows
        title="Detection: state at the moment the detector runs"
        head={["process", "Allocation A B C", "Request A B C", "blocked on"]}
        rows={[
          ["P0", "1 0 1", "0 1 0", "a B"],
          ["P1", "2 1 0", "0 0 2", "two C (held by P0, P3, P4)"],
          ["P2", "0 1 0", "0 0 0", "nothing: running"],
          ["P3", "1 1 1", "2 0 0", "two A (held by P0, P1, P3)"],
          ["P4", "0 0 2", "0 2 0", "two B (held by P1, P2, P3)"],
        ]}
      />
      <Rows
        title="The Work loop (Work starts at Available = 0, 0, 0)"
        head={["pass", "process", "Request ≤ Work?", "Work afterwards"]}
        rows={[
          [1, "P0", "(0, 1, 0) ≤ (0, 0, 0)? no", "(0, 0, 0)"],
          [1, "P1", "(0, 0, 2)? no", "(0, 0, 0)"],
          [1, "P2", "(0, 0, 0) ≤ (0, 0, 0)? yes, finishes", "(0, 1, 0)"],
          [1, "P3, P4", "(2, 0, 0), (0, 2, 0)? no", "(0, 1, 0)"],
          [2, "P0", "(0, 1, 0) ≤ (0, 1, 0)? yes, finishes", "(1, 1, 1)"],
          [2, "P1, P3, P4", "(0, 0, 2), (2, 0, 0), (0, 2, 0) ≤ (1, 1, 1)? no", "(1, 1, 1)"],
          [3, "—", "no change: stop", "deadlocked set {P1, P3, P4}"],
        ]}
        hl={[3, 5, 7]}
        note="Checked with a small Python script. Recovery: abort P3 and its (1, 1, 1) comes back: Work (2, 2, 2) → P1 finishes → (4, 3, 2) → P4 finishes → (4, 3, 4). One victim is enough."
      />
      <Flow
        caption={<>The four ways to deal with deadlock, and who uses each.</>}
        chart={`flowchart TD
  D["deadlock possible?"] --> P["Prevention<br/>break one Coffman condition"]
  D --> AV["Avoidance<br/>Banker's: only enter safe states"]
  D --> DET["Detection + recovery<br/>find a cycle, abort a victim"]
  D --> IG["Ignore it<br/>ostrich: reboot if it happens"]
  P --> P1["lock ordering in app and kernel code"]
  AV --> AV1["rare: needs max claims"]
  DET --> DET1["databases: Postgres, InnoDB<br/>JVM tooling: jstack"]
  IG --> IG1["Linux and Windows for user-space locks"]`}
      />
      <Deep title="How databases and the JVM detect deadlocks (optional)">
      <Points>
        <li><strong>PostgreSQL</strong> waits <code>deadlock_timeout</code> (1 s by default), then checks the wait-for graph and aborts one transaction with <code>ERROR: deadlock detected</code>.</li>
        <li><strong>MySQL InnoDB</strong> checks immediately and rolls back the transaction that changed fewer rows (per the MySQL 8 manual).</li>
        <li><strong>The JVM</strong> can find Java-level deadlocks on demand. Here is transfer.c's bug written in Java (<code>synchronized (from) {"{"} sleep(100); synchronized (to) {"{"} … {"}"} {"}"}</code>), run, then inspected:</li>
      </Points>
      <Code
        id="jstack"
        file="Terminal"
        code={`java Transfer &          # T1: transfer(A, B), T2: transfer(B, A)
jstack <pid>`}
        output={`Found one Java-level deadlock:
=============================
"T1":
  waiting to lock monitor 0x00000076d0d22300 (object 0x0000007000e12568, a java.lang.Object),
  which is held by "T2"

"T2":
  waiting to lock monitor 0x00000076d0d223e0 (object 0x0000007000e12558, a java.lang.Object),
  which is held by "T1"
...
Found 1 deadlock.`}
        note="Real run, JDK 26 on macOS (stack traces trimmed). jstack draws the wait-for graph for you. OS-6 fixes this Java version two ways."
      />
      </Deep>

      <h2>Livelock and starvation</h2>
      <Table
        head={["", "Deadlock", "Livelock", "Starvation"]}
        rows={[
          ["What you see", "threads asleep, 0% CPU, no progress", "threads busy, 100% CPU, no progress", "others progress, one thread never does"],
          ["Example", "transfer.c", "both transfers trylock, fail, back off and retry in lockstep, forever", "the writer in rwlock.c waiting 290 ms behind readers"],
          ["Fix", "lock order, trylock, detection", "random back-off (transfer_trylock.c)", "fairness: turnstile, ticket lock, aging"],
        ]}
      />
      <Flow
        caption={<>Livelock with trylock and a <em>fixed</em> back-off: both threads repeat the same moves in lockstep, stay busy, and never finish.</>}
        chart={`sequenceDiagram
  participant T1
  participant A as lock A
  participant B as lock B
  participant T2
  T1->>A: lock (got it)
  T2->>B: lock (got it)
  T1->>B: trylock fails, T2 holds B
  T2->>A: trylock fails, T1 holds A
  T1->>A: unlock
  T2->>B: unlock
  Note over T1,T2: both wait exactly 1 ms
  T1->>A: lock again (got it)
  T2->>B: lock again (got it)
  Note over T1,T2: same state as before: repeat forever`}
      />
      <p>
        Random back-off breaks the lockstep: one thread waits longer, the other gets both locks. An honest note: we tried to
        show livelock for real by replacing the random back-off with a fixed 1 ms. On this Mac the tie still broke after 1–2
        tries, because thread timing jitters on its own. Livelock is real (two people stepping aside in a
        corridor), but rarely this easy to reproduce, which is exactly why it's nasty in production.
      </p>

      <h2>Not every concurrency bug is a deadlock</h2>
      <p>
        Studies of real bugs (summarised in OSTEP ch 32) found that most non-deadlock bugs are of two kinds. Both fragments below
        use the order-queue example; they are fragments, not runnable programs.
      </p>
      <Compare>
        <Side kind="bad" title="Atomicity violation: check, then act">
          <Code
            id="atom"
            lang="c" file="dispatch.c (fragment)"
            code={`// T1 (dispatcher)
if (order->driver != NULL)            // 1. check
    notify(order->driver->phone);     // 3. use: crash, driver is now NULL

// T2 (cancel), runs between 1 and 3
order->driver = NULL;                 // 2. change`}
          />
          <p>The check and the use were meant to be one atomic step. Fix: hold the order's lock around both.</p>
        </Side>
        <Side kind="bad" title="Order violation: used before set">
          <Code
            id="order"
            lang="c" file="startup.c (fragment)"
            code={`// main thread
pthread_create(&t, NULL, dispatcher, NULL);
queue = make_queue();                 // 2. initialise

// dispatcher thread
take(queue);                          // 1. may run first: queue is NULL`}
          />
          <p>A must happen before B, but nothing forces it. Fix: initialise before creating the thread, or make the thread wait on a CV/semaphore.</p>
        </Side>
      </Compare>

      <h2>Predict the output</h2>
      <Trap n={1} title="Same direction" tag="deadlock" q="Change T2 to transfer from A to B as well (both lock A, then B). Can transfer.c deadlock?">
        <p>No. Both lock in the same order, so whoever gets A first also gets B; there is no circular wait.</p>
      </Trap>
      <Trap n={2} title="A cycle with spare printers" tag="RAG" q="T1 holds printer #1 and waits for the scanner; T2 holds the scanner and waits for a printer. There are 2 printers, and printer #2 is held by T3, which is about to finish. Deadlock?">
        <p>No. The graph has a cycle, but printers have two instances: when T3 releases printer #2, T2 gets it, finishes and frees the scanner.</p>
      </Trap>
      <Trap n={3} title="Same request, earlier" tag="Banker's" q="P4's request for (2, 2, 2) was denied after P1's grant. What if P4 had asked first, in the initial state (Available 3, 3, 3)?">
        <p>
          <strong>Grant.</strong> Afterwards Available = (1, 1, 1) and P4's remaining Need = (3, 3, 3) − (2, 2, 2) = (1, 1, 1), which
          fits. P4 finishes → Work (4, 3, 3) → P0 → (5, 4, 3) → P1 → (7, 4, 4) → P2 → (10, 4, 6) → P3 → (10, 5, 7). Safe sequence
          ⟨P4, P0, P1, P2, P3⟩. Safety depends on the whole state, not on the request alone.
        </p>
      </Trap>
      <Trap n={4} title="Unsafe means stuck?" tag="Banker's" q="The system is in an unsafe state. Is it deadlocked?">
        <p>Not necessarily. Unsafe means a deadlock <em>can</em> happen if processes request their maximums; they might not.</p>
      </Trap>

      <h2>Your turn</h2>
      <p>A second Banker's problem with new numbers, then the resource formula. Work on paper; check the Banker's one with Bankers.java by editing its arrays if you like.</p>
      <Exercise
        title="Banker's: Need, safe sequence, two requests"
        hint={<>Available = Total − (sum of each Allocation column). Then run the safety loop: scan P0…P4 and take the first process that fits; after each one finishes, continue the scan from where you are, wrapping round to P0 after P4, until everyone has finished or a full round finds nobody.</>}
        solution={
          <>
            <p>Allocated = (7, 5, 6), so <strong>Available = (9, 6, 8) − (7, 5, 6) = (2, 1, 2)</strong>.</p>
            <Rows head={["process", "Need = Max − Alloc"]} rows={[["P0", "2 2 1"], ["P1", "2 1 2"], ["P2", "2 2 2"], ["P3", "1 1 1"], ["P4", "1 1 2"]]} />
            <Rows
              title="Safety loop from Work = (2, 1, 2)"
              head={["process", "Need ≤ Work?", "Work afterwards"]}
              rows={[
                ["P0", "(2, 2, 1): 2 B > 1, no", "(2, 1, 2)"],
                ["P1", "(2, 1, 2) ✓", "(4, 2, 2)"],
                ["P2", "(2, 2, 2) ✓", "(4, 4, 3)"],
                ["P3", "(1, 1, 1) ✓", "(7, 5, 4)"],
                ["P4", "(1, 1, 2) ✓", "(8, 6, 6)"],
                ["P0 (second pass)", "(2, 2, 1) ✓", "(9, 6, 8) = Total"],
              ]}
              note="Safe: ⟨P1, P2, P3, P4, P0⟩. Other orders, such as ⟨P1, P3, P4, P0, P2⟩, are also correct; any one safe sequence proves the state safe."
            />
            <Points>
              <li><strong>P0 asks for (1, 0, 1):</strong> ≤ Need (2, 2, 1) ✓, ≤ Available (2, 1, 2) ✓. Pretend: Available (1, 1, 1), P0's Need (1, 2, 0). P3 fits → (4, 2, 2); P4 → (5, 3, 4); P0 → (7, 3, 7); P1 → (9, 4, 7); P2 → (9, 6, 8). Safe ⟨P3, P4, P0, P1, P2⟩ → <strong>grant</strong>.</li>
              <li><strong>P2 asks for (1, 1, 1)</strong> (in the original state): ≤ Need ✓, ≤ Available ✓. Pretend: Available (1, 0, 1). Every process still needs at least 1 B, and 0 B are free: nobody can finish → unsafe → <strong>deny</strong>.</li>
            </Points>
          </>
        }
      >
        <p>Five processes, three resource types. Totals: A = 9, B = 6, C = 8.</p>
        <Rows
          head={["process", "Allocation A B C", "Max A B C"]}
          rows={[
              ["P0", "1 0 2", "3 2 3"],
              ["P1", "2 1 0", "4 2 2"],
              ["P2", "0 2 1", "2 4 3"],
              ["P3", "3 1 1", "4 2 2"],
              ["P4", "1 1 2", "2 2 4"],
          ]}
        />
        <p>
          (a) Compute Available and the Need table. (b) Is the state safe? Give a safe sequence. (c) P0 requests (1, 0, 1):
          grant or deny? (d) Starting again from the original state, P2 requests (1, 1, 1): grant or deny?
        </p>
      </Exercise>
      <Exercise
        title="Minimum resources (1)"
        hint={<>R = n(k − 1) + 1.</>}
        solution={<p>4 × (3 − 1) + 1 = <strong>9</strong> drives. With 8, all four could hold 2 each and wait forever.</p>}
      >
        <p>4 processes share identical tape drives; each needs at most 3 at a time. What is the minimum number of drives that guarantees no deadlock?</p>
      </Exercise>
      <Exercise
        title="Minimum resources (2): turn the formula around"
        hint={<>Solve n(k − 1) + 1 ≤ R for the unknown, and round down.</>}
        solution={
          <Points>
            <li>(a) n(2 − 1) + 1 ≤ 6 → n ≤ 5. At most <strong>5</strong> processes. With 6 processes, each could hold 1 and wait.</li>
            <li>(b) 4(k − 1) + 1 ≤ 10 → k − 1 ≤ 2.25 → k ≤ 3.25, so at most <strong>3</strong> per process. Check: 4 × 2 + 1 = 9 ≤ 10 ✓; with k = 4 you'd need 13.</li>
          </Points>
        }
      >
        <p>
          (a) A system has 6 identical resources and each process needs at most 2. What is the largest number of processes that
          can never deadlock? (b) 10 identical resources, 4 processes: what is the largest maximum need k per process that
          still rules out deadlock?
        </p>
      </Exercise>
      <Exercise
        title="Minimum resources (3): different needs"
        hint={<>Each process can be stuck one short of its own maximum.</>}
        solution={
          <p>
            (3 − 1) + (4 − 1) + (5 − 1) + 1 = 2 + 3 + 4 + 1 = <strong>10</strong>. With 9, the deadlocked state is: P1 holds 2, P2
            holds 3, P3 holds 4 (all 9 used), and each waits for one more.
          </p>
        }
      >
        <p>Three processes need at most 3, 4 and 5 instances of one resource. What is the minimum number of instances for a deadlock-free system? With one fewer, describe a deadlocked state.</p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="What are the four Coffman conditions? Give a prevention technique for each.">
        <p><strong>Definition.</strong> Mutual exclusion, hold and wait, no preemption, circular wait; all four are needed for deadlock.</p>
        <p><strong>Mechanism.</strong> Break them with lock-free structures; acquiring all locks at once; trylock and release on failure; a global lock order.</p>
        <p><strong>Trade-off.</strong> Lock ordering is the cheapest and most common; all-at-once loses concurrency; trylock risks livelock; lock-free is hard.</p>
        <p><strong>Real system.</strong> transfer.c deadlocked; locking the lower account id first fixed it; the Linux kernel documents its lock order and checks it with lockdep.</p>
      </QA>
      <QA level="basic" q="Prevention vs avoidance vs detection: what's the difference?">
        <p><strong>Definition.</strong> Prevention makes deadlock structurally impossible; avoidance refuses requests that could lead to it; detection lets it happen and recovers.</p>
        <p><strong>Mechanism.</strong> Prevention: rules like lock ordering. Avoidance: Banker's safety check on each request. Detection: find a cycle in the wait-for graph, abort a victim.</p>
        <p><strong>Trade-off.</strong> Prevention constrains programmers; avoidance needs max claims and costs a check per request; detection wastes the victim's work.</p>
        <p><strong>Real system.</strong> Applications prevent; databases detect (Postgres after 1 s); general-purpose OSes mostly ignore deadlocks among user threads.</p>
      </QA>
      <QA level="mid" q="Walk through a Banker's numerical.">
        <p><strong>Definition.</strong> Need = Max − Allocation; a state is safe if some order lets every process finish.</p>
        <p><strong>Mechanism.</strong> With Available (3, 3, 3): P1 (Need 1, 2, 1) runs → Work (5, 3, 4); P3 → (5, 4, 5); P4 → (6, 4, 5); P0 → (7, 5, 5); P2 → (10, 5, 7). Safe sequence ⟨P1, P3, P4, P0, P2⟩. A request is granted only if it fits Need and Available and the pretend state is still safe: P1's (1, 0, 1) yes, P4's (2, 2, 2) no.</p>
        <p><strong>Trade-off.</strong> Guarantees no deadlock but needs maximums in advance and is O(n² × m) per request.</p>
        <p><strong>Real system.</strong> Mostly an exam tool; the same safety idea underlies admission control (only accept work you can finish).</p>
      </QA>
      <QA level="mid" q="Deadlock vs livelock vs starvation?">
        <p><strong>Definition.</strong> Deadlock: everyone waits forever. Livelock: everyone keeps acting but no one progresses. Starvation: some progress, one thread never.</p>
        <p><strong>Mechanism.</strong> Deadlock needs a circular wait; livelock comes from symmetric retry (trylock, back off, retry in lockstep); starvation comes from unfair scheduling or locking (readers forever overlapping a writer).</p>
        <p><strong>Trade-off.</strong> Fixing deadlock with trylock can create livelock, which random back-off fixes; fairness fixes starvation but can reduce throughput.</p>
        <p><strong>Real system.</strong> Ethernet's random exponential back-off is the classic livelock cure.</p>
      </QA>
      <QA level="mid" q="Your Java service hangs. How do you find and fix a deadlock?">
        <p><strong>Definition.</strong> A Java-level deadlock is a cycle of threads waiting on monitors or locks held by each other.</p>
        <p><strong>Mechanism.</strong> Run <code>jstack &lt;pid&gt;</code> (or <code>jcmd &lt;pid&gt; Thread.print</code>): it prints "Found one Java-level deadlock" with who holds and who waits, as above.</p>
        <p><strong>Trade-off.</strong> Fix with a global lock order (e.g. by account id) or <code>tryLock(timeout)</code> with back-off; ordering is simpler, tryLock handles locks you can't order.</p>
        <p><strong>Real system.</strong> The classic bank-transfer interview question; <a href="#/os/java-patterns">OS-6</a> does both fixes.</p>
      </QA>
      <QA level="adv" q="How do databases handle deadlocks?">
        <p><strong>Definition.</strong> They detect and recover rather than prevent, because transactions lock rows in an order the database can't control.</p>
        <p><strong>Mechanism.</strong> Build a wait-for graph of transactions; on a cycle, abort one (the victim), release its locks, report an error to its client.</p>
        <p><strong>Trade-off.</strong> Applications must be ready to retry; detection runs periodically or after a timeout to save CPU.</p>
        <p><strong>Real system.</strong> Postgres: <code>deadlock_timeout</code> = 1 s then <code>ERROR: deadlock detected</code>; InnoDB detects immediately (per the MySQL 8 manual). <a href="#/dbms/acid">DB-3</a> revisits this.</p>
      </QA>
      <QA level="adv" q="Besides deadlock, what kinds of concurrency bugs are common?">
        <p><strong>Definition.</strong> Atomicity violations (a check and its use are separated) and order violations (A must happen before B but isn't forced to).</p>
        <p><strong>Mechanism.</strong> Check-then-act on a shared pointer that another thread clears; a thread using a queue before main initialises it.</p>
        <p><strong>Trade-off.</strong> Fixes are locks around the whole check-and-act, and CVs, semaphores or joins to enforce order; both add waiting.</p>
        <p><strong>Real system.</strong> Java's <code>ConcurrentHashMap.computeIfAbsent</code> exists to turn check-then-put into one atomic operation.</p>
      </QA>

      <Callout kind="do" title="Optional extras: reading, videos and homework (after the exercises above)">
        <p>
          <strong>Read</strong> OSTEP ch 32 (Common Concurrency Problems). <strong>Watch (optional)</strong> the Gate Smashers videos on
          deadlock, its conditions, resource-allocation graphs and the Banker's algorithm (Hindi): do every Banker's numerical
          they show on paper before they solve it, and check yourself with Bankers.java by editing the arrays.
        </p>
        <p>
          <strong>OSTEP ch 32 homework</strong> (in your VM, after <code>make</code>). First{" "}
          <code>./vector-deadlock -n 2 -l 1 -v</code> (2 threads, 1 loop, verbose): it finishes. It only deadlocks with{" "}
          <code>-d</code>, which makes the threads add the vectors in opposite orders: <code>./vector-deadlock -n 2 -l 10000 -d -v</code>{" "}
          hangs sooner or later. Then run each fixed version (<code>vector-global-order</code>, <code>vector-try-wait</code>,{" "}
          <code>vector-avoid-hold-and-wait</code>, <code>vector-nolock</code>) with <code>-n 2 -l 100000 -d -t</code> (
          <code>-t</code> prints the run time), and again with <code>-p</code> (each thread works on its own vectors: the
          no-contention baseline). For each, name the Coffman condition it breaks and compare the times.
        </p>
      </Callout>

      <Recap
        items={[
          <>Deadlock = a cycle of threads each waiting for a lock another holds. transfer.c locked A→B and B→A and froze.</>,
          <>Coffman: mutual exclusion, hold and wait, no preemption, circular wait. Break one: lock-free, all-at-once, trylock, lock order.</>,
          <>RAG: with single-instance resources a cycle = deadlock; with several instances it's only a warning.</>,
          <>Banker's: Need = Max − Alloc; safe if some order lets all finish; grant only requests that keep the state safe.</>,
          <>Detection + recovery is what databases do (multi-instance: a Banker-like loop over current Requests); jstack finds Java deadlocks.</>,
          <>Livelock (busy, no progress) and starvation (one thread never runs) are cousins; atomicity and order violations are the common non-deadlock bugs.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You ran transfer.c and both fixes, and can say which Coffman condition each fix breaks.</>,
          <>You can state the four Coffman conditions with a prevention technique for each, from memory.</>,
          <>You can draw the resource-allocation graph for T1, T2, A and B, point to the cycle, and explain when a cycle does not mean deadlock.</>,
          <>You can solve a Banker's numerical (Need table, safe sequence, grant or deny a request) in under 10 minutes; this lesson's: ⟨P1, P3, P4, P0, P2⟩, P1's (1, 0, 1) granted, P4's (2, 2, 2) denied.</>,
          <>You can explain deadlock vs livelock vs starvation and give one atomicity and one order violation.</>,
          <>You solved the second Banker's set (safe ⟨P1, P2, P3, P4, P0⟩, grant P0, deny P2) and can apply R ≥ n(k − 1) + 1 forwards and backwards.</>,
        ]}
      />
    </>
  );
}

export const OS_CONCURRENCY: CoreLesson[] = [
  {
    id: "threads-locks",
    title: "Threads, races and locks",
    module: "OS-5 · Concurrency",
    step: "OS-5",
    tier: 1,
    lede: "Watch two threads lose half a million increments, see exactly why counter++ isn't atomic, fix it with a mutex, and see how test-and-set and compare-and-swap make locks work (Peterson's algorithm as an optional extra).",
    Body: ThreadsLocksBody,
  },
  {
    id: "cv-semaphores",
    title: "Condition variables, semaphores and classic problems",
    module: "OS-5 · Concurrency",
    step: "OS-5",
    tier: 1,
    lede: "Make threads wait without spinning: condition variables (and the while-not-if bug, reproduced), semaphores (and how to build one), producer-consumer, priority inversion, reader-writer locks and dining philosophers.",
    Body: CvSemaphoresBody,
  },
  {
    id: "deadlock",
    title: "Deadlock",
    module: "OS-5 · Concurrency",
    step: "OS-5",
    tier: 1,
    lede: "Freeze a real program with two bank transfers, break each Coffman condition to fix it, solve two Banker's numericals and the minimum-resources formula, and learn how databases and the JVM detect deadlocks.",
    Body: DeadlockBody,
  },
];
