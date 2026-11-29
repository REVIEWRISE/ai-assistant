"use server";

import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth-session";
import { isRetellApiConfigured } from "@/lib/retell-api";
import {
  createVoiceAgentInRetell,
  fetchRetellVoiceAgentConfig,
  fetchRetellVoiceCatalog,
  syncVoiceAgentToRetell,
} from "@/lib/retell-voice-sync";
import {
  generateVoiceAgentOpeningMessage,
  generateVoiceAgentSystemPrompt,
  type VoiceAgentAiResult,
} from "@/lib/voice-agent-ai";
import {
  buyOrgRetellPhoneNumber,
  linkOrgRetellPhoneNumber,
  assignOrgRetellPhoneAgent,
  refreshOrgRetellPhoneNumbersFromRetell,
  setOrgPrimaryRetellPhoneNumber,
} from "@/lib/retell-phone-numbers";
import {
  parseRetellVoiceAgentForm,
  parseVoiceAgentKnowledgeForm,
  parseVoiceAgentPhoneForm,
  resolveVoiceAgentSettings,
} from "@/lib/retell-voice-agent";
import { normalizeTransferNumber } from "@/lib/voice-call-transfer";
import { requireOrgFeature } from "@/lib/entitlements";
import { isCarrierKey, type CarrierKey } from "@/lib/call-forwarding-carriers";
import {
  buildForwardingDialCodes,
  buildForwardingSmsBody,
  formatDisplayNumber,
  toE164Us,
} from "@/lib/call-forwarding-codes";
import {
  lookupLineTypeIntelligence,
  sendTwilioSms,
  type TwilioLineLookupResult,
} from "@/lib/twilio-forwarding";
import { getAppOrigin } from "@/lib/app-origin";

const VOICE_AGENT_ROUTE = "/voice-agent";

async function requireVoiceAgentOrgSession(organizationId: string) {
  const session = await requireSession();
  if (!session.activeOrganizationId || session.activeOrganizationId !== organizationId) {
    redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);
  }

  const membership = await prisma.organizationMember.findFirst({
    where: { userId: session.userId, organizationId },
    select: { id: true },
  });
  if (!membership) {
    redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);
  }

  await requireOrgFeature(organizationId, "ai_voice_agent");

  return session;
}

function formEntries(formData: FormData): Record<string, unknown> {
  return Object.fromEntries(Array.from(formData.entries()).map(([key, value]) => [key, String(value)]));
}

async function loadVoiceAgentSettings(organizationId: string) {
  const voices = await fetchRetellVoiceCatalog();
  const row = await prisma.organizationVoiceAgentSettings.findUnique({
    where: { organizationId },
    select: {
      retellConfig: true,
      phoneConfig: true,
      knowledgeConfig: true,
    },
  });
  return {
    voices,
    settings: resolveVoiceAgentSettings(row, voices),
  };
}

function redirectRetellSyncFailure(tab: string, error: string): never {
  const params = new URLSearchParams({
    error: "retell_sync_failed",
    tab,
    detail: error.slice(0, 300),
  });
  redirect(`${VOICE_AGENT_ROUTE}?${params.toString()}`);
}

