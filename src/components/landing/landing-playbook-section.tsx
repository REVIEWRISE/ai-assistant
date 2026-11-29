import Link from "next/link";

const STEPS = [
  {
    title: "Connect your channels",
    body: "Link your Google Business profile, calendars and messaging in a few clicks. No coding and no migration.",
  },
  {
    title: "Set your tone and rules",
    body: "Teach the agent your services and voice, and choose which replies need your approval first.",
  },
  {
    title: "Go live and watch",
    body: "Agents answer reviews, book appointments and qualify leads while you follow everything on one dashboard.",
  },
] as const;

export function LandingPlaybookSection({
  registerHref,
  isLoggedIn,
}: {
  registerHref: string;
  isLoggedIn: boolean;
}) {
  return (
    <section id="playbook" className="lp-section lp-tinted">
      <div className="lp-wrap">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="lp-h2">Live in 15 minutes.</h2>
            <p className="lp-lede mt-4">
              VyntRise works alongside the tools you already use and starts saving time on day one.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
            <dl className="flex gap-8 sm:gap-10">
              <div className="flex flex-col-reverse">
                <dt className="mt-1 text-sm text-[var(--color-text-muted)]">Initial onboarding</dt>
                <dd className="text-3xl font-semibold tracking-[-0.03em] text-[var(--lp-accent)]">12 mins</dd>
              </div>
              <div className="flex flex-col-reverse">
                <dt className="mt-1 text-sm text-[var(--color-text-muted)]">Faster review turnaround</dt>
                <dd className="text-3xl font-semibold tracking-[-0.03em] text-[var(--lp-accent)]">+42%</dd>
              </div>
            </dl>
            <Link href={registerHref} className="lp-btn lp-btn-solid">
              {isLoggedIn ? "Open dashboard" : "Start free trial"}
            </Link>
          </div>
        </div>

        <ol className="mt-10 grid gap-3 md:grid-cols-3 md:gap-5 lg:mt-14">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="grid grid-cols-[2.5rem_1fr] gap-x-3 rounded-3xl border border-[var(--lp-tint-line)] bg-[var(--color-bg)] p-5 md:block md:p-7"
            >
              <span className="row-span-2 text-[2rem] font-semibold leading-none md:text-[2.75rem] tracking-[-0.04em] text-[var(--lp-accent)]">
                {index + 1}
              </span>
              <h3 className="text-lg md:mt-5 md:text-xl font-semibold tracking-[-0.02em] text-[var(--color-text)]">{step.title}</h3>
              <p className="mt-2.5 text-base leading-7 text-[var(--color-text-muted)]">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
