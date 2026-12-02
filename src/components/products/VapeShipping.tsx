import { vapeShippingBullets } from "@/lib/shipping";

/** Compact vape postage only. Used on the vapes category and Hayati product pages. */
export function VapeShippingNotes({ eachGbp, boxGbp }: { eachGbp: number; boxGbp: number }) {
  return (
    <section aria-label="Delivery" className="mb-6">
      <h2 className="mb-2 text-sm font-bold text-ink">Delivery</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm font-semibold text-ink">
        {vapeShippingBullets(eachGbp, boxGbp).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