export async function saveRetellVoiceAgentSettings(formData: FormData) {
  const organizationId = String(formData.get("organization_id") || "").trim();
  if (!organizationId) redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);

  await requireVoiceAgentOrgSession(organizationId);

  const { settings: stored, voices } = await loadVoiceAgentSettings(organizationId);
  const phone = stored.phone;
  const knowledgeConfig = parseVoiceAgentKnowledgeForm(formEntries(formData));
  let retellConfig = parseRetellVoiceAgentForm(formEntries(formData), voices);

  if (knowledgeConfig.enableCallTransfer) {
    const number = normalizeTransferNumber(knowledgeConfig.transferNumber);
    if (!number) redirect(`${VOICE_AGENT_ROUTE}?error=transfer_number_invalid`);
    // Forwarding the agent to its own line would loop the caller back to it.
    if (number === normalizeTransferNumber(phone.twilioPhoneNumber)) {
      redirect(`${VOICE_AGENT_ROUTE}?error=transfer_number_is_agent`);
    }
    knowledgeConfig.transferNumber = number;
  }

  if (isRetellApiConfigured() && !retellConfig.retellAgentId.trim()) {
    const created = await createVoiceAgentInRetell({
      organizationId,
      retell: retellConfig,
      knowledge: knowledgeConfig,
      phone,
    });
    if (!created.ok) {
      redirectRetellSyncFailure("agent", created.error);
      return;
    }
    retellConfig = { ...retellConfig, retellAgentId: created.agentId };

    await prisma.organizationVoiceAgentSettings.upsert({
      where: { organizationId },
      create: {
        organizationId,
        retellConfig: retellConfig as unknown as Prisma.InputJsonValue,
        knowledgeConfig: knowledgeConfig as unknown as Prisma.InputJsonValue,
      },
      update: {
        retellConfig: retellConfig as unknown as Prisma.InputJsonValue,
        knowledgeConfig: knowledgeConfig as unknown as Prisma.InputJsonValue,
        updatedAt: new Date(),
      },
    });

    revalidatePath(VOICE_AGENT_ROUTE);
    redirect(`${VOICE_AGENT_ROUTE}?success=retell_created`);
  }

  await prisma.organizationVoiceAgentSettings.upsert({
    where: { organizationId },
    create: {
      organizationId,
      retellConfig: retellConfig as unknown as Prisma.InputJsonValue,
      knowledgeConfig: knowledgeConfig as unknown as Prisma.InputJsonValue,
    },
    update: {
      retellConfig: retellConfig as unknown as Prisma.InputJsonValue,
      knowledgeConfig: knowledgeConfig as unknown as Prisma.InputJsonValue,
      updatedAt: new Date(),
    },
  });

  if (isRetellApiConfigured() && retellConfig.retellAgentId.trim()) {
    const sync = await syncVoiceAgentToRetell({
      organizationId,
      retell: retellConfig,
      knowledge: knowledgeConfig,
      phone,
    });
    if (!sync.ok) redirectRetellSyncFailure("agent", sync.error);
    if (sync.ok && sync.agentId && sync.agentId !== retellConfig.retellAgentId) {
      retellConfig = { ...retellConfig, retellAgentId: sync.agentId };
      await prisma.organizationVoiceAgentSettings.update({
        where: { organizationId },
        data: {
          retellConfig: retellConfig as unknown as Prisma.InputJsonValue,
          updatedAt: new Date(),
        },
      });
    }
    revalidatePath(VOICE_AGENT_ROUTE);
    redirect(`${VOICE_AGENT_ROUTE}?success=retell_saved_synced`);
  }

  revalidatePath(VOICE_AGENT_ROUTE);
  redirect(`${VOICE_AGENT_ROUTE}?success=retell_saved`);
}

export async function saveVoiceAgentPhoneSettings(formData: FormData) {
  const organizationId = String(formData.get("organization_id") || "").trim();
  if (!organizationId) redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);

  await requireVoiceAgentOrgSession(organizationId);

  const phoneConfig = parseVoiceAgentPhoneForm(formEntries(formData));
  const { settings: stored } = await loadVoiceAgentSettings(organizationId);

  await prisma.organizationVoiceAgentSettings.upsert({
    where: { organizationId },
    create: {
      organizationId,
      phoneConfig: phoneConfig as unknown as Prisma.InputJsonValue,
    },
    update: {
      phoneConfig: phoneConfig as unknown as Prisma.InputJsonValue,
      updatedAt: new Date(),
    },
  });

  if (
    isRetellApiConfigured() &&
    stored.retell.retellAgentId.trim() &&
    phoneConfig.twilioPhoneNumber.trim()
  ) {
    const link = await linkOrgRetellPhoneNumber({
      organizationId,
      phoneNumber: phoneConfig.twilioPhoneNumber,
      retellAgentId: stored.retell.retellAgentId,
      makePrimary: true,
    });
    if (!link.ok) redirectRetellSyncFailure("phone", link.error);
    revalidatePath(VOICE_AGENT_ROUTE);
    redirect(`${VOICE_AGENT_ROUTE}?tab=phone&success=phone_saved_synced`);
  }

  revalidatePath(VOICE_AGENT_ROUTE);
  redirect(`${VOICE_AGENT_ROUTE}?tab=phone&success=phone_saved`);
}

