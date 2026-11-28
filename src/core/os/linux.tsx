import type { ReactNode } from "react";
import { Callout, Code, Deep, Exercise, Flow, Points, QA, Recap, Rows, Scenario, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// Tier 2: Linux for backend engineers + Capstone C3. Java ran on JDK 26 (Apple M4, macOS);
// Linux commands ran in an Alpine container on Docker Desktop's Linux VM (kernel
// 6.12.76-linuxkit, aarch64) where marked "real, Linux container". Anything else that
// needs a full Linux box (strace, vmstat, pidstat, sar, iostat -x) is a labelled sample.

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

const SAMPLE = "Sample output on Linux (procps / sysstat); your numbers will differ.";

/* ================================================================== */
/* Lesson 1: Linux for backend engineers                               */
/* ================================================================== */

const TOOMANY = `import java.io.*;
import java.util.*;

public class TooManyFiles {
    public static void main(String[] args) {
        List<FileInputStream> open = new ArrayList<>();      // a leak: opened, never closed
        try {
            while (true) open.add(new FileInputStream("/dev/null"));
        } catch (IOException e) {
            System.out.println("opened " + open.size() + " files, then: " + e);
        }
    }
}`;

const TIMEWAIT = `$ python3 idle_clients.py 10000      # second run, right after the first
OSError: [Errno 49] Can't assign requested address
$ netstat -an -p tcp | grep '127.0.0.1.9000 ' | grep -c TIME_WAIT
11392
$ netstat -an -p tcp | grep '127.0.0.1.9000 ' | grep TIME_WAIT | head -2
tcp4       0      0  127.0.0.1.56977        127.0.0.1.9000         TIME_WAIT
tcp4       0      0  127.0.0.1.56976        127.0.0.1.9000         TIME_WAIT
$ sysctl net.inet.ip.portrange.first net.inet.ip.portrange.last net.inet.tcp.msl
net.inet.ip.portrange.first: 49152
net.inet.ip.portrange.last: 65535
net.inet.tcp.msl: 15000`;

const STRACE = String.raw`$ strace -f -e trace=accept4,read,write -p 4242
strace: Process 4242 attached with 31 threads
[pid  4250] accept4(7, {sa_family=AF_INET, sin_port=htons(53122), sin_addr=inet_addr("127.0.0.1")}, [16], SOCK_CLOEXEC) = 112
[pid  4377] read(112, "PUT seat-7 booked-0\n", 8192) = 20
[pid  4377] write(112, "OK\n", 3)        = 3
[pid  4377] read(112, "GET seat-7\n", 8192) = 11
[pid  4377] write(112, "booked-0\n", 9)  = 9
[pid  4250] accept4(7, 0xffffa81fe3b0, [16], SOCK_CLOEXEC) = -1 EMFILE (Too many open files)`;

const STRACE_C = `$ strace -c -f -p 4242          # press Ctrl-C after 10 s
% time     seconds  usecs/call     calls    errors syscall
------ ----------- ----------- --------- --------- ------------------
 41.22    0.893411           8    101233           write
 33.87    0.734120           7    101240           read
 18.05    0.391223          77      5061           futex
  4.10    0.088871          17      5112           epoll_wait
  1.98    0.042913           8      5004           accept4
  0.78    0.016902        2414         7           restart_syscall
------ ----------- ----------- --------- --------- ------------------
100.00    2.167440                217657           total`;

const PERF_STAT = `$ perf stat -e context-switches,cpu-migrations,cache-misses -p 4242 -- sleep 10

 Performance counter stats for process id '4242':

           412,337      context-switches
             3,118      cpu-migrations
        58,201,442      cache-misses

      10.001813294 seconds time elapsed`;

const CHECK_REAL = `$ uptime
 08:15:33 up 1 day, 16:48,  0 users,  load average: 0.51, 0.32, 0.38
$ dmesg | tail -3
dmesg: klogctl: Operation not permitted
$ free -m
              total        used        free      shared  buff/cache   available
Mem:           7936         621        5961         143        1354        6999
Swap:          1024           0        1024
$ mpstat -P ALL 1 1
Linux 6.12.76-linuxkit (23dd90a05577)	11/28/26	_aarch64_	(10 CPU)

08:15:33     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest   %idle
08:15:34     all    1.50    0.00    0.40    0.00    0.00    0.80    0.00    0.00   97.30
08:15:34       0    1.94    0.00    0.97    0.00    0.00    3.88    0.00    0.00   93.20
08:15:34       1    1.96    0.00    0.00    0.00    0.00    2.94    0.00    0.00   95.10
08:15:34       2    1.96    0.00    0.98    0.00    0.00    1.96    0.00    0.00   95.10
  ... (CPUs 3-9 similar)`;

const CHECK_SAMPLE = `$ vmstat 1
procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st
12  0      0 512340  80212 2894112    0    0     0    24 9120 41230 78 18  4  0  0
11  0      0 511980  80212 2894140    0    0     0     8 9033 40871 79 17  4  0  0
$ pidstat 1
10:42:02      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
10:42:02     1000      4242  290.00   62.00    0.00    3.00  352.00     1  java
10:42:02     1000      4311    9.00    6.00    0.00    0.00   15.00     3  loadgen
$ iostat -xz 1                 # columns trimmed
Device       r/s     w/s   rkB/s    wkB/s  r_await  w_await  aqu-sz  %util
nvme0n1     0.00  412.00    0.00  6592.00     0.00     0.41    0.17   9.20
$ sar -n DEV 1
10:42:06        IFACE   rxpck/s   txpck/s    rxkB/s    txkB/s   rxcmp/s   txcmp/s  rxmcst/s   %ifutil
10:42:06           lo  98212.00  98212.00   6213.40   6213.40      0.00      0.00      0.00      0.00
10:42:06         eth0     12.00      9.00      1.10      2.30      0.00      0.00      0.00      0.00
$ sar -n TCP,ETCP 1
10:42:09     active/s passive/s    iseg/s    oseg/s
10:42:09         0.00    850.00  98340.00  98290.00
10:42:09     atmptf/s  estres/s retrans/s isegerr/s   orsts/s
10:42:09         0.00      0.00      0.00      0.00     12.00`;

const NS_RUN = `$ docker run --rm --hostname kv-1 alpine:3.20 sh -c '
    echo "my PID: $$"; echo "hostname: $(hostname)"; ps -o pid,comm
    ls -l /proc/self/ns | awk "{print \\$9, \\$10, \\$11}"'`;

const NS_OUT = `my PID: 1
hostname: kv-1
PID   COMMAND
    1 sh
    8 ps
cgroup -> cgroup:[4026532957]
ipc -> ipc:[4026532955]
mnt -> mnt:[4026532953]
net -> net:[4026532958]
pid -> pid:[4026532956]
pid_for_children -> pid:[4026532956]
time -> time:[4026533086]
time_for_children -> time:[4026533086]
user -> user:[4026531837]
uts -> uts:[4026532954]`;

const CG_RUN = `$ docker run --rm --memory=512m --cpus=2 alpine:3.20 sh -c '
    echo "memory.max: $(cat /sys/fs/cgroup/memory.max)"
    echo "cpu.max: $(cat /sys/fs/cgroup/cpu.max)"
    echo "nproc: $(nproc)"; grep MemTotal /proc/meminfo'`;

const CG_OUT = `memory.max: 536870912
cpu.max: 200000 100000
nproc: 10
MemTotal:        8126672 kB`;

const OOM_RUN = `$ docker run --name kv-oom --memory=64m --memory-swap=64m alpine:3.20 sh -c 'tail /dev/zero'
$ echo "exit code: $?"
$ docker inspect kv-oom --format 'OOMKilled={{.State.OOMKilled}} ExitCode={{.State.ExitCode}}'`;

const OOM_OUT = `exit code: 137
OOMKilled=true ExitCode=137`;

const FALSE = `import java.util.concurrent.atomic.AtomicLongArray;

// Two threads, each bumps ITS OWN counter. Only the distance between the counters changes.
public class FalseSharing {
    static final long N = 100_000_000L;

    static long run(int gapInLongs) throws InterruptedException {
        AtomicLongArray slots = new AtomicLongArray(64);
        int a = 16, b = 16 + gapInLongs;                    // two counters, gap*8 bytes apart
        Thread t1 = new Thread(() -> { for (long i = 0; i < N; i++) slots.set(a, slots.get(a) + 1); });
        Thread t2 = new Thread(() -> { for (long i = 0; i < N; i++) slots.set(b, slots.get(b) + 1); });
        long t0 = System.nanoTime();
        t1.start(); t2.start(); t1.join(); t2.join();
        return (System.nanoTime() - t0) / 1_000_000;
    }

    public static void main(String[] args) throws InterruptedException {
        for (int gap : new int[] {1, 8, 16}) run(gap);      // warm up the JIT
        for (int gap : new int[] {1, 8, 16})
            System.out.printf("counters %3d bytes apart: %5d ms, %5d ms, %5d ms%n",
                gap * 8, run(gap), run(gap), run(gap));
    }
}`;

const FALSE_OUT = `counters   8 bytes apart:   640 ms,   630 ms,   623 ms
counters  64 bytes apart:   182 ms,   187 ms,   193 ms
counters 128 bytes apart:   186 ms,   184 ms,   197 ms`;

const CTXT_PY = `import os, time, multiprocessing as mp

def status(tag):
    lines = [l.strip() for l in open("/proc/self/status") if l.startswith(("Threads", "VmRSS", "voluntary", "nonvoluntary"))]
    print(f"[{tag}] pid {os.getpid()}: " + " | ".join(lines), flush=True)

def sleeper():                      # waits for "I/O" 500 times
    for _ in range(500): time.sleep(0.002)
    status("sleeper")

def spinner():                      # never blocks; competes for one CPU
    end = time.time() + 2
    while time.time() < end: pass
    status("spinner")

if __name__ == "__main__":
    ps = [mp.Process(target=sleeper), mp.Process(target=spinner), mp.Process(target=spinner)]
    for p in ps: p.start()
    for p in ps: p.join()`;

const CTXT_OUT = `[sleeper] pid 7: VmRSS:	   10912 kB | Threads:	1 | voluntary_ctxt_switches:	500 | nonvoluntary_ctxt_switches:	0
[spinner] pid 8: VmRSS:	   10852 kB | Threads:	1 | voluntary_ctxt_switches:	0 | nonvoluntary_ctxt_switches:	402
[spinner] pid 9: VmRSS:	   10852 kB | Threads:	1 | voluntary_ctxt_switches:	0 | nonvoluntary_ctxt_switches:	409`;

const CLOSED = `import java.io.*;

public class ClosedFiles {
    public static void main(String[] args) throws IOException {
        for (int i = 1; i <= 10_000; i++) {
            try (FileInputStream in = new FileInputStream("/dev/null")) {   // closed at the end of every iteration
                in.read();
            }
        }
        System.out.println("opened and closed 10000 files");
        System.out.println("fds open now: " + new File("/dev/fd").list().length);
    }
}`;

function LinuxBody() {
  return (
    <>
      <Scenario
        title="3 a.m. on-call: the KV service is unhappy"
        cast={[
          ["kvd", <>your Java key-value service (the <a href="#/dbms/capstone-kv">C2</a> store behind the <a href="#/os/capstone-server">C3</a> server), PID 4242 in the samples</>],
          ["port 9000", "kvd's listening socket; every client connection is one more file descriptor"],
          ["loadgen", "a client that opens thousands of connections and fires PUT/GET requests"],
          ["container kv-1", "where kvd runs in production: --memory=512m, --cpus=2"],
          ["counter-a, counter-b", "two hot statistics counters inside kvd, updated by two threads"],
        ]}
      >
        <p>
          Your pager fires three times in one night. First: <code>java.io.IOException: Too many open files</code>. Then: clients can't
          connect, with "Can't assign requested address". Finally the container restarts with <code>exit code 137</code> and no Java error
          in the log. In the morning someone asks why kvd's stats counters burn so much CPU. This lesson is the toolkit for each page:
          sockets and fd limits, TCP states, strace and the 60-second checklist, containers, CPU caches, and the context-switch counters,
          all on the same service.
        </p>
      </Scenario>

      <h2>Sockets: what listen, backlog and accept really do</h2>
      <p>
        Three words first. A <strong>socket</strong> is the kernel's end of a network connection; to your program it is just another
        file descriptor (fd), read and written like a file. A <strong>port</strong> is a number (0–65535) that tells the kernel which
        program on the machine should get an incoming connection: kvd owns port 9000. <strong>TCP</strong> opens every connection with a{" "}
        <strong>three-way handshake</strong>: the client sends SYN ("let's talk"), the server answers SYN-ACK, the client replies ACK.
      </p>
      <p>
        A server socket goes through <code>socket()</code> → <code>bind(port 9000)</code> → <code>listen(backlog)</code> →{" "}
        <code>accept()</code> in a loop. The kernel, not your code, does the TCP three-way handshake. Finished handshakes wait in the{" "}
        <strong>accept queue</strong> until your loop calls <code>accept()</code>, which returns a new fd for that one connection. The{" "}
        <strong>backlog</strong> is the size of that queue, silently capped by a system setting.
      </p>
      <Flow
        caption={<>One loadgen connection arriving at kvd. If the accept loop falls behind and the accept queue is full, Linux drops the client's ACK or SYN (the client retries); macOS answers with a reset.</>}
        chart={`sequenceDiagram
  participant C as loadgen
  participant K as kvd's kernel
  participant A as kvd accept loop
  C->>K: SYN
  Note over K: half-open, in the SYN queue
  K-->>C: SYN-ACK
  C->>K: ACK
  Note over K: established, waits in the accept queue (size = backlog)
  A->>K: accept()
  K-->>A: new fd 112 for this connection
  C->>K: PUT seat-7 booked-0
  A->>K: read(112), then write(112, OK)`}
      />
      <Points>
        <li>
          <code>listen(fd, 1024)</code> asks for 1024, but the kernel caps it at <code>net.core.somaxconn</code> (Linux: 4096 since
          kernel 5.4, 128 before) or <code>kern.ipc.somaxconn</code> on macOS, which was <strong>128</strong> on the Mac used here. In{" "}
          <a href="#/os/capstone-server">Capstone C3</a>, a slow thread-per-connection accept loop overflowed exactly that queue.
        </li>
        <li>
          <code>ss -lnt</code> on Linux shows a listening socket's queue: <code>Recv-Q</code> = connections waiting to be accepted,{" "}
          <code>Send-Q</code> = the backlog limit.
        </li>
        <li>Beej's Guide to Network Programming walks through every one of these calls in C.</li>
      </Points>

      <h2>ulimit -n and "Too many open files"</h2>
      <p>
        Every socket, file and pipe is a file descriptor, and each process has a limit: <code>ulimit -n</code> (the soft{" "}
        <code>RLIMIT_NOFILE</code>). Many Linux distros default the soft limit to 1024; a terminal on macOS often starts at 256. When the
        limit is reached, <code>open</code>, <code>socket</code> and <code>accept</code> fail with <code>EMFILE</code>:
      </p>
      <Code id="emfile" file="TooManyFiles.java" code={TOOMANY}
        output={`$ bash -c 'ulimit -n 256; java TooManyFiles'
opened 252 files, then: java.io.FileNotFoundException: /dev/null (Too many open files)`}
        note="Real run on macOS. 256 minus stdin/stdout/stderr minus the JVM's own open file = 252." />
      <Table
        head={["Cause", "Fix"]}
        rows={[
          ["A leak: streams, sockets or JDBC connections never closed", <>try-with-resources; find it with <code>lsof -p 4242 | wc -l</code> over time or <code>ls /proc/4242/fd | wc -l</code></>],
          ["A real need: 10,000 client connections", <>raise the limit: <code>ulimit -n 65536</code>, systemd <code>LimitNOFILE=</code>, Docker <code>--ulimit nofile=65536:65536</code>, <code>/etc/security/limits.conf</code></>],
          ["The whole machine is out", <>system-wide <code>fs.file-max</code>; check <code>/proc/sys/fs/file-nr</code></>],
        ]}
      />
      <Callout kind="trap" title="Trap: raising the limit hides a leak">
        <p>
          If the fd count only ever grows, a bigger limit just moves the outage to next week. Raise it for genuine load; fix leaks with{" "}
          <code>close()</code>. Also handle <code>EMFILE</code> in accept loops: a naive loop that retries immediately spins at 100% CPU
          because the pending connection is still there (Netty and Tomcat back off on purpose).
        </p>
      </Callout>

      <h2>TIME_WAIT and "Can't assign requested address"</h2>
      <p>
        A TCP connection is identified by its <strong>four-tuple</strong>: (client IP, client port, server IP, server port). When it
        closes, the side that calls <code>close()</code> first (the <em>active closer</em>) keeps the connection in{" "}
        <strong>TIME_WAIT</strong> for 2 × MSL (maximum segment lifetime, the longest a stray packet may survive in the network): 60 s on
        Linux, 30 s on macOS. It exists so a late packet from the old connection can't be mistaken for a new one using the same
        four-tuple, and so the final ACK can be resent if lost.
      </p>
      <Flow
        caption={<>The close handshake. loadgen closed first, so its side ends in TIME_WAIT; kvd's side goes through CLOSE_WAIT (waiting for kvd to call close).</>}
        chart={`stateDiagram-v2
  state "ESTABLISHED" as EST
  state "FIN_WAIT_1" as FW1
  state "FIN_WAIT_2" as FW2
  state "TIME_WAIT (2 x MSL)" as TW
  state "CLOSE_WAIT" as CW
  state "LAST_ACK" as LA
  EST --> FW1 : active side calls close(), sends FIN
  FW1 --> FW2 : gets ACK
  FW2 --> TW : gets peer's FIN, sends ACK
  TW --> [*] : timer expires
  EST --> CW : passive side gets FIN
  CW --> LA : app calls close(), sends FIN
  LA --> [*] : gets ACK`}
      />
      <p>
        We hit it for real in <a href="#/os/io-events">OS-7</a>: 10,000 client connections closed by the client, then an immediate second run of 10,000 more. The client
        needs a fresh <strong>ephemeral port</strong> (a temporary client-side port the kernel picks for you; 49152–65535 on macOS: 16,384 ports) for each connection to the same server address and
        port, and most of them were still in TIME_WAIT:
      </p>
      <Code id="tw" file="Terminal (macOS)" code={TIMEWAIT}
        note="Real output from this Mac (only lines for port 9000 shown). On Linux the same error is errno 99, and you would count with: ss -tan state time-wait | wc -l, or read the summary from ss -s." />
      <Points>
        <li>
          <strong>Fixes:</strong> reuse connections (HTTP keep-alive, connection pools) instead of opening one per request; widen{" "}
          <code>net.ipv4.ip_local_port_range</code>; <code>net.ipv4.tcp_tw_reuse=1</code> lets new <em>outgoing</em> connections reuse
          TIME_WAIT ports safely (with timestamps). Don't shorten TIME_WAIT itself.
        </li>
        <li>
          <code>SO_REUSEADDR</code> on the server lets kvd restart and bind port 9000 even while old connections sit in TIME_WAIT.
        </li>
        <li>
          Thousands of <strong>CLOSE_WAIT</strong> sockets mean the peer closed and <em>your</em> app never called <code>close()</code>: a
          leak in your code.
        </li>
      </Points>

      <h2>Tracing: strace and perf</h2>
      <p>
        <strong>strace</strong> attaches to a process with <code>ptrace</code> and prints every system call with its arguments and result.
        It answers "what is this process actually doing?" without source code or restarts.
      </p>
      <Code id="strace" file="Terminal (Linux)" code={STRACE}
        note="Sample output on Linux; PIDs, fds and addresses will differ. -f follows threads, -e trace= filters calls, -p attaches to a running process. The last line is the 'Too many open files' page, caught in the act." />
      <Callout kind="warn" title="strace slows the process down">
        <p>
          Every traced syscall stops the process twice. A busy server can run 10–100 times slower under strace, so use it briefly in
          production, filter with <code>-e</code>, or use lower-overhead tools (<code>perf trace</code>, bpftrace). On macOS the
          equivalent, <code>dtruss</code>, needs System Integrity Protection relaxed; <code>fs_usage</code> shows file activity.
        </p>
      </Callout>
      <p>
        strace tells you which system calls a process makes. To see where its <em>CPU time</em> goes, you use a profiler:{" "}
        <strong>perf</strong> on Linux, or <strong>async-profiler</strong> for Java. The details are optional for now.
      </p>
      <Deep title="strace -c, perf and flame graphs">
      <Code id="stracec" file="Terminal (Linux)" code={STRACE_C}
        note="Sample output on Linux. -c counts calls and time per syscall instead of printing each one: here kvd spends its kernel time in read/write (real work), futex (threads waiting on locks) and epoll_wait (the JDK's poller)." />
      <p>
        <strong>perf</strong> samples where CPU time goes. <code>perf top -p 4242</code> shows the hottest functions live;{" "}
        <code>perf record -g -p 4242 -- sleep 30</code> then <code>perf report</code> (or a flame graph) shows full call stacks. Java's
        JIT-compiled frames are invisible to plain perf unless you add <code>-XX:+PreserveFramePointer</code> and a symbol map; in practice
        Java teams use <strong>async-profiler</strong>, which combines perf events with the JVM's own stack walking. To read a{" "}
        <strong>flame graph</strong>: each box is a function, its width is the share of samples in which it was on the stack, and the
        boxes above it are the functions it called; look for the widest towers (colours and left-to-right order mean nothing). For counts
        rather than stacks, <code>perf stat</code> reads hardware and kernel counters:
      </p>
      <Code id="perfstat" file="Terminal (Linux)" code={PERF_STAT}
        note="Sample output on Linux; your numbers will differ. 412k context switches in 10 s (about 41k/s, matching vmstat's cs column in the checklist sample below) says kvd's threads block and wake constantly: look at futex in strace -c, or at lock contention in async-profiler's lock mode." />
      </Deep>

      <h2>Brendan Gregg's 60-second checklist</h2>
      <p>
        When a Linux box is slow and you don't know why, these ten commands in order give a first picture in about a minute. Each one
        answers one question:
      </p>
      <Table
        head={["Command", "What it tells you", "Red flag on kvd's box"]}
        rows={[
          [<code>uptime</code>, "load averages over 1, 5, 15 min (runnable + uninterruptible tasks)", "load far above the CPU count, and rising"],
          [<code>dmesg | tail</code>, "kernel messages", "OOM killer, TCP SYN flood / dropped connections, disk errors"],
          [<code>vmstat 1</code>, "r (run queue), free memory, si/so (swap), us/sy/id/wa CPU split", "r > CPUs (saturated); si/so > 0 (swapping); high wa (waiting on disk)"],
          [<code>mpstat -P ALL 1</code>, "per-CPU busy %", "one CPU at 100%, rest idle: a single-threaded bottleneck"],
          [<code>pidstat 1</code>, "CPU per process, rolling", "which process (kvd? GC? a log shipper?)"],
          [<code>iostat -xz 1</code>, "per-disk r/s, w/s, await, %util", "await climbing, %util near 100 on a spinning disk"],
          [<code>free -m</code>, "memory, including buff/cache", "available near 0 (free alone is not the signal)"],
          [<code>sar -n DEV 1</code>, "network packets and KB per interface", "throughput at the NIC's limit"],
          [<code>sar -n TCP,ETCP 1</code>, "new connections/s (active, passive), retransmits", "retrans/s > 0: network loss or an overloaded peer"],
          [<code>top</code>, "everything at a glance; check it matches the above", ""],
        ]}
      />
      <Flow
        caption={<>The checklist as a triage path for the kvd incident.</>}
        chart={`flowchart TD
  U["uptime: load 11 on 4 CPUs"] --> D["dmesg | tail: any OOM kills or TCP drops?"]
  D --> V["vmstat 1: r = 12, us 78, sy 18, si/so 0"]
  V --> Q{"CPU-bound, not swapping"}
  Q --> P["pidstat 1: java PID 4242 at 352% CPU"]
  P --> T["next: perf / async-profiler on 4242<br/>or strace -c to see syscall mix"]
  V --> IO{"high wa?"}
  IO -- "yes" --> IOS["iostat -xz 1: which disk, what await"]
  IO -- "no" --> N["sar -n TCP,ETCP 1: retransmits?"]`}
      />
      <Deep title="What the checklist output looks like">
      <Code id="realcheck" file="Terminal (Linux container, mostly idle)" code={CHECK_REAL}
        note="Real, Linux container on Docker Desktop (BusyBox versions of the tools). dmesg is refused inside an unprivileged container: on a real host run it with sudo. free: 5,961 MB free but 6,999 MB available, because page cache (buff/cache) is given back on demand." />
      <Code id="samplecheck" file="Terminal (Linux, kvd under load)" code={CHECK_SAMPLE} note={SAMPLE + " This is what a CPU-saturated 4-CPU box running kvd might look like: run queue 12, 78% user CPU, java at 352% (3.5 cores), disk and network fine."} />
      </Deep>

      <h2>Containers = namespaces + cgroups</h2>
      <p>
        A container is not a VM. It is an ordinary Linux process with two kinds of fences. <strong>Namespaces</strong> limit what it can{" "}
        <em>see</em>: its own PID numbers, network stack, mount table, hostname, users. <strong>cgroups</strong> (control groups) limit what
        it can <em>use</em>: memory, CPU time, number of processes, I/O. Liz Rice's "containers from scratch" talk builds one in about 60
        lines of Go: <code>clone()</code> with new namespaces, <code>chroot</code> into a root file system, mount a fresh{" "}
        <code>/proc</code>, and write limits into a cgroup.
      </p>
      <Flow
        caption={<>kvd's container is a process with namespaces (what it sees) and a cgroup (what it may use).</>}
        chart={`flowchart LR
  P["kvd process<br/>(a normal Linux process)"] --> NS["namespaces: what it can SEE<br/>pid, net, mnt, uts, ipc, user, cgroup, time"]
  P --> CG["cgroup v2: what it can USE<br/>memory.max, cpu.max, pids.max, io.max"]
  NS --> V["sees itself as PID 1,<br/>hostname kv-1, its own network"]
  CG --> L["512 MB of memory,<br/>2 CPUs' worth of time per 100 ms"]`}
      />
      <Code id="ns" file="Terminal" code={NS_RUN} output={NS_OUT}
        note="Real, Linux container. The shell believes it is PID 1 and the hostname is kv-1. Each namespace has its own inode number; a process outside the container sees different numbers for most of them." />
      <Code id="cg" file="Terminal" code={CG_RUN} output={CG_OUT}
        note="Real, Linux container. The cgroup holds the limits: 536,870,912 bytes = 512 MB, and 200,000 µs of CPU per 100,000 µs period = 2 CPUs. But nproc still says 10 and /proc/meminfo still says 8 GB: those show the host. A program that sizes itself from them will over-commit." />

      <h3>Exit code 137: the OOM kill</h3>
      <Code id="oom" file="Terminal" code={OOM_RUN} output={OOM_OUT}
        note="Real, Linux container. tail /dev/zero buffers an endless line with no newline, growing until the cgroup's memory limit. The kernel's OOM killer sends SIGKILL: exit code 128 + 9 = 137." />
      <p>
        A JVM in a 512 MB container dies the same way, often with no <code>OutOfMemoryError</code> in its log, because the Java heap is only
        part of the process's memory:
      </p>
      <Flow
        caption={<>Why kvd gets OOMKilled although the heap was "only" 384 MB.</>}
        chart={`flowchart TD
  L["container limit: memory.max = 512 MB"] --> H["Java heap<br/>MaxRAMPercentage=75 gives 384 MB"]
  L --> NH["off-heap: metaspace, JIT code cache,<br/>thread stacks, direct ByteBuffers, GC data"]
  H --> S{"heap + off-heap above 512 MB?"}
  NH --> S
  S -- "no" --> OK["runs"]
  S -- "yes" --> K["kernel OOM killer: SIGKILL<br/>exit 137, OOMKilled=true<br/>no Java stack trace"]`}
      />
      <Points>
        <li>
          Since JDK 10 (and 8u191) the JVM reads cgroup limits (<code>UseContainerSupport</code>, Linux only). By default the max heap is
          25% of the memory it sees (<code>MaxRAMPercentage = 25</code>): on this 16 GB Mac, <code>java -XX:+PrintFlagsFinal</code> shows{" "}
          <code>MaxHeapSize = 4294967296</code> (4 GB). In a 512 MB container that would be 128 MB.
        </li>
        <li>
          Typical setting: <code>-XX:MaxRAMPercentage=60</code> to <code>75</code>, leaving the rest for off-heap. Check real usage with{" "}
          <code>-XX:NativeMemoryTracking=summary</code> and <code>jcmd 1 VM.native_memory summary</code>.
        </li>
        <li>
          Old JVMs (before 8u191) read the host's RAM and sized the heap from 8 GB inside a 512 MB box: the classic Kubernetes{" "}
          <code>OOMKilled</code> story.
        </li>
      </Points>

      <h2>CPU caches and false sharing</h2>
      <p>
        CPUs don't read single bytes from RAM; they move <strong>cache lines</strong> (64 bytes on most x86; this M4's{" "}
        <code>sysctl hw.cachelinesize</code> reports 128). Caches are kept coherent per line: to write, a core needs the line in exclusive
        (Modified) state, which invalidates every other core's copy. If two threads write two <em>different</em> variables that happen to
        share a line, the line ping-pongs between cores even though no data is shared. That's <strong>false sharing</strong>.
      </p>
      <Stepper>
        <Step caption={<>counter-a and counter-b are 8 bytes apart: <b>same cache line</b>. Core 0 (thread 1) writes counter-a and owns the line.</>}>
          <Rows head={["", "core 0 (writes counter-a)", "core 1 (writes counter-b)", "line traffic"]} rows={[["line state", "Modified", "Invalid", "—"]]} />
        </Step>
        <Step caption={<>Core 1 writes counter-b. It must take the line: core 0's copy is invalidated and the line moves across (tens of nanoseconds).</>}>
          <Rows head={["", "core 0 (writes counter-a)", "core 1 (writes counter-b)", "line traffic"]} rows={[["line state", "Invalid", "Modified", "line moves 0 → 1"]]} hl={[1]} />
        </Step>
        <Step caption={<>Core 0 writes counter-a again and steals the line back. This repeats on nearly every increment: 100 million times per thread.</>}>
          <Rows head={["", "core 0 (writes counter-a)", "core 1 (writes counter-b)", "line traffic"]} rows={[["line state", "Modified", "Invalid", "line moves 1 → 0"]]} hl={[1]} />
        </Step>
        <Step caption={<>Padded: counter-a and counter-b are 128 bytes apart, on <b>different lines</b>. Each core keeps its own line in Modified state; no traffic at all.</>}>
          <Rows head={["", "core 0 (writes counter-a)", "core 1 (writes counter-b)", "line traffic"]} rows={[["line A", "Modified", "—", "none"], ["line B", "—", "Modified", "none"]]} />
        </Step>
      </Stepper>
      <Code id="fs" file="FalseSharing.java" code={FALSE} output={FALSE_OUT}
        note="Real run on an Apple M4, JDK 26. Same work, 3.4x slower when the counters share a line. Surprise: 64 bytes apart was already enough here, although sysctl reports 128-byte lines; pad to 128 to be safe across CPUs." />
      <p>
        The fix: put hot fields that different threads write at least 128 bytes apart (padding), so each lives on its own line.
      </p>
      <Deep title="@Contended, LongAdder and more cache effects">
      <Points>
        <li>
          Fixes: pad hot per-thread fields apart, or annotate with <code>@jdk.internal.vm.annotation.Contended</code> (JDK-internal; needs{" "}
          <code>-XX:-RestrictContended</code> for your own classes). Its default padding, <code>ContendedPaddingWidth</code>, is 128 bytes on
          this JVM.
        </li>
        <li>
          Real code: <code>LongAdder</code>'s cells are <code>@Contended</code> (that's part of why it beat <code>AtomicLong</code> in <a href="#/os/java-threads">OS-6</a>);
          the LMAX Disruptor pads its sequence counters.
        </li>
        <li>
          Igor Ostrovsky's "Gallery of processor cache effects" shows the rest: stride and cache-line size, L1/L2 sizes from a timing graph,
          instruction-level parallelism, associativity.
        </li>
      </Points>
      </Deep>

      <h2>Context switches and the page cache, from /proc</h2>
      <p>
        Linux counts, per process, how often it gave up the CPU. These are the two arrows out of Running in{" "}
        <a href="#/os/process">the process lesson</a>'s state diagram. A <strong>voluntary</strong> switch: the process blocked
        (Running → Blocked: I/O, sleep, a lock). A <strong>nonvoluntary</strong> switch: the timer interrupt fired, its time slice
        was over and someone else was waiting (Running → Ready, preempted). Run three processes pinned to one CPU: one that sleeps 500 times, two that spin:
      </p>
      <Code id="ctxt" file="ctxt.py" code={CTXT_PY}
        output={`$ docker run --rm --cpuset-cpus=0 -v "$PWD":/w --entrypoint python3 <a python image> /w/ctxt.py
` + CTXT_OUT}
        note="Real, Linux container (one CPU). The sleeper switched exactly 500 times, all voluntary. The two spinners never blocked, so every switch was forced by the scheduler while they fought over one CPU." />
      <Points>
        <li>
          A Java service with a huge <strong>voluntary</strong> count is waiting a lot (I/O, locks: look at futex in <code>strace -c</code>).
          A huge <strong>nonvoluntary</strong> count means CPU contention: more runnable threads than CPUs, or a container CPU quota
          throttling it (check <code>cpu.stat</code>'s <code>nr_throttled</code>).
        </li>
        <li>
          System-wide: the <code>cs</code> column of <code>vmstat 1</code>; per thread: <code>pidstat -w 1</code>.
        </li>
        <li>
          Page cache: on a healthy Linux box "free" memory is small because the kernel caches file pages in otherwise unused RAM
          (<code>buff/cache</code> = 1,354 MB above). Look at <strong>available</strong>, not free.
        </li>
      </Points>

      <h2>Predict the output</h2>
      <Trap n={1} title="Exit 137, no stack trace" tag="containers" q="kvd's container restarts with exit code 137. The Java log ends mid-line with no OutOfMemoryError. What happened, and what do you check?">
        <p>
          The kernel's OOM killer sent SIGKILL (128 + 9) because the cgroup's <code>memory.max</code> was hit. A Java OOM would have
          printed a stack trace; SIGKILL can't be caught. Check <code>docker inspect</code> (<code>OOMKilled=true</code>) or{" "}
          <code>kubectl describe pod</code> ("OOMKilled"), then compare heap size + off-heap (NMT) with the limit.
        </p>
      </Trap>
      <Trap n={2} title="Load average 10" tag="60-second checklist" q="uptime shows load average 10.0 on a 10-CPU machine. Is it overloaded?">
        <p>
          Not necessarily: about one runnable task per CPU is "fully busy, no queue". On Linux the load also counts tasks in uninterruptible
          sleep (usually disk I/O), so check <code>vmstat</code>'s <code>r</code> vs <code>b</code> and <code>wa</code> before concluding
          it's CPU.
        </p>
      </Trap>
      <Trap n={3} title="Pad by 64" tag="false sharing" q="You pad two hot counters 64 bytes apart. Is false sharing gone on every CPU?">
        <p>
          On most x86 CPUs, yes (64-byte lines). But some CPUs use 128-byte lines or prefetch adjacent line pairs, and Apple's M-series reports
          128. Our M4 run was fine at 64, but the safe portable choice is 128, which is what the JDK's <code>@Contended</code> uses.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="A service logs 'Too many open files'. How do you investigate and fix it?">
        <Four
          d={<>The process hit its file-descriptor limit (<code>RLIMIT_NOFILE</code>); every socket, file and pipe counts.</>}
          m={<>Compare <code>ls /proc/&lt;pid&gt;/fd | wc -l</code> (or <code>lsof -p</code>) with <code>cat /proc/&lt;pid&gt;/limits</code>. If the count grows forever, find the leak (what type of fd dominates?). If it's real load, raise the limit where the process starts: systemd <code>LimitNOFILE</code>, Docker <code>--ulimit</code>, limits.conf.</>}
          t={<>Raising the limit is instant but can hide a leak; fixing the leak takes code changes. Each fd costs kernel memory, so limits are not free to raise system-wide.</>}
          r={<>Our TooManyFiles test failed at 252 with <code>ulimit -n 256</code>. <a href="#/os/capstone-server">Capstone C3</a>'s server crashed on <code>accept()</code> with the same error until the limit was raised and the loop handled it.</>}
        />
      </QA>
      <QA level="mid" q="TIME_WAIT vs CLOSE_WAIT: what do lots of each mean?">
        <Four
          d={<>TIME_WAIT: state of the side that closed first, held for 2 × MSL. CLOSE_WAIT: the peer has closed, and the local app hasn't called close() yet.</>}
          m={<>TIME_WAIT keeps the four-tuple reserved so late packets can't corrupt a new connection and the final ACK can be resent. CLOSE_WAIT lasts until the application closes its socket.</>}
          t={<>Many TIME_WAITs on a client can exhaust ephemeral ports (fix with connection reuse, a wider port range, tcp_tw_reuse). Many CLOSE_WAITs are always an application bug (a socket leak).</>}
          r={<>Our second 10,000-connection run failed with "Can't assign requested address" while 11,392 TIME_WAIT sockets held port 9000's client ports. HTTP keep-alive and JDBC pools exist largely to avoid this churn.</>}
        />
      </QA>
      <QA level="mid" q="What is a container, technically? How is it different from a VM?">
        <Four
          d={<>A container is a group of ordinary processes isolated by namespaces and limited by cgroups, sharing the host kernel.</>}
          m={<>Namespaces (pid, net, mnt, uts, ipc, user, cgroup, time) give it its own view; cgroups cap memory, CPU, pids and I/O; a layered root file system (overlayfs) gives it its own files. A VM runs a whole guest kernel on virtual hardware.</>}
          t={<>Containers start in milliseconds and cost almost no memory overhead but share one kernel (weaker isolation, same kernel version); VMs isolate better and can run another OS, at higher cost.</>}
          r={<>Our Alpine container saw itself as PID 1 with hostname kv-1, had <code>memory.max = 536870912</code>, yet <code>nproc</code> said 10: limits live in the cgroup, not in what /proc reports.</>}
        />
      </QA>
      <QA level="mid" q="Why does a JVM in Kubernetes get OOMKilled with exit 137, and how do you size it?">
        <Four
          d={<>Exit 137 = killed by SIGKILL (128 + 9); OOMKilled means the cgroup memory limit was exceeded and the kernel killed the process.</>}
          m={<>The limit covers the whole process: heap + metaspace + code cache + thread stacks + direct buffers + GC structures. A container-aware JVM sizes the heap as a percentage of the limit (default 25%); if heap + off-heap exceed the limit, the kernel kills it without a Java error.</>}
          t={<>A bigger heap percentage means fewer GCs but less headroom for off-heap; too small wastes the container. Typical: MaxRAMPercentage 60–75, measured with Native Memory Tracking.</>}
          r={<>We reproduced exit 137 / <code>OOMKilled=true</code> in a 64 MB container. Pre-8u191 JVMs ignored cgroups and sized the heap from host RAM.</>}
        />
      </QA>
      <QA level="adv" q="What is false sharing and how do you detect and fix it?">
        <Four
          d={<>A slowdown when threads on different cores write different variables that live in the same cache line.</>}
          m={<>Coherence works per line: each write needs the line exclusive, invalidating the other core's copy, so the line bounces between cores on every write even though no data is logically shared.</>}
          t={<>Padding or <code>@Contended</code> fixes it at the cost of memory (128 bytes per hot field); only worth it for very hot, per-thread written fields.</>}
          r={<>Our benchmark: 623–640 ms with counters 8 bytes apart vs 182–197 ms padded. Detect with <code>perf c2c</code> on Linux; JDK uses <code>@Contended</code> in LongAdder, ForkJoinPool and Thread.</>}
        />
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Fix the fd leak"
        hint={<>try-with-resources (<code>try (var in = ...) {"{ ... }"}</code>) calls <code>close()</code> when the block ends, even on an exception.</>}
        solution={
          <Code id="closed" file="ClosedFiles.java" code={CLOSED}
            output={`$ bash -c 'ulimit -n 256; java ClosedFiles'
opened and closed 10000 files
fds open now: 5`}
            note="Real run on macOS, JDK 26. 10,000 opens under a limit of 256 work because each file is closed before the next is opened. /dev/fd lists this process's own open fds (stdin, stdout, stderr, one JVM file and the listing itself); on Linux /proc/self/fd works too." />
        }
      >
        <p>
          Rewrite <code>TooManyFiles</code> so it opens <code>/dev/null</code> 10,000 times, reads one byte each time, and still works
          under <code>ulimit -n 256</code>. At the end, print how many fds the process has open.
        </p>
      </Exercise>
      <Exercise
        title="When do the ports run out? (on paper)"
        hint={<>Count the ports in the range (last − first + 1). A port stays unusable for the whole TIME_WAIT period after its connection closes.</>}
        solution={
          <Points>
            <li>Ports: 60,999 − 32,768 + 1 = <strong>28,232</strong>.</li>
            <li>
              Every request uses a new port, and no port comes back until 60 s after its connection closed. At 1,000 new connections per
              second, the 28,232 ports last 28,232 / 1,000 ≈ <strong>28 seconds</strong>; then <code>connect()</code> fails with "Cannot
              assign requested address" (errno 99 on Linux).
            </li>
            <li>
              Sustainable rate: 28,232 / 60 ≈ <strong>470 new connections per second</strong> to one server IP and port.
            </li>
            <li>
              Fix: a keep-alive pool of, say, 20 connections reused for every request needs 20 ports, not 1,000 a second.
            </li>
          </Points>
        }
      >
        <p>
          A Linux client calls kvd at 1,000 requests per second, opening a new TCP connection for every request and closing it first (so
          the client side gets TIME_WAIT, 60 s). Its ephemeral port range is 32768–60999. How long until it fails, what is the highest
          sustainable rate, and what is the fix?
        </p>
      </Exercise>
      <Exercise
        title="Will this JVM get exit 137? (on paper)"
        hint={<>Add up everything the process can use: heap + thread stacks + metaspace + code cache + GC data. Compare with the container limit.</>}
        solution={
          <Points>
            <li>Heap = 75% of 1,024 MB = <strong>768 MB</strong>.</li>
            <li>Off-heap: 200 threads × 1 MB = 200 MB, + 80 + 48 + 40 = <strong>368 MB</strong>.</li>
            <li>
              Total = 768 + 368 = <strong>1,136 MB &gt; 1,024 MB</strong>. Once the heap fills up, the process crosses the cgroup limit and
              the kernel kills it: exit 137, no Java error.
            </li>
            <li>
              Largest heap that fits: 1,024 − 368 = 656 MB, which is 64% of the limit. Use <code>-XX:MaxRAMPercentage=60</code> (614 MB)
              to keep a margin, then confirm with Native Memory Tracking.
            </li>
          </Points>
        }
      >
        <p>
          kvd runs in a container with <code>--memory=1g</code> and <code>-XX:MaxRAMPercentage=75</code>. It has 200 platform threads
          (1 MB stack each, the Linux x64 default; it is 2 MB on ARM64, and on this Mac; count them as fully used for a worst case), 80 MB of metaspace, a 48 MB JIT code cache and
          40 MB of GC data. Can it be OOM-killed? What <code>MaxRAMPercentage</code> would you pick?
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (Tier 2, about 25 hours across weeks)">
        <Points>
          <li>
            Beej's Guide to Network Programming: system calls (socket, bind, listen, accept, connect, send/recv, close), then the poll()
            section. Write a tiny TCP server in C; watch <code>ss -lnt</code> while you flood it.
          </li>
          <li>Mythili Vutukuru's epoll key-value server lab (from her course page).</li>
          <li>
            Julia Evans' strace zine; then <code>strace -f -e trace=network</code> your Capstone server and <code>strace -c</code> it under
            load.
          </li>
          <li>
            Brendan Gregg's "Linux Performance Analysis in 60,000 Milliseconds": run all ten commands on a Linux VM while{" "}
            <code>stress-ng --cpu 4</code> runs, and again with a disk-heavy load. Write one line per command on what it showed.
          </li>
          <li>Liz Rice's containers-from-scratch repository and talk: build it, then add a memory cgroup and trigger exit 137.</li>
          <li>Gallery of processor cache effects: reproduce examples 1–3 in Java; rerun FalseSharing with gaps 1, 2, 4, 8, 16.</li>
          <li>TLPI (reference, not cover to cover): ch 20–22 signals, 24–27 process creation and exec, 44 pipes, 49 memory mappings, 63 alternative I/O models.</li>
        </Points>
      </Callout>

      <Recap
        items={[
          <>listen's backlog is the accept queue, capped by somaxconn (128 on this Mac). Every socket is an fd; EMFILE = "Too many open files".</>,
          <>TIME_WAIT sits on the side that closes first for 2 × MSL; it can exhaust client ports. CLOSE_WAIT piling up = your app isn't closing.</>,
          <>strace shows syscalls (slow, use briefly); perf / async-profiler show where CPU goes; the 60-second checklist gives the first picture.</>,
          <>Container = namespaces (see) + cgroups (use). Exit 137 = SIGKILL from the OOM killer: heap + off-heap exceeded memory.max.</>,
          <>False sharing: separate variables on one cache line ping-pong between cores (3.4× slower here). Pad to 128 bytes.</>,
          <>voluntary_ctxt_switches = blocking; nonvoluntary = CPU contention. Look at "available", not "free".</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain backlog vs somaxconn, and reproduce and fix "Too many open files" (find the fd count, raise the limit, handle EMFILE in accept).</>,
          <>You can explain TIME_WAIT vs CLOSE_WAIT and diagnose ephemeral-port exhaustion with <code>ss</code> or <code>netstat</code>.</>,
          <>You can say what each of the ten 60-second-checklist commands tells you, using the outputs on this page. Running them yourself on a Linux VM or WSL2 is optional.</>,
          <>You solved the "Will this JVM get exit 137?" Exercise and can explain namespaces vs cgroups. Showing them inside a real container (Docker) is optional.</>,
          <>You ran a false-sharing benchmark and can explain the numbers with cache lines and coherence.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 2: Capstone C3                                               */
/* ================================================================== */

const BLOCKING = `import java.io.*;
import java.net.*;
import java.util.concurrent.ConcurrentHashMap;

// Models 1 and 3: one thread per connection. Run with "platform" or "virtual".
// Protocol, one line each way:  PUT key value -> OK     GET key -> value (or NULL)
public class BlockingServer {
    static final ConcurrentHashMap<String, String> store = new ConcurrentHashMap<>(); // stand-in for the C2 KV store

    static void serve(Socket s) {
        try (s; var in = new BufferedReader(new InputStreamReader(s.getInputStream()));
             var out = new PrintWriter(new BufferedWriter(new OutputStreamWriter(s.getOutputStream())))) {
            String line;
            while ((line = in.readLine()) != null) {          // blocks: the thread parks here while idle
                String[] p = line.split(" ", 3);
                if (p[0].equals("PUT") && p.length == 3) { store.put(p[1], p[2]); out.println("OK"); }
                else if (p[0].equals("GET") && p.length >= 2) out.println(store.getOrDefault(p[1], "NULL"));
                else out.println("ERR");
                out.flush();
            }
        } catch (IOException e) { /* client went away */ }
    }

    public static void main(String[] args) throws Exception {
        boolean virtual = args.length > 0 && args[0].equals("virtual");
        Thread.Builder builder = virtual ? Thread.ofVirtual().name("conn-", 0) : Thread.ofPlatform().name("conn-", 0);
        try (ServerSocket ss = new ServerSocket()) {
            ss.bind(new InetSocketAddress("127.0.0.1", 9000), 1024);   // backlog 1024
            System.out.println((virtual ? "virtual" : "platform") + " thread-per-connection server on :9000, pid " + ProcessHandle.current().pid());
            int accepted = 0, refused = 0;
            while (true) {
                Socket s;
                try { s = ss.accept(); }
                catch (IOException e) {                        // e.g. "Too many open files": log, back off, keep serving
                    System.out.println("accept failed: " + e.getMessage());
                    Thread.sleep(100);
                    continue;
                }
                accepted++;
                try {
                    builder.start(() -> serve(s));
                } catch (OutOfMemoryError e) {                 // platform threads run out first
                    if (refused++ == 0) System.out.println("connection " + accepted + ": " + e.getMessage());
                    s.close();
                }
            }
        }
    }
}`;

const NIO = String.raw`import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.ByteBuffer;
import java.nio.channels.*;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.concurrent.ConcurrentHashMap;

// Model 2: one thread, one Selector (epoll on Linux, kqueue on macOS), non-blocking channels.
public class NioServer {
    static final ConcurrentHashMap<String, String> store = new ConcurrentHashMap<>();

    static String handle(String line) {
        String[] p = line.split(" ", 3);
        if (p[0].equals("PUT") && p.length == 3) { store.put(p[1], p[2]); return "OK\n"; }
        if (p[0].equals("GET") && p.length >= 2) return store.getOrDefault(p[1], "NULL") + "\n";
        return "ERR\n";
    }

    public static void main(String[] args) throws Exception {
        Selector sel = Selector.open();
        ServerSocketChannel ssc = ServerSocketChannel.open();
        ssc.bind(new InetSocketAddress("127.0.0.1", 9000), 1024);
        ssc.configureBlocking(false);
        ssc.register(sel, SelectionKey.OP_ACCEPT);
        System.out.println("NIO selector server on :9000, pid " + ProcessHandle.current().pid());

        while (true) {
            sel.select();                                          // sleep until some channel is ready
            Iterator<SelectionKey> it = sel.selectedKeys().iterator();
            while (it.hasNext()) {
                SelectionKey key = it.next();
                it.remove();
                if (key.isAcceptable()) {
                    SocketChannel c;
                    while (true) {
                        try { c = ssc.accept(); }
                        catch (IOException e) {                // "Too many open files": without the sleep, select() fires again at once
                            System.out.println("accept failed: " + e.getMessage());
                            Thread.sleep(100);
                            break;
                        }
                        if (c == null) break;
                        c.configureBlocking(false);
                        c.register(sel, SelectionKey.OP_READ, ByteBuffer.allocate(1024)); // per-connection buffer
                    }
                } else if (key.isReadable()) {
                    SocketChannel c = (SocketChannel) key.channel();
                    ByteBuffer buf = (ByteBuffer) key.attachment();
                    int n;
                    try { n = c.read(buf); } catch (IOException e) { n = -1; }
                    if (n < 0) { key.cancel(); c.close(); continue; }
                    buf.flip();                                    // find complete lines; keep a partial one
                    int start = 0;
                    StringBuilder reply = new StringBuilder();
                    for (int i = 0; i < buf.limit(); i++) {
                        if (buf.get(i) == '\n') {
                            byte[] line = new byte[i - start];
                            buf.get(start, line);
                            reply.append(handle(new String(line, StandardCharsets.UTF_8)));
                            start = i + 1;
                        }
                    }
                    buf.position(start);
                    buf.compact();
                    ByteBuffer out = ByteBuffer.wrap(reply.toString().getBytes(StandardCharsets.UTF_8));
                    // shortcut: spins if the client's socket buffer is full; production code registers OP_WRITE
                    while (out.hasRemaining()) c.write(out);
                }
            }
        }
    }
}`;

const LOAD = `import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;

// java Load IDLE ACTIVE REQUESTS HOLD_SECONDS
// Opens IDLE connections that never send, holds them, then runs ACTIVE clients
// that each send REQUESTS PUT/GET pairs, and prints p50/p99 latency.
public class Load {
    public static void main(String[] args) throws Exception {
        int idle = Integer.parseInt(args[0]), active = Integer.parseInt(args[1]);
        int reqs = Integer.parseInt(args[2]), hold = Integer.parseInt(args[3]);
        List<Socket> idles = new ArrayList<>();
        int resets = 0;
        while (idles.size() < idle && resets < 200) {
            try { idles.add(new Socket("127.0.0.1", 9000)); }
            catch (IOException e) { resets++; Thread.sleep(5); }   // backlog full: back off and retry, like a real client
        }
        if (resets > 0) System.out.println("connect failures (retried): " + resets);
        System.out.println("idle connections open: " + idles.size() + "; holding " + hold + " s");
        Thread.sleep(hold * 1000L);

        long[][] lat = new long[active][reqs];
        var failed = new java.util.concurrent.atomic.AtomicInteger();
        long t0 = System.nanoTime();
        try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int c = 0; c < active; c++) {
                int id = c;
                ex.submit(() -> {
                    try (Socket s = new Socket("127.0.0.1", 9000);
                         var in = new BufferedReader(new InputStreamReader(s.getInputStream()));
                         var out = new PrintWriter(s.getOutputStream(), true)) {
                        for (int r = 0; r < reqs; r++) {
                            long t = System.nanoTime();
                            out.println(r % 2 == 0 ? "PUT seat-" + id + " booked-" + r : "GET seat-" + id);
                            if (in.readLine() == null) { failed.incrementAndGet(); break; }   // server dropped us
                            lat[id][r] = System.nanoTime() - t;
                        }
                    }
                    return null;
                });
            }
        }
        double secs = (System.nanoTime() - t0) / 1e9;
        if (failed.get() > 0) System.out.println("clients dropped by the server: " + failed.get() + " of " + active);
        long[] all = Arrays.stream(lat).flatMapToLong(Arrays::stream).filter(x -> x > 0).sorted().toArray();
        if (all.length == 0) { System.out.println("no request succeeded"); return; }
        System.out.printf("%d requests from %d clients: %.0f req/s, p50 %.0f us, p99 %.0f us%n",
            all.length, active, all.length / secs, all[all.length / 2] / 1e3, all[(int) (all.length * 0.99)] / 1e3);
        for (Socket s : idles) s.close();
    }
}`;

const RUN_SH = `# run.sh "java BlockingServer platform" 10000   (macOS; wait for TIME_WAIT to clear between runs)
$1 > server.log 2>&1 & SP=$!
sleep 1
java Load $2 50 2000 6 > load.log 2>&1 & LP=$!
until grep -q "holding" load.log; do sleep 0.5; done
sleep 4
echo "server threads: $(ps -M -p $SP | tail -n +2 | wc -l)   RSS: $(( $(ps -o rss= -p $SP) / 1024 )) MB"
wait $LP; cat load.log; kill $SP`;

const RUN_PLATFORM = `== java BlockingServer platform   (10,000 idle)
platform thread-per-connection server on :9000, pid N
[1.399s][warning][os,thread] Failed to start thread "Unknown thread" - pthread_create failed (EAGAIN) for attributes: stacksize: 2048k, guardsize: 16k, detached.
connection 4066: unable to create native thread: possibly out of memory or process/resource limits reached
server threads: 4095   RSS: 209 MB
connect failures (retried): 200
idle connections open: 4449; holding 6 s
12000 requests from 50 clients: 28026 req/s, p50 25 us, p99 110 us`;

const RUN_VIRTUAL = `== java BlockingServer virtual   (10,000 idle)
virtual thread-per-connection server on :9000, pid N
server threads: 45   RSS: 302 MB
idle connections open: 10000; holding 6 s
100000 requests from 50 clients: 118930 req/s, p50 327 us, p99 1588 us`;

const RUN_NIO = `== java NioServer   (10,000 idle)
NIO selector server on :9000, pid N
server threads: 23   RSS: 57 MB
idle connections open: 10000; holding 6 s
100000 requests from 50 clients: 120684 req/s, p50 275 us, p99 2255 us`;

const EMFILE_RUN = `$ bash -c 'ulimit -n 256; exec java BlockingServer virtual' &     # FIRST version: no try/catch around accept()
$ java Load 1000 5 100 2`;

const EMFILE_OUT = `virtual thread-per-connection server on :9000, pid N
Exception in thread "main" java.io.IOException: Too many open files
	at java.base/sun.nio.ch.Net.accept(Native Method)
	at java.base/sun.nio.ch.NioSocketImpl.accept(NioSocketImpl.java:755)
	at java.base/java.net.ServerSocket.implAccept(ServerSocket.java:593)
	...
	at java.base/java.net.ServerSocket.accept(ServerSocket.java:441)
	at BlockingServer.main(BlockingServer.java:32)`;

const EMFILE_FIX = `# with the try/catch + back-off (lines 33-38), still ulimit -n 256: server survives but can't take more
$ sort server.log | uniq -c
 141 accept failed: Too many open files
   1 virtual thread-per-connection server on :9000, pid N

# the real fix: raise the limit
$ bash -c 'ulimit -n 20000; exec java BlockingServer virtual' &
$ java Load 1000 5 100 2
idle connections open: 1000; holding 2 s
500 requests from 5 clients: 16823 req/s, p50 177 us, p99 1235 us`;

const DOCKER_OOM = `# Linux + Docker recipe, not run here (it needs a JDK image). Two small edits first: BlockingServer binds
# "0.0.0.0" instead of "127.0.0.1" (line 28); Load connects to "kv" instead of "127.0.0.1" (lines 16 and 30).
$ docker network create kvnet
$ docker run -d --name kv --network kvnet --memory=512m --memory-swap=512m \\
    --ulimit nofile=100000:100000 -v "$PWD":/app -w /app eclipse-temurin:25 \\
    java -Xmx1g BlockingServer virtual            # heap limit ABOVE the 512 MB container limit
$ for i in 1 2 3; do                               # 3 client containers = 3 source IP addresses
    docker run -d --network kvnet --ulimit nofile=100000:100000 -v "$PWD":/app -w /app \\
      eclipse-temurin:25 java Load 15000 0 0 600
  done
$ docker stats kv                                  # MEM USAGE climbs toward 512MiB, then the container is gone
$ docker inspect kv --format '{{.State.OOMKilled}} {{.State.ExitCode}}'   # expect: true 137`;

function CapstoneBody() {
  return (
    <>
      <Scenario
        title="Capstone C3: one KV server, three concurrency models"
        cast={[
          ["store", <>the key-value store from <a href="#/dbms/capstone-kv">Capstone C2</a> (here a ConcurrentHashMap stand-in)</>],
          ["BlockingServer platform", "model 1: one platform (OS) thread per connection"],
          ["NioServer", "model 2: one thread and a java.nio Selector (epoll on Linux, kqueue on macOS)"],
          ["BlockingServer virtual", "model 3: the same blocking code, one virtual thread per connection"],
          ["Load", "the client: opens N idle connections, then 50 active clients send PUT/GET and measure latency"],
          ["seat-<id>", "the keys the active clients write and read"],
        ]}
      >
        <p>
          <a href="#/dbms/capstone-kv">C2</a> gave you a durable KV store. C3 puts a network front-end on it, three times, and makes each version prove itself under the
          same test: hold 10,000 idle connections, serve 50 busy clients, and report threads, memory and latency. Same protocol, same store,
          same client; only the concurrency model changes. Everything below was compiled and run on the Mac (JDK 26); the Linux-only
          acceptance steps are written as recipes.
        </p>
      </Scenario>

      <h2>Spec and acceptance criteria</h2>
      <Table
        head={["Acceptance criterion (roadmap T-8)", "How to measure", "Status here"]}
        rows={[
          ["Each model holds 10k idle connections; record RSS and thread count", <><code>ps -o rss=</code> / <code>ps -M</code> (macOS); <code>/proc/&lt;pid&gt;/status</code> VmRSS + Threads (Linux)</>, "run on macOS: see results"],
          ["Hit and fix \"Too many open files\"", <><code>ulimit -n 256</code>, then raise it and handle EMFILE in accept</>, "run on macOS"],
          ["p50 / p99 latency with wrk", <><code>wrk</code> needs HTTP; with the line protocol below we measured with our own Load client</>, "run on macOS with Load"],
          [<>Extra (not a T-8 criterion): <code>strace -c</code> each model</>, <><code>strace -c -f -p &lt;pid&gt;</code> under load (Linux)</>, "recipe (Linux only)"],
          ["Virtual-thread version in docker --memory=512m pushed to OOM (exit 137)", <><code>docker inspect</code> OOMKilled / ExitCode</>, <>recipe; exit 137 itself shown for real in the <a href="#/os/linux-backend">Linux lesson</a></>],
        ]}
      />
      <p>
        <strong>Protocol:</strong> one text line per request and per reply. <code>PUT seat-7 booked-0</code> → <code>OK</code>;{" "}
        <code>GET seat-7</code> → <code>booked-0</code> (or <code>NULL</code>). A line protocol keeps the servers small; to use{" "}
        <code>wrk</code> as the roadmap says, add a minimal HTTP layer (parse the request line and headers up to the blank line, answer with{" "}
        <code>Content-Length</code>) or use a raw-TCP load tool.
      </p>
      <Flow
        caption={<>The three models side by side, with what each does while a connection is idle.</>}
        chart={`flowchart TB
  subgraph M1["1 · platform thread per connection"]
    A1["accept loop"] --> T1["OS thread per socket<br/>blocks in readLine()"]
  end
  subgraph M2["2 · NIO Selector"]
    S2["one thread: select()"] --> R2["ready keys only<br/>non-blocking read, write"]
  end
  subgraph M3["3 · virtual thread per connection"]
    A3["accept loop"] --> V3["virtual thread per socket<br/>readLine() unmounts it"]
    V3 --> C3["~10 carrier threads<br/>+ JDK poller (epoll/kqueue)"]
  end`}
      />

      <h2>Models 1 and 3: the same blocking code</h2>
      <p>
        One class serves both. The only difference is the <code>Thread.Builder</code> on line 26: platform or virtual. The handler is
        plain blocking Java (readLine, println), easy to read and debug.
      </p>
      <Code id="blocking" file="BlockingServer.java" code={BLOCKING} hl="14,26,28,33-38,42-44" />
      <Points>
        <li>Line 14: an idle connection's thread sits here. For a platform thread that's a parked OS thread with a stack reservation (2 MB on this Mac, 1 MB by default on Linux); for a virtual thread, a small heap object.</li>
        <li>Line 28: backlog 1024, which macOS silently caps at 128 (<code>kern.ipc.somaxconn</code>).</li>
        <li>Lines 33–38: the "Too many open files" fix in code: never let a failed <code>accept()</code> kill the server; log and back off.</li>
        <li>Lines 42–44: platform threads hit an OS limit first (<code>OutOfMemoryError: unable to create native thread</code>).</li>
      </Points>
      <p>
        In the virtual model, line 14 looks blocking but no OS thread waits there. What happens when <code>conn-42</code>'s client is
        idle and then sends <code>GET seat-7</code>:
      </p>
      <Flow
        caption={<>A virtual thread parks on <code>readLine()</code> and is woken by the JDK's poller thread, which watches all idle sockets with epoll (Linux) or kqueue (macOS). This is why 10,000 idle connections needed only ~45 threads.</>}
        chart={`sequenceDiagram
  participant VT as virtual thread conn-42
  participant C as carrier thread
  participant P as JDK poller (epoll or kqueue)
  participant K as kernel socket
  VT->>K: readLine() calls read(), no data yet (EAGAIN)
  VT->>P: register the socket fd, then park
  Note over VT,C: conn-42's frames move to the heap, the carrier is free
  C->>C: runs other virtual threads meanwhile
  K-->>P: GET seat-7 arrives, fd is readable
  P->>VT: unpark conn-42 (back onto the scheduler queue)
  VT->>C: mounted on any free carrier
  VT->>K: read() returns the bytes, readLine() returns GET seat-7`}
      />

      <h2>Model 2: one thread and a Selector</h2>
      <Stepper code="nio" after={<Code id="nio" file="NioServer.java" code={NIO} hl="29,45,51,53-65" />}>
        <Step line={29} caption={<><code>sel.select()</code>: the only thread sleeps until at least one registered channel is ready. Underneath this is <code>kevent</code> on macOS, <code>epoll_wait</code> on Linux.</>}>
          <Rows head={["registered keys", "ready keys", "the one thread"]} rows={[["1 (listening socket, OP_ACCEPT)", "—", "asleep in select()"]]} />
        </Step>
        <Step line="34-46" caption={<>OP_ACCEPT fired: accept every pending connection, make it non-blocking, register it for OP_READ with its own 1 KB buffer (line 45). 10,000 idle connections = 10,000 keys + 10 MB of buffers, and zero threads.</>}>
          <Rows head={["registered keys", "ready keys", "the one thread"]} rows={[["1 + 10,000 (OP_READ, 1 KB buffer each)", "listening socket", "accept() until null"]]} />
        </Step>
        <Step line="47-52" caption={<>OP_READ fired for one client, say the one writing <code>seat-7</code>. <code>read</code> returns whatever bytes have arrived: maybe one line, maybe half a line, maybe three lines. −1 means the client closed.</>}>
          <Rows head={["registered keys", "ready keys", "the one thread"]} rows={[["10,001", "seat-7 client", "read() got \"PUT seat-7 boo\" (half a line)"]]} hl={[1]} />
        </Step>
        <Step line="53-65" caption={<>The <b>partial-read problem</b>: find each complete line (up to <code>\n</code>), handle it, and keep any trailing half-line for next time (<code>compact</code>). Blocking code never sees this because <code>readLine</code> hides it.</>}>
          <Rows head={["registered keys", "ready keys", "the one thread"]} rows={[["10,001", "seat-7 client (again)", "buffer now \"PUT seat-7 booked-0\\n\": handle it, reply OK"]]} hl={[1]} />
        </Step>
        <Step line="66-68" caption={<>Write the replies. The skeleton loops until all bytes are written; a production server would register OP_WRITE and resume when the socket has room (the <code>shortcut:</code> comment on line 67 marks this).</>}>
          <Rows head={["registered keys", "ready keys", "the one thread"]} rows={[["10,001", "—", "write(\"OK\\n\"), back to select()"]]} />
        </Step>
      </Stepper>

      <h2>The load client</h2>
      <Code id="load" file="Load.java" code={LOAD} hl="15-18,34-37" />
      <Code id="runsh" file="run.sh" code={RUN_SH} />

      <h2>Results: 10,000 idle connections (macOS, JDK 26)</h2>
      <Code id="rplat" file="Terminal" code={`$ sh run.sh "java BlockingServer platform" 10000`} output={RUN_PLATFORM}
        note="Real run (JVM warning lines repeat thousands of times; one kept). The server could not create thread number 4,066: macOS allows 4,096 threads per process. Only 12,000 of 100,000 requests completed (6 of the 50 active clients); the other clients' connections were closed by the server, so this latency line is not comparable." />
      <Code id="rvirt" file="Terminal" code={`$ sh run.sh "java BlockingServer virtual" 10000`} output={RUN_VIRTUAL} />
      <Code id="rnio" file="Terminal" code={`$ sh run.sh "java NioServer" 10000`} output={RUN_NIO} />
      <Rows
        title="Summary, from the runs above plus a second set with 2,000 idle connections (so the platform model can take part)"
        head={["model", "idle conns", "server threads", "RSS", "req/s (50 clients)", "p50", "p99"]}
        rows={[
          ["platform", "10,000", "4,095 (failed at 4,066)", "209 MB", "—", "—", "—"],
          ["virtual", "10,000", "45", "302 MB", "118,930", "327 µs", "1,588 µs"],
          ["NIO selector", "10,000", "23", "57 MB", "120,684", "275 µs", "2,255 µs"],
          ["platform", "2,000", "2,030", "183 MB", "138,225", "298 µs", "1,079 µs"],
          ["virtual", "2,000", "36", "97 MB", "110,528", "338 µs", "2,300 µs"],
          ["NIO selector", "2,000", "22", "50 MB", "118,349", "284 µs", "1,609 µs"],
        ]}
        hl={[1, 3]}
        note="Single runs; client and server shared one 10-core laptop, so treat differences under ~20% as noise. p99 moved by up to 2x between repeated runs (an earlier virtual/2,000 run gave p99 1,366 µs). Thread counts include the JVM's own threads (GC, JIT, etc., about 20)."
      />
      <Callout kind="tip" title="What the numbers actually teach">
        <Points>
          <li>
            <strong>Threads are the platform model's wall.</strong> 4,095 threads and it fell over; at 2,000 connections it was perfectly
            fast. Thread-per-connection is fine until the connection count, not the request rate, gets big.
          </li>
          <li>
            <strong>Per-connection buffers, not threads, dominate memory.</strong> The virtual-thread server used 5× the NIO server's RSS:
            each connection holds a BufferedReader, an InputStreamReader and a BufferedWriter (several 8 KB buffers) plus a virtual-thread
            stack on the heap; NIO holds one 1 KB buffer. Going from 2,000 to 10,000 idle connections added 302 − 97 = 205 MB to the
            virtual server, about 26 KB per connection. Shrink buffers before blaming threads.
          </li>
          <li>
            <strong>Latency was similar</strong> for 50 active clients in all working models; the differences are within noise on a laptop.
            The win of models 2 and 3 is capacity per box, not speed per request.
          </li>
          <li>
            <strong>Backlog surprise:</strong> before Load retried failed connects, the platform server's slower accept loop let the accept
            queue (capped at 128 on macOS) overflow, and macOS reset the client after 1,420 connections.
          </li>
        </Points>
      </Callout>

      <h2>Hit and fix "Too many open files"</h2>
      <Code id="emfile" file="Terminal" code={EMFILE_RUN} output={EMFILE_OUT} outputKind="runtime"
        note="Real run of the first version (before lines 33-38 existed): one failed accept() threw out of main and the whole server died." />
      <Code id="emfix" file="Terminal" code={EMFILE_FIX}
        note="Real runs. With the catch + back-off the server stays up but refuses work (clients hang or get reset). Raising the limit is the actual fix for real load; on Linux also set LimitNOFILE / --ulimit for the service." />

      <h2>Linux-only acceptance steps (recipes)</h2>
      <Points>
        <li>
          <strong>10k on Linux:</strong> default soft <code>ulimit -n</code> is often 1024, so all three models fail near 1,020 connections
          with EMFILE first: that's the intended "hit it" moment. Raise to 65536, then record <code>grep -E 'Threads|VmRSS' /proc/&lt;pid&gt;/status</code>{" "}
          and <code>ss -s</code> for each model.
        </li>
        <li>
          <strong>strace -c (extra, not a roadmap criterion):</strong> expect the platform model dominated by <code>read</code>/<code>write</code> plus <code>futex</code>;
          NIO by <code>epoll_wait</code>, <code>read</code>, <code>write</code>; the virtual model similar to NIO (the JDK's poller uses
          epoll), with some <code>futex</code> from carriers parking.
        </li>
        <li>
          <strong>wrk:</strong> <code>wrk -t4 -c50 -d30s --latency http://127.0.0.1:9000/seat-7</code> once you add the HTTP layer; report
          the 50% and 99% lines.
        </li>
      </Points>
      <Code id="dockeroom" file="Terminal (Linux, recipe)" code={DOCKER_OOM}
        note={<>Not run here: it needs a JDK container image. Expected result based on the cgroup behaviour shown for real in the <a href="#/os/linux-backend">Linux lesson</a> and the ~26 KB per connection measured above.</>} />
      <Deep title="Why the recipe uses -Xmx1g and three client containers">
      <Points>
        <li>
          <strong>Why <code>-Xmx1g</code>, not <code>MaxRAMPercentage=75</code>:</strong> 75% of 512 MB caps the heap at 384 MB. The virtual
          model's per-connection buffers and thread stacks live on the heap, so the JVM would hit its <em>own</em> limit first and throw{" "}
          <code>OutOfMemoryError: Java heap space</code>: a Java error, not exit 137. Letting the heap grow to 1 GB means the process's
          memory crosses the cgroup's 512 MB first, and the kernel's OOM killer sends SIGKILL (137). That's the production failure you're
          reproducing: a heap sized larger than the container.
        </li>
        <li>
          <strong>Why three client containers:</strong> every connection to <code>kv:9000</code> needs a different (source IP, source port)
          pair. One client address has only about 28,000 ephemeral ports on Linux (32768–60999; 16,384 on macOS), and Load gives up after
          200 failed connects. At ~26 KB per connection you need about 20,000 connections to fill 512 MB, so spread them over several source
          addresses: separate containers (each has its own IP), or several loopback addresses (127.0.0.2, 127.0.0.3, …) if you bind the
          client sockets yourself.
        </li>
      </Points>
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="20,000 idle connections on Linux" tag="limits" q="You run the NIO server on a stock Linux VM (soft ulimit -n 1024) and open 20,000 idle connections. What fails first, and with what message?">
        <p>
          <code>accept()</code> fails with <code>EMFILE</code> ("Too many open files") near 1,020 connections, long before memory or threads
          matter. Without the try/catch, the server dies; with it, it logs and refuses new clients until you raise the limit.
        </p>
      </Trap>
      <Trap n={2} title="Pooled virtual threads" tag="virtual threads" q="Someone 'optimises' model 3 by running the virtual-thread handlers on Executors.newFixedThreadPool(200, Thread.ofVirtual().factory()). What happens with 10,000 idle connections?">
        <p>
          Only 200 connections are served; the other 9,800 queue behind idle ones that never finish, because each handler holds its
          (virtual) thread for the connection's whole life. Virtual threads are meant to be created per task, not pooled.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="mid" q="Thread-per-connection vs event loop vs virtual threads: how do you choose for a new service?">
        <Four
          d={<>Three ways to wait for many connections: one OS thread each, one thread multiplexing with epoll/kqueue, or one cheap JVM-scheduled thread each.</>}
          m={<>Platform threads block in the kernel; the event loop asks the kernel which sockets are ready and never blocks; virtual threads look blocking but unmount on I/O while the JDK's poller watches the sockets.</>}
          t={<>Platform: simplest, fails around thousands of connections. Event loop: least memory, hardest code (partial reads, write readiness, no blocking allowed). Virtual threads: blocking-style code at event-loop scale, but per-connection objects still cost memory and CPU-bound work doesn't benefit.</>}
          r={<>Our runs: platform died at 4,066 connections; NIO held 10,000 in 57 MB with 23 threads; virtual held 10,000 in 302 MB with 45 threads. Netty (NIO) powers gRPC-Java; Tomcat and Jetty now offer virtual-thread executors.</>}
        />
      </QA>
      <QA level="adv" q="Your NIO server's p99 is much worse than p50. Where would you look?">
        <Four
          d={<>Tail latency: the slowest 1% of requests.</>}
          m={<>In a single event loop any slow step delays every other ready connection: a large reply, a blocking call, GC pauses, or one busy connection hogging the loop. Measure per-iteration time of the loop, GC logs, and run a profiler.</>}
          t={<>More event-loop threads (one Selector per core, like Netty's EventLoopGroup) cut head-of-line blocking at the cost of complexity; moving slow work to a worker pool keeps the loop responsive.</>}
          r={<>Our single-selector run had p99 2,255 µs vs p50 275 µs. Redis keeps its single loop fast by steering users away from slow commands in production (<code>SCAN</code> instead of <code>KEYS</code>) and freeing big values on background threads (lazyfree).</>}
        />
      </QA>

      <QA level="mid" q="Your server logs 'Too many open files'. What do you change, and where?">
        <Four
          d={<>Each connection is a file descriptor; the process has hit its per-process fd limit (<code>RLIMIT_NOFILE</code>), so <code>accept()</code> fails with EMFILE.</>}
          m={<>Change the limit where the process is <em>started</em>, not in your shell: the systemd unit (<code>LimitNOFILE=65536</code>), the container (<code>docker run --ulimit nofile=65536:65536</code>, or the runtime's default for Kubernetes pods), or <code>/etc/security/limits.conf</code> for login sessions; check the machine-wide ceilings <code>fs.nr_open</code> and <code>fs.file-max</code>. In code: catch the IOException around <code>accept()</code> and back off instead of dying or spinning, close sockets with try-with-resources, and add idle timeouts so dead clients don't hold fds forever.</>}
          t={<>A higher limit costs a little kernel memory per fd and can hide a leak; idle timeouts free fds but disconnect slow-but-legitimate clients. Verify with <code>cat /proc/&lt;pid&gt;/limits</code> that the running process really got the new value.</>}
          r={<>Our first BlockingServer died on <code>accept()</code> once <code>ulimit -n 256</code> was used up (a few hundred connections); with the back-off it survived but refused work; with <code>ulimit -n 20000</code> all 1,000 connections worked. nginx has <code>worker_rlimit_nofile</code> for the same reason.</>}
        />
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Add a COUNT command"
        hint={<>One more <code>else if</code> in <code>serve()</code>. <code>ConcurrentHashMap.size()</code> is safe to call from any thread.</>}
        solution={
          <>
            <Code id="count" file="BlockingServer.java (inside serve)" code={`                else if (p[0].equals("GET") && p.length >= 2) out.println(store.getOrDefault(p[1], "NULL"));
                else if (p[0].equals("COUNT")) out.println(store.size());       // new: how many keys
                else out.println("ERR");`} />
            <Code id="counttry" file="Terminal" code={`$ java BlockingServer virtual &
$ java Try        # a tiny client that sends the five lines below and prints each reply`}
              output={`COUNT -> 0
PUT seat-7 booked-0 -> OK
PUT seat-8 booked-1 -> OK
GET seat-7 -> booked-0
COUNT -> 2`}
              note="Real run on macOS, JDK 26. The same line works in NioServer's handle() method." />
          </>
        }
      >
        <p>
          Extend the protocol with <code>COUNT</code>, which replies with the number of keys in the store. Test it: COUNT, two PUTs, a GET,
          COUNT again.
        </p>
      </Exercise>
      <Exercise
        title="The partial-read problem (on paper)"
        hint={<>Only text up to a <code>\n</code> is a complete request. Whatever follows the last <code>\n</code> stays in the buffer for the next read.</>}
        solution={
          <Points>
            <li>First read: the buffer holds <code>GET seat-7\nPUT seat-9 boo</code>. One complete line: handle <code>GET seat-7</code> (reply <code>booked-0</code>). Keep <code>PUT seat-9 boo</code>.</li>
            <li>Second read appends <code>ked-3\nGET se</code>. Now the buffer is <code>PUT seat-9 booked-3\nGET se</code>: handle the PUT (reply <code>OK</code>), keep <code>GET se</code>.</li>
            <li>Third read appends <code>at-9\n</code>: handle <code>GET seat-9</code> (reply <code>booked-3</code>). The buffer is now empty.</li>
            <li>Three requests, three replies, even though no read lined up with a request boundary.</li>
          </Points>
        }
      >
        <p>
          In NioServer, one client's bytes arrive in three reads: <code>GET seat-7\nPUT seat-9 boo</code>, then <code>ked-3\nGET se</code>,
          then <code>at-9\n</code> (<code>\n</code> is the newline). seat-7 already holds <code>booked-0</code>. After each read, which
          requests are handled, what is replied, and what stays in the buffer?
        </p>
      </Exercise>
      <Exercise
        title="How many connections fit? (on paper)"
        hint={<>Use the per-connection cost measured above: (RSS at 10,000 − RSS at 2,000) / 8,000 connections.</>}
        solution={
          <Points>
            <li>Virtual: (302 − 97) MB / 8,000 ≈ 26 KB per connection. 384 MB = 393,216 KB, / 26 ≈ <strong>15,000 connections</strong>.</li>
            <li>NIO: (57 − 50) MB / 8,000 ≈ 0.9 KB per connection. 393,216 / 0.9 ≈ 440,000, so memory is no longer the limit.</li>
            <li>
              For NIO, the fd limit and ports come first: with one client IP, about 28,000 ephemeral ports on Linux; on the server, the fd
              limit you set (65,536 in the recipe).
            </li>
          </Points>
        }
      >
        <p>
          Give the server 384 MB of heap for connection state. Roughly how many idle connections can the virtual-thread server and the NIO
          server hold, using the summary table's RSS numbers? What limit does the NIO server hit first?
        </p>
      </Exercise>

      <Callout kind="do" title="Build it (about 15 hours)">
        <Points>
          <li>Wire the three servers to your <a href="#/dbms/capstone-kv">C2</a> store instead of the ConcurrentHashMap; keep the same protocol.</li>
          <li>Add the minimal HTTP layer and measure p50/p99 with <code>wrk</code> on a Linux VM; compare with Load's numbers.</li>
          <li>On Linux: 10k idle connections per model, record VmRSS and Threads; hit EMFILE at the default limit and fix it.</li>
          <li>Extra: <code>strace -c -f</code> each model for 10 s under load and explain the top three syscalls.</li>
          <li>Run the virtual model in <code>docker --memory=512m</code> and push it to exit 137; then fix with smaller buffers or a lower MaxRAMPercentage and show the new ceiling.</li>
        </Points>
      </Callout>

      <Recap
        items={[
          <>Same protocol, same store, three models: only the waiting strategy changes.</>,
          <>Platform threads hit the OS thread limit (4,096 per process on macOS) long before CPU or memory.</>,
          <>NIO: one thread, partial reads and write readiness are your problem. Virtual threads: blocking code, JDK does the epoll.</>,
          <>Per-connection buffers decide memory: 57 MB (NIO, 1 KB buffers) vs 302 MB (virtual, several 8 KB buffers) for 10k connections.</>,
          <>"Too many open files" kills an accept loop that doesn't catch it; raise the limit and back off on EMFILE.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>All three servers hold 10,000 idle connections (or you can explain exactly which limit stops one), with RSS and thread count recorded for each.</>,
          <>You hit "Too many open files", showed the failure, and fixed it (limit + accept back-off).</>,
          <>You report p50/p99 for each model under the same load (wrk on Linux, or your own client) and can explain the differences.</>,
          <>(Extra) You ran <code>strace -c</code> on each model and can explain the syscall mix.</>,
          <>You solved the "How many connections fit?" Exercise and can explain, with its numbers, why piling idle connections onto the virtual-thread version ends in an OOM kill (exit 137) under a 512 MB limit. Actually running it in <code>docker --memory=512m</code> is optional.</>,
        ]}
      />
    </>
  );
}

export const OS_LINUX: CoreLesson[] = [
  {
    id: "linux-backend",
    title: "Linux for backend engineers",
    module: "Tier 2 · Linux for backend",
    step: "T-6",
    tier: 2,
    lede: "Sockets and fd limits, TIME_WAIT, strace and the 60-second checklist, containers as namespaces + cgroups (and exit 137), false sharing, and context-switch counters, all on one misbehaving KV service.",
    Body: LinuxBody,
  },
  {
    id: "capstone-server",
    title: "Capstone C3: one server, three concurrency models",
    module: "Tier 2 · Capstones",
    step: "T-8",
    tier: 2,
    lede: "Build the KV store's network front-end three ways (thread per connection, NIO Selector, virtual threads), hold 10,000 idle connections, hit and fix 'Too many open files', and compare threads, memory and latency.",
    Body: CapstoneBody,
  },
];
