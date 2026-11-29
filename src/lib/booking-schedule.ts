import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { resolveBookingFlowConfig } from "@/lib/chatbot-config";
import { getOpenAiApiKey } from "@/lib/openai-chat-reply";
import { stepIdIndicatesService, stepQuestionIndicatesService } from "@/lib/parse-booking-utterance";
import { prisma } from "@/lib/prisma";

/** What the one-page booking form offers, derived from the approved knowledge base and booking settings. */

const DAYS_AHEAD = 60;

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

/** Keys are weekday names; values are [open, close] pairs as "HH:MM". */
export type WeeklyHours = Record<string, Array<[string, string]>>;

export type BookingDay = {
  date: string;
  label: string;
  /** Every slot within opening hours; unavailable ones are already booked or in the past. */
  times: Array<{ iso: string; label: string; available: boolean }>;
};

export type BookingSchedule = {
  approved: boolean;
  timeZone: string;
  durationMinutes: number;
  services: string[];
  /** Today in `timeZone`, as YYYY-MM-DD. */
  today: string;
  /** Days with opening hours. null when the knowledge base states no opening hours: the customer then proposes a time. */
  days: BookingDay[] | null;
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;

function normalizeWeeklyHours(raw: unknown): WeeklyHours | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: WeeklyHours = {};
  for (const day of DAY_NAMES) {
    const ranges = (raw as Record<string, unknown>)[day];
    if (!Array.isArray(ranges)) continue;
    const valid = ranges.filter(
      (r): r is [string, string] =>
        Array.isArray(r) && r.length === 2 && r.every((t) => typeof t === "string" && TIME_RE.test(t)) && r[0] < r[1],
    );
    if (valid.length) out[day] = valid;
  }
  return Object.keys(out).length ? out : null;
}

/** The parts of a long knowledge base that are likely to mention opening hours. */
function hoursExcerpts(text: string): string {
  const flat = text.replace(/\s+/g, " ");
  const hint = /\b(hours|opening|open (?:daily|from|every)|monday|mon\s*[-–]|weekdays?|weekends?|\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?)\b/gi;
  const chunks: string[] = [];
  let coveredTo = 0;
  for (const match of flat.matchAll(hint)) {
    if (match.index < coveredTo) continue;
    const start = Math.max(coveredTo, match.index - 200);
    coveredTo = match.index + 400;
    chunks.push(flat.slice(start, coveredTo));
    if (chunks.length >= 15) break;
  }
  return chunks.join("\n---\n");
}

type OpeningHours = { hours: WeeklyHours | null; timeZone: string | null };

/** Returns undefined when extraction could not run, so the failure is not cached. */
export async function extractOpeningHours(rawText: string): Promise<OpeningHours | undefined> {
  const excerpts = hoursExcerpts(rawText);
  if (!excerpts) return { hours: null, timeZone: null };
  const apiKey = getOpenAiApiKey();
  if (!apiKey) return undefined;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Extract this business\'s own weekly opening or booking hours from the text. Reply with JSON {"hours": {"monday": [["09:00","17:00"]], "saturday": [["10:00","14:00"]]}, "timeZone": "America/New_York"}. Keys are lowercase English weekday names; expand ranges such as Mon - Fri to every day in them. Times are 24-hour HH:MM. Omit closed days. timeZone is the IANA zone for the time zone the text states with the hours, else null. Use only what the text states explicitly; if it states no hours, reply {"hours": null, "timeZone": null}. Never guess.',
          },
          { role: "user", content: excerpts },
        ],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return undefined;
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const parsed = JSON.parse(json.choices?.[0]?.message?.content ?? "") as { hours?: unknown; timeZone?: unknown };
    return {
      hours: normalizeWeeklyHours(parsed.hours),
      timeZone: typeof parsed.timeZone === "string" ? parsed.timeZone : null,
    };
  } catch {
    return undefined;
  }
}

/** Cached on the knowledge base row and re-read only when its text changes. */
async function loadOpeningHours(organizationId: string, rawText: string, parsedData: unknown): Promise<OpeningHours | null> {
  const data =
    parsedData && typeof parsedData === "object" && !Array.isArray(parsedData)
      ? (parsedData as Record<string, unknown>)
      : {};
  const hash = createHash("sha256").update("v2\n").update(rawText).digest("hex");
  const cached = data.bookingHours as { hash?: string; hours?: unknown; timeZone?: string | null } | undefined;
  if (cached?.hash === hash) return { hours: normalizeWeeklyHours(cached.hours), timeZone: cached.timeZone ?? null };

  const found = await extractOpeningHours(rawText);
  if (!found) return null;
  await prisma.organizationKnowledgeBase.update({
    where: { organizationId },
    data: { parsedData: { ...data, bookingHours: { hash, ...found } } as Prisma.InputJsonValue },
  });
  return found;
}

