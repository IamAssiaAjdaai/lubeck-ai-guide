"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import styles from "./home.module.css";

export type ListenDemoTrack = Readonly<{
  locale: string;
  language: string;
  src: string;
  name: string;
  text: string;
}>;

export type ListenDemoLabels = Readonly<{
  partner: string;
  play: string;
  pause: string;
  back: string;
  forward: string;
  position: string;
  language: string;
  error: string;
}>;

/** The listening page as a guest sees it. Each language plays its own recording, loaded on play. */
export function ListenDemo({ tracks, initialLocale, labels }: Readonly<{
  tracks: readonly ListenDemoTrack[];
  initialLocale: string;
  labels: ListenDemoLabels;
}>) {
  const audio = useRef<HTMLAudioElement>(null);
  const [locale, setLocale] = useState(initialLocale);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);
  const track = tracks.find((item) => item.locale === locale) ?? tracks[0]!;

  function choose(next: string) {
    if (next === track.locale) return;
    audio.current?.pause();
    setLocale(next);
    setPlaying(false);
    setTime(0);
    setDuration(0);
    setFailed(false);
  }

  async function toggle() {
    const element = audio.current;
    if (!element) return;
    if (!element.paused) return element.pause();
    setFailed(false);
    try {
      await element.play();
    } catch (error) {
      // Switching the language while the file loads aborts the play request.
      if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
    }
  }

  function seek(seconds: number) {
    const element = audio.current;
    if (!element || !duration) return;
    element.currentTime = Math.min(Math.max(seconds, 0), duration);
    setTime(element.currentTime);
  }

  return (
    <div className={styles.phone}>
      <div className={styles.screen}>
        <p className={styles.phonePartner}><span aria-hidden="true" />{labels.partner}</p>
        <Image src="/images/partner-home/holstentor-phone.webp" width={640} height={537} alt="Holstentor, Lübeck" priority unoptimized className={styles.phonePhoto} />
        <div lang={track.locale} className={styles.phoneText}>
          <p className={styles.phoneTitle}>{track.name}</p>
          <p>{track.text}</p>
        </div>
        <audio
          key={track.locale}
          ref={audio}
          src={track.src}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
          onError={() => setFailed(true)}
        />
        <input
          type="range"
          className={styles.seek}
          aria-label={labels.position}
          aria-valuetext={`${clock(time)} / ${clock(duration)}`}
          min={0}
          max={duration || 1}
          step={1}
          value={Math.min(time, duration || 1)}
          disabled={!duration}
          onChange={(event) => seek(Number(event.currentTarget.value))}
        />
        <div className={styles.controls}>
          <button type="button" aria-label={labels.back} disabled={!duration} onClick={() => seek(time - 15)}>−15</button>
          <button type="button" aria-label={playing ? labels.pause : labels.play} onClick={toggle} className={styles.play}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
              <path d={playing ? "M6 5h4v14H6zM14 5h4v14h-4z" : "M8 5l11 7-11 7z"} />
            </svg>
          </button>
          <button type="button" aria-label={labels.forward} disabled={!duration} onClick={() => seek(time + 15)}>+15</button>
        </div>
        <p role="status" className={styles.playerError}>{failed ? labels.error : ""}</p>
        <div role="group" aria-label={labels.language} className={styles.languages}>
          {tracks.map((item) => (
            <button key={item.locale} type="button" lang={item.locale} aria-label={item.language} aria-pressed={item.locale === track.locale} onClick={() => choose(item.locale)}>
              {item.locale.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
