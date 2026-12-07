import Link from "next/link";
import { caliPackPostageLabel } from "@/lib/shipping";
import { VAPE_BOX_POSTAGE_GBP, VAPE_EACH_POSTAGE_GBP } from "@/data/vapes";
import { formatPrice } from "@/lib/utils";

const LINES = [
  `Cali Packs: ${caliPackPostageLabel.replace(/^Postage /, "")}`,
  `Vapes: ${formatPrice(VAPE_EACH_POSTAGE_GBP)} on a single, ${formatPrice(VAPE_BOX_POSTAGE_GBP)} if the order includes a box`,
  "You pay the highest postage once",
];

/** One postage summary for the homepage. Product cards do not repeat it. */
export function DeliveryStrip() {
  return (
    <section className="py-6" aria-label="Delivery">
      <div className="container-site">
        <div className="rounded-2xl bg-white px-4 py-4 ring-1 ring-black/5 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-ink">UK delivery</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm font-medium text-graphite">
                {LINES.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            <Link href="/shipping" className="shrink-0 text-sm font-bold text-brand-700 hover:underline">
              Delivery details
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
