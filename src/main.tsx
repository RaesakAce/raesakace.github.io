import { useEffect, useReducer, useState } from "react";
import { createRoot } from "react-dom/client";
import { toggle } from "./game";
import { Live } from "./live";
import { Editor } from "./editor/Editor";
import { Home } from "./ui/Home";
import { Room } from "./ui/Room";
import "./styles/base.css";
import "./styles/room.css";
import "./styles/responsive.css";
import "./styles/quiz.css";
import "./styles/editor.css";
import "./styles/editor-forms.css";
import "./styles/editor-mobile.css";

function App() {
  const [, draw] = useReducer((x) => x + 1, 0);
  const [editor, setEditor] = useState(location.hash === "#editor");
  useEffect(() => {
    const route = () => setEditor(location.hash === "#editor");
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  const [live, setLive] = useState<Live>();
  useEffect(() => {
    if (!live) return;
    let lock: WakeLockSentinel | undefined,
      done = false;
    async function wake() {
      if (document.hidden || !navigator.wakeLock) return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (done) lock.release();
      } catch {}
    }
    live.start();
    draw();
    wake();
    document.addEventListener("visibilitychange", wake);
    return () => {
      done = true;
      live.stop();
      lock?.release();
      document.removeEventListener("visibilitychange", wake);
    };
  }, [live]);
  if (!live && editor) return <Editor />;
  if (!live)
    return (
      <Home
        start={(s) => {
          history.replaceState(null, "", location.pathname);
          setLive(new Live(s, draw));
        }}
      />
    );
  return (
    <Room
      live={live}
      exit={() => {
        if (!live.guest && live.game.open) toggle(live.game);
        if (!live.guest) live.persist(true);
        setLive(undefined);
      }}
    />
  );
}
createRoot(document.getElementById("root")!).render(<App />);
