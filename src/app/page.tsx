import { LandingBookDemoSection } from "@/components/landing/landing-book-demo-section";
import { LandingContactSection } from "@/components/landing/landing-contact-section";
import { LandingDemoPlayground } from "@/components/landing/landing-demo-playground";
import { LandingFaqSection } from "@/components/landing/landing-faq-section";
import { LandingFeaturesSection } from "@/components/landing/landing-features-section";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingHero } from "@/components/landing/landing-hero";
import { LandingIntegrationsSection } from "@/components/landing/landing-integrations-section";
import { LandingPlaybookSection } from "@/components/landing/landing-playbook-section";
import { LandingPricingSection } from "@/components/landing/landing-pricing-section";
import { LandingTestimonialsSection } from "@/components/landing/landing-testimonials-section";
import { LandingTrustedSection } from "@/components/landing/landing-trusted-section";
import { LandingHeader } from "@/components/landing-header";
import { GoogleAnalytics } from "@/components/google-analytics";
import { hasValidSession } from "@/lib/has-valid-session";
import { getPublicLandingPlans } from "@/lib/billing-plan-repository";
import {
  LANDING_FAQ,
  LANDING_INTEGRATIONS,
  LANDING_TRUSTED_BY,
} from "@/lib/landing-data";
import { CONTACT_EMAIL } from "@/lib/brand";

export default async function Home() {
  const isLoggedIn = await hasValidSession();
  const plans = await getPublicLandingPlans();
  const registerHref = isLoggedIn ? "/dashboard" : "/register";
  // Read at request time, so the demo link can change without a rebuild.
  const demoHref =
    process.env.BOOKING_DEMO_URL?.trim() || `mailto:${CONTACT_EMAIL}?subject=VyntRise%20Agent%20Demo%20Request`;

  return (
    <div className="landing min-h-screen antialiased">
      <GoogleAnalytics />

      <LandingHeader isLoggedIn={isLoggedIn} />

      <main>
        <LandingHero isLoggedIn={isLoggedIn} />

        <LandingTrustedSection names={LANDING_TRUSTED_BY} />

        <LandingFeaturesSection />

        <LandingDemoPlayground />

        <LandingPlaybookSection registerHref={registerHref} isLoggedIn={isLoggedIn} />

        <LandingIntegrationsSection
          integrations={LANDING_INTEGRATIONS}
          registerHref={registerHref}
          isLoggedIn={isLoggedIn}
        />

        <LandingPricingSection plans={plans} registerHref={registerHref} isLoggedIn={isLoggedIn} />

        <LandingBookDemoSection href={demoHref} />

        <LandingTestimonialsSection />

        <LandingFaqSection faq={LANDING_FAQ} />

        <LandingContactSection />
      </main>

      <LandingFooter isLoggedIn={isLoggedIn} />
    </div>
  );
}
