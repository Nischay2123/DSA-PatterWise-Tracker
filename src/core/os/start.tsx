import { Arrow, Box, Callout, Code, Compare, Deep, Exercise, Flow, Later, OSTabs, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Svg, T, Table, Trap } from "../../oop/kit";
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
        <strong>Booting</strong> is how the machine gets from power-off to a running OS: firmware → bootloader → kernel → PID 1.
        The full walkthrough is in the next lesson, <a href="#/os/how-cpu-works">How a CPU runs your program, and how a computer boots</a>.
      </p>
      <p>
        One point matters for this lesson: the kernel installs the trap table and starts the timer <em>before</em> it runs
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

/* ------------------------------------------------------------------ */
/* Lesson 3: how a CPU runs a program, and how a computer boots        */
/* ------------------------------------------------------------------ */

const TOTAL_C = `int price = 80;
int tax = 20;
int total;

int main(void) {
    total = price + tax;   // the one line this lesson follows
    return total;
}`;

const TOY = `LOAD  R1, [100]     ; address 0:  R1 = price
LOAD  R2, [104]     ; address 4:  R2 = tax
ADD   R3, R1, R2    ; address 8:  R3 = R1 + R2
STORE R3, [108]     ; address 12: total = R3`;

const TOTAL_ASM = `ldr  w8, [x8, _price@PAGEOFF]   ; load price into register w8
ldr  w9, [x9, _tax@PAGEOFF]     ; load tax into register w9
add  w9, w8, w9                 ; w9 = w8 + w9  (the ALU adds)
str  w9, [x8]                   ; store w9 into total`;

const ROWCOL = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <time.h>

#define N 4096                      // 4096 x 4096 ints = 64 MB, far bigger than any cache

static double now_ms(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return ts.tv_sec * 1e3 + ts.tv_nsec / 1e6;
}

int main(void) {
    int *a = malloc(sizeof(int) * N * N);
    for (long i = 0; i < (long)N * N; i++) a[i] = 1;

    long sum = 0;
    double t0 = now_ms();
    for (int r = 0; r < N; r++)         // row by row: next int is the next address
        for (int c = 0; c < N; c++)
            sum += a[r * N + c];
    double t1 = now_ms();
    for (int c = 0; c < N; c++)         // column by column: jump 16 KB every step
        for (int r = 0; r < N; r++)
            sum += a[r * N + c];
    double t2 = now_ms();

    printf("sum = %ld\n", sum);
    printf("row by row:       %6.1f ms\n", t1 - t0);
    printf("column by column: %6.1f ms\n", t2 - t1);
    free(a);
    return 0;
}`;

// One row per box the CPU and memory hold; `s` = the state after a step.
type CpuState = { pc: string; ir: string; dec: string; bus: string; r1: string; r2: string; r3: string; total: string };
const CPU_HEAD = ["box", "value"];
const cpuRows = (s: CpuState) => [
  ["PC", s.pc],
  ["IR", s.ir],
  ["decoded", s.dec],
  ["bus", s.bus],
  ["R1", s.r1],
  ["R2", s.r2],
  ["R3", s.r3],
  ["mem[100] price", "80"],
  ["mem[104] tax", "20"],
  ["mem[108] total", s.total],
];
const S0: CpuState = { pc: "0", ir: "—", dec: "—", bus: "—", r1: "—", r2: "—", r3: "—", total: "—" };
const S1: CpuState = { ...S0, pc: "4", ir: "LOAD R1, [100]", bus: "instruction from 0" };
const S2: CpuState = { ...S1, dec: "load · R1 · from 100", bus: "—" };
const S3: CpuState = { ...S2, bus: "80 from 100" };
const S4: CpuState = { ...S3, bus: "—", r1: "80" };
const S5: CpuState = { ...S4, pc: "8", ir: "LOAD R2, [104]", dec: "load · R2 · from 104", r2: "20" };
const S6: CpuState = { ...S5, pc: "12", ir: "ADD R3, R1, R2", dec: "add · R1 + R2 → R3", r3: "100" };
const S7: CpuState = { ...S6, pc: "16", ir: "STORE R3, [108]", dec: "store · R3 · to 108", bus: "100 to 108", total: "100" };

const BOOT_HEAD = ["#", "stage", "who is running", "status"];
const bootRows = (done: number) =>
  [
    ["1", "power supply settles", "nothing yet: the CPU is held in reset"],
    ["2", "CPU starts at the reset address", "the CPU, reading the firmware chip"],
    ["3", "POST: check and set up hardware", "firmware (UEFI or BIOS)"],
    ["4", "find the boot device", "firmware"],
    ["5", "bootloader loads kernel + initramfs", "GRUB or Windows Boot Manager"],
    ["6", "kernel sets up memory, traps, drivers", "kernel"],
    ["7", "first process, PID 1", "systemd (Linux)"],
    ["8", "services start", "systemd and the services"],
    ["9", "login screen", "display manager, then you"],
  ].map((r, i) => [r[0], r[1], r[2], i < done ? "✓ done" : i === done ? "running…" : "—"]);

// The CPU and memory as boxes, with the tiny program loaded.
function CpuSvg() {
  return (
    <Svg w={680} h={270} label="A CPU (control unit, PC, IR, registers, ALU) connected to RAM by a bus">
      <rect className="sv-zone" x={6} y={6} width={428} height={258} rx={10} />
      <T x={16} y={24} kind="lab" anchor="start">CPU</T>
      <Box x={20} y={36} w={150} h={70} title="control unit" sub={["reads the IR,", "runs the steps"]} mono={false} />
      <Box x={185} y={36} w={85} h={70} tone="accent" title="PC" sub={["0"]} />
      <Box x={283} y={36} w={142} h={70} title="IR" sub={["—"]} />
      <Box x={20} y={130} w={200} h={110} tone="blue" title="registers" sub={["R1 = —", "R2 = —", "R3 = —"]} />
      <Box x={245} y={130} w={180} h={110} tone="green" title="ALU" sub={["adds, subtracts,", "compares"]} mono={false} />
      <Arrow from={[220, 175]} to={[243, 175]} />
      <rect className="sv-zone" x={456} y={6} width={218} height={258} rx={10} />
      <T x={466} y={24} kind="lab" anchor="start">RAM (memory)</T>
      <Box x={466} y={36} w={198} h={216} sub={["0   LOAD R1, [100]", "4   LOAD R2, [104]", "8   ADD R3, R1, R2", "12  STORE R3, [108]", "…", "100 price = 80", "104 tax = 20", "108 total = ?"]} />
      <Arrow from={[434, 120]} to={[464, 120]} label="bus" labelAt={[449, 110]} />
      <Arrow from={[464, 150]} to={[436, 150]} />
    </Svg>
  );
}

function HowCpuWorksBody() {
  return (
    <>
      <Scenario
        title="One line of C, total = price + tax, from the power button to the answer"
        cast={[
          ["total.c", <>a tiny program: <code>total = price + tax</code> with price = 80 and tax = 20</>],
          ["CPU", "the chip that runs instructions, one tiny step at a time"],
          ["RAM", "memory: holds the program's instructions and its variables price, tax and total"],
          ["clock", "a signal that ticks billions of times a second; each tick moves the CPU one step"],
          ["firmware", "a small program stored on a chip on the motherboard; it runs first when you press power"],
        ]}
      >
        <p>
          An interviewer asks three things: how does a CPU run an instruction, what does 3 GHz mean, and what happens when you press
          the power button? This lesson answers all three with one tiny program. First we follow <code>total = price + tax</code>{" "}
          through the CPU. Then we time it with the clock, speed it up with a pipeline and caches, and finally go back to the start:
          how the computer got from "off" to running it at all.
        </p>
      </Scenario>
      <Code id="total-c" file="total.c" code={TOTAL_C} output={`$ clang total.c -o total && ./total; echo "exit $?"
