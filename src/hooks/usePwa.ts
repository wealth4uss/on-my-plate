import { useEffect, useRef, useState } from "react";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}
interface Options {
  canUpdate: boolean;
  enabled?: boolean;
}
function standalone() {
  return (
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}
export function usePwa({ canUpdate, enabled = import.meta.env.PROD }: Options) {
  const [installed, setInstalled] = useState(standalone);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [offlineReady, setOfflineReady] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const registration = useRef<ServiceWorkerRegistration | null>(null);
  const permitted = useRef(canUpdate);
  permitted.current = canUpdate;
  const applying = useRef(false);
  const updateRef = useRef(false);
  const userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const supported =
    "serviceWorker" in navigator && window.isSecureContext !== false;
  useEffect(() => {
    const install = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const installed = () => {
      setInstalled(true);
      setPrompt(null);
      setFeedback("On My Plate has been installed.");
    };
    const connected = () => setOnline(navigator.onLine);
    const media =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(display-mode: standalone)")
        : null;
    const display = () => setInstalled(standalone());
    window.addEventListener("beforeinstallprompt", install);
    window.addEventListener("appinstalled", installed);
    window.addEventListener("online", connected);
    window.addEventListener("offline", connected);
    media?.addEventListener("change", display);
    return () => {
      window.removeEventListener("beforeinstallprompt", install);
      window.removeEventListener("appinstalled", installed);
      window.removeEventListener("online", connected);
      window.removeEventListener("offline", connected);
      media?.removeEventListener("change", display);
    };
  }, []);
  useEffect(() => {
    if (!enabled || !supported) return;
    let disposed = false;
    let watched: ServiceWorker | null = null;
    let removeFound: (() => void) | undefined;
    let lastCheck = 0;
    let previousController = navigator.serviceWorker.controller;
    let registering = false;
    const onController = () => {
      if (disposed) return;
      const isUpdate = !!previousController;
      previousController = navigator.serviceWorker.controller;
      setOfflineReady(true);
      navigator.serviceWorker.controller?.postMessage({ type: "CLIENT_READY" });
      if (applying.current) {
        if (permitted.current) {
          window.location.reload();
        } else {
          applying.current = false;
          setUpdating(false);
          updateRef.current = true;
          setUpdateAvailable(true);
          setFeedback(
            "Finish your meal changes and export any unsaved meals before updating.",
          );
        }
      } else if (isUpdate) {
        updateRef.current = true;
        setUpdateAvailable(true);
      }
    };
    navigator.serviceWorker.addEventListener("controllerchange", onController);
    function inspect(reg: ServiceWorkerRegistration) {
      if (reg.waiting && navigator.serviceWorker.controller) {
        updateRef.current = true;
        setUpdateAvailable(true);
      }
      if (reg.active) setOfflineReady(true);
    }
    function check(force = false) {
      if (
        disposed ||
        !navigator.onLine ||
        document.visibilityState === "hidden"
      )
        return;
      const now = Date.now();
      if (!force && now - lastCheck < 60_000) return;
      lastCheck = now;
      if (!registration.current) {
        connect();
        return;
      }
      void registration.current?.update().catch(() => {
        /* Retry on the next connection or focus; keep the working version. */
      });
    }
    const wake = () => check();
    const visible = () => {
      if (document.visibilityState === "visible") check();
    };
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", visible);
    const interval = setInterval(() => check(true), 60 * 60 * 1000);
    function connect() {
      if (registering || disposed) return;
      registering = true;
      void navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => {
          if (disposed) return;
          registration.current = reg;
          setError(null);
          inspect(reg);
          const state = () => {
            if (disposed) return;
            inspect(reg);
            if (watched?.state === "activated") setOfflineReady(true);
          };
          const found = () => {
            watched?.removeEventListener("statechange", state);
            watched = reg.installing;
            watched?.addEventListener("statechange", state);
          };
          reg.addEventListener("updatefound", found);
          removeFound = () => {
            reg.removeEventListener("updatefound", found);
            watched?.removeEventListener("statechange", state);
          };
          found();
          check(true);
          void navigator.serviceWorker.ready
            .then(() => {
              if (!disposed) {
                setOfflineReady(true);
                inspect(reg);
                reg.active?.postMessage({ type: "CLIENT_READY" });
              }
            })
            .catch(() => {});
        })
        .catch(() => {
          if (!disposed)
            setError(
              "Offline setup could not finish. Keep this page open and try again when you’re online.",
            );
        })
        .finally(() => {
          registering = false;
        });
    }
    connect();
    return () => {
      disposed = true;
      clearInterval(interval);
      removeFound?.();
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onController,
      );
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [enabled, supported]);
  async function install() {
    if (!prompt || installed) return;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setPrompt(null);
      setFeedback(
        choice.outcome === "accepted"
          ? "Installation requested. Follow your browser’s instructions."
          : "You can install later from your browser’s menu.",
      );
    } catch {
      setFeedback("Use your browser’s menu to install On My Plate.");
      setPrompt(null);
    }
  }
  function applyUpdate() {
    if (!permitted.current) {
      setFeedback(
        "Finish your meal changes and export any unsaved meals before updating.",
      );
      return;
    }
    if (!updateRef.current && !registration.current?.waiting) return;
    applying.current = true;
    setUpdating(true);
    if (registration.current?.waiting) {
      registration.current.waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      window.location.reload();
    }
  }
  return {
    installed,
    isIos,
    online,
    offlineReady,
    updateAvailable,
    updating,
    canUpdate,
    supported,
    canInstall: !!prompt && !installed && offlineReady,
    install,
    applyUpdate,
    feedback,
    error,
  };
}
export type PwaState = ReturnType<typeof usePwa>;
