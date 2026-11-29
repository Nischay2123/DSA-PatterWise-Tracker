import { lazy, Suspense, useEffect, useState } from "react";
import questionsData from "../data/questions.json";
import { Dashboard } from "./components/Dashboard";
import { Drawer } from "./components/Drawer";
import { Filters } from "./components/Filters";
import { Icon } from "./components/Icon";
import { MergeImport } from "./components/MergeImport";
import { BrandMark, SidebarContent } from "./components/Sidebar";
import { SettingsPanel } from "./components/SettingsPanel";
import { RevisionDashboard } from "./components/revision/Dashboard";
import { SessionShell } from "./components/revision/SessionShell";
import { TopicList } from "./components/TopicList";
import { NotesPanel } from "./components/NotesPanel";
import { NotebookPage } from "./components/NotebookPage";
import { SweepPage, sweepDeckFor } from "./components/SweepPage";
import { GuidePage } from "./components/GuidePage";
import { FiltersContext, StoreContext, useProgressStore } from "./context";
import { downloadBackupFile } from "./persistence/backup";
import { goalScoped, isFullGoal, resolveGoal } from "./revision/goal";
import { dueIds } from "./revision/questionReview";
import { countDone, getState, hasBackupV2, isProblemVisible, todayISO, v2ProgressToV1Store } from "./store";
import { SyncContext, useGistSync } from "./sync/useGistSync";
import { useFilterAccordions } from "./useFilterAccordions";
import { useTheme } from "./useTheme";
import { useHash } from "./useHash";
import { usePersistentFlag } from "./usePersistentFlag";
import type { FilterState, QuestionData } from "./types";

// The courses ship their own lessons + highlighter: only load them when opened.
const CoursePage = lazy(() => import("./components/CoursePage"));
const PlanPage = lazy(() => import("./components/PlanPage"));

const DATA = questionsData as QuestionData;
const ALL_PROBLEMS = DATA.topics.flatMap((t) => t.patterns.flatMap((p) => p.problems));
const ALL_PROBLEMS_WITH_CONTEXT = DATA.topics.flatMap((t) =>
  t.patterns.flatMap((p) => p.problems.map((q) => ({ problem: q, topicName: t.name, patternName: p.name })))
);

const DEFAULT_FILTERS: FilterState = {
  search: "",
  difficulty: "All",
  importance: "All",
  freq: "All",
  hideCompleted: false,
  reviseOnly: false,
  // A goal drives the page the way a filter does: picking one re-scopes the
  // list, the counts and the topic rows immediately. Inert under the default
  // goal, which matches every problem.
  goalOnly: true,
};

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function jumpToProblem(id: string) {
  const row = document.querySelector<HTMLElement>(`.problem-row[data-id="${id}"]`);
  if (!row) return;
  let node: HTMLElement | null = row.parentElement;
  while (node) {
    if (node.tagName === "DETAILS") (node as HTMLDetailsElement).open = true;
    node = node.parentElement;
  }
  row.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  row.classList.remove("just-jumped");
  void row.offsetWidth; // restart the highlight if the same row is targeted twice
  row.classList.add("just-jumped");
}

function LoadingScreen() {
  return (
    <div className="grid h-screen place-items-center">
      <div className="flex flex-col items-center gap-3 text-muted text-body">
        <BrandMark className="size-11 motion-safe:animate-pulse" />
        Loading your progress…
      </div>
    </div>
  );
}

function ErrorScreen({ error }: { error: string | null }) {
  const exportRaw = () => {
    const raw = localStorage.getItem("dsa-tracker-progress");
    if (raw) downloadBackupFile(raw);
  };
  return (
    <div className="mx-auto mt-20 max-w-panel px-5">
      <div className="card p-6 text-center shadow-panel">
        <span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-hard-soft text-hard">
          <Icon name="alert" className="size-5" />
        </span>
        <h1 className="text-title font-bold mb-2">Couldn't load your progress</h1>
        <p className="text-body text-muted mb-2">
          Something went wrong migrating your saved data, so nothing was overwritten. Your original progress is still
          safe in this browser.
        </p>
        {error && (
          <p className="card-inset mb-4 p-2 font-mono text-caption text-muted break-words">{error}</p>
        )}
        <button type="button" onClick={exportRaw} className="btn btn-primary mx-auto">
          <Icon name="download" className="size-4" />
          Export raw progress as JSON
        </button>
      </div>
    </div>
  );
}

