import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Flow, OSTabs, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// OS-0 and OS-1. C programs were compiled with clang -Wall -O0 on an Apple M4
// (macOS) and run; their outputs are real (timings differ by machine). Linux-only tools (strace, valgrind,
// gdb) show labelled sample output.

/* ------------------------------------------------------------------ */
/* Lesson 1: the lab                                                   */
/* ------------------------------------------------------------------ */

const ORB = `# on the Mac (Terminal)
brew install orbstack            # or download the app from orbstack.dev
orb create ubuntu:24.04 lab      # Ubuntu 24.04 (what this course's samples use), called "lab"
orb -m lab                       # open a shell inside it (or: ssh lab@orb)

# now you are inside Linux
uname -m                         # aarch64: an ARM64 Linux, same CPU as the Mac
mkdir -p /Users/$USER/os-labs && cd $_   # your Mac folders appear at the same path`;

const WSL = `wsl --install            # installs WSL2 and Ubuntu, then asks you to restart
# after the restart, the Ubuntu window opens. Inside it:
uname -m                 # x86_64 on most PCs (aarch64 on ARM laptops)
mkdir -p ~/os-labs && cd ~/os-labs`;

const APT = `sudo apt update
sudo apt install -y build-essential gdb valgrind strace python3 git manpages-dev`;

const OSTEP = `cd ~
git clone https://github.com/remzi-arpacidusseau/ostep-homework.git
cd ostep-homework/cpu-intro
python3 process-run.py -l 5:100,5:100        # the question: predict the trace on paper
python3 process-run.py -l 5:100,5:100 -c     # the answer: compare with yours`;

const VERIFY = `printf 'int main(void){return 0;}\\n' > a.c
gcc -g a.c                        # 1. compiler works -> a.out
gdb --version | head -1           # 2. debugger installed
valgrind ./a.out                  # 3. memory checker runs a program
strace ls 2>&1 | tail -3          # 4. syscall tracer runs a program`;

const VERIFY_OUT = `GNU gdb (Ubuntu 15.0.50.20240403-0ubuntu1) 15.0.50.20240403-git
==2481== Memcheck, a memory error detector
==2481== Copyright (C) 2002-2022, and GNU GPL'd, by Julian Seward et al.
==2481== Using Valgrind-3.22.0 and LibVEX; rerun with -h for copyright info
==2481== Command: ./a.out
==2481==
==2481== HEAP SUMMARY:
==2481==     in use at exit: 0 bytes in 0 blocks
==2481==   total heap usage: 0 allocs, 0 frees, 0 bytes allocated
==2481==
==2481== All heap blocks were freed -- no leaks are possible
==2481==
==2481== For lists of detected and suppressed errors, rerun with: -s
==2481== ERROR SUMMARY: 0 errors from 0 contexts (suppressed: 0 from 0)
close(2)                                = 0
exit_group(0)                           = ?
+++ exited with 0 +++`;

const TOOL_HEAD = ["check", "tool", "status"];
const toolRows = (done: number) =>
  [
    ["1", "gcc", "compiles C into a.out"],
    ["2", "gdb", "steps through C line by line"],
    ["3", "valgrind", "finds leaks and bad memory use"],
    ["4", "strace", "prints every system call"],
  ].map((r, i) => [r[0], r[1], i < done ? "✓ " + r[2] : i === done ? "checking…" : "—"]);

