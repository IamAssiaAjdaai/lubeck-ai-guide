"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type FormAction = (formData: FormData) => Promise<void>;

/**
 * A CMS edit form with a save bar that stays in view and a warning before
 * leaving the page with unsaved changes. Server validation stays authoritative.
 */
export function AdminEditableForm({
  action,
  children,
  submitLabel,
}: Readonly<{ action: FormAction; children: ReactNode; submitLabel: string }>) {
  const [dirty, setDirty] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (submitting.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <form
      action={action}
      className="surface-card mt-6 space-y-6 p-5 sm:p-7"
      onChange={() => setDirty(true)}
      onInput={() => setDirty(true)}
      onSubmit={() => {
        submitting.current = true;
      }}
    >
      {children}
      <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-white/95 px-5 py-3 backdrop-blur sm:-mx-7 sm:-mb-7 sm:px-7">
        <p aria-live="polite" className="text-sm text-text-secondary" role="status">
          {dirty ? <span className="font-semibold text-amber-700">You have unsaved changes.</span> : "No unsaved changes."}
        </p>
        <button className="button-primary min-h-11 px-5" type="submit">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
