import { useStore } from "../context";
import { cx } from "../cx";
import { GOAL_PRESETS, goalPresetId, isFullGoal, resolveGoal } from "../revision/goal";
import type { Theme } from "../useTheme";
import { Icon, type IconName } from "./Icon";
import { ImportExport } from "./ImportExport";
import { Ring } from "./Ring";
import { SyncStatusItem } from "./SyncSettings";

const THEMES: { id: Theme; label: string; icon: IconName }[] = [
  { id: "light", label: "Light", icon: "sun" },
  { id: "dark", label: "Dark", icon: "moon" },
  { id: "system", label: "System", icon: "monitor" },
];

// The courses and the plan that ties them to the DSA sheet.
const LEARN: { route: "plan" | "oop" | "sql" | "dbms" | "os"; hash: string; label: string; icon: IconName; title: string }[] = [
  { route: "plan", hash: "#/plan", label: "Study plan", icon: "target", title: "Pick a timeline: what to study and skip in DSA, OOP, SQL, DBMS and OS" },
  { route: "oop", hash: "#/oop-java", label: "OOP in Java", icon: "monitor", title: "Object-Oriented Programming in Java" },
  { route: "sql", hash: "#/sql", label: "SQL", icon: "code", title: "SQL from zero to the 15 interview patterns" },
  { route: "dbms", hash: "#/dbms", label: "DBMS", icon: "database", title: "Modeling, indexes, transactions, internals and scale" },
  { route: "os", hash: "#/os", label: "Operating Systems", icon: "cpu", title: "Processes, memory, concurrency, files and Linux" },
];

export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <span
      className={cx(
        "grid place-items-center rounded-lg bg-accent text-accent-fg shrink-0 shadow-panel",
        className
      )}
      aria-hidden="true"
    >
      <Icon name="layers" className="size-[55%]" />
    </span>
  );
}

function ThemeToggle() {
  const { v2Store, dispatchV2 } = useStore();
  const active: Theme =
    v2Store.settings.theme === "light" || v2Store.settings.theme === "dark" ? v2Store.settings.theme : "system";

  return (
    <div
      role="group"
      aria-label="Theme"
      className="flex gap-0.5 rounded-lg border border-border bg-bg p-0.5"
    >
      {THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          title={t.label}
          aria-label={t.label}
          aria-pressed={active === t.id}
          onClick={() => dispatchV2({ type: "SET_SETTINGS", patch: { theme: t.id } })}
          className={cx(
            "flex-1 grid place-items-center h-7 rounded-md border-0 cursor-pointer transition-colors",
            active === t.id
              ? "bg-accent text-accent-fg"
              : "bg-transparent text-muted hover:text-fg hover:bg-row-hover"
          )}
        >
          <Icon name={t.icon} className="size-3.5" />
        </button>
      ))}
    </div>
  );
}

