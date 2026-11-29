const CATEGORIES: Record<string, string> = {
  "Habesha Market & Carry Out": "Hospitality",
  "Liya Cookies": "Bakery & Retail",
  "Nazaret Market": "Grocery",
};

/** Add a customer's own logo file, with their permission, e.g. "/logos/habesha-food.svg". Initials show until then. */
const LOGOS: Record<string, string> = {};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

const STATS = [
  { value: "250k+", label: "Messages handled" },
  { value: "< 2 min", label: "Avg response time" },
  { value: "99.4%", label: "Automation accuracy" },
  { value: "35 hrs", label: "Saved per location / mo" },
];

export function LandingTrustedSection({ names = [] }: { names?: readonly string[] }) {
  return (
    <section id="trusted" className="border-b border-[var(--color-border)]">
      <div className="lp-wrap py-12 sm:py-16">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
          {STATS.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="mt-2.5 text-sm text-[var(--color-text-muted)]">{label}</dt>
              <dd className="text-[clamp(2rem,4vw,3rem)] font-semibold leading-none tracking-[-0.03em] text-[var(--lp-accent)]">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {names.length > 0 ? (
          <div className="mt-10 border-t border-[var(--color-border)] pt-8">
            <p className="text-sm text-[var(--color-text-muted)]">Trusted by 150+ local teams, including</p>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {names.map((name) => (
                <li
                  key={name}
                  className="flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4"
                >
                  {LOGOS[name] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- small static logo of unknown proportions
                    <img src={LOGOS[name]} alt="" className="size-12 shrink-0 rounded-xl bg-white object-contain p-1" />
                  ) : (
                    <span
                      aria-hidden
                      className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[var(--lp-solid)] text-base font-semibold text-white"
                    >
                      {initials(name)}
                    </span>
                  )}
                  <span>
                    <span className="block text-[15px] font-semibold text-[var(--color-text)]">{name}</span>
                    {CATEGORIES[name] ? (
                      <span className="block text-sm text-[var(--color-text-muted)]">{CATEGORIES[name]}</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
