import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  ChevronRight,
  Laptop,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import type { ThemePreference } from "../hooks/useTheme";

interface Props {
  theme: ThemePreference;
  onTheme: (theme: ThemePreference) => void;
  themeError: string | null;
  mealsCount: number;
  onExport: () => void;
  onImport: () => void;
  importing: boolean;
  storageError: string | null;
}

export function Settings({
  theme,
  onTheme,
  themeError,
  mealsCount,
  onExport,
  onImport,
  importing,
  storageError,
}: Props) {
  return (
    <div className="settings-page ios-settings">
      <section className="ios-section" aria-labelledby="appearance-title">
        <div className="ios-section-header">
          <h2 id="appearance-title" className="ios-section-title">
            Appearance
          </h2>
        </div>
        <div
          className="ios-group appearance-list"
          role="group"
          aria-label="Theme preference"
        >
          {(
            [
              { id: "light", label: "Light", Icon: Sun },
              { id: "dark", label: "Dark", Icon: Moon },
              { id: "system", label: "System", Icon: Laptop },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              className={`ios-row appearance-row ${theme === id ? "selected" : ""}`}
              aria-label={label}
              aria-pressed={theme === id}
              onClick={() => onTheme(id)}
            >
              <span className={`ios-row-icon settings-appearance-icon ${id}`}>
                <Icon size={21} strokeWidth={1.7} />
              </span>
              <span className="ios-row-copy">
                <span className="ios-row-title">{label}</span>
              </span>
              {theme === id && (
                <Check
                  size={21}
                  className="selected-check"
                  aria-hidden="true"
                />
              )}
            </button>
          ))}
        </div>
        <p className="ios-section-note">
          System follows your iPhone or device’s appearance.
        </p>
        {themeError && (
          <p className="form-error" role="alert">
            {themeError}
          </p>
        )}
      </section>

      <section className="ios-section" aria-labelledby="data-title">
        <div className="ios-section-header">
          <h2 id="data-title" className="ios-section-title">
            Your data
          </h2>
          <span className="ios-section-count">
            {mealsCount} {mealsCount === 1 ? "meal" : "meals"}
          </span>
        </div>
        <div className="ios-group settings-data-list">
          <button
            className="ios-row settings-data-row"
            aria-label="Export data"
            onClick={onExport}
          >
            <span className="ios-row-icon settings-data-icon">
              <ArrowDownToLine size={21} strokeWidth={1.7} />
            </span>
            <span className="ios-row-copy">
              <span className="ios-row-title">Export data</span>
              <span className="ios-row-detail">Download a JSON backup</span>
            </span>
            <ChevronRight size={18} className="ios-row-chevron" />
          </button>
          <button
            className="ios-row settings-data-row"
            aria-label={importing ? "Reading backup…" : "Import data"}
            onClick={onImport}
            disabled={importing}
            aria-busy={importing}
          >
            <span className="ios-row-icon settings-data-icon">
              <ArrowUpFromLine size={21} strokeWidth={1.7} />
            </span>
            <span className="ios-row-copy">
              <span className="ios-row-title">
                {importing ? "Reading backup…" : "Import data"}
              </span>
              <span className="ios-row-detail">Restore from a JSON backup</span>
            </span>
            <ChevronRight size={18} className="ios-row-chevron" />
          </button>
        </div>
        <p className="ios-section-note">
          You’ll review your backup before it replaces your plan.
        </p>
      </section>

      <div className={`storage-summary ${storageError ? "needs-backup" : ""}`}>
        <ShieldCheck size={19} strokeWidth={1.6} />
        <div>
          <strong>
            {storageError ? "Your plan needs a backup" : "Saved on this device"}
          </strong>
          <p>
            Your meals stay in this browser. They don’t sync between devices.
            Keep a backup before clearing browser data.
          </p>
        </div>
      </div>
      <div className="ios-settings-about">
        <span className="mini-plate" aria-hidden="true" />
        <span>
          On My Plate<small>A little less wondering what to eat.</small>
        </span>
      </div>
    </div>
  );
}
