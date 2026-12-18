/**
 * Browser code of the listening page, inlined in the HTML. No cookies, storage
 * or identifiers. Without JavaScript the native audio controls stay visible.
 */
export const LISTEN_SCRIPT = `(() => {
  const body = document.body.dataset;
  const count = (event) => {
    fetch("/api/listen", {
      method: "POST", keepalive: true, credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city: body.city, place: body.place, locale: body.locale, event }),
    }).catch(() => {});
  };
  const url = new URL(location.href);
  if (url.searchParams.has("scan")) {
    url.searchParams.delete("scan");
    history.replaceState(null, "", url);
    count("scan");
  }
  const audio = document.querySelector("audio");
  if (!audio) return;
  const find = (id) => document.getElementById(id);
  const play = find("play"), seek = find("seek"), speed = find("speed"), status = find("status");
  const text = status.dataset;
  audio.controls = false;
  find("player").hidden = false;
  let duration = Number(audio.dataset.duration) || 0, counted = false, completed = false;
  const clock = (value) => Math.floor(value / 60) + ":" + String(Math.floor(value % 60)).padStart(2, "0");
  const draw = () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) duration = audio.duration;
    // The length is unknown until the audio loads, unless the server knew it.
    seek.disabled = !duration;
    seek.max = String(duration || 1);
    seek.value = duration ? String(audio.currentTime) : "0";
    const now = clock(audio.currentTime) + (duration ? " / " + clock(duration) : "");
    find("time").textContent = now;
    seek.setAttribute("aria-valuetext", now);
    play.dataset.playing = String(!audio.paused);
    play.setAttribute("aria-label", audio.paused ? text.play : text.pause);
  };
  const jump = (to) => { audio.currentTime = Math.max(0, Math.min(to, duration || to)); draw(); };
  play.addEventListener("click", () => {
    if (!audio.paused) return audio.pause();
    status.textContent = text.loading;
    audio.play().catch(() => { if (!audio.error) status.textContent = ""; });
  });
  find("back").addEventListener("click", () => jump(audio.currentTime - 15));
  find("forward").addEventListener("click", () => jump(audio.currentTime + 15));
  seek.addEventListener("input", () => jump(Number(seek.value)));
  const speeds = [1, 1.25, 1.5, 0.75];
  speed.addEventListener("click", () => {
    const next = speeds[(speeds.indexOf(audio.playbackRate) + 1) % speeds.length];
    audio.defaultPlaybackRate = audio.playbackRate = next;
    speed.textContent = next + "\\u00d7";
    speed.setAttribute("aria-label", text.speed.replace("{speed}", next + "\\u00d7"));
  });
  for (const name of ["play", "pause", "timeupdate", "durationchange", "ended"]) audio.addEventListener(name, draw);
  audio.addEventListener("waiting", () => { status.textContent = text.loading; });
  audio.addEventListener("playing", () => {
    status.textContent = "";
    if (!counted) { counted = true; count("play"); }
  });
  audio.addEventListener("ended", () => {
    if (!completed) { completed = true; count("complete"); }
  });
  audio.addEventListener("error", () => { status.textContent = text.error; draw(); });
  draw();
})();`;
