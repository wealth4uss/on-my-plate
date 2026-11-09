import {
  ArrowDownToLine,
  Check,
  ChevronRight,
  Download,
  RefreshCw,
  Share,
  Smartphone,
  WifiOff,
} from "lucide-react";
import type { PwaState } from "../hooks/usePwa";

export function InstallApp({
  pwa,
  onExport,
}: {
  pwa: PwaState;
  onExport: () => void;
}) {
  return (
    <section
      className="ios-section install-app"
      aria-labelledby="install-app-title"
    >
      <div className="ios-section-header">
        <h2 className="ios-section-title" id="install-app-title">
          Install app
        </h2>
      </div>
      <div className="ios-group">
        <div className="ios-row install-summary">
          <span className="ios-row-icon">
            <Smartphone size={22} />
          </span>
          <div className="ios-row-copy">
            <strong className="ios-row-title">
              {pwa.installed
                ? "On My Plate is installed"
                : "A little space on your Home Screen"}
            </strong>
            <span className="ios-row-detail">
              {pwa.installed
                ? "Your planner, in its own window."
                : "Open your meals with a tap. Plan offline, too."}
            </span>
          </div>
          {pwa.installed && <Check className="selected-check" size={21} />}
        </div>
        {pwa.canInstall && (
          <button className="ios-row" onClick={() => void pwa.install()}>
            <span className="ios-row-icon">
              <Download size={21} />
            </span>
            <span className="ios-row-copy">
              <span className="ios-row-title">Install On My Plate</span>
            </span>
            <ChevronRight size={19} />
          </button>
        )}
        <div className="install-details">
          {!pwa.installed &&
            (pwa.isIos ? (
              <>
                <p className="install-instructions-title">On iPhone or iPad</p>
                <ol>
                  <li>
                    Open On My Plate in <strong>Safari</strong>.
                  </li>
                  <li>
                    Tap <Share size={14} aria-label="Share" />{" "}
                    <strong>Share</strong>, then{" "}
                    <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    Turn on <strong>Open as Web App</strong> if shown, then tap{" "}
                    <strong>Add</strong>.
                  </li>
                </ol>
              </>
            ) : !pwa.canInstall ? (
              <p>
                Use your browser’s install option if it’s available. On iPhone,
                open Safari, tap Share, then Add to Home Screen.
              </p>
            ) : (
              <p>
                Follow the installation prompt to add On My Plate to your
                device.
              </p>
            ))}
          <p className="offline-readiness">
            <WifiOff size={16} />
            {pwa.offlineReady
              ? "Ready for offline planning"
              : pwa.online
                ? "Visit online once to prepare offline access."
                : "Reconnect once to prepare offline access."}
          </p>
        </div>
        {(pwa.isIos || pwa.installed) && (
          <div className="install-transfer">
            <strong>Bring your meals with you</strong>
            <p>
              Safari and an iPhone Home Screen app keep separate local storage.
              Export your meals in Safari, then use Import data inside the
              installed app.
            </p>
            <button className="text-button" onClick={onExport}>
              <ArrowDownToLine size={16} />
              {pwa.installed
                ? "Export meals"
                : "Export meals before installing"}
            </button>
          </div>
        )}
        {pwa.updateAvailable && (
          <div className="install-update">
            <strong>A fresh version is ready</strong>
            <p>
              {pwa.canUpdate
                ? "Your saved meals will stay on this device."
                : "Finish your edits and export any unsaved meals before updating."}
            </p>
            <button
              className="button primary"
              disabled={!pwa.canUpdate || pwa.updating}
              onClick={pwa.applyUpdate}
            >
              <RefreshCw size={16} />
              {pwa.updating ? "Updating…" : "Update app"}
            </button>
          </div>
        )}
      </div>
      {pwa.feedback && (
        <p className="ios-section-note" role="status">
          {pwa.feedback}
        </p>
      )}
      {pwa.error && (
        <p className="form-error" role="alert">
          {pwa.error}
        </p>
      )}
    </section>
  );
}
export function PwaNotice({ pwa }: { pwa: PwaState }) {
  return (
    <>
      {!pwa.online && (
        <div className="offline-notice" role="status">
          <WifiOff size={16} />
          <span>You’re offline. You can still plan your meals.</span>
        </div>
      )}
      {pwa.updateAvailable && (
        <div className="update-notice" role="status">
          <div>
            <strong>A fresh version is ready.</strong>
            <p>
              {pwa.canUpdate
                ? "Update when you’re ready. Your saved meals stay here."
                : "Finish your meal changes and back up unsaved meals first."}
            </p>
          </div>
          <button
            className="text-button"
            onClick={pwa.applyUpdate}
            disabled={!pwa.canUpdate || pwa.updating}
          >
            {pwa.updating ? "Updating…" : "Update"}
          </button>
        </div>
      )}
    </>
  );
}
