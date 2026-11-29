import type { ReactNode } from "react";
import { Callout, Code, Deep, Exercise, Flow, Gantt, Points, QA, Recap, Rows, Scenario, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// The OS slice of the plan's final revision days: the 4-day plan, the self-test method, and the
// full OS must-answer list from the roadmap with 4-layer model answers, plus a timed mock with fresh
// numbers. Every numerical was worked by hand and re-checked with a short Python script; forks.c was
// compiled with clang and run on macOS.

/** Interview answer in the four layers the roadmap asks for. */
function Four({ d, m, t, r }: { d: ReactNode; m: ReactNode; t: ReactNode; r: ReactNode }) {
  return (
    <>
      <p><strong>Definition.</strong> {d}</p>
      <p><strong>Mechanism.</strong> {m}</p>
      <p><strong>Trade-off.</strong> {t}</p>
      <p><strong>Real system.</strong> {r}</p>
    </>
  );
}

/** "Deep dive" pointer to the lesson that teaches the topic in full. */
function See({ children }: { children: ReactNode }) {
  return (
    <p>
      <strong>Deep dive:</strong> {children}
    </p>
  );
}
function Go({ to, children }: { to: string; children: ReactNode }) {
  return <a href={`#/os/${to}`}>{children}</a>;
}

const FORKS_C = String.raw`#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    printf("hello ");                 /* no \n: sits in the stdio buffer, gets copied by fork */
    if ((fork() && fork()) || fork()) /* how many processes reach the next line? */
        ;
    printf("x\n");
    while (wait(NULL) > 0) ;          /* parents wait for their children */
    return 0;
}`;

const PC_JAVA = `// Producer-consumer from memory: one lock, two conditions, while around every await.
class Tray {
    private final Deque<Integer> q = new ArrayDeque<>();
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition notFull = lock.newCondition(), notEmpty = lock.newCondition();

    void put(int order) throws InterruptedException {
        lock.lock();
        try { while (q.size() == 3) notFull.await(); q.addLast(order); notEmpty.signal(); }
        finally { lock.unlock(); }
    }
    int take() throws InterruptedException {
        lock.lock();
        try { while (q.isEmpty()) notEmpty.await(); int o = q.removeFirst(); notFull.signal(); return o; }
        finally { lock.unlock(); }
    }
}`;

const DEADLOCK_FIX = `// Deadlock fix from memory: always lock the lower id first (breaks circular wait).
static void move(Counter from, Counter to, int n) {
    Counter first = from.id < to.id ? from : to;
    Counter second = first == from ? to : from;
    synchronized (first) {
        synchronized (second) { from.tickets -= n; to.tickets += n; }
    }
}`;

const PETERSON = `// Peterson's algorithm for two threads (i = 0 or 1, j = 1 - i)
flag[i] = true;          // I want to enter
turn = j;                // but you go first if you also want to
while (flag[j] && turn == j) ;   // spin while you want in AND it's your turn
/* critical section */
flag[i] = false;         // done`;

const RW = `// Readers-writers (readers preferred) with semaphores
sem_t rw = 1, mutex = 1;  int readers = 0;
reader: wait(mutex); if (++readers == 1) wait(rw); signal(mutex);
        /* read */
        wait(mutex); if (--readers == 0) signal(rw); signal(mutex);
writer: wait(rw); /* write */ signal(rw);`;

const CS_HEAD = ["CPU mode", "running", "P1's user registers", "P1's PCB holds", "page table base"];

function RevisionBody() {
  return (
    <>
      <Scenario
        title="Your four OS days"
        cast={[
          ["Days 5–8", "the four OS days of your plan's Final revision table (days 1–4 are DBMS, 9–11 SQL)"],
          ["the timed mock", "six fresh numericals on this page, one per topic, done closed book against the clock"],
          ["the R/Y/G sheet", "every must-answer question below, marked red, yellow or green after you answer it aloud"],
          ["the mock interviewer", "a friend who asks \"and then what?\" twice after every answer"],
          ["optional extras", "Mythili's problem sets, InterviewBit and GfG notes, only if you have time left"],
        ]}
      >
        <p>
          You've done the course. Now you have four days for OS and need it to come out of your mouth in 2-minute answers that go{" "}
          <em>definition → mechanism → trade-off → real system</em>. This page is self-contained: the plan, the method, then every question
          from the roadmap's OS must-answer list with a model answer, plus the five diagrams interviewers most often ask you to draw
          (process states, context switch, producer-consumer, the 2-level page walk, the page-fault path). Everything you need is on
          this page; outside problem sets are optional extras.
        </p>
      </Scenario>

      <h2>The 4-day OS plan (days 5–8 of the Final revision table)</h2>
      <Table
        head={["Day", "Closed-book work (about 2 h)", "Then, aloud", "Optional extra (only if time is left)"]}
        rows={[
          ["5 · Processes", <>Mock questions 1 (scheduling); the fork drill: 10 puzzles in 20 minutes</>, "Processes section below; one Gantt chart per algorithm", "Mythili's processes problem set (skip xv6-specific questions)"],
          ["6 · Memory", "Mock questions 2 (paging, EAT) and 3 (page replacement)", "Memory section", "Mythili's memory set"],
          ["7 · Concurrency", "Mock questions 4 (Banker's) and 5 (semaphores); producer-consumer and the deadlock fix in Java from a blank file (15 min each)", "Synchronization section", "Mythili's concurrency set"],
          ["8 · I/O + FS", "Mock question 6 (disk scheduling); then the whole mock again in 45 minutes", "Files & I/O section, then redo every red", "Mythili's I/O and file-system set; InterviewBit's OS questions as a gap scan"],
          ["Night before the interview", "the Recap at the bottom of this page", "nothing new", "GfG Last Minute Notes OS, as a checklist only"],
        ]}
      />
      <Deep title="Optional extras: outside problem sets and notes">
      <Callout kind="warn" title="Optional extra: GfG Last Minute Notes, night before only, and verify">
        <p>
          The roadmap's reviewers kept it only as a last-night checklist because it has errors. Known one: it says threads are created with{" "}
          <code>fork()</code>. Wrong: <code>fork()</code> creates a new <em>process</em> (a copy-on-write copy of the address space). Threads
          are created with <code>pthread_create</code> (on Linux, the <code>clone()</code> system call with flags that share the address space,
          files and signal handlers), or <code>new Thread().start()</code> in Java. If any other line disagrees with this course, trust the
          course and check OSTEP.
        </p>
      </Callout>
      <p>The optional extras, if you have spare time after the mock and the must-answer list:</p>
      <Points>
        <li>
          Mythili Vutukuru's problem sets (IIT Bombay) live on her course page, <a href="https://www.cse.iitb.ac.in/~mythili/os/">cse.iitb.ac.in/~mythili/os</a>.
          They include answers: attempt every question before looking.
        </li>
        <li>
          InterviewBit's operating-system interview questions: a fast scan for gaps, not a primary source.
        </li>
      </Points>
      </Deep>

      <h2>The self-test method</h2>
      <Flow
        caption={<>One pass over a question. Redo reds 3 days later and again a week later (in the 1-month plan: the next day and 3 days later); the plan's mock day is two 45-minute mocks.</>}
        chart={`flowchart LR
  Q["pick a question<br/>from the list below"] --> A["answer aloud, 2 min<br/>why, how, trade-off, real system"]
  A --> R["record it, play it back"]
  R --> M{"how was it?"}
  M -- "green: crisp" --> G["skip until the mock"]
  M -- "yellow: shaky" --> Y["re-read the model answer, retry tomorrow"]
  M -- "red: lost" --> RD["re-learn from the lesson,<br/>redo 3 days later and a week later"]
  Y --> Q
  RD --> Q`}
      />
      <Points>
        <li>Answer before you open the model answer. Speaking exposes gaps reading hides.</li>
        <li>In mocks, the friend asks "and then what?" twice: once for mechanism depth, once for a real-system example.</li>
        <li>Numericals: write the full working, not just the answer; interviewers grade the method.</li>
      </Points>

      <h2>Timed mock: six fresh numericals (45 minutes)</h2>
      <p>
        The lessons' own examples are easy to remember instead of solve. These six use <strong>new numbers</strong> that appear nowhere
        else in the course. Set a 45-minute timer, write the full working on paper, and only then open each solution.
      </p>
      <Table
        head={["#", "Topic", "Budget", "Taught in"]}
        rows={[
          ["1", "CPU scheduling (FCFS, SJF, SRTF, RR)", "10 min", <Go to="scheduling">CPU scheduling</Go>],
          ["2", "Paging: address split, translation, TLB EAT, page-fault rate", "8 min", <><Go to="paging">Paging</Go>, <Go to="virtual-memory">Virtual memory</Go></>],
          ["3", "Page replacement (FIFO, LRU, OPT)", "7 min", <Go to="virtual-memory">Virtual memory</Go>],
          ["4", "Banker's algorithm", "8 min", <Go to="deadlock">Deadlock</Go>],
          ["5", "Semaphores", "5 min", <Go to="cv-semaphores">Condition variables and semaphores</Go>],
          ["6", "Disk scheduling", "7 min", <Go to="disks">Disks, RAID and disk scheduling</Go>],
        ]}
      />
      <Exercise
        title="Mock 1 · Scheduling"
        hint={<>Turnaround = completion − arrival. Waiting = turnaround − burst. In SRTF, re-decide whenever a process arrives. In RR, a process that arrives during a quantum joins the queue before the one being preempted.</>}
        solution={
          <>
            <Rows
              head={["algorithm", "timeline", "waiting P1, P2, P3, P4", "avg waiting", "avg turnaround"]}
              rows={[
                ["FCFS", "P1 0–7, P2 7–12, P3 12–14, P4 14–18", "0, 6, 9, 9", "6.0", "10.5"],
                ["SJF (non-preemptive)", "P1 0–7, P3 7–9, P4 9–13, P2 13–18", "0, 12, 4, 4", "5.0", "9.5"],
                ["SRTF", "P1 0–1, P2 1–3, P3 3–5, P2 5–8, P4 8–12, P1 12–18", "11, 2, 0, 3", "4.0", "8.5"],
                ["RR, q = 2", "P1 0–2, P2 2–4, P1 4–6, P3 6–8, P2 8–10, P4 10–12, P1 12–14, P2 14–15, P4 15–17, P1 17–18", "11, 9, 3, 8", "7.75", "12.25"],
              ]}
              hl={[3]}
            />
            <Gantt title="SRTF: P2 preempts P1 at t = 1, P3 preempts P2 at t = 3" slots={[{ label: "P1", from: 0, to: 1 }, { label: "P2", from: 1, to: 3 }, { label: "P3", from: 3, to: 5 }, { label: "P2", from: 5, to: 8 }, { label: "P4", from: 8, to: 12 }, { label: "P1", from: 12, to: 18 }]} />
            <p>
              SRTF check at each arrival: t = 1, P2 needs 5 &lt; P1's remaining 6, so P2 runs. t = 3, P3 needs 2 &lt; P2's remaining 3.
              t = 5, remaining P1 6, P2 3, P4 4, so P2. t = 8, P4 (4) before P1 (6). SRTF has the lowest average waiting time, as
              expected; RR has the worst here but gives every process the CPU within a few units.
            </p>
          </>
        }
      >
        <p>
          Four processes: P1 (arrives 0, burst 7), P2 (arrives 1, burst 5), P3 (arrives 3, burst 2), P4 (arrives 5, burst 4). Draw the
          Gantt chart and find the average waiting and turnaround time for FCFS, SJF (non-preemptive), SRTF and Round Robin with
          quantum 2.
        </p>
      </Exercise>
      <Exercise
        title="Mock 2 · Paging and EAT"
        hint={<>8 KB = 2¹³ bytes, so the low 13 bits are the offset. EAT = hit ratio × (hit time) + miss ratio × (miss time); a TLB miss with a one-level table costs one extra memory read.</>}
        solution={
          <>
            <Points>
              <li><strong>(a)</strong> Offset = 13 bits (8 KB = 2¹³). Page number = 32 − 13 = <strong>19 bits</strong>, so 2¹⁹ = 524,288 pages.</li>
              <li><strong>(b)</strong> Flat table = 2¹⁹ entries × 4 B = 2²¹ B = <strong>2 MB</strong> per process.</li>
              <li>
                <strong>(c)</strong> 0x0001A3F7 = 107,511. Page = 107,511 div 8,192 = <strong>13</strong>; offset = 107,511 − 13 × 8,192 = 1,015 ={" "}
                <strong>0x3F7</strong>. Physical = 44 × 8,192 + 1,015 = 361,463 = <strong>0x583F7</strong> (frame 0x2C shifted left 13 bits = 0x58000, plus 0x3F7).
              </li>
              <li>
                <strong>(d)</strong> Hit = 10 + 80 = 90 ns. Miss = 10 + 80 (page-table entry) + 80 (data) = 170 ns. EAT = 0.95 × 90 + 0.05 × 170 = 85.5 + 8.5 ={" "}
                <strong>94 ns</strong>. With a two-level table a miss costs 250 ns: EAT = 85.5 + 12.5 = <strong>98 ns</strong>.
              </li>
              <li>
                <strong>(e)</strong> (1 − p) × 80 + p × 5,000,000 ≤ 88 → p × 4,999,920 ≤ 8 → p ≤ <strong>1.6 × 10⁻⁶</strong>: at most about one fault per
                625,000 accesses.
              </li>
            </Points>
          </>
        }
      >
        <p>A machine has 32-bit virtual addresses, 8 KB pages and 4-byte page-table entries.</p>
        <Points>
          <li>(a) How many bits are offset and how many are page number?</li>
          <li>(b) How big is a flat (one-level) page table per process?</li>
          <li>(c) Page 13 is in frame 0x2C. Translate the virtual address 0x0001A3F7.</li>
          <li>(d) TLB lookup takes 10 ns, a memory access 80 ns, the TLB hit ratio is 95%. Find the EAT with a one-level table, then with a two-level table.</li>
          <li>(e) A page fault costs 5 ms. What fault rate keeps EAT (ignoring the TLB) within 10% of 80 ns?</li>
        </Points>
      </Exercise>
      <Exercise
        title="Mock 3 · Page replacement"
        hint={<>Write the frames after every reference. FIFO evicts the page that came in earliest; LRU evicts the page used longest ago; OPT evicts the page used farthest in the future (or never again).</>}
        solution={
          <>
            <Rows
              title="3 frames (frames shown after each reference)"
              head={["ref", "2", "6", "3", "2", "7", "6", "2", "3", "7", "4", "2", "6"]}
              rows={[
                ["FIFO", "2", "2 6", "2 6 3", "hit", "6 3 7", "hit", "3 7 2", "hit", "hit", "7 2 4", "hit", "2 4 6"],
                ["LRU", "2", "2 6", "2 6 3", "hit", "3 2 7", "2 7 6", "hit", "6 2 3", "2 3 7", "3 7 4", "7 4 2", "4 2 6"],
                ["OPT", "2", "2 6", "2 6 3", "hit", "2 6 7", "hit", "hit", "2 7 3", "hit", "2 3 4", "hit", "2 4 6"],
              ]}
            />
            <Rows
              title="Misses"
              head={["policy", "3 frames", "4 frames"]}
              rows={[["FIFO", "7", "7"], ["LRU", "10", "6"], ["OPT", "7", "5"]]}
              hl={[2]}
            />
            <p>
              The surprise: with 3 frames LRU is <em>worse</em> than FIFO. The string cycles through four pages (2, 6, 3, 7) with only
              3 frames, and LRU always throws out exactly the page that comes back next. No real policy is best for every string; only OPT is,
              and it needs the future. When page 4 arrives, OPT has a tie (3 and 7 are never used again); either choice gives 7 misses.
            </p>
          </>
        }
      >
        <p>
          Reference string: <strong>2, 6, 3, 2, 7, 6, 2, 3, 7, 4, 2, 6</strong>. Count the page faults (misses) for FIFO, LRU and OPT with 3
          frames, then with 4 frames. Which policy does worst with 3 frames, and why?
        </p>
      </Exercise>
      <Exercise
        title="Mock 4 · Banker's algorithm"
        hint={<>Need = Max − Allocation. Available = Total − sum of Allocation. A request is granted only if it is ≤ Need, ≤ Available, and the state after pretending to grant it is still safe.</>}
        solution={
          <>
            <Rows
              head={["process", "Allocation", "Max", "Need"]}
              rows={[["P0", "0 1 0", "7 5 3", "7 4 3"], ["P1", "2 0 0", "3 2 2", "1 2 2"], ["P2", "3 0 2", "9 0 2", "6 0 0"], ["P3", "2 1 1", "4 2 2", "2 1 1"]]}
            />
            <Points>
              <li><strong>(a)</strong> Allocated = (7, 2, 3), so Available = (9, 5, 6) − (7, 2, 3) = <strong>(2, 3, 3)</strong>.</li>
              <li>
                <strong>(b)</strong> Work = (2, 3, 3). P1's Need (1, 2, 2) fits → Work (4, 3, 3). P3 (2, 1, 1) fits → (6, 4, 4). P2 (6, 0, 0)
                fits → (9, 4, 6). P0 (7, 4, 3) fits → (9, 5, 6). <strong>Safe: ⟨P1, P3, P2, P0⟩.</strong>
              </li>
              <li>
                <strong>(c)</strong> P1 asks (1, 0, 2): ≤ Need (1, 2, 2) and ≤ Available (2, 3, 3). Pretend: Available (1, 3, 1), P1's Need
                (0, 2, 0). P1 fits → (4, 3, 3), then P3, P2, P0 as before. <strong>Safe: grant.</strong>
              </li>
              <li>
                <strong>(d)</strong> P0 asks (0, 2, 0): ≤ Need and ≤ Available (1, 3, 1). Pretend: Available (1, 1, 1). Now P1 needs 2 of B,
                P3 needs 2 of A, P2 needs 6 of A, P0 needs 7 of A: nobody fits. <strong>Unsafe: P0 must wait</strong>, even though the
                resources are physically free.
              </li>
            </Points>
          </>
        }
      >
        <p>
          Three resource types A, B, C with totals <strong>(9, 5, 6)</strong>. Allocation: P0 (0, 1, 0), P1 (2, 0, 0), P2 (3, 0, 2), P3 (2,
          1, 1). Max: P0 (7, 5, 3), P1 (3, 2, 2), P2 (9, 0, 2), P3 (4, 2, 2).
        </p>
        <Points>
          <li>(a) Find Available and the Need matrix.</li>
          <li>(b) Is the state safe? Give a safe sequence.</li>
          <li>(c) P1 requests (1, 0, 2). Grant it?</li>
          <li>(d) After (c) is granted, P0 requests (0, 2, 0). Grant it?</li>
        </Points>
      </Exercise>
      <Exercise
        title="Mock 5 · Semaphores"
        hint={<>wait (P) subtracts 1 and blocks if no permit is left; signal (V) adds 1 or wakes one blocked process. For (b), ask which prints are forced to happen before which.</>}
        solution={
          <>
            <Points>
              <li>
                <strong>(a)</strong> The first 4 waits succeed (S goes 4 → 0); the other 3 block. In the textbook (Galvin) version S goes
                negative to count them: S = −3, three blocked. Each of the 3 signals wakes one blocked process instead of adding a permit.
                End: <strong>S = 0, nobody blocked</strong> (4 − 7 + 3 = 0).
              </li>
              <li>
                <strong>(b)</strong> T2 can't print B until T1 has printed A and signalled S1. T1 can't print D until T2 has signalled S2,
                which happens after B. After that, C (in T2) and D (in T1) are not ordered. Possible outputs: <strong>ABCD</strong> and{" "}
                <strong>ABDC</strong> only.
              </li>
            </Points>
          </>
        }
      >
        <Points>
          <li>(a) A counting semaphore S starts at 4. Seven processes call wait(S), then three other processes call signal(S). What is S at the end, and how many processes are still blocked?</li>
          <li>
            (b) Semaphores S1 = 0 and S2 = 0. Thread T1 runs: print A; signal(S1); wait(S2); print D. Thread T2 runs: wait(S1); print B;
            signal(S2); print C. List every possible output.
          </li>
        </Points>
      </Exercise>
      <Exercise
        title="Mock 6 · Disk scheduling"
        hint={<>Total head movement = sum of the distances between consecutive positions. SCAN goes all the way to the last cylinder (199) before turning; LOOK turns at the last request. For C-SCAN and C-LOOK, say whether you count the return jump.</>}
        solution={
          <Rows
            title="Head at 50, moving towards 199"
            head={["algorithm", "order served", "total head movement"]}
            rows={[
              ["FCFS", "50 → 120 → 18 → 95 → 160 → 33 → 74 → 141 → 9", "70 + 102 + 77 + 65 + 127 + 41 + 67 + 132 = 681"],
              ["SSTF", "50 → 33 → 18 → 9 → 74 → 95 → 120 → 141 → 160", "17 + 15 + 9 + 65 + 21 + 25 + 21 + 19 = 192"],
              ["SCAN", "50 → 74 … 160 → 199 → 33 → 18 → 9", "(199 − 50) + (199 − 9) = 149 + 190 = 339"],
              ["LOOK", "50 → 74 … 160 → 33 → 18 → 9", "(160 − 50) + (160 − 9) = 110 + 151 = 261"],
              ["C-SCAN", "50 → 74 … 160 → 199, jump to 0 → 9 → 18 → 33", "149 + 199 (jump) + 33 = 381, or 182 without the jump"],
              ["C-LOOK", "50 → 74 … 160, jump to 9 → 18 → 33", "110 + 151 (jump) + 24 = 285, or 134 without the jump"],
            ]}
            hl={[2]}
            note="SSTF first goes down because 33 (17 away) is closer than 74 (24 away), even though the head was moving up."
          />
        }
      >
        <p>
          Cylinders 0–199. The head is at <strong>50</strong> and moving towards higher cylinders. Queue (in arrival order):{" "}
          <strong>120, 18, 95, 160, 33, 74, 141, 9</strong>. Find the total head movement for FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK.
        </p>
      </Exercise>

      {/* ------------------------------------------------------------ */}
      <h2>The CPU and booting</h2>

      <QA level="basic" q="How does a CPU execute an instruction?">
        <Four
          d={<>The CPU runs a loop: fetch the instruction the program counter (PC) points to, decode it, execute it, and write the result back.</>}
          m={<>Fetch copies the instruction from memory into the instruction register and moves the PC to the next one. Decode works out the operation and the registers involved. Execute does the work in the ALU (or a memory load/store). Write back puts the result in a register or memory. A jump simply loads a new address into the PC.</>}
          t={<>Doing one instruction start to finish wastes most of the chip, so real CPUs pipeline: different instructions sit in different stages at once. That multiplies throughput but brings stalls when an instruction needs a result that isn't ready, or when a branch goes the unexpected way.</>}
          r={<><code>total = price + tax</code> compiles to load, load, add, store: four trips round the loop. A modern core keeps many such instructions in flight at once.</>}
        />
        <See><Go to="how-cpu-works">How a CPU runs your program</Go></See>
      </QA>

      <QA level="basic" q="What does 3 GHz mean? Is a 4 GHz CPU always faster?">
        <Four
          d={<>The clock ticks 3 billion times a second, so one cycle lasts about 0.33 ns. The clock sets the pace of every step inside the CPU.</>}
          m={<>Time = instructions × cycles per instruction (CPI) ÷ clock rate. The clock is one of the formula's three factors; beyond it, IPC (= 1/CPI), the number of cores and memory waits matter just as much. Many chips also run 2 hardware threads per core (SMT, or Hyper-Threading): two PCs and register sets share one core's ALUs, filling gaps while one thread waits on memory. That gives tens of percent, not 2×.</>}
          t={<>Higher clocks burn much more power and heat, which is why clocks stopped climbing around 4–5 GHz and chips added cores and smarter pipelines instead.</>}
          r={<>A 4 GHz CPU at CPI 2 runs a 6-billion-instruction job in 3 s; a 3 GHz CPU at CPI 1 does it in 2 s. The slower clock wins.</>}
        />
        <See><Go to="how-cpu-works">How a CPU runs your program</Go></See>
      </QA>

      <QA level="basic" q="What happens when you press the power button?">
        <Four
          d={<>The hardware wakes up, firmware checks it and finds a bootloader, the bootloader loads the kernel, and the kernel starts the first process, which starts everything else.</>}
          m={<>The power supply settles and signals "power good"; the CPU starts at a fixed reset address in the firmware (UEFI or legacy BIOS); the firmware runs its self-test (POST) and picks a boot device; the bootloader (GRUB, Windows Boot Manager) loads the kernel and initramfs (a small temporary file system with the disk drivers); the kernel sets up memory, the timer and drivers, then starts PID 1 (systemd on Linux), which starts services and the login screen.</>}
          t={<>UEFI reads a named .efi file from a FAT32 partition instead of one 512-byte sector, supports GPT disks over 2 TB, and adds Secure Boot (only signed bootloaders run), at the cost of more firmware complexity than legacy BIOS.</>}
          r={<>On Linux, <code>systemd-analyze</code> shows how long firmware, the bootloader, the kernel and user space each took.</>}
        />
        <See><Go to="how-cpu-works">How a CPU runs your program</Go></See>
      </QA>

      <h2>Processes</h2>

      <QA level="basic" q="Process vs thread: what is shared and what isn't?">
        <Four
          d={<>A process is a running program with its own address space and resources; a thread is one flow of execution inside a process.</>}
          m={<>Threads of one process share code, heap, globals, open files (fd table), signal handlers and the working directory. Each thread has its own registers, program counter, stack and thread-local storage. On Linux both are "tasks" created by <code>clone()</code>, differing only in what they share.</>}
          t={<>Threads are cheaper to create and switch (no address-space switch) and share data easily, but one bad pointer or an unsynchronised write can corrupt everyone; processes isolate faults at the cost of IPC.</>}
          r={<>Chrome runs each site in its own process for isolation; a Java service is one process with hundreds of threads sharing one heap.</>}
        />
        <See><Go to="process">The process abstraction</Go></See>
      </QA>

      <QA level="basic" q="What is a PCB? Draw the process states.">
        <Four
          d={<>The process control block is the kernel's record of a process (Linux: <code>task_struct</code>).</>}
          m={<>It holds PID, state, the saved context (the kernel stack pointer and callee-saved registers stored at the last switch; the user PC and other user registers sit on the process's kernel stack), scheduling info (priority, time used), memory info (page-table base), open files, parent/children, signal state. The scheduler moves processes between states by moving PCBs between queues.</>}
          t={<>More per-process state means richer features (accounting, cgroups) but bigger, slower-to-copy structures at fork time.</>}
          r={<><code>ps -o pid,stat</code> shows the state letters: R running/runnable, S sleeping, D uninterruptible (disk), T stopped, Z zombie.</>}
        />
        <Flow
          caption={<>The five-state model, with the same names as the processes lesson. A process that has exited is Terminated (a zombie) until its parent calls <code>wait()</code>.</>}
          chart={`stateDiagram-v2
  state "New" as N
  state "Ready" as R
  state "Running" as U
  state "Blocked" as W
  state "Terminated (zombie)" as Z
  N --> R : admitted
  R --> U : scheduler dispatch
  U --> R : timer interrupt (preempted)
  U --> W : I/O or wait for event
  W --> R : I/O done / event
  U --> Z : exit()
  Z --> [*] : parent calls wait()`}
        />
        <See><Go to="process">The process abstraction (PCB, the five states)</Go></See>
      </QA>

      <QA level="mid" q="What happens in a context switch, and what does it cost?">
        <Four
          d={<>Saving the state of the running process or thread and loading another's so the CPU can run it.</>}
          m={<>A timer interrupt (or a blocking system call) enters the kernel; the user registers land on the process's own kernel stack (PC and status saved by the hardware, the rest by entry code). The scheduler picks the next task; switch code saves the kernel stack pointer and callee-saved registers into the old PCB, loads the new task's from its PCB (which switches kernel stacks) and, for a different process, the page-table base register. Return-from-trap pops the new task's user registers off its kernel stack and resumes it.</>}
          t={<>Direct cost is around a microsecond (the process lesson's pipe ping-pong measured about 3.5 µs per round trip, which includes 2 switches and 4 system calls); the bigger cost is indirect: cold caches and TLB entries for the new task (ASIDs/PCIDs avoid full TLB flushes). Thread switches within a process skip the address-space change, so they're cheaper.</>}
          r={<>Linux counts them per process in <code>/proc/&lt;pid&gt;/status</code> (voluntary vs nonvoluntary); <code>vmstat</code>'s <code>cs</code> column shows the system rate.</>}
        />
        <Stepper>
          <Step caption={<><b>P1 is running</b> in user mode. P2 was switched out earlier: its user registers wait on P2's kernel stack, its kernel stack pointer in P2's PCB.</>}>
            <Rows head={CS_HEAD} rows={[["user", "P1", "in the CPU", "—", "P1's"]]} />
          </Step>
          <Step caption={<><b>Timer interrupt.</b> The hardware switches to kernel mode, saves P1's PC and status and jumps through the trap table; entry code pushes P1's other user registers onto <b>P1's kernel stack</b>.</>}>
            <Rows head={CS_HEAD} rows={[["kernel", "timer handler, on P1's kernel stack", "on P1's kernel stack", "—", "P1's"]]} hl={[1]} />
          </Step>
          <Step caption={<><b>Scheduler</b> decides P1's time slice is over and picks P2.</>}>
            <Rows head={CS_HEAD} rows={[["kernel", "scheduler", "on P1's kernel stack", "—", "P1's"]]} />
          </Step>
          <Step caption={<><b>Switch:</b> save P1's kernel stack pointer and callee-saved registers into <b>P1's PCB</b>; load P2's from P2's PCB (now running on P2's kernel stack); load P2's page-table base (the TLB keeps P1's entries only if tagged with an ASID).</>}>
            <Rows head={CS_HEAD} rows={[["kernel", "P2's kernel code", "on P1's kernel stack", "kernel SP + callee-saved regs", "P2's"]]} hl={[1]} />
          </Step>
          <Step caption={<><b>Return from trap:</b> pop P2's user registers off P2's kernel stack, drop to user mode, and P2 continues exactly where it was interrupted.</>}>
            <Rows head={CS_HEAD} rows={[["user", "P2", "on P1's kernel stack", "kernel SP + callee-saved regs", "P2's"]]} />
          </Step>
        </Stepper>
        <See><Go to="process">The process abstraction (context switch, step by step)</Go></See>
      </QA>

      <QA level="basic" q="User mode vs kernel mode; what is a system call?">
        <Four
          d={<>Kernel mode can execute privileged instructions and touch all memory; user mode can't. A system call is a controlled entry from user mode into the kernel to request a service.</>}
          m={<>The program puts a syscall number and arguments in registers and executes a trap instruction (<code>syscall</code> on x86-64, <code>svc</code> on ARM). The CPU switches to kernel mode and jumps to a fixed handler from the trap table set up at boot; the kernel validates arguments, does the work, and returns with a return-from-trap.</>}
          t={<>The boundary protects the system but each crossing costs (our cheapest one, <code>getppid()</code>, took 80 ns vs 1.9 ns for a function call; real ones cost more, plus cache effects), which is why buffered I/O (<code>BufferedReader</code>'s 8 KB reads), the vDSO (<code>clock_gettime</code> without a trap) and io_uring exist.</>}
          r={<><code>strace</code> lists every crossing: <code>openat</code>, <code>read</code>, <code>write</code>, <code>epoll_wait</code>…</>}
        />
        <See><Go to="what-is-os">What an OS does (modes, system calls)</Go></See>
      </QA>

      <QA level="mid" q="Interrupt vs trap vs exception vs signal?">
        <Four
          d={<>An <strong>interrupt</strong> is asynchronous, from hardware (timer, NIC, disk). A <strong>trap</strong> is a deliberate, synchronous entry into the kernel: the system-call instruction. An <strong>exception</strong> (fault) is an accidental synchronous one caused by the current instruction: a page fault, divide by zero, an illegal instruction. A <strong>signal</strong> is the kernel notifying a user process (SIGINT, SIGSEGV, SIGKILL). Many textbooks (and Gate Smashers) call a trap a <em>software interrupt</em> (32-bit x86 Linux made system calls with <code>int 0x80</code>), and some lump traps and exceptions together; say which convention you use.</>}
          m={<>Interrupts, traps and exceptions all enter the kernel through the trap table set up at boot. Signals are delivered by the kernel on return to user mode by running the process's handler (or the default action).</>}
          t={<>Interrupts give fast device response but too many swamp the CPU (hence coalescing/NAPI). Signals are a crude IPC: few types, async-unsafe handlers.</>}
          r={<>A segfault: the bad access raises a page-fault exception, the kernel finds no valid mapping, and sends SIGSEGV (a signal); Ctrl-C makes the terminal driver send SIGINT; the OOM killer sends SIGKILL (exit 137).</>}
        />
        <See><Go to="what-is-os">What an OS does (interrupts, traps, exceptions, signals)</Go></See>
      </QA>

      <QA level="mid" q="Fork puzzle: how many times does this print, and why 'hello' each time?">
        <Code id="forks" file="forks.c" code={FORKS_C} output={`$ ./forks | sort | uniq -c
   5 hello x`}
          note="Real run on macOS. fork() returns the child's PID (non-zero) to the parent and 0 to the child." />
        <Four
          d={<><code>fork()</code> creates a copy of the calling process; both continue from the next instruction, distinguished only by the return value.</>}
          m={<>Short-circuit evaluation: the original runs fork #1 (true) and fork #2 (true), so <code>||</code> skips fork #3. Child of #1 sees 0, so <code>&amp;&amp;</code> stops and it runs fork #3, creating one more. Child of #2 sees 0, so it also runs fork #3, creating one more. Total: the original, its two children, and their two fork-#3 children = 5 processes. "hello " is printed 5 times because it sat in the stdio buffer (no newline) and every fork copied the buffer.</>}
          t={<>Copying the whole process is cheap thanks to copy-on-write, but buffered output and open files are duplicated too: call <code>fflush</code> before forking.</>}
          r={<>The roadmap's fork drill: forks in loops (<code>for (i=0;i&lt;n;i++) fork();</code> gives 2ⁿ processes), printf without newline, wait ordering, and exec never returning.</>}
        />
        <See><Go to="fork-exec">fork, exec, wait and the shell (the fork drill)</Go></See>
      </QA>

      <QA level="basic" q="How does a shell run a command?">
        <Four
          d={<>A loop: read a line, parse it, run the program, wait, repeat.</>}
          m={<><code>fork()</code> a child; in the child set up redirection and pipes with <code>open</code> / <code>dup2</code> / <code>pipe</code>, then <code>execvp</code> the program (which replaces the child's code and never returns on success); the parent calls <code>waitpid</code> unless the command ended with <code>&amp;</code>.</>}
          t={<>fork + exec separation lets the child change its fds, environment and directory before exec, at the cost of a copy (cheap with COW; <code>posix_spawn</code>/<code>vfork</code> avoid even that).</>}
          r={<><Go to="filesystems">OS-7</Go>'s shell.c did <code>ls asha &gt; out.txt</code> and <code>ls asha | wc -l</code> exactly this way. Java's <code>ProcessBuilder</code> uses <code>posix_spawn</code> on Linux and macOS.</>}
        />
        <See><Go to="fork-exec">fork, exec, wait and the shell (how a shell runs a command)</Go></See>
      </QA>

      <QA level="basic" q="Zombie vs orphan?">
        <Four
          d={<>A zombie has exited but its parent hasn't called <code>wait()</code> yet; an orphan is a running process whose parent has exited.</>}
          m={<>The zombie keeps only its PCB entry (PID + exit status) so the parent can collect it. Orphans are re-parented to init/systemd (PID 1) or a subreaper, which waits for them.</>}
          t={<>Zombies use no memory or CPU but hold a PID; thousands can exhaust the PID table. Orphans are harmless.</>}
          r={<>In a container your app may be PID 1 and must reap children, or you use <code>tini</code> / <code>docker run --init</code>. <code>ps</code> shows zombies as <code>Z</code> / <code>&lt;defunct&gt;</code>.</>}
        />
        <See><Go to="fork-exec">fork, exec, wait and the shell (zombies and orphans)</Go></See>
      </QA>

      <QA level="mid" q="What is copy-on-write fork, and why can Redis BGSAVE double memory?">
        <Four
          d={<>After fork, parent and child share all physical pages read-only; a page is copied only when one of them writes to it.</>}
          m={<>fork copies only the page tables and marks every page read-only in both processes. A write triggers a page fault; the kernel copies that one page (4 KB, or 16 KB on Apple Silicon) into a new frame, points the writer's entry at it (writable) and retries the write. In the fork lesson's example the child's <code>requests++</code> got a copy holding 101 while the parent kept 100.</>}
          t={<>Fork becomes nearly free for fork+exec, but a long-lived child plus a write-heavy parent gradually copies everything.</>}
          r={<>Redis BGSAVE forks a child to write a snapshot. If clients overwrite most keys during the save, the parent copies most pages and memory can approach 2×; Redis recommends <code>vm.overcommit_memory=1</code> and disabling transparent huge pages (a 2 MB page copy per write).</>}
        />
        <See><Go to="fork-exec">fork, exec, wait and the shell (copy-on-write, Redis BGSAVE)</Go></See>
      </QA>

      <QA level="basic" q="What types of operating systems are there?">
        <Four
          d={<>OS types are grouped by how they share the machine: batch, multiprogramming, time-sharing (multitasking), multiprocessor, real-time, distributed and embedded.</>}
          m={<><strong>Batch:</strong> jobs are collected and run one after another, with no user interaction. <strong>Multiprogramming:</strong> several programs sit in memory; when one waits for I/O, the CPU switches to another, so the CPU is never idle. <strong>Time-sharing:</strong> multiprogramming plus a timer interrupt that switches every few milliseconds, so many interactive users each feel they own the machine. <strong>Multiprocessor:</strong> one OS schedules several cores. <strong>Real-time:</strong> every task has a deadline; <em>hard</em> real-time (airbags) must never miss one, <em>soft</em> real-time (video) may occasionally. <strong>Distributed:</strong> many machines cooperate and look like one system. <strong>Embedded:</strong> a small OS inside a device.</>}
          t={<>Batch maximises throughput but has no interactivity; time-sharing gives fast response at the cost of context switches; real-time trades average speed for predictable worst-case timing.</>}
          r={<>Your laptop and Linux servers are time-sharing, multiprocessor systems. Slurm cluster jobs are batch. Car brake controllers run hard real-time OSes like QNX or FreeRTOS.</>}
        />
        <See><Go to="what-is-os">What an OS does (types of operating systems)</Go></See>
      </QA>

      <QA level="mid" q="Monolithic kernel vs microkernel?">
        <Four
          d={<>A monolithic kernel runs every OS service (scheduler, memory, file systems, drivers, networking) in kernel mode as one program. A microkernel keeps only the minimum in kernel mode (scheduling, memory, message passing) and runs file systems and drivers as user processes.</>}
          m={<>In a monolithic kernel, <code>read()</code> is one trap and then plain function calls inside the kernel. In a microkernel, <code>read()</code> traps into the kernel, which sends a message to the file-system process, which may message a disk-driver process, and the replies come back the same way: several extra mode switches.</>}
          t={<>Monolithic: fast, but one buggy driver can crash the machine. Microkernel: a crashed driver is just a process that can be restarted, and the small kernel can even be formally verified, but every service call costs extra messages. <strong>Hybrid</strong> kernels start from a microkernel design and move big services back into kernel mode for speed.</>}
          r={<>Linux and FreeBSD are monolithic (Linux loads drivers as modules, but they still run in kernel mode). seL4, QNX and MINIX 3 are microkernels. macOS (XNU: Mach + BSD) and Windows NT are hybrids.</>}
        />
        <See><Go to="what-is-os">What an OS does (kinds of kernel)</Go></See>
      </QA>

      <QA level="mid" q="User-level threads vs kernel-level threads?">
        <Four
          d={<>A kernel-level thread is known to and scheduled by the OS. A user-level thread is managed by a library or runtime inside the process; the kernel doesn't know it exists.</>}
          m={<>Three mappings: <strong>many-to-one (M:1)</strong>, all user threads on one kernel thread; <strong>one-to-one (1:1)</strong>, each user thread is its own kernel thread; <strong>many-to-many (M:N)</strong>, many user threads multiplexed onto a smaller pool of kernel threads. Creating or switching a user thread is a function call; for a kernel thread it is a system call.</>}
          t={<>User threads are far cheaper to create and switch, but in M:1 one blocking system call stops all of them and they can't use two cores. Kernel threads use every core and block independently but cost a kernel stack and a system call each. M:N gets both, at the cost of a complex runtime that must avoid blocking its kernel threads.</>}
          r={<>Java platform threads and pthreads on Linux are 1:1. Java 1.1's green threads were M:1. Java 21+ virtual threads and Go goroutines are M:N: when a virtual thread blocks on I/O, the JVM parks it and reuses the carrier thread.</>}
        />
        <See><Go to="process">The process abstraction (thread models)</Go> · <Go to="java-threads">Java platform vs virtual threads</Go></See>
      </QA>

      <QA level="basic" q="Concurrency vs parallelism?">
        <Four
          d={<>Concurrency is dealing with many tasks whose lifetimes overlap; parallelism is executing several at the same instant.</>}
          m={<>One core can be concurrent by interleaving (time slicing, event loops); parallelism needs multiple cores or machines.</>}
          t={<>Concurrency improves responsiveness and I/O overlap; parallelism improves throughput for CPU work but brings data races and coordination costs.</>}
          r={<>A Node.js server is concurrent on one thread; a parallel stream or ForkJoinPool in Java uses all cores.</>}
        />
        <See><Go to="process">The process abstraction (concurrency vs parallelism)</Go></See>
      </QA>

      <QA level="mid" q="Fresh practice: FCFS, SJF, SRTF and RR (q = 2) for P1 (arrives 0, burst 5), P2 (1, 3), P3 (2, 1).">
        <Rows
          title="Answers (turnaround = completion − arrival; waiting = turnaround − burst)"
          head={["algorithm", "order", "avg waiting", "avg turnaround"]}
          rows={[
            ["FCFS", "P1 0–5, P2 5–8, P3 8–9", "3.33", "6.33"],
            ["SJF (non-preemptive)", "P1 0–5, P3 5–6, P2 6–9", "2.67", "5.67"],
            ["SRTF (preemptive)", "P1 0–1, P2 1–2, P3 2–3, P2 3–5, P1 5–9", "1.67", "4.67"],
            ["RR, quantum 2", "P1 0–2, P2 2–4, P3 4–5, P1 5–7, P2 7–8, P1 8–9", "3.33", "6.33"],
          ]}
          hl={[3]}
          note="Checked with a Python script. RR convention, as in the scheduling lesson: a process that arrives exactly when a quantum ends (P3 at t = 2) joins the queue before the preempted one."
        />
        <Gantt title="SRTF, the one interviewers like: P2 preempts P1 at t = 1, P3 preempts P2 at t = 2" slots={[{ label: "P1", from: 0, to: 1 }, { label: "P2", from: 1, to: 2 }, { label: "P3", from: 2, to: 3 }, { label: "P2", from: 3, to: 5 }, { label: "P1", from: 5, to: 9 }]} />
        <Four
          d={<>Scheduling decides which ready process gets the CPU next. Metrics: turnaround, waiting, response time, throughput, fairness.</>}
          m={<>FCFS runs in arrival order (convoy effect behind long jobs). SJF picks the shortest burst; SRTF preempts when a shorter job arrives (optimal average waiting time, needs burst prediction). RR gives each process a quantum in turn (good response time; quantum too small = switching overhead, too big = FCFS).</>}
          t={<>SJF/SRTF minimise waiting but can starve long jobs: fix with <strong>aging</strong> (raise priority the longer a job waits). <strong>MLFQ</strong> learns without knowing bursts: start high, drop a level when a job uses its whole slice, periodically boost everyone back to the top.</>}
          r={<>Linux's CFS (and EEVDF since 6.6) approximate fair sharing using virtual runtime; Windows and macOS use multi-level priority queues with boosts.</>}
        />
        <See><Go to="scheduling">CPU scheduling (four jobs through every algorithm, aging, MLFQ)</Go></See>
      </QA>

      <QA level="basic" q="What IPC mechanisms exist?">
        <Four
          d={<>Inter-process communication: ways for separate processes to exchange data or signals.</>}
          m={<>Pipes (parent-child, one-way byte stream), named pipes / FIFOs, message queues (POSIX/System V), shared memory (<code>shm_open</code> + <code>mmap</code>, fastest, needs your own synchronisation), sockets (Unix-domain locally, TCP across machines), signals (tiny notifications), memory-mapped files.</>}
          t={<>Shared memory is fastest but hardest to get right; sockets and pipes copy data through the kernel but give natural boundaries and work across machines (TCP).</>}
          r={<>Postgres backends share buffers through shared memory; Docker talks to its daemon over a Unix socket; shell pipelines use pipes.</>}
        />
        <See><Go to="process">The process abstraction (IPC)</Go></See>
      </QA>

      {/* ------------------------------------------------------------ */}
      <h2>Synchronization</h2>

      <QA level="basic" q="What is a race condition? What are the three requirements for a critical-section solution?">
        <Four
          d={<>A race condition is a bug where the outcome depends on the timing of concurrent accesses to shared data, at least one of them a write.</>}
          m={<><code>count++</code> is read-add-write; two threads interleaving lose an update. A critical-section solution must give: <strong>mutual exclusion</strong> (one at a time inside), <strong>progress</strong> (if nobody is inside, a waiting thread can enter; the decision isn't postponed forever), <strong>bounded waiting</strong> (a limit on how many times others can enter before a waiting thread does).</>}
          t={<>Locks give all three but cost contention; lock-free atomics avoid blocking but only for simple operations.</>}
          r={<>OS-5's two C threads counted about 1,030,000 instead of 2,000,000 (half the increments vanished); OS-6's TicketCounter lost a few hundred of 100,000 increments per run without a lock (sold = 99,704 in one run), and 0 with <code>synchronized</code> (<Go to="java-threads">OS-6</Go>).</>}
        />
        <See><Go to="threads-locks">Threads and locks (the three requirements)</Go></See>
      </QA>

      <QA level="mid" q="Mutex vs semaphore vs spinlock?">
        <Four
          d={<>A mutex is a lock with an owner; a counting semaphore is a counter with wait/signal; a spinlock is a lock that busy-waits instead of sleeping.</>}
          m={<>Mutex: only the owner unlocks; waiters sleep. Semaphore: <code>wait</code> decrements or blocks at 0, <code>signal</code> increments and wakes; any thread may signal, so it can count resources and signal events. A binary semaphore looks like a mutex but has no ownership. Spinlock: loop on an atomic test-and-set until free.</>}
          t={<>Spinlocks win when the hold time is shorter than a context switch and you're on another core (kernels, short sections); they waste CPU otherwise and are fatal on one core. Mutexes sleep (cheap CPU, switch cost). Semaphores are flexible but easy to misuse (no owner, so no priority inheritance or misuse detection).</>}
          r={<>Linux kernel spinlocks guard short sections in interrupt context; glibc's default pthread mutex does one compare-and-swap in user space and sleeps on a futex when contended (only <code>PTHREAD_MUTEX_ADAPTIVE_NP</code> spins first), while the JVM's <code>synchronized</code> spins briefly before parking; Java's <code>Semaphore</code> limits concurrent DB calls.</>}
        />
        <See><Go to="cv-semaphores">Condition variables and semaphores (mutex vs binary semaphore vs spinlock)</Go> · <Go to="threads-locks">spinlocks</Go></See>
      </QA>

      <QA level="basic" q="Explain producer-consumer and write it.">
        <Four
          d={<>Producers add items to a bounded buffer, consumers remove them; producers must wait when it's full, consumers when it's empty, and buffer updates must be mutually exclusive.</>}
          m={<>One lock + two condition variables (notFull, notEmpty), each wait in a <code>while</code>; or three semaphores: empty = N, full = 0, mutex = 1, acquiring the counting one before the mutex.</>}
          t={<>Monitor-style code is clearer; semaphores are compact but deadlock if you take mutex before empty/full. In production, use a library queue.</>}
          r={<><code>ArrayBlockingQueue</code> is exactly the lock + 2 conditions version; thread pools and Kafka's producer buffer are bounded buffers.</>}
        />
        <Code id="pc" file="Tray.java (from memory)" code={PC_JAVA} />
        <Flow
          caption={<>The two waits in one picture.</>}
          chart={`flowchart LR
  P["producer put()"] --> F{"tray full?"}
  F -- "yes" --> PW["await notFull"]
  PW --> F
  F -- "no" --> ADD["addLast · signal notEmpty"]
  C["consumer take()"] --> E{"tray empty?"}
  E -- "yes" --> CW["await notEmpty"]
  CW --> E
  E -- "no" --> REM["removeFirst · signal notFull"]`}
        />
        <See><Go to="cv-semaphores">Condition variables and semaphores</Go> · <Go to="java-patterns">the Java versions</Go></See>
      </QA>

      <QA level="basic" q="Why must a condition-variable wait be inside while, not if?">
        <Four
          d={<>Because returning from wait doesn't guarantee the condition is true.</>}
          m={<>Between the signal and the woken thread re-acquiring the lock, another thread can consume the condition; broadcast wakes threads whose condition is false; spurious wake-ups are permitted by POSIX and Java.</>}
          t={<>A while costs one re-check; an if causes silent corruption.</>}
          r={<><Go to="java-threads">OS-6</Go>'s CounterIf printed <code>meera sold one, left=-1</code>; the while version never went negative.</>}
        />
        <See><Go to="cv-semaphores">Condition variables and semaphores (while, not if)</Go> · <Go to="java-threads">Java wait/notify</Go></See>
      </QA>

      <QA level="mid" q="Readers-writers problem?">
        <Four
          d={<>Many readers may read shared data together, but a writer needs exclusive access.</>}
          m={<>Readers-preferred: a reader count protected by a mutex; the first reader locks out writers, the last reader lets them in. Writers-preferred adds a gate so arriving readers wait when a writer is queued.</>}
          t={<>Reader preference can starve writers; writer preference can starve readers; fair versions queue both at some throughput cost.</>}
          r={<>Java's <code>ReentrantReadWriteLock</code> (optionally fair), <code>StampedLock</code>'s optimistic reads, <code>pthread_rwlock_t</code>, Linux's seqlocks for read-mostly kernel data.</>}
        />
        <Code id="rw" file="readers-writers (pseudo-C)" code={RW} />
        <See><Go to="cv-semaphores">Condition variables and semaphores (reader-writer locks)</Go></See>
      </QA>

      <QA level="mid" q="Dining philosophers: what goes wrong and how do you fix it?">
        <Four
          d={<>Five philosophers, five forks between them; each needs both neighbouring forks to eat.</>}
          m={<>If everyone picks up the left fork first, all hold one fork and wait for the right one: circular wait, deadlock. Fixes: one philosopher picks right first (breaks the cycle, i.e. lock ordering); allow at most four at the table; pick up both forks atomically under a lock (monitor solution); a waiter grants forks.</>}
          t={<>Ordering is simple and deadlock-free but not necessarily starvation-free; the monitor solution needs care to avoid starving one philosopher.</>}
          r={<>The same cycle as two threads locking accounts A→B and B→A; ordering by id is the standard fix.</>}
        />
        <See><Go to="cv-semaphores">Condition variables and semaphores (dining philosophers)</Go></See>
      </QA>

      <QA level="adv" q="Peterson's algorithm and test-and-set: how do they work, and why aren't they used as-is?">
        <Four
          d={<>Peterson is a software-only mutual exclusion algorithm for two threads; test-and-set (TSL) is an atomic hardware instruction that sets a word and returns its old value.</>}
          m={<>Peterson: set your flag, give the turn away, spin while the other wants in and it's their turn. It satisfies all three requirements. TSL lock: <code>while (TestAndSet(&amp;lock)) ;</code> to acquire, <code>lock = 0</code> to release.</>}
          t={<>Peterson relies on sequential consistency; modern CPUs and compilers reorder stores and loads, so it fails without memory barriers, and it only handles two threads. TSL spinlocks are simple but spin and don't guarantee bounded waiting (ticket locks fix that).</>}
          r={<>Real locks use atomic instructions (x86 <code>LOCK CMPXCHG</code>, ARM <code>LDXR/STXR</code> or LSE <code>CAS</code>) plus futexes to sleep.</>}
        />
        <Code id="peterson" file="Peterson (pseudo-C)" code={PETERSON} />
        <See><Go to="threads-locks">Threads and locks (Peterson, test-and-set, CAS)</Go></See>
      </QA>

      <QA level="mid" q="What is a monitor?">
        <Four
          d={<>A language construct that bundles shared data with the procedures that access it, guaranteeing only one thread runs inside at a time, plus condition variables to wait inside.</>}
          m={<>Entering acquires the monitor's implicit lock; <code>wait</code> releases it and sleeps; <code>signal</code> wakes a waiter. Java uses Mesa semantics: the signalled thread re-competes for the lock, which is why waits need a while.</>}
          t={<>Harder to forget unlocking than with raw mutexes, but one implicit condition per object (in Java) is limiting; explicit Lock + Conditions fix that.</>}
          r={<>Every Java object is a monitor: <code>synchronized</code> + <code>wait/notifyAll</code>.</>}
        />
        <See><Go to="cv-semaphores">Condition variables and semaphores (monitors)</Go></See>
      </QA>

      <QA level="basic" q="State the Coffman conditions, and how do prevention, avoidance and detection differ?">
        <Four
          d={<>Deadlock requires all four: mutual exclusion, hold and wait, no preemption, circular wait.</>}
          m={<><strong>Prevention</strong> breaks one condition by design: lock ordering (circular wait); acquire everything at once (hold and wait); trylock and release what you hold if the next lock is busy (no preemption); shareable or lock-free resources (mutual exclusion). <strong>Avoidance</strong> checks every request and only grants it if the system stays in a safe state (Banker's). <strong>Detection</strong> lets deadlocks happen, finds cycles in the wait-for graph, and recovers by killing or rolling back a victim.</>}
          t={<>Prevention is cheap at runtime but restricts how you code; avoidance needs maximum demands in advance (rarely known); detection costs periodic checks and lost work.</>}
          r={<>Applications use prevention (lock ordering); databases use detection: Postgres runs a deadlock check after <code>deadlock_timeout</code> (1 s) and aborts one transaction; the JVM's <code>jstack</code> reports monitor cycles.</>}
        />
        <See><Go to="deadlock">Deadlock (Coffman, prevention, avoidance, detection)</Go></See>
      </QA>

      <QA level="mid" q="Banker's algorithm (the deadlock lesson's numbers): totals A B C = (10, 5, 7), Available = (3, 3, 3). Safe? Can P1 get (1, 0, 1)? Then P4 (2, 2, 2)?">
        <Rows
          title="State (Need = Max − Allocation)"
          head={["process", "Allocation", "Max", "Need"]}
          rows={[
            ["P0", "1 1 0", "5 3 2", "4 2 2"],
            ["P1", "2 0 1", "3 2 2", "1 2 1"],
            ["P2", "3 0 2", "9 0 4", "6 0 2"],
            ["P3", "0 1 1", "2 2 2", "2 1 1"],
            ["P4", "1 0 0", "4 3 3", "3 3 3"],
          ]}
        />
        <Four
          d={<>A deadlock-avoidance algorithm: grant a request only if, afterwards, some order exists in which every process can still get its maximum and finish (a safe state).</>}
          m={<>Safety check: Work = Available; repeatedly pick a process whose Need ≤ Work and add back its Allocation. Here: P1 → Work (5, 3, 4), P3 → (5, 4, 5), P4 → (6, 4, 5), P0 → (7, 5, 5), P2 → (10, 5, 7): <strong>safe, ⟨P1, P3, P4, P0, P2⟩</strong>. Request check: ≤ Need, ≤ Available, then pretend and re-check. <strong>P1 asks (1, 0, 1):</strong> Available becomes (2, 3, 2) and the same sequence still works: grant. <strong>P4 then asks (2, 2, 2):</strong> it fits its Need and Available, but Available would drop to (0, 1, 0) and no Need fits (P1 needs 2 B, everyone else needs A): unsafe, P4 waits.</>}
          t={<>Guarantees no deadlock, but needs every process's maximum up front, a fixed set of processes and resources, and an O(n²·m) check per request: impractical for general OSes.</>}
          r={<>Used in teaching and some resource-reservation systems; real OSes and databases prefer prevention or detection.</>}
        />
        <See><Go to="deadlock">Deadlock (the full Banker's walk-through)</Go></See>
      </QA>

      <QA level="basic" q="Fix a Java deadlock.">
        <Four
          d={<>Two threads each hold one lock and wait for the other's (ravi locks A then B, meera B then A).</>}
          m={<>Find it with <code>jstack &lt;pid&gt;</code> ("Found one Java-level deadlock"). Fix 1: impose a global lock order (lower id first). Fix 2: <code>ReentrantLock.tryLock(timeout)</code> on the second lock; on failure release the first, back off randomly, retry.</>}
          t={<>Ordering costs nothing at runtime but needs a total order and discipline; tryLock works without an order but needs retry logic and jitter to avoid livelock.</>}
          r={<><Go to="java-patterns">OS-6</Go>'s Transfer deadlocked every run; both fixes finished with the 20 tickets conserved.</>}
        />
        <Code id="dlfix" file="TransferFixed.java (from memory)" code={DEADLOCK_FIX} />
        <See><Go to="java-patterns">Producer-consumer, pools and deadlocks in Java</Go></See>
      </QA>

      <QA level="mid" q="What is livelock? Starvation?">
        <Four
          d={<>Livelock: threads keep changing state in response to each other without progress. Starvation: a thread waits indefinitely while others are repeatedly served.</>}
          m={<>Livelock: two tryLock threads time out, release and retry in lockstep. Starvation: an unfair lock lets newcomers barge ahead; SJF never runs a long job; reader-preferred locks starve writers.</>}
          t={<>Random back-off fixes livelock; fairness (FIFO locks, aging) fixes starvation at some throughput cost.</>}
          r={<>Ethernet and AWS SDK retries use exponential back-off with jitter; <code>new ReentrantLock(true)</code> is fair but slower.</>}
        />
        <See><Go to="deadlock">Deadlock (livelock and starvation)</Go> · <Go to="java-patterns">tryLock back-off</Go></See>
      </QA>

      <QA level="mid" q="What is priority inversion, and how is it fixed?">
        <Four
          d={<>Priority inversion is when a high-priority thread H waits for a low-priority thread L that holds a lock H needs, while a medium-priority thread M, which doesn't use the lock, keeps L off the CPU. So H effectively waits for M.</>}
          m={<>L takes the lock; H arrives, preempts L, asks for the lock and blocks; M arrives and preempts L (M beats L). L can't run, so it can't unlock, so H can't run until M finishes. <strong>Priority inheritance</strong> fixes it: while H waits for L's lock, L runs at H's priority, so M can't preempt it; L unlocks quickly and drops back. <strong>Priority ceiling</strong> is the other fix: any thread holding the lock runs at the highest priority of any thread that may use it.</>}
          t={<>Inheritance costs a little bookkeeping on every contended lock and only helps locks that know their owner (a mutex, not a semaphore). Ceiling prevents the problem up front but needs every lock's users known in advance.</>}
          r={<>NASA's Mars Pathfinder (1997) kept resetting because a low-priority weather task held a bus lock while medium-priority tasks ran; engineers turned on priority inheritance in VxWorks remotely. Linux offers it with <code>PTHREAD_PRIO_INHERIT</code> mutexes.</>}
        />
        <See><Go to="cv-semaphores">Condition variables and semaphores (priority inversion)</Go></See>
      </QA>

      <QA level="mid" q="Why use a thread pool, and how do you size it?">
        <Four
          d={<>A fixed set of worker threads that take tasks from a queue.</>}
          m={<>Submitting is producer-consumer: <code>execute</code> offers to a queue, workers loop taking tasks. ThreadPoolExecutor: start core threads, then queue, then grow to max, then apply the rejection policy.</>}
          t={<>Reuses threads (no create cost) and bounds concurrency; too few threads leave cores idle, too many add switching and memory. CPU-bound ≈ cores; I/O-bound ≈ cores × (1 + wait/compute). Always bound the queue: <code>newFixedThreadPool</code>'s is unbounded.</>}
          r={<>Tomcat's 200-thread request pool, HikariCP's small DB pool; with virtual threads, don't pool: limit with a Semaphore.</>}
        />
        <See><Go to="java-patterns">Producer-consumer, pools and deadlocks in Java (thread pools)</Go></See>
      </QA>

      <QA level="mid" q="What does volatile do in Java?">
        <Four
          d={<>It makes a field's reads and writes visible across threads and ordered (a happens-before edge from a write to later reads).</>}
          m={<>The JIT may not cache a volatile in a register or hoist its read out of a loop; writes are published with memory barriers on weakly-ordered CPUs. It does not make compound actions atomic.</>}
          t={<>Cheaper than locking and never blocks, but <code>count++</code> on a volatile still loses updates; use atomics or locks for read-modify-write.</>}
          r={<><Go to="java-threads">OS-6</Go>: the stop-flag loop hung forever on JDK 26 without volatile and stopped instantly with it; double-checked locking needs volatile.</>}
        />
        <See><Go to="java-threads">Java threads, locks and the memory model</Go></See>
      </QA>

      {/* ------------------------------------------------------------ */}
      <h2>Memory</h2>

      <QA level="basic" q="Draw a process's memory layout.">
        <Rows
          title="Virtual address space, high addresses at the top"
          head={["region", "holds", "grows"]}
          rows={[
            ["kernel space", "the kernel's mappings (not accessible from user mode)", "—"],
            ["stack", "function frames, local variables, return addresses (one per thread)", "down"],
            ["(gap)", "shared libraries and mmap regions live in here", ""],
            ["heap", "malloc / new: dynamically allocated objects", "up"],
            ["bss", "uninitialised globals and statics (zero-filled)", "—"],
            ["data", "initialised globals and statics", "—"],
            ["text", "machine code (read-only, shareable)", "—"],
          ]}
        />
        <Four
          d={<>How a process's virtual address space is divided into regions.</>}
          m={<>The loader maps text and data from the executable, bss as zero pages, sets up the stack with argv and the environment; the heap grows with <code>brk</code>/<code>mmap</code>; each thread gets its own stack.</>}
          t={<>Stack allocation is fast and automatic but limited in size (8 MB main thread on Linux; overflow = crash); heap is flexible but needs free/GC and can fragment.</>}
          r={<>A Java thread's stack holds frames and primitives; objects live on the heap; <code>-Xss</code> sets thread stack size.</>}
        />
        <See><Go to="c-memory">C memory (the memory layout of a process)</Go></See>
      </QA>

      <QA level="basic" q="Why virtual memory?">
        <Four
          d={<>Each process sees its own private address space; hardware translates virtual addresses to physical ones.</>}
          m={<>The MMU translates on every access using page tables (cached by the TLB). Pages can be absent (loaded on fault), shared, read-only, or copy-on-write.</>}
          t={<>Isolation, simple linking, overcommit, demand paging, shared libraries and COW fork, at the cost of translation overhead (mitigated by TLBs, huge pages) and page-table memory.</>}
          r={<>A JVM with <code>-Xmx8g</code> reserves about 10 GB of address space (our idle run: 9.6 GB reserved, 88 MB committed, 21 MB resident; a busy service might show a few hundred MB resident): reserved address space isn't memory until touched.</>}
        />
        <See><Go to="address-spaces">Address spaces</Go></See>
      </QA>

      <QA level="mid" q="Translate a virtual address through 2-level paging: 32-bit addresses, 4 KB pages, 10/10/12 split, VA 0x00403A2C.">
        <Rows
          title="Split the address (the same VA as the paging lesson)"
          head={["field", "bits", "value"]}
          rows={[
            ["directory index", "31–22 (10 bits)", "0x00403A2C >> 22 = 1"],
            ["table index", "21–12 (10 bits)", "(0x00403A2C >> 12) & 0x3FF = 0x403 & 0x3FF = 3"],
            ["offset", "11–0 (12 bits)", "0x00403A2C & 0xFFF = 0xA2C"],
          ]}
          note="Values checked with a Python script; the frame numbers below are the paging lesson's made-up but consistent table contents."
        />
        <Flow
          caption={<>The walk: two memory reads for page-table entries, then the data read. A TLB hit skips both table reads.</>}
          chart={`flowchart LR
  VA["VA 0x00403A2C<br/>dir 1 · table 3 · offset 0xA2C"] --> PD["page directory<br/>(CR3 points here)"]
  PD -- "entry 1" --> PT["page table in frame 0x2A"]
  PT -- "entry 3: valid, frame 0x1F5" --> PA["PA = 0x1F5 × 4096 + 0xA2C<br/>= 0x001F5A2C"]
  PT -. "entry invalid" .-> PF["page-fault exception"]`}
        />
        <Four
          d={<>A hierarchical page table: the top-level table points to second-level tables, which hold frame numbers.</>}
          m={<>Index the directory with the top 10 bits, follow the entry to a page table, index it with the next 10 bits, take the frame number, append the 12-bit offset. Unused regions have no second-level table at all.</>}
          t={<>A flat table for 32-bit/4 KB needs 2²⁰ entries × 4 B = 4 MB per process even if mostly empty; 2 levels need 4 KB plus only the tables in use, at the cost of an extra memory read per TLB miss (x86-64 uses 4–5 levels).</>}
          r={<>x86-64 walks 4 levels (48-bit addresses) or 5 (57-bit); Linux calls them PGD, PUD, PMD, PTE.</>}
        />
        <See><Go to="paging">Paging (the two-level walk)</Go></See>
      </QA>

      <QA level="mid" q="TLB effective access time: TLB 20 ns, memory 100 ns, hit ratio 90% (the paging lesson's numbers).">
        <Four
          d={<>The average time per memory access, given that TLB misses need an extra page-table read.</>}
          m={<>Hit: 20 + 100 = 120 ns. Miss with a single-level table: 20 + 100 (PTE) + 100 (data) = 220 ns. EAT = 0.9 × 120 + 0.1 × 220 = 108 + 22 = <strong>130 ns</strong>. Two-level table: a miss costs 320 ns, EAT = 140 ns. If the question says the TLB is searched in parallel with memory, a miss doesn't pay the 20 ns: 0.9 × 120 + 0.1 × 200 = 128 ns, so say your assumption out loud. With page faults: EAT = (1 − p) × 100 ns + p × 8 ms; p = 1/1000 gives 99.9 + 8,000 ≈ 8.1 µs, about 81× slower than plain memory. The virtual-memory lesson asks it the other way round: to stay within 10% (EAT ≤ 110 ns), p ≤ 10 / 7,999,900 ≈ 1.25 × 10⁻⁶, one fault per 800,000 accesses.</>}
          t={<>Bigger TLBs and huge pages (2 MB) raise the hit ratio; a single page fault per thousand accesses dominates everything else.</>}
          r={<>Databases enable huge pages (<code>huge_pages</code> in Postgres) to cut TLB misses on large buffer pools.</>}
        />
        <See><Go to="paging">Paging (TLB and EAT)</Go> · <Go to="virtual-memory">page-fault EAT</Go></See>
      </QA>

      <QA level="mid" q="Walk through the page-fault path.">
        <Four
          d={<>A page fault is the exception the MMU raises when an access's page-table entry is not present or doesn't allow the access.</>}
          m={<>TLB miss → page walk finds the PTE invalid → page-fault exception into the kernel → is the address inside a valid region (VMA)? If not: SIGSEGV. If yes: get a free frame (evicting a victim, writing it back if dirty) → fill it (read from file/swap, or zero-fill for new anonymous memory, or copy for COW) → update the PTE → restart the faulting instruction.</>}
          t={<>Minor faults (page already in RAM, e.g. page cache) cost microseconds; major faults (disk read) cost milliseconds. Lazy allocation saves memory but moves cost to first touch.</>}
          r={<><Go to="io-events">OS-7</Go>'s mmap test: touching 64 MB caused exactly 4,096 faults with 16 KB pages. <code>/usr/bin/time -v</code> on Linux reports minor and major faults.</>}
        />
        <Flow
          caption={<>The page-fault path, from one load instruction.</>}
          chart={`flowchart TD
  A["CPU: load from VA"] --> T{"TLB hit?"}
  T -- "yes" --> OK["physical access"]
  T -- "no" --> W["walk page table"]
  W --> P{"PTE present?"}
  P -- "yes" --> FILL["fill TLB, retry"] --> OK
  P -- "no" --> F["page-fault exception<br/>into the kernel"]
  F --> V{"address in a valid region?"}
  V -- "no" --> SEG["SIGSEGV"]
  V -- "yes" --> FR["get a frame<br/>evict a victim if needed, write back if dirty"]
  FR --> IO["read page from disk or swap<br/>or zero-fill / copy for COW"]
  IO --> UP["update PTE, restart the instruction"]
  UP --> A`}
        />
        <See><Go to="virtual-memory">Virtual memory (the page-fault path)</Go></See>
      </QA>

      <QA level="mid" q="Why does malloc(1 GB) succeed instantly?">
        <Four
          d={<>Because the kernel only reserves virtual address space; physical memory is assigned page by page on first touch.</>}
          m={<>Large mallocs call <code>mmap</code> for anonymous memory; the kernel records a region but maps no frames. Each first write causes a page fault that allocates and zero-fills one page. Linux overcommits by default.</>}
          t={<>Fast allocation and sparse use are cheap, but the program can later die from the OOM killer when it actually touches more memory than exists, far from the malloc call.</>}
          r={<>The JVM reserves the whole <code>-Xmx</code> heap at startup but its RSS grows only as the heap is used (unless <code>-XX:+AlwaysPreTouch</code>).</>}
        />
        <See><Go to="virtual-memory">Virtual memory (lazy allocation: malloc(1 GB) measured)</Go></See>
      </QA>

      <QA level="mid" q="FIFO, LRU, OPT and Belady's anomaly on 1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5.">
        <Rows
          title="FIFO with 3 frames (oldest page leaves first)"
          head={["ref", "1", "2", "3", "4", "1", "2", "5", "1", "2", "3", "4", "5"]}
          rows={[
            ["frames", "1", "1 2", "1 2 3", "2 3 4", "3 4 1", "4 1 2", "1 2 5", "1 2 5", "1 2 5", "2 5 3", "5 3 4", "5 3 4"],
            ["result", "miss", "miss", "miss", "miss", "miss", "miss", "miss", "hit", "hit", "miss", "miss", "hit"],
          ]}
          note="9 misses with 3 frames."
        />
        <Rows
          title="Misses per policy (checked with a Python script)"
          head={["policy", "3 frames", "4 frames"]}
          rows={[["FIFO", "9", "10 (more frames, more misses: Belady)"], ["LRU", "10", "8"], ["OPT", "7", "6"]]}
          hl={[1]}
        />
        <Four
          d={<>Page-replacement policies choose which page to evict on a miss. Belady's anomaly: more frames causing more misses.</>}
          m={<>FIFO evicts the oldest-loaded page; LRU evicts the least recently used; OPT evicts the page used farthest in the future (needs the future, used as a benchmark). LRU and OPT are stack algorithms (the pages held with n frames are always a subset of those with n + 1), so they can't show Belady's anomaly; FIFO can.</>}
          t={<>Exact LRU needs work on every access; real systems approximate it with a reference bit (Clock / second chance).</>}
          r={<>Linux uses active/inactive LRU lists (and multi-gen LRU since 6.1); Postgres's buffer pool uses a clock-sweep.</>}
        />
        <See><Go to="virtual-memory">Virtual memory (FIFO, LRU, OPT, Belady)</Go></See>
      </QA>

      <QA level="mid" q="What is thrashing? The working set?">
        <Four
          d={<>Thrashing: the system spends most of its time paging instead of running, because the active processes' working sets don't fit in RAM. The working set is the set of pages a process used in its recent window.</>}
          m={<>Too many processes → each gets too few frames → constant faults → CPU waits on disk → (in old systems) the scheduler admits more processes because CPU looks idle, making it worse.</>}
          t={<>Fixes: reduce multiprogramming (suspend or kill processes), add RAM, use the page-fault-frequency or working-set model to allocate frames.</>}
          r={<>On Linux it looks like high <code>si/so</code> in <code>vmstat</code> and huge major-fault counts; containers often have no swap, so they get OOM-killed instead.</>}
        />
        <See><Go to="virtual-memory">Virtual memory (thrashing)</Go></See>
      </QA>

      <QA level="basic" q="Internal vs external fragmentation?">
        <Four
          d={<>Internal: wasted space inside an allocated unit. External: free memory split into pieces too small to use, though the total would suffice.</>}
          m={<>Fixed-size pages/blocks cause internal fragmentation (a 9-byte file uses a 4 KB block; a 4,097-byte request needs two pages). Variable-size allocation (segmentation, malloc) causes external fragmentation; compaction or paging removes it.</>}
          t={<>Bigger pages: less overhead and better TLB reach, more internal waste. Paging trades external for (small) internal fragmentation.</>}
          r={<>Our notes.txt: Size 9, Blocks 8 (one 4 KB block). Allocators like jemalloc use size classes to limit both kinds.</>}
        />
        <See><Go to="address-spaces">Address spaces (free space and fragmentation)</Go></See>
      </QA>

      <QA level="mid" q="How do you detect a memory leak?">
        <Four
          d={<>Memory that is no longer needed but never freed (C) or still referenced (Java), so usage grows over time.</>}
          m={<>C: <code>valgrind --leak-check=full</code> (Linux) or AddressSanitizer (<code>clang -fsanitize=address</code>, works on macOS) report unfreed blocks with the allocation stack. Java: watch heap after full GCs climb; take heap dumps (<code>jcmd &lt;pid&gt; GC.heap_dump</code>) and compare in Eclipse MAT; native leaks via Native Memory Tracking.</>}
          t={<>Valgrind is thorough but 20–50× slower; ASan is faster but needs a rebuild; heap dumps pause the JVM and can be huge.</>}
          r={<>Typical Java leaks: static caches without eviction, listeners never removed, ThreadLocals in pooled threads.</>}
        />
        <See><Go to="c-memory">C memory (leaks, AddressSanitizer, valgrind)</Go></See>
      </QA>

      {/* ------------------------------------------------------------ */}
      <h2>Files &amp; I/O</h2>

      <QA level="basic" q="What is an inode?">
        <Four
          d={<>The on-disk record of a file: everything except its name.</>}
          m={<>Type, permissions, owner, size, timestamps, link count and block pointers (12 direct + single/double/triple indirect in ext2; extents in ext4). Directories map names to inode numbers; path lookup reads an inode and a directory block per component.</>}
          t={<>Names separate from files make hard links and atomic rename cheap; a fixed inode count can run out (<code>df -i</code>) before space does.</>}
          r={<>4 KB blocks and 4-byte pointers give a max of (12 + 1024 + 1024² + 1024³) × 4 KB ≈ 4 TB.</>}
        />
        <See><Go to="filesystems">Files, inodes and crash consistency</Go></See>
      </QA>

      <QA level="basic" q="Hard link vs soft link?">
        <Four
          d={<>Hard link: another name for the same inode. Soft link: a separate file containing a path.</>}
          m={<>Hard links raise the link count; data is freed at count 0 with no open fds. Symlinks are resolved by path at open time.</>}
          t={<>Hard links survive deleting other names but can't cross file systems or point to directories; symlinks can, but dangle when the target moves.</>}
          r={<><Go to="filesystems">OS-7</Go>: after <code>rm notes.txt</code>, backup.txt (hard) still read "buy milk" and shortcut.txt (soft) said "No such file or directory".</>}
        />
        <See><Go to="filesystems">Files, inodes and crash consistency (links)</Go></See>
      </QA>

      <QA level="mid" q="write() vs fsync()?">
        <Four
          d={<><code>write</code> copies data into the kernel page cache and returns; <code>fsync</code> waits until the file's data and metadata are on stable storage.</>}
          m={<>Dirty pages are flushed later by kernel threads (about 30 s on Linux by default). fsync forces the flush and a device cache flush (on macOS only <code>F_FULLFSYNC</code> does the device flush).</>}
          t={<>Durability vs throughput: on our Mac, 587k records/s with no sync vs 239/s with F_FULLFSYNC per record; batching (every 100) recovers most of the speed. kill -9 loses nothing; power loss loses unsynced data.</>}
          r={<>Postgres <code>synchronous_commit</code>, Redis <code>appendfsync</code>, group commit in every database.</>}
        />
        <See><Go to="filesystems">Files, inodes and crash consistency (the fsync experiment)</Go></See>
      </QA>

      <QA level="mid" q="What is mmap?">
        <Four
          d={<>A system call that maps a file (or anonymous memory) into the process's address space.</>}
          m={<>No upfront copy: pages are faulted in from the page cache on first touch; MAP_SHARED writes modify the cached file pages and are written back later or on <code>msync</code>.</>}
          t={<>Zero-copy, pointer access and sharing between processes, but the OS controls flushing (unsafe for WAL ordering), faults are hidden blocking I/O and errors arrive as SIGBUS, so most databases use their own buffer pools.</>}
          r={<>Shared libraries, LMDB, Kafka index files use mmap; MongoDB moved from MMAPv1 to WiredTiger.</>}
        />
        <See><Go to="io-events">I/O, mmap and event-driven servers (mmap)</Go></See>
      </QA>

      <QA level="mid" q="select vs epoll?">
        <Four
          d={<>Both wait for readiness on many file descriptors; select passes a bitmap each call, epoll keeps an interest list in the kernel.</>}
          m={<>select/poll: O(n) per call (copy in, kernel scans all, you scan all); select is capped at FD_SETSIZE = 1024. epoll: register once with <code>epoll_ctl</code>; socket wake-ups append to a ready list; <code>epoll_wait</code> returns only ready fds, O(ready). Level- or edge-triggered.</>}
          t={<>epoll scales to 10k+ mostly idle connections on one thread; select/poll are portable and fine for a few fds. Event loops must never block.</>}
          r={<><Go to="io-events">OS-7</Go>: one kqueue thread held 10,000 connections in 1.6 MB on macOS; on Linux, a one-thread epoll loop showed <code>Threads: 1</code> with 10,000 connections. nginx, Redis, Node.js and Netty sit on epoll.</>}
        />
        <See><Go to="io-events">I/O, mmap and event-driven servers (select vs epoll)</Go></See>
      </QA>

      <QA level="basic" q="File allocation methods: contiguous, linked and indexed?">
        <Four
          d={<>The three ways a file system can record which disk blocks belong to a file.</>}
          m={<><strong>Contiguous:</strong> the file occupies consecutive blocks; the directory stores (start, length), so block i is at start + i. <strong>Linked:</strong> each block holds a pointer to the next; the directory stores the first block. <strong>FAT</strong> moves those pointers into one table kept in memory. <strong>Indexed:</strong> an index block (the inode's pointer list) lists every data block; big files add indirect blocks.</>}
          t={<>Contiguous: fastest sequential and random access (1 read for any block), but external fragmentation and files can't grow easily. Linked: no fragmentation, easy growth, but reaching block i needs i reads and one bad pointer loses the rest of the file. Indexed: fast random access and no fragmentation, at the cost of the index blocks themselves and extra reads for very large files.</>}
          r={<>CD-ROMs (ISO 9660) are contiguous; FAT32 on USB sticks is linked-with-a-table; ext4 uses indexed extents (start, length runs), which mix contiguous speed with indexed flexibility.</>}
        />
        <See><Go to="filesystems">Files, inodes and crash consistency (file allocation methods)</Go></See>
      </QA>

      <QA level="mid" q="Disk scheduling: FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK?">
        <Four
          d={<>Disk scheduling chooses the order in which a hard disk serves pending requests, to cut seek time (moving the head between cylinders).</>}
          m={<><strong>FCFS:</strong> arrival order. <strong>SSTF:</strong> always the nearest request next. <strong>SCAN</strong> (elevator): sweep to one end of the disk, then reverse. <strong>C-SCAN:</strong> sweep one way, jump back to the start, sweep again. <strong>LOOK / C-LOOK:</strong> like SCAN / C-SCAN but turn at the last request instead of the disk's end. Total head movement = sum of the distances between consecutive positions (mock question 6 above).</>}
          t={<>FCFS is fair but slow. SSTF has low total movement but can starve far requests. SCAN and LOOK bound the wait; C-SCAN and C-LOOK give more uniform waiting times because every request sees the head coming from the same direction.</>}
          r={<>SSDs have no head, so seek order doesn't matter; Linux uses <code>none</code> or <code>mq-deadline</code> for NVMe and BFQ or mq-deadline for spinning disks.</>}
        />
        <See><Go to="disks">Disks, RAID and disk scheduling</Go></See>
      </QA>

      <QA level="mid" q="The OS part of: what happens when you type a URL and press Enter?">
        <Four
          d={<>Underneath the networking story, the browser is a process making system calls, and the kernel moves bytes between the network card and the process.</>}
          m={<>Keypresses arrive as hardware interrupts; the kernel passes them to the window server and then the browser's event loop. To resolve the name, the browser reads <code>/etc/hosts</code> (served from the page cache) and sends a DNS query with <code>socket</code> + <code>sendto</code>. The kernel queues the packet; the NIC sends it by DMA. The answer arrives by DMA into RAM plus an interrupt, and <code>recvfrom</code> returns. Then <code>socket</code> + non-blocking <code>connect</code>; the kernel does the TCP handshake; <code>epoll</code> (or kqueue) reports the socket writable. The browser <code>write</code>s the TLS hello and HTTP request into the kernel's send buffer; response bytes land in the receive buffer, <code>epoll</code> says readable, and <code>read</code> copies them into user space. The renderer runs in a separate sandboxed process (fork/exec, shared memory or pipes for IPC), and the page reaches the screen through the GPU driver.</>}
          t={<>Each crossing (system call, interrupt, copy) costs time, which is why browsers keep connections alive, cache DNS, and use one event loop for many sockets instead of a thread per socket.</>}
          r={<><code>strace -f curl https://example.com</code> on Linux shows the real sequence: <code>openat("/etc/hosts")</code>, <code>socket</code>, <code>connect</code>, <code>poll</code>, <code>write</code>, <code>read</code>.</>}
        />
        <See><Go to="io-events">I/O, mmap and event-driven servers (the OS part of typing a URL)</Go></See>
      </QA>

      <h2>Predict the output (quick fire)</h2>
      <Trap n={1} title="fork in a loop" tag="fork" q="for (int i = 0; i < 3; i++) fork(); printf(&quot;x\n&quot;);   How many x?">
        <p>8. Each iteration doubles the number of processes: 2³ = 8, and each prints once.</p>
      </Trap>
      <Trap n={2} title="Belady, fresh string" tag="paging" q="FIFO on the reference string 2, 4, 3, 5, 2, 4, 5, 6, 2, 4, 3, 1, 6. Count the misses with 3 frames, then predict 4 frames.">
        <p>
          3 frames: <strong>9 misses</strong> (hits only at the second 5, the 2 and 4 after 6, and the last 6). 4 frames:{" "}
          <strong>10 misses</strong>. With 4 frames, 2, 4 and 5 all hit early, so 2 stays oldest and is evicted by 6 just before it is
          needed again; from there every reference misses. More frames, more misses: Belady's anomaly. LRU and OPT can't do this.
        </p>
      </Trap>
      <Trap n={3} title="Banker's request, fresh numbers" tag="deadlock" q="Two resource types, totals (A, B) = (6, 4). Allocation: P0 (1, 1), P1 (2, 0), P2 (1, 2). Max: P0 (4, 2), P1 (3, 2), P2 (2, 3). P1 requests (1, 1). It is within its need and within Available. Grant it?">
        <p>
          No. Available = (6, 4) − (4, 3) = (2, 1); Needs are P0 (3, 1), P1 (1, 2), P2 (1, 1), and the state is safe (⟨P2, P0, P1⟩).
          Pretend to grant: Available (1, 0), P1's Need (0, 1). Now P0 needs 3 A, P1 needs 1 B, P2 needs 1 A and 1 B: nobody fits, so
          the state is unsafe and P1 waits, even though the resources are physically free.
        </p>
      </Trap>

      <Callout kind="do" title="Practice (the 4 days, about 8 hours)">
        <Points>
          <li>The timed mock above, closed book, in 45 minutes. Mark every miss red and redo it by the self-test method above (3 days later and again a week later).</li>
          <li>Fork drill: 10 puzzles in 20 minutes (loops, <code>fork() &amp;&amp; fork() || fork()</code>, printf without newline, wait ordering, exec never returning).</li>
          <li>From a blank file, in 15 minutes each: producer-consumer with ReentrantLock + 2 Conditions, and the deadlock plus both fixes.</li>
          <li>Every question on this page aloud, in four layers, recorded and marked R/Y/G.</li>
          <li><em>Optional extras, only if time is left:</em> Mythili's four core problem sets (skip xv6-specific questions); InterviewBit OS questions as a gap scan; GfG Last Minute Notes OS the night before.</li>
        </Points>
      </Callout>

      <Recap
        items={[
          <>Four days: processes, memory, concurrency, I/O + FS. Problem set closed book first, then the must-answer list aloud.</>,
          <>Every answer in four layers: definition → mechanism → trade-off → real system. Two minutes, recorded, marked R/Y/G.</>,
          <>Draw from memory: process states, context switch, page-fault path, 2-level walk, producer-consumer.</>,
          <>Numericals: show the working. Belady (9 → 10 with FIFO), Banker's safe sequence ⟨P1, P3, P4, P0, P2⟩, EAT 130 ns (128 if parallel).</>,
          <>The timed mock uses fresh numbers: solve it against the clock, not from memory. Outside sets (Mythili, InterviewBit, GfG) are optional extras; fork() creates processes, not threads.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You did the timed mock on this page closed book in 45 minutes and re-did every red (Mythili's problem sets are an optional extra).</>,
          <>You can answer every question on this page aloud in under 2 minutes, in four layers, without notes.</>,
          <>You solved the 10-puzzle fork drill in 20 minutes and wrote producer-consumer and the deadlock fix in Java from memory.</>,
          <>You can draw the context switch, the page-fault path and a 2-level translation on a whiteboard.</>,
          <>You can solve a Gantt, Banker's, TLB EAT and page-replacement numerical with full working.</>,
          <>You can answer aloud: priority inversion, user vs kernel threads, monolithic vs microkernel, types of OS, file allocation methods, disk scheduling, and the OS part of typing a URL.</>,
        ]}
      />
    </>
  );
}

export const OS_REVISION: CoreLesson[] = [
  {
    id: "os-revision",
    title: "OS revision kit",
    module: "Revision · OS",
    tier: "rev",
    lede: "The four OS days of the final revision plan, the self-test method, and every question on the roadmap's OS must-answer list with a four-layer model answer and the diagrams interviewers ask for.",
    Body: RevisionBody,
  },
];