export async function buyRetellPhoneNumberAction(formData: FormData) {
  const organizationId = String(formData.get("organization_id") || "").trim();
  if (!organizationId) redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);
  const session = await requireVoiceAgentOrgSession(organizationId);
  if (!isRetellApiConfigured()) redirectRetellSyncFailure("phone", "Voice service is not configured.");

  const termsAccepted = formData.get("telephony_terms_accepted");
  if (!termsAccepted || (termsAccepted !== "on" && termsAccepted !== "true")) {
    redirectRetellSyncFailure(
      "phone",
      "You must read and agree to the Telephony Compliance & TCPA Acceptable Use Policy before purchasing a phone line.",
    );
  }

  let retellAgentId = String(formData.get("retell_agent_id") || "").trim();
  if (!retellAgentId) {
    const row = await prisma.organizationVoiceAgentSettings.findUnique({
      where: { organizationId },
      select: { retellConfig: true },
    });
    const fromConfig =
      row?.retellConfig && typeof row.retellConfig === "object" && !Array.isArray(row.retellConfig)
        ? String((row.retellConfig as Record<string, unknown>).retellAgentId || "")
        : "";
    retellAgentId = fromConfig.trim();
  }

  const areaCodeRaw = String(formData.get("area_code") || "").trim();
  let areaCode: number | undefined;
  if (areaCodeRaw) {
    const parsed = Number(areaCodeRaw);
    if (!Number.isInteger(parsed) || parsed < 200 || parsed > 999) {
      redirectRetellSyncFailure("phone", "Area code must be a valid 3-digit number (e.g. 415).");
    }
    areaCode = parsed;
  }
  const nickname = String(formData.get("nickname") || "").trim();

  const result = await buyOrgRetellPhoneNumber({
    organizationId,
    retellAgentId,
    areaCode,
    nickname: nickname || undefined,
    makePrimary: true,
  });
  if (!result.ok) redirectRetellSyncFailure("phone", result.error);

  if (session?.userId) {
    try {
      await prisma.auditEvent.create({
        data: {
          organizationId,
          actorId: session.userId,
          action: "telephony.phone_number_purchased",
          metadata: {
            phoneNumber: result.phone.phoneNumber,
            areaCode: areaCode ?? null,
            termsVersion: "2026-v1-tcpa",
            tcpaProhibitionAgreed: true,
            immediateRevocationAgreed: true,
            indemnificationAgreed: true,
            acceptedAt: new Date().toISOString(),
          },
        },
      });
    } catch (auditErr) {
      console.warn("[voice-agent] Could not log telephony terms acceptance event:", auditErr);
    }
  }

  revalidatePath(VOICE_AGENT_ROUTE);
  redirect(`${VOICE_AGENT_ROUTE}?tab=phone&success=phone_bought`);
}

export async function linkRetellPhoneNumberAction(formData: FormData) {
  const organizationId = String(formData.get("organization_id") || "").trim();
  if (!organizationId) redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);
  await requireVoiceAgentOrgSession(organizationId);
  if (!isRetellApiConfigured()) redirectRetellSyncFailure("phone", "Voice service is not configured.");

  const result = await linkOrgRetellPhoneNumber({
    organizationId,
    phoneNumber: String(formData.get("phone_number") || "").trim(),
    retellAgentId: String(formData.get("retell_agent_id") || "").trim(),
    nickname: String(formData.get("nickname") || "").trim() || undefined,
    makePrimary: true,
  });
  if (!result.ok) redirectRetellSyncFailure("phone", result.error);

  revalidatePath(VOICE_AGENT_ROUTE);
  redirect(`${VOICE_AGENT_ROUTE}?tab=phone&success=phone_linked`);
}

