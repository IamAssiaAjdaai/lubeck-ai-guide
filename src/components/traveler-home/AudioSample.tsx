"use client";

import { useRef, useState } from "react";

import styles from "./home.module.css";

/** One recording, loaded on play. */
export function AudioSample({ src, labels }: Readonly<{
  src: string;
  labels: Readonly<{ play: string; pause: string; position: string; error: string }>;
}>) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    const element = audio.current;
    if (!element) return;
    if (!element.paused) return element.pause();
    setFailed(false);
    try {
      await element.play();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
    }
  }

  return (
    <div className={styles.player}>
      <audio
        ref={audio}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onError={() => setFailed(true)}
      />
      <button type="button" aria-label={playing ? labels.pause : labels.play} onClick={toggle}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">
          <path d={playing ? "M6 5h4v14H6zM14 5h4v14h-4z" : "M8 5l11 7-11 7z"} />
        </svg>
      </button>
      <div>
        <input
          type="range"
          aria-label={labels.position}
          aria-valuetext={`${clock(time)} / ${clock(duration)}`}
          min={0}
          max={duration || 1}
          step={1}
          value={Math.min(time, duration || 1)}
          disabled={!duration}
          onChange={(event) => {
            const seconds = Number(event.currentTarget.value);
            if (audio.current) audio.current.currentTime = seconds;
            setTime(seconds);
          }}
        />
        {duration ? <span className={styles.clock}>{clock(time)} / {clock(duration)}</span> : null}
        <p role="status">{failed ? labels.error : ""}</p>
      </div>
    </div>
  );
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