export function App() {
  const { store, dispatch, importNonce, status, bootError, v2Store, dispatchV2 } = useProgressStore();
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [backupExists, setBackupExists] = useState(() => hasBackupV2());
  const [hash, navigate] = useHash();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [railOpen, setRail] = usePersistentFlag("rail_open", true);
  // Same two steps as a merge import: the merged store replaces both the v2
  // store and the v1 view the list reads from.
  const sync = useGistSync({
    ready: status === "ready",
    v2Store,
    apply: (merged) => {
      dispatchV2({ type: "REPLACE_STORE", store: merged });
      dispatch({ type: "IMPORT", store: v2ProgressToV1Store(merged) });
    },
  });

  // Everything on the page -- headline figure, list, breakdown, due reviews --
  // follows the sheet chosen in Settings. Only Full syllabus keeps all 649.
  const goal = resolveGoal(v2Store.settings);
  const goalProblems = isFullGoal(goal) ? ALL_PROBLEMS : goalScoped(ALL_PROBLEMS, goal);
  const overallDone = countDone(goalProblems, store);
  const overallTotal = goalProblems.length;
  const overallPct = overallTotal ? Math.round((overallDone / overallTotal) * 100) : 0;

  const goalIds = new Set(goalProblems.map((p) => p.id));
  const sweepDue = sweepDeckFor(v2Store).reduce((n, t) => n + t.due, 0);
  const allDue = dueIds(v2Store, todayISO());
  const due = isFullGoal(goal) ? allDue : new Set([...allDue].filter((id) => goalIds.has(id)));
  const visibleCount = ALL_PROBLEMS_WITH_CONTEXT.filter(({ problem, topicName, patternName }) =>
    isProblemVisible(problem, getState(store, problem.id), filters, { topicName, patternName, goal, due })
  ).length;

  // Per-question reviews due today, in the tab title so they're visible from
  // another tab.
  useEffect(() => {
    document.title = due.size ? `(${due.size}) DSA Tracker` : "DSA Tracker";
  }, [due.size]);

  const refreshBackup = () => setBackupExists(hasBackupV2());

  useFilterAccordions(filters);
  // Gated on `ready`: before boot, v2Store holds the default "system", and
  // applying that would strip the data-theme index.html's head script just
  // set -- causing the very flash that script exists to prevent.
  useTheme(status === "ready" ? v2Store.settings.theme : null);

  // A course lesson opens at the top. Done here on navigation, not in
  // CoursePage: a sync or import remounts that page and mustn't move you.
  useEffect(() => {
    if (/^#\/(?:core\/)?(?:oop-java|sql|dbms|os)\b/.test(hash)) window.scrollTo(0, 0);
  }, [hash]);

  if (status === "loading") return <LoadingScreen />;
  if (status === "error") return <ErrorScreen error={bootError} />;

  const sessionMatch = /^#\/revision\/(.+)$/.exec(hash);
  const sessionTopic = sessionMatch ? DATA.topics.find((t) => t.id === decodeURIComponent(sessionMatch[1])) : null;

  if (!sessionTopic && /^#\/revision\/?$/.test(hash)) {
    return (
      <StoreContext.Provider value={{ store, dispatch, v2Store, dispatchV2 }}>
        <RevisionDashboard
          topics={DATA.topics}
          onExit={() => navigate("#/tracker")}
          onStartRevision={(topicId) => navigate(`#/revision/${encodeURIComponent(topicId)}`)}
        />
      </StoreContext.Provider>
    );
  }

  if (sessionTopic) {
    return (
      <StoreContext.Provider value={{ store, dispatch, v2Store, dispatchV2 }}>
        <SessionShell
          topic={sessionTopic}
          onExit={() => navigate("#/tracker")}
          onOpenSettings={() => {
            setSettingsOpen(true);
            navigate("#/tracker");
          }}
        />
      </StoreContext.Provider>
    );
  }

  const notesMatch = /^#\/notes(?:\/(.+))?$/.exec(hash);
  const guide = /^#\/guide\/?$/.test(hash);
  const notebookMatch = /^#\/notebook(?:\/(.+))?$/.exec(hash);
  const sweepMatch = /^#\/sweep(?:\/(.+))?$/.exec(hash);
  // #/core/<course>/<lesson> was the address when the three courses shared one page; it still works.
  const courseMatch = /^#\/(?:core\/)?(oop-java|sql|dbms|os)(?:\/([\w-]+))?\/?$/.exec(hash);
  const planMatch = courseMatch ? null : /^#\/(?:plan|core(?:\/plan)?)(?:\/([\w-]+))?\/?$/.exec(hash);
  const courseId = courseMatch ? (courseMatch[1] === "oop-java" ? "oop" : (courseMatch[1] as "sql" | "dbms" | "os")) : null;

  const goto = (h: string) => {
    setNavOpen(false);
    navigate(h);
  };

  const showDue = () => {
    setFilters({ ...DEFAULT_FILTERS, dueOnly: true });
    goto("#/tracker");
    requestAnimationFrame(() => document.getElementById("problems")?.scrollIntoView({ behavior: "smooth" }));
  };

  const sidebar = (showBrand: boolean) => (
    <SidebarContent
      onCollapse={showBrand ? () => setRail(false) : undefined}
      route={guide ? "guide" : planMatch ? "plan" : courseId ? courseId : notesMatch ? "notes" : notebookMatch ? "notebook" : sweepMatch ? "sweep" : "tracker"}
      sweepDue={sweepDue}
      dueCount={due.size}
      onShowDue={showDue}
      showBrand={showBrand}
      onNavigate={goto}
      done={overallDone}
      total={overallTotal}
      backupExists={backupExists}
      onBackupChange={refreshBackup}
      onOpenSettings={() => {
        setNavOpen(false);
        setSettingsOpen(true);
      }}
    />
  );

  return (
    <StoreContext.Provider value={{ store, dispatch, v2Store, dispatchV2 }}>
      <SyncContext.Provider value={sync}>
      <FiltersContext.Provider value={{ filters, setFilters }}>
        {/* The whole chrome moved out of the top of the screen and into a
            persistent left rail. On a phone the rail becomes a drawer and
            only a slim app bar remains, which is a whole row of vertical
            space back on the smallest screen. */}
        <div className={railOpen ? "lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]" : undefined}>
          {railOpen ? (
            <aside className="hidden lg:block sticky top-0 h-screen overflow-y-auto border-r border-border bg-surface/70 backdrop-blur-xl">
              {sidebar(true)}
            </aside>
          ) : (
            <button
              type="button"
              className="hidden lg:grid fixed top-3 left-3 z-40 icon-btn bg-surface border border-border shadow-panel"
              aria-label="Open sidebar"
              title="Open sidebar"
              onClick={() => setRail(true)}
            >
              <Icon name="menu" className="size-5" />
            </button>
          )}

          <div className={railOpen ? "min-w-0" : "min-w-0 lg:pl-12"}>
            {/* Mobile app bar. Desktop gets no top chrome at all — the rail
                already carries identity, progress and every action. */}
            <div className="lg:hidden sticky top-0 z-30 flex items-center gap-2 h-13 px-3 border-b border-border bg-bg/85 backdrop-blur-xl">
              <button
                type="button"
                className="icon-btn"
                aria-label="Open navigation"
                aria-expanded={navOpen}
                onClick={() => setNavOpen(true)}
              >
                <Icon name="menu" className="size-5" />
              </button>
              <BrandMark className="size-7" />
              <span className="font-display text-body font-bold tracking-tight">DSA Tracker</span>
              <span className="ml-auto pill bg-accent-soft text-accent tabular-nums">
                {overallDone}/{overallTotal} · {overallPct}%
              </span>
            </div>

            {guide ? (
              <main className="mx-auto w-full max-w-shell px-3 md:px-6 pt-5 pb-20">
                <GuidePage />
              </main>
            ) : courseId && courseMatch ? (
              <main className="mx-auto w-full max-w-shell px-3 md:px-6 pt-5 pb-20">
                <Suspense fallback={<p className="text-caption text-muted">Loading the course…</p>}>
                  <CoursePage key={`${courseId}/${importNonce}`} courseId={courseId} lessonId={courseMatch[2]} onNavigate={goto} />
                </Suspense>
              </main>
            ) : planMatch ? (
              <main className="mx-auto w-full max-w-shell px-3 md:px-6 pt-5 pb-20">
                <Suspense fallback={<p className="text-caption text-muted">Loading the plan…</p>}>
                  <PlanPage key={importNonce} view={planMatch[1]} />
                </Suspense>
              </main>
            ) : sweepMatch ? (
              <main className="mx-auto w-full max-w-shell px-3 md:px-6 pt-5 pb-20">
                <SweepPage
                  key={sweepMatch[1] ?? "home"}
                  scope={sweepMatch[1] && decodeURIComponent(sweepMatch[1])}
                  onNavigate={goto}
                />
              </main>
            ) : notebookMatch ? (
              <main className="mx-auto w-full max-w-shell px-3 md:px-6 pt-5 pb-20">
                <NotebookPage
                  topicId={notebookMatch[1] && decodeURIComponent(notebookMatch[1])}
                  onNavigate={goto}
                />
              </main>
            ) : notesMatch ? (
              <main className="mx-auto w-full max-w-shell px-3 md:px-6 pt-5 pb-20">
                <NotesPanel noteId={notesMatch[1] && decodeURIComponent(notesMatch[1])} onNavigate={goto} />
              </main>
            ) : (
            <>
            <div className="sticky top-13 lg:top-0 z-20 border-b border-border bg-bg/85 backdrop-blur-xl">
              <div className="mx-auto w-full max-w-shell px-3 md:px-6">
                <Filters />
              </div>
              {/* Overall progress as the toolbar's bottom border: the track IS
                  the border, so it costs no vertical space at all. */}
              <div className="h-[2px] w-full bg-border" role="presentation">
                <div
                  className="h-full bg-progress transition-[width] duration-500"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
            </div>

            <main className="mx-auto w-full max-w-shell px-3 md:px-6 pt-5 pb-20">
              {due.size > 0 && !filters.dueOnly && (
                <div className="card mb-3 flex items-center gap-3 flex-wrap px-4 py-3 border-accent-line bg-accent-soft">
                  <Icon name="bell" className="size-4 text-accent shrink-0" />
                  <p className="text-body m-0 min-w-0 flex-1">
                    <b>
                      {due.size} question{due.size === 1 ? "" : "s"}
                    </b>{" "}
                    due for review. Re-solve each without looking at your old code, then say how it went.
                  </p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={showDue}>
                    Review now
                    <Icon name="arrowRight" className="size-3.5" />
                  </button>
                </div>
              )}
              <Dashboard allProblems={goalProblems} topics={DATA.topics} onContinue={jumpToProblem} />

              <div id="problems" className="flex items-center gap-2 mt-7 mb-2.5 scroll-mt-32">
                <h2 className="font-display text-title font-bold m-0">Problems</h2>
                <span className="chip tabular-nums">{visibleCount} shown</span>
              </div>

              <TopicList key={importNonce} topics={DATA.topics} />

              {visibleCount === 0 && (
                <div className="card grid place-items-center gap-2 py-14 text-center">
                  <span className="grid size-10 place-items-center rounded-xl bg-sunken text-faint">
                    <Icon name="search" className="size-5" />
                  </span>
                  <p className="text-body text-muted m-0">No problems match these filters.</p>
                  <button type="button" className="btn btn-sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
                    <Icon name="x" className="size-3.5" />
                    Clear filters
                  </button>
                </div>
              )}

              <footer className="mt-10 border-t border-border pt-5 text-center text-caption text-muted">
                <p className="m-0 flex items-center justify-center gap-1.5">
                  <Icon name="alert" className="size-3.5 shrink-0" />
                  Progress is saved in this browser. Turn on Sync devices in the sidebar to share it with your other devices, and export now and then as a backup.
                </p>
                <MergeImport onBackupChange={refreshBackup} />
              </footer>
            </main>
            </>
            )}
          </div>
        </div>

        <Drawer
          open={navOpen}
          onClose={() => setNavOpen(false)}
          side="left"
          title="DSA Tracker"
          icon={<Icon name="layers" className="size-4" />}
        >
          {sidebar(false)}
        </Drawer>

        <Drawer
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          title="Settings"
          icon={<Icon name="settings" className="size-4" />}
        >
          <SettingsPanel />
        </Drawer>
      </FiltersContext.Provider>
      </SyncContext.Provider>
    </StoreContext.Provider>
  );
}