export async function assignRetellPhoneNumberAction(formData: FormData) {
  const organizationId = String(formData.get("organization_id") || "").trim();
  if (!organizationId) redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);
  await requireVoiceAgentOrgSession(organizationId);

  const result = await assignOrgRetellPhoneAgent({
    organizationId,
    phoneNumber: String(formData.get("phone_number") || "").trim(),
    retellAgentId: String(formData.get("retell_agent_id") || "").trim(),
  });
  if (!result.ok) redirectRetellSyncFailure("phone", result.error);

  revalidatePath(VOICE_AGENT_ROUTE);
  redirect(`${VOICE_AGENT_ROUTE}?tab=phone&success=phone_assigned`);
}

export async function setPrimaryRetellPhoneNumberAction(formData: FormData) {
  const organizationId = String(formData.get("organization_id") || "").trim();
  if (!organizationId) redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);
  await requireVoiceAgentOrgSession(organizationId);

  const result = await setOrgPrimaryRetellPhoneNumber({
    organizationId,
    phoneNumber: String(formData.get("phone_number") || "").trim(),
    retellAgentId: String(formData.get("retell_agent_id") || "").trim(),
  });
  if (!result.ok) redirectRetellSyncFailure("phone", result.error);

  revalidatePath(VOICE_AGENT_ROUTE);
  redirect(`${VOICE_AGENT_ROUTE}?tab=phone&success=phone_primary_set`);
}

export async function refreshRetellPhoneNumbersAction(formData: FormData) {
  const organizationId = String(formData.get("organization_id") || "").trim();
  if (!organizationId) redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);
  await requireVoiceAgentOrgSession(organizationId);
  if (!isRetellApiConfigured()) redirectRetellSyncFailure("phone", "Voice service is not configured.");

  const result = await refreshOrgRetellPhoneNumbersFromRetell(
    organizationId,
    String(formData.get("retell_agent_id") || "").trim(),
  );
  if (!result.ok) redirectRetellSyncFailure("phone", result.error);

  revalidatePath(VOICE_AGENT_ROUTE);
  redirect(`${VOICE_AGENT_ROUTE}?tab=phone&success=phone_refreshed`);
}

export async function pullRetellVoiceAgentSettings(formData: FormData) {
  const organizationId = String(formData.get("organization_id") || "").trim();
  const agentId = String(formData.get("retell_agent_id") || "").trim();
  if (!organizationId) redirect(`${VOICE_AGENT_ROUTE}?error=organization_required`);

  await requireVoiceAgentOrgSession(organizationId);

  const { settings: stored } = await loadVoiceAgentSettings(organizationId);
  const local = stored.retell;
  const imported = await fetchRetellVoiceAgentConfig({
    ...local,
    retellAgentId: agentId || local.retellAgentId,
  });
  if (!imported.ok) {
    redirectRetellSyncFailure("agent", imported.error);
    return;
  }

  const importedConfig = imported.config;

  await prisma.organizationVoiceAgentSettings.upsert({
    where: { organizationId },
    create: {
      organizationId,
      retellConfig: importedConfig as unknown as Prisma.InputJsonValue,
    },
    update: {
      retellConfig: importedConfig as unknown as Prisma.InputJsonValue,
      updatedAt: new Date(),
    },
  });

  redirect(`${VOICE_AGENT_ROUTE}?tab=agent&success=retell_imported`);
}

