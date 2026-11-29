"use client";

import Link from "next/link";
import { siCalendly, siFacebook, siGoogle, siGooglecalendar, siWhatsapp, siYelp, siZapier, type SimpleIcon } from "simple-icons";
import { trackLandingCta } from "@/lib/analytics";

type IntegrationItem = {
  name: string;
  type: string;
  /** Brand mark from simple-icons; null shows a plain calendar icon. */
  icon: SimpleIcon | null;
  color: string;
};

const INTEGRATION_LIST: IntegrationItem[] = [
  { name: "Google Business Profile", type: "Review & Maps Sync", icon: siGoogle, color: `#${siGoogle.hex}` },
  { name: "Yelp for Business", type: "Review & Reputation", icon: siYelp, color: `#${siYelp.hex}` },
  { name: "Facebook Reviews", type: "Social Reputation", icon: siFacebook, color: `#${siFacebook.hex}` },
  { name: "Google Calendar", type: "Real-time Availability", icon: siGooglecalendar, color: `#${siGooglecalendar.hex}` },
  // simple-icons does not ship Microsoft marks.
  { name: "Microsoft Outlook 365", type: "Enterprise Schedule", icon: null, color: "#0078D4" },
  { name: "Calendly", type: "Booking Links", icon: siCalendly, color: `#${siCalendly.hex}` },
  { name: "WhatsApp Business", type: "Inbound Messaging", icon: siWhatsapp, color: `#${siWhatsapp.hex}` },
  { name: "Zapier & Webhooks", type: "Custom Automations", icon: siZapier, color: `#${siZapier.hex}` },
];

function Logo({ item }: { item: IntegrationItem }) {
  return (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--color-border)] bg-white">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill={item.icon ? item.color : "none"} stroke={item.icon ? undefined : item.color} strokeWidth={item.icon ? undefined : 2}>
        {item.icon ? (
          <path d={item.icon.path} />
        ) : (
          <>
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </>
        )}
      </svg>
    </span>
  );
}

export function LandingIntegrationsSection({
  registerHref,
  isLoggedIn,
}: {
  integrations?: readonly string[];
  registerHref: string;
  isLoggedIn: boolean;
}) {
  const ctaHref = isLoggedIn ? "/dashboard" : registerHref;
  const ctaLabel = isLoggedIn ? "Manage integrations" : "Start free trial";

  return (
    <section id="integrations" className="lp-section lp-tinted">
      <div className="lp-wrap">
        <div className="max-w-3xl">
          <h2 className="lp-h2">Connects seamlessly with the tools you already use.</h2>
          <p className="lp-lede mt-5 max-w-2xl">
            Keep your existing Google listings, calendars, and customer channels. VyntRise adds the AI coordination
            layer without forcing a system replacement.
          </p>
        </div>

        <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-14 lg:grid-cols-4">
          {INTEGRATION_LIST.map((item) => (
            <li
              key={item.name}
              className="flex flex-col items-start gap-3 rounded-2xl border border-[var(--lp-tint-line)] bg-[var(--color-bg)] p-4 sm:flex-row sm:items-center sm:gap-4"
            >
              <Logo item={item} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold sm:text-[15px] text-[var(--color-text)]">{item.name}</span>
                <span className="block text-xs text-[var(--color-text-muted)] sm:text-sm">{item.type}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-12 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-base font-semibold text-[var(--color-text)]">Need a custom CRM or POS integration?</p>
            <p className="mt-1 text-sm leading-6 text-[var(--color-text-muted)]">
              We provide standard REST webhooks and custom connector setups for Enterprise teams.
            </p>
          </div>
          <Link
            href={ctaHref}
            onClick={() => trackLandingCta(isLoggedIn ? "Manage Integrations" : "Start free trial", "integrations_bar", ctaHref)}
            className="lp-btn lp-btn-solid w-full shrink-0 sm:w-auto"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}