exit 100`} note="Real run on an Apple M4 Mac. main returns total, so the exit status shows 80 + 20 = 100." />

      <h2>What a CPU is made of</h2>
      <p>
        The CPU cannot run C. The compiler turns each C line into <strong>machine instructions</strong>: tiny commands like
        "load a number from memory" or "add two numbers". Our one line becomes four of them. Written out as text, instructions are called <strong>assembly language</strong>. The CPU runs instructions one after
        another, and it has only a few parts to do it with.
      </p>
      <Table
        head={["Part", "What it is", "In our program"]}
        rows={[
          ["Registers", "a handful of tiny, very fast storage slots inside the CPU (ARM64 has 31 general ones, each 8 bytes)", "R1 holds price, R2 holds tax, R3 holds the sum"],
          ["ALU (arithmetic logic unit)", "the circuit that does the maths and comparisons", "computes 80 + 20"],
          ["Control unit", "reads each instruction and tells the other parts what to do, step by step", "sees ADD and sends R1 and R2 to the ALU"],
          ["PC (program counter)", "a register holding the address of the next instruction", "starts at 0, then 4, 8, 12, 16"],
          ["IR (instruction register)", "holds the instruction being worked on right now", "LOAD R1, [100]"],
        ]}
      />
      <p>
        Outside the CPU sits <strong>RAM</strong> (memory): a huge row of numbered bytes. Each number is an{" "}
        <strong>address</strong>. Both the program's instructions and its variables live there. The CPU and RAM are joined by a{" "}
        <strong>bus</strong>: a set of wires that carries an address one way and data back.
      </p>
      <CpuSvg />
      <p>
        Here are the four instructions. This is a made-up, simplified instruction set so it is easy to read; real ones look very
        similar (see the box below). Each instruction is 4 bytes long, so they sit at addresses 0, 4, 8 and 12.
      </p>
      <Code id="toy-intro" file="total.txt (toy assembly)" lang="text" code={TOY} />
      <Deep title="The real instructions clang made for total = price + tax (ARM64)">
        <p>
          <code>clang -O0 -S total.c</code> prints the real assembly. Below are the four lines for our C line, from an Apple M4
          (ARM64). <code>ldr</code> is load, <code>str</code> is store, and <code>w8</code>, <code>w9</code> are registers. The
          lines that set up <code>x8</code> and <code>x9</code> with the variables' addresses are left out.
        </p>
        <Code id="total-asm" file="total.txt (clang -O0 -S, ARM64, excerpt)" lang="text" code={TOTAL_ASM} />
      </Deep>
      <Deep title="CISC vs RISC, in one line">
        <p>
          ARM64 is <strong>RISC</strong> (few, simple, fixed-size instructions, like our toy); x86-64 is <strong>CISC</strong>
          (many, variable-length instructions, some doing a load and an add at once), but modern x86 chips decode each one into
          RISC-like <strong>micro-ops</strong> inside, so both end up running simple steps.
        </p>
      </Deep>

      <h2>Fetch, decode, execute, write back</h2>
      <p>
        The CPU runs every instruction with the same four steps, called the <strong>instruction cycle</strong>.{" "}
        <strong>Fetch:</strong> read the instruction at the address in the PC into the IR, and move the PC on to the next one.{" "}
        <strong>Decode:</strong> the control unit works out what the instruction means. <strong>Execute:</strong> do it (the ALU
        adds, or memory is read). <strong>Write back:</strong> put the result where it belongs.
      </p>
      <Callout kind="analogy" title="A cook with a recipe">
        <p>
          The PC is the cook's finger on the recipe line. Fetch: read the line. Decode: understand "add the tax to the price".
          Execute: do it. Write back: put the result in the bowl. Then the finger moves to the next line. A CPU does this billions
          of times a second.
        </p>
      </Callout>
      <Stepper code="toy" after={<Code id="toy" file="total.txt (toy assembly)" lang="text" code={TOY} />}>
        <Step caption={<>Before we start. The program and data are in RAM, the PC is 0, and the registers are empty.</>}>
          <Rows title="CPU and memory" head={CPU_HEAD} rows={cpuRows(S0)} />
        </Step>
        <Step line={1} caption={<><b>Fetch.</b> The CPU sends the PC's address (0) on the bus, and the instruction comes back into the IR. The PC moves on by 4, to 4, so it already points at the next instruction.</>}>
          <Rows title="CPU and memory" head={CPU_HEAD} rows={cpuRows(S1)} hl={[1, 2, 4]} />
        </Step>
        <Step line={1} caption={<><b>Decode.</b> The control unit splits the instruction into its parts: the operation (load), the destination (R1) and the memory address (100).</>}>
          <Rows title="CPU and memory" head={CPU_HEAD} rows={cpuRows(S2)} hl={[3]} />
        </Step>
        <Step line={1} caption={<><b>Execute.</b> For a load, "doing it" means reading memory: the CPU sends address 100 on the bus and the value 80 comes back.</>}>
          <Rows title="CPU and memory" head={CPU_HEAD} rows={cpuRows(S3)} hl={[4, 8]} />
        </Step>
        <Step line={1} caption={<><b>Write back.</b> 80 goes into R1. Instruction 1 is done. Now the cycle starts again at the PC, which is 4.</>}>
          <Rows title="CPU and memory" head={CPU_HEAD} rows={cpuRows(S4)} hl={[5]} />
        </Step>
        <Step line={2} caption={<>Instruction 2, all four steps: fetch from address 4 (PC becomes 8), decode, read address 104, write 20 into R2.</>}>
          <Rows title="CPU and memory" head={CPU_HEAD} rows={cpuRows(S5)} hl={[1, 2, 3, 6]} />
        </Step>
        <Step line={3} caption={<>Instruction 3: fetch from address 8 (PC becomes 12). Execute is the ALU's job this time: 80 + 20 = 100, no memory needed. Write back puts 100 in R3.</>}>
          <Rows title="CPU and memory" head={CPU_HEAD} rows={cpuRows(S6)} hl={[1, 2, 3, 7]} />
        </Step>
        <Step line={4} caption={<>Instruction 4: fetch from address 12 (PC becomes 16). Execute sends 100 on the bus to address 108. <code>total</code> is now 100 in memory: our C line is finished.</>}>
          <Rows title="CPU and memory" head={CPU_HEAD} rows={cpuRows(S7)} hl={[1, 2, 3, 4, 10]} />
        </Step>
      </Stepper>

      <h3>A jump changes the PC</h3>
      <p>
        Normally fetch just adds 4 to the PC. A <strong>jump</strong> (or branch) instruction writes a new address into the PC
        instead. That one trick gives you <code>if</code>, loops and function calls. Suppose the next C line were{" "}
        <code>if (total &gt; 99) discount();</code> and <code>discount</code> starts at address 40:
      </p>
      <Rows
        head={["instruction at 16", "R3", "PC after it"]}
        rows={[
          ["BGT R3, 99, 40   (if R3 > 99, jump to 40)", "100", "40: the jump is taken, discount() runs next"],
          ["the same, if R3 were 50", "50", "20: not taken, the PC just moved on by 4"],
        ]}
        note="BGT = branch if greater than. A loop is a jump backwards to an earlier address."
      />

      <h2>The clock: what 3 GHz means</h2>
      <p>
        How does the CPU know when to do the next step? A <strong>clock</strong>: a crystal-driven signal that ticks at a fixed
        rate. Each tick is one <strong>clock cycle</strong>, and on each tick every part of the CPU moves one step forward. The{" "}
        <strong>clock rate</strong> is how many ticks happen per second, measured in hertz (Hz).
      </p>
      <Table
        head={["Step", "Working"]}
        rows={[
          ["3 GHz", "3 giga-hertz = 3 × 10⁹ = 3,000,000,000 cycles every second"],
          ["one cycle", "1 ÷ 3,000,000,000 s = 0.000 000 000 333 s ≈ 0.33 ns (a nanosecond, ns, is a billionth of a second)"],
          ["our 4 instructions", "if each takes 4 cycles (one per step): 4 × 4 = 16 cycles × 0.33 ns ≈ 5.3 ns"],
          ["a feel for it", "light travels only about 10 cm in 0.33 ns (3 × 10⁸ m/s × 0.33 × 10⁻⁹ s ≈ 0.1 m)"],
        ]}
      />
      <Rows
        title="our 4 instructions on the clock, 4 ticks each (F = fetch, D = decode, E = execute, W = write back)"
        head={["instruction", ...Array.from({ length: 16 }, (_, i) => `c${i + 1}`)]}
        rows={[
          ["LOAD R1, [100]", "F", "D", "E", "W", ...Array(12).fill("")],
          ["LOAD R2, [104]", ...Array(4).fill(""), "F", "D", "E", "W", ...Array(8).fill("")],
          ["ADD R3, R1, R2", ...Array(8).fill(""), "F", "D", "E", "W", ...Array(4).fill("")],
          ["STORE R3, [108]", ...Array(12).fill(""), "F", "D", "E", "W"],
          ["time at end of tick (ns)", ...Array.from({ length: 16 }, (_, i) => ((i + 1) / 3).toFixed(2))],
        ]}
        note="Each column is one tick of a 3 GHz clock = 0.33 ns. 16 ticks × 0.33 ns ≈ 5.3 ns for total = price + tax, if memory answered instantly. In reality the first LOAD misses the cache and waits about 300 cycles (≈ 100 ns); see the memory section below. The pipeline section overlaps these rows."
      />
      <Callout kind="rule" title="Cycle time = 1 ÷ clock rate">
        <p>
          1 GHz → 1 ns. 2 GHz → 0.5 ns. 3 GHz → 0.33 ns. 4 GHz → 0.25 ns. A faster clock means a shorter cycle.
        </p>
      </Callout>

      <h3>Why GHz alone doesn't tell you speed</h3>
      <p>
        GHz says how often the CPU takes a step. It does not say how much work each step does, or how often the CPU sits waiting.
        Three things matter as much as the clock:
      </p>
      <Points>
        <li><strong>Work per cycle.</strong> <strong>IPC</strong> (instructions per cycle) is how many instructions finish per tick on average. Its flip side is <strong>CPI</strong> (cycles per instruction) = 1 ÷ IPC. A clever design at 3 GHz can finish more per second than a simple one at 4 GHz.</li>
        <li><strong>Cores.</strong> A <strong>core</strong> is one complete CPU (its own PC, registers, ALU). A chip with 8 cores can run 8 programs at the same moment. The GHz number is per core. Many chips also run 2 <strong>hardware threads</strong> per core (SMT, which Intel calls Hyper-Threading): two PCs and two register sets share one core's ALUs, so one fills the gaps while the other waits for memory. That gains tens of percent, not 2×, which is why "8 cores / 16 threads" is not the same as 16 cores.</li>
        <li><strong>Memory waits.</strong> Fetching from RAM takes around 100 ns, which is about 300 cycles at 3 GHz. While the CPU waits for data, its fast clock does nothing useful.</li>
      </Points>
      <p>
        These combine into one formula. It is the standard way to compare CPUs on the same program:
      </p>
      <Callout kind="rule" title="CPU time = instructions × CPI ÷ clock rate">
        <p>
          Instructions: how many the program runs. CPI: average cycles per instruction. Clock rate: cycles per second. The first two
          multiply to "total cycles"; dividing by cycles per second gives seconds.
        </p>
      </Callout>
      <Table
        head={["", "CPU A", "CPU B"]}
        rows={[
          ["clock rate", "4 GHz", "3 GHz"],
          ["CPI (cycles per instruction)", "2 (IPC 0.5)", "1 (IPC 1)"],
          ["program", "6 billion instructions", "the same 6 billion"],
          ["total cycles", "6 × 10⁹ × 2 = 12 × 10⁹", "6 × 10⁹ × 1 = 6 × 10⁹"],
          ["CPU time", "12 × 10⁹ ÷ 4 × 10⁹ = 3 s", "6 × 10⁹ ÷ 3 × 10⁹ = 2 s"],
        ]}
      />
      <p>
        CPU B has the slower clock but finishes in 2 s instead of 3 s: it is 1.5× faster, because it does twice the work per
        cycle. That is why a 3.5 GHz laptop chip from this year can beat a 4.5 GHz chip from ten years ago.
      </p>
      <Deep title="Why clocks stopped getting faster around 2005">
        <p>
          A chip's power use grows roughly with clock rate × voltage², and higher clocks need higher voltage. Past about 4 GHz the
          heat becomes hard to remove from a small chip (the "power wall"). So makers spent their extra transistors on more cores,
          bigger caches and higher IPC instead. Modern CPUs also change their clock all the time: a laptop may idle around 1 GHz to
          save battery and boost above 4 GHz for a short burst ("turbo"), until it gets too hot.
        </p>
      </Deep>
      <OSTabs
        title="See your own CPU"
        mac={
          <>
            <Code id="cpu-mac" file="Terminal" code={`sysctl -n machdep.cpu.brand_string hw.ncpu hw.cachelinesize`} output={`Apple M4
