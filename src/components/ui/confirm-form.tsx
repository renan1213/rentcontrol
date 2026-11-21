"use client";

import type { JSX } from "react";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

type ConfirmFormProps = {
  action: () => void | Promise<void>;
  triggerLabel: string;
  title: string;
  description: string;
  confirmLabel?: string;
  triggerClassName?: string;
};

function ConfirmButton({ label }: { label: string }): JSX.Element {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-danger !bg-danger !text-[#1a0a0a] hover:!opacity-90">
      {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {pending ? "Excluindo..." : label}
    </button>
  );
}

export function ConfirmForm({
  action,
  triggerLabel,
  title,
  description,
  confirmLabel = "Excluir",
  triggerClassName = "btn btn-danger btn-block",
}: ConfirmFormProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button type="button" className={triggerClassName} onClick={() => setOpen(true)}>
        {triggerLabel}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" style={{ animation: "fade-in 0.15s ease-out both" }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-desc"
            className="card animate-scale-in relative w-full max-w-md p-6 shadow-2xl"
          >
            <div className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger/10 text-danger" aria-hidden="true">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h2 id="confirm-title" className="text-base font-semibold text-foreground">{title}</h2>
                <p id="confirm-desc" className="mt-1.5 text-sm leading-6 text-muted">{description}</p>
              </div>
            </div>
            <form action={action} className="mt-6 flex justify-end gap-2">
              <button ref={cancelRef} type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>
                Cancelar
              </button>
              <ConfirmButton label={confirmLabel} />
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
