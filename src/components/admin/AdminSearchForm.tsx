import { Search } from "lucide-react";

import { SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from "@/lib/admin/search/search";

/** Plain GET form: works without JavaScript and with the keyboard by default. */
export function AdminSearchForm({ defaultValue = "", id, tone = "light" }: Readonly<{ defaultValue?: string; id: string; tone?: "light" | "dark" }>) {
  const dark = tone === "dark";
  return (
    <form action="/admin/search" className="w-full" method="get" role="search">
      <label className="sr-only" htmlFor={id}>Search places, walks and media</label>
      <div className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 focus-within:ring-2 focus-within:ring-primary/40 ${dark ? "border-white/15 bg-white/10 text-slate-200" : "border-border bg-white text-text-secondary"}`}>
        <Search aria-hidden="true" className="shrink-0" size={17} />
        <input
          className={`min-w-0 flex-1 bg-transparent text-sm outline-none ${dark ? "text-white placeholder:text-slate-400" : "text-text-primary placeholder:text-text-secondary"}`}
          defaultValue={defaultValue}
          id={id}
          maxLength={SEARCH_MAX_LENGTH}
          minLength={SEARCH_MIN_LENGTH}
          name="q"
          placeholder="Search places, walks, media…"
          required
          type="search"
        />
        <button className="sr-only focus:not-sr-only focus:rounded-lg focus:px-2 focus:text-sm focus:font-semibold" type="submit">Search</button>
      </div>
    </form>
  );
}