10
128`} note="Real output on an Apple M4: 10 cores, 128-byte cache lines. Apple Silicon doesn't report its clock rate through sysctl." />
          </>
        }
        windows={
          <p>
            Open Task Manager (Ctrl+Shift+Esc) → <em>Performance</em> → <em>CPU</em>. It shows the model, the base speed in GHz, the
            current speed, the number of cores, and the L1, L2 and L3 cache sizes. Inside WSL, <code>lscpu</code> works too.
          </p>
        }
        linux={
          <Code id="cpu-linux" file="Terminal" code={`lscpu | grep -E "Model name|^CPU\\(s\\)|MHz|cache"`} note="Shows the model, number of CPUs, clock rates in MHz and cache sizes. Output depends on your machine." />
        }
      />

      <h2>Pipelining: an assembly line for instructions</h2>
      <p>
        In our walk-through, the fetch part of the CPU sat idle while the ALU was adding. That is wasteful. A{" "}
        <strong>pipeline</strong> fixes it like a factory assembly line: while one instruction is being executed, the next one is
        being decoded, and the one after that is being fetched. Each instruction still needs every step, but several are in flight
        at once.
      </p>
      <p>
        The classic textbook pipeline has 5 stages, one cycle each. It splits our "execute" into two parts:{" "}
        <strong>IF</strong> (instruction fetch), <strong>ID</strong> (instruction decode and read registers),{" "}
        <strong>EX</strong> (execute in the ALU), <strong>MEM</strong> (read or write memory, for loads and stores) and{" "}
        <strong>WB</strong> (write back to a register).
      </p>
      <Rows
        title="our 4 instructions in a 5-stage pipeline (c1 = cycle 1)"
        head={["instruction", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"]}
        rows={[
          ["LOAD R1, [100]", "IF", "ID", "EX", "MEM", "WB", "", "", ""],
          ["LOAD R2, [104]", "", "IF", "ID", "EX", "MEM", "WB", "", ""],
          ["ADD R3, R1, R2", "", "", "IF", "ID", "EX", "MEM", "WB", ""],
          ["STORE R3, [108]", "", "", "", "IF", "ID", "EX", "MEM", "WB"],
        ]}
        note="Without a pipeline: 4 instructions × 5 cycles = 20 cycles. With it: 5 cycles for the first, then one more per instruction = 5 + 3 = 8 cycles."
      />
      <p>
        Each single instruction still takes 5 cycles from start to end. What improves is how many finish per second: once the
        pipeline is full, one instruction finishes every cycle. For n instructions on a k-stage pipeline the time is k + (n − 1)
        cycles instead of k × n. For 1,000 instructions that is 1,004 cycles instead of 5,000: almost 5× faster.
      </p>
      <h3>Stalls: when the line has to wait</h3>
      <p>
        Look at ADD in the table. It wants to use R2 in cycle 5, but the LOAD before it only gets 20 from memory in cycle 5 itself.
        ADD cannot add a number that isn't there yet. This clash is a <strong>hazard</strong>, and the CPU handles it by making ADD
        wait one cycle: a <strong>stall</strong> (also called a bubble).
      </p>
      <Rows
        title="the same program with one stall"
        head={["instruction", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9"]}
        rows={[
          ["LOAD R1, [100]", "IF", "ID", "EX", "MEM", "WB", "", "", "", ""],
          ["LOAD R2, [104]", "", "IF", "ID", "EX", "MEM", "WB", "", "", ""],
          ["ADD R3, R1, R2", "", "", "IF", "ID", "wait", "EX", "MEM", "WB", ""],
          ["STORE R3, [108]", "", "", "", "IF", "wait", "ID", "EX", "MEM", "WB"],
        ]}
        hl={[3]}
        note="The CPU passes the 20 straight from the end of LOAD's MEM stage into ADD's EX stage (called forwarding), so only one cycle is lost: 9 cycles instead of 8."
      />
      <Deep title="The three kinds of hazard">
      <Table
        head={["Hazard", "In plain words", "Fix"]}
        rows={[
          ["Data hazard", "an instruction needs a result that isn't ready yet (our ADD)", "forwarding, or a stall"],
          ["Control hazard", "after a jump, the pipeline already fetched the wrong next instructions", "guess the jump's direction (branch prediction); throw away the wrong work"],
          ["Structural hazard", "two instructions need the same piece of hardware in the same cycle", "duplicate the hardware (separate instruction and data caches)"],
        ]}
      />
      </Deep>
      <Deep title="Branch prediction">
        <p>
          A real pipeline fetches a new instruction every cycle, but it only learns whether a jump is taken a few stages later. Rather
          than wait, the CPU <strong>predicts</strong> the outcome from what that same jump did recently, and runs ahead on its guess.
        </p>
        <p>
          A correct guess costs nothing. A wrong guess means the instructions fetched after the jump are thrown away (the pipeline is{" "}
          <strong>flushed</strong>), which costs roughly 10–20 cycles on a modern deep pipeline. Loops are easy to predict ("taken"
          every time except the last); an <code>if</code> on random data is not. That is why code that branches on random values can
          run several times faster once the data is sorted: the branch becomes predictable.
        </p>
        <p>
          Modern CPUs go further: they run instructions out of order when the inputs are ready, and start several instructions per
          cycle. That is how real IPC goes above 1, and how a CPU at the same GHz gets faster from one generation to the next.
        </p>
      </Deep>

      <h2>The memory hierarchy: why the CPU keeps copies close</h2>
      <p>
        The PC moves fast, but RAM is far away: about 100 ns per trip, which is 300 cycles at 3 GHz. If every LOAD went to RAM,
        the CPU would spend almost all its time waiting. So CPUs keep small, fast copies of recently used memory close by, in{" "}
        <strong>caches</strong>. There are usually three levels, L1 (smallest, fastest) to L3 (biggest, slowest).
      </p>
      <Table
        head={["Level", "Typical size", "Typical time to read", "≈ cycles at 3 GHz"]}
        rows={[
          ["Registers", "a few hundred bytes", "≈ 0.3 ns", "1"],
          ["L1 cache (per core)", "32–192 KB", "≈ 1 ns", "≈ 3–4"],
          ["L2 cache", "256 KB – 16 MB", "≈ 4 ns", "≈ 12"],
          ["L3 cache (shared by cores)", "8–64 MB", "≈ 15 ns", "≈ 45"],
          ["RAM", "8–64 GB", "≈ 100 ns", "≈ 300"],
          ["SSD (NVMe)", "0.5–4 TB", "≈ 100 µs (100,000 ns)", "≈ 300,000"],
          ["Hard disk", "1–20 TB", "≈ 5 ms (5,000,000 ns)", "≈ 15,000,000"],
        ]}
      />
      <p>
        These are rough orders of magnitude, not exact figures: real numbers vary by chip and generation. What matters is the
        pattern: each step down is several times to a thousand times slower, and much bigger. Numbers this small are hard to feel,
        so stretch time.
      </p>
      <Rows
        title="if one cycle (0.33 ns) took one second"
        head={["Reading from", "≈ cycles", "would feel like"]}
        rows={[
          ["a register", "1", "1 second"],
          ["L1 cache", "3", "3 seconds"],
          ["L2 cache", "12", "12 seconds"],
          ["L3 cache", "45", "45 seconds"],
          ["RAM", "300", "5 minutes"],
          ["SSD", "300,000", "about 3.5 days"],
          ["hard disk", "15,000,000", "about 6 months"],
        ]}
        note="Each row = cycles × 1 s. 300 s = 5 min; 300,000 s ÷ 86,400 s per day ≈ 3.5 days; 15,000,000 s ÷ 86,400 ≈ 174 days."
      />
      <Flow
        caption={<>A LOAD checks each level in turn. A <strong>cache hit</strong> stops early; a <strong>cache miss</strong> goes one level further down, and the data is copied into the faster levels on the way back.</>}
        chart={`flowchart LR
  C["CPU: LOAD R1, [100]"] --> L1{"in L1?"}
  L1 -- "hit, about 1 ns" --> D["value in R1"]
  L1 -- "miss" --> L2{"in L2?"}
  L2 -- "hit, about 4 ns" --> D
  L2 -- "miss" --> L3{"in L3?"}
  L3 -- "hit, about 15 ns" --> D
  L3 -- "miss" --> R["RAM, about 100 ns"]
  R --> D`}
      />

      <h3>Why caches work: locality</h3>
      <p>
        A cache is tiny compared with RAM, yet it answers most reads. That works because programs are predictable in two ways,
        called <strong>locality</strong>. <strong>Temporal locality:</strong> data used now is likely to be used again soon (a
        loop counter). <strong>Spatial locality:</strong> data next to it is likely to be used soon (the next array element).
      </p>
      <p>
        To use spatial locality, a cache never copies one byte. It copies a whole <strong>cache line</strong>: a block of 64 bytes
        on most x86 CPUs (128 on Apple Silicon). In our program, the first LOAD of price (address 100) misses and waits for RAM.
        But the line it brings in covers addresses 64–127, so tax (104) and total (108) come along for free: the second LOAD is an
        L1 hit.
      </p>
      <Rows
        title="the caches during total = price + tax (64-byte lines)"
        head={["instruction", "address", "result", "why"]}
        rows={[
          ["LOAD R1, [100]", "100", "miss → RAM, ≈ 300 cycles", "first touch; loads the whole line 64–127"],
          ["LOAD R2, [104]", "104", "L1 hit, ≈ 3 cycles", "same line as price (spatial locality)"],
          ["STORE R3, [108]", "108", "L1 hit", "same line again"],
        ]}
        hl={[1]}
      />
      <p>
        The OS course meets this idea again in memory management. Every address a program uses is first translated to a real RAM
        address, and the CPU caches those translations in a small table so it doesn't redo the work:{" "}
        <Later href="#/os/paging" lesson="Paging and the TLB">the TLB (for now: a cache of address translations)</Later>. It works
        for the same reason as L1: locality.
      </p>
      <Deep title="Try it: walk an array the cache-friendly and the cache-hostile way">
        <p>
          A 4096 × 4096 grid of ints is stored row after row in memory. Summing it row by row reads neighbouring addresses, so one
          cache line serves many reads. Column by column jumps 4096 × 4 bytes = 16 KB on every read, so almost every read misses.
          Same number of additions, same answer.
        </p>
        <Code id="rowcol" file="rowcol.c" code={ROWCOL} output={`sum = 33554432
