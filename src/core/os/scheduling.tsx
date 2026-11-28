import { Callout, Code, Compare, Deep, Exercise, Flow, Gantt, Points, QA, Recap, Rows, Scenario, Side, Step, Stepper, Table, Trap } from "../../oop/kit";
import { DoneWhen } from "../kit";
import type { CoreLesson } from "../types";

// OS-3, CPU scheduling. Every Gantt chart below was computed by a small
// Python simulator (unit-time steps; ties broken by arrival time, then name;
// in RR a process arriving when a quantum ends joins the queue before the
// preempted one) and checked by hand. The result tables are derived from the
// Gantt slots in code, so they always agree with the charts.

type Slot = { label: string; from: number; to: number };
type Job = { name: string; at: number; bt: number; pr?: number };

/** "P1:0-8 P2:8-12" -> slots */
const g = (s: string): Slot[] =>
  s.split(" ").map((t) => {
    const [label, r] = t.split(":");
    const [from, to] = r.split("-").map(Number);
    return { label, from, to };
  });

const fmt = (x: number) => String(Number(x.toFixed(2)));

function stats(slots: Slot[], jobs: Job[]) {
  const per = jobs.map((j) => {
    const mine = slots.filter((s) => s.label === j.name);
    const ct = Math.max(...mine.map((s) => s.to));
    const first = Math.min(...mine.map((s) => s.from));
    return { ...j, ct, tat: ct - j.at, wt: ct - j.at - j.bt, rt: first - j.at };
  });
  const avg = (k: "tat" | "wt" | "rt") => per.reduce((a, p) => a + p[k], 0) / per.length;
  const switches = slots.filter((s, i) => i > 0 && s.label !== slots[i - 1].label).length;
  return { per, tat: avg("tat"), wt: avg("wt"), rt: avg("rt"), switches };
}

/** Gantt + the completion / turnaround / waiting / response table for one algorithm. */
function Solved({ title, slots, jobs }: { title: string; slots: Slot[]; jobs: Job[] }) {
  const s = stats(slots, jobs);
  const sum = (k: "tat" | "wt" | "rt") => s.per.map((p) => p[k]).join(" + ");
  return (
    <>
      <Gantt title={title} slots={slots} />
      <Rows
        head={["process", "arrival", "burst", "completion", "turnaround = CT − AT", "waiting = TAT − BT", "response = first run − AT"]}
        rows={s.per.map((p) => [p.name, p.at, p.bt, p.ct, p.tat, p.wt, p.rt])}
        note={
          <>
            Average turnaround = ({sum("tat")}) / {jobs.length} = <b>{fmt(s.tat)}</b> · average waiting = ({sum("wt")}) / {jobs.length} ={" "}
            <b>{fmt(s.wt)}</b> · average response = <b>{fmt(s.rt)}</b>
          </>
        }
      />
    </>
  );
}

const JOBS: Job[] = [
  { name: "P1", at: 0, bt: 8, pr: 2 },
  { name: "P2", at: 1, bt: 4, pr: 4 },
  { name: "P3", at: 2, bt: 9, pr: 1 },
  { name: "P4", at: 3, bt: 5, pr: 3 },
];

const FCFS = g("P1:0-8 P2:8-12 P3:12-21 P4:21-26");
const SJF = g("P1:0-8 P2:8-12 P4:12-17 P3:17-26");
const SRTF = g("P1:0-1 P2:1-5 P4:5-10 P1:10-17 P3:17-26");
const RR4 = g("P1:0-4 P2:4-8 P3:8-12 P4:12-16 P1:16-20 P3:20-24 P4:24-25 P3:25-26");
const RR2 = g("P1:0-2 P2:2-4 P3:4-6 P1:6-8 P4:8-10 P2:10-12 P3:12-14 P1:14-16 P4:16-18 P3:18-20 P1:20-22 P4:22-23 P3:23-26");
const PRIO_NP = g("P1:0-8 P3:8-17 P4:17-22 P2:22-26");
const PRIO_P = g("P1:0-2 P3:2-11 P1:11-17 P4:17-22 P2:22-26");
const MLFQ = g("P1:0-2 P2:2-4 P3:4-6 P4:6-8 P1:8-12 P2:12-14 P3:14-18 P4:18-21 P1:21-23 P3:23-26");
const AGING = g("P1:0-8 P3:8-17 P2:17-21 P4:21-26");
const HRRN = g("P1:0-8 P2:8-12 P4:12-17 P3:17-26");
const MLQ = g("P1:0-1 P2:1-3 P4:3-5 P2:5-7 P4:7-10 P1:10-17 P3:17-26");
const RR4_CS = g("P1:0-4 cs:4-5 P2:5-9 cs:9-10 P3:10-14 cs:14-15 P4:15-19 cs:19-20 P1:20-24 cs:24-25 P3:25-29 cs:29-30 P4:30-31 cs:31-32 P3:32-33");

// Practice set (answers in the trap cards).
const PJOBS: Job[] = [
  { name: "A", at: 0, bt: 3, pr: 3 },
  { name: "B", at: 2, bt: 6, pr: 1 },
  { name: "C", at: 4, bt: 4, pr: 4 },
  { name: "D", at: 6, bt: 5, pr: 2 },
  { name: "E", at: 8, bt: 2, pr: 5 },
];

const E1: Job[] = [{ name: "J1", at: 0, bt: 4 }, { name: "J2", at: 6, bt: 3 }, { name: "J3", at: 7, bt: 2 }];
const E2: Job[] = [{ name: "P1", at: 0, bt: 7 }, { name: "P2", at: 2, bt: 4 }, { name: "P3", at: 4, bt: 1 }, { name: "P4", at: 5, bt: 4 }];
const E4: Job[] = [{ name: "P1", at: 0, bt: 5 }, { name: "P2", at: 1, bt: 3 }, { name: "P3", at: 2, bt: 1 }, { name: "P4", at: 3, bt: 2 }, { name: "P5", at: 4, bt: 3 }];
const E5: Job[] = [{ name: "A", at: 0, bt: 10 }, { name: "B", at: 0, bt: 4 }, { name: "C", at: 0, bt: 7 }];
const E6: Job[] = [{ name: "P1", at: 0, bt: 4, pr: 3 }, { name: "P2", at: 1, bt: 3, pr: 1 }, { name: "P3", at: 2, bt: 5, pr: 4 }, { name: "P4", at: 4, bt: 2, pr: 2 }];
const E7: Job[] = [{ name: "P1", at: 1, bt: 3, pr: 2 }, { name: "P2", at: 2, bt: 4, pr: 1 }, { name: "P3", at: 3, bt: 2, pr: 3 }, { name: "P4", at: 12, bt: 2, pr: 1 }];
const E8: Job[] = [{ name: "A", at: 0, bt: 6 }, { name: "B", at: 2, bt: 2 }, { name: "C", at: 3, bt: 8 }, { name: "D", at: 5, bt: 3 }];
const jobRows = (js: Job[]) => js.map((j) => [j.name, j.at, j.bt, j.pr ?? "—"]);
const JOB_HEAD = ["process", "arrival", "burst", "priority"];

