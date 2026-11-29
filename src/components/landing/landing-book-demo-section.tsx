"use client";

import { CONTACT_EMAIL } from "@/lib/brand";
import { trackContactClick, trackLandingCta } from "@/lib/analytics";

const POINTS = ["Email us a few lines about your business", "We reply to arrange a time", "See reviews, bookings and calls in action"];

const SUBJECT = "VyntRise Agent Demo Request";
const BODY = "Hi VyntRise team,\n\nI'd like a demo.\n\nBusiness name:\nWhat we need help with:\nTimes that suit us:\n";
export const DEMO_MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(BODY)}`;

export function LandingBookDemoSection() {
  return (
    <section id="book-demo" className="lp-section">
      <div className="lp-wrap">
        <div className="grid gap-10 rounded-3xl border border-[var(--lp-tint-line)] bg-[var(--lp-tint)] p-6 sm:p-10 lg:grid-cols-2 lg:items-center lg:gap-16 lg:p-14">
          <div>
            <h2 className="lp-h2">Book a demo.</h2>
            <p className="lp-lede mt-4 max-w-md">
              Prefer to see it before you try it? We will show you how VyntRise Agent would work for your business.
            </p>
            <ul className="mt-6 space-y-3">
              {POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 text-[15px] leading-6 text-[var(--color-text)]">
                  <svg className="mt-1 size-4 shrink-0 text-[var(--lp-accent)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  {point}
                </li>
              ))}
            </ul>
            <a
              href={DEMO_MAILTO}
              onClick={() => {
                trackContactClick("email", "demo_request");
                trackLandingCta("Book a demo", "book_demo_section", "mailto");
              }}
              className="lp-btn lp-btn-solid mt-8"
            >
              Email us for a demo
            </a>
          </div>

          <div aria-hidden className="mx-auto w-full max-w-md select-none rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-sm shadow-[var(--shadow-lg)]">
            <p className="border-b border-[var(--color-border)] pb-3 text-[var(--color-text-muted)]">
              To: <span className="font-semibold text-[var(--color-text)]">{CONTACT_EMAIL}</span>
            </p>
            <p className="border-b border-[var(--color-border)] py-3 text-[var(--color-text-muted)]">
              Subject: <span className="font-semibold text-[var(--color-text)]">{SUBJECT}</span>
            </p>
            <p className="whitespace-pre-line pt-3 leading-7 text-[var(--color-text)]">{BODY.trim()}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