row by row:         11.0 ms
column by column:  101.5 ms`} note="Real run on an Apple M4, clang -Wall -O0. Three runs gave 11–15 ms vs 97–102 ms: about 7–9× slower for the same work. Your times will differ; the gap won't go away." />
        <p>
          A useful number for this: the <strong>average memory access time</strong> = hit time + miss rate × miss cost. Row by row,
          with 4-byte ints and 64-byte lines, 1 read in 16 misses: 1 ns + (1/16) × 100 ns ≈ 7.3 ns on average, against 100 ns if
          every read missed.
        </p>
      </Deep>

      <h2>How the CPU meets the OS</h2>
      <p>
        Our four instructions run straight on the CPU with no OS involved. So how does the OS, and its core, the <strong>kernel</strong>, ever get control back? Through two
        features you met in <a href="#/os/what-is-os">What an OS does</a>, now seen from the CPU's side.
      </p>
      <Points>
        <li><strong>Interrupts.</strong> After each instruction, the CPU checks an "interrupt pending" signal. If a device has raised one, the CPU saves the PC, switches to kernel mode and jumps to the kernel's handler instead of fetching the next instruction.</li>
        <li><strong>The timer interrupt.</strong> A hardware timer raises an interrupt every few milliseconds. Even a program stuck in an endless loop can't keep the CPU: the kernel gets control and may switch to another program (see <a href="#/os/process">The process abstraction</a>).</li>
        <li><strong>User vs kernel mode.</strong> A bit inside the CPU says which mode it is in. Our program runs in user mode, so it cannot switch off the timer or talk to the disk directly; only kernel code can.</li>
      </Points>
      <Flow
        caption={<>The instruction cycle with the OS's hook added. Between two instructions the CPU may leave our program for the kernel, then come back to the exact PC it saved.</>}
        chart={`flowchart LR
  F["fetch at PC"] --> D["decode"]
  D --> E["execute"]
  E --> W["write back"]
  W --> I{"interrupt pending?"}
  I -- "no" --> F
  I -- "yes" --> K["save PC, enter kernel mode,<br/>run the kernel's handler"]
  K -- "return-from-trap: restore PC" --> F`}
      />

      <h2>What happens when you press the power button</h2>
      <p>
        At power-on RAM is empty: it forgets everything when the power goes off. So who loads the OS? A chain of programs, each one
        small and simple enough to load the next, bigger one. This chain is called <strong>booting</strong> (from "pulling yourself
        up by your bootstraps"). Step through it on a Linux PC.
      </p>
      <Stepper code="boot-none">
        <Step caption={<><b>Power on.</b> The power supply turns wall power into the steady low voltages the chips need. It takes a fraction of a second to settle, and only then signals "power good". Until that signal, the CPU is held in <strong>reset</strong>: it does nothing.</>}>
          <Rows title="boot progress" head={BOOT_HEAD} rows={bootRows(0)} hl={[1]} />
        </Step>
        <Step caption={<><b>The reset address.</b> When reset is released, the PC is set to a fixed <strong>reset address</strong> built into the CPU design. That address points not at RAM (still empty) but at a small flash chip on the motherboard holding the <strong>firmware</strong>. On x86 PCs it is <code>0xFFFFFFF0</code>, just below 4 GB. The very first fetch happens here.</>}>
          <Rows title="boot progress" head={BOOT_HEAD} rows={bootRows(1)} hl={[2]} />
        </Step>
        <Step caption={<><b>POST (power-on self-test).</b> The firmware (UEFI, or BIOS on older PCs) checks and sets up the hardware: the CPU cores, the RAM (it must be configured before it can be used at all), the graphics, the keyboard and the disks. If RAM is missing or broken, it stops here, often with beeps.</>}>
          <Rows title="boot progress" head={BOOT_HEAD} rows={bootRows(2)} hl={[3]} />
        </Step>
        <Step caption={<><b>Find the boot device.</b> The firmware walks its <strong>boot order</strong> (a list you can change in the firmware settings: SSD, then USB stick, …). On a UEFI PC it looks for a small partition in the simple FAT32 file-system format, called the <strong>EFI System Partition</strong>, and a bootloader file on it, such as <code>\EFI\ubuntu\shimx64.efi</code>.</>}>
          <Rows title="boot progress" head={BOOT_HEAD} rows={bootRows(3)} hl={[4]} />
        </Step>
        <Step caption={<><b>The bootloader.</b> The firmware loads and runs the <strong>bootloader</strong>: GRUB on Linux, Windows Boot Manager on Windows. It may show a menu to pick an OS. Then it loads two files into RAM: the kernel (<code>/boot/vmlinuz</code>) and the <strong>initramfs</strong> (a small temporary file system holding the drivers needed to read the real disk). It passes the kernel a command line and jumps to it.</>}>
          <Rows title="boot progress" head={BOOT_HEAD} rows={bootRows(4)} hl={[5]} />
        </Step>
        <Step caption={<><b>The kernel starts.</b> It sets up memory management (its page tables: the map of which memory each program may use), installs the trap table (where each interrupt and system call should jump), turns on interrupts and the timer, starts the scheduler (the part that picks which program runs next), and finds and starts device drivers. From now on the kernel is in charge of the hardware.</>}>
          <Rows title="boot progress" head={BOOT_HEAD} rows={bootRows(5)} hl={[6]} />
        </Step>
        <Step caption={<><b>PID 1.</b> The kernel starts the first user-mode process, which gets process ID 1. On Ubuntu a small program from the initramfs runs first, mounts the real root disk, then hands PID 1 over to <strong>systemd</strong> (the program that starts and looks after all background services). Every other process descends from PID 1.</>}>
          <Rows title="boot progress" head={BOOT_HEAD} rows={bootRows(6)} hl={[7]} />
        </Step>
        <Step caption={<><b>Services.</b> systemd starts the background services in parallel where it can: networking, logging, SSH, the display manager (the program that draws the login screen).</>}>
          <Rows title="boot progress" head={BOOT_HEAD} rows={bootRows(7)} hl={[8]} />
        </Step>
        <Step caption={<><b>Login screen.</b> The display manager (for example GDM) shows the login screen. You log in, your desktop or shell starts, and now you can run <code>./total</code>.</>}>
          <Rows title="boot progress" head={BOOT_HEAD} rows={bootRows(9)} hl={[9]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>The whole chain on one line. Each stage is small enough to be loaded by the one before it.</>}
        chart={`flowchart LR
  P["power good"] --> R["reset address"]
  R --> F["firmware: POST"]
  F --> B["bootloader"]
  B --> K["kernel + initramfs"]
  K --> I["PID 1: systemd"]
  I --> S["services"]
  S --> L["login"]`}
      />

      <h3>UEFI vs legacy BIOS</h3>
      <p>
        <strong>BIOS</strong> is the original PC firmware from the 1980s; <strong>UEFI</strong> replaced it on PCs from around
        2012. Both do POST and hand over to a bootloader. They differ in how they find it and what limits they carry.
      </p>
      <Points>
        <li><strong>Sector:</strong> a 512-byte block, the smallest piece a disk reads or writes.</li>
        <li><strong>Partition:</strong> a named slice of the disk; the <strong>partition table</strong> is the list of slices. <strong>MBR</strong> (master boot record) is the old format, <strong>GPT</strong> (GUID Partition Table; a GUID is a globally unique ID number) the new one.</li>
        <li><strong>16-bit mode:</strong> the CPU's original 1980s mode, which can only see 1 MB of memory.</li>
        <li><strong>Signature:</strong> a cryptographic stamp proving who made a file and that nobody changed it.</li>
      </Points>
      <Table
        head={["", "Legacy BIOS", "UEFI"]}
        rows={[
          ["How it finds the bootloader", "runs the first 512-byte sector of the disk (the MBR)", "reads a FAT32 partition (EFI System Partition) and runs a named .efi file"],
          ["Disk layout", "MBR partition table: disks up to 2 TB, 4 main partitions", "GPT: huge disks, 128 partitions by default"],
          ["CPU mode at hand-over", "16-bit mode, as on a 1980s PC", "32- or 64-bit mode"],
          ["Security", "none: it runs whatever is in that sector", "Secure Boot: runs only bootloaders with a trusted signature"],
          ["Boot entries", "only a disk order", "named entries stored in the firmware's memory (efibootmgr on Linux)"],
        ]}
      />
      <Deep title="The same chain on Linux, Windows and a Mac">
      <Table
        head={["Stage", "Linux PC", "Windows PC", "Apple Silicon Mac"]}
        rows={[
          ["firmware", "UEFI", "UEFI", "Boot ROM inside the chip"],
          ["bootloader", "shim + GRUB", "Windows Boot Manager, then winload.efi", "LLB, then iBoot"],
          ["kernel", "vmlinuz + initramfs", "ntoskrnl.exe", "XNU"],
          ["first process", "systemd (PID 1)", "smss.exe (Session Manager)", "launchd (PID 1)"],
        ]}
      />
      </Deep>
      <Deep title="Secure Boot, in one paragraph">
        <p>
          With Secure Boot on, the firmware checks a cryptographic signature on the bootloader before running it, using keys stored
          in the firmware. The bootloader then checks the kernel, so a virus can't quietly replace any stage. Linux distributions
          use a small Microsoft-signed bootloader called <strong>shim</strong>, which in turn checks GRUB with the distribution's own
          key. That is why Ubuntu boots on PCs that ship with only Microsoft's keys.
        </p>
      </Deep>

      <h3>See your own boot</h3>
      <OSTabs
        title="Boot logs"
        mac={
          <>
            <p>
              Type <code>/usr/bin/log</code>, not just <code>log</code>: in zsh, <code>log</code> is a built-in command with the same
              name. Reading the whole log takes a minute or two.
            </p>
            <Code id="boot-mac" file="Terminal" code={`/usr/bin/log show --last boot --predicate 'process == "kernel"' --style compact | head -6`} output={`Timestamp               Ty Process[PID:TID]