function wallClock(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
}

/** The instant at which clocks in `timeZone` show the given wall time (expressed as if it were UTC). */
function zonedToInstant(wallAsUtc: number, timeZone: string): Date {
  const offset = (at: number) => wallClock(new Date(at), timeZone) - at;
  const first = wallAsUtc - offset(wallAsUtc);
  return new Date(wallAsUtc - offset(first));
}

function safeTimeZone(value: string | null | undefined): string {
  const zone = value?.trim() || "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return "UTC";
  }
}

async function scheduleDays(args: {
  organizationId: string;
  hours: WeeklyHours;
  timeZone: string;
  durationMinutes: number;
  minGapMinutes: number;
}): Promise<BookingDay[]> {
  const { organizationId, hours, timeZone, durationMinutes, minGapMinutes } = args;
  const now = Date.now();
  const booked = await prisma.appointment.findMany({
    where: {
      organizationId,
      status: { not: "cancelled" },
      endTime: { gt: new Date(now) },
      startTime: { lt: new Date(now + (DAYS_AHEAD + 2) * 86_400_000) },
    },
    select: { startTime: true, endTime: true },
  });

  const duration = durationMinutes * 60_000;
  const gap = minGapMinutes * 60_000;
  const today = new Date(wallClock(new Date(now), timeZone));
  today.setUTCHours(0, 0, 0, 0);
  const timeLabel = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" });
  const dayLabel = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });

  const days: BookingDay[] = [];
  for (let offset = 0; offset < DAYS_AHEAD; offset += 1) {
    const midnight = today.getTime() + offset * 86_400_000;
    const date = new Date(midnight);
    const times: BookingDay["times"] = [];
    for (const [open, close] of hours[DAY_NAMES[date.getUTCDay()]] ?? []) {
      const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
      for (let m = toMinutes(open); m + durationMinutes <= toMinutes(close); m += durationMinutes + minGapMinutes) {
        const start = zonedToInstant(midnight + m * 60_000, timeZone).getTime();
        const taken = booked.some(
          (a) => start < a.endTime.getTime() + gap && start + duration > a.startTime.getTime() - gap,
        );
        times.push({
          iso: new Date(start).toISOString(),
          label: timeLabel.format(start),
          available: start > now && !taken,
        });
      }
    }
    if (times.length) days.push({ date: date.toISOString().slice(0, 10), label: dayLabel.format(date), times });
  }
  return days;
}

export async function loadBookingSchedule(organizationId: string): Promise<BookingSchedule> {
  const [org, kb, settings] = await Promise.all([
    prisma.organization.findUnique({ where: { id: organizationId }, select: { timezone: true } }),
    prisma.organizationKnowledgeBase.findUnique({
      where: { organizationId },
      select: { status: true, rawText: true, parsedData: true },
    }),
    prisma.organizationChatbotSettings.findUnique({
      where: { organizationId },
      select: { services: true, bookingFlow: true },
    }),
  ]);

  const flow = resolveBookingFlowConfig(settings?.bookingFlow);
  const serviceStep = flow.steps.find(
    (s) => s.options.length > 0 && (stepIdIndicatesService(s.id) || stepQuestionIndicatesService(s.question)),
  );
  const listed = Array.isArray(settings?.services) ? settings.services.map((s) => String(s).trim()).filter(Boolean) : [];
  const services = serviceStep ? serviceStep.options.map((o) => o.label) : listed;

  const approved = kb?.status === "approved";
  const opening = kb && approved ? await loadOpeningHours(organizationId, kb.rawText, kb.parsedData) : null;
  // "UTC" is the unset default, so a zone stated beside the hours wins over it.
  const orgZone = org?.timezone?.trim();
  const timeZone = safeTimeZone(orgZone && orgZone !== "UTC" ? orgZone : opening?.timeZone);
  const hours = opening?.hours;
  const days = hours
    ? await scheduleDays({
        organizationId,
        hours,
        timeZone,
        durationMinutes: flow.slotDurationMinutes,
        minGapMinutes: flow.minGapMinutes,
      })
    : null;

  const today = new Date(wallClock(new Date(), timeZone)).toISOString().slice(0, 10);

  return { approved, today, timeZone, durationMinutes: flow.slotDurationMinutes, services, days };
}
