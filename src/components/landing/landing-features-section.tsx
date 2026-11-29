import type { ReactNode } from "react";
import { LANDING_FEATURES, type LandingFeature } from "@/components/landing/landing-features-data";
import { CheckIcon } from "@/components/landing/landing-icons";

const APPROVAL_RULES = [
  "Require approval on ≤ 3-star reviews",
  "Auto-extract business knowledge",
  "SMS alert on escalations",
];

const CONTROLS = ["Custom Brand Tone", "Human-in-the-Loop", "Sentiment Escalation", "Zero Hallucination"];

const bubble = "rounded-2xl px-3.5 py-2.5 text-[13px] leading-5";
const chip = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold";

/** Small illustrations of each agent at work; sample content only. */
const PREVIEWS: Record<LandingFeature["previewType"], ReactNode> = {
  reviews: (
    <div className="space-y-2.5">
      <div className={`${bubble} bg-[var(--color-bg)] text-[var(--color-text)]`}>
        <p className="text-amber-500">★★★★☆</p>
        <p className="mt-1">Great food, a little slow on Friday night.</p>
      </div>
      <div className={`${bubble} ml-6 bg-[var(--lp-solid)] text-white`}>
        Thank you! Fridays are busy, and we are adding staff to keep things moving.
      </div>
      <span className={`${chip} bg-[var(--color-bg)] text-[var(--color-text-muted)]`}>
        <span className="size-1.5 rounded-full bg-amber-500" />
        Waiting for your approval
      </span>
    </div>
  ),
  calendar: (
    <div className="space-y-2">
      <p className="text-[13px] font-semibold text-[var(--color-text)]">Tue, Dec 2</p>
      {[
        { time: "9:00 AM", label: "Booked", taken: true },
        { time: "10:30 AM", label: "Booked by phone agent", fresh: true },
        { time: "11:00 AM", label: "Open" },
      ].map((slot) => (
        <div
          key={slot.time}
          className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] ${
            slot.fresh
              ? "bg-[var(--lp-solid)] text-white"
              : slot.taken
                ? "bg-[var(--color-bg)] text-[var(--color-text-muted)] line-through"
                : "border border-dashed border-[var(--lp-tint-line)] text-[var(--color-text)]"
          }`}
        >
          <span className="font-semibold">{slot.time}</span>
          <span>{slot.label}</span>
        </div>
      ))}
    </div>
  ),
  leads: (
    <div className="space-y-2.5">
      <div className={`${bubble} mr-6 bg-[var(--color-bg)] text-[var(--color-text)]`}>
        Do you cater for 40 people next Saturday?
      </div>
      <div className={`${bubble} ml-6 bg-[var(--lp-solid)] text-white`}>
        Yes, we do! What time works for you?
      </div>
      <span className={`${chip} bg-[var(--color-bg)] text-[var(--color-text-muted)]`}>
        <span className="size-1.5 rounded-full bg-emerald-500" />
        Lead qualified · sent to CRM
      </span>
    </div>
  ),
  guardrails: null,
};

export function LandingFeaturesSection() {
  return (
    <section id="features" className="lp-section">
      <div className="lp-wrap">
        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:gap-16">
          <h2 className="lp-h2">Three agents. One customer journey.</h2>
          <p className="lp-lede">
            Stop treating reviews, bookings, and leads as separate queues. VyntRise connects them so every interaction
            has context and a clear next step.
          </p>
        </div>

        <ul className="lp-swipe mt-10 grid gap-5 lg:mt-16 lg:grid-cols-3" tabIndex={0} aria-label="Agents">
          {LANDING_FEATURES.map((item) => (
            <li
              key={item.title}
              className="flex flex-col overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg)]"
            >
              <div aria-hidden className="min-h-48 select-none bg-[var(--lp-tint)] p-5 sm:p-6">
                {PREVIEWS[item.previewType]}
              </div>
              <div className="flex flex-1 flex-col p-6 sm:p-7">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-full bg-[var(--lp-solid)] text-white [&_svg]:size-4">
                    {item.icon}
                  </span>
                  <p className="text-sm font-semibold text-[var(--lp-accent)]">{item.badge}</p>
                </div>
                <h3 className="mt-4 text-xl font-semibold leading-snug tracking-[-0.02em] text-[var(--color-text)]">
                  {item.title}
                </h3>
                <p className="mt-3 text-base leading-7 text-[var(--color-text-muted)]">{item.desc}</p>
                <ul className="mt-5 space-y-2.5">
                  {item.highlights.map((highlight) => (
                    <li key={highlight} className="flex gap-2.5 text-[15px] leading-6 text-[var(--color-text)]">
                      <CheckIcon className="mt-1 size-4 shrink-0 text-[var(--lp-accent)]" />
                      {highlight}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
        <p className="lp-swipe-hint mt-3" aria-hidden>Swipe to see more →</p>

        <div className="lp-tinted mt-12 grid gap-8 rounded-3xl p-6 sm:p-10 lg:mt-20 lg:grid-cols-[1fr_22rem] lg:items-center lg:gap-16 lg:p-14">
          <div>
            <h3 className="text-[clamp(1.5rem,2.6vw,2.125rem)] font-semibold leading-tight tracking-[-0.025em] text-[var(--color-text)]">
              Your brand voice. Your approval rules. Zero surprises.
            </h3>
            <p className="mt-4 max-w-xl text-base leading-7 text-[var(--color-text-muted)]">
              Configure confidence thresholds, banned keywords, and human-in-the-loop approval triggers for low-star
              reviews or VIP accounts. Nothing goes live without your sign-off.
            </p>
            <p className="mt-5 text-sm font-medium leading-7 text-[var(--color-text)]">{CONTROLS.join(" · ")}</p>
          </div>

          <div className="rounded-2xl border border-[var(--lp-tint-line)] bg-[var(--color-bg)] p-5 sm:p-6">
            <p className="text-sm font-semibold text-[var(--color-text)]">Approval rules</p>
            <ul className="mt-4 space-y-4">
              {APPROVAL_RULES.map((rule) => (
                <li key={rule} className="flex items-center justify-between gap-4 text-sm text-[var(--color-text-muted)]">
                  {rule}
                  <span className="lp-toggle" role="img" aria-label="On" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
