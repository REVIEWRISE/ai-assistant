"use client";

import { trackLandingCta } from "@/lib/analytics";

const POINTS = ["Pick a day and time that suits you", "Tell us about your business", "See reviews, bookings and calls in action"];

// Illustration only: real open times come from the booking page the button opens.
const SAMPLE_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);
const SAMPLE_TIMES = ["9:00", "10:30", "1:00", "3:30"];

/** `href` is our own public booking page, or an email link until one is configured. */
export function LandingBookDemoSection({ href }: { href: string }) {
  return (
    <section id="book-demo" className="lp-section lp-tinted">
      <div className="lp-wrap">
        <div className="grid gap-10 rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg)] p-6 sm:p-10 lg:grid-cols-2 lg:items-center lg:gap-16 lg:p-14">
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
              href={href}
              onClick={() => trackLandingCta("Book a demo", "book_demo_section", href.split("?")[0])}
              className="lp-btn lp-btn-solid mt-8"
            >
              Book a demo
            </a>
          </div>

          <div aria-hidden className="mx-auto w-full max-w-md select-none rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-lg)]">
            <p className="text-sm font-semibold text-[var(--color-text)]">Choose a time</p>
            <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-xs">
              {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
                <span key={index} className="font-medium text-[var(--color-text-muted)]">
                  {day}
                </span>
              ))}
              {SAMPLE_DAYS.map((day) => {
                const weekend = day % 7 === 1 || day % 7 === 0;
                return (
                  <span
                    key={day}
                    className={`flex h-8 items-center justify-center rounded-lg ${
                      day === 17
                        ? "bg-[var(--lp-solid)] font-semibold text-white"
                        : weekend
                          ? "text-[var(--color-text-muted)] opacity-40"
                          : "font-medium text-[var(--color-text)]"
                    }`}
                  >
                    {day}
                  </span>
                );
              })}
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2 border-t border-[var(--color-border)] pt-4 text-center text-xs font-semibold">
              {SAMPLE_TIMES.map((time) => (
                <span
                  key={time}
                  className={`rounded-lg border py-2 ${
                    time === "10:30"
                      ? "border-[var(--lp-solid)] bg-[var(--lp-solid)] text-white"
                      : "border-[var(--color-border)] text-[var(--color-text)]"
                  }`}
                >
                  {time}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
