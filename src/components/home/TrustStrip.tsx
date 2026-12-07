import Link from "next/link";
import { CreditCard, MapPin, MessageCircle, Truck } from "lucide-react";
import { socialLinks } from "@/data/social";

const ITEMS = [
  { icon: Truck, label: "Evri tracked", href: "/shipping", external: false },
  { icon: CreditCard, label: "Pay by card", href: "/checkout", external: false },
  { icon: MapPin, label: "Shop in Manchester", href: "/contact", external: false },
  { icon: MessageCircle, label: "WhatsApp us", href: socialLinks.whatsapp.href, external: true },
];

export function TrustStrip() {
  return (
    <section className="pb-2" aria-label="Ways to buy">
      <div className="container-site">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          {ITEMS.map((item) => {
            const className =
              "flex min-h-12 items-center gap-2.5 rounded-2xl bg-white px-3 py-2.5 text-sm font-semibold text-ink ring-1 ring-black/5 transition hover:ring-gold/70";
            const inner = (
              <>
                <item.icon className="h-4 w-4 shrink-0 text-brand-700" aria-hidden />
                <span>{item.label}</span>
              </>
            );
            return (
              <li key={item.label}>
                {item.external ? (
                  <a href={item.href} className={className} target="_blank" rel="noopener noreferrer">
                    {inner}
                  </a>
                ) : (
                  <Link href={item.href} className={className}>
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
