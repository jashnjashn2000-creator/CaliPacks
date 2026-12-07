"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { priceCartItems } from "@/lib/pricing";
import { quoteForCart } from "@/lib/shipping";
import { formatPrice } from "@/lib/utils";

/** Mobile bar with the item count and the basket total, including postage. */
export function StickyBasket() {
  const pathname = usePathname() || "/";
  const { items, itemCount, ready } = useCart();
  const hidden =
    !ready ||
    itemCount < 1 ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/checkout");

  if (hidden) return null;

  const total = priceCartItems(items).subtotalGbp + quoteForCart(items).price;

  return (
    <>
      <div className="h-20 md:hidden" aria-hidden />
      <div className="fixed inset-x-0 bottom-0 z-40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <Link
          href="/cart"
          className="flex min-h-14 items-center justify-between rounded-2xl bg-ink px-4 text-white shadow-[0_12px_30px_rgba(5,31,32,0.28)]"
        >
          <span className="inline-flex items-center gap-2 text-sm font-bold">
            <ShoppingBag className="h-5 w-5 text-gold" />
            Basket · {itemCount} {itemCount === 1 ? "item" : "items"}
          </span>
          <span className="text-base font-extrabold tabular-nums text-gold">{formatPrice(total)}</span>
        </Link>
      </div>
    </>
  );
}
