"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export type AdminStep = Readonly<{ id: string; label: string; hashes?: readonly string[] }>;

/**
 * Splits a long editor page into steps. Server-rendered blocks mark themselves
 * with data-step="id" (several ids allowed); only the active step is shown, but
 * hidden form fields stay in the DOM so one Save still sends everything. A field
 * that fails browser validation inside a hidden step opens that step.
 */
export function AdminSteps({ children, steps }: Readonly<{ children: ReactNode; steps: readonly AdminStep[] }>) {
  const [active, setActive] = useState(steps[0]!.id);
  const root = useRef<HTMLDivElement>(null);

  const fromHash = useCallback(() => {
    const hash = window.location.hash.slice(1);
    const match = steps.find(({ id, hashes }) => id === hash || hashes?.includes(hash));
    if (match) setActive(match.id);
  }, [steps]);

  useEffect(() => {
    // Old links such as #media or #content open their step; the first read runs after paint.
    const first = window.setTimeout(fromHash, 0);
    window.addEventListener("hashchange", fromHash);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener("hashchange", fromHash);
    };
  }, [fromHash]);

  useLayoutEffect(() => {
    root.current?.querySelectorAll<HTMLElement>("[data-step]").forEach((element) => {
      element.style.display = (element.dataset.step ?? "").split(" ").includes(active) ? "" : "none";
    });
  }, [active]);

  const choose = (id: string) => {
    setActive(id);
    window.scrollTo({ behavior: "smooth", top: 0 });
  };

  return <div
    onInvalidCapture={(event) => {
      const owner = (event.target as HTMLElement).closest("[data-step]") as HTMLElement | null;
      const wanted = (owner?.dataset.step ?? "").split(" ")[0];
      if (wanted && wanted !== active && steps.some(({ id }) => id === wanted)) setActive(wanted);
    }}
    ref={root}
  >
    <nav aria-label="Steps" className="surface-card mt-6 flex flex-wrap gap-2 p-2">
      {steps.map(({ id, label }, index) => <button
        aria-current={active === id ? "step" : undefined}
        className={`min-h-11 flex-1 rounded-xl px-3 text-sm font-bold ${active === id ? "bg-primary text-white" : "text-text-secondary hover:bg-surface"}`}
        key={id}
        onClick={() => choose(id)}
        type="button"
      >{index + 1} · {label}</button>)}
    </nav>
    {children}
  </div>;
}
