import type { VoiceAgentKnowledgeConfig } from "@/lib/retell-voice-agent";

/** Forwarding a live phone call from the voice agent to a real person (Retell cold transfer). */

export const CALL_TRANSFER_TOOL_NAME = "transfer_to_human";
export const CALL_TRANSFER_PROMPT_MARKER = "\n\n--- CALL TRANSFER ---\n";
export const CALL_TRANSFER_LINE = "Sure, I'm connecting you with someone now. Please hold.";

const TOOL_DESCRIPTION =
  "Forward this phone call to a real person. Use it when the caller asks for a human, a person, a manager, the owner, a representative, an operator, or anyone specific to speak with.";

/** E.164 (+ and country code), or "" when the input is not a usable phone number. */
export function normalizeTransferNumber(value: string): string {
  const compact = value.replace(/[\s().-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : "";
}

/** The number to forward to, or "" when transfer is off. Never taken from the model or the caller. */
export function activeTransferNumber(config: VoiceAgentKnowledgeConfig): string {
  return config.enableCallTransfer ? normalizeTransferNumber(config.transferNumber) : "";
}

export function appendCallTransferPrompt(prompt: string, config: VoiceAgentKnowledgeConfig): string {
  if (!activeTransferNumber(config)) return prompt;
  const lines = [
    `You can forward this call to a real person with the ${CALL_TRANSFER_TOOL_NAME} tool.`,
    "Call it as soon as the caller asks for a human, a person, a manager (for example the general manager), the owner, a representative, or any named staff member, in any wording.",
    "Do not ask follow-up questions, do not offer a callback, and do not try to talk them out of it. Just call the tool.",
    "Never say or ask for the forwarding phone number.",
  ];
  return `${prompt}${CALL_TRANSFER_PROMPT_MARKER}${lines.join("\n")}`;
}

/** Tool for agents that run on Retell's hosted LLM. */
export function buildRetellTransferTools(config: VoiceAgentKnowledgeConfig): Array<Record<string, unknown>> {
  const number = activeTransferNumber(config);
  if (!number) return [];
  return [
    {
      type: "transfer_call",
      name: CALL_TRANSFER_TOOL_NAME,
      description: TOOL_DESCRIPTION,
      transfer_destination: { type: "predefined", number },
      transfer_option: { type: "cold_transfer" },
      speak_during_execution: true,
    },
  ];
}

/** Tool for the custom LLM server, which performs the transfer itself. */
export function buildOpenAiTransferTools(config: VoiceAgentKnowledgeConfig) {
  if (!activeTransferNumber(config)) return [];
  return [
    {
      type: "function" as const,
      function: {
        name: CALL_TRANSFER_TOOL_NAME,
        description: TOOL_DESCRIPTION,
        parameters: { type: "object", properties: {} } as Record<string, unknown>,
      },
    },
  ];
}