function SetupBody() {
  return (
    <>
      <Scenario
        title="The lab tools need Linux, so you get one Linux machine, whatever laptop you own"
        cast={[
          ["your laptop", "Windows, macOS or Linux. You read the lessons and edit code here."],
          ["lab", "an Ubuntu Linux environment: WSL2 on Windows, your own system on Linux, a small virtual machine on a Mac"],
          ["ostep-homework", "the OSTEP book's simulators: small Python programs, one folder per chapter"],
          ["Mythili's labs", "IIT Bombay lab assignments with starter code (shell, threads, servers), optional extras"],
        ]}
      >
        <p>
          This course runs C programs that call the operating system directly: <code>fork</code>, pointers, system calls. A few
          tools it uses only exist on Linux: <code>valgrind</code> (memory checker), <code>strace</code> (shows every system call)
          and <code>gdb</code> (debugger). So you set up one Linux environment, once, and use it for every lab. If your interview
          is soon, read the commands now and do the setup when you reach the first lab.
        </p>
      </Scenario>

      <h2>Why Linux?</h2>
      <p>
        Every operating system has its own <strong>kernel</strong> (the core program that controls the hardware) and its own
        list of services it offers programs. Linux is the most common OS on servers and the one most OS courses and interviews
        assume. The tools below read Linux's internals, so they only work on Linux.
      </p>
      <Table
        head={["Tool", "What it does", "Needs Linux?"]}
        rows={[
          ["gcc / clang", "compile C into a program", "no: works everywhere"],
          ["gdb", "debugger: run a program line by line", "yes (macOS has lldb instead)"],
          ["valgrind", "check every memory access a program makes", "yes"],
          ["strace", "print each system call a program makes", "yes"],
          ["/proc, epoll, perf", "Linux kernel interfaces used in later lessons", "yes"],
        ]}
      />

      <h2>Get a Linux environment</h2>
      <p>Pick your laptop's operating system. Each tab ends with you at an Ubuntu shell prompt.</p>
      <OSTabs
        title="Set up the lab"
        windows={
          <>
            <p>
              <strong>WSL2</strong> (Windows Subsystem for Linux) runs a real Ubuntu Linux kernel inside Windows 10 (version
              2004 or later) and Windows 11. It is free and made by Microsoft.
            </p>
            <Code id="wsl" file="PowerShell (Run as administrator)" code={WSL} />
            <Points>
              <li>After the restart, an Ubuntu window opens and asks you to pick a Linux username and password. This password is only for Ubuntu (you type it for <code>sudo</code>).</li>
              <li>Later, open Ubuntu from the Start menu, or type <code>wsl</code> in any terminal.</li>
              <li>Keep your lab files inside Linux, in <code>~/os-labs</code> (fast). Your Windows C: drive is visible at <code>/mnt/c</code>, but builds there are slow.</li>
              <li>To edit with VS Code, install its <em>WSL</em> extension, then type <code>code .</code> inside Ubuntu.</li>
            </Points>
          </>
        }
        linux={
          <>
            <p>
              You already have Linux, so there is nothing to set up. The commands in this course assume Ubuntu or Debian
              (<code>apt</code>). On Fedora use <code>sudo dnf install gcc gdb valgrind strace python3 git man-pages</code> instead
              of the apt line below; on Arch, <code>sudo pacman -S base-devel gdb valgrind strace python git</code>.
            </p>
            <Code id="linux-dir" file="Terminal" code={`mkdir -p ~/os-labs && cd ~/os-labs
uname -m        # x86_64 on most PCs, aarch64 on ARM machines`} />
          </>
        }
        mac={
          <>
            <p>
              macOS is not Linux (its kernel is called XNU), so you run Ubuntu in a small <strong>virtual machine</strong>: a
              whole computer simulated by software, with its own kernel and disk. On Apple Silicon it runs at nearly full speed.
              Two good choices:
            </p>
            <p><strong>Option A: OrbStack (easiest).</strong> Your Mac's <code>/Users</code> folder appears inside Linux at the same path, so there is nothing to copy.</p>
            <Code id="orb" file="Terminal" code={ORB} />
            <p><strong>Option B: UTM (free, a classic VM).</strong></p>
            <Points>
              <li>Install UTM from <a href="https://mac.getutm.app">mac.getutm.app</a> and download <strong>Ubuntu Server 24.04 LTS for ARM</strong> (the <code>arm64</code> ISO) from ubuntu.com.</li>
              <li>In UTM: <em>Create a New Virtual Machine → Virtualize → Linux</em>, pick the ISO, give it 4 GB RAM, 2–4 CPU cores and a 20 GB disk.</li>
              <li>Install with the defaults and tick <em>Install OpenSSH server</em>. After the reboot, eject the ISO (CD/DVD → Clear).</li>
              <li>Log in, run <code>ip a</code> to see its address (like <code>192.168.64.5</code>), then from the Mac Terminal <code>ssh you@192.168.64.5</code>.</li>
              <li>UTM doesn't share Mac folders by default: keep files in the VM (<code>git clone</code>, or <code>scp file.c you@192.168.64.5:</code>), or turn on <em>Directory Sharing</em> (QEMU backend, VirtFS) and mount it: <code>sudo mkdir -p /mnt/mac &amp;&amp; sudo mount -t 9p -o trans=virtio share /mnt/mac</code>.</li>
            </Points>
            <Callout kind="tip" title="Mac quirks worth knowing">
              <p>
                Plain C (clang, AddressSanitizer) also runs directly on macOS, and many outputs in this course were recorded on
                an Apple Silicon Mac. But valgrind does not run on Apple Silicon at all, there is no gdb (use lldb), and macOS's
                tracer (<code>dtruss</code>) needs System Integrity Protection switched off. A program compiled on the Mac also
                won't run inside the VM (trap 2 below), so compile inside Linux.
              </p>
            </Callout>
          </>
        }
      />
      <Flow
        caption={<>Whatever your laptop, you end up with the same thing: a Linux kernel running the lab tools, and a folder you can edit from your usual editor.</>}
        chart={`flowchart TD
  W["Windows"] --> WSL["WSL2"]
  M["macOS"] --> VM["OrbStack or UTM VM"]
  L["Linux"] --> N["nothing extra"]
  WSL --> K["Ubuntu: a Linux kernel"]
  VM --> K
  N --> K
  K --> T["gcc · gdb · valgrind · strace"]`}
      />
      <Callout kind="analogy" title="A computer inside your computer">
        <p>
          Think of WSL2 or the VM as a second laptop sitting inside the first. It has its own operating system, so tools that
          need the Linux kernel work there, while your laptop carries on as normal.
        </p>
      </Callout>

      <h2>Install the tools</h2>
      <p>
        Run this inside your Linux lab: the Ubuntu window on Windows, the VM's shell on a Mac, any terminal on Linux.{" "}
        <code>build-essential</code> brings gcc and make; <code>manpages-dev</code> adds the C manual pages, so{" "}
        <code>man 2 fork</code> explains a system call and <code>man 3 printf</code> a library function.
      </p>
      <Code id="apt" file="Terminal" code={APT} />

      <h2>Get the OSTEP simulators</h2>
      <p>
        Several lessons offer OSTEP homework as optional extra practice, after their own exercises. Each folder has a Python simulator: you run it, it prints a question (a set of
        processes, a page table, a lock trace), you work out the answer on paper, then you run the same command with{" "}
        <code>-c</code> and it prints the correct answer. Your answer must match.
      </p>
      <Code id="ostep" file="Terminal" code={OSTEP} />
      <Flow
        caption={<>The loop for every simulator in this course. For <code>-l 5:100,5:100</code> (two processes, each 5 CPU instructions, no I/O) your paper answer should be: process 0 runs ticks 1–5 while process 1 waits READY, then process 1 runs ticks 6–10. Total 10 ticks, CPU busy 100%.</>}
        chart={`flowchart LR
  Q["python3 process-run.py -l 5:100,5:100"] --> P["predict the trace<br/>on paper"]
  P --> C["same command + -c"]
  C --> D{"match?"}
  D -- "yes" --> N["next question<br/>(change one flag)"]
  D -- "no" --> R["re-read the chapter section,<br/>find your wrong step"]
  R --> P`}
      />

      <h2>Mythili's lab page (optional)</h2>
      <p>
        Professor Mythili Vutukuru (IIT Bombay) teaches OS with OSTEP and publishes her lectures, practice problems with
        solutions, and programming labs with starter code at{" "}
        <a href="https://www.cse.iitb.ac.in/~mythili/os/">cse.iitb.ac.in/~mythili/os/</a>. In this course you use her{" "}
        <em>Intro to Linux tools</em> lab (OS-2), the <em>shell</em> lab (OS-3), the <em>pthreads</em> lab (OS-5) and her problem
        sets for revision. They are optional extras: each lesson's own exercises come first. Download a starter folder into <code>os-labs</code> when you want it.
      </p>

      <h2>Check that everything runs</h2>
      <Stepper code="verify" after={<Code id="verify" file="verify.sh" code={VERIFY} output={VERIFY_OUT} note="Sample output from Ubuntu 24.04. Your version numbers and the ==2481== process id will differ; gcc prints nothing when it succeeds." />}>
        <Step line={1} caption={<>Write the smallest possible C program (it just returns 0) into <code>a.c</code>.</>}>
          <Rows title="lab checklist" head={TOOL_HEAD} rows={toolRows(0)} />
        </Step>
        <Step line={2} caption={<><b>gcc</b> compiles it into <code>a.out</code>. No output means success. <code>-g</code> keeps line numbers for the debugger.</>}>
          <Rows title="lab checklist" head={TOOL_HEAD} rows={toolRows(0)} hl={[1]} />
        </Step>
        <Step line={3} caption={<><b>gdb</b> prints its version. You will use it in the C lessons to step through code.</>}>
          <Rows title="lab checklist" head={TOOL_HEAD} rows={toolRows(1)} hl={[2]} />
        </Step>
        <Step line={4} caption={<><b>valgrind</b> runs <code>a.out</code> on a simulated CPU and reports 0 allocations, 0 errors. Every line starts with <code>==pid==</code>.</>}>
          <Rows title="lab checklist" head={TOOL_HEAD} rows={toolRows(2)} hl={[3]} />
        </Step>
        <Step line={5} caption={<><b>strace</b> prints every system call <code>ls</code> makes; the tail shows it closing stderr, the final <code>exit_group(0)</code> call, and strace's own <code>+++ exited with 0 +++</code>. All four work: the lab is ready.</>}>
          <Rows title="lab checklist" head={TOOL_HEAD} rows={toolRows(4)} hl={[4]} />
        </Step>
      </Stepper>

      <h2>Predict the output</h2>
      <Trap n={1} title="valgrind outside Linux" tag="tools" q={<>You skip the lab and type <code>valgrind ./a.out</code> in the Windows PowerShell or the Mac Terminal. What happens?</>}>
        <p>
          "command not found" (on the Mac, <code>zsh: command not found: valgrind</code>). Valgrind reads Linux internals: it has
          no Windows version and does not run on Apple Silicon Macs. Run it in the lab. (<code>clang -fsanitize=address</code>,
          from the next lessons, is a lighter checker that also works outside Linux.)
        </p>
      </Trap>
      <Trap n={2} title="macOS only: a Mac binary inside Linux" tag="formats" q={<>You compile <code>a.c</code> on the Mac, then run that same <code>a.out</code> inside <code>lab</code> (it can see the file). Both are ARM64. What happens?</>}>
        <p>
          <code>cannot execute binary file: Exec format error</code>. Same CPU, different operating system: macOS programs are in
          the Mach-O format and call XNU's system calls; Linux expects ELF files and Linux system calls. Recompile inside the VM.
        </p>
      </Trap>
      <Trap n={3} title="python vs python3" tag="Ubuntu" q={<>Inside the lab you type <code>python process-run.py -l 5:100,5:100</code>.</>}>
        <p>
          Ubuntu 24.04 has no <code>python</code> command, only <code>python3</code>, so you get "Command 'python' not found". Always
          type <code>python3</code>.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is the difference between a virtual machine and a container?">
        <p>
          <strong>Definition:</strong> a VM runs a complete guest operating system with its own kernel on a hypervisor; a
          container is just a group of processes on the <em>host's</em> kernel, isolated with namespaces and limited with cgroups.{" "}
          <strong>Mechanism:</strong> the hypervisor uses CPU virtualization support to run the guest kernel safely; a container
          makes no new kernel at all. <strong>Trade-off:</strong> VMs isolate more strongly and can run a different OS (Linux on a
          Mac); containers start in milliseconds and use less memory. <strong>Real system:</strong> Docker Desktop on a Mac or Windows secretly runs a
          small Linux VM, because Linux containers need a Linux kernel to share.
        </p>
      </QA>
      <QA level="mid" q="Why is there no strace on macOS?">
        <p>
          <strong>Definition:</strong> strace shows each system call a process makes. <strong>Mechanism:</strong> on Linux it uses{" "}
          <code>ptrace</code> to stop the traced process at every system call entry and exit. macOS has a different kernel with
          different hooks; its tracer is DTrace (<code>dtruss</code>). <strong>Trade-off:</strong> macOS's System Integrity
          Protection blocks DTrace on system programs unless you switch protection off, which you shouldn't do on your daily
          machine. <strong>Real system:</strong> that is why this course traces inside a Linux lab.
        </p>
      </QA>

      <QA level="mid" q="Your lab may be x86-64 (most Windows and Linux PCs) or ARM64 (Apple Silicon, some laptops). Does the CPU architecture matter in an OS course?">
        <p>
          <strong>Definition:</strong> the architecture (ISA) is the instruction set a CPU runs: x86-64 on most PCs and cloud
          servers, ARM64 on Apple Silicon and phones. Check yours with <code>uname -m</code>. <strong>Mechanism:</strong> C compiles to that ISA, so the details below C change: the
          system-call instruction (<code>svc</code> vs <code>syscall</code>), register names (x0–x30 vs rax, rdi…), and Linux
          system-call numbers (<code>read</code> is 63 on ARM64, 0 on x86-64). <strong>Trade-off:</strong> every OS idea in this
          course (traps, page tables, context switches) is the same on both; only disassembly and syscall tables differ, and x86
          programs can run on ARM through emulation, just slower. <strong>Real system:</strong> most cloud servers are x86-64 Linux and
          AWS Graviton servers are ARM64 Linux; what you learn in the lab carries over to both.
        </p>
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Find your lab's facts"
        hint={<>Two commands: one prints the CPU architecture, one prints the compiler version.</>}
        solution={
          <>
            <Code id="ex-facts" file="Terminal" code={`uname -m          # x86_64 (most PCs, WSL) or aarch64 (Mac VM, ARM laptops)
gcc --version | head -1`} />
            <p>
              The exact gcc version differs by Ubuntu release (13.x on Ubuntu 24.04). If <code>gcc</code> is "not found", the{" "}
              <code>apt install</code> step didn't run: repeat it.
            </p>
          </>
        }
      >
        <p>Inside your lab, find out which CPU architecture you are on and which gcc version you have. Write both down: some later outputs differ by architecture.</p>
      </Exercise>
      <Exercise
        title="Predict a simulator trace on paper"
        hint={<><code>-l 3:100,2:100</code> means: process 0 has 3 instructions, process 1 has 2, all of them CPU work (100% CPU, no I/O).</>}
        solution={
          <>
            <Rows
              head={["time", "PID 0", "PID 1"]}
              rows={[["1–3", "RUN:cpu", "READY"], ["4–5", "DONE", "RUN:cpu"]]}
              note="Total 5 ticks, CPU busy 5 of 5 = 100%. Process 1 waits READY until process 0 is done. Check with the same command plus -c."
            />
          </>
        }
      >
        <p>
          Without running it, write the trace of <code>python3 process-run.py -l 3:100,2:100</code>: for each tick, what does each
          process do, and how many ticks in total? Then run it with <code>-c</code> to check.
        </p>
      </Exercise>
      <Exercise
        title="Use the manual"
        hint={<>Section 2 of the manual is system calls: <code>man 2 write</code>. Look at SYNOPSIS and RETURN VALUE.</>}
        solution={
          <p>
            <code>write</code> needs <code>#include &lt;unistd.h&gt;</code>. It returns the number of bytes actually written (which
            can be fewer than you asked for), or -1 on error with the reason stored in <code>errno</code>. You will lean on{" "}
            <code>man 2</code> for every system call in this course.
          </p>
        }
      >
        <p>In the lab, find out from the manual which header <code>write</code> needs and what it returns on success and on failure.</p>
      </Exercise>

      <Callout kind="do" title="Optional extras">
        <p>
          Clone ostep-homework and try more <code>cpu-intro</code> questions with <code>process-run.py</code>, on paper before{" "}
          <code>-c</code>. Bookmark Mythili's page for later labs.
        </p>
      </Callout>

      <Recap
        items={[
          <>valgrind, strace, gdb and /proc need Linux; compilers work everywhere.</>,
          <>Windows: <code>wsl --install</code> gives Ubuntu. Linux: use it as is. macOS: an Ubuntu VM (OrbStack or UTM).</>,
          <>One install line: <code>build-essential gdb valgrind strace python3 git</code>.</>,
          <>Simulators: run, predict on paper, rerun with <code>-c</code>, compare.</>,
          <>Compile inside the lab: a program built for another OS won't run in Linux (a Mac's Mach-O vs Linux's ELF).</>,
        ]}
      />
      <DoneWhen
        items={[
          <>A C compiler works for you: <code>gcc</code> (in the Linux lab) or <code>clang</code> (on a Mac) compiles a file. In the lab, <code>gdb --version</code> also prints a version.</>,
          <>You can say what valgrind is for. Running <code>valgrind ./a.out</code> in the lab until it prints "no leaks are possible" is optional for now; you need it from the C-memory lesson on.</>,
          <>You can say what strace shows. Running <code>strace ls</code> in the lab and seeing it end in <code>exit_group(0)</code> is optional.</>,
          <>You solved the simulator Exercise on paper (5 ticks) and can predict that <code>process-run.py -l 5:100,5:100</code> takes 10 ticks. Running it with <code>-c</code> is optional.</>,
        ]}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lesson 2: what an OS does                                           */
/* ------------------------------------------------------------------ */

const JAVA = `import java.nio.file.Files;
import java.nio.file.Path;

public class ReadNotes {
    public static void main(String[] args) throws Exception {
        String text = Files.readString(Path.of("notes.txt"));
        System.out.print(text);
        System.out.println(text.length() + " characters");
    }
}`;

const CHAIN = `ReadNotes.main       Files.readString(...)               user mode  (Java code in the JVM)
JDK native code      read(fd, buf, 28)                   user mode  (C inside the JDK)
libc read()          number 63 + arguments -> registers  user mode, then the TRAP instruction
CPU (hardware)       save PC and mode, enter kernel mode the trap itself
trap table entry     save the other registers            kernel mode
sys_read(fd,buf,n)   system-call table[63]               kernel mode
VFS -> ext4 -> cache copy 28 bytes to buf                kernel mode
return-from-trap     restore registers, PC and mode      user mode again: read() returns 28`;

const CHAIN_REGS = `libc read()          x8 = 63; x0-x2 = fd, buf, 28; svc #0
CPU (hardware)       PC -> ELR_EL1, PSTATE -> SPSR_EL1, EL0 -> EL1, kernel SP
trap table entry     push x0-x30 + user SP on the kernel stack
sys_read             returns 28 in x0
eret                 PC <- ELR_EL1, PSTATE <- SPSR_EL1, EL1 -> EL0`;

const HELLO = String.raw`#include <stdio.h>
#include <unistd.h>

int main(void) {
    printf("1. hello from printf\n");      // libc: copies into a buffer first
    write(1, "2. hello from write\n", 20); // system call: straight to the kernel
    return 0;                              // exit() flushes printf's buffer
}`;

const PRIV = String.raw`#include <stdio.h>

int main(void) {
    printf("about to switch off interrupts from user mode...\n");
    fflush(stdout);
    __asm__ volatile("msr daifset, #2");   // ARM64: mask IRQs. Kernel mode (EL1) only.
    printf("still running? interrupts are off!\n");
    return 0;
}`;

const SIG = String.raw`#include <signal.h>
#include <stdio.h>
#include <unistd.h>

volatile sig_atomic_t got = 0;

void on_sigint(int sig) {          // runs when SIGINT arrives
    got = sig;                     // keep handlers tiny: just set a flag
}

int main(void) {
    signal(SIGINT, on_sigint);     // on Ctrl-C, call on_sigint instead of dying
    printf("pid %d: working... press Ctrl-C\n", getpid());
    while (!got)
        pause();                   // Blocked until any signal arrives
    printf("caught signal %d (SIGINT): saving work, then exiting\n", got);
    return 0;
}`;

const AB = String.raw`#include <stdio.h>
#include <unistd.h>

int main(void) {
    printf("A");          // no newline
    write(1, "B\n", 2);
    printf("C\n");
    return 0;
}`;

const TERM = String.raw`#include <signal.h>
#include <stdio.h>
#include <unistd.h>

volatile sig_atomic_t stop = 0;

void on_term(int sig) { stop = 1; }

int main(void) {
    signal(SIGTERM, on_term);
    printf("pid %d: running, send me SIGTERM\n", getpid());
    fflush(stdout);
    while (!stop)
        pause();
    printf("got SIGTERM: cleaning up, exit 0\n");
    return 0;
}`;

const SYSCOST = String.raw`#include <stdio.h>
#include <time.h>
#include <unistd.h>

#define N 1000000

static double now_ns(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return ts.tv_sec * 1e9 + ts.tv_nsec;
}

static int plain_function(int x) { return x + 1; }

int main(void) {
    volatile int sink = 0;
    double t0 = now_ns();
    for (int i = 0; i < N; i++) sink = plain_function(sink);   // stays in user mode
    double t1 = now_ns();
    for (int i = 0; i < N; i++) sink = getppid();              // trap into the kernel
    double t2 = now_ns();
    printf("function call: %5.1f ns\n", (t1 - t0) / N);
    printf("getppid():     %5.1f ns\n", (t2 - t1) / N);
    return 0;
}`;

// The read() path as boxes; `at` = the box that is active in this step.
function ModeSvg({ at }: { at: number }) {
  const tone = (i: number) => (i === at ? "accent" : "plain");
  return (
    <Svg w={680} h={300} label="Path of a read system call from Java code to the disk and back">
      <rect className="sv-zone" x={6} y={6} width={668} height={118} rx={10} />
      <T x={16} y={24} kind="lab" anchor="start">USER MODE</T>
      <Box x={20} y={40} w={190} h={64} tone={tone(0)} title="ReadNotes.main" sub={["Files.readString()"]} />
      <Box x={245} y={40} w={190} h={64} tone={tone(1)} title="JDK native code" sub={["read(fd, buf, 28)"]} />
      <Box x={470} y={40} w={190} h={64} tone={tone(2)} title="libc read()" sub={["number 63 ; trap"]} />
      <rect className="sv-zone" x={6} y={142} width={668} height={98} rx={10} />
      <T x={16} y={160} kind="lab" anchor="start">KERNEL MODE</T>
      <Box x={470} y={168} w={190} h={60} tone={tone(3)} title="trap table" sub={["entry for system calls"]} />
      <Box x={245} y={168} w={190} h={60} tone={tone(4)} title="sys_read()" sub={["syscall table[63]"]} />
      <Box x={20} y={168} w={190} h={60} tone={tone(5)} title="VFS → ext4" sub={["page cache → buf"]} />
      <Box x={20} y={252} w={640} h={40} tone={tone(6)} title="SSD controller (hardware): only the kernel may talk to it" />
      <Arrow from={[210, 72]} to={[243, 72]} />
      <Arrow from={[435, 72]} to={[468, 72]} />
      <Arrow from={[540, 104]} to={[540, 166]} tone={at === 3 ? "accent" : "plain"} head={at === 3 ? "accent" : "plain"} label="trap" labelAt={[512, 138]} />
      <Arrow from={[470, 198]} to={[437, 198]} />
      <Arrow from={[245, 198]} to={[212, 198]} />
      <Arrow from={[115, 228]} to={[115, 250]} />
      <Arrow from={[620, 166]} to={[620, 106]} dashed tone={at === 7 ? "green" : "plain"} head={at === 7 ? "green" : "plain"} label="return" labelAt={[650, 138]} />
    </Svg>
  );
}

function WhatIsOsBody() {
  return (
    <>
      <Scenario
        title="One line of Java, and everything the OS does to run it"
        cast={[
          ["ReadNotes.java", <>your program: <code>Files.readString(Path.of("notes.txt"))</code></>],
          ["notes.txt", "28 bytes on the SSD: \"buy milk\" and \"finish OS lesson 1\", one per line"],
          ["JVM + libc", "ordinary user-mode code that turns the Java call into a read() system call"],
          ["kernel", "the only code allowed to touch the SSD, the page tables and the timer; runs in kernel mode"],
          ["SSD controller", "hardware that raises an interrupt when the data is ready"],
        ]}
      >
        <p>
          You have written <code>Files.readString</code> many times. Java never touches the disk itself: it isn't allowed to. This
          lesson follows that one call all the way down: from your Java line, through the C library, across the border into the
          kernel, to the hardware and back. On the way you meet every word in the OS interview syllabus's first chapter: kernel
          mode, system call, trap, interrupt, signal.
        </p>
      </Scenario>
      <Code id="java" file="ReadNotes.java" code={JAVA} output={`buy milk
finish OS lesson 1
28 characters`} note="Run with JDK 26 on macOS, with notes.txt in the current folder." />

      <h2>What an operating system does</h2>
      <p>
        An <strong>operating system</strong> is the software that sits between programs and hardware. Its core, the{" "}
        <strong>kernel</strong>, is always in memory and runs with full control of the machine. The OSTEP book sums up its work as
        three jobs. Each one appears in our single Java run:
      </p>
      <Table
        head={["Job", "Meaning", "In ReadNotes", "Lessons"]}
        rows={[
          ["Virtualization", "give every program the illusion of its own CPU and its own memory", "the JVM thinks it owns the CPU and a big private memory, while 400 other processes run", "processes, scheduling, memory"],
          ["Concurrency", "let many things happen at once without corrupting shared data", "the JVM runs main, the garbage collector and the JIT compiler as threads at the same time", "threads, locks, Java concurrency"],
          ["Persistence", "keep data safe on disk across crashes and reboots", "notes.txt still exists tomorrow; the kernel finds its blocks through the file system", "files and I/O"],
        ]}
      />
      <Flow
        caption={<>The OS as a referee between programs and hardware: programs ask, the kernel decides and does.</>}
        chart={`flowchart TD
  J["ReadNotes (JVM)"] -- "read(notes.txt)" --> K["kernel"]
  O["Chrome, Spotify, 400 other processes"] -- "system calls" --> K
  K -- "CPU time slices" --> CPU["CPU cores"]
  K -- "page tables" --> MEM["RAM"]
  K -- "block reads / writes" --> SSD["SSD"]`}
      />

      <h2>Types of operating systems</h2>
      <p>
        Operating systems are also grouped by how they share the machine among jobs and users. Exams ask for these four. Most
        real systems mix them: your laptop is time-sharing, and a car's brake controller is real-time.
      </p>
      <Table
        head={["Type", "Idea in plain words", "Goal", "Example"]}
        rows={[
          ["Batch", "collect jobs, run them one after another with no user interaction", "keep the machine busy", "1960s mainframes; today, overnight payroll or Slurm cluster jobs"],
          ["Time-sharing", "switch between many users' programs every few milliseconds so each feels it has the machine", "fast response for people", "Linux, Windows, macOS, a shared university server"],
          ["Real-time", "every task must finish before a fixed deadline; a late answer is a wrong answer", "predictable timing", "airbag and ABS controllers (hard real-time), video playback (soft)"],
          ["Distributed", "many computers connected by a network look like one system to the user", "share resources, survive a machine failing", "Google's cluster systems, Hadoop, Kubernetes clusters"],
        ]}
      />

      <h2>Two modes: user mode and kernel mode</h2>
      <p>
        If any program could write to the SSD directly, one buggy program could wipe everyone's files. So the CPU itself has a{" "}
        <strong>mode</strong>. In <strong>user mode</strong>, the CPU refuses certain <strong>privileged instructions</strong>. In{" "}
        <strong>kernel mode</strong>, everything is allowed. Your
        program, the JVM and libc run in user mode. Only the kernel runs in kernel mode.
      </p>
      <Points>
        <li>Talk to devices (the SSD, network card).</li>
        <li>Change the page tables, which decide what memory a process can see.</li>
        <li>Turn interrupts off, or program the timer.</li>
        <li>Switch the CPU into kernel mode, or halt it.</li>
      </Points>
      <p>
        What if a user program tries one anyway, say the instruction that switches off interrupts? The CPU refuses to run it and
        raises an <strong>exception</strong>: a jump into the kernel caused by the current instruction. The kernel decides the
        process misbehaved and kills it with a <strong>signal</strong> called SIGILL ("illegal instruction"). The program's next
        line never runs. This is the protection that lets 400 processes share one machine safely.
      </p>
      <Deep title="Try it: a privileged instruction from user mode (ARM64)">
        <p>
          This needs one line of inline assembly, so it only compiles on an ARM64 CPU (an Apple Silicon Mac, or an ARM Linux
          machine). ARM calls user mode EL0 and kernel mode EL1; x86 calls them ring 3 and ring 0.
        </p>
        <Code id="priv" file="priv.c" code={PRIV} output={`about to switch off interrupts from user mode...
zsh: illegal hardware instruction  ./priv
exit status: 132`} note="Real run on an Apple M4. 132 = 128 + 4: the process was killed by signal 4, SIGILL. On x86-64 Linux the matching instruction is cli; the CPU raises a protection fault and the process gets SIGSEGV instead (sample, not run here)." />
      </Deep>

      <h2>System calls: how user code asks the kernel</h2>
      <p>
        So how does ReadNotes read a file at all? It asks. A <strong>system call</strong> is a request from a user program to the
        kernel, through one special instruction. That instruction is a deliberate <strong>trap</strong>: it switches the CPU to kernel mode and jumps to an address the kernel chose at boot,
        stored in the <strong>trap table</strong>. The program cannot pick where to land in the kernel, only which numbered service
        it wants (on ARM64 Linux, 63 means <code>read</code>). Step through the whole path:
      </p>
      <Stepper code="chain" after={<Code id="chain" file="call-path.txt" code={CHAIN} note="Numbers from ARM64 Linux, where read is system call 63. On x86-64 Linux read is 0, on macOS 3. Same idea everywhere." />}>
        <Step line={1} caption={<>Your Java line runs inside the JVM, in user mode. Java has no instruction for "read a file", so the JDK must call down into C.</>}>
          <ModeSvg at={0} />
        </Step>
        <Step line={2} caption={<>The JDK has already opened the file (system call <code>openat</code>) and asked for its size: 28 bytes. Its native C code now calls <code>read(fd, buf, 28)</code>: "fill this buffer from file descriptor fd".</>}>
          <ModeSvg at={1} />
        </Step>
        <Step line={3} caption={<>libc's <code>read()</code> is a tiny wrapper. It puts the system-call number for read (63) and the three arguments into CPU <strong>registers</strong> (a few small storage slots inside the CPU itself), then runs the trap instruction.</>}>
          <ModeSvg at={2} />
        </Step>
        <Step line="4-5" caption={<><b>The trap.</b> In one instruction, the CPU hardware saves where the program was (its <strong>program counter</strong>, PC: the address of the next instruction) and which mode it was in, switches to kernel mode, and jumps to the kernel's trap-table entry for system calls. The program cannot choose where it lands.</>}>
          <ModeSvg at={3} />
        </Step>
        <Step line={6} caption={<>The kernel's entry code saves the program's other registers on a stack only the kernel uses, sees the number 63, and calls <code>sys_read</code> through the system-call table. It checks that <code>fd</code> is open and that <code>buf</code> really belongs to this process.</>}>
          <ModeSvg at={4} />
        </Step>
        <Step line={7} caption={<>The file system finds notes.txt's data. If it is already in RAM (the page cache), it copies 28 bytes into <code>buf</code> right away. If not, it asks the SSD and the process sleeps until the data arrives (see the interrupt diagram below).</>}>
          <ModeSvg at={5} />
        </Step>
        <Step line={8} caption={<><b>Return-from-trap.</b> The kernel restores the saved registers, with the result (28) in the return-value register. One special return instruction puts back the saved PC and mode: the CPU is in user mode again, right after the trap. <code>read()</code> returns 28, and Java builds the String.</>}>
          <ModeSvg at={7} />
        </Step>
      </Stepper>
      <Deep title="The same trap, register by register (ARM64 Linux)">
        <p>
          On ARM64, libc puts the call number in register x8 and the arguments in x0–x2, then runs <code>svc #0</code>
          ("supervisor call"). The hardware copies the return address into a register named ELR_EL1 and the old processor state
          into SPSR_EL1, switches from EL0 (user) to EL1 (kernel) and to the kernel's stack pointer. It does <em>not</em> save
          x0–x30; the kernel's entry code does that. <code>eret</code> reverses it. On x86-64 the instruction is{" "}
          <code>syscall</code>, the number goes in rax, and <code>sysret</code> returns.
        </p>
        <Code id="chain-regs" file="call-path-arm64.txt" code={CHAIN_REGS} />
      </Deep>
      <p>
        A system call costs much more than a function call, because the CPU changes mode and the kernel saves and checks
        everything. Measured on one laptop (an Apple M4; numbers differ by machine):
      </p>
      <Code id="syscost" file="syscost.c" code={SYSCOST} output={`function call:   1.9 ns
getppid():      80.3 ns`} note="Apple M4, -O0; your numbers will differ, but the ratio stays large. Repeated runs gave 80–86 ns. getppid is about the cheapest system call there is, so real ones (read, write) cost more." />
      <Callout kind="modern" title="Why fast programs avoid system calls">
        <p>
          At around 100 ns or more per call, a program making a million tiny <code>read</code>s wastes a tenth of a second just
          crossing the border. That is why Java's <code>BufferedReader</code> reads 8 KB at a time, why databases batch writes, and
          why Linux answers <code>clock_gettime</code> without a trap at all (the vDSO: a little kernel code mapped into every
          process). Since the 2018 Meltdown fixes, crossing the border costs even more on affected CPUs.
        </p>
      </Callout>

      <h2>Kinds of system calls</h2>
      <p>
        Linux has about 450 system calls, but textbooks sort them into five groups by what they manage. ReadNotes used one from
        the file group (<code>read</code>); the shell you build later uses the process group.
      </p>
      <Table
        head={["Category", "What it does", "Linux examples", "Windows examples"]}
        rows={[
          ["Process control", "create, run, end and wait for processes", <><code>fork</code>, <code>exec</code>, <code>exit</code>, <code>wait</code></>, <><code>CreateProcess</code>, <code>ExitProcess</code></>],
          ["File management", "create, open, read, write, close files", <><code>open</code>, <code>read</code>, <code>write</code>, <code>close</code></>, <><code>CreateFile</code>, <code>ReadFile</code></>],
          ["Device management", "use and control devices (disks, terminals)", <><code>ioctl</code>, and <code>read</code>/<code>write</code> on a device file</>, <><code>DeviceIoControl</code></>],
          ["Information maintenance", "get or set the time, ids, system data", <><code>getpid</code>, <code>time</code>, <code>uname</code></>, <><code>GetCurrentProcessId</code></>],
          ["Communication", "send data between processes or machines", <><code>pipe</code>, <code>socket</code>, <code>kill</code>, <code>shmget</code></>, <><code>CreatePipe</code>, <code>send</code></>],
        ]}
      />

      <h2>printf is not a system call: write vs printf</h2>
      <p>
        <code>write(1, buf, n)</code> is the system call: "send n bytes to file descriptor 1 (standard output) now".{" "}
        <code>printf</code> is a <em>library</em> function in libc. It formats your text into a buffer in your own memory and calls{" "}
        <code>write</code> later, to save system calls. When is later? On a terminal, at every newline. Into a pipe or a file, only
        when its buffer fills (a few KB: on macOS 4 KB for a file, 16 KB for a pipe) or the program exits.
      </p>
      <Code id="hello" file="hello.c" code={HELLO} />
      <Compare>
        <Side title="./hello (output is a terminal)">
          <Code id="hello-tty" file="Terminal" code={`$ ./hello`} output={`1. hello from printf
2. hello from write`} />
        </Side>
        <Side kind="bad" title="./hello | cat (output is a pipe)">
          <Code id="hello-pipe" file="Terminal" code={`$ ./hello | cat`} output={`2. hello from write
1. hello from printf`} />
        </Side>
      </Compare>
      <Flow
        caption={<>Why the order flips. Into a pipe, printf's line waits in the buffer; write goes straight to the kernel; the buffer is only written at exit.</>}
        chart={`flowchart LR
  P["printf: line 1"] --> B["stdio buffer<br/>in your memory"]
  B -- "terminal: at newline<br/>pipe: at exit" --> W1["write(1, line 1)"]
  W["write: line 2"] --> W2["write(1, line 2)<br/>immediately"]
  W1 --> K["kernel → pipe → cat"]
  W2 --> K`}
      />
      <Callout kind="trap" title="Trap: missing logs after a crash">
        <p>
          A C program that prints progress with <code>printf</code> and then crashes into a file or pipe loses the lines still in
          the buffer. Use <code>fprintf(stderr, …)</code> (unbuffered) or <code>fflush(stdout)</code> for debug output. The same
          buffering makes <code>fork</code> print lines twice in OS-3.
        </p>
      </Callout>

      <h2>Interrupts, traps, exceptions, signals</h2>
      <p>
        Four ways normal execution gets interrupted. The first three go <em>into the kernel</em> through the trap table; the fourth
        comes <em>out of the kernel</em> into your process. The key split is timing. An <strong>interrupt</strong> is{" "}
        <strong>asynchronous</strong>: a device raises it at any moment, unrelated to the instruction the CPU happens to be
        running. A <strong>trap</strong> or <strong>exception</strong> is <strong>synchronous</strong>: the current instruction
        causes it, so it happens at the same point on every run. Many textbooks (and Gate Smashers) call a trap a{" "}
        <strong>software interrupt</strong>, because 32-bit x86 Linux made system calls with the instruction <code>int 0x80</code>,
        literally "interrupt number 0x80"; ARM's <code>svc</code> means "supervisor call". Same idea, different names.
      </p>
      <Table
        head={["Event", "Who causes it", "Sync or async?", "Example in ReadNotes"]}
        rows={[
          ["Interrupt", "a hardware device (SSD, network card, timer)", "asynchronous: any time", "the SSD says \"your block is in RAM\"; the timer says \"this process's time slice is over\""],
          ["Trap (system call, \"software interrupt\")", "the program, on purpose (svc / syscall / int 0x80)", "synchronous: exactly at that instruction", "libc's read() asks the kernel for data"],
          ["Exception (fault)", "the program, by accident", "synchronous: exactly at the bad instruction", "a page fault when the JVM first touches new memory (fixed silently); divide by zero; priv.c's illegal instruction"],
          ["Signal", "the kernel, sometimes on behalf of another process", "either: Ctrl-C arrives any time; SIGSEGV comes from your own bad access", "SIGILL killed priv.c; Ctrl-C sends SIGINT; a bad pointer gives SIGSEGV"],
        ]}
      />
      <Flow
        caption={<>When notes.txt is not in RAM yet. The interrupt handler does <em>not</em> copy into <code>buf</code>: buf is an address in ReadNotes' memory, and when the interrupt fires the CPU is running some other process. It only marks ReadNotes Ready; the copy happens later, when ReadNotes runs again, still inside its <code>read()</code> call.</>}
        chart={`sequenceDiagram
  participant R as ReadNotes
  participant K as Kernel
  participant D as SSD
  R->>K: trap: read(fd, buf, 28)
  K->>D: start reading the block into the page cache
  K->>K: mark ReadNotes Blocked, switch to another process
  D->>K: interrupt (another process is running): block is in RAM
  K->>K: mark ReadNotes Ready, resume the interrupted process
  K->>K: later the scheduler picks ReadNotes
  K->>K: in ReadNotes' kernel context, copy 28 bytes to buf
  K->>R: return-from-trap, read() = 28`}
      />

      <h2>Signals: the kernel interrupting your program</h2>
      <p>
        A <strong>signal</strong> is a small numbered message the kernel delivers to a process. Common ones: SIGINT (2, Ctrl-C),
        SIGTERM (15, a polite "please stop" from <code>kill</code>), SIGKILL (9, cannot be caught or ignored), SIGSEGV (11, bad
        memory access), SIGCHLD (a child exited). Each has a <strong>default action</strong>, usually "terminate". A process can
        replace it with its own <strong>handler</strong> function, ignore the signal (<code>SIG_IGN</code>), or put the default
        back (<code>SIG_DFL</code>); SIGKILL and SIGSTOP can't be changed. The kernel marks the signal pending, and the next time
        the process returns to user mode it runs the handler first, then lets the program continue.
      </p>
      <Code id="sig" file="sig.c" code={SIG} output={`$ ./sig
pid 44854: working... press Ctrl-C
^Ccaught signal 2 (SIGINT): saving work, then exiting
$ echo exit status $?
exit status 0
$ sleep 30
^C
$ echo exit status $?
exit status 130`} note="Real session in zsh on macOS; the ^C is the terminal echoing the key. The terminal driver turned Ctrl-C into SIGINT for the foreground process. sig.c caught it and exited normally (0); sleep has no handler, so the default action killed it: 130 = 128 + signal 2. Real code uses sigaction(), the more precise form of signal()." />
      <Flow
        caption={<>How sig.c's Ctrl-C was delivered. The handler does not run the instant you press the key: the kernel marks the signal pending, and runs the handler on sig's next way back to user mode.</>}
        chart={`sequenceDiagram
  participant U as you (terminal)
  participant K as Kernel
  participant S as sig (pid 44854)
  S->>K: pause() system call, sig is Blocked
  U->>K: Ctrl-C, the terminal driver raises SIGINT
  K->>K: mark SIGINT pending for sig, make it Ready
  K->>S: on the way back to user mode, run on_sigint(2)
  S->>S: got = 2, the handler returns
  S->>S: pause() returns, while (!got) ends, printf, exit 0`}
      />
      <Callout kind="modern" title="Signals in the Java services you run">
        <p>
          <code>docker stop</code> and Kubernetes send SIGTERM, wait (10 s and 30 s by default), then send SIGKILL. The JVM turns
          SIGTERM and SIGINT into a clean exit that runs your <code>Runtime.addShutdownHook</code> threads (Spring Boot's graceful
          shutdown hangs off this), but <code>kill -9</code> skips every hook. In the shell lab (fork-exec lesson) you will need
          exactly this demo: the shell must survive Ctrl-C while the command it is running dies.
        </p>
      </Callout>

      <h2>Kinds of kernel</h2>
      <p>
        How much of the OS should run in kernel mode? A <strong>monolithic kernel</strong> puts everything there (scheduler,
        memory, file systems, drivers) as one big program, so a request is a plain function call: fast, but one buggy driver can
        crash the whole machine. A <strong>microkernel</strong> keeps only the bare minimum in kernel mode and runs file systems
        and drivers as ordinary user processes that talk by messages: safer, but every request costs extra trips through the
        kernel. Follow ReadNotes' <code>read()</code> through both, below.
      </p>
      <Table
        head={["Design", "What runs in kernel mode", "Strength", "Weakness", "Examples"]}
        rows={[
          ["Monolithic", "everything: scheduler, memory, file systems, drivers, networking", "fast: a request is a function call inside the kernel", "one bad driver can crash the whole machine", "Linux, FreeBSD"],
          ["Microkernel", "only the minimum: scheduling, memory, message passing", "drivers and file systems are user processes; a crash is contained", "every request becomes messages between processes: slower", "seL4, QNX (in cars), MINIX 3"],
          ["Hybrid", "a microkernel core with big services moved back in for speed", "a compromise", "complexity of both", "macOS XNU (Mach + BSD), Windows NT"],
        ]}
      />
      <Compare>
        <Side title="ReadNotes' read() on Linux (monolithic)">
          <Flow
            caption="One trap in, plain function calls inside the kernel, one return-from-trap out."
            chart={`flowchart LR
  R["ReadNotes"] -- "trap: read()" --> K["kernel: sys_read → VFS<br/>→ ext4 → SSD driver"]
  K -- "return-from-trap" --> R`}
          />
        </Side>
        <Side title="The same read() on a microkernel">
          <Flow
            caption="The file system and the driver are separate user processes. Each arrow is a message passed through the tiny kernel: four crossings instead of one."
            chart={`flowchart LR
  R["ReadNotes"] -- "message: read" --> FS["file-system<br/>process"]
  FS -- "message: get block" --> DR["disk-driver<br/>process"]
  DR -- "reply: block" --> FS
  FS -- "reply: 28 bytes" --> R`}
          />
        </Side>
      </Compare>

      <h2>Booting, briefly</h2>
      <p>
        <strong>Booting</strong> is how the machine gets from power-off to a running OS. RAM is empty at power-on, so a small
        program stored on the motherboard has to load the kernel step by step:
      </p>
      <Flow
        caption={<>Six steps from the power button to your shell. On a PC the firmware is UEFI (older ones: BIOS) and the bootloader is usually GRUB; a Mac uses Apple's Boot ROM and iBoot.</>}
        chart={`flowchart TD
  P["1. Power on"] --> F["2. Firmware (UEFI / BIOS)<br/>checks the hardware, finds the boot disk"]
  F --> B["3. Bootloader (GRUB)<br/>loads the kernel into RAM"]
  B --> K["4. Kernel starts<br/>sets up trap table, timer, memory, drivers"]
  K --> I["5. First process, PID 1<br/>(systemd on Linux)"]
  I --> L["6. Services, login screen, your shell"]`}
      />
      <p>
        Step 4 matters most for this course: the kernel installs the trap table and starts the timer <em>before</em> it runs
        any user program, so it can always get control back. Then it starts the first process, PID 1, which starts everything
        else:
      </p>
      <Code id="pid1" file="Terminal" code={`$ ps -p 1 -o pid,comm`} output={`  PID COMM
    1 /sbin/launchd`} note="Real output on macOS. On Ubuntu the same command shows systemd." />

      <Callout kind="do" title="Lab: watch the system calls (in your Linux lab)">
        <p>
          Copy <code>hello.c</code> and <code>ReadNotes.java</code> into the lab and run <code>strace ./hello</code>: near the end you
          see <code>write(1, "1. hello from printf\n", 21)</code> and <code>write(1, "2. hello from write\n", 20)</code>. Then run{" "}
          <code>strace ./hello &gt; out.txt</code> and see the order flip. (For Java, see the optional box below.)
        </p>
      </Callout>
      <Deep title="Optional: watch the JVM's system calls with strace">
      <Code id="strace-java" file="Terminal" code={`$ strace -f -e trace=openat,read java ReadNotes 2>&1 | grep -A2 notes.txt`} output={`[pid  4127] openat(AT_FDCWD, "notes.txt", O_RDONLY) = 5
[pid  4127] read(5, "buy milk\\nfinish OS lesson 1\\n", 28) = 28
[pid  4127] read(5, "", 1)              = 0`} note="Sample output on Ubuntu (ARM64); your pid and fd numbers will differ. -f follows the JVM's threads: main() runs in a thread, so lines carry [pid N]. The second read of 1 byte returning 0 is Java checking it reached the end of the file." />
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Into a file" tag="buffering" q={<>What is in <code>out.txt</code> after <code>./hello &gt; out.txt</code>?</>}>
        <p>
          <code>2. hello from write</code> then <code>1. hello from printf</code>. A file, like a pipe, makes stdout fully
          buffered: printf's line waits until exit, while write goes out at once.
        </p>
      </Trap>
      <Trap n={2} title="Is it a context switch?" tag="syscall" q={<>ReadNotes calls <code>getppid()</code>. Does the CPU switch to another process?</>}>
        <p>
          No. A system call is a <em>mode switch</em> (user → kernel → user) inside the same process. A <em>context switch</em>{" "}
          (the kernel saving this process's registers and resuming another one, step by step in the{" "}
          <a href="#/os/process">process lesson</a>) happens only if the call has to wait (a read from a slow disk) or the timer fires meanwhile.
        </p>
      </Trap>
      <Trap n={3} title="Jumping into the kernel yourself" tag="protection" q={<>A program finds the address of the kernel's <code>sys_read</code> and calls it like a normal function. What happens?</>}>
        <p>
          It crashes with a segmentation fault (SIGSEGV). Kernel memory is mapped as kernel-only, so a user-mode jump there is a
          fault. The only doors into the kernel are the trap-table entries, and the hardware picks them, not the program.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="What is the difference between user mode and kernel mode?">
        <p>
          <strong>Definition:</strong> two CPU privilege levels; kernel mode can run every instruction, user mode cannot run
          privileged ones (device I/O, page tables, interrupts). <strong>Mechanism:</strong> a mode bit in the CPU; a privileged
          instruction in user mode raises an exception, and the only ways into kernel mode are traps, exceptions and interrupts,
          all landing at addresses from the kernel's trap table. <strong>Trade-off:</strong> protection costs speed, since every
          crossing saves and restores state (about 80 ns for the cheapest call on our test laptop; it varies by machine). <strong>Real system:</strong> our priv.c
          was killed with SIGILL for one privileged instruction.
        </p>
      </QA>
      <QA level="basic" q="What is a system call? Walk through one.">
        <p>
          <strong>Definition:</strong> the interface through which a user program asks the kernel for a service it may not perform
          itself: files, processes, memory, network. <strong>Mechanism:</strong> the libc wrapper puts the call number and
          arguments in registers and executes a trap instruction; the CPU saves where it was (the PC) and the mode, switches to kernel mode and the kernel stack, and jumps through the
          trap table; the kernel checks the arguments, does the work, and returns with return-from-trap.{" "}
          <strong>Trade-off:</strong> each call is expensive, so libraries buffer (printf, BufferedReader). <strong>Real
          system:</strong> <code>Files.readString</code> ends in <code>openat</code> and <code>read</code>, visible with strace.
        </p>
      </QA>
      <QA level="mid" q="Interrupt vs trap vs exception vs signal?">
        <p>
          <strong>Definition:</strong> an interrupt comes from hardware at any time; a trap is a deliberate instruction (system
          call); an exception is an accidental fault in the current instruction; a signal is the kernel notifying a process.{" "}
          <strong>Mechanism:</strong> the first three enter the kernel through the trap table; a signal is delivered when the
          process returns to user mode, running its handler or the default action. <strong>Trade-off:</strong> some faults are
          normal and invisible (a page fault loads a page), others turn into signals (SIGSEGV). <strong>Real system:</strong> the
          SSD's interrupt wakes ReadNotes; Ctrl-C becomes SIGINT; priv.c's exception became SIGILL.
        </p>
      </QA>
      <QA level="mid" q="Monolithic kernel vs microkernel?">
        <p>
          <strong>Definition:</strong> a monolithic kernel runs all OS services in kernel mode; a microkernel keeps only scheduling,
          memory and message passing there and runs drivers and file systems as user processes. <strong>Mechanism:</strong> in a
          microkernel a read becomes messages: app → file-system process → disk-driver process. <strong>Trade-off:</strong>{" "}
          speed and simplicity of calls versus fault isolation and a small, verifiable core. <strong>Real system:</strong> Linux is
          monolithic (with loadable modules); seL4 is formally verified; macOS's XNU is a hybrid of Mach and BSD.
        </p>
      </QA>
      <QA level="adv" q="Why must the kernel set up the timer interrupt before running any program?">
        <p>
          <strong>Definition:</strong> the timer interrupt is how the kernel takes the CPU back. <strong>Mechanism:</strong> a
          user program runs directly on the CPU; if it loops forever and never makes a system call, nothing else would ever run the
          kernel. The timer interrupt fires every few milliseconds and enters the kernel, so the scheduler can switch processes.{" "}
          <strong>Trade-off:</strong> more frequent ticks mean fairer sharing but more overhead (Linux uses "tickless" modes to
          avoid ticks when idle). <strong>Real system:</strong> this is OSTEP's "limited direct execution", the subject of the{" "}
          <a href="#/os/process">process lesson</a>.
        </p>
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Predict, then run: printf, write, printf"
        hint={<>printf without a newline stays in the buffer even on a terminal. When does the buffer go out?</>}
        solution={
          <>
            <Code id="ex-ab-run" file="Terminal" code={`$ ./ab
$ ./ab | cat`} output={`B
AC
B
AC`} note="Real runs on macOS (the first on a terminal). The same both ways: 'A' waits in printf's buffer, write sends B at once, and printf's newline (terminal) or the exit (pipe) flushes AC." />
          </>
        }
      >
        <p>Write <code>ab.c</code> and predict its output on a terminal and with <code>| cat</code>. Then run it both ways.</p>
        <Code id="ex-ab" file="ab.c" code={AB} />
      </Exercise>
      <Exercise
        title="Classify each event"
        solution={
          <Table
            head={["Event", "Kind", "Why"]}
            rows={[
              ["you press a key", "interrupt", "the keyboard (hardware) raises it at any moment: asynchronous"],
              [<>a program calls <code>getpid()</code></>, "trap (system call)", "on purpose, at that instruction; category: information maintenance"],
              ["integer divide by zero", "exception", "by accident, at that instruction: synchronous"],
              ["Ctrl-C reaches a running program", "signal (SIGINT)", "the kernel notifies the process; it started as a keyboard interrupt"],
              ["the timer fires every 4 ms", "interrupt", "hardware, asynchronous: how the kernel gets the CPU back"],
              [<>a program reads <code>*NULL</code></>, "exception, then a signal", "the fault enters the kernel, which sends SIGSEGV"],
              [<>a program calls <code>pipe()</code></>, "trap (system call)", "category: communication"],
            ]}
          />
        }
      >
        <p>
          For each, say whether it is an interrupt, a trap, an exception or a signal (for a system call, also name its category):
          a key press; <code>getpid()</code>; divide by zero; Ctrl-C; the timer; reading <code>*NULL</code>; <code>pipe()</code>.
        </p>
      </Exercise>
      <Exercise
        title="Write it: a SIGTERM handler"
        hint={<>Copy sig.c's shape: a flag of type <code>volatile sig_atomic_t</code>, a tiny handler, and <code>pause()</code> in a loop. Test with <code>kill &lt;pid&gt;</code> (it sends SIGTERM).</>}
        solution={
          <Code id="ex-term" file="term.c" code={TERM} output={`$ ./term &
pid 65413: running, send me SIGTERM
$ kill 65413
got SIGTERM: cleaning up, exit 0`} note="Real run on macOS; your pid will differ. This is what docker stop and Kubernetes give your service: a SIGTERM first, a chance to clean up, then SIGKILL." />
        }
      >
        <p>
          Write <code>term.c</code>: it prints its pid, waits, and when it receives SIGTERM it prints "got SIGTERM: cleaning up"
          and exits with status 0.
        </p>
      </Exercise>

      <Callout kind="do" title="Optional extras">
        <p>
          Read OSTEP chapter 2 (Introduction to Operating Systems). Watch Mythili Vutukuru's lecture 1 (
          <a href="https://www.youtube.com/playlist?list=PLDW872573QAb4bj0URobvQTD41IV6gRkx">playlist</a>) or, in Hindi, Gate
          Smashers' L-1.x introduction videos (
          <a href="https://www.youtube.com/playlist?list=PLxCzCOWd7aiGz9donHRrE9I3Mwn6XdP8p">playlist</a>). In the lab, run{" "}
          <code>strace -c ls</code> to count system calls by type, and draw the Stepper's eight boxes on paper from memory.
        </p>
      </Callout>

      <Recap
        items={[
          <>Three jobs: virtualization (own CPU and memory), concurrency (safe sharing), persistence (data survives).</>,
          <>User mode can't run privileged instructions; trying one is an exception, and the kernel kills the process (SIGILL).</>,
          <>A system call is a deliberate trap: registers hold the number and arguments, the CPU saves its PC and mode and jumps through the trap table, return-from-trap comes back. Five kinds: process, file, device, information, communication.</>,
          <>A system call costs tens of times more than a function call (80 ns vs 2 ns on our test laptop), so libraries buffer: printf writes at newline (terminal) or at exit (pipe or file).</>,
          <>Interrupt = hardware, asynchronous. Trap (a "software interrupt") = on purpose, exception = by accident: both synchronous. Signal = kernel to process; catch it with a handler, except SIGKILL.</>,
          <>OS types: batch, time-sharing, real-time, distributed. Linux is monolithic, seL4 is a microkernel, macOS and Windows are hybrids. Boot: firmware → bootloader → kernel → PID 1.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can draw user program → libc → trap → kernel handler → hardware → return-from-trap for <code>Files.readString</code>, naming what the hardware saves.</>,
          <>You can explain why <code>./hello | cat</code> prints the lines in the other order.</>,
          <>You can give one example each of an interrupt, a trap, an exception and a signal, and say which are synchronous.</>,
          <>You wrote a SIGINT handler, pressed Ctrl-C, and can explain why plain <code>sleep</code> exits with status 130.</>,
          <>You can name the three jobs of an OS and the three kinds of kernel, with one real example each.</>,
        ]}
      />
    </>
  );
}

export const OS_START: CoreLesson[] = [
  {
    id: "setup",
    title: "Set up your Linux lab",
    module: "OS-0/1 · Setup & the big picture",
    step: "OS-0",
    tier: 1,
    lede: "One Ubuntu Linux environment (WSL2 on Windows, native on Linux, a small VM on a Mac) with gcc, gdb, valgrind and strace, plus the OSTEP simulators.",
    Body: SetupBody,
  },
  {
    id: "what-is-os",
    title: "What an OS does",
    module: "OS-0/1 · Setup & the big picture",
    step: "OS-1",
    tier: 1,
    lede: "Follow one Files.readString call from Java down to the SSD and back: user and kernel mode, system calls, traps, interrupts and signals.",
    Body: WhatIsOsBody,
  },
];
