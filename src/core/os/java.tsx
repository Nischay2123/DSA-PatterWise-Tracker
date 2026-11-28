import type { ReactNode } from "react";
import { Callout, Code, Compare, Deep, Exercise, Flow, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// OS-6: Java concurrency, as the bridge from OS-5's pthreads to the Java you write at work.
// Every program here was compiled and run with JDK 26 (OpenJDK 26.0.2.1) on an Apple M4
// (10 cores, macOS). Outputs are real; timings and interleavings differ per machine and run.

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

/* ================================================================== */
/* Lesson 1: threads, locks and the memory model                       */
/* ================================================================== */

const TICKET = `public class TicketCounter {
    static int sold = 0;                       // shared by every worker
    static int soldSafe = 0;
    static final Object lock = new Object();

    public static void main(String[] args) throws InterruptedException {
        Thread[] workers = new Thread[4];
        for (int w = 0; w < 4; w++) {
            workers[w] = new Thread(() -> {
                for (int i = 0; i < 25_000; i++) {
                    sold++;                            // read, add 1, write back
                    synchronized (lock) { soldSafe++; } // same, but one thread at a time
                }
            }, "worker-" + w);
            workers[w].start();
        }
        for (Thread t : workers) t.join();
        System.out.println("expected  = 100000");
        System.out.println("sold      = " + sold);
        System.out.println("soldSafe  = " + soldSafe);
    }
}`;

const SOLDPP = `// what "sold++" really is: three separate steps
int tmp = sold;      // 1. read the shared value into a register
tmp = tmp + 1;       // 2. add one (only in this thread's register)
sold = tmp;          // 3. write it back to memory`;

const WORKERS = `import java.util.*;
import java.util.concurrent.*;

public class Workers {
    public static void main(String[] args) throws Exception {
        // 1. One platform thread = one OS thread.
        Thread p = Thread.ofPlatform().name("counter-1").start(() ->
            System.out.println("platform: " + Thread.currentThread()));
        p.join();

        // 2. One virtual thread: runs mounted on a carrier (a ForkJoinPool worker).
        Thread v = Thread.ofVirtual().name("counter-v1").start(() ->
            System.out.println("virtual:  " + Thread.currentThread()));
        v.join();

        // 3. 10,000 virtual threads, each 'serving a customer' for 1 s.
        Set<String> carriers = ConcurrentHashMap.newKeySet();
        long t0 = System.nanoTime();
        try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 10_000; i++) {
                ex.submit(() -> {
                    Thread.sleep(1000);               // unmounts: carrier is free meanwhile
                    String s = Thread.currentThread().toString();
                    carriers.add(s.substring(s.indexOf('@') + 1));
                    return null;
                });
            }
        }
        System.out.printf("10000 virtual threads done in %d ms on %d carrier threads%n",
            (System.nanoTime() - t0) / 1_000_000, carriers.size());

        // 4. Try the same with 10,000 platform threads.
        List<Thread> ts = new ArrayList<>();
        try {
            for (int i = 0; i < 10_000; i++)
                ts.add(Thread.ofPlatform().start(() -> {
                    try { Thread.sleep(3000); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                }));
            System.out.println("10000 platform threads started");
        } catch (OutOfMemoryError e) {
            System.out.println("platform threads started before failure: " + ts.size());
            System.out.println(e);
        }
        for (Thread t : ts) t.join();
    }
}`;

const WORKERS_OUT = `platform: Thread[#26,counter-1,5,main]
virtual:  VirtualThread[#28,counter-v1]/runnable@ForkJoinPool-1-worker-1
10000 virtual threads done in 1054 ms on 10 carrier threads
[1.296s][warning][os,thread] Failed to start thread "Unknown thread" - pthread_create failed (EAGAIN) for attributes: stacksize: 2048k, guardsize: 16k, detached.
[1.296s][warning][os,thread] Failed to start the native thread for java.lang.Thread "Thread-4051"
platform threads started before failure: 4051
java.lang.OutOfMemoryError: unable to create native thread: possibly out of memory or process/resource limits reached`;

const COUNTER = `// A ticket counter whose sellers must wait while it is sold out.
public class Counter {
    private int tickets = 0;

    public synchronized void sell(String who) throws InterruptedException {
        while (tickets == 0) {          // guard: re-check after EVERY wake-up
            System.out.println(who + " waits (tickets=0)");
            wait();                     // releases the monitor, sleeps
        }
        tickets--;
        System.out.println(who + " sold one, left=" + tickets);
    }

    public synchronized void restock(int n) {
        tickets += n;
        System.out.println("restock +" + n + ", tickets=" + tickets);
        notifyAll();                    // wake every waiter; each re-checks
    }

    public static void main(String[] args) throws Exception {
        Counter c = new Counter();
        for (String name : new String[] {"ravi", "meera"}) {
            new Thread(() -> {
                try { c.sell(name); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            }).start();
        }
        Thread.sleep(200);              // both sellers are now waiting
        c.restock(1);                   // only ONE ticket, but both wake up
        Thread.sleep(200);
        c.restock(1);
    }
}`;

const COUNTER_OUT = `ravi waits (tickets=0)
meera waits (tickets=0)
restock +1, tickets=1
ravi sold one, left=0
meera waits (tickets=0)
restock +1, tickets=1
meera sold one, left=0`;

const COUNTER_IF = `        if (tickets == 0) {             // checked ONCE, never again after waking
            System.out.println(who + " waits (tickets=0)");
            wait();
        }
        tickets--;`;

const COUNTER_IF_OUT = `ravi waits (tickets=0)
meera waits (tickets=0)
restock +1, tickets=1
ravi sold one, left=0
meera sold one, left=-1
restock +1, tickets=0`;

const LOCKCOUNTER = `import java.util.concurrent.locks.*;

public class LockCounter {
    private int tickets = 0;
    private final ReentrantLock lock = new ReentrantLock();
    private final Condition available = lock.newCondition();   // "tickets > 0"

    public void sell(String who) throws InterruptedException {
        lock.lock();
        try {
            while (tickets == 0) available.await();   // like wait()
            tickets--;
            System.out.println(who + " sold one, left=" + tickets);
        } finally {
            lock.unlock();                             // always, even on exception
        }
    }

    public void restock(int n) {
        lock.lock();
        try {
            tickets += n;
            available.signalAll();                     // like notifyAll()
        } finally {
            lock.unlock();
        }
    }

    public static void main(String[] args) throws Exception {
        LockCounter c = new LockCounter();
        for (String name : new String[] {"ravi", "meera"})
            new Thread(() -> { try { c.sell(name); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }).start();
        Thread.sleep(200);
        c.restock(2);
        Thread.sleep(200);
        System.out.println("tryLock free? " + c.lock.tryLock());
    }
}`;

const STOPFLAG = `public class StopFlag {
    static boolean closed = false;            // try again with: static volatile boolean closed

    public static void main(String[] args) throws InterruptedException {
        Thread worker = new Thread(() -> {
            long served = 0;
            while (!closed) served++;         // keep serving until the counter closes
            System.out.println("worker saw closed=true after " + served + " loops");
        }, "worker");
        worker.setDaemon(true);               // so the JVM can still exit if it never stops
        worker.start();

        Thread.sleep(500);
        closed = true;                        // main thread closes the counter
        System.out.println("main set closed=true");

        worker.join(3000);                    // wait at most 3 s
        System.out.println(worker.isAlive() ? "worker STILL RUNNING after 3 s: it never saw the write"
                                            : "worker stopped");
    }
}`;

const STOPFLAG_RUNS = `$ java StopFlag                 # plain boolean (ran it 3 times: same result 3/3)
main set closed=true
worker STILL RUNNING after 3 s: it never saw the write

$ java StopFlagVolatile         # identical, except: static volatile boolean closed
main set closed=true
worker saw closed=true after 1817596633 loops
worker stopped

$ java -Xint StopFlag           # plain boolean, but JIT compiler switched off
main set closed=true
worker saw closed=true after 170784830 loops
worker stopped`;

const HOISTED = `// What the JIT is allowed to turn the worker's loop into
// (closed is a plain field and nothing in the loop synchronizes):
if (!closed) {           // read closed ONCE
    while (true) {       // ...and never again
        served++;
    }
}`;

const SINGLETONS = `import java.util.*;
import java.util.concurrent.*;

public class Singletons {
    // 1. Holder idiom: the JVM runs Holder's static init once, under its class-init lock.
    static final class TicketBook {
        static int created = 0;
        private TicketBook() { created++; }
        private static final class Holder { static final TicketBook INSTANCE = new TicketBook(); }
        static TicketBook get() { return Holder.INSTANCE; }
    }

    // 2. Enum: one instance per constant, also safe against reflection and serialization.
    enum Box { INSTANCE; int next = 1; }

    // 3. Double-checked locking: correct ONLY because of volatile.
    static final class Config {
        private static volatile Config instance;    // remove volatile = broken for non-final fields
        int seats;                                   // NOT final: only volatile makes 120 visible
        private Config() { seats = 120; }
        static Config get() {
            Config c = instance;                     // one volatile read on the fast path
            if (c == null) {
                synchronized (Config.class) {
                    c = instance;
                    if (c == null) instance = c = new Config();
                }
            }
            return c;
        }
    }

    public static void main(String[] args) throws Exception {
        Set<Integer> ids = ConcurrentHashMap.newKeySet();
        try (var ex = Executors.newFixedThreadPool(8)) {
            for (int i = 0; i < 1000; i++)
                ex.submit(() -> { ids.add(System.identityHashCode(TicketBook.get()));
                                  ids.add(System.identityHashCode(Config.get())); });
        }
        System.out.println("distinct objects seen: " + ids.size() + " (one TicketBook + one Config)");
        System.out.println("TicketBook constructor ran " + TicketBook.created + " time(s)");
        System.out.println("Box.INSTANCE.next = " + Box.INSTANCE.next + ", seats = " + Config.get().seats);
    }
}`;

const ADDERS = `import java.util.concurrent.atomic.*;

public class Adders {
    static final int THREADS = 8, EACH = 5_000_000;

    static long time(String name, Runnable inc, java.util.function.LongSupplier total) throws Exception {
        Thread[] ts = new Thread[THREADS];
        long t0 = System.nanoTime();
        for (int i = 0; i < THREADS; i++) {
            ts[i] = new Thread(() -> { for (int k = 0; k < EACH; k++) inc.run(); });
            ts[i].start();
        }
        for (Thread t : ts) t.join();
        long ms = (System.nanoTime() - t0) / 1_000_000;
        System.out.printf("%-13s total=%d  %5d ms%n", name, total.getAsLong(), ms);
        return ms;
    }

    static long plain;
    static final Object LOCK = new Object();

    public static void main(String[] args) throws Exception {
        for (int round = 1; round <= 2; round++) {          // round 1 warms up the JIT
            System.out.println("round " + round);
            plain = 0;
            time("synchronized", () -> { synchronized (LOCK) { plain++; } }, () -> plain);
            AtomicLong a = new AtomicLong();
            time("AtomicLong", a::incrementAndGet, a::get);
            LongAdder add = new LongAdder();
            time("LongAdder", add::increment, add::sum);
        }
    }
}`;

const ADDERS_OUT = `round 1
synchronized  total=40000000    530 ms
AtomicLong    total=40000000    751 ms
LongAdder     total=40000000     48 ms
round 2
synchronized  total=40000000    521 ms
AtomicLong    total=40000000   1102 ms
LongAdder     total=40000000     31 ms`;

const CAS = `// AtomicLong.incrementAndGet(), as a CAS loop (the JIT emits one atomic instruction on ARM/x86)
long incrementAndGet() {
    while (true) {
        long old = value;                       // 1. read
        long next = old + 1;                    // 2. compute
        if (compareAndSet(old, next))           // 3. "if value is STILL old, make it next" - atomically
            return next;
        // someone else changed value between 1 and 3: retry
    }
}`;

const EX_STOPATOMIC = `import java.util.concurrent.atomic.AtomicBoolean;

public class StopFlagAtomic {
    static final AtomicBoolean closed = new AtomicBoolean(false);

    public static void main(String[] args) throws InterruptedException {
        Thread worker = new Thread(() -> {
            long served = 0;
            while (!closed.get()) served++;          // get() is a volatile read
            System.out.println("worker stopped after " + served + " loops");
        });
        worker.start();
        Thread.sleep(500);
        closed.set(true);                            // set() is a volatile write
        worker.join(3000);
        System.out.println(worker.isAlive() ? "still running" : "worker stopped");
    }
}`;

const EX_STOPATOMIC_OUT = `worker stopped after 1800139239 loops
worker stopped`;

const EX_SOLDATOMIC = `import java.util.concurrent.atomic.AtomicInteger;

public class SoldAtomic {
    static final AtomicInteger sold = new AtomicInteger();

    public static void main(String[] args) throws InterruptedException {
        Thread[] workers = new Thread[4];
        for (int w = 0; w < 4; w++) {
            workers[w] = new Thread(() -> { for (int i = 0; i < 25_000; i++) sold.incrementAndGet(); });
            workers[w].start();
        }
        for (Thread t : workers) t.join();
        System.out.println("sold = " + sold.get());
    }
}`;

const EX_RESTOCK = `// Exercise: a counter with a capacity. restock() must WAIT while the shelf is full (max 5 tickets).
public class Restock {
    private int tickets = 0;
    private static final int MAX = 5;

    public synchronized void sell(String who) throws InterruptedException {
        while (tickets == 0) wait();
        tickets--;
        System.out.println(who + " sold one, left=" + tickets);
        notifyAll();                                 // a restocker may be waiting for room
    }

    public synchronized void restock(int n) throws InterruptedException {
        while (tickets + n > MAX) wait();            // no room yet
        tickets += n;
        System.out.println("restock +" + n + ", tickets=" + tickets);
        notifyAll();
    }

    public static void main(String[] args) throws Exception {
        Restock c = new Restock();
        Thread manager = new Thread(() -> {
            try { for (int i = 0; i < 4; i++) c.restock(3); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });
        Thread ravi = new Thread(() -> {
            try { for (int i = 0; i < 12; i++) { Thread.sleep(50); c.sell("ravi"); } }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });
        manager.start(); ravi.start();
        manager.join(); ravi.join();
        System.out.println("final tickets=" + c.tickets);
    }
}`;

const EX_RESTOCK_OUT = `restock +3, tickets=3
ravi sold one, left=2
restock +3, tickets=5
ravi sold one, left=4
ravi sold one, left=3
ravi sold one, left=2
restock +3, tickets=5
ravi sold one, left=4
ravi sold one, left=3
ravi sold one, left=2
restock +3, tickets=5
ravi sold one, left=4
ravi sold one, left=3
ravi sold one, left=2
ravi sold one, left=1
ravi sold one, left=0
final tickets=0`;


function ThreadsBody() {
  return (
    <>
      <Scenario
        title="The cinema ticket counter goes multi-threaded"
        cast={[
          ["sold", "a shared int: tickets sold today. Every worker adds to it"],
          ["worker-0 … worker-3", "four Java threads, each selling 25,000 tickets"],
          ["ravi, meera", "two seller threads that must wait while the counter is sold out"],
          ["main", "the manager thread: restocks tickets and closes the counter at night"],
          ["closed", "the stop flag main sets and the workers keep reading"],
        ]}
      >
        <p>
          In OS-5 you did all of this in C: two pthreads raced on <code>counter++</code> and lost updates until a{" "}
          <code>pthread_mutex_t</code> fixed it (<a href="#/os/threads-locks">threads and locks</a>), and dispatchers slept on a
          condition variable until an order arrived (<a href="#/os/cv-semaphores">condition variables</a>). Now the same ideas run
          in a Java service: a cinema ticket counter. Four workers sell tickets at once; sellers wait when tickets run out; the manager
          restocks and, at night, flips <code>closed</code> so the workers go home. Three things go wrong along the way: tickets get
          lost, a seller sells a ticket that doesn't exist, and a worker never goes home. Each bug teaches one Java construct and its
          pthread twin.
        </p>
      </Scenario>

      <h2>A Java thread is an OS thread (platform threads)</h2>
      <p>
        A <strong>thread</strong> is one sequence of instructions with its own stack and registers, sharing the heap with the other
        threads of its process. When you call <code>new Thread(r).start()</code>, the JVM calls <code>pthread_create</code> on Linux
        and macOS. The OS creates a real kernel thread with its own stack and the OS scheduler decides when it runs. The default
        stack is a fixed size, about 1–2 MB. That is the <strong>1:1 model</strong> from
        the thread-model table in <a href="#/os/process">the process lesson</a>: one Java <em>platform thread</em> = one OS
        thread. Blocking calls (<code>read</code>, <code>sleep</code>, waiting on a lock) block the OS thread too.
      </p>
      <Deep title="How big is a thread's stack, exactly?">
        <p>
          The default stack is 2 MB on this Mac (macOS on Apple silicon, <code>ThreadStackSize = 2048</code> KB) and 1 MB on Linux
          x86-64, the usual server. Change it with <code>-Xss</code>; check yours with{" "}
          <code>java -XX:+PrintFlagsFinal -version | grep ThreadStackSize</code>.
        </p>
      </Deep>
      <p>
        Since JDK 21 (JEP 444) there is a second kind: the <strong>virtual thread</strong>. It is a Java object, not an OS thread. A
        small pool of platform threads called <strong>carriers</strong> (one per CPU core by default) runs them. When a virtual thread
        blocks on <code>sleep</code> or a socket read, the JVM <em>unmounts</em> it: its stack frames are copied to the heap and the
        carrier is free to run another virtual thread. That is the <strong>M:N model</strong>: many virtual threads on a few OS
        threads.
      </p>
      <Flow
        caption={<>Left: each platform thread is its own OS thread. Right: 10,000 virtual threads share 10 carrier threads (this Mac has 10 cores). The OS only ever sees the carriers.</>}
        chart={`flowchart LR
  subgraph P["platform threads (1:1)"]
    W0["worker-0"] --> K0["OS thread"]
    W1["worker-1"] --> K1["OS thread"]
    W2["worker-2"] --> K2["OS thread"]
  end
  subgraph V["virtual threads (M:N)"]
    V1["v1 … v10000<br/>Java objects on the heap"] --> FJ["ForkJoinPool<br/>10 carrier threads"]
    FJ --> KC["10 OS threads"]
  end`}
      />
      <p>
        The program below starts one of each, then 10,000 virtual threads that each "serve a customer" for one second, then tries the
        same with 10,000 platform threads. First, watch what the carriers do while customers are served.
      </p>
      <Stepper
        code="workers"
        after={
          <Code id="workers" file="Workers.java" code={WORKERS} output={WORKERS_OUT}
            note={<>Real run on macOS. Output line 3: 10,000 tasks that each sleep 1 s finished in about 1 s using only the 10 carriers. The platform version died at 4,051 threads: macOS caps a process at 4,096 threads (<code>sysctl kern.num_taskthreads</code>). On Linux the limit comes from <code>ulimit -u</code>, <code>/proc/sys/kernel/threads-max</code> and memory for stacks.</>} />
        }
      >
        <Step line="21-22" caption={<>Virtual thread <b>v1</b> starts on carrier <code>worker-1</code>. To the OS, <code>worker-1</code> is just a normal thread running.</>}>
          <Rows head={["carrier (OS thread)", "running now", "parked on the heap"]} rows={[["worker-1", "v1", "—"], ["worker-2", "v2", "—"]]} hl={[1]} />
        </Step>
        <Step line={22} caption={<><b>v1 calls Thread.sleep(1000)</b>. Instead of blocking <code>worker-1</code>, the JVM copies v1's stack frames to the heap (unmount) and registers a timer.</>}>
          <Rows head={["carrier (OS thread)", "running now", "parked on the heap"]} rows={[["worker-1", "(free)", "v1 (sleeping)"], ["worker-2", "v2", "—"]]} hl={[1]} />
        </Step>
        <Step line={21} caption={<><code>worker-1</code> picks the next runnable virtual thread from its queue, <b>v3</b>, and runs it. One OS thread, many customers.</>}>
          <Rows head={["carrier (OS thread)", "running now", "parked on the heap"]} rows={[["worker-1", "v3", "v1 (sleeping)"], ["worker-2", "v2", "—"]]} hl={[1]} />
        </Step>
        <Step line="23-24" caption={<>The timer fires. v1 becomes runnable and is mounted on <em>whichever</em> carrier is free (here <code>worker-2</code>): its frames are copied back and it continues after <code>sleep</code>.</>}>
          <Rows head={["carrier (OS thread)", "running now", "parked on the heap"]} rows={[["worker-1", "v3", "—"], ["worker-2", "v1 (resumed)", "—"]]} hl={[2]} />
        </Step>
      </Stepper>
      <p>
        Virtual threads help when tasks <em>wait</em> on I/O, not with CPU-bound work: there are still only 10 carriers to do the
        computing.
      </p>
      <Deep title="Virtual threads: what changed in recent JDKs (pinning)">
        <p>
          JEP 444 made virtual threads final in JDK 21. In JDK 21–23 a virtual thread that blocked <em>inside</em> a{" "}
          <code>synchronized</code> block stayed <strong>pinned</strong> to its carrier (it could not unmount), which could starve the
          pool. JEP 491 (JDK 24) removed that for <code>synchronized</code>; pinning now only happens in native code.
        </p>
      </Deep>

      <h2>The race: sold++ is three steps</h2>
      <p>
        A <strong>race condition</strong> is a bug where the result depends on the timing of threads. <code>sold++</code> looks like
        one action but is three: read, add, write. If two workers interleave those steps, one increment is lost.
      </p>
      <Code id="tc" file="TicketCounter.java" code={TICKET} hl="11-12"
        output={`expected  = 100000
sold      = 99704
soldSafe  = 100000`}
        note="Three runs gave sold = 99704, 99528, 99519. Every run loses a few hundred tickets; soldSafe is always right." />
      <Stepper code="pp" after={<Code id="pp" file="what sold++ does" code={SOLDPP} />}>
        <Step line={2} caption={<><b>worker-0</b> reads <code>sold</code> = 41 into its register.</>}>
          <Rows head={["", "worker-0 tmp", "worker-1 tmp", "sold (memory)"]} rows={[["after step", 41, "—", 41]]} />
        </Step>
        <Step line={2} caption={<>Before worker-0 writes back, the OS switches to <b>worker-1</b> (or it runs on another core at the same moment). It also reads 41.</>}>
          <Rows head={["", "worker-0 tmp", "worker-1 tmp", "sold (memory)"]} rows={[["after step", 41, 41, 41]]} />
        </Step>
        <Step line="3-4" caption={<>worker-0 adds 1 and writes <b>42</b>.</>}>
          <Rows head={["", "worker-0 tmp", "worker-1 tmp", "sold (memory)"]} rows={[["after step", 42, 41, 42]]} />
        </Step>
        <Step line="3-4" caption={<>worker-1 adds 1 to <em>its</em> stale 41 and also writes <b>42</b>. Two tickets were sold; the counter moved by one. That's a <strong>lost update</strong>.</>}>
          <Rows head={["", "worker-0 tmp", "worker-1 tmp", "sold (memory)"]} rows={[["after step", 42, 42, 42]]} hl={[1]} />
        </Step>
      </Stepper>
      <p>
        The three lines form a <strong>critical section</strong>: code that touches shared data and must run by one thread at a time
        (mutual exclusion). Wrapping it in <code>synchronized (lock)</code> (<code>soldSafe</code>, line 12) fixes it.
      </p>
      <p>
        A second fix needs no lock. <strong>Compare-and-swap (CAS)</strong> is one CPU instruction that says: "if <code>sold</code>{" "}
        still holds 41, write 42; otherwise tell me it failed." Because the check and the write happen as one step, worker-1's stale
        write of 42 fails, so it rereads 42 and tries again with 43.
      </p>
      <p>
        <code>AtomicInteger</code> wraps an int and does exactly this retry loop for you: <code>sold.incrementAndGet()</code> never
        loses an update.
      </p>

      <h2>synchronized: every object has a monitor</h2>
      <p>
        A <strong>monitor</strong> is a mutex plus a condition variable, bundled into every Java object. <code>synchronized (lock){" "}
        {"{ … }"}</code> locks <code>lock</code>'s mutex on entry and unlocks it on exit, even if an exception is thrown. A{" "}
        <code>synchronized</code> method locks <code>this</code> (or the <code>Class</code> object for a static method). Threads that
        find the mutex taken wait in the <strong>entry set</strong> (state <code>BLOCKED</code>). Threads that called{" "}
        <code>wait()</code> sit in the <strong>wait set</strong> (state <code>WAITING</code>) until notified.
      </p>
      <Flow
        caption={<>The life of seller <code>ravi</code> around the counter's monitor. The states are the real <code>Thread.State</code> values you see in a thread dump.</>}
        chart={`stateDiagram-v2
  state "RUNNABLE (outside)" as ext
  state "BLOCKED (entry set)" as entry
  state "owns the monitor" as owner
  state "WAITING (wait set)" as waitset
  ext --> entry : synchronized, lock taken
  ext --> owner : synchronized, lock free
  entry --> owner : owner leaves
  owner --> waitset : wait() releases lock
  waitset --> entry : notify / notifyAll
  owner --> ext : leave block`}
      />
      <Points>
        <li>
          <strong>Reentrant:</strong> a thread that owns a monitor can enter it again (a synchronized method calling another one on the
          same object). Each entry bumps a count; the lock is free when the count drops to 0. In pthreads you would need a{" "}
          <code>PTHREAD_MUTEX_RECURSIVE</code> mutex.
        </li>
        <li>
          <strong>Cheap when uncontended:</strong> HotSpot locks with a single CAS (compare-and-swap, the atomic instruction from OS-5) on the object header when nobody else wants the lock,
          and only asks the OS to park the thread when there is real contention (on Linux with a <strong>futex</strong>, "fast userspace mutex": a system call that sleeps only if a given memory word still holds the expected value, until another thread wakes it).
        </li>
        <li>
          <strong>Also a memory barrier:</strong> everything a thread wrote before unlocking is visible to the next thread that locks
          the same monitor. The rule behind this, <em>happens-before</em>, comes a little later.
        </li>
      </Points>

      <h2>wait / notify, and why the check is a while</h2>
      <p>
        Selling needs more than mutual exclusion: when <code>tickets == 0</code>, a seller must <em>wait</em> until the manager
        restocks. Spinning (<code>while (tickets == 0) {"{}"}</code>) burns a core and never lets the manager in. Instead,{" "}
        <code>wait()</code> atomically releases the monitor and puts the thread to sleep in the wait set; <code>notifyAll()</code>{" "}
        moves every waiter back to the entry set. This pattern is called a <strong>guarded block</strong>.
      </p>
      <Stepper code="counter" after={<Code id="counter" file="Counter.java" code={COUNTER} output={COUNTER_OUT} />}>
        <Step line="5-8" caption={<><b>ravi</b> enters <code>sell</code>, finds 0 tickets and calls <code>wait()</code>. That releases the monitor, so others can enter.</>}>
          <Rows head={["monitor owner", "entry set (BLOCKED)", "wait set (WAITING)", "tickets"]} rows={[["—", "—", "ravi", 0]]} />
        </Step>
        <Step line="5-8" caption={<><b>meera</b> does the same. Both sellers sleep, using no CPU.</>}>
          <Rows head={["monitor owner", "entry set (BLOCKED)", "wait set (WAITING)", "tickets"]} rows={[["—", "—", "ravi, meera", 0]]} />
        </Step>
        <Step line="14-17" caption={<><b>main</b> calls <code>restock(1)</code>: tickets = 1, then <code>notifyAll()</code> moves <em>both</em> sellers to the entry set. They still need the monitor, which main holds until it returns.</>}>
          <Rows head={["monitor owner", "entry set (BLOCKED)", "wait set (WAITING)", "tickets"]} rows={[["main", "ravi, meera", "—", 1]]} hl={[1]} />
        </Step>
        <Step line="6,10-11" caption={<><b>ravi</b> gets the monitor first, re-checks the <code>while</code> (1 ≠ 0, so exit the loop) and sells. tickets = 0.</>}>
          <Rows head={["monitor owner", "entry set (BLOCKED)", "wait set (WAITING)", "tickets"]} rows={[["ravi", "meera", "—", 0]]} />
        </Step>
        <Step line="6-8" caption={<><b>meera</b> gets the monitor. The <code>while</code> re-checks: tickets is 0 again, so she waits again. With an <code>if</code>, she would fall through to <code>tickets--</code> and sell a ticket that doesn't exist.</>}>
          <Rows head={["monitor owner", "entry set (BLOCKED)", "wait set (WAITING)", "tickets"]} rows={[["—", "—", "meera", 0]]} hl={[1]} />
        </Step>
        <Step line="30" caption={<>The second <code>restock(1)</code> wakes meera, her check passes, and she sells. Final count: 0, never negative.</>}>
          <Rows head={["monitor owner", "entry set (BLOCKED)", "wait set (WAITING)", "tickets"]} rows={[["meera", "—", "—", 0]]} />
        </Step>
      </Stepper>
      <Compare>
        <Side kind="bad" title="Same program with if instead of while">
          <Code id="cif" file="CounterIf.java (lines 6-10)" code={COUNTER_IF} output={COUNTER_IF_OUT} />
        </Side>
        <Side kind="good" title="Why while is the only correct form">
          <Points>
            <li>
              <strong>Stolen wake-up:</strong> by the time a woken thread gets the monitor back, another thread may have used up the
              condition (here ravi took the only ticket).
            </li>
            <li>
              <strong>notifyAll wakes everyone</strong>, including threads whose condition is still false.
            </li>
            <li>
              <strong>Spurious wake-ups:</strong> <code>Object.wait</code>'s documentation (like POSIX for{" "}
              <code>pthread_cond_wait</code>) allows it to return with nobody having called notify.
            </li>
          </Points>
        </Side>
      </Compare>
      <Callout kind="trap" title="Trap: wait/notify outside synchronized">
        <p>
          Calling <code>wait()</code>, <code>notify()</code> or <code>notifyAll()</code> on an object whose monitor you don't own
          throws <code>IllegalMonitorStateException</code> at runtime. The rule exists because "check the condition, then wait" must be
          atomic; without the lock, the notify could slip in between and be lost forever (a <em>lost wake-up</em>).
        </p>
      </Callout>
      <Callout kind="rule" title="What is InterruptedException, and why every catch restores it">
        <p>
          <code>sell</code> is declared <code>throws InterruptedException</code>. An <strong>interrupt</strong> is a polite "please
          stop" request: <code>t.interrupt()</code> sets a true/false flag inside thread <code>t</code>. Nothing is killed. The thread
          decides when to stop.
        </p>
        <p>
          If <code>t</code> is blocked in <code>wait()</code>, <code>sleep()</code> or <code>join()</code>, that call wakes up at once
          and throws <code>InterruptedException</code>. Throwing it <em>clears</em> the flag. So an empty <code>catch {"{}"}</code>
          throws the stop request away, and a pool's <code>shutdownNow()</code> can no longer stop the thread.
        </p>
        <p>
          The rule: either let the exception propagate (declare <code>throws</code>), or catch it and set the flag again with{" "}
          <code>Thread.currentThread().interrupt()</code>, then stop what you were doing. Every program in this course does that.
          The full story, with <code>shutdownNow()</code>, is in{" "}
          <a href="#/os/java-classics">Java concurrency interview classics</a>.
        </p>
      </Callout>

      <h2>ReentrantLock and Condition: the explicit version</h2>
      <p>
        <code>java.util.concurrent.locks.ReentrantLock</code> is the same idea as a monitor, but as an object you call methods on. A{" "}
        <code>Condition</code> is an explicit condition variable tied to that lock, and you can create several per lock (one for "not
        full", one for "not empty"), which a monitor can't do.
      </p>
      <Code id="lock" file="LockCounter.java" code={LOCKCOUNTER} hl="9,11,15,23"
        output={`ravi sold one, left=1
meera sold one, left=0
tryLock free? true`} />
      <Table
        head={["", "synchronized + wait/notify", "ReentrantLock + Condition"]}
        rows={[
          ["Unlock on exception", "automatic", <>you must write <code>finally {"{ unlock(); }"}</code></>],
          ["Conditions per lock", "exactly one (the wait set)", <>any number: <code>lock.newCondition()</code></>],
          ["Try without blocking", "✗", <><code>tryLock()</code>, <code>tryLock(50, ms)</code></>],
          ["Interruptible wait for the lock", "✗", <><code>lockInterruptibly()</code></>],
          ["Fair (FIFO) ordering", "✗", <><code>new ReentrantLock(true)</code> (slower)</>],
          ["Typical use", "simple critical sections", "timeouts, several conditions, deadlock avoidance"],
        ]}
      />

      <h2>volatile and visibility: the worker who never goes home</h2>
      <p>
        At night <code>main</code> sets <code>closed = true</code> and the worker loops <code>while (!closed)</code>. One thread
        writes, one reads, so surely it stops? Not always: without a lock, Java does not promise that one thread ever sees another
        thread's write to a plain field, and the compiler may read <code>closed</code> once and never again. Declaring the field{" "}
        <code>volatile</code> fixes it: every read of a volatile field really fetches the latest value, and every write is visible
        to other threads at once.
      </p>
      <Code id="stop" file="StopFlag.java" code={STOPFLAG} hl="2,7" />
      <Code id="stopruns" file="Terminal" code={STOPFLAG_RUNS}
        note="Real runs on JDK 26, Apple M4. The plain version hung on every run; whether and when it hangs depends on the JIT, so on another JVM or CPU it may hang only sometimes. That is exactly why it is a dangerous bug." />
      <Deep title="Why the plain version hangs: the JIT hoists the read">
      <p>
        The worker never saw the write. Two things can hide or reorder memory operations between threads: the <em>CPU</em> (the
        store buffer that broke Peterson's lock in <a href="#/os/threads-locks">OS-5</a>) and the <em>compiler</em>. Here it is
        not the CPU cache: ARM and x86 caches are <em>coherent</em>, so a store reaches other cores within nanoseconds. The culprit is
        the <strong>JIT compiler</strong> (just-in-time: the JVM first interprets your bytecode, then compiles code that runs often
        into machine code), specifically <strong>C2</strong>, HotSpot's optimising JIT for hot loops. The Java Memory Model says a
        thread only has to see another thread's write to a plain field if a <em>happens-before</em> edge (an ordering guarantee,
        explained in the optional section below) connects the two. Here there is none, so the compiler may assume no other thread changes{" "}
        <code>closed</code> and <strong>hoist</strong> the read: move it out of the loop and do it once.
      </p>
      <Code id="hoist" file="what C2 may compile" code={HOISTED} />
      <p>
        The <code>-Xint</code> run proves it: <code>-Xint</code> switches the JIT off, the interpreter re-reads the field on every
        iteration, and the worker stops. Declaring the field <code>volatile</code> forbids the hoist: every read of a volatile field
        must really load it from memory, and every write is published at once, with <strong>memory barriers</strong> (fence
        instructions that stop the CPU from reordering memory operations across them, the fix you used for Peterson) on CPUs that
        reorder (ARM does). Step through the hanging run:
      </p>
      <Stepper>
        <Step caption={<><b>t = 0.</b> The worker starts in the interpreter. Every iteration of <code>while (!closed)</code> loads <code>closed</code> from memory: false. <code>served</code> climbs.</>}>
          <Rows head={["", "closed in memory", "worker's copy of closed", "worker", "main"]} rows={[["t = 0", "false", "loaded every iteration: false", "looping (interpreted)", "sleeping 500 ms"]]} />
        </Step>
        <Step caption={<><b>About 14 ms after the JVM started</b> (seen with <code>java -XX:+PrintCompilation StopFlag</code>), the loop is hot and C2 compiles it. Nothing in the loop synchronizes, so the compiled loop keeps <code>closed</code> in a CPU register and never loads it again.</>}>
          <Rows head={["", "closed in memory", "worker's copy of closed", "worker", "main"]} rows={[["t ≈ 14 ms", "false", "in a register: false, never reloaded", "looping (C2 machine code)", "sleeping"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>t = 500 ms.</b> main writes <code>closed = true</code>. The store reaches memory, and cache coherence updates the worker core's cache within nanoseconds. But the worker no longer looks at memory.</>}>
          <Rows head={["", "closed in memory", "worker's copy of closed", "worker", "main"]} rows={[["t = 500 ms", "true", "register: false", "looping", "closed = true, prints"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>t = 3.5 s.</b> <code>join(3000)</code> gives up. The worker is still spinning on its stale register copy, and would forever: "worker STILL RUNNING".</>}>
          <Rows head={["", "closed in memory", "worker's copy of closed", "worker", "main"]} rows={[["t = 3.5 s", "true", "register: false", "still looping (forever)", "prints STILL RUNNING, exits"]]} hl={[1]} />
        </Step>
        <Step caption={<><b>With <code>volatile</code>:</b> C2 must emit a real load on every iteration. At t = 500 ms the very next load sees true, the loop ends, and the worker prints its count.</>}>
          <Rows head={["", "closed in memory", "worker's copy of closed", "worker", "main"]} rows={[["volatile, t = 500 ms", "true", "reloaded every iteration: true", "exits the loop", "join returns: worker stopped"]]} />
        </Step>
      </Stepper>
      </Deep>
      <Callout kind="warn" title="volatile gives visibility and ordering, never atomicity">
        <p>
          A <code>volatile int sold</code> with <code>sold++</code> from two threads still loses updates: the read and the write are each
          visible, but another thread can still slip between them. Use <code>volatile</code> for flags and for publishing a finished
          object; use a lock or an atomic for read-modify-write.
        </p>
      </Callout>

      <h2>happens-before: the one rule behind all of this</h2>
      <p>
        <strong>Happens-before</strong> is the Java Memory Model's guarantee: if action A happens-before action B, then B sees
        everything A (and everything before A in A's thread) wrote. Without such an edge, the compiler and CPU may reorder and cache,
        and B may see old values. You already met two edges: unlocking a monitor happens-before the next lock of it, and a volatile
        write happens-before every later read of it.
      </p>
      <Deep title="The full list of happens-before edges, and safe publication">
      <p>
        For the examples, give the counter one more shared field: <code>price</code>, a plain{" "}
        <code>int</code> that main sets to 250 each morning. The edges you get for free:
      </p>
      <Table
        head={["Edge", "Ticket-counter example"]}
        rows={[
          ["Program order: earlier statements in one thread → later ones", "main sets price = 250, then sets closed = true"],
          ["Unlock of a monitor → every later lock of the same monitor", "restock() returns → ravi enters sell() and sees tickets = 1"],
          ["Write of a volatile field → every later read of it", "main writes closed = true → worker reads closed"],
          ["t.start() → everything thread t does", "main sets price = 250, then starts worker-0: worker-0 sees 250"],
          ["Everything thread t does → another thread's return from t.join()", "main joins the workers, then prints sold: sees all their writes"],
          ["Constructor finishing → reads of its final fields", "an object whose fields are all final (like a String) is safe to share once built, even through a racy reference"],
          ["Transitivity: A → B and B → C means A → C", "the reason a volatile flag can publish a whole object"],
        ]}
      />
      <Flow
        caption={<>Safe publication with a volatile flag <code>ready</code> (declared <code>static volatile boolean ready</code>). Because of program order + the volatile edge + transitivity, the worker that sees <code>ready == true</code> is guaranteed to see <code>price = 250</code>, even though <code>price</code> itself is not volatile.</>}
        chart={`sequenceDiagram
  participant main
  participant worker
  main->>main: price = 250 (plain write)
  main->>main: ready = true (volatile write)
  Note over main,worker: volatile write happens-before the read that sees it
  worker->>worker: reads ready == true (volatile read)
  worker->>worker: reads price, guaranteed 250`}
      />
      <p>
        <strong>Safe publication</strong> means handing an object to other threads so they see it fully built. The ways to do it: a
        static initializer; a <code>volatile</code> field or <code>AtomicReference</code>; a <code>final</code> field of an object whose
        constructor didn't leak <code>this</code>; a field guarded by a lock; or putting it into a concurrent collection
        (<code>ConcurrentHashMap</code>, <code>BlockingQueue</code>).
      </p>
      </Deep>

      <h2>Thread-safe singleton</h2>
      <p>
        The counter needs exactly one <code>TicketBook</code> (the ledger) shared by every thread. "Create it the first time someone
        asks" is a check-then-act race: two threads can both see <code>null</code> and build two ledgers. Three correct answers:
      </p>
      <Code id="single" file="Singletons.java" code={SINGLETONS} hl="9-10,14,18,22-28"
        output={`distinct objects seen: 2 (one TicketBook + one Config)
TicketBook constructor ran 1 time(s)
Box.INSTANCE.next = 1, seats = 120`} />
      <Points>
        <li>
          <strong>Holder idiom</strong> (lines 9–10): the JVM initializes a class lazily, the first time it is used, and runs its static
          initializer exactly once under an internal lock. You get laziness and thread safety without writing any locking. Default
          choice.
        </li>
        <li>
          <strong>Enum</strong> (line 14): Joshua Bloch's recommendation in <em>Effective Java</em>. Also survives serialization and
          reflection attacks that can create a second instance of the other forms.
        </li>
        <li>
          <strong>Double-checked locking</strong> (lines 22–28): avoid locking on every call by checking twice. It is correct{" "}
          <em>only</em> with <code>volatile</code> (since Java 5's memory model, JSR-133), because <code>seats</code> (line 19) is a
          plain field. Had it been <code>final</code>, the final-field rule (in the optional happens-before list above) would already guarantee 120.
        </li>
      </Points>
      <Deep title="Why DCL without volatile breaks, step by step">
      <Flow
        caption={<>Why double-checked locking without <code>volatile</code> is broken for a non-final field like <code>seats</code>. <code>instance = new Config()</code> is really three steps, and the compiler or CPU may publish the reference before the constructor's write to <code>seats</code> is visible.</>}
        chart={`sequenceDiagram
  participant T1 as worker-0
  participant M as memory
  participant T2 as worker-1
  T1->>M: 1. allocate Config (seats = 0)
  T1->>M: 3. instance = ref (reordered early)
  T2->>M: check instance != null, skip the lock
  T2->>T2: reads seats = 0 (half-built object)
  T1->>M: 2. constructor sets seats = 120 (too late)`}
      />
      </Deep>

      <Deep title="Atomics: AtomicLong (CAS) vs LongAdder">
      <p>
        <strong>CAS (compare-and-swap)</strong> is a CPU instruction that says: "if this memory word still holds <code>old</code>,
        replace it with <code>next</code>; tell me if it worked", all as one indivisible step. <code>AtomicLong</code> builds lock-free
        counters on it: no thread ever sleeps holding a lock.
      </p>
      <Code id="cas" file="CAS loop (conceptual)" code={CAS} />
      <p>
        The cost is the <strong>cache line</strong> holding the counter. Every successful increment needs that line in exclusive
        ownership, so with 8 threads it ping-pongs between cores. <code>LongAdder</code> splits the counter into a base plus an array
        of cells; threads that collide get hashed to different cells, and <code>sum()</code> adds them up when you read. On our 8-thread
        run it was about 30 times faster than <code>AtomicLong</code>.
      </p>
      <h3>The benchmark: synchronized vs AtomicLong vs LongAdder</h3>
      <Code id="adders" file="Adders.java" code={ADDERS} output={ADDERS_OUT}
        note="Real run, 8 threads x 5 million increments, Apple M4. LongAdder was 15-35x faster. Surprise: synchronized beat AtomicLong here; a likely reason is that a contended monitor lets one thread do a run of increments while the line stays in its cache, whereas AtomicLong bounces the line on every increment. Don't generalise from one machine: measure." />
      <Flow
        caption={<>Where the eight workers' increments land.</>}
        chart={`flowchart LR
  subgraph A["AtomicLong"]
    a1["8 threads"] --> a2["one 8-byte value<br/>one cache line<br/>every CAS fights for it"]
  end
  subgraph L["LongAdder"]
    l1["8 threads"] --> c1["cell 0"]
    l1 --> c2["cell 1"]
    l1 --> c3["cell …"]
    c1 --> s["sum() = base + all cells<br/>only when someone reads"]
    c2 --> s
    c3 --> s
  end`}
      />
      <Points>
        <li>
          Use <code>LongAdder</code> for hot statistics counters (requests served, tickets sold) that are written constantly and read
          rarely. Its <code>sum()</code> is not an atomic snapshot.
        </li>
        <li>
          Use <code>AtomicLong</code> when each operation needs the exact current value: ID generators, <code>compareAndSet</code> logic
          ("set seat to booked only if it's still free").
        </li>
        <li>
          <strong>ABA problem:</strong> a CAS only checks the value, so A → B → A looks unchanged. For references, use{" "}
          <code>AtomicStampedReference</code> (value + version).
        </li>
      </Points>
      </Deep>

      <Deep title="Java ↔ pthreads, construct by construct">
      <p>The JVM is a C program; each Java construct sits on top of an OS primitive you met in OS-5 (<a href="#/os/threads-locks">threads and locks</a>, <a href="#/os/cv-semaphores">condition variables and semaphores</a>).</p>
      <Table
        head={["Java", "pthreads / C equivalent", "Note"]}
        rows={[
          [<code>new Thread(r).start()</code>, <code>pthread_create</code>, "platform threads are 1:1 OS threads"],
          [<code>t.join()</code>, <code>pthread_join</code>, ""],
          [<><code>synchronized</code> block / method</>, <><code>pthread_mutex_lock</code> / <code>unlock</code></>, "monitor is reentrant: like PTHREAD_MUTEX_RECURSIVE"],
          [<><code>wait()</code> / <code>notify()</code> / <code>notifyAll()</code></>, <><code>pthread_cond_wait</code> / <code>_signal</code> / <code>_broadcast</code></>, "one implicit condition per object"],
          [<code>ReentrantLock</code>, <><code>pthread_mutex_t</code> (recursive)</>, <><code>tryLock</code> ↔ <code>pthread_mutex_trylock</code>; timed ↔ <code>pthread_mutex_timedlock</code> (Linux)</>],
          [<><code>Condition.await</code> / <code>signal</code></>, <><code>pthread_cond_t</code></>, "many per lock, like many cond vars per mutex"],
          [<code>Semaphore</code>, <><code>sem_wait</code> / <code>sem_post</code></>, "POSIX semaphores (unnamed ones are deprecated on macOS)"],
          [<code>ReentrantReadWriteLock</code>, <code>pthread_rwlock_t</code>, ""],
          [<><code>volatile</code> field</>, <><code>_Atomic</code> + <code>atomic_load</code>/<code>atomic_store</code> (C11)</>, "NOT C's volatile keyword, which gives no inter-thread guarantees"],
          [<><code>AtomicLong</code>, CAS</>, <><code>atomic_fetch_add</code>, <code>atomic_compare_exchange_strong</code></>, ""],
          [<code>ThreadLocal</code>, <><code>pthread_key_create</code> / <code>_Thread_local</code></>, ""],
          [<code>CyclicBarrier</code>, <code>pthread_barrier_t</code>, <>Linux; not on macOS. Taught in <a href="#/os/java-classics">the classics lesson</a></>],
          [<>virtual threads</>, "no direct equivalent", "M:N scheduling done by the JVM, like Go's goroutines"],
        ]}
      />
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="A volatile counter" tag="volatile" code={`public class Trap1 {
    static volatile int sold = 0;     // volatile: every thread sees the latest value...
    public static void main(String[] args) throws Exception {
        Runnable sell = () -> { for (int i = 0; i < 50_000; i++) sold++; };
        Thread a = new Thread(sell), b = new Thread(sell);
        a.start(); b.start(); a.join(); b.join();
        System.out.println("sold = " + sold);
    }
}`} output={`sold = 81959`}>
        <p>
          Less than 100000 (a second run printed 94412). <code>volatile</code> makes each read and write visible but doesn't make the
          read-add-write atomic. Use <code>AtomicInteger.incrementAndGet()</code> or a lock.
        </p>
      </Trap>
      <Trap n={2} title="run() instead of start()" tag="threads" code={`public class Trap2 {
    public static void main(String[] args) {
        Thread worker = new Thread(() ->
            System.out.println("selling on " + Thread.currentThread().getName()), "worker-0");
        worker.run();                 // not start()
    }
}`} output={`selling on main`}>
        <p>
          <code>run()</code> is an ordinary method call on the current thread. Only <code>start()</code> asks the OS for a new thread
          (<code>pthread_create</code>) that then calls <code>run()</code>.
        </p>
      </Trap>
      <Trap n={3} title="notifyAll without the lock" tag="monitor" code={`public class Trap3 {
    public static void main(String[] args) throws Exception {
        Object counter = new Object();
        counter.notifyAll();          // not inside synchronized (counter)
    }
}`} output={`Exception in thread "main" java.lang.IllegalMonitorStateException: current thread is not owner
	at java.base/java.lang.Object.notifyAll(Native Method)
	at Trap3.main(Trap3.java:4)`} outputKind="runtime">
        <p>
          You must own an object's monitor to wait on it or notify it. Compiles fine; fails at runtime.
        </p>
      </Trap>
      <Trap n={4} title="Two counters, one lock?" tag="synchronized" q="Two TicketCounter objects, c1 and c2. Thread A calls c1.sell() and thread B calls c2.sell(); sell() is a synchronized instance method. Does B wait for A?">
        <p>
          No. A synchronized instance method locks <code>this</code>, and c1 and c2 are different objects with different monitors. If
          both counters update a <em>static</em> total, that total is unprotected: lock a shared object (or the class) or use an
          atomic.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="volatile vs synchronized: what does each guarantee?">
        <Four
          d={<><code>volatile</code> guarantees visibility and ordering for one variable. <code>synchronized</code> guarantees mutual exclusion <em>and</em> visibility for everything done inside the block.</>}
          m={<>A volatile write publishes all earlier writes, and a volatile read can't be served from a stale register or reordered before later reads (happens-before edge). synchronized takes the object's monitor: one thread at a time, and unlock happens-before the next lock.</>}
          t={<>volatile is cheaper and never blocks, but can't make <code>count++</code> or check-then-act atomic. synchronized can, at the price of blocking and possible contention.</>}
          r={<>A shutdown flag like <code>closed</code> → volatile (our worker hung without it on JDK 26). A ticket count shared by four workers → synchronized, an atomic, or LongAdder.</>}
        />
      </QA>
      <QA level="basic" q="Why must wait() be called in a while loop?">
        <Four
          d={<>Because waking up doesn't mean the condition is now true.</>}
          m={<>Between <code>notifyAll()</code> and the woken thread re-acquiring the monitor, another thread can consume the condition (ravi took the only ticket before meera ran). Spurious wake-ups are also allowed by the spec, and notifyAll wakes threads waiting for other conditions.</>}
          t={<>The cost of the while is one extra comparison per wake-up. The cost of an if is a negative ticket count, as our CounterIf run showed (<code>left=-1</code>).</>}
          r={<>Every <code>BlockingQueue.take()</code> in the JDK is written as <code>while (count == 0) notEmpty.await();</code>. Same rule for <code>pthread_cond_wait</code>.</>}
        />
      </QA>
      <QA level="mid" q="Platform threads vs virtual threads: when would you use each?">
        <Four
          d={<>A platform thread is a wrapper over one OS thread. A virtual thread is a JVM-scheduled thread that runs on a small pool of carrier OS threads (JEP 444, JDK 21).</>}
          m={<>When a virtual thread blocks on I/O or sleep, the JVM saves its stack to the heap and frees the carrier for another virtual thread. Platform threads block their OS thread and each reserves a large stack (2 MB on this Mac, 1 MB on Linux x86-64).</>}
          t={<>Virtual threads make thread-per-request cheap for I/O-bound work (we ran 10,000 in about 1 s on 10 carriers; platform threads died at 4,051). They don't speed up CPU-bound work, shouldn't be pooled, and can still pin in native code. Limit concurrency with a Semaphore, not a pool size.</>}
          r={<>Spring Boot 3.2+ (<code>spring.threads.virtual.enabled=true</code>) and Tomcat/Jetty can run each request on a virtual thread, so blocking JDBC code scales like async code.</>}
        />
      </QA>
      <QA level="mid" q="What is happens-before? Give three ways to create such an edge.">
        <Four
          d={<>The Java Memory Model's ordering guarantee: if A happens-before B, B sees all writes made up to A.</>}
          m={<>Edges come from: unlock → later lock of the same monitor; volatile write → later read of it; <code>Thread.start()</code>; <code>Thread.join()</code>; final fields after construction; plus transitivity. Without an edge, compilers and CPUs may reorder or cache.</>}
          t={<>The JMM lets the JIT optimise aggressively (hoisting reads, reordering stores) in single-threaded code; the price is that shared data must be published through an edge, or bugs appear only under the JIT or on ARM.</>}
          r={<>Our stop flag: no edge between main's write and the worker's read, so C2 hoisted the read and the worker ran forever. Adding <code>volatile</code> created the edge.</>}
        />
      </QA>
      <QA level="mid" q="Write a thread-safe lazy singleton. Why is double-checked locking without volatile broken?">
        <Four
          d={<>A singleton has exactly one instance; thread-safe means two threads can never create two, or see a half-built one.</>}
          m={<>Best: the holder idiom (<code>static class Holder {"{ static final X INSTANCE = new X(); }"}</code>), relying on the JVM's once-only class initialization; or an <code>enum</code>. DCL without volatile breaks because <code>instance = new X()</code> may publish the reference before the constructor's writes, and the second thread skips the lock and sees default field values.</>}
          t={<>Holder: lazy, lock-free after init, but can't take constructor arguments. Enum: also serialization-safe, but can't extend a class. DCL with volatile: works and allows parameters, but is easy to get wrong.</>}
          r={<>Spring beans are singletons per container, created at startup by one thread, so they don't need any of this; library code with lazy global state (loggers, registries) uses the holder idiom.</>}
        />
      </QA>
      <Deep title="Advanced: AtomicLong vs LongAdder">
        <QA level="adv" q="AtomicLong vs LongAdder: how does CAS work and when does it stop scaling?">
          <Four
            d={<>Both are lock-free counters. AtomicLong keeps one value updated by CAS; LongAdder spreads updates over several cells and sums on read.</>}
            m={<>CAS: read, compute, then atomically "replace if still equal", retrying on failure. Under contention, the single cache line bounces between cores and CAS attempts fail and retry. LongAdder moves a thread to a different cell after a failed CAS, so threads stop sharing a line.</>}
            t={<>LongAdder: much faster writes (31 ms vs 1102 ms on our 8-thread run) but more memory and a non-atomic <code>sum()</code>. AtomicLong: exact value per operation and <code>compareAndSet</code>, but scales poorly with many writers.</>}
            r={<><code>ConcurrentHashMap</code> counts its size with the same cell trick (<code>CounterCell</code>); Micrometer and Dropwizard metrics counters use LongAdder.</>}
          />
        </QA>
      </Deep>

      <h2>Exercises</h2>
      <Exercise
        title="Write it: a stop flag without volatile"
        hint={<>Look in <code>java.util.concurrent.atomic</code> for a boolean.</>}
        solution={<Code id="ex-stopatomic" file="StopFlagAtomic.java" code={EX_STOPATOMIC} output={EX_STOPATOMIC_OUT}
          note="Real run, JDK 26. get() is a volatile read and set() a volatile write, so the same happens-before edge exists. The loop count differs on every run." />}
      >
        <p>Rewrite <code>StopFlag</code> so the worker stops, but without the word <code>volatile</code> in your code. Run it and check it prints "worker stopped".</p>
      </Exercise>
      <Exercise
        title="Write it: 4 workers, no lock, no lost tickets"
        hint={<><code>AtomicInteger.incrementAndGet()</code> is one CAS loop.</>}
        solution={<Code id="ex-soldatomic" file="SoldAtomic.java" code={EX_SOLDATOMIC} output={`sold = 100000`} note="Real run, JDK 26. Same on every run." />}
      >
        <p>Change <code>TicketCounter</code> so four workers each sell 25,000 tickets into a shared counter with no <code>synchronized</code> and no lock, and the total is always 100000.</p>
      </Exercise>
      <Exercise
        title="Write it: a shelf that holds at most 5 tickets"
        hint={<>Two conditions now: sellers wait while <code>tickets == 0</code>; the manager waits while <code>tickets + n &gt; 5</code>. With one monitor, both kinds of thread share one wait set, so use <code>notifyAll()</code>.</>}
        solution={<Code id="ex-restock" file="Restock.java" code={EX_RESTOCK} output={EX_RESTOCK_OUT}
          note="One real run on JDK 26. Your interleaving will differ; what must hold is that tickets never go above 5 or below 0, and the program ends with 0." />}
      >
        <p>
          Extend <code>Counter</code>: the shelf holds at most 5 tickets, so <code>restock(n)</code> must wait while there is no room.
          The manager restocks 3 tickets four times; ravi sells 12 tickets, one every 50 ms. Use <code>synchronized</code>,{" "}
          <code>wait</code> and <code>notifyAll</code>, and restore the interrupt flag in every catch.
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (about 3 hours, on top of reading this page)">
        <Points>
          <li>
            Oracle Java Concurrency tutorial: <em>Processes and Threads</em>, <em>Synchronization</em> (all sub-pages: thread
            interference, memory consistency errors, synchronized methods, intrinsic locks, atomic access), <em>Guarded Blocks</em>,{" "}
            <em>Lock Objects</em>, <em>Atomic Variables</em>.
          </li>
          <li>
            JSR-133 (Java Memory Model) FAQ by Pugh and Manson: read "What is a memory model?", "What does volatile do?", "Does the new
            memory model fix the double-checked locking problem?" and "What are final fields?".
          </li>
          <li>JEP 444 (virtual threads): read the "Goals", "Description" and "Pinning" sections.</li>
          <li>
            Run every program on this page. Then break each one: remove <code>volatile</code>, replace <code>while</code> with{" "}
            <code>if</code>, drop the <code>finally</code>, and predict the failure before you run it.
          </li>
        </Points>
      </Callout>

      <Recap
        items={[
          <>A platform thread is an OS thread (1:1, 1–2 MB of stack: 1 MB on Linux x86-64, 2 MB on this Mac). Virtual threads are M:N on a carrier pool and unmount when they block.</>,
          <><code>count++</code> is read-add-write; two threads interleaving it lose updates. Fix with synchronized, an atomic, or LongAdder.</>,
          <>A monitor = mutex + one condition variable. <code>wait()</code> releases the lock; always re-check the condition in a <code>while</code>.</>,
          <><code>ReentrantLock</code> + <code>Condition</code> = the explicit version, with tryLock, timeouts and several conditions.</>,
          <>Without <code>volatile</code> (or a lock) there is no happens-before edge, and the JIT may hoist a read out of a loop forever.</>,
          <>Singletons: holder idiom or enum; DCL only with volatile.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can run <code>StopFlag</code>, show it hanging without <code>volatile</code>, and say in one sentence why <code>volatile</code> fixes it (the JIT-hoist detail is optional).</>,
          <>From memory, you can name the pthread twin of Thread, join, synchronized and wait/notify (the full construct-by-construct table is optional).</>,
          <>You can write a thread-safe lazy singleton two ways (holder, enum) and explain why DCL needs <code>volatile</code>.</>,
          <>You can step through the ravi/meera wait-set trace and explain why <code>if</code> gives <code>left=-1</code>.</>,
          <>You can say what CAS does and why <code>AtomicInteger</code> stops the lost update (LongAdder vs AtomicLong is optional depth).</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 2: producer-consumer, pools, deadlocks                       */
/* ================================================================== */

const TRAY = `import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.concurrent.locks.*;

// The booking tray between front-ends (producers) and clerks (consumers). Capacity 3.
public class Tray {
    interface Buffer { void put(int order) throws InterruptedException; int take() throws InterruptedException; int size(); }

    // 1. synchronized + wait/notifyAll: one monitor, one wait set for both "not full" and "not empty".
    static class SyncTray implements Buffer {
        private final Deque<Integer> q = new ArrayDeque<>();
        public synchronized void put(int o) throws InterruptedException {
            while (q.size() == 3) wait();          // full: wait
            q.addLast(o);
            notifyAll();                           // wakes consumers AND producers
        }
        public synchronized int take() throws InterruptedException {
            while (q.isEmpty()) wait();            // empty: wait
            int o = q.removeFirst();
            notifyAll();
            return o;
        }
        public synchronized int size() { return q.size(); }
    }

    // 2. ReentrantLock + two Conditions: producers and consumers wait in separate queues.
    static class LockTray implements Buffer {
        private final Deque<Integer> q = new ArrayDeque<>();
        private final ReentrantLock lock = new ReentrantLock();
        private final Condition notFull = lock.newCondition(), notEmpty = lock.newCondition();
        public void put(int o) throws InterruptedException {
            lock.lock();
            try { while (q.size() == 3) notFull.await(); q.addLast(o); notEmpty.signal(); }
            finally { lock.unlock(); }
        }
        public int take() throws InterruptedException {
            lock.lock();
            try { while (q.isEmpty()) notEmpty.await(); int o = q.removeFirst(); notFull.signal(); return o; }
            finally { lock.unlock(); }
        }
        public int size() { lock.lock(); try { return q.size(); } finally { lock.unlock(); } }
    }

    // 3. Semaphores: count free slots and filled slots; a mutex guards the deque itself.
    static class SemTray implements Buffer {
        private final Deque<Integer> q = new ArrayDeque<>();
        private final Semaphore empty = new Semaphore(3), full = new Semaphore(0), mutex = new Semaphore(1);
        public void put(int o) throws InterruptedException {
            empty.acquire();                       // wait for a free slot
            mutex.acquire(); q.addLast(o); mutex.release();
            full.release();                        // one more filled slot
        }
        public int take() throws InterruptedException {
            full.acquire();                        // wait for a filled slot
            mutex.acquire(); int o = q.removeFirst(); mutex.release();
            empty.release();
            return o;
        }
        public int size() { return full.availablePermits(); }
    }

    // 4. The library version: all of the above, written and tested for you.
    static class QueueTray implements Buffer {
        private final BlockingQueue<Integer> q = new ArrayBlockingQueue<>(3);
        public void put(int o) throws InterruptedException { q.put(o); }
        public int take() throws InterruptedException { return q.take(); }
        public int size() { return q.size(); }
    }

    static void run(String name, Buffer tray) throws Exception {
        AtomicInteger maxSize = new AtomicInteger();
        Set<Integer> got = ConcurrentHashMap.newKeySet();
        List<Thread> ts = new ArrayList<>();
        for (int p = 0; p < 2; p++) {               // front-ends "web" (orders 0..9999) and "app" (10000..)
            int base = p * 10_000;
            ts.add(Thread.ofPlatform().start(() -> {
                try { for (int i = 0; i < 10_000; i++) { tray.put(base + i); maxSize.accumulateAndGet(tray.size(), Math::max); } }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            }));
        }
        for (int c = 0; c < 2; c++)                 // clerks
            ts.add(Thread.ofPlatform().start(() -> {
                try { for (int i = 0; i < 10_000; i++) got.add(tray.take()); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            }));
        long t0 = System.nanoTime();
        for (Thread t : ts) t.join();
        System.out.printf("%-26s consumed=%d distinct, max in tray=%d, %d ms%n",
            name, got.size(), maxSize.get(), (System.nanoTime() - t0) / 1_000_000);
    }

    public static void main(String[] args) throws Exception {
        run("synchronized+wait/notify", new SyncTray());
        run("ReentrantLock+2 Conditions", new LockTray());
        run("Semaphore x3", new SemTray());
        run("ArrayBlockingQueue(3)", new QueueTray());
    }
}`;

const TRAY_OUT = `synchronized+wait/notify   consumed=20000 distinct, max in tray=3, 63 ms
ReentrantLock+2 Conditions consumed=20000 distinct, max in tray=3, 58 ms
Semaphore x3               consumed=20000 distinct, max in tray=3, 55 ms
ArrayBlockingQueue(3)      consumed=20000 distinct, max in tray=3, 53 ms`;

const NOTIFYHANG = `import java.util.*;

// SyncTray with capacity 1 and notify() instead of notifyAll(), with a log written inside the monitor
// (so the log order IS the real order). 2 producers, 2 consumers; runs until every thread is stuck.
public class NotifyHang {
    static final Deque<Integer> tray = new ArrayDeque<>();
    static final Object m = new Object();
    static final List<String> log = new ArrayList<>();
    static long progress = 0;

    static void put(String who, int o) throws InterruptedException {
        synchronized (m) {
            while (tray.size() == 1) { log.add(who + " finds the tray full, waits"); m.wait(); }
            tray.add(o); progress++;
            log.add(who + " puts order-" + o + ", notify()");
            m.notify();
        }
    }

    static void take(String who) throws InterruptedException {
        synchronized (m) {
            while (tray.isEmpty()) { log.add(who + " finds the tray empty, waits"); m.wait(); }
            int o = tray.remove(); progress++;
            log.add(who + " takes order-" + o + ", notify()");
            m.notify();
        }
    }

    public static void main(String[] args) throws Exception {
        List<Thread> ts = new ArrayList<>();
        for (String c : new String[] {"clerk-1", "clerk-2"})
            ts.add(new Thread(() -> { try { while (true) take(c); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }, c));
        for (String p : new String[] {"web", "app"})
            ts.add(new Thread(() -> { try { for (int i = 1; ; i++) put(p, i); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }, p));
        for (Thread t : ts) { t.setDaemon(true); t.start(); }

        long last = -1;
        while (true) {                                   // stop when nothing moved for 1 s
            Thread.sleep(1000);
            synchronized (m) { if (progress == last) break; last = progress; }
        }
        synchronized (m) {
            System.out.println("stuck after " + progress + " puts+takes. Last log lines:");
            for (String l : log.subList(Math.max(0, log.size() - 10), log.size())) System.out.println("  " + l);
        }
        for (Thread t : ts) System.out.println(t.getName() + ": " + t.getState());
    }
}`;

const NOTIFYHANG_OUT = `stuck after 2 puts+takes. Last log lines:
  clerk-1 finds the tray empty, waits
  clerk-2 finds the tray empty, waits
  web puts order-1, notify()
  web finds the tray full, waits
  app finds the tray full, waits
  clerk-1 takes order-1, notify()
  clerk-1 finds the tray empty, waits
  clerk-2 finds the tray empty, waits
clerk-1: WAITING
clerk-2: WAITING
web: WAITING
app: WAITING`;

const TRAYTRACE = `import java.util.concurrent.*;

public class TrayTrace {
    static final long T0 = System.nanoTime();
    static void log(String s) { System.out.printf("t=%4d ms  %s%n", (System.nanoTime() - T0) / 1_000_000 / 100 * 100, s); }

    public static void main(String[] args) throws Exception {
        BlockingQueue<String> tray = new ArrayBlockingQueue<>(3);
        Thread web = new Thread(() -> {
            try {
                for (int i = 1; i <= 5; i++) {
                    String o = "order-" + i;
                    if (tray.remainingCapacity() == 0) log("web: tray full, blocks on put(" + o + ")");
                    tray.put(o);                                  // blocks while full
                    log("web: put " + o + "  tray=" + tray);
                }
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });
        Thread clerk = new Thread(() -> {
            try {
                Thread.sleep(300);                                // clerk arrives late
                for (int i = 1; i <= 5; i++) {
                    String o = tray.take();                       // blocks while empty
                    log("clerk: took " + o + "  tray=" + tray);
                    Thread.sleep(200);                            // processing takes time
                }
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });
        web.start(); clerk.start();
        web.join(); clerk.join();
    }
}`;

const TRAYTRACE_OUT = `t=   0 ms  web: put order-1  tray=[order-1]
t=   0 ms  web: put order-2  tray=[order-1, order-2]
t=   0 ms  web: put order-3  tray=[order-1, order-2, order-3]
t=   0 ms  web: tray full, blocks on put(order-4)
t= 300 ms  web: put order-4  tray=[order-2, order-3, order-4]
t= 300 ms  clerk: took order-1  tray=[order-2, order-3]
t= 300 ms  web: tray full, blocks on put(order-5)
t= 500 ms  clerk: took order-2  tray=[order-3, order-4]
t= 500 ms  web: put order-5  tray=[order-3, order-4, order-5]
t= 700 ms  clerk: took order-3  tray=[order-4, order-5]
t= 900 ms  clerk: took order-4  tray=[order-5]
t=1100 ms  clerk: took order-5  tray=[]`;

const MINIPOOL = `import java.util.*;
import java.util.concurrent.*;

// A fixed-size thread pool: N workers loop forever taking tasks from a bounded queue.
public class MiniPool {
    private final BlockingQueue<Runnable> queue;
    private final List<Thread> workers = new ArrayList<>();
    private volatile boolean shutdown = false;

    MiniPool(int threads, int capacity) {
        queue = new ArrayBlockingQueue<>(capacity);
        for (int i = 1; i <= threads; i++) {
            Thread w = new Thread(() -> {
                while (!shutdown || !queue.isEmpty()) {
                    try {
                        Runnable task = queue.poll(100, TimeUnit.MILLISECONDS);
                        if (task != null) task.run();
                    } catch (InterruptedException e) { Thread.currentThread().interrupt(); return; }
                    catch (RuntimeException e) { System.out.println("task failed: " + e); } // a bad task must not kill the worker
                }
            }, "clerk-" + i);
            workers.add(w);
            w.start();
        }
    }

    /** Rejection policy: refuse instead of blocking the caller when the queue is full. */
    boolean submit(Runnable task) {
        if (shutdown) return false;
        return queue.offer(task);           // false = queue full
    }

    void shutdownAndWait() throws InterruptedException {
        shutdown = true;
        for (Thread w : workers) w.join();
    }

    public static void main(String[] args) throws Exception {
        MiniPool pool = new MiniPool(2, 2);
        for (int i = 1; i <= 6; i++) {
            int id = i;
            boolean ok = pool.submit(() -> {
                System.out.println("  " + Thread.currentThread().getName() + " prints ticket-" + id);
                try { Thread.sleep(300); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            });
            System.out.println("submit ticket-" + id + (ok ? " -> queued" : " -> REJECTED (queue full)"));
            Thread.sleep(10);
        }
        pool.shutdownAndWait();
        System.out.println("pool drained and stopped");
    }
}`;

const MINIPOOL_OUT = `  clerk-1 prints ticket-1
submit ticket-1 -> queued
submit ticket-2 -> queued
  clerk-2 prints ticket-2
submit ticket-3 -> queued
submit ticket-4 -> queued
submit ticket-5 -> REJECTED (queue full)
submit ticket-6 -> REJECTED (queue full)
  clerk-1 prints ticket-3
  clerk-2 prints ticket-4
pool drained and stopped`;

const EXECUTORS1 = `import java.util.concurrent.*;

public class Executors1 {
    static void runWith(String label, RejectedExecutionHandler policy) throws Exception {
        System.out.println("== " + label);
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
            2, 2,                                   // core = max = 2 threads (fixed size)
            0, TimeUnit.MILLISECONDS,
            new ArrayBlockingQueue<>(2),            // bounded queue: at most 2 waiting tasks
            policy);
        for (int i = 1; i <= 6; i++) {
            int id = i;
            try {
                pool.execute(() -> {
                    System.out.println("  ticket-" + id + " on " + Thread.currentThread().getName());
                    try { Thread.sleep(300); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                });
            } catch (RejectedExecutionException e) {
                System.out.println("  ticket-" + id + " rejected");
            }
        }
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
    }

    public static void main(String[] args) throws Exception {
        runWith("AbortPolicy (default)", new ThreadPoolExecutor.AbortPolicy());
        runWith("CallerRunsPolicy", new ThreadPoolExecutor.CallerRunsPolicy());
    }
}`;

const EXECUTORS1_OUT = `== AbortPolicy (default)
  ticket-5 rejected
  ticket-6 rejected
  ticket-2 on pool-1-thread-2
  ticket-1 on pool-1-thread-1
  ticket-3 on pool-1-thread-1
  ticket-4 on pool-1-thread-2
== CallerRunsPolicy
  ticket-1 on pool-2-thread-1
  ticket-5 on main
  ticket-2 on pool-2-thread-2
  ticket-3 on pool-2-thread-1
  ticket-4 on pool-2-thread-2
  ticket-6 on pool-2-thread-1`;

const SHOWCOUNTS = `import java.util.*;
import java.util.concurrent.*;

public class ShowCounts {
    static void book(String label, Map<String, Integer> m, boolean useMerge) throws Exception {
        String[] shows = {"9am", "1pm", "6pm"};
        Thread[] ts = new Thread[4];
        for (int t = 0; t < 4; t++) {
            ts[t] = new Thread(() -> {
                for (int i = 0; i < 30_000; i++) {
                    String s = shows[i % 3];
                    if (useMerge) m.merge(s, 1, Integer::sum);                 // atomic read-modify-write
                    else          m.put(s, m.getOrDefault(s, 0) + 1);          // get, then put: two steps
                }
            });
            ts[t].start();
        }
        for (Thread t : ts) t.join();
        int total = m.values().stream().mapToInt(Integer::intValue).sum();
        System.out.printf("%-30s total=%6d (expected 120000) %s%n", label, total, new TreeMap<>(m));
    }

    public static void main(String[] args) throws Exception {
        book("HashMap, get+put", new HashMap<>(), false);
        book("ConcurrentHashMap, get+put", new ConcurrentHashMap<>(), false);
        book("ConcurrentHashMap, merge", new ConcurrentHashMap<>(), true);
    }
}`;

const SHOWCOUNTS_OUT = `HashMap, get+put               total= 51720 (expected 120000) {1pm=16474, 6pm=17370, 9am=17876}
ConcurrentHashMap, get+put     total= 65587 (expected 120000) {1pm=21804, 6pm=21845, 9am=21938}
ConcurrentHashMap, merge       total=120000 (expected 120000) {1pm=40000, 6pm=40000, 9am=40000}`;

const TRANSFER = `public class Transfer {
    static class Counter {
        final String name; int tickets = 10;
        Counter(String name) { this.name = name; }
    }

    // Move n tickets from one counter to another, locking both.
    static void move(Counter from, Counter to, int n) throws InterruptedException {
        synchronized (from) {
            Thread.sleep(100);                 // widen the window so the deadlock always happens
            synchronized (to) {
                from.tickets -= n; to.tickets += n;
            }
        }
    }

    public static void main(String[] args) throws Exception {
        Counter a = new Counter("A"), b = new Counter("B");
        Thread ravi  = new Thread(() -> { try { move(a, b, 2); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }, "ravi");
        Thread meera = new Thread(() -> { try { move(b, a, 3); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }, "meera");
        ravi.start(); meera.start();
        ravi.join(); meera.join();
        System.out.println("done: A=" + a.tickets + " B=" + b.tickets);   // never printed
    }
}`;

const JSTACK_RUN = `$ java Transfer &          # hangs: prints nothing
$ jps                      # list running JVMs (or: jcmd)
$ jstack <pid>             # same as: jcmd <pid> Thread.print`;

const JSTACK_OUT = `"ravi" #26 [43267] prio=5 os_prio=31 cpu=0.10ms elapsed=2.15s tid=0x0000007608da7000 nid=43267 waiting for monitor entry  [0x000000016fe62000]
   java.lang.Thread.State: BLOCKED (on object monitor)
    at Transfer.move(Transfer.java:12)
    - waiting to lock <0x0000007000e13408> (a Transfer$Counter)
    - locked <0x0000007000e133c0> (a Transfer$Counter)
    at Transfer.lambda$main$0(Transfer.java:19)
...
Found one Java-level deadlock:
=============================
"ravi":
  waiting to lock monitor 0x0000007608d225a0 (object 0x0000007000e13408, a Transfer$Counter),
  which is held by "meera"

"meera":
  waiting to lock monitor 0x0000007608d224c0 (object 0x0000007000e133c0, a Transfer$Counter),
  which is held by "ravi"

Java stack information for the threads listed above:
===================================================
"ravi":
    at Transfer.move(Transfer.java:12)
    - waiting to lock <0x0000007000e13408> (a Transfer$Counter)
    - locked <0x0000007000e133c0> (a Transfer$Counter)
    at Transfer.lambda$main$0(Transfer.java:19)
    at Transfer$$Lambda/0x00003fff01040428.run(Unknown Source)
    at java.lang.Thread.runWith(java.base@26.0.2.1/Thread.java:1529)
    at java.lang.Thread.run(java.base@26.0.2.1/Thread.java:1516)
"meera":
    at Transfer.move(Transfer.java:12)
    - waiting to lock <0x0000007000e133c0> (a Transfer$Counter)
    - locked <0x0000007000e13408> (a Transfer$Counter)
    at Transfer.lambda$main$1(Transfer.java:20)
    at Transfer$$Lambda/0x00003fff01040c00.run(Unknown Source)
    at java.lang.Thread.runWith(java.base@26.0.2.1/Thread.java:1529)
    at java.lang.Thread.run(java.base@26.0.2.1/Thread.java:1516)

Found 1 deadlock.`;

const FIXED = `import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;

public class TransferFixed {
    static class Counter {
        final int id; int tickets = 10;
        final ReentrantLock lock = new ReentrantLock();
        Counter(int id) { this.id = id; }
    }

    // Fix 1: lock ordering. Every thread locks the lower id first, so no cycle can form.
    static void moveOrdered(Counter from, Counter to, int n) throws InterruptedException {
        Counter first = from.id < to.id ? from : to;
        Counter second = first == from ? to : from;
        synchronized (first) {
            Thread.sleep(100);
            synchronized (second) { from.tickets -= n; to.tickets += n; }
        }
    }

    // Fix 2: tryLock with a timeout. If the second lock doesn't come, let go of the first and retry.
    static void moveTry(Counter from, Counter to, int n) throws InterruptedException {
        int attempt = 1;
        while (true) {
            if (from.lock.tryLock(50, TimeUnit.MILLISECONDS)) {
                try {
                    Thread.sleep(100);
                    if (to.lock.tryLock(50, TimeUnit.MILLISECONDS)) {
                        try { from.tickets -= n; to.tickets += n; return; }
                        finally { to.lock.unlock(); }
                    }
                } finally { from.lock.unlock(); }
            }
            System.out.println(Thread.currentThread().getName() + ": attempt " + attempt++ + " timed out, backing off");
            Thread.sleep(ThreadLocalRandom.current().nextInt(10, 100));   // random back-off avoids livelock
        }
    }

    interface Mover { void move(Counter f, Counter t, int n) throws InterruptedException; }

    static void run(String label, Mover m) throws InterruptedException {
        Counter a = new Counter(1), b = new Counter(2);
        Thread ravi  = new Thread(() -> { try { m.move(a, b, 2); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }, "ravi");
        Thread meera = new Thread(() -> { try { m.move(b, a, 3); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }, "meera");
        ravi.start(); meera.start(); ravi.join(); meera.join();
        System.out.println(label + " done: A=" + a.tickets + " B=" + b.tickets + " (total still 20)");
    }

    public static void main(String[] args) throws InterruptedException {
        run("lock ordering:", TransferFixed::moveOrdered);
        run("tryLock + timeout:", TransferFixed::moveTry);
    }
}`;

const FIXED_OUT = `lock ordering: done: A=11 B=9 (total still 20)
ravi: attempt 1 timed out, backing off
tryLock + timeout: done: A=11 B=9 (total still 20)`;

const EX_PILL = `import java.util.concurrent.*;

public class PoisonPill {
    static final String STOP = "STOP";              // a special order that means "go home"

    public static void main(String[] args) throws InterruptedException {
        BlockingQueue<String> tray = new ArrayBlockingQueue<>(3);
        Thread[] clerks = new Thread[2];
        for (int c = 0; c < 2; c++) {
            clerks[c] = new Thread(() -> {
                try {
                    while (true) {
                        String o = tray.take();
                        if (o.equals(STOP)) break;
                        System.out.println(Thread.currentThread().getName() + " prints " + o);
                    }
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                System.out.println(Thread.currentThread().getName() + " goes home");
            }, "clerk-" + (c + 1));
            clerks[c].start();
        }
        for (int i = 1; i <= 6; i++) tray.put("order-" + i);
        for (int c = 0; c < 2; c++) tray.put(STOP);  // one pill per clerk
        for (Thread t : clerks) t.join();
        System.out.println("all clerks gone, tray empty: " + tray.isEmpty());
    }
}`;

const EX_PILL_OUT = `clerk-1 prints order-1
clerk-2 prints order-2
clerk-1 prints order-3
clerk-2 prints order-4
clerk-1 prints order-5
clerk-2 prints order-6
clerk-2 goes home
clerk-1 goes home
all clerks gone, tray empty: true`;

const EX_THREE = `public class ThreeCounters {
    static class Counter { final int id; int tickets = 10; Counter(int id) { this.id = id; } }

    static void move(Counter from, Counter to, int n) throws InterruptedException {
        Counter first = from.id < to.id ? from : to;     // always lock the lower id first
        Counter second = first == from ? to : from;
        synchronized (first) {
            Thread.sleep(50);
            synchronized (second) { from.tickets -= n; to.tickets += n; }
        }
    }

    public static void main(String[] args) throws InterruptedException {
        Counter a = new Counter(1), b = new Counter(2), c = new Counter(3);
        Thread t1 = new Thread(() -> { try { move(a, b, 1); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } });
        Thread t2 = new Thread(() -> { try { move(b, c, 2); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } });
        Thread t3 = new Thread(() -> { try { move(c, a, 3); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } });
        t1.start(); t2.start(); t3.start();
        t1.join(); t2.join(); t3.join();
        System.out.println("A=" + a.tickets + " B=" + b.tickets + " C=" + c.tickets + " total=" + (a.tickets + b.tickets + c.tickets));
    }
}`;

const EX_POOLTRACE = `import java.util.concurrent.*;

public class PoolTrace {
    public static void main(String[] args) throws Exception {
        ThreadPoolExecutor pool = new ThreadPoolExecutor(2, 4, 1, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(2), new ThreadPoolExecutor.AbortPolicy());
        for (int i = 1; i <= 8; i++) {
            int id = i;
            try {
                pool.execute(() -> { try { Thread.sleep(500); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } });
                System.out.println("ticket-" + id + ": threads=" + pool.getPoolSize() + " queued=" + pool.getQueue().size());
            } catch (RejectedExecutionException e) {
                System.out.println("ticket-" + id + ": REJECTED");
            }
        }
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
    }
}`;

const EX_POOLTRACE_OUT = `ticket-1: threads=1 queued=0
ticket-2: threads=2 queued=0
ticket-3: threads=2 queued=1
ticket-4: threads=2 queued=2
ticket-5: threads=3 queued=2
ticket-6: threads=4 queued=2
ticket-7: REJECTED
ticket-8: REJECTED`;


function PatternsBody() {
  return (
    <>
      <Scenario
        title="Booking rush at the cinema counter"
        cast={[
          ["web, app", "two front-end threads (producers) that push booking orders"],
          ["tray", "a bounded buffer that holds at most 3 orders"],
          ["clerk-1, clerk-2", "consumer threads that take orders off the tray and print tickets"],
          ["counter A, counter B", "two ticket counters; each holds 10 tickets"],
          ["ravi, meera", "threads that move tickets between A and B at the same time"],
        ]}
      >
        <p>
          It is Friday evening. Orders pour in from the website and the app faster than the clerks can print tickets. If the front-ends
          could add orders without limit, memory would fill up; if clerks spin on an empty tray, CPU burns for nothing. The tray needs
          exactly two waits: producers wait while it is full, consumers wait while it is empty. You will build it three ways by hand,
          then replace all three with one JDK class, put the clerks into a thread pool, and finally watch ravi and meera freeze each
          other while moving tickets between counters, and fix it.
        </p>
      </Scenario>

      <h2>Producer-consumer: the bounded buffer</h2>
      <p>
        The <strong>producer-consumer problem</strong> (also called the bounded-buffer problem): producers add items to a fixed-size
        buffer, consumers remove them, and both run at different speeds. Three rules: never add to a full buffer, never take from an
        empty one, and never let two threads modify the buffer at the same instant. The JDK's <code>ArrayBlockingQueue</code> does all
        three. Watch it with one producer (<code>web</code>) and one slow <code>clerk</code>:
      </p>
      <Stepper
        code="trace"
        after={
          <Code id="trace" file="TrayTrace.java" code={TRAYTRACE} output={TRAYTRACE_OUT}
            note="Real run. Output line 5 shows order-4 already in the tray while the clerk's 'took order-1' line prints after it: the take happened first, but the two threads' println calls raced. Log lines from different threads are not a reliable order of events." />
        }
      >
        <Step line="11-15" caption={<><b>t = 0</b>: web puts order-1, 2, 3 without waiting. The tray is now full (capacity 3).</>}>
          <Rows title="tray (capacity 3)" head={["slot 1", "slot 2", "slot 3", "web", "clerk"]} rows={[["order-1", "order-2", "order-3", "running", "sleeping (late)"]]} />
        </Step>
        <Step line="13-14" caption={<><b>t = 0</b>: web tries to put order-4. <code>put</code> blocks: web is parked inside the queue's <code>notFull</code> condition, using no CPU.</>}>
          <Rows title="tray (capacity 3)" head={["slot 1", "slot 2", "slot 3", "web", "clerk"]} rows={[["order-1", "order-2", "order-3", "WAITING on notFull", "sleeping (late)"]]} hl={[1]} />
        </Step>
        <Step line="23" caption={<><b>t = 300 ms</b>: the clerk arrives and takes order-1. <code>take</code> signals <code>notFull</code>, which wakes web.</>}>
          <Rows title="tray (capacity 3)" head={["slot 1", "slot 2", "slot 3", "web", "clerk"]} rows={[["order-2", "order-3", "—", "woken", "processing order-1"]]} />
        </Step>
        <Step line="14-15" caption={<>web re-checks (there is a free slot), puts order-4, then immediately blocks again on order-5.</>}>
          <Rows title="tray (capacity 3)" head={["slot 1", "slot 2", "slot 3", "web", "clerk"]} rows={[["order-2", "order-3", "order-4", "WAITING on notFull", "processing order-1"]]} hl={[1]} />
        </Step>
        <Step line="23-25" caption={<><b>t = 500 … 1100 ms</b>: every 200 ms the clerk takes one order. web puts order-5 at 500 ms and finishes; the clerk drains the rest. If the tray ever became empty, the clerk would block on <code>notEmpty</code> the same way.</>}>
          <Rows title="tray (capacity 3)" head={["slot 1", "slot 2", "slot 3", "web", "clerk"]} rows={[["—", "—", "—", "done", "took order-5, done"]]} />
        </Step>
      </Stepper>
      <Callout kind="analogy" title="Analogy: the kitchen pass">
        <p>
          A restaurant pass (the shelf between cooks and waiters) has room for three plates. Cooks stop cooking when it's full; waiters
          stand still when it's empty. Nobody shouts "is it free yet?" every second: they wait to be told.
        </p>
      </Callout>

      <h2>Three ways by hand, then the library</h2>
      <p>
        All four trays below implement the same tiny interface. The runner starts 2 producers (web and app, 10,000 orders each) and 2
        clerks, then checks that every order was consumed exactly once and that the tray never held more than 3.
      </p>
      <Code id="tray" file="Tray.java" code={TRAY} output={TRAY_OUT}
        note="Real run on JDK 26. All four are correct: 20,000 distinct orders, never more than 3 in the tray. Timings are close and vary by about 10 ms between runs." />

      <h3>Way 1: synchronized + wait/notifyAll</h3>
      <p>
        One monitor guards the deque (<code>SyncTray</code>, lines 13–23). Producers wait while full, consumers while empty, each in a{" "}
        <code>while</code>. The catch: there is <strong>only one wait set</strong>, shared by both kinds of thread. That's why it calls{" "}
        <code>notifyAll()</code>, not <code>notify()</code>.
      </p>
      <p>
        To see it happen, here is <code>SyncTray</code> shrunk to capacity 1, with <code>notify()</code>, 2 producers and 2 clerks. Each
        thread writes a log line <em>while holding the monitor</em>, so the log order is the real order. It froze after two operations,
        identically on three runs:
      </p>
      <Stepper
        code="hang"
        after={
          <Code id="hang" file="NotifyHang.java" code={NOTIFYHANG} hl="13,16,22,25" output={NOTIFYHANG_OUT}
            note="Real runs on JDK 26. Which waiter notify() wakes is up to the JVM (HotSpot happened to pick the longest-waiting one); the spec only promises 'one of them'." />
        }
      >
        <Step line={22} caption={<><b>clerk-1</b> and then <b>clerk-2</b> find the tray empty and wait.</>}>
          <Rows head={["tray (capacity 1)", "wait set (asleep)", "awake"]} rows={[["empty", "clerk-1, clerk-2", "web, app"]]} />
        </Step>
        <Step line="14-16" caption={<><b>web</b> puts order-1 and calls <code>notify()</code>, which wakes one waiter: clerk-1.</>}>
          <Rows head={["tray (capacity 1)", "wait set (asleep)", "awake"]} rows={[["order-1", "clerk-2", "web, app, clerk-1 (woken)"]]} />
        </Step>
        <Step line={13} caption={<>Before clerk-1 gets the monitor, <b>web</b> loops and finds the tray full, so it waits; <b>app</b> finds it full and waits too.</>}>
          <Rows head={["tray (capacity 1)", "wait set (asleep)", "awake"]} rows={[["order-1", "clerk-2, web, app", "clerk-1"]]} />
        </Step>
        <Step line="23-25" caption={<><b>clerk-1</b> takes order-1 and calls <code>notify()</code>. It wakes clerk-2, the other consumer, instead of web or app, the only threads that could make progress.</>}>
          <Rows head={["tray (capacity 1)", "wait set (asleep)", "awake"]} rows={[["empty", "web, app", "clerk-1, clerk-2 (woken)"]]} hl={[1]} />
        </Step>
        <Step line={22} caption={<>clerk-1 loops, finds the tray empty and waits; clerk-2 finds it empty and waits. All four threads are in the wait set and nobody is left to call <code>notify()</code>: the program hangs forever with zero CPU.</>}>
          <Rows head={["tray (capacity 1)", "wait set (asleep)", "awake"]} rows={[["empty", "web, app, clerk-1, clerk-2", "nobody"]]} hl={[1]} />
        </Step>
      </Stepper>
      <p>
        With <code>notifyAll()</code> in step 4, web and app would have woken too, re-checked their <code>while</code> and one of them would
        have put the next order.
      </p>

      <h3>Way 2: ReentrantLock + two Conditions</h3>
      <p>
        <code>LockTray</code> (lines 28–43) creates two condition variables on one lock: <code>notFull</code> for producers and{" "}
        <code>notEmpty</code> for consumers. A producer that adds an order signals only <code>notEmpty</code>, so it can only wake a
        consumer. Now <code>signal()</code> (wake one) is safe and cheaper than waking everyone. This is exactly the pthread version from{" "}
        <a href="#/os/cv-semaphores">OS-5</a>: one <code>pthread_mutex_t</code>, two <code>pthread_cond_t</code>.
      </p>

      <h3>Way 3: three semaphores</h3>
      <p>
        A <strong>semaphore</strong> is a counter with two operations: <code>acquire</code> (wait until the count is above 0, then
        subtract 1) and <code>release</code> (add 1, waking a waiter). <code>SemTray</code> (lines 46–61) counts with them instead of
        checking the deque: <code>empty</code> = free slots (starts at 3), <code>full</code> = filled slots (starts at 0), and{" "}
        <code>mutex</code> = a binary semaphore that guards the deque itself.
      </p>
      <Flow
        caption={<>One order's journey through <code>SemTray</code>: web puts order-7, clerk-1 takes it.</>}
        chart={`flowchart LR
  P1["web: empty.acquire()<br/>free slots 1 → 0"] --> P2["mutex.acquire()<br/>addLast(order-7)<br/>mutex.release()"]
  P2 --> P3["full.release()<br/>filled 2 → 3"]
  P3 --> C1["clerk-1: full.acquire()<br/>filled 3 → 2"]
  C1 --> C2["mutex.acquire()<br/>removeFirst()<br/>mutex.release()"]
  C2 --> C3["empty.release()<br/>free slots 0 → 1"]`}
      />
      <Callout kind="trap" title="Trap: acquire the counting semaphore before the mutex">
        <p>
          Swap the order in <code>put</code> to <code>mutex.acquire(); empty.acquire();</code> and the tray can deadlock: a producer
          holds the mutex while sleeping on a full tray, and the clerk who would free a slot can never get the mutex to take one.
          Rule: wait for the <em>resource</em> first, then lock the <em>data structure</em> only for the moment you touch it.
        </p>
      </Callout>

      <h3>Way 4: ArrayBlockingQueue</h3>
      <p>
        <code>QueueTray</code> (lines 64–69) is three lines because <code>ArrayBlockingQueue</code> <em>is</em> Way 2 internally: one{" "}
        <code>ReentrantLock</code>, two conditions called <code>notEmpty</code> and <code>notFull</code>, and{" "}
        <code>while</code> loops around <code>await()</code>. In real code, always use the library: <code>put</code>/<code>take</code>{" "}
        block, <code>offer</code>/<code>poll</code> return immediately (or after a timeout), and it is tested far better than yours.
      </p>
      <Deep title="The other BlockingQueue types">
      <Table
        head={["Queue", "Bounded?", "Inside", "Use it for"]}
        rows={[
          [<code>ArrayBlockingQueue</code>, "✓ fixed array", "one lock, two conditions", "back-pressure between stages, thread pools"],
          [<code>LinkedBlockingQueue</code>, "optional (default Integer.MAX_VALUE)", "two locks (put and take)", "higher throughput; set a capacity!"],
          [<code>SynchronousQueue</code>, "capacity 0", "direct hand-off", "newCachedThreadPool"],
          [<code>PriorityBlockingQueue</code>, "✗ unbounded", "one lock, heap", "jobs by priority"],
          [<code>ConcurrentLinkedQueue</code>, "✗ unbounded", "lock-free CAS", "non-blocking queues; never waits"],
        ]}
      />
      </Deep>

      <h2>Thread pools: Executors and a scheduler of our own</h2>
      <p>
        Creating a thread per order is expensive (a <code>pthread_create</code>, a 1–2 MB stack reservation: 1 MB on Linux x86-64, 2 MB on this Mac) and unbounded: at the Friday
        peak you'd hit the OS thread limit. A <strong>thread pool</strong> keeps a fixed set of worker threads alive and feeds them tasks
        from a queue. It is producer-consumer again: <code>submit()</code> is the producer, the workers are the consumers. Our own version
        with 2 clerks and a queue of 2:
      </p>
      <Code id="pool" file="MiniPool.java" code={MINIPOOL} hl="11,16,19,28-30" output={MINIPOOL_OUT}
        note="Real run. Tickets 1 and 2 go straight to the two clerks, 3 and 4 wait in the queue, 5 and 6 arrive while both clerks are busy and the queue is full, so they are rejected. Which clerk prints which ticket changes from run to run." />
      <p>
        Three details make it production-shaped: the queue is <strong>bounded</strong> (line 11), so a flood of submissions can't eat
        the heap; <code>submit</code> uses <code>offer</code> (line 30), so the <strong>rejection policy</strong> is "refuse and tell
        the caller"; and a task that throws doesn't kill its worker (line 19). The JDK's <code>ThreadPoolExecutor</code> does the same
        and lets you pick what happens on rejection:
      </p>
      <Code id="exec" file="Executors1.java" code={EXECUTORS1} hl="6-10" output={EXECUTORS1_OUT}
        note="One sample run; the line order changes between runs. With CallerRunsPolicy, ticket-5 ran on main itself, which slows the submitter down: natural back-pressure. In six runs ticket-5 always ran on main, but which pool thread ran tickets 3, 4 and 6, and the order of the lines, changed. On a slower machine ticket-6 could also find the pool full and run on main." />
      <Flow
        caption={<>What <code>ThreadPoolExecutor.execute(ticket-n)</code> decides, with core = 2, max = 2 and a queue of 2. Tickets 1–2 take the first branch, 3–4 the second, 5–6 the last.</>}
        chart={`flowchart TD
  T["execute(ticket-n)"] --> A{"fewer than core (2)<br/>threads running?"}
  A -- "yes · tickets 1, 2" --> N["start a new worker<br/>with this task"]
  A -- "no" --> Q{"queue.offer() ok?<br/>(room in the 2 slots)"}
  Q -- "yes · tickets 3, 4" --> W["task waits in the queue"]
  Q -- "no" --> M{"fewer than max (2)<br/>threads?"}
  M -- "yes" --> N2["start an extra worker"]
  M -- "no · tickets 5, 6" --> R["rejection policy:<br/>Abort, CallerRuns, Discard, DiscardOldest"]`}
      />
      <Callout kind="warn" title="The Executors factory methods hide unbounded things">
        <p>
          <code>Executors.newFixedThreadPool(n)</code> uses a <code>LinkedBlockingQueue</code> with no capacity: if tasks arrive faster
          than they finish, the queue grows until <code>OutOfMemoryError</code>. <code>newCachedThreadPool()</code> has no thread limit
          at all. In services, build a <code>ThreadPoolExecutor</code> with a bounded queue and a rejection policy, and size it: about
          the number of cores for CPU-bound work; more for I/O-bound work (cores × (1 + wait time / compute time)). Always{" "}
          <code>shutdown()</code> a pool, or its non-daemon threads keep the JVM alive.
        </p>
      </Callout>
      <Callout kind="modern" title="Virtual threads change the pooling advice">
        <p>
          Don't pool virtual threads: they are cheap to create, so use <code>Executors.newVirtualThreadPerTaskExecutor()</code> (one new
          virtual thread per task) and limit concurrency to a scarce resource with a <code>Semaphore</code> (for example, at most 20
          tasks inside the database at once). Pools remain right for CPU-bound work and for platform threads.
        </p>
      </Callout>

      <h2>ConcurrentHashMap: safe map, unsafe compound actions</h2>
      <p>
        Four clerk threads count bookings per show in a map. A plain <code>HashMap</code> is not thread-safe at all: concurrent puts can
        lose entries and, during a resize, corrupt its internal table. <code>ConcurrentHashMap</code> (CHM) makes each single operation
        safe: reads take no lock, an insert into an empty bucket is one CAS, and an update locks only that one bucket. But "get, then
        put" is still two operations:
      </p>
      <Code id="chm" file="ShowCounts.java" code={SHOWCOUNTS} hl="12-13" output={SHOWCOUNTS_OUT}
        note="Real run. The CHM with get+put lost 54,413 of 120,000 bookings: each call was safe, the pair wasn't. merge() does the read-modify-write atomically inside the bucket's lock." />
      <Points>
        <li>
          Atomic compound methods: <code>merge</code>, <code>compute</code>, <code>computeIfAbsent</code>, <code>putIfAbsent</code>,{" "}
          <code>replace(key, old, new)</code>. Keep the function you pass short; it runs while the bucket is locked.
        </li>
        <li>
          <code>size()</code> is an estimate under concurrent updates (it sums LongAdder-style counter cells). Iterators never throw{" "}
          <code>ConcurrentModificationException</code>; they may or may not show updates made during the iteration.
        </li>
        <li>
          CHM forbids <code>null</code> keys and values, because <code>get()</code> returning null must mean "absent" without a second,
          racy <code>containsKey</code>.
        </li>
      </Points>

      <h2>Deadlock: ravi and meera move tickets</h2>
      <p>
        A <strong>deadlock</strong> is a set of threads each waiting for a lock that another thread in the set holds, so none can ever
        continue. It is OS-5's <code>transfer.c</code> bug (<a href="#/os/deadlock">Deadlock</a>: T1 moved money A → B while T2
        moved B → A), now in Java with tickets instead of money: ravi moves 2 tickets from A to B (locks A, then B); meera moves 3
        from B to A (locks B, then A).
      </p>
      <Stepper code="dl" after={<Code id="dl" file="Transfer.java" code={TRANSFER} hl="9,11" />}>
        <Step line={9} caption={<><b>ravi</b> enters <code>synchronized (from)</code> with from = A. He holds A.</>}>
          <Rows head={["thread", "holds", "wants", "state"]} rows={[["ravi", "A", "—", "RUNNABLE (sleeping 100 ms)"], ["meera", "—", "—", "starting"]]} />
        </Step>
        <Step line={9} caption={<><b>meera</b> enters <code>synchronized (from)</code> with from = B. She holds B.</>}>
          <Rows head={["thread", "holds", "wants", "state"]} rows={[["ravi", "A", "—", "sleeping"], ["meera", "B", "—", "sleeping"]]} />
        </Step>
        <Step line={11} caption={<>ravi wakes and asks for <b>B</b>. meera holds it, so ravi blocks.</>}>
          <Rows head={["thread", "holds", "wants", "state"]} rows={[["ravi", "A", "B", "BLOCKED"], ["meera", "B", "—", "sleeping"]]} hl={[1]} />
        </Step>
        <Step line={11} caption={<>meera wakes and asks for <b>A</b>. ravi holds it. Each waits for the other forever: a cycle. CPU use drops to zero and <code>done</code> is never printed.</>}>
          <Rows head={["thread", "holds", "wants", "state"]} rows={[["ravi", "A", "B", "BLOCKED"], ["meera", "B", "A", "BLOCKED"]]} hl={[1, 2]} />
        </Step>
      </Stepper>
      <Flow
        caption={<>The wait-for graph. A deadlock is a cycle in this graph: ravi → counter B → meera → counter A → ravi.</>}
        chart={`flowchart LR
  R["ravi"] -- "waits for" --> B["counter B"]
  B -- "held by" --> M["meera"]
  M -- "waits for" --> A["counter A"]
  A -- "held by" --> R`}
      />
      <p>
        All four Coffman conditions hold here (mutual exclusion, hold and wait, no preemption, circular wait); the theory, with prevention,
        avoidance and detection, is in <a href="#/os/deadlock">OS-5's deadlock lesson</a>. Breaking any one condition is enough.
      </p>

      <h3>Finding it: jstack</h3>
      <p>
        A hung JVM with near-zero CPU smells like deadlock. <code>jstack &lt;pid&gt;</code> prints every thread's stack and state, and
        HotSpot runs a cycle detector on monitors and <code>ReentrantLock</code>s for you.
      </p>
      <Code id="js-run" file="Terminal" code={JSTACK_RUN} />
      <p>
        The part that matters is near the end of the dump, in one block: <em>Found one Java-level deadlock</em>, then each thread
        with the lock it holds ("locked") and the lock it waits for ("waiting to lock"). The full dump is long; open it below.
      </p>
      <Deep title="The real jstack dump">
      <Code id="js" file="jstack output" code={JSTACK_OUT}
        note="Real jstack output from JDK 26 on this program (abridged at '...'; tabs shown as spaces). Each thread has 'locked' one Counter and is 'waiting to lock' the other. HotSpot reports the blocked frame as Transfer.java:12, the first line inside synchronized (to): the thread is stuck entering that block." />
      </Deep>
      <Points>
        <li>
          <code>BLOCKED (on object monitor)</code> = waiting to enter <code>synchronized</code>. <code>WAITING (parking)</code> = waiting
          on a <code>ReentrantLock</code> or <code>Condition</code>. <code>TIMED_WAITING</code> = sleep or a timed wait.
        </li>
        <li>
          Take two or three dumps a few seconds apart: a thread stuck on the same line in every dump is your suspect.
        </li>
        <li>
          In code: <code>ManagementFactory.getThreadMXBean().findDeadlockedThreads()</code> returns the same cycle, which some services
          expose as a health check.
        </li>
      </Points>

      <h3>Fixing it two ways</h3>
      <Code id="fix" file="TransferFixed.java" code={FIXED} hl="14-16,26,29,36" output={FIXED_OUT}
        note="One sample run. Both versions always finish with the 20 tickets conserved. Who times out varies: in six runs, ravi alone timed out in 4, meera alone in 1, and in 1 run both did (meera twice). Here ravi's second tryLock timed out, he released A, backed off, and succeeded on the retry." />
      <Compare>
        <Side kind="good" title="Fix 1: global lock ordering">
          <p>
            Always lock the counter with the smaller <code>id</code> first (lines 14–16). Both ravi and meera now lock A then B, so a cycle
            can't form: this breaks <em>circular wait</em>. Zero runtime cost; needs a total order on locks (an id, an account number).
          </p>
        </Side>
        <Side kind="good" title="Fix 2: tryLock with a timeout">
          <p>
            If the second lock doesn't come within 50 ms, release the first and retry after a random pause (lines 26–36). The thread
            gives up a lock it holds, so this breaks <em>no preemption</em>, as in OS-5's Coffman table (some books file it under
            hold and wait: either way, nobody waits forever while holding). Works when you can't order locks, but needs{" "}
            <code>ReentrantLock</code> and retry logic.
          </p>
        </Side>
      </Compare>
      <Callout kind="trap" title="Trap: livelock">
        <p>
          Remove the random back-off and both threads can time out, release, and retry in perfect step forever: they are running, not
          blocked, but making no progress. That is a <strong>livelock</strong>. Random (jittered) back-off breaks the symmetry, just like
          Ethernet collision back-off. The third liveness failure is <strong>starvation</strong>: one thread never gets a lock because
          others keep winning (an unfair lock under heavy contention).
        </p>
      </Callout>

      <h2>Predict the output</h2>
      <Trap n={1} title="Two producers, two consumers, notify()" tag="wait/notify" q="In SyncTray, replace both notifyAll() calls with notify(). Run 2 producers and 2 consumers for a long time. What can happen?">
        <p>
          It can hang with every thread in the wait set. There is one wait set for both kinds of thread, so a consumer's{" "}
          <code>notify()</code> can wake the other consumer instead of a producer (or vice versa). Use <code>notifyAll()</code> with one
          wait set, or two <code>Condition</code>s with <code>signal()</code>.
        </p>
      </Trap>
      <Trap n={2} title="CHM saves us?" tag="ConcurrentHashMap" q="Four threads run m.put(s, m.getOrDefault(s, 0) + 1) 30,000 times each on a ConcurrentHashMap. Is the total 120000?">
        <p>
          No: our run gave 65,587. Each call is thread-safe; the get-then-put pair is not atomic, so two threads read the same count and
          both write count + 1. Use <code>m.merge(s, 1, Integer::sum)</code>.
        </p>
      </Trap>
      <Trap n={3} title="newFixedThreadPool under a flood" tag="executors" q="A service submits 10,000 tasks per second to Executors.newFixedThreadPool(8); each task takes 10 ms. What happens after a few minutes?">
        <p>
          8 threads × 100 tasks/s = 800 tasks/s finish, 10,000 arrive. The unbounded <code>LinkedBlockingQueue</code> grows by about 9,200
          tasks every second until the heap runs out (<code>OutOfMemoryError</code>), and latency for queued tasks climbs to minutes long
          before that. A bounded queue plus a rejection policy fails fast instead.
        </p>
      </Trap>
      <Trap n={4} title="Lock order by name" tag="deadlock" q="ravi locks counters in alphabetical order of their name, meera locks them in order of id. Safe?">
        <p>
          No. Lock ordering works only if <em>every</em> thread uses the <em>same</em> global order. Two different orders can still form a
          cycle. Pick one rule (one id field) for the whole codebase.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Implement a bounded blocking queue (producer-consumer). Which primitives do you need?">
        <Four
          d={<>A fixed-capacity buffer where <code>put</code> blocks while full and <code>take</code> blocks while empty, safe for many producers and consumers.</>}
          m={<>One lock for the buffer and two conditions: <code>notFull</code> (producers wait) and <code>notEmpty</code> (consumers wait), each wait inside a <code>while</code>; signal the other side after each change. Or three semaphores: empty = capacity, full = 0, mutex = 1, acquiring the counting one before the mutex.</>}
          t={<>synchronized + notifyAll is shortest but wakes everyone; ReentrantLock + 2 Conditions wakes only the right side; semaphores are elegant but easy to deadlock by ordering. In production, <code>ArrayBlockingQueue</code>.</>}
          r={<><code>ThreadPoolExecutor</code>'s work queue, Kafka producer's bounded buffer (<code>buffer.memory</code>, blocks when full), and Logback's <code>AsyncAppender</code> are all bounded buffers.</>}
        />
      </QA>
      <QA level="basic" q="What are the four conditions for deadlock, and how do you prevent it in Java?">
        <Four
          d={<>Mutual exclusion, hold and wait, no preemption, circular wait (Coffman). All four must hold.</>}
          m={<>Prevent by breaking one: impose a global lock order (circular wait); acquire all locks at once (hold and wait); use <code>tryLock</code> with a timeout and release what you hold on failure (no preemption); use lock-free structures (mutual exclusion). Avoidance (Banker's) and detection + recovery are the other two strategies.</>}
          t={<>Ordering is free at runtime but needs discipline across the codebase; tryLock needs retries and jittered back-off and can livelock; detection only tells you after the fact.</>}
          r={<>Our ravi/meera transfer deadlocked on every run; locking the lower id first fixed it. Databases do detection instead: Postgres checks for a lock cycle after <code>deadlock_timeout</code> (1 s) and aborts one transaction.</>}
        />
      </QA>
      <QA level="mid" q="A production JVM is stuck. How do you find out whether it's a deadlock?">
        <Four
          d={<>A deadlock shows up as threads in BLOCKED or WAITING that never change, with near-zero CPU.</>}
          m={<>Run <code>jstack &lt;pid&gt;</code> or <code>jcmd &lt;pid&gt; Thread.print</code> two or three times, seconds apart. HotSpot prints "Found one Java-level deadlock" with each thread's held and wanted lock. Compare dumps for threads stuck on the same line. In code, <code>ThreadMXBean.findDeadlockedThreads()</code>.</>}
          t={<>Thread dumps are cheap and safe in production (a brief safepoint pause); the detector finds monitor and <code>ReentrantLock</code> cycles but not every hang (a thread waiting on a socket or a lost notify is not a "deadlock").</>}
          r={<>Our dump named both threads, both <code>Transfer$Counter</code> objects and line 12. On Kubernetes: <code>kubectl exec</code> into the pod and run <code>jcmd 1 Thread.print</code>.</>}
        />
      </QA>
      <QA level="mid" q="How do you size a thread pool, and what goes wrong with Executors.newFixedThreadPool?">
        <Four
          d={<>Pool size = how many tasks run at once; queue size = how many may wait.</>}
          m={<>CPU-bound: about the number of cores (more just adds context switches). I/O-bound: cores × (1 + wait/compute), then measure. Bound the queue and choose a rejection policy (Abort, CallerRuns for back-pressure, Discard).</>}
          t={<>Big pools waste memory and switch a lot; small pools leave cores idle. newFixedThreadPool's queue is unbounded, so overload turns into rising latency and finally OOM instead of a fast error.</>}
          r={<>Tomcat's default connector pool is 200 threads; HikariCP's advice for DB pools is far smaller (connections ≈ cores × 2 + disk spindles), because the database is the real bottleneck.</>}
        />
      </QA>
      <QA level="mid" q="How does ConcurrentHashMap achieve thread safety, and what is still your job?">
        <Four
          d={<>A hash map where each single operation is atomic and reads never block.</>}
          m={<>Since Java 8: an array of bins; inserting into an empty bin is one CAS; updating a non-empty bin locks only that bin's first node (synchronized); reads use volatile reads, no lock; long bins turn into red-black trees; size is kept in striped counter cells. (Java 7 used 16 lock "segments".)</>}
          t={<>Far more concurrent than <code>Collections.synchronizedMap</code> (one lock), but compound actions are not atomic unless you use <code>merge/compute/putIfAbsent</code>, and <code>size()</code> is approximate under updates.</>}
          r={<>Our booking counts: get+put on CHM lost 45% of updates (54,413 of 120,000); <code>merge</code> was exact. Caffeine and Spring's caches are built on CHM's <code>compute</code> methods.</>}
        />
      </QA>
      <QA level="adv" q="Deadlock vs livelock vs starvation, with a Java example of each.">
        <Four
          d={<>Deadlock: threads blocked forever in a cycle. Livelock: threads keep running and reacting to each other but make no progress. Starvation: one thread never gets the resource while others do.</>}
          m={<>Deadlock: ravi holds A wants B, meera holds B wants A. Livelock: both use tryLock, both time out, release, and retry in lockstep. Starvation: a non-fair <code>ReentrantLock</code> under heavy contention lets newly arriving threads barge ahead of a waiting one.</>}
          t={<>Fixes: lock ordering or tryLock (deadlock); random back-off (livelock); fair locks or bounded waiting, at a throughput cost (starvation).</>}
          r={<>Our TransferFixed uses a 10–100 ms random back-off for exactly this reason; network protocols use the same jitter idea (Ethernet, exponential back-off with jitter in AWS SDK retries).</>}
        />
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Write it: send the clerks home with a poison pill"
        hint={<>Put one special order, <code>"STOP"</code>, on the queue for each clerk. A clerk that takes it leaves its loop.</>}
        solution={<Code id="ex-pill" file="PoisonPill.java" code={EX_PILL} output={EX_PILL_OUT}
          note="One real run on JDK 26. Which clerk prints which order changes between runs; every order is printed once and both clerks go home." />}
      >
        <p>
          Use an <code>ArrayBlockingQueue&lt;String&gt;</code> of capacity 3 and two clerk threads that loop on <code>take()</code>. main
          puts order-1 … order-6. Make both clerks stop cleanly once the tray is drained, without <code>interrupt()</code> and without a
          shared flag.
        </p>
      </Exercise>
      <Exercise
        title="Write it: three counters in a circle"
        hint={<>Three threads move A→B, B→C and C→A. With "lock from, then to" that is a cycle of three. Lock by id instead.</>}
        solution={<Code id="ex-three" file="ThreeCounters.java" code={EX_THREE} output={`A=12 B=9 C=9 total=30`}
          note="Real run, JDK 26: 10 + 3 − 1 = 12, 10 + 1 − 2 = 9, 10 + 2 − 3 = 9. Same on every run." />}
      >
        <p>
          Counters A, B, C (ids 1, 2, 3) start with 10 tickets each. Thread 1 moves 1 ticket A→B, thread 2 moves 2 B→C, thread 3 moves
          3 C→A, all at once, each with a 50 ms sleep while holding its first lock. Write it so it can never deadlock, and predict the
          final counts before you run it.
        </p>
      </Exercise>
      <Exercise
        title="On paper: trace a ThreadPoolExecutor"
        hint={<>Use the decision flowchart above: core threads first, then the queue, then extra threads up to max, then reject.</>}
        solution={
          <>
            <p>Tickets 1–2 start the 2 core threads. 3–4 go into the queue (now full). 5–6 start extra threads 3 and 4 (max = 4). 7–8 are rejected. A real run printed exactly that:</p>
            <Code id="ex-pooltrace" file="PoolTrace.java" code={EX_POOLTRACE} output={EX_POOLTRACE_OUT} />
          </>
        }
      >
        <p>
          <code>new ThreadPoolExecutor(2, 4, 1, SECONDS, new ArrayBlockingQueue&lt;&gt;(2), new AbortPolicy())</code>. You submit 8
          tickets in a row; each sleeps 500 ms. For each ticket, say: new core thread, queued, new extra thread, or rejected.
        </p>
      </Exercise>

      <Callout kind="do" title="Practice (about 4 hours)">
        <Points>
          <li>
            Oracle Java Concurrency tutorial: <em>Liveness</em> (Deadlock, Starvation and Livelock), <em>Guarded Blocks</em> (its
            producer-consumer "Drop" example), <em>Lock Objects</em> (its tryLock "bowing friends" example), <em>Executors</em> (Executor
            interfaces, thread pools, fork/join), <em>Concurrent Collections</em>, <em>Atomic Variables</em>.
          </li>
          <li>JSR-133 FAQ: re-read the volatile and final-field answers; then explain to yourself why <code>BlockingQueue</code> is a safe-publication channel.</li>
          <li>
            Producer-consumer 3 ways from a blank file, in 30 minutes: synchronized + wait/notifyAll, ReentrantLock + 2 Conditions,
            Semaphore. Then replace all three with <code>ArrayBlockingQueue</code>. Check with the runner above (20,000 distinct, max 3).
          </li>
          <li>
            Create the ravi/meera deadlock, find it with <code>jstack</code> (or <code>jcmd &lt;pid&gt; Thread.print</code>), and fix it
            both ways.
          </li>
          <li>
            Write the fixed-size pool with a bounded queue and a rejection policy without looking; add a <code>shutdownNow()</code> that
            interrupts the workers.
          </li>
        </Points>
      </Callout>

      <Recap
        items={[
          <>Producer-consumer = a bounded buffer with two waits: producers while full, consumers while empty. Always <code>while</code> around the wait.</>,
          <>One monitor means one wait set: use <code>notifyAll</code>. Two Conditions let you <code>signal</code> just the right side. Semaphores: counting one before the mutex.</>,
          <>In real code use <code>ArrayBlockingQueue</code>; it is Way 2 inside.</>,
          <>Thread pools: fixed threads + bounded queue + rejection policy. <code>newFixedThreadPool</code>'s queue is unbounded.</>,
          <>ConcurrentHashMap makes single calls atomic; use <code>merge/compute</code> for read-modify-write.</>,
          <>Deadlock needs all four Coffman conditions. Find it with <code>jstack</code>; fix with lock ordering or tryLock + random back-off.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can write producer-consumer three ways (synchronized + wait/notifyAll, ReentrantLock + 2 Conditions, Semaphore) from memory and explain why the semaphore order matters.</>,
          <>You created a deadlock, read the "Found one Java-level deadlock" section of a real <code>jstack</code> dump, and fixed it with lock ordering and with tryLock + timeout.</>,
          <>You wrote a fixed-size thread pool with a bounded queue and a rejection policy, and can trace which of 6 tasks run, queue or get rejected with 2 threads and a queue of 2.</>,
          <>You can explain why <code>get</code> + <code>put</code> on a ConcurrentHashMap loses updates and which method fixes it.</>,
          <>You can define deadlock, livelock and starvation with one Java example each.</>,
        ]}
      />
    </>
  );
}

/* ================================================================== */
/* Lesson 3: interview classics                                        */
/* ================================================================== */

const SHUTDOWN = `import java.util.concurrent.*;

public class Shutdown {
    // A clerk that answers interrupts properly.
    static void goodClerk() {
        String me = Thread.currentThread().getName();
        while (!Thread.currentThread().isInterrupted()) {   // check the flag each loop
            try {
                System.out.println(me + " prints a ticket");
                Thread.sleep(400);                          // blocking call: throws if interrupted
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();         // the throw CLEARED the flag: set it again
            }
        }
        System.out.println(me + " saw the interrupt, goes home");
    }

    // A clerk that swallows the interrupt: the flag is lost, so the loop never ends.
    static void badClerk() {
        String me = Thread.currentThread().getName();
        for (int i = 0; i < 6; i++) {                       // would loop forever with while(true)
            try { Thread.sleep(400); } catch (InterruptedException e) { /* swallowed */ }
        }
        System.out.println(me + " ignored the interrupt, stops only after all 6 loops");
    }

    static void run(String label, Runnable clerk) throws InterruptedException {
        System.out.println("== " + label);
        ExecutorService pool = Executors.newFixedThreadPool(1);
        pool.submit(clerk);
        Thread.sleep(1000);
        pool.shutdownNow();                                 // interrupts the running worker
        boolean done = pool.awaitTermination(1, TimeUnit.SECONDS);
        System.out.println("stopped within 1 s? " + done);
        pool.awaitTermination(5, TimeUnit.SECONDS);
    }

    public static void main(String[] args) throws InterruptedException {
        run("good clerk", Shutdown::goodClerk);
        run("bad clerk", Shutdown::badClerk);
    }
}`;

const SHUTDOWN_OUT = `== good clerk
pool-1-thread-1 prints a ticket
pool-1-thread-1 prints a ticket
pool-1-thread-1 prints a ticket
pool-1-thread-1 saw the interrupt, goes home
stopped within 1 s? true
== bad clerk
stopped within 1 s? false
pool-2-thread-1 ignored the interrupt, stops only after all 6 loops`;

const ODDEVEN = `public class OddEven {
    private int next = 1;                // the next number to print, shared
    private final int max = 10;

    // Each thread prints only numbers whose parity matches 'wantOdd'.
    synchronized void print(boolean wantOdd) throws InterruptedException {
        while (next <= max) {
            while (next <= max && (next % 2 == 1) != wantOdd) wait();   // not my turn: wait
            if (next > max) break;
            System.out.println(Thread.currentThread().getName() + ": " + next);
            next++;
            notifyAll();                                                 // hand the turn over
        }
    }

    public static void main(String[] args) throws InterruptedException {
        OddEven counter = new OddEven();
        Thread odd  = new Thread(() -> { try { counter.print(true);  } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }, "odd ");
        Thread even = new Thread(() -> { try { counter.print(false); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }, "even");
        even.start(); odd.start();
        odd.join(); even.join();
    }
}`;

const ODDEVEN_OUT = `odd : 1
even: 2
odd : 3
even: 4
odd : 5
even: 6
odd : 7
even: 8
odd : 9
even: 10`;

const WAITSLEEP = `public class WaitVsSleep {
    static final Object counter = new Object();
    static final long T0 = System.nanoTime();
    static long ms() { return (System.nanoTime() - T0) / 1_000_000 / 100 * 100; }   // rounded to 100 ms

    static void test(String label, boolean useWait) throws InterruptedException {
        Thread ravi = new Thread(() -> {
            synchronized (counter) {
                System.out.println("t=" + ms() + " ravi takes the counter, then " + label);
                try {
                    if (useWait) counter.wait(500);   // releases the lock while waiting
                    else         Thread.sleep(500);   // keeps the lock while sleeping
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                System.out.println("t=" + ms() + " ravi leaves the counter");
            }
        });
        Thread meera = new Thread(() -> {
            synchronized (counter) { System.out.println("t=" + ms() + " meera gets the counter"); }
        });
        ravi.start(); Thread.sleep(100); meera.start();
        ravi.join(); meera.join();
    }

    public static void main(String[] args) throws InterruptedException {
        test("sleep(500)", false);
        test("wait(500)", true);
    }
}`;

const WAITSLEEP_OUT = `t=0 ravi takes the counter, then sleep(500)
t=500 ravi leaves the counter
t=500 meera gets the counter
t=500 ravi takes the counter, then wait(500)
t=600 meera gets the counter
t=1000 ravi leaves the counter`;

const FUTURES = `import java.util.concurrent.*;

public class Futures {
    static void pause(int ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }

    public static void main(String[] args) throws Exception {
        // 1. Future: submit a task, get the result later.
        ExecutorService pool = Executors.newFixedThreadPool(2);
        Future<Integer> seats = pool.submit(() -> { pause(300); return 42; });     // a Callable returns a value
        System.out.println("submitted, done yet? " + seats.isDone());
        System.out.println("free seats = " + seats.get());                         // blocks until ready

        Future<Integer> slow = pool.submit(() -> { pause(2000); return 7; });
        try {
            slow.get(500, TimeUnit.MILLISECONDS);                                  // wait at most 500 ms
        } catch (TimeoutException e) {
            System.out.println("price service too slow: cancel -> " + slow.cancel(true));
        }
        pool.shutdown();

        // 2. CompletableFuture: describe the steps, let them run when the data is ready.
        CompletableFuture<Integer> free = CompletableFuture.supplyAsync(() -> { pause(300); return 42; });
        CompletableFuture<Integer> price = CompletableFuture.supplyAsync(() -> { pause(200); return 250; });
        CompletableFuture<String> quote = free
            .thenCombine(price, (f, p) -> f + " seats at Rs " + p)                // both done -> combine
            .thenApply(s -> "Quote: " + s);                                        // then transform
        System.out.println(quote.join());                                          // like get(), no checked exception

        CompletableFuture<Integer> broken = CompletableFuture
            .supplyAsync(() -> { if (true) throw new IllegalStateException("seat map down"); return 0; })
            .exceptionally(ex -> { System.out.println("fallback because: " + ex.getCause().getMessage()); return -1; });
        System.out.println("seats = " + broken.join());

        CompletableFuture.supplyAsync(() -> Thread.currentThread().getName())
            .thenAccept(name -> System.out.println("supplyAsync ran on " + name)).join();
    }
}`;

const FUTURES_OUT = `submitted, done yet? false
free seats = 42
price service too slow: cancel -> true
Quote: 42 seats at Rs 250
fallback because: seat map down
seats = -1
supplyAsync ran on ForkJoinPool.commonPool-worker-1`;

const LATCH = `import java.util.concurrent.*;

public class LatchBarrier {
    static void pause(int ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }

    public static void main(String[] args) throws Exception {
        // CountDownLatch: main waits until 3 counters have opened. One-shot.
        CountDownLatch opened = new CountDownLatch(3);
        for (int i = 1; i <= 3; i++) {
            int id = i;
            new Thread(() -> {
                pause(id * 100);
                System.out.println("counter-" + id + " open (count " + (opened.getCount() - 1) + " left)");
                opened.countDown();                       // -1, never blocks
            }).start();
        }
        opened.await();                                   // main blocks until the count is 0
        System.out.println("main: all counters open, doors open to the public");

        // CyclicBarrier: 3 clerks wait for EACH OTHER at the end of every shift. Reusable.
        CyclicBarrier shiftEnd = new CyclicBarrier(3, () -> System.out.println("  -- all 3 at the barrier: shift ends --"));
        Thread[] clerks = new Thread[3];
        for (int i = 1; i <= 3; i++) {
            int id = i;
            clerks[i - 1] = new Thread(() -> {
                try {
                    for (int shift = 1; shift <= 2; shift++) {
                        pause(id * 100);
                        System.out.println("clerk-" + id + " finished shift " + shift + ", waits");
                        shiftEnd.await();                 // blocks until all 3 arrive
                    }
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                  catch (BrokenBarrierException e) { System.out.println("barrier broken"); }
            });
            clerks[i - 1].start();
        }
        for (Thread t : clerks) t.join();
    }
}`;

const LATCH_OUT = `counter-1 open (count 2 left)
counter-2 open (count 1 left)
counter-3 open (count 0 left)
main: all counters open, doors open to the public
clerk-1 finished shift 1, waits
clerk-2 finished shift 1, waits
clerk-3 finished shift 1, waits
  -- all 3 at the barrier: shift ends --
clerk-1 finished shift 2, waits
clerk-2 finished shift 2, waits
clerk-3 finished shift 2, waits
  -- all 3 at the barrier: shift ends --`;

const TLOCAL = `import java.text.SimpleDateFormat;
import java.util.*;
import java.util.concurrent.*;

public class ThreadLocalLeak {
    // 1. One formatter PER THREAD: SimpleDateFormat is not thread-safe, so never share one.
    static final ThreadLocal<SimpleDateFormat> FMT =
        ThreadLocal.withInitial(() -> new SimpleDateFormat("dd-MM-yyyy"));

    // 2. "Who is booking?" stored per thread, like a request's logged-in user.
    static final ThreadLocal<String> USER = new ThreadLocal<>();

    public static void main(String[] args) throws Exception {
        Set<Integer> formatters = ConcurrentHashMap.newKeySet();
        try (ExecutorService pool = Executors.newFixedThreadPool(4)) {
            for (int i = 0; i < 100; i++)
                pool.submit(() -> formatters.add(System.identityHashCode(FMT.get())));
        }
        System.out.println("100 tasks on 4 threads used " + formatters.size() + " formatters");

        ExecutorService one = Executors.newSingleThreadExecutor();   // ONE pooled thread, reused
        one.submit(() -> { USER.set("ravi"); System.out.println("task 1 books as " + USER.get()); }).get();
        one.submit(() -> System.out.println("task 2 (meera, forgot to set) books as " + USER.get())).get();

        one.submit(() -> {
            USER.set("ravi");
            try { System.out.println("task 3 books as " + USER.get()); }
            finally { USER.remove(); }                                 // the fix: always clean up
        }).get();
        one.submit(() -> System.out.println("task 4 sees " + USER.get())).get();
        one.shutdown();
    }
}`;

const TLOCAL_OUT = `100 tasks on 4 threads used 4 formatters
task 1 books as ravi
task 2 (meera, forgot to set) books as ravi
task 3 books as ravi
task 4 sees null`;

const EX_RR = `public class RoundRobin {
    private int next = 1;                                // next number to print
    private static final int MAX = 9, N = 3;             // 3 threads: counter-0, counter-1, counter-2

    synchronized void print(int me) throws InterruptedException {
        while (true) {
            while (next <= MAX && (next - 1) % N != me) wait();   // not my turn
            if (next > MAX) { notifyAll(); return; }
            System.out.println("counter-" + me + ": " + next++);
            notifyAll();
        }
    }

    public static void main(String[] args) throws InterruptedException {
        RoundRobin rr = new RoundRobin();
        Thread[] ts = new Thread[N];
        for (int i = 0; i < N; i++) {
            int me = i;
            ts[i] = new Thread(() -> { try { rr.print(me); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } });
            ts[i].start();
        }
        for (Thread t : ts) t.join();
    }
}`;

const EX_RR_OUT = `counter-0: 1
counter-1: 2
counter-2: 3
counter-0: 4
counter-1: 5
counter-2: 6
counter-0: 7
counter-1: 8
counter-2: 9`;

const EX_GUN = `import java.util.concurrent.CountDownLatch;

public class StartGun {
    public static void main(String[] args) throws InterruptedException {
        CountDownLatch gun = new CountDownLatch(1);      // count 1: one "go" signal
        CountDownLatch finished = new CountDownLatch(3);
        for (int i = 1; i <= 3; i++) {
            int id = i;
            new Thread(() -> {
                try {
                    gun.await();                         // every clerk waits for the signal
                    System.out.println("clerk-" + id + " starts selling");
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                finally { finished.countDown(); }
            }).start();
        }
        Thread.sleep(200);
        System.out.println("manager: booking opens NOW");
        gun.countDown();                                 // releases all three at once
        finished.await();
        System.out.println("manager: all clerks started");
    }
}`;

const EX_GUN_OUT = `manager: booking opens NOW
clerk-3 starts selling
clerk-1 starts selling
clerk-2 starts selling
manager: all clerks started`;

const EX_QUOTE = `import java.util.concurrent.CompletableFuture;

public class Quote3 {
    static void pause(int ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }

    public static void main(String[] args) {
        long t0 = System.nanoTime();
        CompletableFuture<Integer> seats = CompletableFuture.supplyAsync(() -> { pause(300); return 42; });
        CompletableFuture<Integer> price = CompletableFuture.supplyAsync(() -> { pause(300); return 250; });
        CompletableFuture<Integer> discount = CompletableFuture.supplyAsync(() -> { pause(300); return 50; });
        String quote = seats
            .thenCombine(price, (s, p) -> s + " seats at Rs " + p)
            .thenCombine(discount, (s, d) -> s + " minus Rs " + d)
            .join();
        System.out.println(quote + "  (" + (System.nanoTime() - t0) / 100_000_000 * 100 + " ms)");
    }
}`;

const EX_QUOTE_OUT = `42 seats at Rs 250 minus Rs 50  (300 ms)`;


function ClassicsBody() {
  return (
    <>
      <Scenario
        title="Closing time and opening day at the cinema counter"
        cast={[
          ["clerk", "a pool thread that prints tickets in a loop until told to stop"],
          ["odd, even", "two threads that must print 1 to 10 strictly in turn"],
          ["ravi, meera", "two threads that share one counter (one lock)"],
          ["seats, price", "two slow lookups whose results are combined into a quote"],
          ["counter-1 … counter-3", "counters that must all open before the doors do"],
          ["USER", "a per-thread slot saying who is booking right now"],
        ]}
      >
        <p>
          The last two lessons built the counter. This one collects the small programs interviewers ask you to write on a whiteboard
          in Java rounds. Each one is a short, runnable program about the same cinema: stop a clerk cleanly at closing time, make
          two threads take turns, wait for a slow lookup, line threads up at a starting point, and keep per-thread data without a
          leak.
        </p>
      </Scenario>

      <h2>Interruption: asking a thread to stop</h2>
      <p>
        Java has no safe way to kill a thread from outside. (<code>Thread.stop()</code> was removed because it could kill a thread
        in the middle of an update and leave data half-changed.) Instead, one thread <em>asks</em> another to stop, and the other
        thread checks for the request at safe points.
      </p>
      <p>
        That request is the <strong>interrupt flag</strong>: one true/false value inside every thread.{" "}
        <code>t.interrupt()</code> sets it to true. <code>Thread.currentThread().isInterrupted()</code> reads it. Three rules follow:
      </p>
      <Points>
        <li>
          A thread that is <strong>running</strong> just gets the flag set. It must check the flag itself, for example in its loop
          condition.
        </li>
        <li>
          A thread that is <strong>blocked</strong> in <code>sleep</code>, <code>wait</code>, <code>join</code> or{" "}
          <code>BlockingQueue.take</code> wakes up at once with an <code>InterruptedException</code>, and the flag is{" "}
          <em>cleared</em> (set back to false) as it is thrown.
        </li>
        <li>
          So a <code>catch</code> must not swallow it. Either let it propagate (declare <code>throws InterruptedException</code>)
          or set the flag again with <code>Thread.currentThread().interrupt()</code> and finish up.
        </li>
      </Points>
      <p>
        An <code>ExecutorService</code> (a thread pool, from <a href="#/os/java-patterns">the last lesson</a>) has two ways to
        stop. <code>shutdown()</code> accepts no new tasks but lets running and queued tasks finish. <code>shutdownNow()</code> also
        calls <code>interrupt()</code> on every worker and returns the queued tasks it never started.{" "}
        <code>awaitTermination(1, SECONDS)</code> then waits up to one second and returns true if every worker has ended.
      </p>
      <p>Step through what happens to the good clerk's flag, then read the program and its run.</p>
      <Stepper code="shut" after={<Code id="shut" file="Shutdown.java" code={SHUTDOWN} hl="7,12,32" output={SHUTDOWN_OUT}
        note="Real run, JDK 26. The good clerk stopped within 1 s. The bad clerk swallowed the InterruptedException, so the flag was gone and it kept looping until its 6 loops (about 2.4 s) were done." />}>
        <Step line={7} caption={<><b>t = 0 to 1 s.</b> The good clerk checks the flag at the top of each loop: false, so it prints a ticket and sleeps 400 ms.</>}>
          <Rows head={["time", "flag", "clerk is", "main is"]} rows={[["0–1 s", "false", "printing, then in sleep(400)", "sleeping 1 s"]]} />
        </Step>
        <Step line={32} caption={<><b>t = 1 s.</b> main calls <code>shutdownNow()</code>, which calls <code>interrupt()</code> on the clerk. The clerk is inside <code>sleep</code>.</>}>
          <Rows head={["time", "flag", "clerk is", "main is"]} rows={[["1 s", "true", "inside sleep(400)", "shutdownNow()"]]} hl={[1]} />
        </Step>
        <Step line={11} caption={<><code>sleep</code> wakes early and throws <code>InterruptedException</code>. Throwing it clears the flag.</>}>
          <Rows head={["time", "flag", "clerk is", "main is"]} rows={[["1 s", "false (cleared)", "in the catch block", "awaitTermination"]]} hl={[1]} />
        </Step>
        <Step line={12} caption={<>The catch sets the flag again. The loop condition sees true and the clerk goes home. The bad clerk skips this line, so its loop sees false and keeps going.</>}>
          <Rows head={["time", "flag", "clerk is", "main is"]} rows={[["1 s", "true (restored)", "leaves the loop, ends", "awaitTermination → true"]]} />
        </Step>
      </Stepper>
      <Callout kind="trap" title="Trap: catch (InterruptedException e) {}">
        <p>
          The empty catch is the most common concurrency bug in code reviews. The pool asks the thread to stop, the thread forgets
          it was asked, and your service hangs at shutdown. If you really can't rethrow, restore the flag.
        </p>
      </Callout>

      <h2>Odd and even printing with two threads</h2>
      <p>
        The task: thread <code>odd</code> prints 1, 3, 5, 7, 9 and thread <code>even</code> prints 2, 4, 6, 8, 10, and together the
        output must be 1 to 10 in order. Two threads run in any order the scheduler likes, so they need a shared{" "}
        <strong>turn</strong>: here, the shared number <code>next</code>. If <code>next</code> is odd it is odd's turn.
      </p>
      <p>
        Each thread loops: while it isn't my turn, <code>wait()</code>; then print, add one, and <code>notifyAll()</code> to hand
        the turn over. It is the guarded block from <a href="#/os/java-threads">the threads lesson</a>, with the same{" "}
        <code>while</code> around the wait.
      </p>
      <Stepper code="oe" after={<Code id="oe" file="OddEven.java" code={ODDEVEN} output={ODDEVEN_OUT} note="Real run, JDK 26. Same output on every run, although even was started first: it simply waits until next is even." />}>
        <Step line={8} caption={<><b>even</b> starts first. <code>next</code> = 1 is odd, not its turn, so it waits (releasing the lock).</>}>
          <Rows head={["next", "odd", "even", "printed so far"]} rows={[[1, "starting", "WAITING", "—"]]} />
        </Step>
        <Step line="10-12" caption={<><b>odd</b> sees 1 is its turn, prints 1, sets <code>next</code> = 2 and calls <code>notifyAll()</code>.</>}>
          <Rows head={["next", "odd", "even", "printed so far"]} rows={[[2, "loops back", "woken", "1"]]} hl={[1]} />
        </Step>
        <Step line={8} caption={<>odd loops: 2 is even, not its turn, so it waits. even re-checks its <code>while</code>: 2 is even, its turn.</>}>
          <Rows head={["next", "odd", "even", "printed so far"]} rows={[[2, "WAITING", "running", "1"]]} />
        </Step>
        <Step line="10-12" caption={<>even prints 2, sets <code>next</code> = 3, and wakes odd. The two keep swapping until <code>next</code> = 11, when both loops end.</>}>
          <Rows head={["next", "odd", "even", "printed so far"]} rows={[[3, "woken", "loops back", "1 2"]]} hl={[1]} />
        </Step>
      </Stepper>
      <p>
        The extra <code>if (next &gt; max) break;</code> (line 9) matters at the end: after even prints 10, odd wakes, its{" "}
        <code>while</code> ends because <code>next</code> is 11, and it must not print 11.
      </p>

      <h2>wait() vs sleep()</h2>
      <p>
        Both pause the thread. The difference is the lock. <code>sleep</code> keeps every lock the thread holds;{" "}
        <code>wait</code> releases the lock of the object it is called on. In this program ravi takes the counter's lock and pauses
        500 ms, first with <code>sleep</code>, then with <code>wait</code>. meera tries to take the same lock 100 ms later.
      </p>
      <Code id="ws" file="WaitVsSleep.java" code={WAITSLEEP} hl="11-12" output={WAITSLEEP_OUT}
        note="Real run, JDK 26, times rounded down to 100 ms. With sleep, meera got the counter only when ravi left (t = 500). With wait, she got it at t = 600, 100 ms after ravi started waiting, while he was still inside his synchronized block." />
      <Rows
        title="Who holds the counter's lock (from the run)"
        head={["", "0–100 ms", "100–500 ms", "after 500 ms"]}
        rows={[
          ["ravi sleeps", "ravi", "ravi (meera BLOCKED)", "meera"],
          ["ravi waits", "ravi", "meera (ravi WAITING, lock released)", "ravi takes it back at the timeout"],
        ]}
        hl={[2]}
      />
      <Table
        head={["", "Thread.sleep(ms)", "obj.wait() / wait(ms)"]}
        rows={[
          ["Belongs to", <><code>Thread</code> (static)</>, <><code>Object</code> (any object)</>],
          ["Locks held", "keeps all of them", <>releases <code>obj</code>'s lock, takes it back before returning</>],
          ["Must hold the lock?", "no", <>yes, or <code>IllegalMonitorStateException</code></>],
          ["Woken by", "the time running out, or an interrupt", <><code>notify</code>/<code>notifyAll</code>, the timeout, an interrupt, or spuriously</>],
          ["Use it for", "a fixed pause (back-off, a demo)", <>waiting for a condition, always in a <code>while</code></>],
        ]}
      />

      <h2>Future and CompletableFuture</h2>
      <p>
        A <strong>Future</strong> is a receipt for a result that isn't ready yet. You <code>submit</code> a task that returns a
        value (a <code>Callable</code>) to a pool and get a <code>Future</code> back at once. Later, <code>get()</code> blocks until
        the value is ready, and <code>get(500, MILLISECONDS)</code> gives up with a <code>TimeoutException</code>.
      </p>
      <p>
        A <strong>CompletableFuture</strong> lets you describe what to do <em>when</em> the result arrives, without blocking in
        between. <code>supplyAsync</code> starts a task; <code>thenApply</code> transforms its result; <code>thenCombine</code>{" "}
        waits for two results and joins them; <code>exceptionally</code> supplies a fallback if a step threw;{" "}
        <code>join()</code> is like <code>get()</code> without the checked exceptions.
      </p>
      <Code id="fut" file="Futures.java" code={FUTURES} output={FUTURES_OUT}
        note="Real run, JDK 26. The seat and price lookups ran at the same time, so the quote took about 300 ms, not 500. The last line shows where supplyAsync runs when you give it no pool." />
      <Flow
        caption={<>The quote pipeline from the program. The two lookups run in parallel; the combine step runs when both are done.</>}
        chart={`flowchart LR
  S["supplyAsync: seats = 42<br/>(300 ms)"] --> C["thenCombine<br/>42 seats at Rs 250"]
  P["supplyAsync: price = 250<br/>(200 ms)"] --> C
  C --> A["thenApply<br/>Quote: ..."]
  A --> J["join() in main"]`}
      />
      <Callout kind="warn" title="supplyAsync without a pool uses the common pool">
        <p>
          <code>ForkJoinPool.commonPool</code> is one JVM-wide pool with about (cores − 1) threads, shared by every library that
          uses it. Blocking I/O inside it can starve everyone else. For tasks that wait on a network or database, pass your own
          pool: <code>supplyAsync(task, myPool)</code>.
        </p>
      </Callout>

      <h2>CountDownLatch vs CyclicBarrier</h2>
      <p>
        Both make threads wait until some number of things have happened. A <strong>CountDownLatch</strong> is a counter that only
        goes down. Some threads call <code>countDown()</code> (never blocks); other threads call <code>await()</code> and block until
        the count reaches 0. It can't be reset.
      </p>
      <p>
        A <strong>CyclicBarrier</strong> is a meeting point for a fixed group. Each of the N threads calls <code>await()</code> and
        blocks until all N have arrived; then all are released together, an optional action runs once, and the barrier resets for
        the next round.
      </p>
      <Code id="lb" file="LatchBarrier.java" code={LATCH} hl="14,17,30" output={LATCH_OUT}
        note="Real run, JDK 26. The sleeps (100, 200, 300 ms) fix the order here; without them the order of the 'open' and 'finished' lines would vary. The barrier was used twice, once per shift." />
      <Flow
        caption={<>Left: the latch. The counters count down; main is the one who waits. Right: the barrier. The clerks wait for each other, then it resets.</>}
        chart={`flowchart LR
  subgraph L["CountDownLatch(3)"]
    c1["counter-1 countDown"] --> Z["count 3 → 0"]
    c2["counter-2 countDown"] --> Z
    c3["counter-3 countDown"] --> Z
    Z --> M["main's await() returns"]
  end
  subgraph B["CyclicBarrier(3)"]
    k1["clerk-1 await"] --> G["all 3 arrived"]
    k2["clerk-2 await"] --> G
    k3["clerk-3 await"] --> G
    G --> R["all 3 released, barrier resets"]
  end`}
      />
      <Table
        head={["", "CountDownLatch", "CyclicBarrier"]}
        rows={[
          ["Who waits", <>any threads calling <code>await()</code>, often a different thread from those counting</>, "the N parties themselves wait for each other"],
          ["Who moves it", <><code>countDown()</code>, from any thread, any number of times</>, <>each party's own <code>await()</code></>],
          ["Reusable?", "no: once 0, stays 0", "yes: resets after each round"],
          ["Extra", "—", "an optional action run once per round; a thread that is interrupted or times out breaks the barrier for all"],
          ["Typical use", "wait for N services to start; a start signal (count 1)", "parallel steps in rounds (simulations, phases of a computation)"],
        ]}
      />

      <h2>ThreadLocal, and its leak in thread pools</h2>
      <p>
        A <strong>ThreadLocal</strong> is a variable where every thread sees its own separate value. Inside, each{" "}
        <code>Thread</code> object holds a small map from ThreadLocal to value; <code>get()</code> and <code>set()</code> use the
        current thread's map, so no lock is needed.
      </p>
      <p>
        Two common uses. First, giving each thread its own copy of an object that is not thread-safe, such as{" "}
        <code>SimpleDateFormat</code>. Second, carrying per-request data, such as the logged-in user, through many method calls
        without passing it as a parameter.
      </p>
      <p>
        The trap is the pool. A pool thread is reused for task after task, and its map lives as long as the thread. A value set by
        one task is still there when the next task runs on that thread, unless someone calls <code>remove()</code>.
      </p>
      <Code id="tl" file="ThreadLocalLeak.java" code={TLOCAL} hl="22,26-28" output={TLOCAL_OUT}
        note="Real run, JDK 26. 4 pool threads made 4 formatters (one per thread, not one per task). Task 2 is meera's booking but it saw ravi, left behind by task 1 on the same pooled thread. Task 3 cleaned up in finally, so task 4 saw null." />
      <Rows
        title="The single pool thread's ThreadLocal map, task by task"
        head={["task", "USER in the thread's map", "what the task sees"]}
        rows={[
          ["task 1", "set to ravi, never removed", "ravi"],
          ["task 2 (meera)", "still ravi", "ravi: wrong user"],
          ["task 3", "set to ravi, removed in finally", "ravi"],
          ["task 4", "empty", "null"],
        ]}
        hl={[2]}
      />
      <Callout kind="rule" title="Rule: set in try, remove in finally">
        <p>
          In a pool, every <code>set()</code> needs a <code>remove()</code> in a <code>finally</code>. Otherwise you leak data
          between requests (a security bug) and memory (big objects stay reachable as long as the thread lives; in an app server
          that redeploys, they can keep the old application's classes in memory).
        </p>
      </Callout>
      <Deep title="ThreadLocal with virtual threads, and ScopedValue">
        <p>
          A virtual thread is created per task and thrown away, so a value can't leak to the next task. But a million virtual threads
          each holding a big ThreadLocal object means a million objects. Java's newer <code>ScopedValue</code> (JEP 506, final in JDK
          25) binds a value for the duration of one call and its callees, then it disappears on its own: no <code>remove()</code> to
          forget.
        </p>
      </Deep>

      <h2>Predict the output</h2>
      <Trap n={1} title="Interrupted, then sleep" tag="interrupt" q={<>A thread calls <code>Thread.currentThread().interrupt()</code> on itself, then calls <code>Thread.sleep(1000)</code>. What happens?</>}>
        <p>
          <code>sleep</code> throws <code>InterruptedException</code> immediately, without sleeping, because the flag was already
          set. The flag is cleared as it throws. This is why restoring the flag works: the next blocking call stops at once.
        </p>
      </Trap>
      <Trap n={2} title="sleep inside synchronized" tag="wait vs sleep" q={<>ravi holds <code>synchronized (counter)</code> and calls <code>Thread.sleep(5000)</code>. meera calls a synchronized method on the same counter. How long does meera wait?</>}>
        <p>
          About 5 seconds, plus whatever ravi does after. <code>sleep</code> never releases locks. Our run showed meera getting the
          counter at exactly the moment ravi left.
        </p>
      </Trap>
      <Trap n={3} title="Reusing a CountDownLatch" tag="latch" q={<>A <code>CountDownLatch(2)</code> reaches 0. Later a thread calls <code>await()</code> on it again. Does it block?</>}>
        <p>
          No, it returns at once. A latch that reached 0 stays open forever. If you need the same wait every round, use a{" "}
          <code>CyclicBarrier</code> or create a new latch.
        </p>
      </Trap>

      <h2>Interview questions</h2>
      <QA level="basic" q="Difference between wait() and sleep()?">
        <Four
          d={<><code>sleep</code> pauses the current thread for a time. <code>wait</code> pauses until another thread notifies on the same object.</>}
          m={<><code>sleep</code> keeps all locks. <code>wait</code> must be called while holding the object's monitor, releases it while waiting, and re-acquires it before returning. Both throw <code>InterruptedException</code> if interrupted.</>}
          t={<><code>sleep</code> is for fixed pauses and is wasteful for waiting on a condition (you either wake too early or too late). <code>wait</code> reacts the moment the condition changes, but needs a <code>while</code> loop and the lock.</>}
          r={<>Our run: with <code>sleep(500)</code> meera waited 500 ms for the counter; with <code>wait(500)</code> she got it after 100 ms. <code>BlockingQueue.take</code> is a condition wait, not a sleep loop.</>}
        />
      </QA>
      <QA level="basic" q="How do you stop a thread in Java?">
        <Four
          d={<>You ask it to stop with <code>interrupt()</code> (or a volatile flag); the thread itself checks and ends. There is no safe forced stop.</>}
          m={<><code>interrupt()</code> sets the thread's flag; blocking calls throw <code>InterruptedException</code> and clear it. The thread's loop checks <code>isInterrupted()</code>, and every catch either rethrows or calls <code>Thread.currentThread().interrupt()</code>. For pools: <code>shutdownNow()</code> interrupts all workers, then <code>awaitTermination</code>.</>}
          t={<>Cooperative stopping is safe (the thread ends between updates) but only works if all the code it runs respects interrupts; one swallowed exception defeats it. A thread stuck in classic blocking socket I/O won't respond to an interrupt; you close the socket instead.</>}
          r={<>In our demo the good clerk stopped within 1 s; the clerk that swallowed the exception kept going for 2.4 s. Spring and Tomcat shut down their pools exactly this way.</>}
        />
      </QA>
      <QA level="mid" q="Future vs CompletableFuture?">
        <Four
          d={<>Both stand for a result that will arrive later. <code>Future</code> can only be checked or blocked on; <code>CompletableFuture</code> can also be chained and completed by hand.</>}
          m={<><code>Future.get()</code> blocks the caller. <code>CompletableFuture</code> registers callbacks: <code>thenApply</code>, <code>thenCompose</code>, <code>thenCombine</code>, <code>allOf</code>, <code>exceptionally</code>, run when the previous stage completes.</>}
          t={<>Chaining avoids parking a thread per pending call, but long chains are harder to debug, and stages run on the common pool unless you pass an executor.</>}
          r={<>Our quote combined two lookups in about 300 ms instead of 500. With virtual threads, plain blocking code with <code>Future.get()</code> is often simpler and just as cheap.</>}
        />
      </QA>
      <QA level="mid" q="CountDownLatch vs CyclicBarrier?">
        <Four
          d={<>A latch is a one-shot countdown that some threads wait on; a barrier is a reusable meeting point where N threads wait for each other.</>}
          m={<>Latch: <code>countDown()</code> from anyone, <code>await()</code> blocks until 0, never resets. Barrier: each of N threads calls <code>await()</code>; the N-th arrival releases everyone, runs the optional action, and resets.</>}
          t={<>The latch separates the counters from the waiters (good for "wait until 3 services are up"). The barrier fits rounds of parallel work but breaks for everyone if one party is interrupted or times out.</>}
          r={<>Tests often use a latch of 1 as a start signal so all threads begin at once. <code>Phaser</code> is the flexible version of both (parties can join and leave).</>}
        />
      </QA>
      <QA level="adv" q="What is ThreadLocal, and how can it leak in a thread pool?">
        <Four
          d={<>A variable with a separate value per thread, stored in each <code>Thread</code>'s own map.</>}
          m={<>Pool threads live for the whole application and run many tasks. A value <code>set()</code> by one task stays in the thread's map until <code>remove()</code>, so the next task on that thread can read it, and the object stays in memory.</>}
          t={<>No locking and no parameter passing, but hidden state: always <code>try {"{ set } finally { remove() }"}</code>. For virtual threads, prefer <code>ScopedValue</code>.</>}
          r={<>Our demo: meera's task saw ravi as the user. Spring Security's <code>SecurityContextHolder</code> and logging MDC are ThreadLocals, and frameworks clear them at the end of each request for this reason.</>}
        />
      </QA>

      <h2>Exercises</h2>
      <Exercise
        title="Write it: three threads, round-robin"
        hint={<>Same idea as odd/even. Thread <code>i</code> (0, 1 or 2) prints when <code>(next - 1) % 3 == i</code>. Remember the end condition, and wake the others when you leave.</>}
        solution={<Code id="ex-rr" file="RoundRobin.java" code={EX_RR} output={EX_RR_OUT} note="Real run, JDK 26. Same on every run." />}
      >
        <p>Three threads, counter-0, counter-1 and counter-2, print 1 to 9 so that counter-0 prints 1, 4, 7, counter-1 prints 2, 5, 8 and counter-2 prints 3, 6, 9, in order.</p>
      </Exercise>
      <Exercise
        title="Write it: a starting gun"
        hint={<>Two latches: one of count 1 that the clerks await and the manager counts down, and one of count 3 that the manager awaits.</>}
        solution={<Code id="ex-gun" file="StartGun.java" code={EX_GUN} output={EX_GUN_OUT} note="One real run on JDK 26. The order of the three clerk lines changes from run to run; they always come after 'booking opens NOW'." />}
      >
        <p>Start three clerk threads that must not sell anything until the manager says "booking opens NOW". Then the manager waits until all three have started and prints "all clerks started". Use only <code>CountDownLatch</code>.</p>
      </Exercise>
      <Exercise
        title="Write it: combine three lookups"
        hint={<>Chain two <code>thenCombine</code> calls. Measure with <code>System.nanoTime()</code>.</>}
        solution={<Code id="ex-quote" file="Quote3.java" code={EX_QUOTE} output={EX_QUOTE_OUT} note="Real run, JDK 26. Three 300 ms lookups in parallel took about 300 ms, not 900." />}
      >
        <p>Seats (42), price (250) and a discount (50) each take 300 ms to look up. Build "42 seats at Rs 250 minus Rs 50" with <code>CompletableFuture</code> so the whole quote takes about 300 ms, and print how long it took.</p>
      </Exercise>

      <Callout kind="do" title="Practice (about 2 hours)">
        <Points>
          <li>Oracle Java Concurrency tutorial: <em>Pausing Execution with Sleep</em>, <em>Interrupts</em>, <em>Joins</em>, and the <code>java.util.concurrent</code> Javadoc for <code>CountDownLatch</code>, <code>CyclicBarrier</code> and <code>CompletableFuture</code>.</li>
          <li>Write odd/even from a blank file in 10 minutes, then again with <code>ReentrantLock</code> and two <code>Condition</code>s, then with two <code>Semaphore</code>s.</li>
          <li>Go back to every program in the last two lessons and check each <code>catch (InterruptedException e)</code> restores the flag.</li>
        </Points>
      </Callout>

      <Recap
        items={[
          <>Stop a thread by asking: <code>interrupt()</code> sets a flag; blocking calls throw and clear it; restore it with <code>Thread.currentThread().interrupt()</code>. Pools: <code>shutdownNow()</code> + <code>awaitTermination</code>.</>,
          <>Turn-taking (odd/even) = a shared turn variable + <code>while (not my turn) wait()</code> + <code>notifyAll()</code>.</>,
          <><code>sleep</code> keeps locks; <code>wait</code> releases the monitor and needs it.</>,
          <><code>Future</code> = a receipt you block on; <code>CompletableFuture</code> = steps chained to run when results arrive; mind the common pool.</>,
          <>Latch: one-shot, others wait for the count. Barrier: reusable, the parties wait for each other.</>,
          <>ThreadLocal in a pool: always <code>remove()</code> in <code>finally</code>.</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You can explain what <code>interrupt()</code> does to a running thread and to a sleeping one, and why an empty catch breaks <code>shutdownNow()</code>.</>,
          <>You wrote odd/even printing with two threads from a blank file and it prints 1 to 10 in order every time.</>,
          <>You can give three differences between <code>wait</code> and <code>sleep</code>.</>,
          <>You can chain two <code>CompletableFuture</code>s with <code>thenCombine</code> and add an <code>exceptionally</code> fallback.</>,
          <>You can say when to pick <code>CountDownLatch</code> over <code>CyclicBarrier</code>, and show how a ThreadLocal leaks between pooled tasks.</>,
        ]}
      />
    </>
  );
}

export const OS_JAVA: CoreLesson[] = [
  {
    id: "java-threads",
    title: "Java threads, locks and the memory model",
    module: "OS-6 · Java concurrency",
    step: "OS-6",
    tier: 1,
    lede: "Map everything from pthreads onto Java: platform and virtual threads, monitors, wait/notify, ReentrantLock, volatile and happens-before, safe singletons and atomics, with a stop-flag loop that really hangs.",
    Body: ThreadsBody,
  },
  {
    id: "java-patterns",
    title: "Producer-consumer, thread pools and deadlocks in Java",
    module: "OS-6 · Java concurrency",
    step: "OS-6",
    tier: 1,
    lede: "Build a bounded buffer three ways and then with ArrayBlockingQueue, write a thread pool with a bounded queue and rejection, and create, find (with jstack) and fix a real deadlock.",
    Body: PatternsBody,
  },
  {
    id: "java-classics",
    title: "Java concurrency interview classics",
    module: "OS-6 · Java concurrency",
    step: "OS-6",
    tier: 1,
    lede: "Stop threads cleanly with interrupt() and shutdownNow(), print odd and even with two threads, wait vs sleep, Future and CompletableFuture, CountDownLatch vs CyclicBarrier, and the ThreadLocal leak in thread pools.",
    Body: ClassicsBody,
  },
];
