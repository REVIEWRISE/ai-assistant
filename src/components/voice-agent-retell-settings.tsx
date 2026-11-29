"use client";

import {
  VoiceMinutesStatValue,
  voiceMinutesTitle,
  type VoiceMinutesMeterData,
} from "@/components/voice-minutes-meter";
import { AgentHeroCard } from "@/components/agent-hero-card";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { type ReactNode, useEffect, useMemo, useState, useTransition } from "react";
import { SectionGlyph, SectionMenu, SectionPanel, type SectionStatus } from "@/components/section-layout";
import type { VoiceAgentAiResult } from "@/lib/voice-agent-ai";
import { CustomSelect } from "@/components/custom-select";
import { VoiceAgentPhoneGateOverlay } from "@/components/voice-agent-phone-gate-overlay";
import { toast } from "@/lib/toast";
import {
  RETELL_LANGUAGE_OPTIONS,
  RETELL_VOICE_CUSTOM_VALUE,
  defaultRetellVoiceAgentConfig,
  defaultVoiceAgentKnowledgeConfig,
  resolveRetellVoiceId,
  type RetellVoiceAgentConfig,
  type RetellVoiceListItem,
  type RetellVoiceSelectOption,
  type VoiceAgentKnowledgeConfig,
  type VoiceAgentPhoneConfig,
} from "@/lib/retell-voice-agent";
import { normalizeTransferNumber } from "@/lib/voice-call-transfer";

type KnowledgeSnapshot = {
  status: string;
  sourceUrl: string | null;
  previewLength: number;
  previewText: string;
  lastImportedAt: string | null;
};

export type VoiceAgentSectionKey =
  | "setup"
  | "voice"
  | "conversation"
  | "knowledge"
  | "booking"
  | "transfer"
  | "advanced";

type SectionKey = VoiceAgentSectionKey;

const sections: Array<{ key: SectionKey; label: string; description: string }> = [
  { key: "setup", label: "Setup", description: "Agent identity & status" },
  { key: "voice", label: "Voice", description: "Sound & language" },
  { key: "conversation", label: "Conversation", description: "Greeting & instructions" },
  { key: "knowledge", label: "Knowledge", description: "Business context" },
  { key: "booking", label: "Voice booking", description: "Book on calls" },
  { key: "transfer", label: "Call transfer", description: "Forward to a person" },
  { key: "advanced", label: "Advanced", description: "Call behavior" },
];

