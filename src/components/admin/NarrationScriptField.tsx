"use client";

import { useRef, useState } from "react";

export function NarrationScriptField({ initialValue, locale }: {
  initialValue: string;
  locale?: string;
}) {
  const script = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState("");

  async function copyScript() {
    const field = script.current;
    if (!field?.value.trim()) return setMessage("There is no script to copy.");
    try {
      await navigator.clipboard.writeText(field.value);
      setMessage("Narration script copied.");
    } catch {
      field.focus();
      field.select();
      setMessage("Copy the selected text with your keyboard.");
    }
  }

  return (
    <div>
      <textarea
        ref={script}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2"
        name="narrationScript"
        aria-label="Narration script"
        defaultValue={initialValue}
        dir={locale === "ar" ? "rtl" : "auto"}
        lang={locale}
        rows={8}
      />
      <button className="mt-2 font-semibold underline" type="button" onClick={copyScript}>
        Copy narration script
      </button>
      <p className="text-sm text-text-secondary" role="status">{message}</p>
    </div>
  );
}
