// Browsers can suspend timers in the background. Persist before suspension
// and remeasure the clock immediately on resume or after a network change.
export function watchPage(
  tick: () => void,
  resync: () => void,
  save: () => void,
) {
  const network = (navigator as Navigator & { connection?: EventTarget })
    .connection;
  const wake = () => {
    if (document.hidden) return save();
    resync();
    tick();
  };
  const timer = window.setInterval(tick, 500);
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  window.addEventListener("pageshow", wake);
  window.addEventListener("pagehide", save);
  network?.addEventListener("change", wake);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("online", wake);
    window.removeEventListener("pageshow", wake);
    window.removeEventListener("pagehide", save);
    network?.removeEventListener("change", wake);
  };
}
