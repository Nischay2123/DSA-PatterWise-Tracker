import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Figure, Flow, Gantt, Later, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// OS-3, processes. Every C program was compiled with clang -Wall -O0 on an
// Apple M4 (macOS) and run; the outputs and PIDs are real. Programs whose
// output order depends on buffering were run on a real terminal (pty) unless
// the text says "piped". strace output is a labelled Linux sample.

/* ------------------------------------------------------------------ */
/* Lesson 1: the process abstraction                                   */
/* ------------------------------------------------------------------ */

const SERVER = String.raw`#include <stdio.h>
#include <unistd.h>

int requests = 0;                 // one global counter... per process

int main(void) {
    for (int i = 0; i < 3; i++) {
        requests++;
        printf("pid %d: requests=%d (&requests=%p)\n", getpid(), requests, (void *)&requests);
        fflush(stdout);
        sleep(1);                 // blocked: waiting for the timer, not using the CPU
    }
    return 0;
}`;

const SERVER_OUT = `pid 88808: requests=1 (&requests=0x1040bc000)
pid 88807: requests=1 (&requests=0x102a60000)
  PID  PPID STAT COMM
88807 88806 SN   ./server
88808 88806 SN   ./server
pid 88807: requests=2 (&requests=0x102a60000)
pid 88808: requests=2 (&requests=0x1040bc000)
pid 88808: requests=3 (&requests=0x1040bc000)
pid 88807: requests=3 (&requests=0x102a60000)`;

const SWITCH = `// What the kernel does on a timer interrupt (simplified, xv6-style).
// Before this runs, the hardware switched to kernel mode and saved A's PC
// and status; entry code pushed A's other user registers on A's kernel stack.
void timer_interrupt(void) {
    struct proc *a = current;
    a->state = READY;                 // A still has work: back in the queue
    struct proc *b = pick_next();     // scheduling policy (CPU scheduling lesson)
    b->state = RUNNING;
    current = b;
    switch_context(&a->ctx, &b->ctx); // save A's kernel stack pointer and
                                      // registers into PCB A, load B's from
                                      // PCB B, continue on B's kernel stack
}
// return_from_trap: restore user registers from B's kernel stack,
// switch to user mode, jump to B's saved PC.`;

const PINGPONG = String.raw`#include <stdio.h>
#include <sys/time.h>
#include <sys/wait.h>
#include <unistd.h>

#define ROUNDS 100000

static double now_us(void) {
    struct timeval tv;
    gettimeofday(&tv, NULL);
    return tv.tv_sec * 1e6 + tv.tv_usec;
}

int main(void) {
    int to_child[2], to_parent[2];
    char b = 'x';
    pipe(to_child);
    pipe(to_parent);

    // cost of one cheap system call, for comparison
    double t0 = now_us();
    for (int i = 0; i < ROUNDS; i++) getppid();
    printf("one getppid() syscall:  %.3f us\n", (now_us() - t0) / ROUNDS);

    fflush(stdout);                          // don't let the child inherit unprinted output
    if (fork() == 0) {                       // child: echo every byte back
        for (int i = 0; i < ROUNDS; i++) {
            read(to_child[0], &b, 1);        // blocks until the parent writes
            write(to_parent[1], &b, 1);
        }
        return 0;
    }
    t0 = now_us();
    for (int i = 0; i < ROUNDS; i++) {
        write(to_child[1], &b, 1);
        read(to_parent[0], &b, 1);           // blocks until the child answers
    }
    double per_round = (now_us() - t0) / ROUNDS;
    wait(NULL);
    printf("one ping-pong round:    %.3f us (2 switches + 4 syscalls)\n", per_round);
    return 0;
}`;

const ST_HEAD = ["process", "state", "what is happening"];

// The context switch from A (88807) to B (88808). s = stepper step.
function CtxSvg({ s }: { s: number }) {
  const onB = s >= 4;
  const kernel = s >= 1 && s <= 4;
  return (
    <Svg w={680} h={290} label="Context switch: CPU registers saved into PCB A and loaded from PCB B">
      <Box
        x={220}
        y={14}
        w={240}
        h={104}
        tone={kernel ? "amber" : "accent"}
        label={kernel ? "CPU · KERNEL MODE" : "CPU · USER MODE"}
        title={s === 0 ? "running A (88807)" : s === 5 ? "running B (88808)" : s === 1 ? "timer handler" : s <= 3 ? "scheduler" : "loaded B"}
        sub={onB ? ["PC → server.c line 8", "SP → B's stack"] : ["PC → server.c line 9", "SP → A's stack"]}
      />
      <Box
        x={20}
        y={160}
        w={270}
        h={116}
        tone={s === 3 ? "red" : "blue"}
        label="PCB A · pid 88807"
        title={s === 0 ? "state RUNNING" : "state READY"}
        sub={s >= 3 ? ["saved: kernel stack pointer", "+ a few kernel registers", "(user regs: on A's kernel stack)"] : s >= 1 ? ["user regs pushed on", "A's kernel stack"] : ["registers live in the CPU"]}
      />
      <Box
        x={390}
        y={160}
        w={270}
        h={116}
        tone={s === 4 ? "green" : "blue"}
        label="PCB B · pid 88808"
        title={s >= 4 ? "state RUNNING" : "state READY"}
        sub={s >= 4 ? ["kernel SP + regs loaded", "into the CPU"] : ["saved earlier: kernel SP", "+ a few kernel registers", "(user regs: on B's kernel stack)"]}
      />
      {s === 1 && <T x={340} y={142} kind="a">timer interrupt → trap table → kernel</T>}
      {s === 2 && <T x={340} y={142} kind="a">A → READY, pick_next() = B</T>}
      {s === 3 && <Arrow from={[280, 118]} to={[160, 158]} tone="red" head="red" label="save A" labelAt={[196, 128]} />}
      {s === 4 && <Arrow from={[520, 158]} to={[400, 120]} tone="green" head="green" label="load B" labelAt={[490, 128]} />}
      {s === 5 && <T x={340} y={142} kind="g">return-from-trap → user mode, B continues</T>}
    </Svg>
  );
}

// One process, two threads: what they share and what each owns.
function ThreadSvg() {
  return (
    <Svg w={680} h={250} label="Threads of one process share code, heap and files but each has its own stack and registers">
      <rect className="sv-zone" x={8} y={8} width={664} height={234} rx={12} />
      <T x={20} y={28} kind="lab" anchor="start">ONE PROCESS (one address space, one PID)</T>
      <Box x={24} y={40} w={150} h={58} tone="green" title="code" sub={["text segment"]} mono={false} />
      <Box x={186} y={40} w={150} h={58} tone="green" title="heap + globals" sub={["requests, objects"]} mono={false} />
      <Box x={348} y={40} w={150} h={58} tone="green" title="open files" sub={["fd 0, 1, 2, sockets"]} mono={false} />
      <Box x={510} y={40} w={150} h={58} tone="green" title="signal handlers" sub={["cwd, user id"]} mono={false} />
      <T x={340} y={122} kind="s">shared by every thread ↑ · private to each thread ↓</T>
      <Box x={60} y={138} w={260} h={92} tone="blue" label="THREAD 1" title="own stack" sub={["own registers + PC", "own state (running…)"]} />
      <Box x={360} y={138} w={260} h={92} tone="amber" label="THREAD 2" title="own stack" sub={["own registers + PC", "own state (blocked…)"]} />
    </Svg>
  );
}

