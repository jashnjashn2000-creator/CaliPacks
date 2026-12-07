"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import type { SearchHit } from "@/lib/client-search";

export function ProductSearch() {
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
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
        <input
          id={listId}
          type="search"
          name="q"
          value={query}
          autoComplete="off"
          placeholder="Search products"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="h-11 w-full rounded-full border border-white/15 bg-white/10 pl-10 pr-4 text-sm font-medium text-white placeholder:text-white/45 focus:border-gold focus:bg-white focus:text-ink focus:outline-none focus:placeholder:text-ink/40"
        />
      </form>
      {open && query.trim().length >= 2 ? (
        <div className="absolute left-0 right-0 top-[calc(100%+0.4rem)] z-50 overflow-hidden rounded-2xl bg-white text-ink shadow-xl ring-1 ring-black/10">
          {hits.length === 0 ? (
            <p className="px-4 py-3 text-sm font-medium text-graphite/70">No products with that name.</p>
          ) : (
            <ul>
              {hits.map((hit) => (
                <li key={hit.id}>
                  <Link
                    href={`/product/${hit.slug}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-cream"
                  >
                    <span className="line-clamp-2 font-semibold leading-snug">{hit.name}</span>
                    <span className="price shrink-0 text-sm font-bold">
                      {hit.from ? "From " : ""}
                      {formatPrice(hit.price)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <button
            type="submit"
            formAction="/shop/"
            onClick={() => {
              const form = boxRef.current?.querySelector("form");
              form?.requestSubmit();
            }}
            className="block w-full border-t border-black/5 px-4 py-3 text-left text-sm font-bold text-brand-700 hover:bg-cream"
          >
            See all results
          </button>
        </div>
      ) : null}
    </div>
  );
}
