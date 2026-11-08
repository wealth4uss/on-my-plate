import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  Database,
  Laptop,
  Monitor,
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
    <div className="settings-page">
      <section className="settings-section" aria-labelledby="appearance-title">
        <div className="settings-section-heading">
          <span className="section-icon">
            <Monitor size={19} />
          </span>
          <div>
            <h2 id="appearance-title">Make yourself at home</h2>
            <p>Choose how On My Plate looks on your device.</p>
          </div>
        </div>
        <div className="panel appearance-panel">
          <h3>Appearance</h3>
          <div
            className="theme-options"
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
                className={`theme-option ${id === theme ? "selected" : ""}`}
                aria-pressed={theme === id}
                onClick={() => onTheme(id)}
              >
                <span
                  className={`theme-preview preview-${id}`}
                  aria-hidden="true"
                >
                  <i />
                  <span>
                    <b />
                    <b />
                    <em />
                    <em />
                  </span>
                </span>
                <span className="theme-option-label">
                  <Icon size={15} />
                  {label}
                  {id === theme && <Check size={15} />}
                </span>
              </button>
            ))}
          </div>
          <p className="settings-hint">
            System follows your device’s light or dark appearance.
          </p>
          {themeError && (
            <p className="form-error" role="alert">
              {themeError}
            </p>
          )}
        </div>
      </section>
      <section className="settings-section" aria-labelledby="data-title">
        <div className="settings-section-heading">
          <span className="section-icon">
            <Database size={19} />
          </span>
          <div>
            <h2 id="data-title">Your meals, safely kept</h2>
            <p>Your plan belongs to you. Keep a copy whenever you like.</p>
          </div>
        </div>
        <div className="panel data-panel">
          <div className="local-storage-info">
            <span className="storage-icon">
              <ShieldCheck size={22} />
            </span>
            <div>
              <h3>
                {storageError
                  ? "Changes kept in this tab"
                  : "Stored on this device"}
              </h3>
              <p>
                {mealsCount} {mealsCount === 1 ? "meal" : "meals"} in your plan
              </p>
            </div>
            <span className="status-pill">
              {storageError ? "Backup needed" : "Local storage"}
            </span>
          </div>
          <p className="data-description">
            Meals are saved in this browser. They don’t automatically sync
            across browsers or devices. Export a backup to keep a copy or take
            your plan with you.
          </p>
          <div className="data-actions">
            <button className="data-action" onClick={onExport}>
              <span>
                <ArrowDownToLine size={19} />
              </span>
              <div>
                <strong>Export data</strong>
                <small>Download all your meals as a JSON backup.</small>
              </div>
              <ArrowDownToLine size={15} />
            </button>
            <button
              className="data-action"
              onClick={onImport}
              disabled={importing}
              aria-busy={importing}
            >
              <span>
                <ArrowUpFromLine size={19} />
              </span>
              <div>
                <strong>{importing ? "Reading backup…" : "Import data"}</strong>
                <small>Restore meals from a saved JSON backup.</small>
              </div>
              <ArrowUpFromLine size={15} />
            </button>
          </div>
          <p className="settings-hint">
            You’ll review the import before it replaces your plan. Your current
            meals stay safe until you confirm.
          </p>
        </div>
      </section>
      <div className="settings-about">
        <span className="mini-plate" />
        <div>
          <strong>On My Plate</strong>
          <p>A little less wondering what to eat.</p>
        </div>
        <span>Made for your everyday.</span>
      </div>
    </div>
  );
}
