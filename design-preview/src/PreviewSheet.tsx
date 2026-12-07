import { useEffect, useId, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

export function PreviewSheet({
  title,
  subtitle,
  children,
  onClose,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const id = useId();
  useLayoutEffect(() => {
    const sheet = ref.current;
    if (!sheet) return;
    const viewport = window.visualViewport;
    const update = () => {
      const height = viewport?.height ?? window.innerHeight;
      const offset = viewport?.offsetTop ?? 0;
      sheet.style.setProperty("--sheet-visible-height", `${height}px`);
      sheet.style.setProperty(
        "--sheet-bottom",
        `${Math.max(0, window.innerHeight - height - offset)}px`,
      );
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement | null;
    const scroll = window.scrollY;
    const oldStyle = document.body.getAttribute("style");
    Object.assign(document.body.style, {
      position: "fixed",
      top: `-${scroll}px`,
      width: "100%",
      overflow: "hidden",
    });
    dialog.showModal();
    dialog
      .querySelector<HTMLElement>("[data-sheet-heading]")
      ?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (oldStyle === null) document.body.removeAttribute("style");
      else document.body.setAttribute("style", oldStyle);
      window.scrollTo(0, scroll);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
      else
        document
          .querySelector<HTMLElement>(".preview-main")
          ?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="preview-sheet"
      aria-labelledby={`${id}-title`}
      aria-describedby={subtitle ? `${id}-subtitle` : undefined}
      onCancel={(e) => {
        e.preventDefault();
        close.current();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (
          e.clientY < rect.top ||
          e.clientY > rect.bottom ||
          e.clientX < rect.left ||
          e.clientX > rect.right
        )
          close.current();
      }}
    >
      <div className="preview-sheet-handle" aria-hidden="true" />
      <header className="preview-sheet-header">
        <div>
          <h2 id={`${id}-title`} tabIndex={-1} data-sheet-heading>
            {title}
          </h2>
          {subtitle && <p id={`${id}-subtitle`}>{subtitle}</p>}
        </div>
        <button
          className="circle-control sheet-close"
          aria-label="Close sheet"
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </header>
      <div className="preview-sheet-body">{children}</div>
    </dialog>
  );
}