// Shared by the desktop rail and the mobile navigation drawer, so the two can
// never drift into offering different actions.
export function SidebarContent({
  route,
  onNavigate,
  done,
  total,
  backupExists,
  onBackupChange,
  onOpenSettings,
  dueCount = 0,
  sweepDue = 0,
  onShowDue,
  showBrand = true,
  onCollapse,
}: {
  route: "tracker" | "revision" | "notes" | "notebook" | "sweep" | "guide" | "plan" | "oop" | "sql" | "dbms" | "os";
  /** Weekly-sweep cards due. */
  sweepDue?: number;
  /** Per-question reviews due today. */
  dueCount?: number;
  onShowDue?: () => void;
  onNavigate: (hash: string) => void;
  done: number;
  total: number;
  backupExists: boolean;
  onBackupChange: () => void;
  onOpenSettings: () => void;
  /** The drawer draws its own titled header, so it opts out of this one. */
  showBrand?: boolean;
  /** Desktop only: hides the rail. */
  onCollapse?: () => void;
}) {
  const { v2Store } = useStore();
  const pct = total ? done / total : 0;
  const goal = resolveGoal(v2Store.settings);
  const preset = GOAL_PRESETS.find((p) => p.id === goalPresetId(goal));
  const goalCaption = isFullGoal(goal) ? "problems solved" : `solved in ${preset?.label ?? "your goal"}`;

  return (
    <div className="flex min-h-full flex-col gap-5 p-4">
      {showBrand && (
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <div className="min-w-0">
            <div className="font-display text-head font-bold tracking-tight leading-tight">DSA Tracker</div>
            <div className="text-micro text-faint leading-tight">Practice &amp; spaced revision</div>
          </div>
          {onCollapse && (
            <button type="button" className="icon-btn ml-auto" aria-label="Collapse sidebar" title="Collapse sidebar" onClick={onCollapse}>
              <Icon name="chevronLeft" className="size-4" />
            </button>
          )}
        </div>
      )}

      {/* The overall figure was a 12px string wedged between the title and the
          buttons. It is the one number the whole app is about, so it gets to
          be the largest thing in the chrome. */}
      <div className="card p-3.5 flex items-center gap-3.5">
        <Ring pct={pct} size={62} stroke={6}>
          <span className="font-display text-head font-bold tabular-nums leading-none">
            {Math.round(pct * 100)}
            <span className="text-micro font-semibold text-muted">%</span>
          </span>
        </Ring>
        <div className="min-w-0">
          <div className="font-display text-title font-bold tabular-nums leading-none">
            {done}
            <span className="text-body font-medium text-faint">/{total}</span>
          </div>
          {/* Names the goal the figure above is measured against -- without
              it "0/143" is a number with no explanation. */}
          <div className="text-micro text-muted mt-1 truncate">{goalCaption}</div>
        </div>
      </div>

      <nav className="flex flex-col gap-0.5" aria-label="Sections">
        <button
          type="button"
          className="nav-item"
          aria-current={route === "tracker" ? "page" : undefined}
          onClick={() => onNavigate("#/tracker")}
        >
          <Icon name="layers" className="size-4" />
          Tracker
        </button>
        <button
          type="button"
          className="nav-item"
          aria-current={route === "revision" ? "page" : undefined}
          onClick={() => onNavigate("#/revision")}
        >
          <Icon name="repeat" className="size-4" />
          Revision
        </button>
        {dueCount > 0 && onShowDue && (
          <button type="button" className="nav-item" onClick={onShowDue} title="Show the questions due for review">
            <Icon name="bell" className="size-4" />
            Reviews due
            <span className="ml-auto pill bg-accent text-accent-fg tabular-nums">{dueCount}</span>
          </button>
        )}
        <button
          type="button"
          className="nav-item"
          aria-current={route === "sweep" ? "page" : undefined}
          onClick={() => onNavigate("#/sweep")}
          title="A fast weekly pass: pattern cards and flashcards"
        >
          <Icon name="flame" className="size-4" />
          Weekly sweep
          {sweepDue > 0 && <span className="ml-auto pill bg-accent-soft text-accent tabular-nums">{sweepDue}</span>}
        </button>
      </nav>

      <nav className="flex flex-col gap-0.5" aria-label="Learn">
        <span className="field-label px-2.5">Learn</span>
        {LEARN.map((item) => (
          <button
            key={item.route}
            type="button"
            className="nav-item"
            aria-current={route === item.route ? "page" : undefined}
            onClick={() => onNavigate(item.hash)}
            title={item.title}
          >
            <Icon name={item.icon} className="size-4" />
            {item.label}
          </button>
        ))}
      </nav>

      <nav className="flex flex-col gap-0.5" aria-label="Your notes">
        <button
          type="button"
          className="nav-item"
          aria-current={route === "notebook" ? "page" : undefined}
          onClick={() => onNavigate("#/notebook")}
          title="Read your notes, solutions and mistakes, topic by topic"
        >
          <Icon name="pencil" className="size-4" />
          My notebook
        </button>
        <button
          type="button"
          className="nav-item"
          aria-current={route === "notes" ? "page" : undefined}
          // From the tracker, notes open in a new tab so the list keeps its place.
          onClick={() => (route === "notes" ? onNavigate("#/notes") : window.open("#/notes", "_blank", "noopener"))}
        >
          <Icon name="book" className="size-4" />
          Notes
          {route !== "notes" && <Icon name="external" className="size-3.5 ml-auto text-faint" />}
        </button>
        <button
          type="button"
          className="nav-item"
          aria-current={route === "guide" ? "page" : undefined}
          onClick={() => onNavigate("#/guide")}
        >
          <Icon name="sparkle" className="size-4" />
          How to use
        </button>
      </nav>

      <div className="flex flex-col gap-0.5">
        <span className="field-label px-2.5">Your data</span>
        <ImportExport backupExists={backupExists} onBackupChange={onBackupChange} />
        <SyncStatusItem onOpenSettings={onOpenSettings} />
      </div>

      <div className="mt-auto flex flex-col gap-2 pt-2">
        <button type="button" className="nav-item" onClick={onOpenSettings}>
          <Icon name="settings" className="size-4" />
          Settings
        </button>
        <ThemeToggle />
      </div>
    </div>
  );
}
