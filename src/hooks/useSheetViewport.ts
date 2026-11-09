import { useLayoutEffect } from "react";
import type { RefObject } from "react";

/** Keep a fixed sheet inside Safari's visible area when its keyboard opens. */
export function useSheetViewport(ref: RefObject<HTMLDialogElement | null>) {
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const viewport = window.visualViewport;
    let frame = 0;
    function update() {
      if (!dialog) return;
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport?.offsetTop ?? 0;
      const bottom = Math.max(0, window.innerHeight - height - top);
      dialog.style.setProperty("--sheet-height", `${height}px`);
      dialog.style.setProperty("--sheet-top", `${top}px`);
      dialog.style.setProperty("--sheet-bottom", `${bottom}px`);
      dialog.toggleAttribute("data-keyboard-open", bottom > 100);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const focused = document.activeElement;
        if (
          bottom > 100 &&
          focused instanceof HTMLElement &&
          dialog.contains(focused)
        ) {
          focused.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        }
      });
    }
    update();
    window.addEventListener("resize", update);
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      cancelAnimationFrame(frame);
      dialog.style.removeProperty("--sheet-height");
      dialog.style.removeProperty("--sheet-top");
      dialog.style.removeProperty("--sheet-bottom");
      dialog.removeAttribute("data-keyboard-open");
    };
  }, [ref]);
}
