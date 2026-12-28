import { useEffect, useRef, useState, type PointerEvent } from "react";

type Drag = { from: number; to: number; pointer: number; y: number };
export function useReorder(move: (from: number, to: number) => void) {
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<Drag>();
  function nearest(y: number) {
    const rows = Array.from(list.current!.children);
    return rows.findIndex(
      (row, i) =>
        i === rows.length - 1 || y < row.getBoundingClientRect().bottom,
    );
  }
  // Pointer capture keeps the grip active off the row. Scroll the dialog
  // while the finger stays near an edge, including between pointer events.
  useEffect(() => {
    if (!drag) return;
    const panel = list.current?.closest(".modal");
    if (!panel) return;
    const timer = window.setInterval(() => {
      const box = panel.getBoundingClientRect();
      const delta =
        drag.y < box.top + 42 ? -10 : drag.y > box.bottom - 42 ? 10 : 0;
      if (!delta) return;
      panel.scrollTop += delta;
      const to = nearest(drag.y);
      if (to !== drag.to) setDrag({ ...drag, to });
    }, 24);
    return () => clearInterval(timer);
  }, [drag]);
  function handle(from: number) {
    return {
      onPointerDown(e: PointerEvent<HTMLSpanElement>) {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag({ from, to: from, pointer: e.pointerId, y: e.clientY });
      },
      onPointerMove(e: PointerEvent<HTMLSpanElement>) {
        if (drag?.pointer === e.pointerId)
          setDrag({ ...drag, y: e.clientY, to: nearest(e.clientY) });
      },
      onPointerUp(e: PointerEvent<HTMLSpanElement>) {
        if (drag?.pointer !== e.pointerId) return;
        move(from, nearest(e.clientY));
        setDrag(undefined);
      },
      onLostPointerCapture() {
        setDrag(undefined);
      },
    };
  }
  function className(index: number) {
    if (drag?.from === index) return "dragging";
    if (drag?.to === index)
      return drag.from < index ? "drop-after" : "drop-before";
    return "";
  }
  return { list, handle, className };
}
