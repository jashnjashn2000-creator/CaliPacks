"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";
import { contactInfo } from "@/data/social";
import { isVapesSectionPath } from "@/lib/vape-routes";
import { TrustStrip } from "@/components/home/TrustStrip";

export function AnnouncementBar() {
  const vapes = isVapesSectionPath(usePathname());
  return (
    <div className="bg-ink border-b border-white/10 text-white/85 text-center text-xs sm:text-[13px] tracking-wide py-2 px-4">
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-semibold">
        <Sparkles className="w-3.5 h-3.5 text-gold inline shrink-0" />
        {vapes ? (
          <span>Hayati vapes · 18+ only · UK delivery</span>
        ) : (
          <span>
            Cali Packs <span className="text-gold font-bold">£0.22</span> each
            · min 25 · 50+ for £0.20
          </span>
        )}
        <span className="hidden sm:inline text-white/25">·</span>
        <a
          href={contactInfo.phoneHref}
          className="text-white underline decoration-gold/60 underline-offset-2 hover:text-gold"
        >
          {contactInfo.phone}
        </a>
        <span className="hidden sm:inline text-white/25">·</span>
        <Link href="/shop" className="text-white underline decoration-gold/60 underline-offset-2 hover:text-gold">
          Shop now · Evri tracked delivery
        </Link>
      </p>
    </div>
  );
}

/** Same icon row as the homepage, without postage copy. */
export function TrustBadges() {
  return <TrustStrip />;
}
