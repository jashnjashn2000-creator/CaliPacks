"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { SearchHit } from "@/lib/client-search";

/** Header search. Same dark field as before, with name matches underneath. */
export function ProductSearch({
  autoFocus = false,
  onNavigate,
}: {
  autoFocus?: boolean;
  onNavigate?: () => void;
}) {
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      return;
    }
    let cancel = false;
    import("@/lib/client-search").then((mod) => {
      if (!cancel) setHits(mod.searchByName(q));
    });
    return () => {
      cancel = true;
    };
  }, [query]);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  return (
    <div ref={boxRef} className="relative">
      <form action="/shop/" method="get" role="search">
        <label htmlFor={listId} className="sr-only">
          Search products
        </label>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/40" />
        <input
          id={listId}
          type="search"
          name="q"
          value={query}
          autoFocus={autoFocus}
          autoComplete="off"
          placeholder="Search products..."
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="min-h-12 w-full rounded-xl border border-white/10 bg-graphite py-3 pl-12 pr-4 text-sm font-medium text-white placeholder:text-white/40 transition-all focus:border-gold/70 focus:outline-none focus:ring-2 focus:ring-gold/25"
        />
      </form>
      {open && query.trim().length >= 2 ? (
        <div className="absolute left-0 right-0 top-[calc(100%+0.4rem)] z-50 overflow-hidden rounded-xl bg-white text-ink shadow-2xl ring-1 ring-black/10">
          {hits.length === 0 ? (
            <p className="px-4 py-3 text-sm font-medium text-graphite/70">No products with that name.</p>
          ) : (
            <ul>
              {hits.map((hit) => (
                <li key={hit.id}>
                  <Link
                    href={`/product/${hit.slug}`}
                    onClick={() => {
                      setOpen(false);
                      onNavigate?.();
                    }}
                    className="flex min-h-11 items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-brand-50"
                  >
                    <span className="line-clamp-2 font-semibold leading-snug">{hit.name}</span>
                    <span className="shrink-0 text-sm font-bold text-ink">
                      {hit.from ? "From " : ""}
                      {formatPrice(hit.price)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => {
              boxRef.current?.querySelector("form")?.requestSubmit();
            }}
            className="block min-h-11 w-full border-t border-black/5 px-4 py-3 text-left text-sm font-bold text-brand-700 hover:bg-brand-50"
          >
            See all results
          </button>
        </div>
      ) : null}
    </div>
  );
}
