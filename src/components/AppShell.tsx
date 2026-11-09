import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Leaf,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  Utensils,
} from "lucide-react";
import { formatDate } from "../lib/dates";
import type { Category } from "../lib/meals";
import type { Path } from "../lib/ui";
import { categoryLabels } from "./MealEditor";

interface Props {
  path: string;
  category?: Category;
  today: string;
  resolvedTheme: "light" | "dark";
  storageError: string | null;
  known: boolean;
  onNavigate: (path: Path, date?: string) => void;
  onThemeToggle: () => void;
  onAdd: () => void;
  children: ReactNode;
}
const nav = [
  { path: "/" as Path, label: "Today", Icon: Sun },
  { path: "/planner" as Path, label: "Planner", Icon: CalendarDays },
  { path: "/meals" as Path, label: "Meals", Icon: Utensils },
  { path: "/breakfast" as Path, label: "Breakfast", Icon: Coffee },
  { path: "/lunch" as Path, label: "Lunch", Icon: Sun },
  { path: "/dinner" as Path, label: "Dinner", Icon: Moon },
  { path: "/snacks" as Path, label: "Snacks", Icon: Cookie },
];
export function AppShell({
  path,
  category,
  today,
  resolvedTheme,
  storageError,
  known,
  onNavigate,
  onThemeToggle,
  onAdd,
  children,
}: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const main = useRef<HTMLElement>(null);
  const oldPath = useRef(path);
  const title =
    path === "/"
      ? "Today"
      : path === "/planner"
        ? "Planner"
        : path === "/meals"
          ? "Meals"
          : path === "/settings"
            ? "Settings"
            : category
              ? category === "snack"
                ? "Snacks"
                : categoryLabels[category]
              : "Page not found";
  const hour = new Date().getHours();
  const descriptions: Record<Category, string> = {
    breakfast: "A good start, your way.",
    lunch: "A little break. Something good.",
    dinner: "Something to look forward to.",
    snack: "For the little in-between moments.",
  };
  useEffect(() => {
    document.title = `${title} — On My Plate`;
    if (oldPath.current !== path) {
      main.current?.focus({ preventScroll: true });
      window.scrollTo?.({ top: 0, behavior: "instant" });
      oldPath.current = path;
    }
  }, [path, title]);
  function follow(e: MouseEvent<HTMLAnchorElement>, target: Path) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return;
    e.preventDefault();
    onNavigate(target, target === "/" ? today : undefined);
  }
  function link(item: (typeof nav)[number]) {
    const Icon = item.Icon;
    return (
      <a
        key={item.path}
        href={item.path}
        className={`nav-link ${path === item.path ? "active" : ""}`}
        aria-label={item.label}
        aria-current={path === item.path ? "page" : undefined}
        title={collapsed ? item.label : undefined}
        onClick={(e) => follow(e, item.path)}
      >
        <Icon size={19} />
        <span>{item.label}</span>
      </a>
    );
  }
  return (
    <div
      className={`app-shell screen-${path === "/" ? "today" : category ? "category" : title.toLowerCase().replaceAll(" ", "-")} ${collapsed ? "sidebar-collapsed" : ""}`}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Sidebar">
        <a
          className="brand"
          href="/"
          aria-label="On My Plate home"
          onClick={(e) => follow(e, "/")}
        >
          <span className="brand-mark">
            <Utensils size={18} />
          </span>
          <span>
            On My Plate<span className="brand-period">.</span>
          </span>
        </a>
        <button
          className="sidebar-collapse icon-button"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? (
            <PanelLeftOpen size={18} />
          ) : (
            <PanelLeftClose size={18} />
          )}
        </button>
        <div className="workspace-label">
          <span className="workspace-symbol">P</span>
          <span>
            My personal space<small>A little less wondering.</small>
          </span>
        </div>
        <nav aria-label="Main navigation">
          <span className="nav-section-label">YOUR SPACE</span>
          {nav.slice(0, 3).map(link)}
          <span className="nav-section-label meals-nav-label">MY MEALS</span>
          {nav.slice(3).map(link)}
        </nav>
        <div className="sidebar-bottom">
          {link({ path: "/settings", label: "Settings", Icon: Settings })}
          <div className="sidebar-note">
            <ShieldCheck size={16} />
            <span>
              Simple. Personal. Yours.<small>Saved on this device.</small>
            </span>
          </div>
        </div>
      </aside>
      <div className="main-layout">
        <header className="app-topbar">
          <div className="breadcrumb">
            <span className="desktop-breadcrumb">
              My personal space
              <ChevronRight size={13} />
            </span>
            <span>{title}</span>
          </div>
          <div className="mobile-context">
            {category ? (
              <a
                href="/meals"
                className="ios-back"
                onClick={(e) => follow(e, "/meals")}
              >
                <ChevronLeft size={21} />
                Meals
              </a>
            ) : (
              <a
                className="mobile-brand"
                href="/"
                onClick={(e) => follow(e, "/")}
              >
                <span className="mini-plate" />
                on my plate<span>.</span>
              </a>
            )}
          </div>
          <div className="topbar-actions">
            <span className="save-status">
              <i className={storageError ? "unsaved-dot" : "saved-dot"} />
              {storageError ? "Unsaved changes" : "Saved on this device"}
            </span>
            <button
              className="icon-button theme-toggle"
              aria-label={`Switch to ${resolvedTheme === "light" ? "dark" : "light"} mode`}
              title={`Switch to ${resolvedTheme === "light" ? "dark" : "light"} mode`}
              onClick={onThemeToggle}
            >
              {resolvedTheme === "light" ? (
                <Moon size={20} />
              ) : (
                <Sun size={20} />
              )}
            </button>
          </div>
        </header>
        <main
          className="main-content"
          id="main-content"
          ref={main}
          tabIndex={-1}
        >
          <div className="page-header">
            <div>
              {path === "/" && (
                <p className="greeting">
                  Good{" "}
                  {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}
                </p>
              )}
              <h1>{title}</h1>
              <p className="page-subtitle">
                {path === "/" ? (
                  <time dateTime={today}>
                    {formatDate(today, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                  </time>
                ) : category ? (
                  descriptions[category]
                ) : path === "/planner" ? (
                  "A little planning goes a long way."
                ) : path === "/meals" ? (
                  "Your meals. Your favourites."
                ) : path === "/settings" ? (
                  "Make yourself at home."
                ) : (
                  "Let’s find your plate."
                )}
              </p>
            </div>
            {known && path !== "/settings" && path !== "/meals" && (
              <button
                className="button primary page-add"
                aria-label={
                  category
                    ? `Add ${category === "snack" ? "snack" : category.toLowerCase()}`
                    : "Add meal"
                }
                onClick={onAdd}
              >
                <Plus size={24} />
                <span>
                  {category
                    ? `Add ${category === "snack" ? "snack" : category}`
                    : "Add meal"}
                </span>
              </button>
            )}
          </div>
          <div key={path} className="page-content">
            {children}
          </div>
          <footer className="page-footer">
            <span>
              <Leaf size={14} />A little less wondering what to eat.
            </span>
            <button onClick={() => onNavigate("/settings")}>
              <ShieldCheck size={14} />
              Your data stays with you.
            </button>
          </footer>
        </main>
      </div>
      <nav className="mobile-navigation" aria-label="Mobile navigation">
        {[
          { path: "/" as Path, label: "Today", Icon: Sun },
          { path: "/planner" as Path, label: "Planner", Icon: CalendarDays },
          { path: "/meals" as Path, label: "Meals", Icon: Utensils },
          { path: "/settings" as Path, label: "Settings", Icon: Settings },
        ].map(({ path: target, label, Icon }) => (
          <a
            key={target}
            href={target}
            aria-current={
              path === target || (target === "/meals" && category)
                ? "page"
                : undefined
            }
            onClick={(e) => follow(e, target)}
          >
            <Icon
              size={24}
              strokeWidth={
                path === target || (target === "/meals" && category)
                  ? 2.2
                  : 1.65
              }
            />
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
