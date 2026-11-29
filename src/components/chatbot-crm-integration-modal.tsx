"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { BookingFlowConfig } from "@/lib/chatbot-config";
import {
  buildBookingCrmWebhookExamplePayload,
  formatBookingCrmWebhookExampleJson,
} from "@/lib/booking-crm-webhook-example";
import {
  crmIntegrationIsDispatchReady,
  parseCrmIntegrationForm,
  type CrmIntegrationConfig,
} from "@/lib/crm-integration";

export function ChatbotCrmIntegrationModal({
  organizationId,
  organizationName,
  bookingFlow,
  initialConfig,
  onSave,
  onClose,
}: {
  organizationId: string;
  organizationName: string;
  bookingFlow: BookingFlowConfig;
  initialConfig: CrmIntegrationConfig;
  onSave: (formData: FormData) => void | Promise<void>;
  onClose: () => void;
}) {
  const [webhookUrl, setWebhookUrl] = useState(initialConfig.webhookUrl);
  const [signingSecret, setSigningSecret] = useState(initialConfig.signingSecret);
  const [showSecret, setShowSecret] = useState(false);
  const [copied, setCopied] = useState(false);

  const examplePayloadJson = useMemo(
    () =>
      formatBookingCrmWebhookExampleJson(
        buildBookingCrmWebhookExamplePayload({
          organizationId,
          organizationName,
          bookingFlow,
        }),
      ),
    [bookingFlow, organizationId, organizationName],
  );

  const flowStepCount = bookingFlow.steps.length;

  const ready = useMemo(
    () =>
      crmIntegrationIsDispatchReady(
        parseCrmIntegrationForm({ webhookUrl, signingSecret }),
      ),
    [signingSecret, webhookUrl],
  );

  const saved =
    webhookUrl.trim() === initialConfig.webhookUrl && signingSecret.trim() === initialConfig.signingSecret;
  const status = ready
    ? saved
      ? { label: "Active", detail: "New bookings are sent to your webhook.", on: true }
      : { label: "Ready", detail: "Save to start sending new bookings here.", on: true }
    : webhookUrl.trim()
      ? { label: "Check URL", detail: "Enter a valid http(s) address.", on: false }
      : { label: "Off", detail: "Add a webhook URL and save to switch on.", on: false };

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(examplePayloadJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const field =
    "w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm font-normal text-[var(--color-text)] outline-none transition focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--color-primary)_18%,transparent)]";
  const code = "rounded bg-[var(--color-raised)] px-1 text-[11px] [overflow-wrap:anywhere]";

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-overlay)] p-3 sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="crm-modal-title"
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] shadow-[var(--shadow-lg)]"
      >
        <header className="flex items-start gap-4 border-b border-[var(--color-border)] bg-[var(--color-primary-soft)] px-5 py-4 sm:px-6">
          <span
            aria-hidden
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-fg)]"
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12a8 8 0 0 1 13.66-5.66L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.66 5.66L4 16M4 20v-4h4" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="crm-modal-title" className="text-lg font-semibold text-[var(--color-text)]">
              CRM sync
            </h2>
            <p className="text-sm text-[var(--color-text-muted)]">
              Send each new booking for {organizationName} to your CRM.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1 text-[var(--color-text-muted)] transition hover:bg-[var(--color-raised)]"
            aria-label="Close"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M6 18L18 6" />
            </svg>
          </button>
        </header>

        <form action={onSave} className="flex min-h-0 flex-1 flex-col">
          <input type="hidden" name="organization_id" value={organizationId} />

          <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-5 p-5 sm:p-6">
              <div
                aria-live="polite"
                className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
              >
                <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${status.on ? "bg-emerald-500" : "bg-amber-400"}`} />
                <p className="text-xs text-[var(--color-text-muted)]">
                  <span className="block text-sm font-semibold text-[var(--color-text)]">{status.label}</span>
                  {status.detail}
                </p>
              </div>

              <label className="flex flex-col gap-1.5 text-sm font-semibold text-[var(--color-text)]">
                Webhook URL
                <input
                  type="url"
                  name="crm_webhook_url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://your-crm.com/api/bookings"
                  className={field}
                />
                <span className="text-xs font-normal text-[var(--color-text-muted)]">
                  Works with HubSpot, Salesforce, Zapier, Make or your own API. Clear it and save to turn sync off.
                </span>
              </label>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="crm-signing-secret" className="text-sm font-semibold text-[var(--color-text)]">
                  Signing secret <span className="font-normal text-[var(--color-text-muted)]">(optional)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="crm-signing-secret"
                    type={showSecret ? "text" : "password"}
                    name="crm_signing_secret"
                    value={signingSecret}
                    onChange={(e) => setSigningSecret(e.target.value)}
                    autoComplete="off"
                    placeholder="Shared secret for verification"
                    className={field}
                  />
                  <button
                    type="button"
                    aria-pressed={showSecret}
                    onClick={() => setShowSecret(!showSecret)}
                    className="shrink-0 rounded-xl border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-raised)]"
                  >
                    {showSecret ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Adds <code className={code}>X-VyntRise-Signature: sha256=…</code>, an HMAC-SHA256 of the raw body.
                  Verify it on your server before trusting the data.
                </p>
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6 md:border-l md:border-t-0">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">What you will receive</h3>
                <button
                  type="button"
                  onClick={copyExample}
                  className="rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-raised)]"
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="text-xs text-[var(--color-text-muted)]">
                A <code className={code}>booking.created</code> POST with sample values, built from your booking flow
                {flowStepCount > 0
                  ? ` (${flowStepCount} question${flowStepCount === 1 ? "" : "s"}).`
                  : " (no questions yet)."}
              </p>
              <pre className="h-72 overflow-auto rounded-xl bg-[#0b1020] p-4 text-[11px] leading-relaxed text-slate-200">
                {examplePayloadJson}
              </pre>
              <details className="text-xs text-[var(--color-text-muted)]">
                <summary className="cursor-pointer font-semibold text-[var(--color-text)]">Headers and field mapping</summary>
                <div className="mt-2 space-y-2">
                  <p>
                    <code className={code}>Content-Type: application/json</code>{" "}
                    <code className={code}>X-VyntRise-Event: booking.created</code>
                  </p>
                  <p>
                    Find an answer with{" "}
                    <code className={code}>appointment.bookingFlowQa.find(q =&gt; q.stepId === &quot;your_step_id&quot;)</code>
                  </p>
                </div>
              </details>
            </div>
          </div>

          <footer className="flex justify-end gap-2 border-t border-[var(--color-border)] px-5 py-3 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-[var(--color-primary-fg)] transition hover:bg-[var(--color-primary-fill-h)]"
            >
              Save
            </button>
          </footer>
        </form>
      </div>
    </div>,
    document.body,
  );
}