function ProcessBody() {
  return (
    <>
      <Scenario
        title="You run ./server twice"
        cast={[
          ["server", "one program file on disk: a loop that counts requests in a global and sleeps 1 s"],
          ["88807, 88808", "two processes made from that same file, each with its own PID and its own requests counter"],
          ["88806", "the shell that started both: their parent"],
          ["PCB", "process control block: the kernel's record of each process (state, saved registers, memory, files)"],
          ["timer", "hardware that interrupts the CPU every few milliseconds so the kernel can switch processes"],
        ]}
      >
        <p>
          A Java backend runs as one process; start it twice on different ports and you have two. What exactly is "a process"?
          What does the kernel keep for each one, how does it take turns on the CPU, and why does one never see the other's
          variables? This lesson answers with a 14-line C program run twice side by side.
        </p>
      </Scenario>

      <h2>Program vs process</h2>
      <p>
        A <strong>program</strong> is a file: instructions and initial data, sitting on disk, doing nothing. A{" "}
        <strong>process</strong> is a program <em>running</em>: the kernel loaded it into memory, gave it a PID and a CPU state,
        and is scheduling it. One program can be many processes at once.
      </p>
      <Code id="server" file="server.c" code={SERVER} />
      <Code id="server-run" file="Terminal" code={`$ clang -Wall server.c -o server
$ ./server & ./server &
$ ps -o pid,ppid,stat,comm -p 88807,88808`} output={SERVER_OUT} note={<>Real run on macOS; the two outputs interleave and the order varies. STAT <code>S</code> = sleeping (blocked in <code>sleep</code>). Linux and WSL print the same columns; ignore any extra letters after the <code>S</code>.</>} />
      <p>
        Two PIDs, one parent (the shell, 88806), and two separate counters: each process counted 1, 2, 3 on its own. Each has its
        own <strong>address space</strong>, so <code>requests</code> exists twice. (The addresses differ because macOS randomises
        where each process is loaded. Even at the same address, as you'll see with <code>fork</code>, the memory would be
        separate.)
      </p>

      <h2>What a process owns</h2>
      <Points>
        <li><strong>An address space:</strong> its code, globals (<code>requests</code>), heap and stack.</li>
        <li><strong>CPU state:</strong> the program counter (which instruction is next), the stack pointer, and all other registers.</li>
        <li><strong>Open files:</strong> file descriptors 0, 1, 2 (keyboard, terminal, terminal) plus any files and sockets it opened.</li>
        <li><strong>Identity and bookkeeping:</strong> PID, parent PID, user, priority, CPU time used, signal handlers, current directory.</li>
      </Points>
      <p>
        The kernel keeps all of this in one record per process, the <strong>process control block (PCB)</strong>. Linux calls it{" "}
        <code>task_struct</code> (several kilobytes); the teaching OS xv6 calls it <code>struct proc</code>.
      </p>
      <Table
        head={["PCB field", "What it holds", "For server 88807"]}
        rows={[
          ["pid, ppid", "its id and its parent's id", "88807, parent 88806 (the shell)"],
          ["state", "new / ready / running / blocked / terminated", "blocked (sleeping 1 s)"],
          ["saved context", "the registers saved at each context switch, so it can resume exactly where it stopped", "user PC = inside sleep(), called from line 11"],
          ["memory map", <>pointer to its <Later href="#/os/paging" lesson="Paging and the TLB">page tables (for now: a map from the addresses the program uses to real RAM)</Later></>, "&requests = 0x102a60000 maps to its own RAM page"],
          ["open files", "table of file descriptors", "0, 1, 2 → the terminal"],
          ["scheduling info", <>priority, <em>nice value</em> (a number from -20 to 19 a user can set; higher means "be nice, let others run first"), CPU time used, queue links</>, "nice 0, ~0 ms CPU used"],
          ["exit status", "kept after it dies until the parent reads it with wait()", "0, after return 0"],
        ]}
      />

      <h2>Process states</h2>
      <p>
        At any instant a process is in one state. <strong>Running</strong>: on a CPU right now. <strong>Ready</strong>: could run,
        waiting for a CPU. <strong>Blocked</strong> (also "waiting" or "sleeping"): can't run until something happens (a disk read
        finishes, a timer expires, a key is pressed). Plus <strong>New</strong> while it is being created and{" "}
        <strong>Terminated</strong> after it exits but before its parent collects the exit status.
      </p>
      <Flow
        caption={<>The five-state model. Notice there is no arrow from Blocked straight to Running: when the event happens, the process becomes Ready and must wait its turn.</>}
        chart={`stateDiagram-v2
  [*] --> New: shell starts ./server
  New --> Ready: PCB built, admitted
  Ready --> Running: scheduler dispatches it
  Running --> Ready: timer interrupt (preempted)
  Running --> Blocked: sleep(1) or read() must wait
  Blocked --> Ready: timer or I/O done (interrupt)
  Running --> Terminated: return 0 / exit()
  Terminated --> [*]: parent calls wait()`}
      />
      <p>Follow server 88807 through its first loop, with 88808 alongside, on a machine with one free core:</p>
      <Stepper code="server-trace" after={<Code id="server-trace" file="server.c" code={SERVER} />}>
        <Step line={6} caption={<><b>New.</b> The shell created the process (with <code>fork</code> and <code>exec</code>: the <a href="#/os/fork-exec">next lesson</a>). The kernel is building 88807's PCB and address space.</>}>
          <Rows head={ST_HEAD} rows={[["88807", "New", "being created"], ["88808", "New", "being created"]]} hl={[1]} />
        </Step>
        <Step line={7} caption={<><b>Ready.</b> Both are complete and runnable. Only one can use the core.</>}>
          <Rows head={ST_HEAD} rows={[["88807", "Ready", "in the ready queue"], ["88808", "Ready", "in the ready queue"]]} hl={[1, 2]} />
        </Step>
        <Step line="8-10" caption={<><b>Running.</b> The scheduler picks 88807: it increments its own <code>requests</code> to 1 and prints (a <code>write</code> system call).</>}>
          <Rows head={ST_HEAD} rows={[["88807", "Running", "requests++ → 1, printf"], ["88808", "Ready", "waiting for the CPU"]]} hl={[1]} />
        </Step>
        <Step line={11} caption={<><b>Blocked.</b> <code>sleep(1)</code> is a system call: "wake me in 1 s". The kernel marks 88807 Blocked and switches to 88808, which runs its own line 8.</>}>
          <Rows head={ST_HEAD} rows={[["88807", "Blocked", "sleeping until t + 1 s"], ["88808", "Running", "requests++ → 1, printf"]]} hl={[1, 2]} />
        </Step>
        <Step line={11} caption={<>88808 also sleeps. Both are Blocked; the CPU runs other processes (or idles). This is why <code>ps</code> showed <code>S</code> for both.</>}>
          <Rows head={ST_HEAD} rows={[["88807", "Blocked", "sleeping"], ["88808", "Blocked", "sleeping"]]} />
        </Step>
        <Step line={11} caption={<>One second later the timer interrupt fires; the kernel sees 88807's sleep is over and moves it to <b>Ready</b>, not straight to Running.</>}>
          <Rows head={ST_HEAD} rows={[["88807", "Ready", "woken by the timer interrupt"], ["88808", "Blocked", "sleeping"]]} hl={[1]} />
        </Step>
        <Step line="7-9" caption={<>Dispatched again: <b>Running</b>, requests = 2. The same Running → Blocked → Ready cycle repeats each second.</>}>
          <Rows head={ST_HEAD} rows={[["88807", "Running", "requests++ → 2"], ["88808", "Ready", "woken too, waiting"]]} hl={[1]} />
        </Step>
        <Step line={13} caption={<><b>Terminated.</b> After 3 loops, <code>return 0</code> calls <code>exit</code>. The kernel frees its memory but keeps the PCB with exit status 0 until the shell calls <code>wait</code> (a "zombie", next lesson).</>}>
          <Rows head={ST_HEAD} rows={[["88807", "Terminated", "exit status 0 waiting for the shell"], ["88808", "Running", "its last loop"]]} hl={[1]} />
        </Step>
      </Stepper>

      <h2>Who moves processes between states: three schedulers and the dispatcher</h2>
      <p>
        Textbooks and GATE name three schedulers, by how often they run and which arrow of the state diagram they control:
      </p>
      <Table
        head={["Scheduler", "Moves a process", "Runs", "Example"]}
        rows={[
          ["Long-term (job) scheduler", "New → Ready: admits a job into memory, so it controls the degree of multiprogramming (how many processes are loaded) and the mix of CPU-bound and I/O-bound jobs", "rarely: seconds or minutes", "a college lab's job queue that lets only 10 programs run at once; your laptop simply admits every program you open"],
          ["Short-term (CPU) scheduler", "Ready → Running: picks the next process for a free core", "every few milliseconds, so it must be fast", "choosing whether Chrome or VS Code gets the core for the next few milliseconds"],
          ["Medium-term scheduler", "swaps a whole process out to disk (Suspended) and back in, to free memory", "when memory runs short", "your phone freezing a background app when memory runs low, and waking it when you switch back"],
        ]}
      />
      <p>
        The <strong>dispatcher</strong> is the code that carries out the short-term scheduler's choice: it performs the context
        switch, switches to user mode and jumps to the chosen process's saved instruction. The time this takes is the{" "}
        <strong>dispatch latency</strong>.
      </p>
      <Deep title="The seven-state model (with suspended states)">
      <Flow
        caption={<>The seven-state model: the five states plus the two "suspended" states the medium-term scheduler adds. Each arrow names who moves the process.</>}
        chart={`stateDiagram-v2
  state "Suspended Ready (on disk)" as SR
  state "Suspended Blocked (on disk)" as SB
  New --> Ready: long-term scheduler admits
  Ready --> Running: short-term scheduler + dispatcher
  Running --> Ready: timer interrupt
  Running --> Blocked: waits for I/O
  Blocked --> Ready: I/O done
  Ready --> SR: medium-term swaps out
  SR --> Ready: medium-term swaps in
  Blocked --> SB: medium-term swaps out
  SB --> SR: I/O done while swapped out`}
      />
      </Deep>

      <h2>Limited direct execution: why the timer matters</h2>
      <p>
        For speed, the kernel lets a process run <strong>directly</strong> on the CPU: no interpreter, no checking of each
        instruction. That raises two problems. A process might do something forbidden (solved by user mode: see priv.c in{" "}
        <a href="#/os/what-is-os">What an OS does</a>). And a process might simply never give the CPU back:{" "}
        <code>while (1) {"{}"}</code> makes no system calls, so the kernel never runs. The fix is the{" "}
        <strong>timer interrupt</strong>: at boot, before running anything, the kernel programs a hardware timer to interrupt
        every few milliseconds. Each tick interrupts the CPU and enters the kernel, which may then switch processes. OSTEP calls
        the whole scheme <strong>limited direct execution</strong>: direct for speed, limited by mode bits and the timer.
      </p>
      <Flow
        caption={<>The protocol between kernel, hardware and our two servers, from boot to the first switch.</>}
        chart={`sequenceDiagram
  participant K as Kernel
  participant H as CPU and timer
  participant A as server 88807
  participant B as server 88808
  K->>H: boot: install trap table, start timer
  K->>A: return-from-trap into A (user mode)
  A->>A: requests++ runs directly on the CPU
  H->>K: timer interrupt, save A's user regs
  K->>K: switch: A's regs into PCB A, load PCB B
  K->>B: return-from-trap into B
  B->>H: sleep(1) is a syscall trap
  H->>K: kernel mode, B becomes Blocked`}
      />
      <Callout kind="analogy" title="Cooperative vs preemptive">
        <p>
          Without a timer, the OS is a teacher who can speak only when a student pauses: a student who never pauses keeps the
          class forever (old Mac OS 9 and Windows 3.1 worked like this, called <em>cooperative</em> multitasking). The timer is a
          bell that rings every few milliseconds whether anyone pauses or not: <em>preemptive</em> multitasking.
        </p>
      </Callout>

      <h2>The context switch, step by step</h2>
      <p>
        One more piece first. Every process has <em>two</em> stacks: its ordinary user stack, and a small{" "}
        <strong>kernel stack</strong> (16 KB on Linux) that the kernel uses while it runs on that process's behalf, during a
        system call or an interrupt that arrives while the process is running. When A traps in, A's user registers are pushed
        onto A's kernel stack. A process that blocks inside the kernel (in <code>sleep</code> or <code>read</code>) leaves its
        half-finished kernel work on its own kernel stack. So switching processes means switching kernel stacks.
      </p>
      <p>
        A <strong>context switch</strong> stops one process and resumes another. The trick is that a process's whole "context" is
        just the CPU registers plus which <Later href="#/os/paging" lesson="Paging and the TLB">page tables (the process's address map)</Later> are active. Save them into the old PCB, load them from the new one, and the
        CPU continues the other program exactly where it left off.
      </p>
      <Stepper code="switch" after={<Code id="switch" file="kernel (simplified C)" lang="c" code={SWITCH} />}>
        <Step caption={<>A (88807) runs in user mode. Its registers live in the CPU: PC at line 9 of server.c, SP on A's stack.</>}>
          <CtxSvg s={0} />
        </Step>
        <Step line="1-4" caption={<><b>Timer interrupt.</b> The hardware switches to kernel mode, saves A's PC and status and jumps through the trap table; the entry code pushes A's other user registers onto A's kernel stack, then calls the timer handler.</>}>
          <CtxSvg s={1} />
        </Step>
        <Step line="5-9" caption={<>The handler marks A Ready (it isn't finished, just out of time) and asks the scheduling policy for the next process: B (88808).</>}>
          <CtxSvg s={2} />
        </Step>
        <Step line={10} caption={<><code>switch_context</code> first <b>saves</b> the kernel's current stack pointer and the handful of registers the kernel code itself was using into PCB A. A's <em>user</em> registers aren't copied here: they have been safe on A's kernel stack since step 2.</>}>
          <CtxSvg s={3} />
        </Step>
        <Step line="11-12" caption={<>Then it <b>loads</b> B's saved kernel stack pointer and registers from PCB B, and switches the <Later href="#/os/paging" lesson="Paging and the TLB">page tables</Later> to B's address space. From here the CPU is running "as B".</>}>
          <CtxSvg s={4} />
        </Step>
        <Step line="14-15" caption={<><b>Return-from-trap</b> pops B's user registers from B's kernel stack, switches to user mode and jumps to B's saved PC. B carries on as if nothing happened.</>}>
          <CtxSvg s={5} />
        </Step>
      </Stepper>

      <Deep title="Which registers, exactly? (ARM64 and x86-64)">
        <p>
          <code>switch_context</code> saves only the <em>callee-saved</em> registers: the ones a C function must hand back
          unchanged to its caller. On ARM64 those are x19–x29 plus the return address (LR, x30); on x86-64, rbx, rbp and
          r12–r15. The other registers don't need saving here, because the C calling convention already lets
          a call destroy them. The user-mode PC and status were saved by the hardware at the trap (ARM64: ELR_EL1 and
          SPSR_EL1), and the rest of the user registers by the kernel's entry code.
        </p>
      </Deep>

      <h2>What a context switch costs</h2>
      <p>
        <strong>Direct cost:</strong> entering the kernel, saving and loading registers, running the scheduler, switching page
        tables: around a microsecond. <strong>Indirect cost</strong>, usually bigger: B's data isn't in the CPU caches (A's is),
        so B runs slowly for a while; and the TLB (the cache of address translations) may need refilling. Measure it with two
        processes passing one byte back and forth through pipes, so every round forces two switches.
      </p>
      <p>
        The program uses two calls you will meet properly soon. <code>pipe(fds)</code> creates a one-way channel inside the
        kernel: bytes written into <code>fds[1]</code> come out of <code>fds[0]</code>, and a <code>read</code> on an empty pipe
        blocks. <code>fork()</code> starts a second process running the same program (the{" "}
        <a href="#/os/fork-exec">next lesson</a>); it returns 0 in that new copy, which here just echoes every byte back:
      </p>
      <Code id="pingpong" file="pingpong.c" code={PINGPONG} output={`one getppid() syscall:  0.076 us
one ping-pong round:    3.451 us (2 switches + 4 syscalls)`} note="Real run on an Apple M4; other runs gave 3.3 to 7.6 µs per round, and your machine will give different numbers. The fflush before fork matters: without it, piping the output (./pingpong | cat) printed the getppid line twice, because the child inherited it unprinted (the fork-exec lesson explains why). The two processes may sit on different cores, so this measures wake-up latency, not a pure switch. On Linux, pin both to one core with taskset -c 0 ./pingpong for the classic OSTEP measurement." />
      <Callout kind="modern" title="Why servers fight context switches">
        <p>
          A few microseconds sounds small, but a server handling 100,000 requests a second with a thread switch per request
          spends a big slice of every second switching and refilling caches. That is the reason behind event loops (Node.js,
          Netty), thread pools sized to the number of cores, and Java's virtual threads, which switch in user space without the
          kernel. You'll measure this yourself in OS-7.
        </p>
      </Callout>

      <h2>Process vs thread</h2>
      <p>
        A <strong>thread</strong> is a second line of execution <em>inside</em> the same process. Threads share the address space
        (code, globals, heap) and open files, so they can work on the same data; each thread has its own stack, registers and
        program counter, so each can be at a different line. The JVM running your backend is one process with dozens of threads
        (main, GC, JIT, your request threads).
      </p>
      <Figure caption={<>Shared vs private. On Linux each thread is a separate schedulable task with its own task_struct; they just point at the same memory map and file table.</>}>
        <ThreadSvg />
      </Figure>
      <Table
        head={["", "Two processes (./server twice, or fork)", "Two threads (pthread_create, new Thread)"]}
        rows={[
          ["Code, globals, heap", "separate copies", "shared"],
          ["Open files", "separate tables (fork copies the table)", "shared"],
          ["Stack, registers, PC", "separate", "separate"],
          ["Create / switch cost", "higher: new address space, page tables", "lower: same address space, no page-table switch"],
          ["A crash (bad pointer)", "kills only that process", "kills the whole process, all threads"],
          ["Talk to each other", "pipes, sockets, shared memory (IPC)", "just read and write shared variables (with locks!)"],
        ]}
      />

      <h3>User-level vs kernel-level threads</h3>
      <p>
        Who manages a thread? A <strong>kernel-level thread</strong> is known to the kernel: it has its own kernel record, the
        scheduler runs it, two of them can run on two cores at once, and if one blocks in a system call the others carry on.
        Creating or switching one goes through the kernel. A <strong>user-level thread</strong> is managed by a library inside the
        process, and the kernel only sees the thread underneath. Switching between user threads is a few register saves in user
        space, far cheaper, but if one makes a blocking system call, the kernel thread underneath blocks and every user thread on
        it stops too. How user threads map onto kernel threads gives three models:
      </p>
      <Table
        head={["Model", "User : kernel threads", "A blocking call…", "Uses many cores?", "Examples"]}
        rows={[
          ["Many-to-one (M:1)", "all on one kernel thread", "blocks every thread", "✗", "Java 1.1 \"green threads\", early thread libraries"],
          ["One-to-one (1:1)", "each user thread is a kernel thread", "blocks only that thread", "✓", "Linux pthreads, Java platform threads (new Thread()), Windows threads"],
          ["Many-to-many (M:N)", "many user threads on a few kernel threads", "the runtime parks that thread and runs another", "✓", "Go goroutines, Java 21 virtual threads, Erlang processes"],
        ]}
      />
      <Flow
        caption={<>The three models side by side: U = a user-level thread, K = a kernel thread.</>}
        chart={`flowchart TB
  subgraph M1["Many-to-one"]
    a1["U"] --> k1["K"]
    a2["U"] --> k1
    a3["U"] --> k1
  end
  subgraph O1["One-to-one"]
    b1["U"] --> j1["K"]
    b2["U"] --> j2["K"]
    b3["U"] --> j3["K"]
  end
  subgraph MN["Many-to-many"]
    c1["U"] --> m1["K"]
    c2["U"] --> m1
    c3["U"] --> m2["K"]
    c4["U"] --> m2
  end`}
      />
      <Deep title="Java virtual threads as an M:N model">
        <Flow
          caption={<>Java 21 virtual threads are M:N. Thousands of virtual threads take turns on a few <em>carrier</em> threads, which are ordinary kernel threads (one per core by default). When a virtual thread blocks on I/O, the JDK unmounts it and the carrier picks up another, so the kernel thread never sits idle waiting.</>}
          chart={`flowchart LR
    V1["virtual thread 1<br/>blocked on a socket read"] -. "unmounted" .-> P["parked in the heap"]
    V2["virtual thread 2"] --> C1["carrier thread 1<br/>(a kernel thread)"]
    V3["virtual thread 3"] --> C2["carrier thread 2<br/>(a kernel thread)"]
    V4["virtual thread 4<br/>waiting for a carrier"] -.-> C1
    C1 --> K1["core 0"]
    C2 --> K2["core 1"]`}
        />
      </Deep>

      <h2>How processes talk: IPC</h2>
      <p>
        Separate address spaces mean our two servers can't share a variable. When processes need to cooperate they use{" "}
        <strong>inter-process communication (IPC)</strong>, and every form of it goes through the kernel, because only the kernel
        can reach into both address spaces. The ping-pong program above already used one: a pipe.
      </p>
      <Table
        head={["Mechanism", "Real use"]}
        rows={[
          ["Pipe", <>the shell's <code>ls | wc -l</code>; pingpong.c</>],
          ["Named pipe (FIFO)", "simple local producer/consumer scripts"],
          ["Socket", <>psql talks to PostgreSQL through <code>/var/run/postgresql/.s.PGSQL.5432</code>; every web request</>],
          ["Shared memory", "PostgreSQL backends (one process per connection) share the buffer cache this way"],
          ["Message queue", "embedded and real-time systems"],
          ["Signal", <><code>kill -TERM</code>, Ctrl-C, SIGCHLD when a child exits</>],
        ]}
      />
      <Deep title="How each IPC mechanism works">
        <Table
          head={["Mechanism", "How it works"]}
          rows={[
            ["Pipe", "a one-way byte stream inside the kernel; made before fork so parent and child both hold its ends"],
            ["Named pipe (FIFO)", "a pipe with a name in the file system, so unrelated processes can open it"],
            ["Socket", "a two-way stream or datagrams; Unix-domain sockets stay on one machine, TCP goes across the network"],
            ["Shared memory", <>the same physical pages mapped into both address spaces: no copying, so the fastest, but needs{" "}
              <Later href="#/os/threads-locks" lesson="Threads, races and locks">locks or semaphores (for now: a way to let only one process touch the data at a time)</Later></>],
            ["Message queue", "a kernel-held queue of separate messages (POSIX mq_open)"],
            ["Signal", "a tiny notification: just a number, no data"],
          ]}
        />
      </Deep>

      <h2>Concurrency, parallelism and the "multi-" words</h2>
      <p>
        Exam papers use several words that sound alike. All are about running more than one thing, but they answer different
        questions: do tasks <em>take turns</em> or run <em>at the same instant</em>, and <em>when</em> does the OS switch?
      </p>
      <Table
        head={["Term", "Plain meaning", "Needs"]}
        rows={[
          ["Concurrency", "several tasks are in progress at once, taking turns", "one core is enough"],
          ["Parallelism", "several tasks execute at the same instant", "two or more cores"],
          ["Multiprogramming", "keep several programs in memory; when one blocks on I/O, run another", "one CPU, enough memory"],
          ["Multitasking (time-sharing)", "multiprogramming plus a timer: also switch every few ms, even if nobody waits", "a timer interrupt"],
          ["Multiprocessing", "a machine with two or more cores, so programs truly run in parallel", "several cores"],
          ["Multithreading", "one program split into threads the OS schedules separately", "threads (above)"],
        ]}
      />
      <Compare>
        <Side title="One core: concurrent (multitasking)">
          <Gantt title="core 0 (time in ms)" slots={[{ label: "A", from: 0, to: 4 }, { label: "B", from: 4, to: 8 }, { label: "A", from: 8, to: 12 }, { label: "B", from: 12, to: 16 }]} note="Timer ticks every 4 ms; A and B alternate, each at half speed." />
        </Side>
        <Side title="Two cores: parallel (multiprocessing)">
          <Gantt title="core 0" slots={[{ label: "A", from: 0, to: 16 }]} />
          <Gantt title="core 1" slots={[{ label: "B", from: 0, to: 16 }]} note="Both run all the time: twice the work done." />
        </Side>
      </Compare>
      <p>A modern laptop does all of these at once: it is a multiprocessor, each core multitasks, and every program can be multithreaded.</p>

      <h2>Predict the output</h2>
      <Trap n={1} title="Same address, same variable?" tag="address space" q={<>Suppose both servers happened to print the same <code>&amp;requests</code> (Linux does this when ASLR is off). Does 88807's <code>requests++</code> change 88808's counter?</>}>
        <p>
          No. Addresses inside a process are <em>virtual</em>: each process has its own page table that maps the same virtual
          address to a different physical page in RAM. In the next lesson <code>fork</code> gives two copies of one variable with
          different values, and in <a href="#/os/address-spaces">Address spaces</a> (OS-4) parent and child print the same
          address with different values.
        </p>
      </Trap>
      <Trap n={2} title="The disk is done" tag="states" q={<>A process is Blocked on a disk read. The read finishes. What is its state now?</>}>
        <p>
          <strong>Ready</strong>, not Running. The interrupt makes it runnable; the scheduler decides when it actually runs. "Blocked
          → Running" is a classic wrong answer in exams.
        </p>
      </Trap>
      <Trap n={3} title="Two infinite loops, one core, no timer" tag="LDE" q={<>A cooperative OS (no timer interrupt) starts process A, <code>while (1) {"{}"}</code>, then process B. What happens?</>}>
        <p>
          B never runs. A makes no system calls, so the kernel never gets control back; the only cure is a reboot. With a timer
          interrupt they would alternate, as in the one-core Gantt chart above.
        </p>
      </Trap>
      <Trap n={4} title="process-run.py, I/O first or last" tag="OSTEP sim" q={<>OSTEP's <code>process-run.py</code> runs <code>-l 4:100,1:0 -S SWITCH_ON_IO</code> (process 0: 4 CPU instructions; process 1: one I/O that takes 5 ticks). How many ticks in total? And with the order swapped, <code>-l 1:0,4:100</code>?</>}>
        <Rows
          title="-l 4:100,1:0  (11 ticks)"
          head={["time", "PID 0", "PID 1", "CPU", "IOs"]}
          rows={[
            ["1–4", "RUN:cpu", "READY", "1", ""],
            ["5", "DONE", "RUN:io", "1", ""],
            ["6–10", "DONE", "BLOCKED", "", "1"],
            ["11", "DONE", "RUN:io_done", "1", ""],
          ]}
          note="CPU busy 6 of 11 ticks (54.55%): the CPU sits idle while the I/O runs, because nothing else is left."
        />
        <Rows
          title="-l 1:0,4:100  (7 ticks)"
          head={["time", "PID 0", "PID 1", "CPU", "IOs"]}
          rows={[
            ["1", "RUN:io", "READY", "1", ""],
            ["2–5", "BLOCKED", "RUN:cpu", "1", "1"],
            ["6", "BLOCKED", "DONE", "", "1"],
            ["7", "RUN:io_done", "DONE", "1", ""],
          ]}
          note="Starting the I/O first lets the CPU work during it (85.71% busy). Worked out by hand: check with -c. Current versions of the simulator end an I/O with an io_done step; if yours has no io_done rows, subtract one tick."
        />
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is the difference between a program, a process and a thread?">
        <p>
          <strong>Definition:</strong> a program is a file; a process is a running instance of it with its own address space and
          resources; a thread is one flow of execution inside a process. <strong>Mechanism:</strong> the kernel gives each process a
          PCB, page tables and a file table; threads of one process share those and each has only its own stack, registers and
          state. <strong>Trade-off:</strong> processes isolate (a crash stays contained) but cost more to create and switch and need
          IPC to talk; threads are cheap and share memory directly but need locks, and one bad pointer kills them all.{" "}
          <strong>Real system:</strong> Chrome runs each site in its own process for isolation; a JVM serves requests from many
          threads in one process.
        </p>
      </QA>
      <QA level="basic" q="What is a PCB and what does it contain?">
        <p>
          <strong>Definition:</strong> the kernel's per-process record. <strong>Mechanism:</strong> it holds PID and parent, state,
          saved registers (filled at each context switch), the memory map (page tables), the open-file table, scheduling data
          (priority, CPU time), signal state, and the exit status after death. <strong>Trade-off:</strong> everything needed to stop
          and later resume a process must be in it, so it is large (Linux's task_struct is several KB). <strong>Real system:</strong>{" "}
          <code>ps -o pid,ppid,stat</code> reads fields of it; on Linux, <code>/proc/&lt;pid&gt;/status</code> shows many more.
        </p>
      </QA>
      <QA level="mid" q="Walk me through a context switch. What does it cost?">
        <p>
          <strong>Definition:</strong> saving the running process's CPU state and restoring another's. <strong>Mechanism:</strong> a
          timer interrupt (or a blocking system call) enters the kernel; the user registers land on the process's kernel stack (PC and status saved by hardware, the rest by entry code); the
          scheduler picks the next process; switch code saves the kernel registers into the old PCB, loads the new PCB's, switches
          page tables, and return-from-trap resumes the new process in user mode. <strong>Trade-off:</strong> the direct cost is
          about a microsecond, but cold caches and TLB refills afterwards often cost more; switching between threads of one process
          is cheaper (no page-table switch). <strong>Real system:</strong> our pipe ping-pong measured 3–8 µs per round trip on our
          test laptop, against 0.08 µs for a plain system call (numbers differ by machine).
        </p>
      </QA>
      <QA level="mid" q="Why does the OS need a timer interrupt?">
        <p>
          <strong>Definition:</strong> a periodic hardware interrupt that forces the CPU into the kernel. <strong>Mechanism:</strong>{" "}
          processes run directly on the CPU; without the timer, a process that never makes a system call would keep the CPU
          forever. With it, the kernel regains control every tick and can preempt. <strong>Trade-off:</strong> a shorter tick means
          fairer, more responsive sharing but more interrupt overhead. <strong>Real system:</strong> Linux ticks 100–1000 times a
          second (CONFIG_HZ) and stops ticking on idle cores to save power.
        </p>
      </QA>
      <QA level="mid" q="What IPC mechanisms do you know, and when would you pick each?">
        <p>
          <strong>Definition:</strong> ways for processes with separate address spaces to exchange data or events: pipes, FIFOs,
          sockets, shared memory, message queues, signals. <strong>Mechanism:</strong> pipes, sockets and queues copy data through
          kernel buffers (two copies per message); shared memory maps the same pages into both processes, so data is never copied
          but access must be synchronised; signals carry only a number. <strong>Trade-off:</strong> copying channels are simple and
          safe, shared memory is fastest but brings race conditions; sockets are the only ones that also work across machines.{" "}
          <strong>Real system:</strong> PostgreSQL uses all three kinds: a socket per client connection, shared memory for its buffer
          cache, and signals to tell backends to cancel or shut down.
        </p>
      </QA>
      <QA level="basic" q="Long-term vs short-term vs medium-term scheduler? What is the dispatcher?">
        <p>
          <strong>Definition:</strong> the long-term scheduler admits new jobs into memory, the short-term (CPU) scheduler picks
          which ready process runs next, the medium-term scheduler swaps whole processes out to disk and back; the dispatcher
          performs the actual switch. <strong>Mechanism:</strong> long-term controls the degree of multiprogramming and the CPU/I-O
          mix; short-term runs every few ms on timer ticks and blocks; medium-term suspends processes when memory is short; the
          dispatcher does the context switch, mode switch and jump (its time is the dispatch latency). <strong>Trade-off:</strong>{" "}
          admitting too many processes causes thrashing, too few leaves the CPU idle; swapping frees memory at the cost of slow disk
          I/O. <strong>Real system:</strong> Linux really has only the short-term scheduler (EEVDF) plus page-level swapping; admission
          control lives in batch systems and the Kubernetes scheduler.
        </p>
      </QA>
      <QA level="mid" q="User-level vs kernel-level threads? Which model do Java virtual threads use?">
        <p>
          <strong>Definition:</strong> kernel-level threads are scheduled by the kernel; user-level threads are scheduled by a library
          or runtime inside the process. <strong>Mechanism:</strong> mappings are M:1 (all user threads on one kernel thread), 1:1, and
          M:N (many user threads multiplexed on a pool of kernel threads). <strong>Trade-off:</strong> user-level switching is much
          cheaper and you can have millions of threads, but a blocking system call or a long CPU loop can stall the kernel thread
          underneath; 1:1 is simple and truly parallel but each thread costs a kernel record and a big stack.{" "}
          <strong>Real system:</strong> Java platform threads are 1:1; Java 21 virtual threads are M:N on carrier threads, and the JDK
          rewrote its blocking I/O to unmount the virtual thread instead of blocking the carrier (until JDK 24, a{" "}
          <code>synchronized</code> block could still "pin" it to its carrier).
        </p>
      </QA>
      <QA level="basic" q="Concurrency vs parallelism?">
        <p>
          <strong>Definition:</strong> concurrency is several tasks in progress, interleaved; parallelism is several tasks
          executing at the same instant. <strong>Mechanism:</strong> one core gives concurrency by time-slicing with the timer;
          parallelism needs multiple cores. <strong>Trade-off:</strong> concurrency helps even on one core when tasks wait for I/O;
          parallelism speeds up CPU-bound work but brings true data races. <strong>Real system:</strong> Node.js is concurrent on
          one thread; a parallel Java stream splits work across all cores.
        </p>
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Trace the states"
        solution={
          <Rows
            head={["event", "state after it"]}
            rows={[
              ["the shell starts ./report", "New, then Ready once its PCB is built"],
              ["the scheduler picks it", "Running"],
              ["it calls read() on a file not in RAM", "Blocked"],
              ["the disk interrupt: data is ready", "Ready (not Running)"],
              ["the scheduler picks it again", "Running"],
              ["the timer interrupt: its time slice is over", "Ready"],
              ["picked again; it calls exit(0)", "Running, then Terminated (zombie) until the parent waits"],
            ]}
          />
        }
      >
        <p>
          A process <code>./report</code> is started, runs, reads a file that isn't in RAM, gets the data, is preempted by the
          timer once, runs again and exits. Write each state it passes through, and what moved it there.
        </p>
      </Exercise>
      <Exercise
        title="Work it out: why multiprogramming helps"
        hint={<>Draw both timelines. While A waits for I/O, is anything else allowed to use the CPU?</>}
        solution={
          <>
            <Gantt title="one at a time (no multiprogramming)" slots={[{ label: "A", from: 0, to: 2 }, { label: "idle", from: 2, to: 6 }, { label: "A", from: 6, to: 8 }, { label: "B", from: 8, to: 12 }]} />
            <Gantt title="multiprogramming" slots={[{ label: "A", from: 0, to: 2 }, { label: "B", from: 2, to: 6 }, { label: "A", from: 6, to: 8 }]} />
            <p>
              One at a time: 12 ms in total, CPU busy 8 of 12 = 66.7%. Multiprogramming: B runs during A's I/O, so everything is
              done at 8 ms with the CPU busy 8 of 8 = 100%.
            </p>
          </>
        }
      >
        <p>
          One core. Job A needs CPU 2 ms, then disk I/O 4 ms, then CPU 2 ms. Job B needs CPU 4 ms. Both are ready at t = 0, A
          first. Find the total time and CPU utilisation if jobs run one after another, and with multiprogramming.
        </p>
      </Exercise>
      <Exercise
        title="Try it: two copies, one parent"
        hint={<>In your shell, <code>echo $$</code> prints the shell's own PID.</>}
        solution={
          <p>
            Both copies print the same parent PID, and it equals <code>echo $$</code>: the shell started both. <code>ps</code>{" "}
            shows <code>S</code> (sleeping, i.e. Blocked) for both while they wait in <code>sleep(30)</code>, because they use no
            CPU while sleeping. Their PIDs differ.
          </p>
        }
      >
        <p>
          Write a C program that prints <code>getpid()</code> and <code>getppid()</code>, then calls <code>sleep(30)</code>. Start
          it twice with <code>./who &amp; ./who &amp;</code> and run <code>ps -o pid,ppid,stat,comm</code>. What do the parent PIDs
          have in common, and what state are the two processes in?
        </p>
      </Exercise>

      <Callout kind="do" title="Optional extras">
        <p>
          Read OSTEP chapter 4 (The Abstraction: The Process) and chapter 6 (Limited Direct Execution). Watch Mythili's lecture 2 (the process
          abstraction), lecture 4 (execution mechanisms: limited direct execution and context switches) and lecture 6
          (inter-process communication); in Hindi, Gate Smashers L-1.5 and L-1.11, plus L-1.12 for user vs kernel threads. In <code>ostep-homework/cpu-intro</code>, answer questions 1–8 of <code>process-run.py</code> on paper first
          (include <code>-l 4:100,1:0 -S SWITCH_ON_IO</code>, then try <code>-S SWITCH_ON_END</code> and <code>-I IO_RUN_IMMEDIATE</code>), then
          check with <code>-c -p</code>. Run <code>pingpong.c</code> in the lab, then again pinned to one core with{" "}
          <code>taskset -c 0 ./pingpong</code>.
        </p>
      </Callout>

      <Recap
        items={[
          <>A process = a running program: address space + CPU state + open files + bookkeeping, recorded in its PCB.</>,
          <>States: New, Ready, Running, Blocked, Terminated. Blocked goes to Ready, never straight to Running.</>,
          <>Limited direct execution: run user code directly, limited by user mode and the timer interrupt.</>,
          <>Context switch: timer → save A's registers in PCB A → load PCB B → return-from-trap into B. ~µs direct cost plus cache and TLB misses.</>,
          <>Threads share code, heap and files; each has its own stack and registers. Platform threads are 1:1 kernel threads; virtual threads are M:N.</>,
          <>Processes talk only through the kernel: pipes, sockets, shared memory, message queues, signals.</>,
          <>Concurrency is interleaving; parallelism is simultaneous execution on several cores.</>,
          <>Multiprogramming switches on I/O; multitasking also switches on the timer; multiprocessing means several CPUs.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can draw the five-state diagram and trace a process doing <code>sleep</code> or a disk read through it.</>,
          <>You can list at least six things in a PCB.</>,
          <>You can explain a context switch step by step, saying what the hardware saves and what the kernel saves.</>,
          <>You can say what threads of one process share and what each owns, and name the M:1, 1:1 and M:N models with an example each.</>,
          <>You can name the long-, short- and medium-term schedulers and say what the dispatcher does.</>,
          <>You predicted both <code>process-run.py</code> traces in the trap card (11 and 7 ticks) before opening it. Checking with <code>-c</code> in the simulator is optional.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 2: fork, exec, wait and the shell                            */
/* ------------------------------------------------------------------ */

const FORK1 = String.raw`#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

int requests = 100;

int main(void) {
    printf("before fork: pid %d\n", getpid());
    pid_t rc = fork();                       // one call...
    if (rc < 0) {                            // ...fork failed (too many processes)
        perror("fork");
        return 1;
    } else if (rc == 0) {                    // ...returns 0 in the child
        requests++;
        printf("child:  pid %d, parent %d, rc %d, requests %d\n", getpid(), getppid(), rc, requests);
    } else {                                 // ...returns the child's pid in the parent
        wait(NULL);                          // let the child finish first
        printf("parent: pid %d, child  %d, rc %d, requests %d\n", getpid(), rc, rc, requests);
    }
    return 0;
}`;

const EXEC1 = String.raw`#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    pid_t rc = fork();
    if (rc == 0) {
        char *args[] = {"wc", "-l", "server.c", NULL};
        execvp(args[0], args);              // replace this process's program with wc
        printf("this line never prints\n"); // only reached if exec FAILED
        return 1;
    }
    int status;
    waitpid(rc, &status, 0);                // block until that child exits
    printf("child %d exited with status %d\n", rc, WEXITSTATUS(status));
    return 0;
}`;

const ZOMBIE = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    pid_t rc = fork();
    if (rc == 0) {
        printf("child %d: exiting now\n", getpid());
        exit(7);                        // child is dead, but nobody has collected it
    }
    sleep(1);                           // parent is busy and does NOT call wait yet
    char cmd[64];
    snprintf(cmd, sizeof cmd, "ps -o pid,ppid,stat,comm -p %d", rc);
    system(cmd);                        // look at the child: state Z = zombie
    int status;
    waitpid(rc, &status, 0);            // reap it: the zombie disappears
    printf("parent: reaped %d, exit code %d\n", rc, WEXITSTATUS(status));
    system(cmd);
    return 0;
}`;

const ORPHAN = String.raw`#include <stdio.h>
#include <unistd.h>

int main(void) {
    pid_t rc = fork();
    if (rc == 0) {
        printf("child %d: my parent is %d\n", getpid(), getppid());
        sleep(2);                       // parent exits while we sleep
        printf("child %d: my parent is now %d\n", getpid(), getppid());
        return 0;
    }
    sleep(1);
    printf("parent %d: exiting without waiting\n", getpid());
    return 0;                           // child becomes an orphan
}`;

const MYSH = String.raw`#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    char line[1024];
    while (1) {
        while (waitpid(-1, NULL, WNOHANG) > 0) {}   // reap finished background jobs
        printf("mysh> ");
        fflush(stdout);
        if (!fgets(line, sizeof line, stdin)) break; // Ctrl-D: quit

        char *argv[64];                              // split "ls -l" -> {"ls","-l",NULL}
        int argc = 0;
        for (char *t = strtok(line, " \t\n"); t && argc < 63; t = strtok(NULL, " \t\n"))
            argv[argc++] = t;
        argv[argc] = NULL;
        if (argc == 0) continue;

        int background = strcmp(argv[argc - 1], "&") == 0;
        if (background) argv[--argc] = NULL;         // drop the "&"
        if (strcmp(argv[0], "cd") == 0) {            // built-in: must run in the shell itself
            if (argc > 1 && chdir(argv[1]) != 0) perror("cd");
            continue;
        }

        pid_t pid = fork();
        if (pid == 0) {                              // child: become the command
            execvp(argv[0], argv);
            perror(argv[0]);                         // only if exec failed
            _exit(127);
        }
        if (background)
            printf("[bg] %d\n", pid);                // don't wait: prompt comes back now
        else
            waitpid(pid, NULL, 0);                   // foreground: wait for this child
    }
    printf("\n");
    return 0;
}`;

const MYSH_OUT = `mysh> ls -l /etc/hosts
-rw-r--r--  1 root  wheel  213 Sep 24 12:40 /etc/hosts
mysh> sleep 5 &
[bg] 90247
mysh> echo the prompt came back at once
the prompt came back at once
mysh> nosuchcmd
nosuchcmd: No such file or directory
mysh> ^D`;

const FDSHARE = String.raw`#include <fcntl.h>
#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    int fd = open("log.txt", O_WRONLY | O_CREAT | O_TRUNC, 0644);
    write(fd, "mysh started\n", 13);
    if (fork() == 0) {
        write(fd, "child writes\n", 13);    // same open file, same offset
        return 0;
    }
    wait(NULL);
    write(fd, "parent writes\n", 14);       // continues AFTER the child's line
    close(fd);
    return 0;
}`;

const FAN = String.raw`#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    for (int i = 1; i <= 3; i++) {
        if (fork() == 0) {                 // child i
            printf("child %d: pid %d\n", i, getpid());
            return 0;                      // stop here, or it would fork too
        }
    }
    while (wait(NULL) > 0) { }             // reap all three
    printf("parent %d: all done\n", getpid());
    return 0;
}`;

const RUN = String.raw`#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

int run(char *argv[]) {
    pid_t pid = fork();
    if (pid < 0) return -1;
    if (pid == 0) {
        execvp(argv[0], argv);
        _exit(127);                        // exec failed
    }
    int status;
    waitpid(pid, &status, 0);
    return WEXITSTATUS(status);
}

int main(void) {
    char *ok[]  = {"true", NULL};
    char *bad[] = {"false", NULL};
    char *no[]  = {"nosuchcmd", NULL};
    printf("true -> %d, false -> %d, nosuchcmd -> %d\n", run(ok), run(bad), run(no));
    return 0;
}`;

const STRACE = `execve("./mysh", ["./mysh"], 0xffffe1c3a9d8 /* 24 vars */) = 0
wait4(-1, NULL, WNOHANG, NULL)          = -1 ECHILD (No child processes)
mysh> ls -l /etc/hosts
[pid  5121] clone(child_stack=NULL, flags=CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|SIGCHLD, child_tidptr=0xffff9c6ff0f0) = 5122
strace: Process 5122 attached
[pid  5121] wait4(5122,  <unfinished ...>
[pid  5122] execve("/usr/local/sbin/ls", ["ls", "-l", "/etc/hosts"], 0xffffe1c3a9d8 /* 24 vars */) = -1 ENOENT (No such file or directory)
[pid  5122] execve("/usr/local/bin/ls", ["ls", "-l", "/etc/hosts"], 0xffffe1c3a9d8 /* 24 vars */) = -1 ENOENT (No such file or directory)
[pid  5122] execve("/usr/sbin/ls", ["ls", "-l", "/etc/hosts"], 0xffffe1c3a9d8 /* 24 vars */) = -1 ENOENT (No such file or directory)
[pid  5122] execve("/usr/bin/ls", ["ls", "-l", "/etc/hosts"], 0xffffe1c3a9d8 /* 24 vars */) = 0
-rw-r--r-- 1 root root 221 Mar 10 09:12 /etc/hosts
[pid  5122] +++ exited with 0 +++
<... wait4 resumed>NULL, 0, NULL)       = 5122
--- SIGCHLD {si_signo=SIGCHLD, si_code=CLD_EXITED, si_pid=5122, si_uid=1000, si_status=0, si_utime=0, si_stime=0} ---
wait4(-1, NULL, WNOHANG, NULL)          = -1 ECHILD (No child processes)
mysh> `;

// Parent and child around fork(). s = stepper step.
function ForkSvg({ s }: { s: number }) {
  const child = s >= 1;
  return (
    <Svg w={680} h={210} label="Parent and child processes around fork">
      <Box
        x={20}
        y={16}
        w={300}
        h={150}
        tone={s === 3 ? "plain" : "blue"}
        label="PARENT · pid 89430"
        title={s === 0 ? "line 8: printing" : s <= 2 ? "returning from fork" : s === 3 ? "blocked in wait()" : "line 18: printing"}
        sub={[`rc = ${s >= 2 ? "89431" : "—"}`, "requests = 100", s === 3 ? "state: Blocked" : "state: Running"]}
      />
      {child && (
        <Box
          x={360}
          y={16}
          w={300}
          h={150}
          tone={s === 4 ? "red" : "green"}
          dashed={s === 4}
          label="CHILD · pid 89431 · parent 89430"
          title={s === 1 ? "exact copy, Ready" : s === 2 ? "returning from fork" : s === 3 ? "line 14–15: requests++" : "exited (zombie until reaped)"}
          sub={[`rc = ${s >= 2 ? "0" : "—"}`, `requests = ${s >= 3 ? "101" : "100"}`, s === 4 ? "exit status 0" : s === 1 ? "state: Ready" : "state: Running"]}
        />
      )}
      {s === 1 && <Arrow from={[320, 90]} to={[358, 90]} tone="accent" head="accent" label="copy" labelAt={[339, 82]} />}
      {s === 4 && <Arrow from={[358, 120]} to={[322, 120]} tone="green" head="green" label="wait returns" labelAt={[340, 112]} />}
      <T x={340} y={196} kind="s">
        {s === 0 ? "one process so far" : s === 1 ? "kernel copied the PCB, address space (copy-on-write) and file table" : s === 2 ? "same code, same line, different return value" : s === 3 ? "the child changes ITS copy; the parent's stays 100" : "child gone; parent prints its own, unchanged requests"}
      </T>
    </Svg>
  );
}

// Copy-on-write: page tables and physical frames. s = 0 before fork, 1 after fork, 2 after child's write.
function CowSvg({ s }: { s: number }) {
  return (
    <Svg w={680} h={260} label="Copy-on-write: parent and child share frames until one writes">
      <Box x={20} y={14} w={240} h={84} tone="blue" label="PARENT PAGE TABLE" sub={[`code → F1 (read-only)`, `data → F2 ${s >= 1 ? "(read-only)" : "(writable)"}`]} />
      {s >= 1 && <Box x={420} y={14} w={240} h={84} tone="green" label="CHILD PAGE TABLE" sub={["code → F1 (read-only)", s === 2 ? "data → F3 (writable)" : "data → F2 (read-only)"]} />}
      <Box x={60} y={176} w={150} h={64} tone="plain" label="FRAME F1" title="code" sub={["never copied"]} />
      <Box x={260} y={176} w={150} h={64} tone={s === 1 ? "amber" : "plain"} label="FRAME F2" title="requests = 100" sub={[s >= 1 ? "shared, read-only" : "parent's"]} />
      {s === 2 && <Box x={460} y={176} w={150} h={64} tone="accent" label="FRAME F3 (new)" title="requests = 101" sub={["child's own copy"]} />}
      <Arrow from={[100, 98]} to={[130, 174]} />
      <Arrow from={[180, 98]} to={[320, 174]} />
      {s >= 1 && <Arrow from={[480, 98]} to={[150, 174]} dashed />}
      {s === 1 && <Arrow from={[560, 98]} to={[350, 174]} dashed tone="accent" head="accent" />}
      {s === 2 && <Arrow from={[560, 98]} to={[535, 174]} tone="accent" head="accent" label="after the page fault" labelAt={[600, 140]} />}
      <T x={340} y={124} kind="lab">PHYSICAL RAM ↓</T>
    </Svg>
  );
}

function ForkExecBody() {
  return (
    <>
      <Scenario
        title="Building mysh, a shell in 41 lines"
        cast={[
          ["mysh", "the parent: prints a prompt, reads a line, forks a child, waits (or not)"],
          ["child", "a copy of mysh that turns itself into the command with exec"],
          ["ls -l /etc/hosts", "a foreground job: the shell waits for it before the next prompt"],
          ["sleep 5 &", "a background job: the prompt comes back at once; the shell collects it later"],
          ["89430 → 89431", "the real parent and child PIDs from the first fork run"],
        ]}
      >
        <p>
          Every command you type in a terminal is started with three system calls: <code>fork</code> makes a copy of the shell,{" "}
          <code>exec</code> turns the copy into the command, and <code>wait</code> lets the shell sleep until it finishes. You will
          learn each call on its own, build a working shell from them, and then drill the ten fork puzzles interviews love.
        </p>
      </Scenario>

      <h2>fork(): one call, two returns</h2>
      <p>
        <code>fork()</code> creates a new process, the <strong>child</strong>, that is an almost exact copy of the caller, the{" "}
        <strong>parent</strong>: same code, same variables, same open files, even the same position in the program. Both then
        return from the same <code>fork()</code> call. The only difference is the return value: <strong>0 in the child</strong>,
        and <strong>the child's PID in the parent</strong> (or -1 if the fork failed). That's how each copy knows which one it is.
      </p>
      <Stepper code="fork1" after={<Code id="fork1" file="fork1.c" code={FORK1} output={`before fork: pid 89430
child:  pid 89431, parent 89430, rc 0, requests 101
parent: pid 89430, child  89431, rc 89431, requests 100`} note="Real run on macOS in a terminal. Your PIDs will differ." />}>
        <Step line={8} caption={<>One process, 89430, prints its PID. <code>requests</code> is 100.</>}>
          <ForkSvg s={0} />
        </Step>
        <Step line={9} caption={<><b>fork()</b> traps into the kernel, which makes process 89431: a new PCB, a copy of the address space (shared copy-on-write, below) and a copy of the file-descriptor table. The child is Ready.</>}>
          <ForkSvg s={1} />
        </Step>
        <Step line="9-10" caption={<>Both return from <code>fork()</code>. The parent's <code>rc</code> is 89431; the child's is 0. From here they run independently.</>}>
          <ForkSvg s={2} />
        </Step>
        <Step line="13-17" caption={<>The parent calls <code>wait(NULL)</code> and blocks. The child takes the <code>rc == 0</code> branch, increments <em>its own</em> requests to 101 and prints.</>}>
          <ForkSvg s={3} />
        </Step>
        <Step line="18-20" caption={<>The child returns and exits; <code>wait</code> returns in the parent, which prints requests = 100. Same variable name, same virtual address, two different memories.</>}>
          <ForkSvg s={4} />
        </Step>
      </Stepper>
      <Table
        head={["After fork, the child…", ""]}
        rows={[
          ["gets a copy of all memory (code, globals, heap, stack)", "✓ copied (lazily, with copy-on-write)"],
          ["gets a copy of the file-descriptor table", "✓ copied, but both point to the SAME open files and offsets"],
          ["has the same PID", "✗ new PID; its PPID is the parent"],
          ["inherits the parent's other threads", "✗ only the thread that called fork exists in the child"],
          ["inherits pending signals and file locks", "✗ cleared"],
        ]}
      />

      <h2>Copy-on-write: why fork is cheap</h2>
      <p>
        Three words first (the <a href="#/os/paging">paging lesson</a> covers them fully). The kernel manages memory in
        fixed-size pieces: a <strong>page</strong> is one piece of a process's virtual memory (4 KB on most Linux machines,
        16 KB on Apple Silicon), and a <strong>frame</strong> is a page-sized slot of physical RAM. Each process's{" "}
        <strong>page table</strong> says which frame holds each of its pages, and whether the page may be written. Touching a
        page in a way the table forbids raises a <strong>page fault</strong>: an exception into the kernel.
      </p>
      <p>
        Copying a 2 GB process byte by byte on every fork would be slow, and wasteful when the child is about to call{" "}
        <code>exec</code> anyway. So the kernel copies only the <strong>page tables</strong> and marks every page{" "}
        <strong>read-only</strong> in both processes. They share the same physical memory. The first time either one writes to a
        page, the CPU raises a page fault; the kernel copies just that one 4 KB (or 16 KB on Apple Silicon) page, gives the writer
        its private copy, and retries the write. This is <strong>copy-on-write (COW)</strong>.
      </p>
      <Stepper>
        <Step caption={<>Before fork: the parent's page table maps its code page to frame F1 and the page holding <code>requests = 100</code> to frame F2.</>}>
          <CowSvg s={0} />
        </Step>
        <Step caption={<>After fork: the child's page table is a copy, pointing at the <em>same</em> frames. Both mappings of F2 are now read-only. Nothing was copied but the table.</>}>
          <CowSvg s={1} />
        </Step>
        <Step caption={<>The child runs <code>requests++</code>: a write to a read-only page, so a page fault. The kernel copies F2 into a new frame F3, points the child's entry at F3 (writable) and retries: the child sees 101, the parent still 100. F1 (code) is never copied.</>}>
          <CowSvg s={2} />
        </Step>
      </Stepper>
      <Callout kind="modern" title="Why Redis BGSAVE can double memory">
        <p>
          Redis keeps all data in RAM. To save a snapshot without stopping, <code>BGSAVE</code> forks: the child writes its frozen
          copy of the data to disk while the parent keeps serving writes. Thanks to COW the fork is instant and costs nothing at
          first. But every page the parent writes during the save gets copied. Under a heavy write load almost every page is
          touched, so memory can approach <strong>2×</strong>: a 10 GB Redis can need 20 GB. That's why Redis's docs ask for{" "}
          <code>vm.overcommit_memory = 1</code> (so the fork isn't refused) and for disabling transparent huge pages (with 2 MB
          pages, one small write copies 2 MB instead of 4 KB).
        </p>
      </Callout>

      <h2>exec(): become another program</h2>
      <p>
        <code>exec</code> replaces the current process's program with a new one: the code, globals, heap and stack are thrown away
        and loaded fresh from the new file. The PID stays the same, and so do open file descriptors. Because the old program is
        gone, <strong>exec never returns when it succeeds</strong>. A line after exec runs only if exec failed.
      </p>
      <Code id="exec1" file="exec1.c" code={EXEC1} output={`      14 server.c
child 89212 exited with status 0`} note="Real run on macOS: the child became wc, which counted server.c's 14 lines. 'this line never prints' never printed." />
      <Table
        head={["Call", "Arguments as", "Searches PATH?", "Note"]}
        rows={[
          [<code>execl("/bin/ls", "ls", "-l", NULL)</code>, "a list", "✗", ""],
          [<code>execlp("ls", "ls", "-l", NULL)</code>, "a list", "✓", ""],
          [<code>execv("/bin/ls", args)</code>, "an array (like argv)", "✗", ""],
          [<code>execvp("ls", args)</code>, "an array", "✓", "what shells use"],
          [<code>execve(path, args, envp)</code>, "array + environment", "✗", "the real system call; the others are libc wrappers"],
        ]}
      />
      <p>
        <code>wait(&amp;status)</code> blocks until any child exits; <code>waitpid(pid, &amp;status, 0)</code> waits for one
        particular child, and with <code>WNOHANG</code> it just checks and returns immediately. <code>WEXITSTATUS(status)</code>{" "}
        extracts the number the child passed to <code>exit</code>.
      </p>

      <h2>Zombies and orphans</h2>
      <p>
        When a child exits, the kernel frees its memory but keeps a tiny part of its PCB (PID, exit status) so the parent can
        still ask "how did it end?". A dead child that hasn't been waited for is a <strong>zombie</strong>. A child whose parent
        died first is an <strong>orphan</strong>; it is adopted by PID 1 (init/systemd on Linux, launchd on macOS), which waits
        for it.
      </p>
      <Compare>
        <Side title="Zombie: child dead, parent hasn't waited">
          <Code id="zombie" file="zombie.c" code={ZOMBIE} output={`child 89596: exiting now
  PID  PPID STAT COMM
89596 89595 Z+   <defunct>
parent: reaped 89596, exit code 7
  PID  PPID STAT COMM`} note="Real run. STAT Z = zombie, shown as <defunct>. After waitpid the second ps finds nothing: it's gone." />
        </Side>
        <Side title="Orphan: parent dead, child alive">
          <Code id="orphan" file="orphan.c" code={ORPHAN} output={`child 89836: my parent is 89835
parent 89835: exiting without waiting
child 89836: my parent is now 1`} note="Real run on macOS: launchd (PID 1) adopted it. On Linux you may see 1 or a 'subreaper' such as systemd --user." />
        </Side>
      </Compare>
      <Flow
        caption={<>The two endings. A zombie's memory is already freed and it never runs, but it still holds its PID and a small PCB entry (exit status, CPU-time totals). Thousands of them can exhaust the PID table, so long-running servers must reap their children.</>}
        chart={`flowchart TD
  C["child exits"] --> Q{"parent still alive?"}
  Q -- "yes, but not waiting yet" --> Z["zombie: keeps PID + exit status<br/>ps shows Z / defunct"]
  Z -- "parent calls wait()" --> G["gone"]
  Q -- "no, parent died first" --> O["orphan → adopted by PID 1"]
  O -- "PID 1 calls wait()" --> G`}
      />

      <Callout kind="trap" title="SIGCHLD: default action vs SIG_IGN">
        <p>
          When a child exits, the kernel sends the parent <strong>SIGCHLD</strong>. Its <em>default action</em> is to do nothing,
          so by default the child stays a zombie until the parent calls <code>wait</code>. Setting it <em>explicitly</em> with{" "}
          <code>signal(SIGCHLD, SIG_IGN)</code> is different: POSIX then tells the kernel to reap children automatically, so no
          zombies appear (and <code>wait</code> can no longer collect their exit status). A real test on macOS: with the default,{" "}
          <code>ps</code> showed the child as <code>Z &lt;defunct&gt;</code>; after <code>signal(SIGCHLD, SIG_IGN)</code> it showed
          nothing. Linux behaves the same.
        </p>
      </Callout>

      <h2>How a shell runs a command</h2>
      <p>
        Now combine the three calls. The shell reads a line, splits it into an argv array, forks, and the child execs the command.
        For a foreground job the parent waits; for a job ending in <code>&amp;</code> it doesn't, and it reaps finished background
        jobs with <code>waitpid(-1, NULL, WNOHANG)</code> before each prompt. <code>cd</code> must be built in: if a child ran it,
        only the child's directory would change.
      </p>
      <Code id="mysh" file="mysh.c" code={MYSH} output={MYSH_OUT} note="Real session on macOS (typed through expect). The prompt returned right after 'sleep 5 &'. execvp failed for nosuchcmd, so the child printed perror's message and exited with 127." />
      <p>
        Two details in the child. If exec fails, it calls <code>_exit</code>, not <code>exit</code>: <code>exit</code> would flush
        the stdio buffers the child copied from the shell, printing the shell's unflushed output a second time (puzzle 5 below);{" "}
        <code>_exit</code> leaves at once. And 127 is the shells' convention for "command not found", which a parent can read
        with <code>WEXITSTATUS</code>.
      </p>
      <Flow
        caption={<><code>ls -l /etc/hosts</code>: a foreground job. The shell is Blocked in waitpid the whole time ls runs.</>}
        chart={`sequenceDiagram
  participant S as mysh (parent)
  participant K as Kernel
  participant C as child
  S->>K: fork()
  K-->>C: new process, fork returns 0
  K-->>S: fork returns child pid
  S->>K: waitpid(pid) and block
  C->>K: execvp(ls) replaces the program
  C->>C: ls prints the line
  C->>K: exit(0)
  K-->>S: waitpid returns, print next prompt`}
      />
      <Flow
        caption={<><code>sleep 5 &amp;</code>: a background job. No waitpid, so the prompt is back immediately; the zombie is reaped later.</>}
        chart={`sequenceDiagram
  participant S as mysh (parent)
  participant K as Kernel
  participant C as sleep 5
  S->>K: fork()
  C->>K: execvp(sleep)
  S->>S: print [bg] 90247 and the prompt at once
  S->>S: run other commands
  C->>K: exit(0) after 5 s, now a zombie
  K-->>S: SIGCHLD (default action: do nothing)
  S->>K: waitpid(-1, WNOHANG) before a prompt
  K-->>S: returns 90247, zombie reaped`}
      />

      <h2>File descriptors survive fork (and exec)</h2>
      <p>
        The child gets a copy of the parent's file-descriptor table, but each copied entry points to the <em>same</em> open file
        in the kernel, which holds the current offset. So parent and child writing to one fd append after each other instead of
        overwriting:
      </p>
      <Code id="fdshare" file="fdshare.c" code={FDSHARE} output={`$ ./fdshare && cat log.txt
mysh started
child writes
parent writes`} note="Real run. This is the mechanism behind shell redirection: the shell opens out.txt as fd 1 in the child between fork and exec, and the new program inherits it (OS-7)." />

      <Deep title="Watch the shell with strace (in the lab)">
      <Code id="strace" file="Terminal" code={`$ strace -f -e trace=clone,execve,wait4 ./mysh`} output={STRACE} note="Sample output on Ubuntu ARM64 (you type ls -l /etc/hosts at the first prompt); pids and addresses will differ. Before every prompt, the reaping loop's waitpid(-1, NULL, WNOHANG) shows up as wait4 returning ECHILD: no children to reap. glibc's fork() is the clone system call. execvp tries each PATH directory in turn until /usr/bin/ls works. waitpid is wait4 underneath." />
      </Deep>

      <h2>The fork drill: 10 puzzles</h2>
      <p>
        Interviewers love these. For each, decide the output before opening the answer; aim for all ten in 20 minutes. Every
        program includes <code>stdio.h</code>, <code>unistd.h</code>, <code>sys/wait.h</code> and runs inside <code>main</code>.
        Outputs are real runs on macOS; lines from different processes can come out in any order.
      </p>
      <Callout kind="rule" title="Three rules solve every puzzle">
        <p>
          (1) Each fork doubles the processes that execute it; n forks in a straight line give 2ⁿ processes. (2) Each process
          continues from the fork with a copy of everything, <em>including the unflushed stdio buffer</em>. (3) Without{" "}
          <code>wait</code>, the order between processes is up to the scheduler.
        </p>
      </Callout>
      <Trap n={1} title="Two forks" tag="counting" q="How many lines?" code={`fork();
fork();
printf("hi from %d\\n", getpid());`} output={`hi from 90898
hi from 90900
hi from 90899
hi from 90897`}>
        <p>4. The first fork makes 2 processes; both run the second fork, making 4; all 4 print. Order varies.</p>
      </Trap>
      <Trap n={2} title="fork in a loop" tag="counting" q="How many x's? How many processes were created?" code={`for (int i = 0; i < 3; i++)
    fork();
printf("x\\n");`} output={`x
x
x
x
x
x
x
x`}>
        <p>
          8 lines: 2³ = 8 processes in total, so 7 were <em>created</em> (the original isn't). In general n forks in a loop give
          2ⁿ processes. Compare: if the child does <code>break</code> after fork, you get a "fan" of n children and n + 1 processes.
        </p>
      </Trap>
      <Trap n={3} title="printf inside the loop" tag="counting" q="How many lines are printed? Then: how many if you run ./p3 | cat?" code={`for (int i = 0; i < 3; i++) {
    fork();
    printf("%d\\n", i);
}`} output={`0
0
1
1
1
1
2
2
2
2
2
2
2
2`}>
        <p>
          14 on a terminal: after the first fork 2 processes print 0, then 4 print 1, then 8 print 2: 2 + 4 + 8. Piped into{" "}
          <code>cat</code> it printed <strong>24</strong> (real run): stdout is then fully buffered, so each fork copies the
          unprinted lines, and all 8 final processes flush "0 1 2" at exit: 8 × 3.
        </p>
      </Trap>
      <Trap n={4} title="fork() && fork() || fork()" tag="short-circuit" q="How many + are printed?" code={`fork() && fork() || fork();
printf("+\\n");`} output={`+
+
+
+
+`}>
        <p>
          5. <code>&amp;&amp;</code> evaluates its right side only if the left is true (non-zero); <code>||</code> only if the left
          is false. In the parent, fork 1 returns the child's PID (true) so fork 2 runs; fork 2 is true in the parent, so the{" "}
          <code>&amp;&amp;</code> is true and <code>||</code> skips fork 3. Each child that got 0 sees a false left side and runs fork 3.
        </p>
        <Flow
          caption="The process tree. P runs forks 1 and 2; C1 and C2 each run fork 3. Total 5 processes."
          chart={`flowchart TD
  P["P: fork 1 gives pid, fork 2 gives pid<br/>AND is true, skips fork 3"] --> C1["C1 from fork 1: got 0<br/>AND is false, runs fork 3"]
  P --> C2["C2 from fork 2: got 0<br/>AND is false, runs fork 3"]
  C1 --> C3["C3 from fork 3"]
  C2 --> C4["C4 from fork 3"]`}
        />
      </Trap>
      <Trap n={5} title="A printf without a newline" tag="buffering" q="Even on a terminal, what is printed?" code={`printf("hello ");
fork();
printf("world\\n");`} output={`hello world
hello world`}>
        <p>
          "hello " had no newline, so it was still in the stdio buffer in the parent's memory when fork copied that memory. Both
          processes then add "world\n" and flush. Fix: <code>fflush(stdout)</code> before every fork.
        </p>
      </Trap>
      <Trap n={6} title="Terminal vs pipe" tag="buffering" q="Run it twice: ./p6, and ./p6 | cat. Same output?" code={`printf("hello\\n");
fork();`} output={`$ ./p6
hello
$ ./p6 | cat
hello
hello`}>
        <p>
          On a terminal stdout is line-buffered, so "hello\n" was written before the fork: once. Into a pipe (or a file) it is fully
          buffered: the line was still in the buffer at fork, so both processes flush it at exit. Real runs, both.
        </p>
      </Trap>
      <Trap n={7} title="Dashes in a loop" tag="buffering" q="How many dashes? (Hint: not 6.)" code={`for (int i = 0; i < 2; i++) {
    fork();
    printf("-");
}`} output={`--------`}>
        <p>
          8. No newline, so nothing is flushed until exit. After the second fork there are 4 processes, and each carries a buffer
          holding two dashes (one from each iteration, copied by the forks): 4 × 2. A naive count of printf calls says 2 + 4 = 6.
        </p>
      </Trap>
      <Trap n={8} title="Who changed x?" tag="memory" q="What do the two processes print?" code={`int x = 1;
if (fork() == 0) {
    x++;
} else {
    wait(NULL);
    x--;
}
printf("x = %d\\n", x);`} output={`x = 2
x = 0`}>
        <p>
          The child prints 2, the parent 0: each changes its own copy of x. The child's line comes first because the parent waits
          before touching x.
        </p>
      </Trap>
      <Trap n={9} title="wait ordering" tag="ordering" q="Which outputs are possible: ABC, BAC, ACB?" code={`if (fork() == 0) {
    printf("B\\n");
    return 0;
}
printf("A\\n");
wait(NULL);
printf("C\\n");`} output={`A
B
C`}>
        <p>
          ABC and BAC are both possible (three real runs gave ABC, BAC, ABC). ACB is impossible: C prints only after{" "}
          <code>wait</code> returns, which needs the child to have exited, after printing B. wait orders parent-after-child, nothing
          else.
        </p>
      </Trap>
      <Trap n={10} title="exec never returns" tag="exec" q="What is printed on a terminal? And with ./p10 | cat?" code={`printf("start\\n");
execlp("echo", "echo", "middle", NULL);
printf("end\\n");`} output={`$ ./p10
start
middle
$ ./p10 | cat
middle`}>
        <p>
          "end" never prints: exec replaced the program, so there's no "after". Into a pipe, "start" also vanished (real run): it
          was still in the stdio buffer, and exec threw that memory away without flushing. Same fix: <code>fflush(stdout)</code>{" "}
          before exec.
        </p>
      </Trap>


      <h2>Exercises</h2>
      <Exercise
        title="Write it: a fan of three children"
        hint={<>Fork inside a loop, but make each child <code>return</code> right after printing, or it would keep looping and fork too. The parent then calls <code>wait</code> until it returns -1.</>}
        solution={<Code id="ex-fan" file="fan.c" code={FAN} output={`child 1: pid 65726
child 2: pid 65727
child 3: pid 65728
parent 65722: all done`} note="Real run on macOS in a terminal. The children's lines can come in any order; 'all done' is always last because the parent waits for all three." />}
      >
        <p>
          Write <code>fan.c</code>: the parent creates exactly 3 children; each prints its number and PID; the parent prints "all
          done" only after all three have exited. How many processes run in total?
        </p>
      </Exercise>
      <Exercise
        title="Write it: run a command, return its exit code"
        hint={<>fork; in the child execvp and, if that returns, <code>_exit(127)</code>; in the parent waitpid and <code>WEXITSTATUS</code>.</>}
        solution={<Code id="ex-run" file="run.c" code={RUN} output={`true -> 0, false -> 1, nosuchcmd -> 127`} note="Real run. true and false are tiny programs that just exit 0 and 1. This is the heart of mysh and of Java's ProcessBuilder.waitFor()." />}
      >
        <p>
          Write <code>int run(char *argv[])</code> that runs a command and returns its exit status. Test with <code>true</code>,{" "}
          <code>false</code> and a command that doesn't exist.
        </p>
      </Exercise>
      <Exercise
        title="Count on paper"
        solution={
          <Points>
            <li><code>fork(); fork(); fork();</code>: 2³ = <strong>8</strong> processes, 7 created.</li>
            <li>The loop with <code>break</code>: only the parent keeps looping, so it makes 4 children: <strong>5</strong> processes (a fan).</li>
            <li><code>if (fork() == 0) fork();</code>: the parent makes a child; only that child forks again: <strong>3</strong> processes.</li>
          </Points>
        }
      >
        <p>How many processes exist in total (including the original) after each snippet?</p>
        <Code id="ex-count" file="count.c (three separate snippets)" code={`fork(); fork(); fork();

for (int i = 0; i < 4; i++)
    if (fork() == 0) break;

if (fork() == 0) fork();`} />
      </Exercise>

      <Callout kind="do" title="Optional lab: Mythili's shell lab">
        <p>
          Download the shell lab from <a href="https://www.cse.iitb.ac.in/~mythili/os/">Mythili's course page</a> and build it in
          your Linux lab in this order, testing each step:
        </p>
        <ol>
          <li>Parse a line into a NULL-terminated argv (her starter code does the tokenising).</li>
          <li>Foreground commands: fork, execvp in the child, waitpid in the parent. Test <code>ls -l</code>.</li>
          <li>Built-ins: <code>cd</code> (with <code>chdir</code>) and <code>exit</code>; a bad command prints an error, not a crash.</li>
          <li>Background <code>&amp;</code>: don't wait; reap finished jobs with <code>waitpid(-1, …, WNOHANG)</code>. Test <code>sleep 5 &amp;</code> then <code>ps</code>: no zombies after 5 s.</li>
          <li>
            Ctrl-C should kill the foreground job, not your shell. Install a SIGINT handler in the shell (the signal demo in{" "}
            <a href="#/os/what-is-os">What an OS does</a>): exec resets handlers to the default, so the command still dies on
            Ctrl-C. If you ignore it instead with <code>signal(SIGINT, SIG_IGN)</code>, call <code>signal(SIGINT, SIG_DFL)</code> in
            the child before <code>execvp</code>: an <em>ignored</em> signal stays ignored across fork and exec, and the command
            could no longer be stopped with Ctrl-C.
          </li>
          <li>Run <code>strace -f ./yoursh</code> and find the clone, execve and wait4 lines.</li>
        </ol>
      </Callout>

      <h2>Interview questions</h2>
      <QA level="basic" q="What does fork() return, and how do parent and child differ?">
        <p>
          <strong>Definition:</strong> fork creates a copy of the calling process; it returns the child's PID in the parent, 0 in the
          child, -1 on failure. <strong>Mechanism:</strong> the kernel builds a new PCB, copies the page tables (marking pages
          copy-on-write) and the file-descriptor table, then both return from the same call. <strong>Trade-off:</strong> the copy
          model is simple, but it copies state you may not want (only the calling thread survives; held locks can deadlock).{" "}
          <strong>Real system:</strong> our run: parent 89430 got 89431, the child got 0, and their <code>requests</code> diverged
          (100 vs 101).
        </p>
      </QA>
      <QA level="mid" q="Why are fork and exec two separate calls?">
        <p>
          <strong>Definition:</strong> fork makes a new process; exec changes which program a process runs. <strong>Mechanism:</strong>{" "}
          between the two, the child is still running the shell's code, so it can rearrange its own state: redirect fd 1 to a file,
          connect a pipe, change directory, drop privileges, and only then exec. <strong>Trade-off:</strong> very flexible, but
          forking a huge process just to exec is wasteful even with COW, which is why <code>posix_spawn</code> and{" "}
          <code>vfork</code> exist. <strong>Real system:</strong> <code>ls &gt; out.txt</code> is fork, open out.txt as fd 1 in the
          child, exec ls; Java's ProcessBuilder uses posix_spawn by default on Linux and macOS.
        </p>
      </QA>
      <QA level="basic" q="Zombie vs orphan?">
        <p>
          <strong>Definition:</strong> a zombie has exited but its parent hasn't called wait; an orphan is still running but its
          parent has exited. <strong>Mechanism:</strong> the kernel keeps a zombie's PID and exit status for the parent; an orphan
          is re-parented to PID 1 (or a subreaper), which waits for it when it exits. <strong>Trade-off:</strong> a zombie's memory is
          freed but it keeps a PID and a small PCB entry, so a server that never reaps can exhaust the PID table (or it can set
          SIGCHLD to SIG_IGN explicitly to have children reaped automatically). <strong>Real system:</strong> our zombie
          showed as <code>Z+ &lt;defunct&gt;</code> until waitpid; our orphan's parent became 1 (launchd). In Docker, a process run
          as PID 1 must reap zombies itself, which is why <code>docker run --init</code> exists.
        </p>
      </QA>
      <QA level="mid" q="Explain copy-on-write fork. Why can Redis BGSAVE double memory use?">
        <p>
          <strong>Definition:</strong> after fork, parent and child share physical pages read-only; a page is copied only when one of
          them writes it. <strong>Mechanism:</strong> the kernel copies just the page tables and clears the write bit; a write
          faults, the kernel copies that page and maps the copy writable for the writer. <strong>Trade-off:</strong> fork becomes
          nearly free and fork+exec copies almost nothing, but the cost moves to later page faults and memory use is unpredictable.{" "}
          <strong>Real system:</strong> Redis BGSAVE forks a child to write the snapshot while the parent serves writes; every page
          the parent modifies gets duplicated, so a write-heavy instance can approach 2× memory.
        </p>
      </QA>
      <QA level="mid" q={<>How does a shell run <code>sleep 5 &amp;</code> differently from <code>ls -l</code>?</>}>
        <p>
          <strong>Definition:</strong> a foreground job is waited for; a background job is not. <strong>Mechanism:</strong> both are
          fork + exec; for <code>ls -l</code> the shell calls <code>waitpid(pid, …, 0)</code> and blocks; for <code>&amp;</code> it
          prints the PID and returns to the prompt, then reaps finished jobs with <code>waitpid(-1, …, WNOHANG)</code> or a SIGCHLD
          handler. <strong>Trade-off:</strong> background jobs share the terminal, so their output can interleave with yours.{" "}
          <strong>Real system:</strong> mysh printed <code>[bg] 90247</code> and the next prompt instantly.
        </p>
      </QA>

      <Callout kind="do" title="Optional extras">
        <p>
          OSTEP chapter 5 (Interlude: Process API) with its homework: in <code>ostep-homework/cpu-api</code>, run{" "}
          <code>python3 fork.py -s 10</code> and draw the process tree before checking with <code>-c</code> (try <code>-t</code>{" "}
          too), then write the chapter's eight small C programs. Watch Mythili's lecture 3 (process system calls); in Hindi, Gate Smashers L-1.8 and L-1.9. Then redo
          the 10 puzzles from memory against a 20-minute timer.
        </p>
      </Callout>

      <Recap
        items={[
          <><code>fork</code> returns twice: 0 in the child, the child's PID in the parent. Memory is copied lazily (COW); fds point to the same open files.</>,
          <><code>exec</code> replaces the program, keeps the PID and fds, and never returns on success.</>,
          <><code>wait</code>/<code>waitpid</code> collect a child's exit status; WNOHANG makes it non-blocking.</>,
          <>Zombie = dead, not yet waited for. Orphan = alive, parent gone, adopted by PID 1.</>,
          <>A shell is a loop of read → fork → exec → (wait, unless &amp;). <code>cd</code> must be built in.</>,
          <>Puzzles: 2ⁿ processes for n forks in a row; unflushed stdio buffers get copied by fork and discarded by exec.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>Your shell (mysh or the lab's) runs <code>ls -l</code> in the foreground and <code>sleep 5 &amp;</code> in the background, leaving no zombies.</>,
          <>You solved all 10 fork puzzles in 20 minutes without opening the answers.</>,
          <>You can explain zombie vs orphan, and who reaps each.</>,
          <>You can explain copy-on-write fork and why Redis BGSAVE can double memory use.</>,
          <>You can point to the clone, execve and wait4 lines in the sample <code>strace -f</code> output on this page and say what each one is. Running strace on your own shell in the Linux lab is optional.</>,
        ]}
      />
    </>
  );
}

export const OS_PROCESSES: CoreLesson[] = [
  {
    id: "process",
    title: "The process abstraction",
    module: "OS-3 · Processes",
    step: "OS-3",
    tier: 1,
    lede: "Run one program twice and see what the kernel keeps for each process, how it moves through its states, and how a context switch hands the CPU from one to the other.",
    Body: ProcessBody,
  },
  {
    id: "fork-exec",
    title: "fork, exec, wait and the shell",
    module: "OS-3 · Processes",
    step: "OS-3",
    tier: 1,
    lede: "The three system calls behind every command you type, a working 41-line shell, copy-on-write, zombies and orphans, and the 10 fork puzzles interviews ask.",
    Body: ForkExecBody,
  },
];
