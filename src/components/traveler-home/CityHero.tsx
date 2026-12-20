"use client";

import { useState, type ReactNode } from "react";

import styles from "./home.module.css";

export type HeroCity = Readonly<{ slug: string; name: string; status: string }>;

/** Full-width city photo with a switcher. Only photos that were chosen are loaded. */
export function CityHero({ cities, label, phone, children }: Readonly<{
  cities: readonly HeroCity[];
  label: string;
  phone: ReactNode;
  children: ReactNode;
}>) {
  const [active, setActive] = useState(cities[0]!.slug);
  const [loaded, setLoaded] = useState<readonly string[]>([active]);

  function choose(slug: string) {
    setLoaded((current) => current.includes(slug) ? current : [...current, slug]);
    setActive(slug);
  }

  return (
    <div className={styles.hero}>
      <div className={styles.photos} aria-hidden="true">
        {loaded.map((slug) => (
          <picture key={slug} data-active={slug === active}>
            <source media="(max-width: 820px)" srcSet={`/images/home/${slug}-900.webp`} />
            {/* Plain img: two ready-made sizes, no image optimizer on this host. */}
            <img src={`/images/home/${slug}-1800.webp`} alt="" fetchPriority="high" />
          </picture>
        ))}
      </div>
      <section className={`${styles.wrap} ${styles.heroGrid}`}>
        <div className={styles.heroText}>
          {children}
          <div role="group" aria-label={label} className={styles.tabs}>
            {cities.map(({ slug, name, status }) => (
              <button key={slug} type="button" aria-pressed={slug === active} onClick={() => choose(slug)}>
                <b>{name}</b><span>{status}</span>
              </button>
            ))}
          </div>
        </div>
        {phone}
      </section>
    </div>
  );
}