const upTo = (slots: Slot[], t: number) => slots.filter((s) => s.from < t).map((s) => ({ ...s, to: Math.min(s.to, t) }));
const Q_HEAD = ["process", "remaining", "decision"];

function SchedulingBody() {
  const all: [string, Slot[], string, string, string][] = [
    ["FCFS", FCFS, "no", "no", "no"],
    ["SJF", SJF, "no", "yes: long jobs", "yes"],
    ["SRTF", SRTF, "yes", "yes: long jobs", "yes"],
    ["RR q = 4", RR4, "yes", "no", "no"],
    ["RR q = 2", RR2, "yes", "no", "no"],
    ["Priority (non-preemptive)", PRIO_NP, "no", "yes: low priority", "no"],
    ["Priority (preemptive)", PRIO_P, "yes", "yes: low priority", "no"],
    ["HRRN", HRRN, "no", "no", "yes"],
    ["Multilevel queue (fg RR 2, bg FCFS)", MLQ, "yes", "yes: background queue", "no"],
    ["MLFQ (2, 4, FCFS)", MLFQ, "yes", "only without boost", "no"],
  ];
  return (
    <>
      <Scenario
        title="Four jobs hit a one-core server within 3 ms"
        cast={[
          ["P1", "arrives at 0, needs 8 ms of CPU, priority 2: a report generator"],
          ["P2", "arrives at 1, needs 4 ms, priority 4 (lowest): a small cleanup job"],
          ["P3", "arrives at 2, needs 9 ms, priority 1 (highest): an admin task"],
          ["P4", "arrives at 3, needs 5 ms, priority 3: an API request"],
          ["scheduler", "the kernel code that picks which ready process runs next on the single core"],
        ]}
      >
        <p>
          The <a href="#/os/process">process lesson</a> showed <em>how</em> the kernel switches processes (the context
          switch, driven by the timer interrupt). This one is about <em>which</em> process to run
          next: the scheduling policy. Every algorithm below runs on the same four jobs, so you can compare them number for number.
          Times are in milliseconds, lower priority number means more important, and context switches are treated as free
          (until the overhead example near the end). This is exactly the shape of a GATE or interview Gantt-chart question.
        </p>
        <p>
          Tie-break conventions, which you should also state in an exam answer: a tie goes to the earlier arrival, then the lower
          process number; in SRTF and preemptive priority, a newcomer that only <em>ties</em> the running job does not preempt it;
          in Round Robin, a process that arrives exactly when a quantum ends joins the queue before the preempted one.
        </p>
      </Scenario>
      <Rows title="the job set" head={["process", "arrival time (AT)", "burst time (BT)", "priority"]} rows={JOBS.map((j) => [j.name, j.at, j.bt, j.pr ?? "—"])} />

      <h2>Bursts, and what we measure</h2>
      <p>
        A process's life alternates between <strong>CPU bursts</strong> (computing) and <strong>I/O bursts</strong> (waiting for the
        disk, the network or the user): the <strong>CPU–I/O burst cycle</strong>. The "burst time" in a scheduling question is the
        length of the next CPU burst. A <strong>CPU-bound</strong> process (a compile, video encoding, our report generator P1) has
        long CPU bursts; an <strong>I/O-bound</strong> process (an editor, a web server waiting on sockets) has many short ones.
        Good schedulers favour I/O-bound processes: they use the CPU briefly and go back to waiting, which keeps both the CPU and
        the devices busy.
      </p>
      <Points>
        <li><strong>Completion time (CT):</strong> when the process finishes.</li>
        <li><strong>Turnaround time (TAT) = CT − AT:</strong> total time from arrival to finish. What a batch job cares about.</li>
        <li><strong>Waiting time (WT) = TAT − BT:</strong> time spent ready but not running.</li>
        <li><strong>Response time (RT) = first run − AT:</strong> how long until it first gets the CPU. What an interactive user feels.</li>
        <li><strong>Throughput</strong> = jobs finished per unit time (here 4 jobs in 26 ms for every algorithm, since the CPU is never idle), and <strong>CPU utilisation</strong> = busy time / total time.</li>
      </Points>
      <Flow
        caption={<>P2's life under FCFS (below), labelled with each metric.</>}
        chart={`flowchart LR
  A["t = 1<br/>P2 arrives"] -- "waits 7 ms (WT = 7)" --> R["t = 8<br/>first run (RT = 8 − 1 = 7)"]
  R -- "runs 4 ms (BT)" --> C["t = 12<br/>completes (CT = 12)"]
  C --> T["TAT = 12 − 1 = 11<br/>WT = 11 − 4 = 7"]`}
      />

      <h2>FCFS: first come, first served</h2>
      <p>
        Run jobs in arrival order, each to completion. Simple and fair in a queue-at-the-bank way, and it never starves anyone.
        Its weakness is the <strong>convoy effect</strong>: one long job at the front makes every short job behind it wait. Here
        P2 needs only 4 ms but waits 7 behind P1.
      </p>
      <Solved title="FCFS" slots={FCFS} jobs={JOBS} />
      <Callout kind="analogy" title="Convoy effect">
        <p>
          One person with a full trolley at the only open checkout, and five people behind them holding one item each. Average
          waiting is terrible even though the cashier never stops.
        </p>
      </Callout>

      <h2>SJF: shortest job first (non-preemptive)</h2>
      <p>
        When the CPU becomes free, pick the ready job with the <strong>smallest burst</strong>; once started, it runs to the end.
        At t = 0 only P1 has arrived, so P1 still runs first. At t = 8 the choice is P2 (4), P4 (5), P3 (9): shortest first.
      </p>
      <Solved title="SJF" slots={SJF} jobs={JOBS} />
      <p>
        SJF gives the <strong>minimum average waiting time</strong> of any non-preemptive schedule when all jobs are available:
        moving a short job ahead of a long one saves the short job more than it costs the long one. The catch: the OS doesn't know
        burst times. It <em>predicts</em> them with an <strong>exponential average</strong> of past bursts: τ<sub>next</sub> = α·t
        <sub>last</sub> + (1 − α)·τ<sub>last</sub>. With α = 0.5 and a first guess τ = 10, actual bursts 6, 4, 6 give predictions 8,
        6, 6.
      </p>

      <h2>SRTF: shortest remaining time first (preemptive SJF)</h2>
      <p>
        Same idea, but re-decide whenever a job <em>arrives</em>: if the newcomer needs less than what the running job has{" "}
        <em>left</em>, preempt. Step through the decisions:
      </p>
      <Stepper>
        <Step caption={<>t = 0: only P1 is here. Run P1.</>}>
          <Gantt slots={upTo(SRTF, 1)} />
          <Rows head={Q_HEAD} rows={[["P1", 8, "runs"]]} hl={[1]} />
        </Step>
        <Step caption={<>t = 1: P2 arrives needing 4; P1 has 7 left. 4 &lt; 7, so <b>preempt</b> P1 and run P2.</>}>
          <Gantt slots={upTo(SRTF, 2)} />
          <Rows head={Q_HEAD} rows={[["P1", 7, "waits"], ["P2", 4, "runs (shortest)"]]} hl={[2]} />
        </Step>
        <Step caption={<>t = 2: P3 arrives needing 9. P2 has 3 left: keep P2.</>}>
          <Gantt slots={upTo(SRTF, 3)} />
          <Rows head={Q_HEAD} rows={[["P1", 7, "waits"], ["P2", 3, "runs"], ["P3", 9, "waits"]]} hl={[2]} />
        </Step>
        <Step caption={<>t = 3: P4 arrives needing 5. P2 has 2 left: keep P2. It finishes at t = 5.</>}>
          <Gantt slots={upTo(SRTF, 5)} />
          <Rows head={Q_HEAD} rows={[["P1", 7, "waits"], ["P2", 2, "runs, done at 5"], ["P3", 9, "waits"], ["P4", 5, "waits"]]} hl={[2]} />
        </Step>
        <Step caption={<>t = 5: P2 done. Remaining: P1 7, P3 9, P4 5. Run P4 (no more arrivals, so it runs to the end at 10).</>}>
          <Gantt slots={upTo(SRTF, 10)} />
          <Rows head={Q_HEAD} rows={[["P1", 7, "waits"], ["P3", 9, "waits"], ["P4", 5, "runs, done at 10"]]} hl={[3]} />
        </Step>
        <Step caption={<>t = 10: P1 (7) beats P3 (9). P1 runs 10–17, then P3 17–26.</>}>
          <Gantt slots={SRTF} />
          <Rows head={Q_HEAD} rows={[["P1", 7, "runs 10–17"], ["P3", 9, "runs 17–26"]]} hl={[1, 2]} />
        </Step>
      </Stepper>
      <Solved title="SRTF" slots={SRTF} jobs={JOBS} />
      <p>
        SRTF has the best average waiting time of all (6.5) and much better response time than SJF (P2 starts at once). Same
        catches: burst times must be predicted, and a stream of short jobs can <strong>starve</strong> a long one forever.
      </p>

      <h2>Round Robin: take turns</h2>
      <p>
        Give each ready process a fixed <strong>time quantum</strong> q. If it isn't finished when the quantum ends, the timer
        interrupt preempts it and it goes to the <em>back</em> of the ready queue. Nobody waits more than (n − 1)·q for a turn. The
        convention used here (and in GATE): a process that arrives exactly when a quantum ends joins the queue <em>before</em> the
        preempted one. With q = 4:
      </p>
      <Stepper>
        <Step caption={<>t = 0–4: P1 runs its quantum. Meanwhile P2, P3, P4 arrive and queue up; P1 (4 left) goes behind them.</>}>
          <Gantt slots={upTo(RR4, 4)} />
          <Rows title="ready queue after this slot" head={["front →", "", "", "← back"]} rows={[["P2 (4)", "P3 (9)", "P4 (5)", "P1 (4)"]]} />
        </Step>
        <Step caption={<>t = 4–8: P2 needs exactly 4: it finishes inside its quantum.</>}>
          <Gantt slots={upTo(RR4, 8)} />
          <Rows title="ready queue" head={["front →", "", "← back"]} rows={[["P3 (9)", "P4 (5)", "P1 (4)"]]} />
        </Step>
        <Step caption={<>t = 8–12: P3 runs 4 of its 9 and goes to the back with 5 left.</>}>
          <Gantt slots={upTo(RR4, 12)} />
          <Rows title="ready queue" head={["front →", "", "← back"]} rows={[["P4 (5)", "P1 (4)", "P3 (5)"]]} />
        </Step>
        <Step caption={<>t = 12–16: P4 runs 4 of 5; 1 left.</>}>
          <Gantt slots={upTo(RR4, 16)} />
          <Rows title="ready queue" head={["front →", "", "← back"]} rows={[["P1 (4)", "P3 (5)", "P4 (1)"]]} />
        </Step>
        <Step caption={<>t = 16–20: P1 finishes its last 4.</>}>
          <Gantt slots={upTo(RR4, 20)} />
          <Rows title="ready queue" head={["front →", "← back"]} rows={[["P3 (5)", "P4 (1)"]]} />
        </Step>
        <Step caption={<>t = 20–26: P3 runs 4 (1 left), P4 finishes its 1 at 25, P3 its last 1 at 26.</>}>
          <Gantt slots={RR4} />
          <Rows title="ready queue" head={["front →"]} rows={[["empty"]]} />
        </Step>
      </Stepper>
      <Solved title="Round Robin, q = 4" slots={RR4} jobs={JOBS} />
      <p>The same jobs with a smaller quantum, q = 2:</p>
      <Solved title="Round Robin, q = 2" slots={RR2} jobs={JOBS} />
      <Compare>
        <Side title="Small quantum">
          <p>
            Better response (2.0 vs 4.5 here): everyone gets the CPU soon. But more context switches (12 vs 7), and each costs
            microseconds plus cold caches. In the limit, the CPU does nothing but switch.
          </p>
        </Side>
        <Side title="Large quantum">
          <p>
            Fewer switches, but response grows; once q is longer than every burst, RR <em>is</em> FCFS. Rule of thumb: pick q so
            about 80% of CPU bursts finish within one quantum. Real systems use roughly 1–100 ms.
          </p>
        </Side>
      </Compare>
      <Callout kind="warn" title="RR is not good at turnaround">
        <p>
          RR's turnaround here (18.25 and 19.25) is worse than FCFS, SJF and SRTF, because every job finishes late: they all share
          the CPU right to the end. RR optimises response, not turnaround. No single policy wins both.
        </p>
      </Callout>

      <h2>Priority scheduling</h2>
      <p>
        Each process has a priority; run the most important ready one (here, the smallest number). Non-preemptive: decide only
        when the CPU is free. Preemptive: a more important arrival takes the CPU at once.
      </p>
      <Solved title="Priority, non-preemptive" slots={PRIO_NP} jobs={JOBS} />
      <Solved title="Priority, preemptive" slots={PRIO_P} jobs={JOBS} />
      <p>
        At t = 2 P3 (priority 1) arrives and preempts P1. P2, the least important, arrives at t = 1 but first runs at t = 22. With
        a steady stream of more important jobs it would <strong>never</strong> run: <strong>starvation</strong>. The fix is{" "}
        <strong>aging</strong>: raise a process's priority the longer it waits (say, one level every 5 ms), so eventually it is the
        most important process in the queue and gets the CPU.
      </p>
      <p>
        A worked example with non-preemptive priority, where every waiting process's priority number drops by one level for each
        full 5 ms it has waited since arriving:
      </p>
      <Rows
        title="effective priority at each decision (base − ⌊waited / 5⌋)"
        head={["time", "P2 (base 4)", "P3 (base 1)", "P4 (base 3)", "runs"]}
        rows={[
          ["t = 8 (P1 done)", "waited 7 → 3", "waited 6 → 0", "waited 5 → 2", "P3"],
          ["t = 17 (P3 done)", "waited 16 → 1", "—", "waited 14 → 1", "P2 (tie, arrived first)"],
        ]}
      />
      <Solved title="Priority, non-preemptive, with aging" slots={AGING} jobs={JOBS} />
      <p>
        P2 now starts at 17 instead of 22 (waiting 16 instead of 21), and the cost moves to P4. With aging, no process can wait
        forever: after 20 ms of waiting, P2 would reach priority 0.
      </p>

      <h2>HRRN: highest response ratio next</h2>
      <p>
        A non-preemptive fix for SJF's starvation. Whenever the CPU frees up, compute each ready job's{" "}
        <strong>response ratio = (waiting time + burst) / burst</strong> and run the highest. A short job starts with a high ratio
        (so short jobs still go first, like SJF), but a long job's ratio keeps rising while it waits, so it cannot starve: aging is
        built into the formula.
      </p>
      <Rows
        title="response ratios at each decision"
        head={["time", "P2 (burst 4)", "P3 (burst 9)", "P4 (burst 5)", "runs"]}
        rows={[
          ["t = 8", "(7 + 4) / 4 = 2.75", "(6 + 9) / 9 = 1.67", "(5 + 5) / 5 = 2.00", "P2"],
          ["t = 12", "—", "(10 + 9) / 9 = 2.11", "(9 + 5) / 5 = 2.80", "P4"],
        ]}
      />
      <Solved title="HRRN" slots={HRRN} jobs={JOBS} />
      <p>
        Here HRRN picks the same order as SJF. Practice card 7 shows a job set where they differ, because a medium job that has
        waited long overtakes a shorter newcomer.
      </p>

      <h2>Multilevel queue (no feedback)</h2>
      <p>
        Processes are <strong>permanently</strong> assigned to a queue by type, and each queue has its own algorithm. Say P2 and
        P4 are interactive, in a <strong>foreground</strong> queue run Round Robin with q = 2, while P1 and P3 are batch jobs in a{" "}
        <strong>background</strong> queue run FCFS. The foreground queue has absolute priority: it preempts the background queue
        whenever it has work.
      </p>
      <Solved title="Multilevel queue: foreground {P2, P4} RR q = 2 over background {P1, P3} FCFS" slots={MLQ} jobs={JOBS} />
      <p>
        P2 arrives at 1 and preempts P1 at once; P4 arrives at 3, exactly when P2's quantum ends, so it goes first. Background P1
        only resumes at 10, when the foreground queue is empty. With steady interactive traffic, background jobs would starve.
        Fixes: give each queue a share of CPU time (say 80% foreground, 20% background), or let processes move between queues
        based on behaviour, which is MLFQ.
      </p>

      <h2>MLFQ: multi-level feedback queue</h2>
      <p>
        SJF is great but needs burst times nobody knows. MLFQ <em>learns</em> them by watching. It keeps several queues, from high
        to low priority, and moves jobs between them based on how they behaved. In OSTEP's final form, the rules are:
      </p>
      <Points>
        <li><strong>Rule 1–2:</strong> run the job in the highest non-empty queue; jobs in the same queue take turns (RR).</li>
        <li><strong>Rule 3:</strong> a new job starts in the top queue (assume it is short and interactive until proven otherwise).</li>
        <li><strong>Rule 4:</strong> once a job has used up its time allotment at a level, it moves down one queue, whether it used the time in one go or in many small pieces.</li>
        <li><strong>Rule 5:</strong> every S milliseconds, move every job back to the top queue (<strong>priority boost</strong>).</li>
      </Points>
      <Flow
        caption={<>Our version for the numerical: three queues, top quantum 2, middle quantum 4, bottom FCFS.</>}
        chart={`flowchart TD
  N["new job: P1, P2, P3, P4"] --> Q0["Q0 (top): quantum 2"]
  Q0 -- "used its full quantum" --> Q1["Q1: quantum 4"]
  Q1 -- "used its full quantum" --> Q2["Q2 (bottom): FCFS"]
  Q0 -- "gave up the CPU before its allotment<br/>was used: stays (until it is spent)" --> Q0
  B["priority boost every S ms"] -.-> Q0
  Q2 -.-> B`}
      />
      <Solved title="MLFQ (Q0 q = 2, Q1 q = 4, Q2 FCFS)" slots={MLFQ} jobs={JOBS} />
      <p>
        Every job starts within 3 ms of arriving (average response 1.5, the best of all), and the short job P2 finishes
        first, at 14, as SJF would want, without anyone telling MLFQ its length. Jobs that do I/O and give up the CPU early stay
        near the top, which is why your editor stays snappy while a compile runs.
      </p>
      <Callout kind="trap" title="Why rules 4 and 5 exist">
        <p>
          <strong>Gaming:</strong> with the older rule "a job that gives up the CPU before its quantum ends keeps its priority", a
          clever program could do a tiny I/O just before each quantum ends and stay at the top forever. Counting total time used at a
          level (rule 4) closes that hole. <strong>Starvation and phase changes:</strong> without boosts, many interactive jobs could
          starve the bottom queue, and a job that turns interactive later would be stuck at the bottom. The periodic boost (rule 5)
          fixes both.
        </p>
      </Callout>

      <h2>All algorithms on the same four jobs</h2>
      <Table
        head={["Algorithm", "Preemptive?", "Avg turnaround", "Avg waiting", "Avg response", "Switches", "Starvation?", "Needs burst times?"]}
        rows={all.map(([name, slots, pre, starve, needs]) => {
          const s = stats(slots, JOBS);
          return [name, pre, fmt(s.tat), fmt(s.wt), fmt(s.rt), s.switches, starve, needs];
        })}
      />

      <h2>Two more GATE twists</h2>
      <h3>Processes that do I/O</h3>
      <p>
        Real jobs alternate CPU and I/O bursts. While a process does I/O it is Blocked and off the CPU, so the scheduler runs
        whoever is ready, or the CPU idles. Two processes, FCFS on the CPU, each with its own I/O device (so their I/O can
        overlap): <strong>A</strong> arrives at 0 with CPU 3, I/O 5, CPU 2; <strong>B</strong> arrives at 1 with CPU 4, I/O 2, CPU 1.
      </p>
      <Gantt title="CPU" slots={g("A:0-3 B:3-7 idle:7-8 A:8-10 B:10-11")} />
      <Rows
        head={["process", "CPU", "I/O (off the CPU)", "back in the ready queue", "CPU again", "completion", "turnaround"]}
        rows={[
          ["A (arrives 0)", "0–3", "3–8", "8", "8–10", 10, 10],
          ["B (arrives 1)", "3–7", "7–9", "9 (A is running)", "10–11", 11, 10],
        ]}
        note="The CPU is idle from 7 to 8: both processes are doing I/O. CPU busy 10 of 11 ms = 90.9% utilisation. Computed with the course's simulator; the classic GATE version asks for exactly this idle percentage."
      />
      <h3>Context-switch overhead</h3>
      <p>
        Exams sometimes charge for each switch. Round Robin with q = 4 again, but now every switch from one process to a different
        one costs 1 ms (shown as <code>cs</code>; none at t = 0, since the CPU starts with P1):
      </p>
      <Solved title="RR q = 4 with 1 ms per context switch" slots={RR4_CS} jobs={JOBS} />
      <p>
        Seven switches cost 7 ms, so the jobs finish at 33 instead of 26: useful work is 26 of 33 ms, an efficiency of 78.8%.
        Average turnaround rises from 18.25 to 22.75. With q = 2 (12 switches) the overhead would be worse still: this is the
        quantum trade-off in numbers.
      </p>

      <h2>The OSTEP simulators</h2>
      <p>
        <strong>process-run.py</strong> (in <code>cpu-intro</code>) shows the states, not a policy: with{" "}
        <code>-l 4:100,1:0 -S SWITCH_ON_IO</code> it takes 11 ticks, and with the I/O job first, 7. That trace is worked out in the{" "}
        <a href="#/os/process">process lesson</a> (its last trap card). <strong>scheduler.py</strong> (in <code>cpu-sched</code>) runs FIFO, SJF or RR on jobs that all arrive
        at time 0. Answers by hand; check with <code>-c</code>:
      </p>
      <Compare>
        <Side title="scheduler.py -p SJF -l 200,200,200">
          <Rows head={["job", "response", "turnaround", "wait"]} rows={[["0", 0, 200, 0], ["1", 200, 400, 200], ["2", 400, 600, 400], ["average", 200, 400, 200]]} note="Equal lengths: SJF is just FIFO." />
        </Side>
        <Side title="scheduler.py -p RR -q 1 -l 200,200,200">
          <Rows head={["job", "response", "turnaround", "wait"]} rows={[["0", 0, 598, 398], ["1", 1, 599, 399], ["2", 2, 600, 400], ["average", 1, 599, 399]]} note="Job 0's 200th slice starts at 3 × 199 = 597. Response drops from 200 to 1, turnaround rises from 400 to 599." />
        </Side>
      </Compare>
      <Deep title="mlfq.py: simulate MLFQ yourself">
      <p>
        <strong>mlfq.py</strong> (in <code>cpu-sched-mlfq</code>) simulates MLFQ. Useful flags: <code>-n</code> queues,{" "}
        <code>-q</code> quantum, <code>-l start,run,ioFreq:…</code> jobs, <code>-B</code> boost period, <code>-i</code> I/O time,{" "}
        <code>-S</code> (stay at the same level after I/O: the gameable old rule), <code>-c</code> answers. Note that mlfq.py
        numbers queues upwards: with <code>-n 3</code> the top queue is 2.
      </p>
      <Code id="mlfq" file="Terminal" code={`$ python3 mlfq.py -n 3 -q 10 -l 0,200,0:100,20,0 -c`} />
      <Gantt
        title="expected: a long job A and a short job B arriving at 100"
        slots={[{ label: "A", from: 0, to: 100 }, { label: "B", from: 100, to: 120 }, { label: "A", from: 120, to: 220 }]}
        note="A uses 10 ms at queue 2, 10 at queue 1, and sinks to queue 0 at t = 20. B arrives at 100 in queue 2, preempts A, runs 10 there and 10 in queue 1, and is done at 120. Expected stats: A response 0, turnaround 220; B response 0, turnaround 20. Worked out by hand: compare with -c. Then add a job with ioFreq 9 and -S to watch it game the scheduler, and -B 50 to see boosts rescue A."
      />
      </Deep>

      <Callout kind="modern" title="What Linux actually uses: CFS, then EEVDF">
        <p>
          From 2007 to 2023 Linux used <strong>CFS</strong>, which always runs the task that has had the least CPU time so far (its
          "virtual runtime"). Since Linux 6.6 it uses <strong>EEVDF</strong>, which, among the tasks still owed CPU time, runs the
          one with the earliest deadline.
        </p>
      </Callout>

      <Deep title="More on Linux CFS/EEVDF, many cores, fair shares and deadlines (optional)">
      <h3>CFS and EEVDF in more detail</h3>
      <p>
        CFS kept each task's <em>virtual runtime</em> (CPU time used, weighted by its nice value) in a red-black tree and always ran
        the task with the smallest one, so CPU time evened out without fixed quanta. EEVDF (Earliest Eligible Virtual Deadline
        First) gives each task a <em>lag</em> (how much CPU it is owed compared with a perfectly fair share) and a virtual deadline
        based on the slice it asks for; among tasks that are owed time, the one with the earliest deadline runs.
      </p>
      <p>
        Latency-sensitive tasks that ask for short slices get picked sooner, with fewer special-case heuristics. Real-time tasks
        (<code>SCHED_FIFO</code>, <code>SCHED_RR</code>) sit above both, and since 6.12 <code>sched_ext</code> lets you load a
        scheduler written in BPF.
      </p>
      <h3>Many cores, fair shares and deadlines</h3>
      <p>
        Everything above assumed one core. Four more ideas complete the picture; exams ask for definitions, not numericals,
        except for the small real-time example.
      </p>
      <Table
        head={["Idea", "Plain meaning", "Why"]}
        rows={[
          ["CPU affinity", "keep a process on the core it last ran on; each core has its own ready queue", "its data is still in that core's cache, so it runs faster. Linux: taskset -c 0 ./prog pins it to core 0 (hard affinity)"],
          ["Load balancing", "move processes between cores' queues so no core idles while another has a queue: an idle core pulls work (pull migration), a busy-check pushes it (push migration)", "fights affinity: moving a process means a cold cache, so balancers move rarely"],
          ["Lottery scheduling", "each process holds tickets; at each tick the scheduler draws a random ticket and runs its owner", "a process with 75 of 100 tickets gets about 75% of the CPU over time: proportional share"],
          ["Stride scheduling", "the deterministic version: stride = BIG / tickets; always run the process with the smallest pass value, then add its stride to its pass", "exact shares without randomness; CFS's virtual runtime is the same idea"],
        ]}
      />
      <p>
        <strong>Real-time</strong> tasks repeat every <em>period</em> P, need C ms of CPU each time, and must finish before the
        next period starts. <strong>Rate-monotonic scheduling (RMS)</strong> gives fixed priorities: the shorter the period, the
        higher the priority. <strong>Earliest deadline first (EDF)</strong> always runs the job whose deadline is nearest.
        Utilisation U = sum of C/P. EDF meets every deadline whenever U ≤ 1; RMS is guaranteed when U ≤ n(2<sup>1/n</sup> − 1),
        which is 0.83 for two tasks.
      </p>
      <p>
        Example: T1 needs 1 ms every 4 ms, T2 needs 3 ms every 6 ms. U = 1/4 + 3/6 = 0.75, below both limits, so both
        schedules meet every deadline. They differ at t = 8, when T1's third job arrives while T2 is running:
      </p>
      <Compare>
        <Side title="RMS: T1 (shorter period) always wins">
          <Gantt title="0–12 ms" slots={g("T1:0-1 T2:1-4 T1:4-5 idle:5-6 T2:6-8 T1:8-9 T2:9-10 idle:10-12")} note="At t = 8 T1 preempts T2. T2's second job (released 6, deadline 12) still ends at 10." />
        </Side>
        <Side title="EDF: nearest deadline wins">
          <Gantt title="0–12 ms" slots={g("T1:0-1 T2:1-4 T1:4-5 idle:5-6 T2:6-9 T1:9-10 idle:10-12")} note="At t = 8 both deadlines are 12: a tie, so T2 keeps the CPU and T1 runs 9–10, still before its deadline 12." />
        </Side>
      </Compare>
      </Deep>

      <h2>Practice numericals (answers hidden)</h2>
      <p>
        Five jobs, one core. Same conventions as above. Draw each Gantt chart and compute the averages before opening the card;
        aim for under 10 minutes per algorithm.
      </p>
      <Rows title="practice set" head={["process", "arrival", "burst", "priority"]} rows={PJOBS.map((j) => [j.name, j.at, j.bt, j.pr ?? "—"])} />
      <Trap n={1} title="FCFS and SJF" tag="non-preemptive" q="Average turnaround and waiting time for FCFS, then for SJF?">
        <Solved title="FCFS" slots={g("A:0-3 B:3-9 C:9-13 D:13-18 E:18-20")} jobs={PJOBS} />
        <Solved title="SJF" slots={g("A:0-3 B:3-9 E:9-11 C:11-15 D:15-20")} jobs={PJOBS} />
        <p>At t = 9, E (2) has arrived and beats C (4) and D (5).</p>
      </Trap>
      <Trap n={2} title="SRTF" tag="preemptive" q="Gantt chart and averages for SRTF?">
        <Solved title="SRTF" slots={g("A:0-3 B:3-4 C:4-8 E:8-10 B:10-15 D:15-20")} jobs={PJOBS} />
        <p>
          At t = 4, C (4) preempts B (5 left). At t = 10, B and D both have 5 left: the tie goes to B, which arrived first.
        </p>
      </Trap>
      <Trap n={3} title="Round Robin, q = 4 and q = 1" tag="RR" q="Gantt chart and averages for q = 4. Then just the averages for q = 1.">
        <Solved title="RR, q = 4" slots={g("A:0-3 B:3-7 C:7-11 D:11-15 B:15-17 E:17-19 D:19-20")} jobs={PJOBS} />
        <Solved title="RR, q = 1" slots={g("A:0-2 B:2-3 A:3-4 B:4-5 C:5-6 B:6-7 D:7-8 C:8-9 B:9-10 E:10-11 D:11-12 C:12-13 B:13-14 E:14-15 D:15-16 C:16-17 B:17-18 D:18-20")} jobs={PJOBS} />
        <p>
          q = 1: at t = 2, B arrives exactly as A's quantum ends, so B goes ahead of A in the queue. Note how q = 1 has the best
          response (0.8) and the worst turnaround (10.8).
        </p>
      </Trap>
      <Trap n={4} title="Preemptive priority" tag="priority" q="Gantt chart and averages (smaller number = more important)?">
        <Solved title="Priority, preemptive" slots={g("A:0-2 B:2-8 D:8-13 A:13-14 C:14-18 E:18-20")} jobs={PJOBS} />
        <p>B (priority 1) preempts A at t = 2. D (2) waits for B, then beats A (3). A, preempted at 2, only finishes at 14.</p>
      </Trap>
      <Trap n={5} title="An idle CPU" tag="utilisation" q="FCFS with P1 (arrives 0, burst 2) and P2 (arrives 5, burst 3). CPU utilisation and throughput?">
        <Gantt slots={g("P1:0-2 idle:2-5 P2:5-8")} />
        <p>
          The CPU is idle from 2 to 5 because nothing has arrived. Utilisation = busy / total = 5 / 8 = 62.5%. Throughput = 2 jobs /
          8 ms = 0.25 per ms. In an exam Gantt chart, always draw the idle gap; never slide P2 left to t = 2.
        </p>
      </Trap>
      <Trap n={6} title="Predicting a burst" tag="SJF" q="Exponential averaging with α = 0.5 and initial guess τ₀ = 10. The actual bursts are 6, 4, 6. What are the predictions τ₁, τ₂, τ₃?">
        <p>
          τ₁ = 0.5·6 + 0.5·10 = 8. τ₂ = 0.5·4 + 0.5·8 = 6. τ₃ = 0.5·6 + 0.5·6 = 6. α = 1 would trust only the last burst; α = 0 would
          never learn.
        </p>
      </Trap>

      <Trap n={7} title="HRRN" tag="non-preemptive" q="HRRN on the practice set: Gantt chart and average turnaround? Where does it differ from SJF?">
        <Rows
          head={["time", "ready jobs: (waited + burst) / burst", "runs"]}
          rows={[
            ["t = 3", "B (1 + 6) / 6 = 1.17 (C hasn't arrived)", "B"],
            ["t = 9", "C (5 + 4) / 4 = 2.25 · D (3 + 5) / 5 = 1.60 · E (1 + 2) / 2 = 1.50", "C"],
            ["t = 13", "D (7 + 5) / 5 = 2.40 · E (5 + 2) / 2 = 3.50", "E"],
          ]}
        />
        <Solved title="HRRN" slots={g("A:0-3 B:3-9 C:9-13 E:13-15 D:15-20")} jobs={PJOBS} />
        <p>
          SJF ran E at 9 (shortest); HRRN runs C first, because C has already waited 5 ms and its ratio (2.25) beats E's (1.5),
          which only arrived at 8.
        </p>
      </Trap>

      <h2>Exercises: eight more problems</h2>
      <p>
        Fresh job sets, same conventions (ties go to the earlier arrival, then the lower name; a newcomer that only ties does not
        preempt; in RR an arrival at a quantum's end queues before the preempted job). Work on paper, then open the solution.
      </p>
      <Exercise title="1. FCFS with a gap" hint={<>Nothing is ready between J1's finish and J2's arrival: draw an idle slot.</>} solution={<><Solved title="FCFS" slots={g("J1:0-4 idle:4-6 J2:6-9 J3:9-11")} jobs={E1} /><p>Utilisation: busy 9 of 11 ms = 81.8%. Never slide J2 left into the gap.</p></>}>
        <Rows head={JOB_HEAD} rows={jobRows(E1)} />
        <p>Draw the FCFS Gantt chart and find the average turnaround and waiting time. What is the CPU utilisation?</p>
      </Exercise>
      <Exercise title="2. SJF (non-preemptive)" hint={<>At t = 7, three jobs are waiting. Pick the shortest.</>} solution={<><Solved title="SJF" slots={g("P1:0-7 P3:7-8 P2:8-12 P4:12-16")} jobs={E2} /><p>P2 and P4 both need 4 at t = 8: the tie goes to P2, which arrived first.</p></>}>
        <Rows head={JOB_HEAD} rows={jobRows(E2)} />
        <p>Gantt chart and averages for SJF.</p>
      </Exercise>
      <Exercise title="3. SRTF on the same jobs" hint={<>Re-decide at every arrival: t = 2, 4 and 5.</>} solution={<><Solved title="SRTF" slots={g("P1:0-2 P2:2-4 P3:4-5 P2:5-7 P4:7-11 P1:11-16")} jobs={E2} /><p>At t = 2, P2 (4) beats P1's 5 left. At t = 4, P3 (1) beats P2's 2 left. At t = 5, P4 (4) does not beat P2's 2 left. Average waiting drops from 4 (SJF) to 3.</p></>}>
        <p>Same four jobs as problem 2. Gantt chart and averages for SRTF; compare the average waiting time with SJF.</p>
      </Exercise>
      <Exercise title="4. Round Robin, q = 2" hint={<>Write the ready queue after every slot. At t = 2, P3 arrives at the same moment P1 is preempted: P3 goes first.</>} solution={<Solved title="RR, q = 2" slots={g("P1:0-2 P2:2-4 P3:4-5 P1:5-7 P4:7-9 P5:9-11 P2:11-12 P1:12-13 P5:13-14")} jobs={E4} />}>
        <Rows head={JOB_HEAD} rows={jobRows(E4)} />
        <p>Gantt chart and averages (turnaround, waiting, response) for Round Robin with q = 2.</p>
      </Exercise>
      <Exercise title="5. Round Robin, all arrive at 0" hint={<>Queue order A, B, C. B needs only one more ms in its second turn.</>} solution={<><Solved title="RR, q = 3" slots={g("A:0-3 B:3-6 C:6-9 A:9-12 B:12-13 C:13-16 A:16-19 C:19-20 A:20-21")} jobs={E5} /><p>B finishes at 13, C at 20, A at 21. Count the boundaries where the running job changes: 8 context switches.</p></>}>
        <Rows head={JOB_HEAD} rows={jobRows(E5)} />
        <p>Round Robin with q = 3. When does each job finish? How many context switches are there?</p>
      </Exercise>
      <Exercise title="6. Priority: preemptive vs non-preemptive" hint={<>Smaller number = more important. Preemptive: P2 takes over the moment it arrives.</>} solution={<><Solved title="Priority, preemptive" slots={g("P1:0-1 P2:1-4 P4:4-6 P1:6-9 P3:9-14")} jobs={E6} /><Solved title="Priority, non-preemptive" slots={g("P1:0-4 P2:4-7 P4:7-9 P3:9-14")} jobs={E6} /><p>Preemption helps the important jobs (P2 waits 0 instead of 3) and costs P1, which now finishes at 9 instead of 4.</p></>}>
        <Rows head={JOB_HEAD} rows={jobRows(E6)} />
        <p>Gantt charts and average waiting time for preemptive and for non-preemptive priority scheduling.</p>
      </Exercise>
      <Exercise title="7. Non-preemptive priority with idle time" hint={<>The CPU starts idle (nothing arrives until t = 1), and goes idle again before P4.</>} solution={<><Solved title="Priority, non-preemptive" slots={g("idle:0-1 P1:1-4 P2:4-8 P3:8-10 idle:10-12 P4:12-14")} jobs={E7} /><p>Utilisation: busy 3 + 4 + 2 + 2 = 11 of 14 ms = 78.6%.</p></>}>
        <Rows head={JOB_HEAD} rows={jobRows(E7)} />
        <p>Gantt chart and averages. Then the CPU utilisation over 0–14 ms.</p>
      </Exercise>
      <Exercise title="8. SRTF tie, then RR q = 3" hint={<>SRTF at t = 5: D needs 3 and A has exactly 3 left. A tie does not preempt.</>} solution={<><Solved title="SRTF" slots={g("A:0-2 B:2-4 A:4-8 D:8-11 C:11-19")} jobs={E8} /><Solved title="RR, q = 3" slots={g("A:0-3 B:3-5 C:5-8 A:8-11 D:11-14 C:14-19")} jobs={E8} /><p>In RR, C arrives at t = 3 exactly when A's quantum ends, so C queues ahead of A.</p></>}>
        <Rows head={JOB_HEAD} rows={jobRows(E8)} />
        <p>Gantt chart and averages for SRTF, then for Round Robin with q = 3.</p>
      </Exercise>

      <h2>Interview questions</h2>
      <QA level="basic" q="Preemptive vs non-preemptive scheduling?">
        <p>
          <strong>Definition:</strong> non-preemptive schedulers switch only when the running process blocks or exits; preemptive
          ones can take the CPU away at any time. <strong>Mechanism:</strong> preemption is driven by the timer interrupt (RR,
          MLFQ) or by an arrival (SRTF, preemptive priority). <strong>Trade-off:</strong> preemption gives good response and
          protects against hogs, at the cost of more context switches and the need for locking in the kernel.{" "}
          <strong>Real system:</strong> every desktop and server OS is preemptive; in our numbers SRTF cut P2's response from 7
          (SJF) to 0.
        </p>
      </QA>
      <QA level="mid" q="Why is SJF optimal, and why can't an OS just use it?">
        <p>
          <strong>Definition:</strong> SJF (and SRTF, preemptively) minimises average waiting time. <strong>Mechanism:</strong> swapping
          a long job ahead of a short one makes the short one wait the long one's whole burst but saves the long one only the
          short burst, so short-first always wins on average. <strong>Trade-off:</strong> the OS doesn't know future burst times;
          it must predict them (exponential averaging), and long jobs can starve. <strong>Real system:</strong> MLFQ approximates
          SJF by observing behaviour instead of predicting it.
        </p>
      </QA>
      <QA level="mid" q="How do you choose the Round Robin time quantum?">
        <p>
          <strong>Definition:</strong> the quantum is the maximum time a process runs before being preempted.{" "}
          <strong>Mechanism:</strong> each expiry costs a context switch (direct cost plus cache refill). <strong>Trade-off:</strong>{" "}
          too small and the CPU spends its time switching; too large and RR degrades into FCFS with poor response. Aim for most
          bursts (about 80%) to fit in one quantum, and q much larger than the switch cost. <strong>Real system:</strong> our q = 2
          vs q = 4 runs: response 2.0 vs 4.5, but 12 vs 7 switches.
        </p>
      </QA>
      <QA level="basic" q="What is starvation, and how does aging fix it?">
        <p>
          <strong>Definition:</strong> a ready process waits indefinitely because others are always preferred.{" "}
          <strong>Mechanism:</strong> happens in priority scheduling and SJF/SRTF; aging gradually raises a waiting process's
          priority, so it eventually wins. <strong>Trade-off:</strong> aging weakens strict priorities; tune the rate so important
          work still goes first. <strong>Real system:</strong> P2 waited from t = 1 to 22 under priority scheduling; MLFQ's
          priority boost is aging done in bulk.
        </p>
      </QA>
      <QA level="adv" q="Explain MLFQ. How can it be gamed, and how is that fixed?">
        <p>
          <strong>Definition:</strong> multiple RR queues of decreasing priority; jobs move down when they use their allotment and
          are boosted back periodically. <strong>Mechanism:</strong> new jobs start at the top; CPU-bound jobs sink, I/O-bound
          jobs stay high, so short and interactive jobs get quick service without the OS knowing their lengths.{" "}
          <strong>Trade-off:</strong> many knobs (number of queues, quanta, boost period). Gaming: issuing a tiny I/O just before
          each quantum ends kept a job on top under the old rule; charging total time used per level fixes it, and periodic boosts
          stop starvation. <strong>Real system:</strong> BSD Unix, Solaris and Windows use MLFQ variants; Linux uses fair-share
          (CFS, then EEVDF) instead.
        </p>
      </QA>

      <Callout kind="do" title="Optional extras">
        <p>
          After the eight exercises: OSTEP chapter 7 (Scheduling: Introduction) and chapter 8 (MLFQ); chapters 9 (proportional
          share) and 10 (multiprocessor) go deeper into the optional many-cores section above. In <code>cpu-sched</code>, do the homework with <code>scheduler.py</code>: the two runs above, then{" "}
          <code>-p SJF -l 100,200,300</code> and <code>-p RR -q 1</code> on the same jobs, by hand first. In{" "}
          <code>cpu-sched-mlfq</code>, run the <code>mlfq.py</code> example above, then reproduce gaming with <code>-S</code> and fix it
          with <code>-B</code>. Watch Mythili's lecture 5 (Scheduling Policies) or, in Hindi, Gate Smashers L-2.1 to L-2.11
          (the CPU-scheduling numericals), and solve their FCFS, SJF, SRTF, RR, priority and HRRN questions against a 10-minute
          timer each.
        </p>
      </Callout>

      <Recap
        items={[
          <>TAT = CT − AT, WT = TAT − BT, RT = first run − AT. Draw idle gaps; check conventions for ties and RR arrivals.</>,
          <>FCFS: simple, convoy effect. SJF/SRTF: best average waiting, need burst predictions, can starve long jobs.</>,
          <>RR: best response, poor turnaround; quantum trades response against switch overhead.</>,
          <>Priority: can starve; aging fixes it.</>,
          <>MLFQ learns job types: start at the top, sink after using the allotment, periodic boost; total-allotment rule stops gaming.</>,
          <>HRRN = SJF with aging built in. A multilevel queue fixes each process's queue; MLFQ lets it move.</>,
          <>Linux: CFS (smallest virtual runtime) replaced by EEVDF (earliest eligible virtual deadline) in 6.6.</>,
          <>(optional) Many cores: affinity keeps caches warm, load balancing moves work. Lottery/stride give proportional shares. Real-time: RMS (fixed, shorter period wins), EDF (nearest deadline, works up to U = 1).</>,
        ]}
      />
      <DoneWhen
        items={[
          <>You solve a GATE-style Gantt numerical for each of FCFS, SJF, SRTF, RR, priority and HRRN in under 10 minutes, averages included, also when jobs do I/O or switches cost time.</>,
          <>You got all seven practice cards right before opening them.</>,
          <>You can state the MLFQ rules, how a job games the old rule, and what the priority boost fixes.</>,
          <>You worked out both <code>scheduler.py</code> cases (SJF and RR q = 1 on 200,200,200) on paper and matched the tables on this page. Running the simulators with <code>-c</code>, and the <code>mlfq.py</code> example, is optional.</>,
          <>You can explain in two sentences how Linux CFS and EEVDF choose the next task.</>,
        ]}
      />
    </>
  );
}

export const OS_SCHED: CoreLesson[] = [
  {
    id: "scheduling",
    title: "CPU scheduling",
    module: "OS-3 · CPU scheduling",
    step: "OS-3",
    tier: 1,
    lede: "FCFS, SJF, SRTF, Round Robin, priority and MLFQ on one set of four jobs, with every Gantt chart and average worked out, plus the OSTEP simulators and what Linux really does.",
    Body: SchedulingBody,
  },
];
