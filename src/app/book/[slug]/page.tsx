import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { BookingForm } from "@/components/booking-form";
import { bookingGateUserMessage } from "@/lib/booking-org-gate";
import { loadBookingSchedule } from "@/lib/booking-schedule";
import { assertOrgFeatureAccess } from "@/lib/entitlements";
import { prisma } from "@/lib/prisma";
import { loadPublicChatbotConfig } from "@/lib/public-chatbot-config";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ src?: string }>;
};

function findOrganization(slug: string) {
  return prisma.organization.findUnique({
    where: { bookingSlug: slug.toLowerCase() },
    select: { id: true, name: true, logoUrl: true, description: true },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const org = await findOrganization((await params).slug);
  const title = org ? `Book with ${org.name}` : "Booking";
  return {
    title,
    openGraph: { title, description: "Book an appointment online." },
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function PublicBookingPage({ params, searchParams }: Props) {
  const org = await findOrganization((await params).slug);
  if (!org) notFound();

  const access = await assertOrgFeatureAccess(org.id, "web_chatbot");
  if (!access.ok) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center p-6 text-center text-sm text-[var(--color-text-muted)]">
        Online booking is not available for {org.name} right now. Please contact them directly.
      </main>
    );
  }

  const [cfg, schedule] = await Promise.all([loadPublicChatbotConfig(org.id), loadBookingSchedule(org.id)]);
  const channel = (await searchParams)?.src === "qr" ? "qr" : "link";

  return (
    <main
      className="flex min-h-[100dvh] items-center justify-center p-3 md:p-8"
      style={{ background: `radial-gradient(circle at 20% 0%, color-mix(in srgb, ${cfg.themeColor} 22%, transparent), transparent 55%)` }}
    >
      <div className="w-full max-w-6xl">
      {schedule.approved ? (
        <BookingForm
          organizationId={org.id}
          organizationName={org.name}
          logoUrl={org.logoUrl}
          description={org.description}
          themeColor={cfg.themeColor}
          iconColor={cfg.iconColor}
          channel={channel}
          schedule={schedule}
        />
      ) : (
        <p className="text-center text-sm text-[var(--color-text-muted)]">{bookingGateUserMessage("kb_not_approved")}</p>
      )}
      </div>
    </main>
  );
}
