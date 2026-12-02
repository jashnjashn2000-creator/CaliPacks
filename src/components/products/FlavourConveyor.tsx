"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { thumbSrc } from "@/lib/product";

export interface FlavourConveyorItem {
  id: string;
  name: string;
  image: string;
}

/** Pixels per second. Slow enough to read the flavour name. */
const SPEED_PX_PER_SEC = 32;
const RESUME_MS = 2000;
const DRAG_START_PX = 8;

interface FlavourConveyorProps {
  items: FlavourConveyorItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  label?: string;
}

/**
 * Horizontal flavour strip. It scrolls on a loop until the customer
 * taps, swipes, drags or hovers, then starts again about two seconds
 * after they stop. prefers-reduced-motion turns the auto-scroll off
 * and leaves a swipeable row.
 */
export function FlavourConveyor({
  items,
  selectedId,
  onSelect,
  label = "Flavours",
}: FlavourConveyorProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLUListElement>(null);
  const offsetRef = useRef(0);
  const pausedRef = useRef(true);
  const reducedRef = useRef(false);
  const suppressClick = useRef(false);
  const resumeTimer = useRef<number | null>(null);
  const reasons = useRef({ hover: false, pointer: false, focus: false });
  const dragRef = useRef<{ id: number; x: number; offset: number; moved: boolean } | null>(null);

  function loopWidth() {
    return setRef.current?.offsetWidth ?? 0;
  }

  function applyOffset(next: number) {
    const width = loopWidth();
    if (width > 0) next = ((next % width) + width) % width;
    offsetRef.current = next;
    if (trackRef.current && !reducedRef.current) {
      trackRef.current.style.transform = `translate3d(${-next}px,0,0)`;
    }
  }

  function syncPause() {
    if (resumeTimer.current != null) {
      window.clearTimeout(resumeTimer.current);
      resumeTimer.current = null;
    }
    const held = reasons.current.hover || reasons.current.pointer || reasons.current.focus;
    if (reducedRef.current || held) {
      pausedRef.current = true;
      return;
    }
    resumeTimer.current = window.setTimeout(() => {
      pausedRef.current = false;
    }, RESUME_MS);
  }

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const applyMotion = () => {
      reducedRef.current = mq.matches;
      if (mq.matches && trackRef.current) trackRef.current.style.transform = "";
      syncPause();
      if (!mq.matches && !reasons.current.hover && !reasons.current.pointer && !reasons.current.focus) {
        pausedRef.current = false;
      }
    };
    applyMotion();
    mq.addEventListener("change", applyMotion);

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      if (!pausedRef.current && !reducedRef.current && document.visibilityState !== "hidden") {
        applyOffset(offsetRef.current + (SPEED_PX_PER_SEC * dt) / 1000);
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);

    return () => {
      mq.removeEventListener("change", applyMotion);
      window.cancelAnimationFrame(frame);
      if (resumeTimer.current != null) window.clearTimeout(resumeTimer.current);
    };
    // The loop reads refs. It should start once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    reasons.current.pointer = true;
    syncPause();
    if (reducedRef.current) return;
    dragRef.current = {
      id: event.pointerId,
      x: event.clientX,
      offset: offsetRef.current,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId || reducedRef.current) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < DRAG_START_PX) return;
    drag.moved = true;
    applyOffset(drag.offset - dx);
  }

  function finishPointer(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const moved = Boolean(drag && drag.id === event.pointerId && drag.moved);
    if (drag && drag.id === event.pointerId) dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    reasons.current.pointer = false;
    if (drag && drag.id === event.pointerId && !moved && !reducedRef.current) {
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      const slug = hit instanceof Element ? hit.closest("[data-flavour]")?.getAttribute("data-flavour") : null;
      if (slug) onSelect(slug);
      suppressClick.current = true;
    } else if (moved) {
      suppressClick.current = true;
    }
    syncPause();
  }

  function renderList(copy: boolean) {
    return (
      <ul
        ref={copy ? undefined : setRef}
        aria-hidden={copy ? true : undefined}
        inert={copy ? true : undefined}
        className={copy ? "flavour-belt-copy flex" : "flex"}
      >
        {items.map((item) => {
          const selected = item.id === selectedId;
          return (
            <li key={item.id} className="w-[7.5rem] shrink-0 px-1.5 sm:w-36 lg:w-44">
              <button
                type="button"
                data-flavour={item.id}
                aria-pressed={selected}
                tabIndex={copy ? -1 : undefined}
                onClick={() => {
                  if (suppressClick.current) {
                    suppressClick.current = false;
                    return;
                  }
                  onSelect(item.id);
                }}
                className={`block w-full rounded-2xl bg-white p-1.5 text-center ring-1 transition ${
                  selected ? "ring-2 ring-gold" : "ring-black/10 hover:ring-ink/30"
                }`}
              >
                <span className="relative block aspect-square overflow-hidden rounded-xl bg-white">
                  <Image
                    src={thumbSrc(item.image)}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 120px, 176px"
                    quality={72}
                    loading="lazy"
                    draggable={false}
                    className="object-contain p-1"
                  />
                </span>
                <span
                  className={`mt-1.5 block min-h-[2.6rem] px-0.5 text-[11px] font-semibold leading-tight sm:text-xs ${
                    selected ? "text-ink" : "text-ink/75"
                  }`}
                >
                  {item.name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  if (items.length === 0) return null;

  if (items.length <= 6) {
    return (
      <div className="mt-4">
        <p className="mb-2 text-sm font-semibold text-ink">{label}</p>
        <div className="overflow-x-auto">{renderList(false)}</div>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <p className="mb-2 text-sm font-semibold text-ink">{label}</p>
      <div
        ref={viewportRef}
        className="flavour-belt-viewport cursor-grab active:cursor-grabbing"
        style={{ touchAction: "pan-y" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          reasons.current.hover = true;
          syncPause();
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "mouse") return;
          reasons.current.hover = false;
          syncPause();
        }}
        onFocus={() => {
          reasons.current.focus = true;
          syncPause();
        }}
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
          reasons.current.focus = false;
          syncPause();
        }}
      >
        <div ref={trackRef} className="flavour-belt-track flex w-max will-change-transform">
          {renderList(false)}
          {renderList(true)}
        </div>
      </div>
    </div>
  );
}