2026-11-28 17:05:40.931 Df kernel[0:0] kprintf initialized
2026-11-28 17:05:40.931 Df kernel[0:0] initialize_screen: b=103E1BE8000, w=00000A00, h=00000680, r=00002800, d=00000000
2026-11-28 17:05:40.932 Df kernel[0:0] pe_arm_init_interrupts: args: <private>
2026-11-28 17:05:40.932 Df kernel[0:0] pe_arm_map_interrupt_controller: soc_phys:  0x200000000
2026-11-28 17:05:40.932 Df kernel[0:0] pe_arm_map_interrupt_controller: found interrupt-controller`} note="Real output on an Apple M4. The kernel's first messages: within a millisecond it is setting up interrupts, exactly step 6 of the boot." />
          </>
        }
        windows={
          <>
            <p>
              Open <em>Event Viewer</em> → <em>Windows Logs</em> → <em>System</em>, then <em>Filter Current Log</em> for Event ID 12
              (the OS started) or 6005 (the event log service started). Or in PowerShell:
            </p>
            <Code id="boot-win" file="PowerShell" lang="text" code={`Get-WinEvent -FilterHashtable @{LogName='System'; Id=12} -MaxEvents 1`} note="Not run here (no Windows machine): it prints the time of the last boot. Inside WSL, journalctl shows WSL's own Linux boot, not Windows'." />
          </>
        }
        linux={
          <>
            <Code id="boot-linux" file="Terminal" code={`systemd-analyze          # time spent in each boot stage
