import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { useSheetViewport } from "../hooks/useSheetViewport";

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
  header?: ReactNode;
}

export function Modal({
  title,
  subtitle,
  children,
  onClose,
  className = "",
  header,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  const id = useId();
  const titleId = `${id}-title`;
  const subtitleId = `${id}-subtitle`;
  closeRef.current = onClose;
  useSheetViewport(ref);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const dialog = ref.current!;
    const scrollY = window.scrollY;
    const body = document.body;
    const old = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
    };
    // Fixed body locking also prevents the page from moving beneath a Safari sheet.
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      dialog.close();
      Object.assign(body.style, old);
      if (scrollY !== 0) window.scrollTo(0, scrollY);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`modal ${className}`.trim()}
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        closeRef.current();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          closeRef.current();
      }}
    >
      <div className="sheet-grabber" aria-hidden="true" />
      {header ? (
        <>
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
          {header}
        </>
      ) : (
        <div className="modal-top">
          <div>
            <h2 id={titleId}>{title}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Close dialog"
            onClick={() => closeRef.current()}
          >
            <X size={20} />
          </button>
        </div>
      )}
      {subtitle && (
        <p className="modal-subtitle" id={subtitleId}>
          {subtitle}
        </p>
      )}
      {children}
    </dialog>
  );
}
