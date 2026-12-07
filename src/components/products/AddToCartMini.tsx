"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Check } from "lucide-react";
import { Product } from "@/types";
import { useCart } from "@/context/CartContext";

export function AddToCartMini({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  const qty = product.minOrder || 1;

  if (product.options?.length) {
    return (
      <Link
        href={`/product/${product.slug}`}
        className="btn-primary mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm"
      >
        {product.slug === "vacuum-sealer-rolls"
          ? "Choose size"
          : (product.tags || []).includes("flavour-options")
            ? "Choose flavour"
            : (product.tags || []).includes("colour-options")
              ? "Choose colour"
              : "Choose option"}
      </Link>
    );
  }

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, qty);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  return (
    <button
      type="button"
      onClick={handleAdd}
      className="btn-primary mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm"
    >
      {added ? (
        <>
          <Check className="w-4 h-4" />
          Added
        </>
      ) : (
        <>
          <ShoppingBag className="w-4 h-4" />
          Add {qty > 1 ? `${qty} pcs` : "to Cart"}
        </>
      )}
    </button>
  );
}