sudo dmesg | head -3     # the kernel's first messages
journalctl -b | head     # everything logged since this boot (output not shown below)`} output={`Startup finished in 4.512s (firmware) + 2.103s (loader) + 1.874s (kernel) + 6.320s (userspace) = 14.809s
graphical.target reached after 6.298s in userspace.
[    0.000000] Linux version 6.8.0-49-generic (buildd@lcy02-amd64-103) #49-Ubuntu SMP
[    0.000000] Command line: BOOT_IMAGE=/vmlinuz-6.8.0-49-generic root=UUID=… ro quiet splash
[    0.000000] KERNEL supported cpus:`} note="Sample output from an Ubuntu 24.04 PC (x86-64), not run here; yours will differ. systemd-analyze's four numbers are this lesson's stages: firmware, bootloader, kernel, then PID 1 and services. Inside WSL or a VM the firmware and loader parts are missing." />
          </>
        }
      />

      <h2>Predict the output</h2>
      <Trap n={1} title="The higher clock wins?" tag="clock" q={<>CPU X runs at 4 GHz with CPI 3. CPU Y runs at 2.5 GHz with CPI 1.5. Same program. Which is faster?</>}>
        <p>
          Y. Time per instruction = CPI ÷ clock rate. X: 3 ÷ 4 GHz = 0.75 ns. Y: 1.5 ÷ 2.5 GHz = 0.6 ns. Y wins by 0.75 ÷ 0.6 =
          1.25×, despite a clock 1.6× slower.
        </p>
      </Trap>
      <Trap n={2} title="Double the clock, double the speed?" tag="memory" q={<>A program spends most of its time waiting for RAM. You move it to a CPU with twice the clock rate and the same RAM. Does it run twice as fast?</>}>
        <p>
          No, far less than twice. A RAM trip still takes about 100 ns; at the higher clock that is just twice as many cycles of
          waiting. Only the computing part gets faster. This is why caches and memory-friendly code matter more than GHz for many
          real programs.
        </p>
      </Trap>
      <Trap n={3} title="Does the pipeline make each instruction faster?" tag="pipeline" q={<>With a 5-stage pipeline, how many cycles does one single instruction take from fetch to write back?</>}>
        <p>
          Still 5. A pipeline doesn't shorten an instruction (its <em>latency</em>); it overlaps instructions so that one finishes
          every cycle (its <em>throughput</em>). Like a car factory: building one car still takes hours, but a car leaves the line
          every minute.
        </p>
      </Trap>
      <Trap n={4} title="The first instruction after power-on" tag="boot" q={<>Where does the CPU fetch its very first instruction from: RAM, the SSD, or somewhere else?</>}>
        <p>
          Somewhere else: the firmware's flash chip on the motherboard, at the fixed reset address. RAM is empty at power-on, and the
          CPU has no idea how to read an SSD; the firmware has to teach it.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="How does a CPU execute an instruction?">
        <p>
          <strong>Definition:</strong> a CPU runs machine instructions, like load, add, store and jump, one after another, using
          registers, an ALU, a control unit and a program counter that holds the address of the next instruction.
        </p>
        <p>
          <strong>Mechanism:</strong> every instruction goes through fetch, decode, execute and write back. Fetch reads the
          instruction at the PC from memory into the instruction register and moves the PC on. Decode works out the operation and
          its operands. Execute does it in the ALU or reads memory. Write back stores the result in a register or memory. A jump
          simply writes a new address into the PC, which gives us loops and if-statements. After each instruction the CPU checks
          for interrupts, which is how the OS gets control.
        </p>
        <p>
          <strong>Trade-off:</strong> doing one step at a time leaves most of the chip idle, so real CPUs pipeline: different
          instructions are in different stages at once. That raises throughput but brings hazards: an instruction may need a
          result that isn't ready (a stall), or the CPU may guess a branch wrong and throw work away.
        </p>
        <p>
          <strong>Real example:</strong> <code>total = price + tax</code> compiles on ARM64 to two loads, an add and a store. The
          first load misses the cache and waits about 100 ns for RAM; the second hits L1 because tax sits in the same cache line.
        </p>
      </QA>
      <QA level="basic" q="What does 3 GHz mean?">
        <p>
          <strong>Definition:</strong> it is the clock rate: the CPU's clock ticks 3 billion times a second, and each tick is one
          cycle in which the CPU moves one step forward.
        </p>
        <p>
          <strong>Mechanism:</strong> one cycle lasts 1 ÷ 3 × 10⁹ s, about 0.33 ns. A program's time is instructions × cycles per
          instruction ÷ clock rate. So 6 billion instructions at 1 cycle each take 2 seconds at 3 GHz.
        </p>
        <p>
          <strong>Trade-off:</strong> GHz alone doesn't decide speed. A CPU at 4 GHz that needs 2 cycles per instruction is slower
          than one at 3 GHz that needs 1. Cores, IPC and memory waits matter as much, and higher clocks burn much more power, which
          is why clocks stopped rising around 4–5 GHz and chips got more cores instead.
        </p>
        <p>
          <strong>Real example:</strong> a laptop CPU changes its clock all the time, from about 1 GHz when idle to above 4 GHz in
          a short turbo burst, and a new 3.5 GHz chip beats a ten-year-old 4.5 GHz one because it does more per cycle.
        </p>
      </QA>
      <QA level="basic" q="What happens when you press the power button?">
        <p>
          <strong>Definition:</strong> booting: a chain of programs, each loading the next, takes the machine from empty RAM to a
          running OS.
        </p>
        <p>
          <strong>Mechanism:</strong> the power supply settles and signals power good, which releases the CPU from reset. The CPU
          starts fetching at a fixed reset address that points to the firmware chip. The firmware (UEFI or BIOS) runs POST, sets up
          RAM and devices, and finds the boot device by its boot order. It runs the bootloader, such as GRUB, which loads the kernel
          and initramfs into RAM and jumps to the kernel. The kernel sets up memory, the trap table, interrupts, the timer and
          drivers, then starts PID 1, systemd, which starts the services and the login screen.
        </p>
        <p>
          <strong>Trade-off:</strong> legacy BIOS is simple but reads just one 512-byte sector, runs in 16-bit mode and checks
          nothing. UEFI understands partitions and files, supports huge GPT disks, and Secure Boot refuses unsigned bootloaders,
          at the cost of much more complex firmware.
        </p>
        <p>
          <strong>Real example:</strong> on Ubuntu, <code>systemd-analyze</code> splits boot time into firmware, loader, kernel and
          userspace, exactly these stages. On a Mac the same chain is Boot ROM, iBoot, XNU and launchd as PID 1.
        </p>
      </QA>
      <QA level="mid" q="Why is a faster clock not always faster?">
        <p>
          <strong>Definition:</strong> CPU time = instructions × CPI ÷ clock rate, so the clock is only one of three factors.{" "}
          <strong>Mechanism:</strong> a design can raise the clock by doing less per cycle (a higher CPI), and every RAM wait costs a
          fixed ~100 ns no matter the clock. <strong>Trade-off:</strong> higher clocks need higher voltage and much more power and
          heat. <strong>Real example:</strong> 4 GHz at CPI 2 takes 3 s for 6 billion instructions; 3 GHz at CPI 1 takes 2 s.
        </p>
      </QA>
      <QA level="mid" q="What is a cache miss?">
        <p>
          <strong>Definition:</strong> the data the CPU asked for isn't in that cache level, so it must go to a slower level.{" "}
          <strong>Mechanism:</strong> on a miss, the whole cache line (64 bytes on most x86 CPUs) is fetched from below and kept, so
          nearby data hits next time. <strong>Trade-off:</strong> bigger caches miss less but are slower and take chip space; that
          is why there are three levels. <strong>Real example:</strong> summing a big grid column by column instead of row by row
          was about 7–9× slower on an M4, purely from misses.
        </p>
      </QA>
      <QA level="mid" q="What does the bootloader do?">
        <p>
          <strong>Definition:</strong> a small program the firmware runs to load the operating system. <strong>Mechanism:</strong>{" "}
          it can show a menu, loads the kernel and the initramfs into RAM, passes the kernel its command line (such as which disk
          holds the root file system), and jumps to the kernel's entry point. <strong>Trade-off:</strong> firmware stays small and
          OS-neutral, and one machine can boot several OSes, at the cost of one more stage that can break or be attacked (hence
          Secure Boot). <strong>Real example:</strong> GRUB on Linux, Windows Boot Manager on Windows, iBoot on a Mac.
        </p>
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Cycle times"
        hint={<>Cycle time = 1 ÷ clock rate. 1 GHz = 10⁹ cycles per second, and 1 MHz = 10⁶.</>}
        solution={
          <Table
            head={["Question", "Working", "Answer"]}
            rows={[
              ["2.5 GHz", "1 ÷ (2.5 × 10⁹) s", "0.4 ns"],
              ["4 GHz", "1 ÷ (4 × 10⁹) s", "0.25 ns"],
              ["500 MHz", "1 ÷ (5 × 10⁸) s", "2 ns"],
              ["cycles in 1 ms at 2.5 GHz", "2.5 × 10⁹ × 10⁻³", "2.5 million cycles"],
            ]}
          />
        }
      >
        <p>Work out on paper: the cycle time of a 2.5 GHz, a 4 GHz and a 500 MHz CPU, and how many cycles a 2.5 GHz CPU runs in one millisecond.</p>
      </Exercise>
      <Exercise
        title="Which laptop is faster?"
        hint={<>CPU time = instructions × CPI ÷ clock rate. Do each laptop separately, then divide the two times.</>}
        solution={
          <Table
            head={["", "Laptop X", "Laptop Y"]}
            rows={[
              ["total cycles", "10 × 10⁹ × 1.25 = 12.5 × 10⁹", "10 × 10⁹ × 2.4 = 24 × 10⁹"],
              ["CPU time", "12.5 × 10⁹ ÷ 2 × 10⁹ = 6.25 s", "24 × 10⁹ ÷ 3.2 × 10⁹ = 7.5 s"],
              ["verdict", "faster: 7.5 ÷ 6.25 = 1.2×", "slower, despite the higher clock"],
            ]}
          />
        }
      >
        <p>
          A program runs 10 billion instructions. Laptop X runs at 2 GHz with CPI 1.25; laptop Y at 3.2 GHz with CPI 2.4. How long
          does each take, and which is faster by how much?
        </p>
      </Exercise>
      <Exercise
        title="Pipeline cycles"
        hint={<>Without a pipeline: k × n cycles. With one (and no stalls): k + (n − 1).</>}
        solution={
          <p>
            Without a pipeline: 5 × 100 = 500 cycles. With it: 5 + 99 = 104 cycles. Speed-up = 500 ÷ 104 ≈ 4.8×, close to the 5×
            limit (the number of stages). With 3 one-cycle stalls it would be 107 cycles, about 4.7×.
          </p>
        }
      >
        <p>
          100 instructions run on a 5-stage pipeline, one cycle per stage. How many cycles without a pipeline, how many with it
          (no stalls), and what is the speed-up? What if 3 stalls happen?
        </p>
      </Exercise>
      <Exercise
        title="Trace the PC and R1"
        hint={<>BLT = branch if less than: if R1 &lt; 15, the PC becomes 4; otherwise it just moves on by 4. Write one row per instruction executed.</>}
        solution={
          <Rows
            head={["#", "PC (running)", "instruction", "R1 after", "PC after"]}
            rows={[
              ["1", "0", "MOV R1, 0", "0", "4"],
              ["2", "4", "ADD R1, R1, 5", "5", "8"],
              ["3", "8", "BLT R1, 15, 4", "5", "4 (5 < 15: jump)"],
              ["4", "4", "ADD R1, R1, 5", "10", "8"],
              ["5", "8", "BLT R1, 15, 4", "10", "4 (10 < 15: jump)"],
              ["6", "4", "ADD R1, R1, 5", "15", "8"],
              ["7", "8", "BLT R1, 15, 4", "15", "12 (15 < 15 is false)"],
              ["8", "12", "STORE R1, [108]", "15", "16; memory[108] = 15"],
            ]}
            note="8 instructions executed, though the program has only 4: the loop ran the ADD three times. That is what a backwards jump does."
          />
        }
      >
        <p>Each instruction is 4 bytes and the PC starts at 0. Trace the PC and R1 after every instruction until the program ends at address 16.</p>
        <Code id="ex-trace" file="loop.txt (toy assembly)" lang="text" code={`MOV   R1, 0         ; address 0:  R1 = 0
