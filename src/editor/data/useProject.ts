import { useEffect, useRef, useState } from "react";
import type { Project } from "./project";
import { writeProject } from "./storage";

export function useProject(initial: Project, fresh: boolean) {
  const [project, setProject] = useState(initial);
  const latest = useRef(initial);
  const saved = useRef(fresh ? undefined : initial);
  const writing = useRef(false);
  const [saving, setSaving] = useState(fresh);
  const [error, setError] = useState("");

  // One writer per project. If typing overtakes IndexedDB, follow the current
  // transaction with the latest snapshot instead of queuing every keystroke.
  async function flush() {
    if (writing.current) return;
    writing.current = true;
    setSaving(true);
    setError("");
    try {
      while (saved.current !== latest.current) {
        const snapshot = latest.current;
        await writeProject(snapshot, saved.current);
        saved.current = snapshot;
      }
    } catch (e) {
      setError(
        e instanceof Error && e.message.includes("altra scheda")
          ? e.message
          : "Salvataggio locale non riuscito. Esporta lo ZIP prima di uscire.",
      );
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }
  useEffect(() => {
    if (fresh) void flush();
    const protect = (e: BeforeUnloadEvent) => {
      if (latest.current !== saved.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, []);
  function change(patch: Partial<Pick<Project, "title" | "rows" | "goal">>) {
    // updated doubles as a revision for stale-tab detection, even when
    // two changes occur within a single millisecond.
    latest.current = {
      ...latest.current,
      ...patch,
      updated: Math.max(Date.now(), latest.current.updated + 1),
    };
    setProject(latest.current);
    void flush();
  }
  return { project, change, saving, error, flush };
}
