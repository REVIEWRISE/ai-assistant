"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BookingCalendar } from "@/components/booking-calendar";
import type { BookingSchedule } from "@/lib/booking-schedule";

type Props = {
  organizationId: string;
  organizationName: string;
  logoUrl: string | null;
  description: string | null;
  themeColor: string;
  /** The chatbot's colour for text and icons drawn on top of the theme colour. */
  iconColor: string;
  channel: "link" | "qr";
  schedule: BookingSchedule;
};

const FIELD =
  "w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-3 text-base font-normal text-[var(--color-text)] outline-none transition focus:border-[var(--accent)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--accent)_18%,transparent)]";
const LABEL = "flex flex-col gap-1.5 text-sm font-medium text-[var(--color-text)]";
/** Longer lists are collapsed so the calendar stays in view. */
const VISIBLE_SERVICES = 6;
const CHIP =
  "max-w-full rounded-2xl border text-left [overflow-wrap:anywhere] px-3 py-1.5 text-xs font-medium transition hover:-translate-y-0.5 motion-reduce:transform-none";
const PRIMARY =
  "rounded-lg px-4 py-2 text-sm font-semibold shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none";

export function BookingForm({ organizationId, organizationName, logoUrl, description, themeColor, iconColor, channel, schedule }: Props) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [step, setStep] = useState<1 | 2>(1);
  const [service, setService] = useState("");
  const [typedTime, setTypedTime] = useState("");
  const [allServices, setAllServices] = useState(false);

  const day = schedule.days?.find((d) => d.date === date);
  const hasOpenTime = !schedule.days || schedule.days.some((d) => d.times.some((t) => t.available));

  // Without published hours the customer types a time, read in their own time zone.
  const chosen = schedule.days ? slot : typedTime;
  const chosenLabel =
    chosen && !Number.isNaN(Date.parse(chosen))
      ? new Intl.DateTimeFormat("en-US", {
          timeZone: schedule.days ? schedule.timeZone : undefined,
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
        }).format(new Date(chosen))
      : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim();

    const start = new Date(chosen);
    if (Number.isNaN(start.getTime())) {
      setError("Please choose a date and time.");
      return;
    }
    if (start.getTime() <= Date.now()) {
      setError("Please choose a time in the future.");
      return;
    }

    const name = value("name");
    const email = value("email");
    const phone = value("phone");
    const note = value("note");
    const when = chosenLabel;
    const answers = [
      { stepId: "service", question: "Service", answer: service },
      { stepId: "preferred_datetime", question: "Date and time", answer: when },
      { stepId: "phone", question: "Phone number", answer: phone },
      { stepId: "message", question: "Message", answer: note },
    ].filter((a) => a.answer);

    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/embed/chatbot/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId,
          channel,
          form: true,
          customerName: name,
          customerEmail: email,
          bookingFlowQa: answers,
          message: answers.map((a) => `${a.question}: ${a.answer}`).join("\n").slice(0, 4000),
          parsed: {
            isBookingIntent: true,
            serviceDescription: service || null,
            customerName: name,
            customerEmail: email,
            startTimeIso: start.toISOString(),
            endTimeIso: new Date(start.getTime() + schedule.durationMinutes * 60_000).toISOString(),
          },
        }),
      });
      const data = (await res.json()) as { saved?: boolean; reply?: string; error?: string };
      if (data.saved) {
        setDone(when);
      } else {
        setError(data.reply || data.error || "We couldn't complete that booking. Please try again.");
        setSlot("");
        setStep(1);
        router.refresh();
      }
    } catch {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  // The chosen service stays visible after the list is collapsed again.
  const shownServices = allServices
    ? schedule.services
    : schedule.services.filter((name, index) => index < VISIBLE_SERVICES || name === service);
  const hiddenCount = schedule.services.length - shownServices.length;

  const accent = { "--accent": themeColor } as CSSProperties;
  const selectedStyle = { background: themeColor, borderColor: themeColor, color: iconColor };
  const summary = [
    { label: "Service", value: service },
    { label: "When", value: chosenLabel },
  ];

  return (
    <div
      style={accent}
      className="grid w-full overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl md:h-[720px] md:max-h-[calc(100dvh-4rem)] md:grid-cols-[320px_1fr] md:grid-rows-[minmax(0,1fr)]"
    >
      <aside
        className="relative flex flex-col gap-5 overflow-hidden p-6 md:p-8"
        style={{ background: `linear-gradient(150deg, ${themeColor}, color-mix(in srgb, ${themeColor} 80%, #0b1020))`, color: iconColor }}
      >
        <span aria-hidden className="absolute -right-16 -top-16 size-48 rounded-full bg-white/10" />
        <span aria-hidden className="absolute -bottom-20 -left-10 size-56 rounded-full bg-white/5" />
        <div className="relative flex items-center gap-3 md:flex-col md:items-start md:gap-4">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded logos can live on any host
            <img src={logoUrl} alt="" className="size-14 rounded-2xl bg-white object-contain p-1 shadow-lg" />
          ) : (
            <span aria-hidden className="flex size-14 items-center justify-center rounded-2xl bg-white/20 text-2xl font-bold">
              {organizationName.charAt(0).toUpperCase()}
            </span>
          )}
          <div>
            <p className="text-xs font-medium uppercase tracking-widest opacity-70">Book with</p>
            <h1 className="text-xl font-bold leading-tight md:text-2xl">{organizationName}</h1>
          </div>
        </div>
        {description ? <p className="relative line-clamp-4 text-sm opacity-80">{description}</p> : null}
        <p className="relative text-sm opacity-80">{schedule.durationMinutes} minute appointment</p>
        <dl className="relative mt-auto flex flex-col gap-3 rounded-2xl bg-white/10 p-4 backdrop-blur">
          {summary.map((item) => (
            <div key={item.label}>
              <dt className="text-xs uppercase tracking-wider opacity-70">{item.label}</dt>
              <dd className="text-sm font-semibold [overflow-wrap:anywhere]">{item.value || "Not chosen yet"}</dd>
            </div>
          ))}
        </dl>
      </aside>

      {done ? (
        <div role="status" className="flex min-h-[640px] flex-col items-center justify-center gap-3 p-10 text-center md:min-h-0">
          <span aria-hidden className="flex size-20 items-center justify-center rounded-full text-4xl shadow-lg" style={selectedStyle}>
            ✓
          </span>
          <h2 className="text-2xl font-bold text-[var(--color-text)]">Request received</h2>
          <p className="max-w-sm text-sm text-[var(--color-text-muted)]">
            {organizationName} has your booking for {done}. A confirmation will be sent to your email.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="flex min-h-[640px] min-w-0 flex-col gap-6 p-5 md:min-h-0 md:overflow-y-auto md:p-10">
          <ol className="flex gap-3">
            {["Date & time", "Your details"].map((name, index) => (
              <li key={name} aria-current={step === index + 1 ? "step" : undefined} className="flex-1">
                <span
                  aria-hidden
                  className="block h-1.5 rounded-full bg-[var(--color-border)] transition-colors"
                  style={step > index ? { background: themeColor } : undefined}
                />
                <span className="mt-2 block text-xs font-semibold text-[var(--color-text-muted)]">
                  {index + 1}. {name}
                </span>
              </li>
            ))}
          </ol>

          {error ? (
            <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600">
              {error}
            </p>
          ) : null}

          {step === 1 ? (
            <>
              {schedule.services.length > 0 ? (
                <fieldset className="min-w-0">
                  <legend className="mb-2 text-sm font-semibold text-[var(--color-text)]">What do you need? (optional)</legend>
                  <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto py-0.5">
                    {shownServices.map((name) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={service === name}
                        title={name}
                        onClick={() => setService(service === name ? "" : name)}
                        className={`${CHIP} border-[var(--color-border)] text-[var(--color-text)]`}
                        style={service === name ? selectedStyle : undefined}
                      >
                        <span className="line-clamp-2">{name}</span>
                      </button>
                    ))}
                  </div>
                  {schedule.services.length > VISIBLE_SERVICES ? (
                    <button
                      type="button"
                      aria-expanded={allServices}
                      onClick={() => setAllServices(!allServices)}
                      className="mt-2 text-sm font-semibold text-[var(--accent)]"
                    >
                      {allServices ? "Show fewer" : `Show ${hiddenCount} more`}
                    </button>
                  ) : null}
                </fieldset>
              ) : null}

              {!schedule.days ? (
                <label className={LABEL}>
                  Preferred date and time
                  <input type="datetime-local" value={typedTime} onChange={(e) => setTypedTime(e.target.value)} className={FIELD} />
                </label>
              ) : !hasOpenTime ? (
                <p className="text-sm text-[var(--color-text-muted)]">
                  No open times in the coming weeks. Please contact {organizationName} directly.
                </p>
              ) : (
                <div className="grid flex-1 gap-5 lg:min-h-[340px] lg:grid-cols-[1fr_240px] lg:grid-rows-[minmax(0,1fr)]">
                  <BookingCalendar
                    days={schedule.days}
                    today={schedule.today}
                    selected={date}
                    themeColor={themeColor}
                    iconColor={iconColor}
                    onSelect={(next) => {
                      setDate(next);
                      setSlot("");
                    }}
                  />
                  <div className="flex min-h-0 flex-col">
                    <p className="mb-2 text-sm font-semibold text-[var(--color-text)]">{day ? day.label : "Available times"}</p>
                    {day ? (
                      <div className="grid max-h-72 grid-cols-3 content-start gap-2 overflow-y-auto p-0.5 lg:max-h-none lg:min-h-0 lg:flex-1 lg:basis-0 lg:grid-cols-1">
                        {day.times.map((t) => (
                          <button
                            key={t.iso}
                            type="button"
                            disabled={!t.available}
                            aria-pressed={slot === t.iso}
                            onClick={() => setSlot(t.iso)}
                            className="rounded-lg border border-[var(--color-border)] px-2 py-1.5 text-sm font-semibold text-[var(--color-text)] transition enabled:hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:bg-[var(--color-raised)] disabled:text-[var(--color-text-muted)] disabled:line-through disabled:opacity-40"
                            style={slot === t.iso ? selectedStyle : undefined}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-[var(--color-border)] p-4 text-center text-sm text-[var(--color-text-muted)]">
                        Pick a date to see times.
                      </p>
                    )}
                    <p className="mt-2 text-xs text-[var(--color-text-muted)]">{schedule.timeZone.replace(/_/g, " ")} time</p>
                  </div>
                </div>
              )}

              <button
                key="continue"
                type="button"
                disabled={!chosenLabel}
                onClick={() => {
                  setError("");
                  setStep(2);
                }}
                className={`${PRIMARY} mt-auto shrink-0 self-end`}
                style={{ background: themeColor, color: iconColor }}
              >
                Continue →
              </button>
            </>
          ) : null}

          {/* Stays mounted so typed details survive going back to change the time. */}
          <div className={step === 2 ? "grid flex-1 gap-4 sm:grid-cols-2 sm:grid-rows-[auto_auto_1fr_auto]" : "hidden"}>
            <label className={`${LABEL} sm:col-span-2`}>
              Name
              <input name="name" placeholder="Your full name" required maxLength={200} autoComplete="name" className={FIELD} />
            </label>
            <label className={LABEL}>
              Phone number
              <input name="phone" placeholder="+1 555 123 4567" type="tel" required minLength={7} maxLength={30} autoComplete="tel" className={FIELD} />
            </label>
            <label className={LABEL}>
              Email
              <input name="email" placeholder="you@example.com" type="email" required maxLength={254} autoComplete="email" className={FIELD} />
            </label>
            <label className={`${LABEL} min-h-0 sm:col-span-2`}>
              Message (optional)
              <textarea name="note" placeholder="Anything we should know before your appointment?" rows={3} maxLength={1000} className={`${FIELD} min-h-24 flex-1 resize-none`} />
            </label>
            <div className="flex items-center justify-between gap-3 self-end sm:col-span-2">
              <button type="button" onClick={() => setStep(1)} className="text-sm font-semibold text-[var(--color-text-muted)]">
                ← Back
              </button>
              <button type="submit" disabled={sending} className={PRIMARY} style={{ background: themeColor, color: iconColor }}>
                {sending ? "Booking…" : "Book appointment"}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