ADD   R1, R1, 5     ; address 4:  R1 = R1 + 5
BLT   R1, 15, 4     ; address 8:  if R1 < 15, jump to address 4
STORE R1, [108]     ; address 12: memory[108] = R1`} />
      </Exercise>
      <Exercise
        title="Put the boot in order"
        solution={
          <p>
            F (power good) → C (reset address) → A (POST) → G (find the boot device) → D (bootloader loads kernel + initramfs) → B
            (kernel sets up memory, traps, timer, drivers) → E (PID 1) → H (services and login screen).
          </p>
        }
      >
        <p>Put these in the order they happen, without scrolling up:</p>
        <Points>
          <li>A. The firmware tests RAM and devices (POST).</li>
          <li>B. The kernel sets up page tables, the trap table, the timer and drivers.</li>
          <li>C. The CPU fetches its first instruction from the reset address.</li>
          <li>D. GRUB loads vmlinuz and the initramfs into RAM.</li>
          <li>E. systemd starts as PID 1.</li>
          <li>F. The power supply settles and signals power good.</li>
          <li>G. The firmware finds the EFI System Partition on the SSD.</li>
          <li>H. Services start, and the login screen appears.</li>
        </Points>
      </Exercise>

      <Recap
        items={[
          <>A CPU = registers + ALU + control unit + PC + IR, joined to RAM by a bus. Every instruction is fetch → decode → execute → write back; the PC moves on by one instruction, and a jump overwrites it.</>,
          <>3 GHz = 3 × 10⁹ cycles per second, so one cycle ≈ 0.33 ns. CPU time = instructions × CPI ÷ clock rate: the clock is only one of three factors, plus cores and memory waits.</>,
          <>A pipeline overlaps instructions (5 stages: IF, ID, EX, MEM, WB): each still takes 5 cycles, but one finishes per cycle. Hazards cause stalls; branch prediction guesses jumps.</>,
          <>Registers ≈ 1 cycle, L1 ≈ 1 ns, L2 ≈ 4 ns, L3 ≈ 15 ns, RAM ≈ 100 ns, SSD ≈ 100 µs (rough). Caches work because of temporal and spatial locality, a 64-byte line at a time.</>,
          <>After each instruction the CPU checks for interrupts; the timer interrupt and user/kernel mode let the OS stay in charge.</>,
          <>Boot: power good → reset address → firmware POST → boot device → bootloader → kernel + initramfs → PID 1 (systemd) → services → login. UEFI reads a FAT32 partition and supports Secure Boot; BIOS runs one 512-byte sector.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can step <code>total = price + tax</code> through fetch, decode, execute and write back, saying what the PC, IR and registers hold after each instruction.</>,
          <>You can explain what 3 GHz means, work out that one cycle is about 0.33 ns, and use CPU time = instructions × CPI ÷ clock rate to show a slower clock winning.</>,
          <>You can draw a 5-stage pipeline for four instructions, count its cycles, and say what a stall is.</>,
          <>You can list the memory hierarchy with rough latencies and explain why the second LOAD in our program hits the cache.</>,
          <>You can describe the boot from the power button to the login screen in order, and say what UEFI changes over legacy BIOS.</>,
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
  {
    id: "how-cpu-works",
    title: "How a CPU runs your program, and how a computer boots",
    module: "OS-0/1 · Setup & the big picture",
    step: "OS-1",
    tier: 1,
    lede: "Follow total = price + tax through fetch, decode, execute and write back; learn what 3 GHz means, why pipelines and caches make it fast, and every step from the power button to the login screen.",
    Body: HowCpuWorksBody,
  },
];
