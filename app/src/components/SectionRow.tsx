import { useCallback, useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react";

type Drag = {
  pointerId: number;
  startX: number;
  startLeft: number;
  lastX: number;
  lastTime: number;
  velocity: number;
  active: boolean;
};

export function SectionRow({ title, children }: { title: string; children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const scrollerId = useId();
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [edges, setEdges] = useState({ start: true, end: true });

  const syncEdges = useCallback(() => {
    const rail = scroller.current;
    if (!rail) return;
    const start = rail.scrollLeft <= 2;
    const end = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
    setEdges((prev) => prev.start === start && prev.end === end ? prev : { start, end });
  }, []);

  useEffect(() => {
    const rail = scroller.current;
    if (!rail) return;
    const observer = new ResizeObserver(syncEdges);
    observer.observe(rail);
    syncEdges();
    return () => observer.disconnect();
  }, [children, syncEdges]);

  function step(direction: -1 | 1) {
    const rail = scroller.current;
    if (!rail) return;
    const cards = Array.from(rail.children, (child) => (child as HTMLElement).offsetLeft);
    if (!cards.length) return;
    const stops = cards.map((offset) => offset - cards[0]);
    const next = direction === 1
      ? stops.find((offset) => offset > rail.scrollLeft + 2) ?? rail.scrollWidth
      : stops.findLast((offset) => offset < rail.scrollLeft - 2) ?? 0;
    rail.scrollTo({ left: next, behavior: "auto" });
  }

  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const rail = event.currentTarget;
    suppressClick.current = false;
    if (rail.scrollWidth <= rail.clientWidth) return;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startLeft: rail.scrollLeft,
      lastX: event.clientX,
      lastTime: event.timeStamp,
      velocity: 0,
      active: false,
    };
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const rail = event.currentTarget;
    const distance = gesture.startX - event.clientX;
    if (!gesture.active) {
      if (Math.abs(distance) < 6) return;
      rail.setPointerCapture(event.pointerId);
      rail.dataset.dragging = "";
      gesture.active = true;
      suppressClick.current = true;
    }
    rail.scrollLeft = gesture.startLeft + distance;
    gesture.velocity = (gesture.lastX - event.clientX) / Math.max(event.timeStamp - gesture.lastTime, 1);
    gesture.lastX = event.clientX;
    gesture.lastTime = event.timeStamp;
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    drag.current = null;
    if (!gesture.active) return;
    const rail = event.currentTarget;
    delete rail.dataset.dragging;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion && event.type === "pointerup" && event.timeStamp - gesture.lastTime < 80) {
      rail.scrollBy({ left: Math.max(-220, Math.min(220, gesture.velocity * 140)) });
    }
  }

  return (
    <section className="section-row">
      {title.trim() && <h2 className="section-row__title serif">{title}</h2>}
      <div
        className="section-row__scroller"
        id={scrollerId}
        ref={scroller}
        onScroll={syncEdges}
        onPointerDown={beginDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onPointerLeave={(event) => { if (!drag.current?.active) endDrag(event); }}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          if (!suppressClick.current || event.detail === 0) return;
          event.preventDefault();
          event.stopPropagation();
          suppressClick.current = false;
        }}
      >
        {children}
      </div>
      {title.trim() && (!edges.start || !edges.end) && (
        <div className="section-row__controls" role="group" aria-label={`${title} carousel`}>
          <button type="button" onClick={() => step(-1)} disabled={edges.start} aria-controls={scrollerId} aria-label={`Previous ${title} restaurants`}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m14 5-7 7 7 7" />
            </svg>
          </button>
          <button type="button" onClick={() => step(1)} disabled={edges.end} aria-controls={scrollerId} aria-label={`Next ${title} restaurants`}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m10 5 7 7-7 7" />
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}
