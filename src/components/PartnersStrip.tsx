import { useEffect, useState } from "react";
import type { Partner } from "../features/account/api/info";
import { loadPartners, MIN_SLIDING } from "./partnersList";
import "./PartnersStrip.css";

const Logo = ({ partner, hidden = false }: { partner: Partner; hidden?: boolean }) => {
  const img = <img src={partner.logo ?? ""} alt={hidden ? "" : partner.name} loading="lazy" className="tm-partner-logo" />;
  return (
    <li className="tm-partner" aria-hidden={hidden || undefined}>
      {partner.website ? (
        <a href={partner.website} target="_blank" rel="noopener noreferrer" tabIndex={hidden ? -1 : undefined} title={partner.name}>
          {img}
        </a>
      ) : (
        img
      )}
    </li>
  );
};

/**
 * "Our partners": the partners added in the dashboard (CMS → Legal → Partners)
 * that are active and have a logo, sliding slowly above the footer. Hovering
 * or focusing pauses it. Hidden while there are none.
 */
export function PartnersStrip() {
  const [partners, setPartners] = useState<Partner[]>([]);

  useEffect(() => {
    let live = true;
    loadPartners().then((all) => {
      if (live) setPartners(all.filter((p) => p.is_active !== false && p.logo));
    });
    return () => {
      live = false;
    };
  }, []);

  if (partners.length === 0) return null;
  const sliding = partners.length >= MIN_SLIDING;

  return (
    <section aria-labelledby="tm-partners-title" className="bg-white px-6 py-10 md:px-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#FF6F1E]">Our partners</p>
          <h2 id="tm-partners-title" className="text-xl font-extrabold text-[#181818] md:text-2xl">
            Trusted by the companies behind your trip
          </h2>
        </div>
        <a href="/partners" className="whitespace-nowrap font-semibold text-[#023E8A] hover:underline">
          Become a partner →
        </a>
      </div>
      {sliding ? (
        <div className="tm-partners-marquee">
          <ul className="tm-partners-track">
            {partners.map((p) => <Logo key={p.id} partner={p} />)}
            {/* The same row again, so the slide loops without a jump */}
            {partners.map((p) => <Logo key={`again-${p.id}`} partner={p} hidden />)}
          </ul>
        </div>
      ) : (
        <ul className="tm-partners-row">
          {partners.map((p) => <Logo key={p.id} partner={p} />)}
        </ul>
      )}
    </section>
  );
}
