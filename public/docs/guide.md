# How to use DSA Tracker

DSA Tracker is a checklist for interview DSA practice that also makes you revise what you've solved, so it sticks. It holds 649 problems from six well-known lists, grouped by topic and pattern. Next to the tracker it carries four courses for the rest of the interview ([OOP in Java](#oop-in-java), [SQL, DBMS and Operating Systems](#sql-dbms-and-operating-systems)) and a [Study plan](#study-plan) that says what to study and what to skip in all five skills for the time you have. This page explains every feature: what it means, how it works and how to use it.

Your progress is saved **in this browser**. To use it on your phone too, turn on [sync](#sync-across-devices); either way, export a backup now and then (see [Your data](#your-data)).

## Quick start

1. **Pick a sheet.** Open **Settings → Sheet** and choose the list you're working through, for example Striver A2Z, NeetCode 150 or Blind 75. Everything else follows this choice.
2. **Press Continue** on the dashboard. It takes you to the next problem worth doing.
3. **Solve it** on LeetCode, GeeksforGeeks or TakeUForward (the links are on the row), then **tick the checkbox** and say how it went: clean, took a hint, or saw the solution.
4. **Come back when reviews are due.** Questions you needed help with come back for review; a 🔔 banner tells you which to re-solve today.
5. **Revise topics.** Once you've done 75% of a topic, the **Revision** page schedules a short quiz on it.

## Finding your way

Everything is one click away in the left sidebar. On a phone, tap ☰ at the top left to open it.

| Sidebar item | What it's for |
|---|---|
| **Tracker** | The dashboard and the problem list: pick, solve and tick problems. |
| **Revision** | Graded topic quizzes, unlocked once you've solved 75% of a topic (see [Topic revision](#topic-revision)). |
| **Reviews due** | Shown only when some of your questions are due; jumps to them (see [Per-question reviews](#per-question-reviews)). |
| **Weekly sweep** | A fast weekly flashcard pass over everything you've solved (see [Weekly sweep](#weekly-sweep)). |
| **Study plan** | Pick a timeline (1, 3, 6 or 12 months) and see what to study and skip in DSA, OOP, SQL, DBMS and OS, week by week (see [Study plan](#study-plan)). |
| **OOP in Java** | A 30-lesson course, from your first class to interview traps (see [OOP in Java](#oop-in-java)). |
| **SQL**, **DBMS**, **Operating Systems** | One course each, zero to interview-ready (see [SQL, DBMS and Operating Systems](#sql-dbms-and-operating-systems)). |
| **My notebook** | Read back everything you wrote on your solved problems (see [My notebook](#my-notebook)). |
| **Notes** | Reference notes on DSA patterns and Java; opens in a new tab from the tracker (see [Notes](#notes)). |
| **How to use** | This page. |
| **Your data** | Export, import and sync (see [Your data](#your-data) and [Sync across devices](#sync-across-devices)). |
| **Settings** and the theme switch | Sheet, AI grading and completion rules (see [Settings](#settings)); light, dark or system theme. |

The progress ring at the top of the sidebar counts problems solved in your chosen sheet. On a desktop the **‹** button next to the app name collapses the sidebar to give the page more room, and **☰** brings it back; the choice is remembered. Each course has its own lesson list on the left that collapses the same way.

## Sheets

A *sheet* is the list of problems you're working through. Choose it in **Settings → Sheet**.

| Sheet | What it is |
|---|---|
| **Striver A2Z** (default) | The original 467-problem Striver A2Z sheet this tracker was built from. |
| **Full syllabus** | All 649 problems from every list. |
| **NeetCode 150 / NeetCode 250** | The NeetCode lists. |
| **LeetCode Top 150** | LeetCode's Top Interview 150. |
| **LeetCode 75** | LeetCode's 75-question study plan. |
| **Blind 75** | The classic 75-question list. |
| **Skip the hard ones / Most asked / Hard practice** | Slices of the full syllabus: Easy and Medium only, High or Very High interview frequency only, or Hard only. |
| **Custom** | Pick an interview-frequency floor and the difficulties you want. |

Under each option Settings shows how many problems it holds, how many you've solved, how many topics revision will cover, and any topics "dropped" because the sheet leaves them with fewer than 3 problems.

**What the sheet controls:**

- the progress figure in the sidebar and the **x/y · %** pill at the top right;
- which problems the list shows, plus the counts on every topic and pattern;
- the Pattern, Importance and Interview-frequency filter options;
- the Breakdown and the Topic map;
- which reviews count as due;
- what topic revision measures and quizzes you on.

To see problems outside your sheet without changing it, turn off the **"‹sheet› only"** toggle in the filter bar. Rows that are in your sheet then get a coloured left edge.

Switching sheet never deletes progress. A problem you solved stays solved under every sheet that includes it.

## The dashboard

- **Up next / Continue.** The first unsolved problem in the current list whose prerequisite topics are done (see [Prerequisites](#prerequisites-and-locks)). It respects your filters: filter to one pattern and Continue stays in that pattern.
- **Day streak, solved today, in this range.** Counts from your solve history.
- **Topic map.** A diagram of which topic to finish before which. Green means finished, yellow means started, and the numbers are solved/total in your sheet. Click the heading to open it.
- **Activity.** A GitHub-style calendar of the days you solved or revised. Use the arrows to move between years.
- **Breakdown.** Solved/total in your sheet by difficulty, importance, interview frequency and source list, plus how many problems you've starred.

## The problem list

Problems are grouped by **topic** (Arrays, Graphs…) and, inside each topic, by **pattern** (Two Pointers, Sliding Window…). Click a heading to expand it.

**Each row shows:**

- **E / M / H**: difficulty.
- **The title**: links to the problem.
- **LC · GFG · TUF**: the same problem on other sites, when there is more than one link.
- **Premium**: needs LeetCode Premium.
- **Source tags** (A2Z, NC150, NC250, B75, LC150, LC75): which lists include this problem.
- **🔒 Topic name**: this problem builds on a topic you haven't finished yet (see [locks](#prerequisites-and-locks)).
- **review in 3d / mastered / 🔔 Review due**: its per-question review schedule (see [Reviews](#per-question-reviews)).
- **▶ and 📖 icons**: a video solution and a written article, when available.
- **★**: star it to come back to later.
- **⌄**: expand it for details, your solution, notes and mistakes.

**In the expanded details:**

- estimated time, importance, interview frequency and the original Striver step;
- the next review date;
- links to the topic's pattern notes (they open in a new tab);
- **Solution**: your approach, pseudocode and code;
- **Notes**: six short fields (approach, key insight, common mistake, complexity, edge cases, reminder);
- **Mistakes**: your own list of things you got wrong, to read before re-solving. Each has *what went wrong* and *what to remember*. Both are multi-line boxes that grow as you type (Ctrl/⌘ + Enter saves), and saved mistakes can be edited (✎) or deleted.

Each **pattern** also has a **Pattern card** button: how to spot the pattern, the idea, the tricky part, a worked example and a Java template, then its core concepts, each with a concrete example. The same card opens before that pattern's flashcards in the weekly sweep. A 📖 icon opens the pattern's notes.

## Filters

The bar at the top of the list. On a phone, tap **Filters** to open it.

- **Search**: matches problem titles, topics and patterns.
- **Difficulty**: All, Easy, Medium or Hard.
- **Pattern**: only the patterns in your sheet, grouped by topic, each with its number of problems.
- **Status**: *To do* (unsolved), *Solved*, *Starred*, or *Due for review*.
- **Importance** and **Interview freq**: only the values your sheet actually has.
- **‹sheet› only**: on by default. Turn it off to also see problems outside your sheet.

The badge on **Filters** counts how many filters are active. When nothing matches, use **Clear filters**.

## Marking a problem done

Tick the checkbox. Unticking is always allowed.

**The completion gate.** By default, ticking a problem for the first time asks you to *show your work*: an approach plus pseudocode or code.

- **Without an API key** it only checks that you wrote something.
- **With an API key** (see [Settings](#settings)) your solution is graded first, and needs 70/100 to pass. If it passes, the tick lands and your six note fields are written for you from your solution. If grading fails, you see why and can try again. If the provider can't be reached, you decide: **Mark done anyway**.

The gate can be turned off in **Settings → Completion rules**.

**How did it go?** Every solve records one of:

- **Clean**: solved without help.
- **Took a hint**: needed a nudge.
- **Saw the solution**: looked at the answer.

The completion panel asks before the tick. A plain tick records *clean* and then offers the choice right away, so you can correct it. Only *took a hint* and *saw the solution* schedule reviews; a clean solve doesn't need one.

## Per-question reviews

A light spaced-repetition schedule for the questions you needed help with, so you can do them on your own next month.

**Which questions get reviews.** Only ones you solved after **taking a hint** or **seeing the solution**. A clean solve needs no review and never comes back.

**The schedule.** The question comes back after **1 day**, then **3, 7, 15, 30 and 60 days**.

**Doing a review.** When a review is due, re-solve the question *without looking at your old code*. Then click **🔔 Review due** on the row and choose how it went:

| You choose | What happens |
|---|---|
| **Clean** | Moves up to the next, longer interval. |
| **Took a hint** | Repeats the same interval. |
| **Saw the solution** | Starts again with a 1-day review. |

Passing the 60-day review **cleanly** makes the question **mastered**, and it stops coming back. A hint or the solution on the last step never counts as mastery.

**Where due reviews appear:**

- a banner on the dashboard with **Review now**, which shows only the due questions;
- a **Reviews due** count in the sidebar;
- the number in the browser tab title, e.g. *(3) DSA Tracker*;
- the **Status → Due for review** filter.

Only questions in your current sheet count.

**Changed your mind?** Expand a solved question that has no reviews and choose **Took a hint** or **Saw the solution** under *Needed help with this one?* to put it on the schedule. A question that already has reviews can be reviewed early from the same place.

**Unticking** a question clears its schedule.

## Topic revision

Separate from per-question reviews: a short graded quiz on a whole **topic**, so you remember the ideas and not just the answers.

**When it unlocks.** A topic becomes revisable at **75% solved** (counted within your sheet). From then on it's scheduled again after **7, 14, 30, 60 and 90 days**, each interval starting from your last pass.

**A session asks:**

- **4 fundamentals**: concept questions about the topic's patterns, e.g. *"When does sliding window NOT apply?"*;
- **3 of your solved problems**, recalled from memory: approach, pseudocode, complexity and edge cases;
- how confident you felt on each.

**Grading.** With an API key the answers are graded, and you need 70/100 to pass. A core concept scoring very low fails the session on its own. Concepts you were weak on are asked more often next time. Without a key you can mark the revision as done yourself; it's recorded as *not graded*.

**States on the Revision page:**

| State | Meaning |
|---|---|
| Not started / In progress | Below 75% solved. |
| Revision scheduled | Your next revision date is in the future. |
| Revision due | It's time to revise this topic. |
| Revision failed | Your last attempt didn't pass. Try again. |
| Mastered | Three passed revisions and 100% of the topic solved. |

**Blocking.** While a topic's revision is due, you can't tick *new* problems in that topic until you revise it. This only applies when a grader is configured. Turn it off in **Settings → Completion rules**.

**Revise any time.** Once you've solved at least 3 problems in a topic, you can start a revision whenever you like from the topic's header or the Revision page.

The **Fundamentals** topic (language basics, pattern printing) is never revised or blocked.

## Prerequisites and locks

Topics are ordered as a build-up. For example, Binary Search comes after Arrays, and Graphs come after Trees and Heaps. The topic map shows the whole graph.

- A topic counts as **done** when you've solved **75%** of it in your sheet.
- A topic whose prerequisites aren't done shows **🔒 after Arrays** in its header.
- A problem that also builds on another unfinished topic shows a **🔒 topic** chip.

**A lock never stops you.** You can open, solve and tick any problem at any time. A lock only suggests a better order, and **Continue** follows that order. Fundamentals never locks anything.

Don't want them? Turn off **Settings → Completion rules → Show prerequisite locks**. The chips disappear and Continue simply goes to the next unsolved problem.

## Notes

**Notes** in the sidebar opens written study notes. From the problem list they open in a new tab, so you keep your place.

- **DSA patterns**: one note per topic, covering when to use each technique, Java templates, complexity and common pitfalls, with diagrams.
- **Java for DSA**: input/output, strings, collections, comparators and bit tricks.
- **Java core / OOP**: OOP, the JVM and memory, generics and exceptions, modern Java, multithreading.

You can also open notes from:

- the **Pattern notes** chips inside each topic;
- the 📖 icon on each pattern heading;
- the note links in a problem's expanded details.

These are reference notes. Your own per-problem notes live on each problem row.

## My notebook

**My notebook** in the sidebar collects what *you* wrote, so you can read it back without opening problems one at a time. It's laid out like the problem list — topic, then pattern, then each problem you've solved in sheet order — and follows the sheet chosen in Settings.

- Pick a topic on the left (a dropdown on a phone), then open a pattern, or **Open all**.
- Three views, switched at the top (your choice is remembered in this browser):
  - **Cheat sheet**: one row per problem — the trick, your top trap, the complexity. A whole pattern in about a minute.
  - **Compact**: per problem, the insight, a short approach, your traps, the complexity and pseudocode. No code.
  - **Full notes**: everything — every note field, your approach, pseudocode, code and logged mistakes.
- Solved problems with nothing written show a one-line reminder instead.

It's read-only and separate from Topic revision: nothing here is graded or scheduled. Edit from the problem's row in the tracker.

## Weekly sweep

**Weekly sweep** in the sidebar is a fast pass over everything you've solved, built to be done once a week. The badge shows how many cards are due. The start page shows the cards due and a time estimate (about 8 seconds a card), overall and per topic.

For each pattern with something due:

1. **Pattern card**: read once. How to spot the pattern, the idea, the tricky part, a worked example and the template, then its key concepts with examples, and every trap you've written down for its problems, each once.
2. **Flashcards** — one per solved problem. The front is just the title: say the trick to yourself first, then **Reveal** (Space) to see your key insight and reminder. **More** (M) adds the compact card; **Full notes** (F) shows everything.
3. **Rate it** — **Blank** (1), **Fuzzy** (2) or **Knew it** (3).

Cards you know drop out: *Knew it* twice in a row moves a card to every 14 days, three times to every 28. *Fuzzy* or *Blank* brings it back next week, and blanks come first. Ratings save as you go, so you can stop (Esc) at any card and pick up later. The end screen lists the cards worth a re-solve.

A solved problem needs a key insight, reminder or approach written to become a card; the start page says how many don't have one. Like the notebook, the sweep is separate from Topic revision: nothing is graded, and it never blocks anything. Ratings are included in exports and merges.

## Study plan

**Study plan** in the sidebar turns the five skills (DSA, OOP, SQL, DBMS and OS) into one plan sized to the time you have.

**1. Pick a timeline.**

| Plan | For you if | DSA list it names |
|---|---|---|
| **1 month · Crash revision** | Your interview is within 5 weeks, and you've studied these once before | Blind 75 (or LeetCode 75) |
| **3 months · Interview soon** | Your interview is 2–4 months away | NeetCode 150 |
| **6 months · Strong foundation** | Placements are about 6 months away, or you're switching jobs | NeetCode 250 (or Striver A2Z) |
| **12 months · Deep engineer** | No deadline; you want to know what runs under your code | Striver A2Z |

Don't want a plan? Pick **No plan**: the courses lose their labels and you study in any order.

**2. Pick your skills.** Untick the skills your interviews don't test. The hours per week and per day recalculate, and weeks with nothing for your skills disappear. Above 35 hours a week the page warns you.

Hours show as a range wherever DSA is involved, for example "about 20–24 hours a week". The lower figure is the plan's estimate. The higher one is for solving the DSA problems for the first time, which takes about 1.6 times as long.

**Pick your DSA list.** The 1-month and 6-month plans offer two lists (for example NeetCode 250 or Striver A2Z); pick one under **DSA list**. If your Tracker follows a different list, a **Make the Tracker follow …** button (with the list's name) appears.

**3. Follow it.** Your plan starts the week you pick it. If it has no start date yet, press **Start week 1 today**. The page then says which week you are in, and marks that block **You are here**.

- **Next up** shows the first unfinished lesson in each skill and, for DSA, the next unsolved problem in the plan's list. Not in the mood for one? Press **Not now** to set it aside until you close the browser; **Bring back** shows it again.
- **Week by week** splits the plan into blocks of weeks. Each block lists its lessons and DSA topics with your progress, and ends with **By the end you can**: short timed self-tests you tick when you pass them. Blocks longer than 6 weeks also have a **Halfway** self-test. Fell behind or ahead? Press **Start again from this week** on any block to make it your current week.
- **Every topic** lists every lesson in every skill, including the ones your plan skips, with its label, hours and note.
- **Final revision** is the revision kit for the last days before an interview (about two weeks; in the 1-month plan, halve each row to fit week 4): DSA mocks, the three revision lessons, OOP and Computer Networks.
- **How to study** has the rules, the one-time setup and what these courses don't cover.

**The three labels.**

- *Do fully*: the whole lesson, labs and practice included.
- *Essentials only*: a box at the top of the lesson says exactly what to do, for example "rounds 1–2 only" or "the concepts and numericals; skip the C labs". Tick **I've done the essentials** in that box and the lesson counts as done for your plan. If you later switch to a plan that asks for the whole lesson, it shows as "essentials done, finish the rest" until its whole *Done when* list is ticked.
- *Skip for now*: faded in the lesson list, and **Previous / Next** jump over it. Ticks you add anyway still count, shown as "+N extra".

**The DSA sheet stays as it is.** The plan only names a list. The Tracker keeps following its own list until you press **Make the Tracker follow …** (or pick the list in **Settings → Sheet**). The plan's DSA numbers count the problems you've solved in its list either way.

**Progress comes from the courses.** SQL, DBMS and OS lessons are done when their *Done when* list is ticked. An OOP lesson is done when its items from the Mastery checklist are ticked. DSA counts problems solved on the Tracker. Switching plans never loses ticks.

## OOP in Java

**OOP in Java** in the sidebar is a full course: 31 lessons in nine modules, from classes, objects, memory and Strings through static, the four pillars, access control, abstract classes and interfaces, generics, lambdas and exceptions, collections and enums, to modern Java (records, sealed classes) and an interview module.

- **One lesson at a time.** The lesson list on the left groups lessons by module; on a phone it's a dropdown at the top. **Previous / Next** at the bottom walk the course in order.
- **Every lesson follows one story.** A scenario introduces the classes and their roles, and the same names appear in the story, the diagrams and the code.
- **Diagrams are linked to code.** Hover or tap a highlighted box, or a line chip such as *line 7* in the text, and the matching code lines light up. Clicking a chip scrolls to the code.
- **Steppers** walk processes that happen over time (what `new` does, constructor order, dispatch, a HashSet lookup, exceptions). Use **Next / Back** or the arrow keys.
- **Every output is real.** Each snippet was compiled and run; outputs and compiler errors are shown exactly as Java printed them. Guess before you look.
- **Interview module:** 42 predict-the-output traps, 30 questions with model answers, and a 38-item **Mastery checklist**.
- **Done when.** Each lesson ends with its items from the Mastery checklist. Ticking an item in the lesson or on the Mastery checklist page is the same tick. A lesson's dot turns **green when all its items are ticked**; an outlined dot means you've opened it. The counter at the top of the list shows how many lessons are done.
- **Your plan.** With a [study plan](#study-plan) picked, the lesson list tags lessons your plan skips, and **Previous / Next** jump over them.

## SQL, DBMS and Operating Systems

**SQL**, **DBMS** and **Operating Systems** each have their own page in the sidebar. Together they take you from zero to interview-ready and make you a stronger backend engineer:

| Course | What's inside |
|---|---|
| **SQL** | From your first `SELECT` to joins, grouping, subqueries, window functions and CTEs, the **15 SQL interview patterns** (each with a pattern card and a worked example), a LeetCode SQL 50 plan, theory and MySQL differences, then hard problems and antipatterns. |
| **DBMS** | ER modeling and normalization, B+ tree indexes and reading `EXPLAIN`, transactions, isolation levels, locking (optimistic vs pessimistic) and how ACID is implemented, a seat-booking project, schema-design drills, Postgres in production; then storage, the query optimizer, recovery, replication, sharding, CAP, caching and two capstone projects. |
| **Operating Systems** | What an OS does, C for Java developers, processes and `fork`, CPU scheduling with Gantt charts, memory and virtual memory, threads, locks, semaphores and deadlock, Java concurrency, files and I/O; then Linux for backend engineers and a capstone. |

**How each course is laid out.** Every course has an **Overview** with a roadmap of its modules and a table of all lessons (step, tier, hours and your plan's label), then the lessons in order:

- **Tier 1**: the foundation, and everything the interviews ask.
- **Revision**: one lesson per course with every must-answer interview question and a model answer, for the week before an interview.
- **Tier 2**: the deep-engineer lessons (internals, distributed data, Linux, capstones). Do these after Tier 1.

**How every lesson works.** The same layout as OOP in Java, plus a few extras:

- **One running example per lesson**, introduced in a scenario: for SQL, a 7-person company you load into PostgreSQL once and reuse in every lesson. The diagrams use that same example.
- **Flow diagrams and steppers.** Diagrams walk the scenario's actual rows, processes or pages. In SQL, a stepper shows the rows after each clause runs, with filtered rows struck out. Steppers move with **Next / Back** or the arrow keys.
- **Real outputs.** SQL ran on PostgreSQL 18, C and Java programs were compiled and run. Output that needs Linux, and couldn't be run on a Mac, is labelled as a sample.
- **Traps and interview questions.** Red cards hide the answer to a predict-the-output question. Interview answers are written in four layers: definition, mechanism, trade-off and a real-system example.
- **Practice.** A blue *Practice* box names the exact exercises to do next (SQLBolt lessons, pgexercises sections, LeetCode numbers, OSTEP chapters and simulator commands).
- **Done when.** Each lesson ends with a checklist of concrete tests. Tick them as you pass them. A lesson's dot turns **green only when every item is ticked**; an outlined dot means you've opened it. When your plan says *Essentials only*, ticking **I've done the essentials** turns it green too. The counter at the top of the lesson list shows how many lessons are complete.

**Your plan on every page.** With a [study plan](#study-plan) picked, each lesson's header says what your plan asks (*Do fully*, *Essentials only* or *Skip for now*), the lesson list tags *Essentials* and *Skip* lessons, and **Previous / Next** jump over skipped ones. Without a plan you see every lesson as it is. Whatever the plan, do the **revision kit** in your plan's final revision block (the Interview-ready checkpoint in the 12-month plan).

**Setting up.** The SQL and DBMS lessons run on PostgreSQL on your own computer; the first SQL lesson sets it up in five minutes. The OS labs run in an Ubuntu virtual machine; the OS *Set up your Linux lab* lesson shows how. The Study plan's *How to study* view lists every tool. Give each course its own database schema so their tables never clash.

## Your data

Everything is stored in this browser's local database. Clearing site data or switching browsers or devices loses it, unless you have a backup.

- **Export backup** (sidebar): downloads everything as a JSON file, including progress, solutions, notes, mistakes, review schedules, revision history and settings. Your API key is never included.
- **Import backup**: replaces your current data with a backup file. **Undo import** restores what you had just before.
- **Advanced — merge a backup** (bottom of the tracker page): combines a backup from another device with this one instead of replacing it. A problem solved in either copy stays solved, differing notes are kept side by side, and review schedules and revision history are combined.
- **Course progress follows the same rules.** The lessons you've opened, your *Done when* ticks, the OOP Mastery checklist, your chosen study plan and its self-test ticks are in every backup and in sync. **Import backup** replaces them, **Undo import** puts them back, and merging keeps ticks from both copies. When both copies have a study plan, the one picked most recently wins. A backup made before course progress was included has none, so importing it leaves yours as it is.

## Sync across devices

Keeps your laptop and phone in step through one file in a **secret gist on your own GitHub account**. There's no server or database behind the app; your browser talks to GitHub directly.

**Set it up once per device:**

1. **Sync devices** in the sidebar (or **Settings → Sync across devices**) → **Create a GitHub token**. Tick only **gist**, pick a long expiry, generate, copy.
2. Paste it and **Connect**. The first device creates the gist; any later device finds it and merges.
3. On your other device, open the tracker and paste the same token.

**After that it's automatic:** when the app opens, a few seconds after any change, when you come back to the tab and when the network returns. The sidebar shows *Synced 2 min ago*; tap it to sync right away.

Good to know:

- **It only ever adds**, using the same merge as *merge a backup*: a problem solved or a course item ticked on either device stays that way, notes are combined, ratings and reviews keep the latest, and the most recently picked study plan wins. So **un-doing** doesn't carry over: un-ticking a problem or a course item, or deleting a mistake, comes back on the next sync, even with one device. **Import backup** and **Undo import** can't remove what the gist already has either; their confirm says so while sync is on.
- **Settings stay per device**: theme, sheet, AI provider and key.
- **Your typing is safe**: if changes arrive while you're typing in a box, they wait until you leave it.
- **Privacy**: the token is saved only in that browser, never in exports or the gist. Your AI key is never uploaded. A secret gist is unlisted — readable only by someone with its exact link — so don't share that link.
- **Disconnect this device** (Settings) stops syncing there; your progress and the gist stay as they are. To stop everywhere, delete the gist or the token on GitHub.

## Settings

Open **Settings** from the sidebar.

- **Sheet**: which list you're working through (see [Sheets](#sheets)).
- **Evaluation provider**: choose Gemini or Groq, a model and your own API key, used to grade solutions and topic revisions. The key stays in this browser and is only ever sent to that provider. Use a key just for this app.
- **Theme** isn't in Settings: switch light, dark or system from the sidebar.
- **Completion rules**:
  - *Require pseudocode or code before marking a question done*: the completion gate.
  - *Block new completions in a topic while its revision is due*: the topic-revision block.
  - *Show prerequisite locks*: the 🔒 chips and the order Continue follows.

## FAQ

**Why does the top-right say 78/467 when there are 649 problems?** It counts your chosen sheet. Choose *Full syllabus* to count all 649.

**I solved something on another list. Is it lost when I switch sheets?** No. Progress belongs to the problem, not the sheet.

**A topic says "after Arrays". Can I still do it?** Yes. Locks are suggestions only.

**What's the difference between a review and a revision?** A *review* is re-solving one question you needed help with, on a 1-to-60-day schedule. A *revision* is a graded quiz on a whole topic once you've done 75% of it.

**Is there an order for SQL, DBMS and OS?** Yes. Pick a plan on the **Study plan** page and open **Week by week**. It puts OS concurrency before database transactions, so you learn locks once, and ends with a revision block (in the 12-month plan, the Interview-ready checkpoint).

**My interview is in 6 weeks. What do I skip?** Pick the **1 month** or **3 months** plan on the **Study plan** page and untick the skills your interviews don't test. **Every topic** shows what to do fully, what to do only the essentials of, and what to skip.

**Does picking a plan change my Tracker?** No. The plan only names a DSA list. The Tracker keeps following the sheet you chose in **Settings → Sheet** until you change it there.

**Do my course ticks sync to my phone?** Yes, once [sync](#sync-across-devices) is on. Opened lessons, *Done when* ticks, the OOP Mastery checklist, your study plan and its self-test ticks sync with your problem progress. Like problems, a tick on either device stays ticked, so an un-tick comes back on the next sync. Without sync, export a backup and import it on the other device.

**Do I need an API key?** No. Without one, everything works except AI grading: the completion gate only checks that you wrote something, and you mark revisions as done yourself.