const SECTION_ICON_PATHS: Record<SectionKey, string[]> = {
  setup: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"],
  voice: ["M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z", "M19 10v2a7 7 0 0 1-14 0v-2", "M12 19v3"],
  conversation: ["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"],
  knowledge: ["M4 19.5A2.5 2.5 0 0 1 6.5 17H20", "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"],
  booking: ["M8 2v4M16 2v4", "M3 10h18", "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "M9 16l2 2 4-4"],
  transfer: ["M15 3h6v6", "M21 3l-7 7", "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"],
  advanced: ["M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3", "M1 14h6M9 8h6M17 16h6"],
};

function SectionIcon({ sectionKey, className = "size-4" }: { sectionKey: SectionKey; className?: string }) {
  return <SectionGlyph paths={SECTION_ICON_PATHS[sectionKey]} className={className} />;
}

const GENERATE_ERROR_MESSAGES: Record<string, string> = {
  no_api_key: "Add OPENAI_API_KEY to generate from your knowledge base.",
  no_kb: "Import at least 200 characters of knowledge base content first.",
  failed: "Generation failed. Try again in a moment.",
};

function FieldHeader({
  label,
  onGenerate,
  generating,
  generateLabel,
}: {
  label: string;
  onGenerate: () => void;
  generating: boolean;
  generateLabel: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-semibold text-[var(--color-text)]">{label}</span>
      <button
        type="button"
        onClick={onGenerate}
        disabled={generating}
        className="rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {generating ? "Generating…" : generateLabel}
      </button>
    </div>
  );
}
function statusLabel(status: string): string {
  const normalized = status.trim().toLowerCase();
  if (normalized === "approved") return "Approved";
  if (normalized === "draft") return "Draft";
  if (normalized === "empty") return "Not imported";
  return status;
}

function statusTone(status: string): string {
  const normalized = status.trim().toLowerCase();
  if (normalized === "approved") return "vr-app-status-success";
  if (normalized === "draft") return "vr-app-status-warning";
  return "vr-app-status-danger";
}

function scrollToSection(key: SectionKey) {
  document.getElementById(`voice-agent-section-${key}`)?.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

function ToggleRow({
  title,
  description,
  checked,
  disabled,
  onChange,
  ariaLabel,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  ariaLabel: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
        <p className="text-xs text-[var(--color-text-muted)]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={onChange}
        className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${
          checked ? "bg-[var(--color-primary)]" : "bg-[var(--color-border-hover)]"
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition ${checked ? "translate-x-5" : ""}`}
        />
      </button>
    </div>
  );
}

function SectionCard({
  sectionKey,
  title,
  description,
  status,
  children,
}: {
  sectionKey: SectionKey;
  title: string;
  description: string;
  status?: SectionStatus;
  children: ReactNode;
}) {
  return (
    <SectionPanel
      id={`voice-agent-section-${sectionKey}`}
      icon={<SectionIcon sectionKey={sectionKey} />}
      title={title}
      description={description}
      status={status}
    >
      {children}
    </SectionPanel>
  );
}

function CollapsibleBlock({
  title,
  summary,
  open,
  onToggle,
  children,
}: {
  title: string;
  summary?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
          {summary && !open ? (
            <p className="mt-0.5 truncate text-xs text-[var(--color-text-muted)]">{summary}</p>
          ) : null}
        </div>
        <span className="shrink-0 text-xs font-semibold text-[var(--color-primary-h)]">
          {open ? "Hide" : "Show"}
        </span>
      </button>
      {open ? <div className="border-t border-[var(--color-border-muted)] px-4 py-3">{children}</div> : null}
    </div>
  );
}

function SettingsActionButtons({
  retellApiConfigured,
  hasAgent,
  remoteAgentMissing,
  linkExistingAgent,
  retellAgentId,
  onReset,
}: {
  retellApiConfigured: boolean;
  hasAgent: boolean;
  remoteAgentMissing: boolean;
  linkExistingAgent: boolean;
  retellAgentId: string;
  onReset: () => void;
}) {
  const { pending } = useFormStatus();

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={onReset}
        className="rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        Reset defaults
      </button>
      {retellApiConfigured && hasAgent && !remoteAgentMissing ? (
        <button
          type="submit"
          form="pull-retell-voice-agent-form"
          disabled={pending || !retellAgentId.trim()}
          className="rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-surface)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Import settings
        </button>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-[var(--color-primary-fg)] transition hover:bg-[var(--color-primary-fill-h)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? (
          <>
            <svg className="size-4 animate-spin text-current" fill="none" viewBox="0 0 24 24" aria-hidden>
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Saving...
          </>
        ) : !retellApiConfigured ? (
          "Save settings"
        ) : remoteAgentMissing ? (
          "Save & recreate"
        ) : hasAgent ? (
          "Save & sync"
        ) : linkExistingAgent && retellAgentId.trim() ? (
          "Save & sync"
        ) : (
          "Create agent"
        )}
      </button>
    </div>
  );
}

export function VoiceAgentAssistantCard({
  config,
  knowledge,
  knowledgeConfig,
  remoteAgentMissing,
  voiceCatalog,
  onSetup,
  onBooking,
  minutesUsage,
}: {
  config: RetellVoiceAgentConfig;
  knowledge: KnowledgeSnapshot;
  knowledgeConfig: VoiceAgentKnowledgeConfig;
  remoteAgentMissing: boolean;
  voiceCatalog: RetellVoiceListItem[];
  onSetup: () => void;
  onBooking: () => void;
  minutesUsage?: VoiceMinutesMeterData;
}) {
  const hasAgent = Boolean(config.retellAgentId.trim());
  const selectedVoiceId = resolveRetellVoiceId(config);
  const selectedVoice = voiceCatalog.find((voice) => voice.voiceId === selectedVoiceId) ?? null;
  const agentDisplayName = config.agentName.trim() || "Your assistant";
  const languageLabel =
    RETELL_LANGUAGE_OPTIONS.find((option) => option.value === config.language)?.label ??
    config.language;
  const voiceLabel = selectedVoice?.voiceName?.trim() || selectedVoiceId || "Not set";
  const typeLabel = config.enabled ? "Inbound calls" : "Paused";
  const knowledgeLabel = statusLabel(knowledge.status);
  const bookingLabel = knowledgeConfig.enablePhoneBooking ? "On" : "Off";
  const callsPaused =
    hasAgent &&
    Boolean(minutesUsage) &&
    (!minutesUsage!.billingActive ||
      (minutesUsage!.voiceIncluded &&
        minutesUsage!.includedMinutes > 0 &&
        minutesUsage!.usedMinutes >= minutesUsage!.includedMinutes));
  const presenceLabel = remoteAgentMissing
    ? "Needs repair"
    : callsPaused
      ? "Calls paused"
      : hasAgent
      ? "On duty"
      : "Not linked yet";
  const assistantInfo = remoteAgentMissing
    ? "Reconnect this agent so callers keep reaching your team."
    : callsPaused
      ? !minutesUsage!.billingActive
        ? "The plan isn't active, so callers can't reach this agent. Renew to start answering again."
        : "This period's calling minutes are used up. Calls resume when the plan renews."
      : hasAgent
      ? knowledgeConfig.enablePhoneBooking
        ? "Answers inbound calls and can book appointments while you work."
        : "Answers inbound calls for your workspace. Turn on booking when you’re ready."
      : "Link an agent below to start answering calls for this workspace.";
  const agentIdShort = hasAgent
    ? config.retellAgentId.trim().length > 18
      ? `${config.retellAgentId.trim().slice(0, 10)}…${config.retellAgentId.trim().slice(-4)}`
      : config.retellAgentId.trim()
    : null;

  return (
    <AgentHeroCard
      eyebrow="Voice Support"
      title={agentDisplayName}
      description={assistantInfo}
      status={{
        label: presenceLabel,
        tone: remoteAgentMissing || callsPaused ? "warning" : hasAgent ? "success" : "neutral",
      }}
      badges={
        agentIdShort ? (
          <span
            className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-medium text-white/85"
            title={config.retellAgentId}
          >
            ID {agentIdShort}
          </span>
        ) : null
      }
      icon={
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="24" cy="16" r="6" />
          <path d="M12 36c2.5-6 7-9 12-9s9.5 3 12 9" />
          <path d="M10 18v6a4 4 0 0 0 4 4h2" />
          <path d="M38 18v6a4 4 0 0 1-4 4h-2" />
          <path d="M10 20h-2a2 2 0 0 1-2-2v-1a3 3 0 0 1 3-3h1" />
          <path d="M38 20h2a2 2 0 0 0 2-2v-1a3 3 0 0 0-3-3h-1" />
        </svg>
      }
      actions={[
        { label: hasAgent ? "Edit agent" : "Set up agent", onClick: onSetup },
        // Knowledge and phone lines live in the tabs below; booking is the one setup step worth a shortcut.
        ...(knowledgeConfig.enablePhoneBooking ? [] : [{ label: "Enable booking", onClick: onBooking }]),
      ]}
      stats={[
        { label: "Type", value: typeLabel },
        { label: "Voice", value: voiceLabel, title: voiceLabel },
        { label: "Language", value: languageLabel, title: languageLabel },
        { label: "Knowledge", value: knowledgeLabel },
        { label: "Booking", value: bookingLabel },
        ...(minutesUsage
          ? [
              {
                label: "Minutes",
                value: <VoiceMinutesStatValue usage={minutesUsage} />,
                title: voiceMinutesTitle(minutesUsage),
              },
            ]
          : []),
      ]}
    />
  );
}

export function VoiceAgentRetellSettings({
  organizationId,
  organizationName,
  retellApiConfigured,
  remoteAgentMissing,
  voiceOptions,
  voiceCatalog,
  initialConfig,
  initialKnowledgeConfig,
  onGoToPhoneTab,
  knowledge,
  onSave,
  onPullFromRetell,
  onGenerateOpeningMessage,
  onGenerateSystemPrompt,
  focusSection = null,
  focusToken = 0,
}: {
  organizationId: string;
  organizationName: string;
  retellApiConfigured: boolean;
  remoteAgentMissing: boolean;
  voiceOptions: RetellVoiceSelectOption[];
  voiceCatalog: RetellVoiceListItem[];
  initialConfig: RetellVoiceAgentConfig;
  initialKnowledgeConfig: VoiceAgentKnowledgeConfig;
  phoneConfig: VoiceAgentPhoneConfig;
  onGoToPhoneTab: () => void;
  knowledge: KnowledgeSnapshot;
  onSave: (formData: FormData) => void | Promise<void>;
  onPullFromRetell: (formData: FormData) => void | Promise<void>;
  onGenerateOpeningMessage: (formData: FormData) => Promise<VoiceAgentAiResult>;
  onGenerateSystemPrompt: (formData: FormData) => Promise<VoiceAgentAiResult>;
  focusSection?: VoiceAgentSectionKey | null;
  focusToken?: number;
}) {
  const [config, setConfig] = useState<RetellVoiceAgentConfig>(initialConfig);
  const [knowledgeConfig, setKnowledgeConfig] = useState<VoiceAgentKnowledgeConfig>(initialKnowledgeConfig);
  const [linkExistingAgent, setLinkExistingAgent] = useState(Boolean(initialConfig.retellAgentId.trim()));
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isGeneratingOpening, startGenerateOpening] = useTransition();
  const [isGeneratingPrompt, startGeneratePrompt] = useTransition();
  const hasAgent = Boolean(config.retellAgentId.trim());
  const agentConfigLocked = false;

  useEffect(() => {
    if (retellApiConfigured && !hasAgent) {
      toast.warning(`No agent for ${organizationName} yet. Finish setup below, then save to create one.`);
    }
  }, [retellApiConfigured, hasAgent, organizationName]);

  useEffect(() => {
    if (!focusSection) return;
    const frame = window.requestAnimationFrame(() => scrollToSection(focusSection));
    return () => window.cancelAnimationFrame(frame);
  }, [focusSection, focusToken]);

  function buildGenerateFormData(): FormData {
    const fd = new FormData();
    fd.set("organization_id", organizationId);
    fd.set("agent_name", config.agentName);
    return fd;
  }

  function handleGenerateResult(
    result: VoiceAgentAiResult,
    onSuccess: (text: string) => void,
    successMessage: string,
  ) {
    if (!result.ok) {
      toast.error(GENERATE_ERROR_MESSAGES[result.error] ?? GENERATE_ERROR_MESSAGES.failed);
      return;
    }
    onSuccess(result.text);
    toast.success(successMessage);
  }

  function generateOpeningMessage() {
    startGenerateOpening(async () => {
      const result = await onGenerateOpeningMessage(buildGenerateFormData());
      handleGenerateResult(result, (text) => {
        setConfig((prev) => ({ ...prev, openingMessage: text }));
      }, "Opening message generated from your knowledge base.");
    });
  }

  function generateSystemPrompt() {
    startGeneratePrompt(async () => {
      const result = await onGenerateSystemPrompt(buildGenerateFormData());
      handleGenerateResult(result, (text) => {
        setConfig((prev) => ({ ...prev, systemPrompt: text }));
      }, "System instructions generated from your knowledge base.");
    });
  }

  const selectedVoiceId = resolveRetellVoiceId(config);
  const selectedVoice = useMemo(
    () => voiceCatalog.find((voice) => voice.voiceId === selectedVoiceId) ?? null,
    [selectedVoiceId, voiceCatalog],
  );
  const selectedVoicePreviewUrl = selectedVoice?.previewAudioUrl ?? "";
  const languageName =
    RETELL_LANGUAGE_OPTIONS.find((option) => option.value === config.language)?.label ?? config.language;
  const sectionStatuses: Record<SectionKey, SectionStatus> = {
    setup: hasAgent ? { label: "Linked", tone: "success" } : { label: "Not linked", tone: "warning" },
    voice: { label: `${selectedVoice?.voiceName?.trim() || "No voice"} · ${languageName}`, tone: selectedVoice ? "success" : "warning" },
    conversation: config.openingMessage.trim()
      ? { label: "Greeting set", tone: "success" }
      : { label: "No greeting", tone: "warning" },
    knowledge: !knowledgeConfig.useOrganizationKnowledgeBase
      ? { label: "Not used on calls", tone: "neutral" }
      : { label: statusLabel(knowledge.status), tone: knowledge.status === "approved" ? "success" : "warning" },
    booking: knowledgeConfig.enablePhoneBooking ? { label: "On", tone: "success" } : { label: "Off", tone: "neutral" },
    transfer: !knowledgeConfig.enableCallTransfer
      ? { label: "Off", tone: "neutral" }
      : normalizeTransferNumber(knowledgeConfig.transferNumber)
        ? { label: "On", tone: "success" }
        : { label: "Needs number", tone: "warning" },
    advanced: { label: "Defaults tuned", tone: "neutral" },
  };

  return (
    <section className="space-y-4">
      {retellApiConfigured ? (
        <form id="pull-retell-voice-agent-form" action={onPullFromRetell} className="hidden">
          <input type="hidden" name="organization_id" value={organizationId} />
          <input type="hidden" name="retell_agent_id" value={config.retellAgentId} />
        </form>
      ) : null}

      <div className={`relative min-h-[28rem] ${agentConfigLocked ? "overflow-hidden rounded-2xl" : ""}`}>
        <div className={agentConfigLocked ? "pointer-events-none select-none" : undefined}>
      <form action={onSave} className="space-y-4">
        <input type="hidden" name="organization_id" value={organizationId} />
        <input type="hidden" name="enabled" value="1" />
        <input type="hidden" name="voice_id" value={config.voiceId} />
        <input type="hidden" name="language" value={config.language} />
        <input type="hidden" name="responsiveness" value={String(config.responsiveness)} />
        <input type="hidden" name="interruption_sensitivity" value={String(config.interruptionSensitivity)} />
        <input
          type="hidden"
          name="use_org_knowledge_base"
          value={knowledgeConfig.useOrganizationKnowledgeBase ? "1" : "0"}
        />
        <input
          type="hidden"
          name="require_approved_knowledge_base"
          value={knowledgeConfig.requireApprovedKnowledgeBase ? "1" : "0"}
        />
        <input
          type="hidden"
          name="enable_phone_booking"
          value={knowledgeConfig.enablePhoneBooking ? "1" : "0"}
        />
        <input type="hidden" name="enable_call_transfer" value={knowledgeConfig.enableCallTransfer ? "1" : "0"} />
        <input type="hidden" name="transfer_number" value={knowledgeConfig.transferNumber} />
        {!linkExistingAgent ? <input type="hidden" name="retell_agent_id" value="" /> : null}

        <div className="lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-5">
        <SectionMenu
          ariaLabel="Agent setup sections"
          items={sections.map((section) => ({
            id: `voice-agent-section-${section.key}`,
            label: section.label,
            icon: <SectionIcon sectionKey={section.key} />,
            status: sectionStatuses[section.key],
          }))}
        />
        <div className="min-w-0 space-y-4">

        <SectionCard
          sectionKey="setup" status={sectionStatuses.setup}
          title="Setup"
          description="Link and configure the voice agent for this organization."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-text)]">Display name</span>
              <input
                name="agent_name"
                value={config.agentName}
                onChange={(e) => setConfig((prev) => ({ ...prev, agentName: e.target.value }))}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm"
                placeholder={`${organizationName} Support`}
              />
            </label>

            {linkExistingAgent ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-text)]">Agent ID</span>
                <input
                  name="retell_agent_id"
                  value={config.retellAgentId}
                  onChange={(e) => setConfig((prev) => ({ ...prev, retellAgentId: e.target.value }))}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-mono"
                  placeholder="agent_xxxxxxxx"
                />
              </label>
            ) : hasAgent ? (
              <div className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-text)]">Agent ID</span>
                <input
                  name="retell_agent_id"
                  value={config.retellAgentId}
                  readOnly
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-mono text-[var(--color-text-muted)]"
                />
              </div>
            ) : (
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setLinkExistingAgent(true)}
                  className="w-full rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-bg)]"
                >
                  Link existing agent
                </button>
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard sectionKey="voice" status={sectionStatuses.voice} title="Voice & language" description="Choose how the agent sounds on calls.">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="space-y-4">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--color-text)]">Voice</p>
                <CustomSelect
                  value={config.voiceId}
                  onChange={(value) => setConfig((prev) => ({ ...prev, voiceId: value }))}
                  options={voiceOptions}
                  aria-label="Agent voice"
                />
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--color-text)]">Language</p>
                <CustomSelect
                  value={config.language}
                  onChange={(value) =>
                    setConfig((prev) => ({
                      ...prev,
                      language: value as RetellVoiceAgentConfig["language"],
                    }))
                  }
                  options={RETELL_LANGUAGE_OPTIONS}
                  aria-label="Agent language"
                />
              </div>
              {config.voiceId === RETELL_VOICE_CUSTOM_VALUE ? (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-text)]">Custom voice ID</span>
                  <input
                    name="custom_voice_id"
                    value={config.customVoiceId}
                    onChange={(e) => setConfig((prev) => ({ ...prev, customVoiceId: e.target.value }))}
                    className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-mono"
                    placeholder="11labs-Chloe"
                  />
                </label>
              ) : (
                <input type="hidden" name="custom_voice_id" value={config.customVoiceId} />
              )}
            </div>

            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
                Preview
              </p>
              {selectedVoice ? (
                <>
                  <p className="mt-2 text-sm font-semibold text-[var(--color-text)]">{selectedVoice.voiceName}</p>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    {selectedVoice.accent} · {selectedVoice.gender} · {selectedVoice.provider}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-[var(--color-text-muted)]">Select a voice to preview.</p>
              )}
              {selectedVoicePreviewUrl ? (
                <audio
                  key={selectedVoicePreviewUrl}
                  src={selectedVoicePreviewUrl}
                  preload="none"
                  className="mt-3 w-full"
                  controls
                />
              ) : (
                <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                  {config.voiceId === RETELL_VOICE_CUSTOM_VALUE
                    ? "Enter a valid voice ID."
                    : "Preview unavailable for this voice."}
                </p>
              )}
            </div>
          </div>
        </SectionCard>

        <SectionCard
          sectionKey="conversation" status={sectionStatuses.conversation}
          title="Conversation"
          description="What callers hear first and how the agent should behave."
        >
          <label className="block space-y-1.5">
            <FieldHeader
              label="Opening message"
              onGenerate={generateOpeningMessage}
              generating={isGeneratingOpening}
              generateLabel="Generate with AI"
            />
            <textarea
              name="opening_message"
              value={config.openingMessage}
              onChange={(e) => setConfig((prev) => ({ ...prev, openingMessage: e.target.value }))}
              rows={2}
              className="w-full resize-y rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm"
              placeholder="Hi, thanks for calling. How can I help you today?"
            />
            <span className="text-xs text-[var(--color-text-muted)]">
              Spoken when the call connects. After editing, click Save so changes go live on your next call.
            </span>
          </label>

          <label className="block space-y-1.5">
            <FieldHeader
              label="System instructions"
              onGenerate={generateSystemPrompt}
              generating={isGeneratingPrompt}
              generateLabel="Generate with AI"
            />
            <textarea
              name="system_prompt"
              value={config.systemPrompt}
              onChange={(e) => setConfig((prev) => ({ ...prev, systemPrompt: e.target.value }))}
              rows={6}
              className="w-full resize-y rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm"
              placeholder="You are a helpful support agent..."
            />
            <span className="text-xs text-[var(--color-text-muted)]">
              Core behavior rules. Generate drafts instructions from your knowledge base; KB content is still appended on save when enabled below.
            </span>
          </label>
        </SectionCard>

        <SectionCard
          sectionKey="knowledge" status={sectionStatuses.knowledge}
          title="Knowledge base"
          description="Business facts, hours, and policies from your organization."
        >
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {knowledge.sourceUrl ? "Website content imported" : "No knowledge imported"}
              </p>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                {knowledge.previewLength > 0
                  ? `${knowledge.previewLength.toLocaleString()} characters`
                  : "Import your site to answer business questions accurately."}
                {knowledge.lastImportedAt
                  ? ` · Updated ${new Date(knowledge.lastImportedAt).toLocaleDateString()}`
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone(knowledge.status)}`}>
                {statusLabel(knowledge.status)}
              </span>
              <Link
                href="/appointments/knowledge-base"
                className="rounded-lg border border-[var(--color-border-hover)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] transition hover:bg-[var(--color-raised)]"
              >
                Edit knowledge
              </Link>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <ToggleRow
              title="Include on calls"
              description="Append KB to instructions when syncing."
              checked={knowledgeConfig.useOrganizationKnowledgeBase}
              onChange={() =>
                setKnowledgeConfig((prev) => ({
                  ...prev,
                  useOrganizationKnowledgeBase: !prev.useOrganizationKnowledgeBase,
                }))
              }
              ariaLabel="Toggle organization knowledge base on calls"
            />
            <ToggleRow
              title="Require approval"
              description="Block sync until KB is approved."
              checked={knowledgeConfig.requireApprovedKnowledgeBase}
              disabled={!knowledgeConfig.useOrganizationKnowledgeBase && !knowledgeConfig.enablePhoneBooking}
              onChange={() =>
                setKnowledgeConfig((prev) => ({
                  ...prev,
                  requireApprovedKnowledgeBase: !prev.requireApprovedKnowledgeBase,
                }))
              }
              ariaLabel="Toggle require approved knowledge base"
            />
          </div>
        </SectionCard>

        <SectionCard
          sectionKey="booking" status={sectionStatuses.booking}
          title="Voice booking"
          description="Let callers book appointments during live support calls."
        >
          <ToggleRow
            title="Enable voice booking"
            description="Show booking tools on live calls. Uses your Appointments → Chatbot flow, services, calendar, and confirmation emails."
            checked={knowledgeConfig.enablePhoneBooking}
            onChange={() =>
              setKnowledgeConfig((prev) => ({
                ...prev,
                enablePhoneBooking: !prev.enablePhoneBooking,
              }))
            }
            ariaLabel="Toggle voice booking on phone calls"
          />

          {knowledgeConfig.enablePhoneBooking ? (
            <p className="text-xs text-[var(--color-text-muted)]">
              Configure booking steps under{" "}
              <Link href="/appointments/chatbot" className="font-semibold text-[var(--color-primary-h)] underline">
                Appointments → Chatbot
              </Link>
              . Save &amp; sync this agent after changing this setting.
            </p>
          ) : null}
        </SectionCard>

        <SectionCard
          sectionKey="transfer" status={sectionStatuses.transfer}
          title="Call transfer"
          description="Forward a caller to a real person when they ask for one."
        >
          <ToggleRow
            title="Forward calls to a person"
            description="Works on phone calls only, not browser test calls."
            checked={knowledgeConfig.enableCallTransfer}
            onChange={() =>
              setKnowledgeConfig((prev) => ({ ...prev, enableCallTransfer: !prev.enableCallTransfer }))
            }
            ariaLabel="Toggle forwarding calls to a person"
          />

          {knowledgeConfig.enableCallTransfer ? (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-text)]">Forward to this number</span>
                <input
                  type="tel"
                  required
                  value={knowledgeConfig.transferNumber}
                  onChange={(e) => setKnowledgeConfig((prev) => ({ ...prev, transferNumber: e.target.value }))}
                  maxLength={32}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm"
                  placeholder="+1 555 123 4567"
                />
                <span className="text-xs text-[var(--color-text-muted)]">
                  Include the country code. Use a person’s phone, not your agent’s number.
                </span>
              </label>
              <p className="text-xs text-[var(--color-text-muted)]">Save &amp; sync this agent after changing these settings.</p>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard sectionKey="advanced" status={sectionStatuses.advanced} title="Advanced" description="Fine-tune how the agent responds on calls.">
          <CollapsibleBlock
            title="Call behavior sliders"
            summary={`Responsiveness ${config.responsiveness.toFixed(2)} · Interruption ${config.interruptionSensitivity.toFixed(2)}`}
            open={showAdvanced}
            onToggle={() => setShowAdvanced((prev) => !prev)}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-xs font-semibold text-[var(--color-text)]">
                  Responsiveness ({config.responsiveness.toFixed(2)})
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.responsiveness}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, responsiveness: Number(e.target.value) }))
                  }
                  className="w-full"
                />
                <span className="text-xs text-[var(--color-text-muted)]">Higher = faster replies.</span>
              </label>
              <label className="block space-y-2">
                <span className="text-xs font-semibold text-[var(--color-text)]">
                  Interruption sensitivity ({config.interruptionSensitivity.toFixed(2)})
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.interruptionSensitivity}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, interruptionSensitivity: Number(e.target.value) }))
                  }
                  className="w-full"
                />
                <span className="text-xs text-[var(--color-text-muted)]">Higher = easier to interrupt.</span>
              </label>
            </div>
          </CollapsibleBlock>
        </SectionCard>

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 shadow-[var(--shadow-sm)] sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--color-text-muted)]">
              {retellApiConfigured
                ? remoteAgentMissing
                  ? "Saving recreates the missing agent and relinks this organization."
                  : hasAgent
                  ? "Save pushes voice, conversation, and knowledge to the voice service."
                  : "Save creates your voice agent with these settings."
                : "Settings are saved locally until voice service is connected."}
            </p>
            <SettingsActionButtons
              retellApiConfigured={retellApiConfigured}
              hasAgent={hasAgent}
              remoteAgentMissing={remoteAgentMissing}
              linkExistingAgent={linkExistingAgent}
              retellAgentId={config.retellAgentId}
              onReset={() => {
                setConfig((prev) => ({
                  ...defaultRetellVoiceAgentConfig(),
                  retellAgentId: prev.retellAgentId,
                  enabled: prev.enabled,
                  agentName: prev.agentName,
                }));
                setKnowledgeConfig(defaultVoiceAgentKnowledgeConfig());
              }}
            />
          </div>
        </div>
        </div>
        </div>
      </form>
        </div>

        {agentConfigLocked ? <VoiceAgentPhoneGateOverlay onConfigurePhone={onGoToPhoneTab} /> : null}
      </div>
    </section>
  );
}