export async function generateVoiceAgentOpeningMessageAction(
  formData: FormData,
): Promise<VoiceAgentAiResult> {
  const organizationId = String(formData.get("organization_id") || "").trim();
  if (!organizationId) return { ok: false, error: "failed" };

  await requireVoiceAgentOrgSession(organizationId);

  const org = await prisma.organization.findFirst({
    where: { id: organizationId },
    select: { name: true },
  });

  return generateVoiceAgentOpeningMessage({
    organizationId,
    organizationName: org?.name ?? "",
    agentName: String(formData.get("agent_name") || "").trim(),
  });
}

export async function generateVoiceAgentSystemPromptAction(
  formData: FormData,
): Promise<VoiceAgentAiResult> {
  const organizationId = String(formData.get("organization_id") || "").trim();
  if (!organizationId) return { ok: false, error: "failed" };

  await requireVoiceAgentOrgSession(organizationId);

  const org = await prisma.organization.findFirst({
    where: { id: organizationId },
    select: { name: true },
  });

  return generateVoiceAgentSystemPrompt({
    organizationId,
    organizationName: org?.name ?? "",
    agentName: String(formData.get("agent_name") || "").trim(),
  });
}

export type ForwardingCarrierLookupActionResult =
  | { ok: true; data: TwilioLineLookupResult }
  | { ok: false; error: string };

export async function lookupForwardingCarrierAction(input: {
  organizationId: string;
  businessPhone: string;
}): Promise<ForwardingCarrierLookupActionResult> {
  const organizationId = input.organizationId.trim();
  if (!organizationId) return { ok: false, error: "Organization is required." };
  await requireVoiceAgentOrgSession(organizationId);
  return lookupLineTypeIntelligence(input.businessPhone.trim());
}

export type SendForwardingSmsActionResult = { ok: true } | { ok: false; error: string };

export async function sendForwardingActivationSmsAction(input: {
  organizationId: string;
  businessPhone: string;
  carrier: string;
  ringSeconds: number;
  aiLineNumber: string;
  smsConsent: boolean;
}): Promise<SendForwardingSmsActionResult> {
  const organizationId = input.organizationId.trim();
  if (!organizationId) return { ok: false, error: "Organization is required." };
  await requireVoiceAgentOrgSession(organizationId);

  if (!input.smsConsent) {
    return { ok: false, error: "SMS consent is required before sending a text message." };
  }

  const carrier = input.carrier.trim();
  if (!isCarrierKey(carrier)) {
    return { ok: false, error: "Invalid carrier preset." };
  }

  const toE164 = toE164Us(input.businessPhone.trim());
  if (!toE164) {
    return { ok: false, error: "Enter a valid US or Canada number to receive the SMS." };
  }

  const ringSeconds = Number(input.ringSeconds);
  if (!Number.isFinite(ringSeconds) || ringSeconds < 10 || ringSeconds > 60) {
    return { ok: false, error: "Ring delay must be between 10 and 60 seconds." };
  }

  const aiLine = input.aiLineNumber.trim();
  if (!aiLine) {
    return { ok: false, error: "AI line number is required." };
  }

  const codes = buildForwardingDialCodes({
    carrier: carrier as CarrierKey,
    aiLineNumber: aiLine,
    ringSeconds: Math.round(ringSeconds),
  });

  if (!codes.supportsDialCodes) {
    return {
      ok: false,
      error: "This carrier uses portal setup — open the instructions above instead of SMS dial codes.",
    };
  }

  const origin = await getAppOrigin();
  const setupUrl = origin
    ? `${origin}/voice-agent?tab=phone#call-forwarding-guide-section`
    : "/voice-agent?tab=phone";

  const body = buildForwardingSmsBody({
    activationCode: codes.activationCode,
    deactivationCode: codes.deactivationCode,
    aiLineDisplay: formatDisplayNumber(aiLine),
    setupUrl,
  });

  const sent = await sendTwilioSms({ toE164, body });
  if (!sent.ok) return sent;
  return { ok: true };
}
