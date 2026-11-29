import { CALL_TRANSFER_PROMPT_MARKER } from "@/lib/voice-call-transfer";

export const RETELL_KNOWLEDGE_PROMPT_MARKER = "\n\n--- BUSINESS KNOWLEDGE ---\n";

export function splitRetellGeneralPrompt(generalPrompt: string): string {
  // Appended sections are rebuilt on every sync, so they never belong to the editable prompt.
  const [withoutTransfer] = generalPrompt.split(CALL_TRANSFER_PROMPT_MARKER);
  return withoutTransfer.split(RETELL_KNOWLEDGE_PROMPT_MARKER)[0].trim();
}

export function buildRetellGeneralPromptWithKnowledge(
  basePrompt: string,
  corpus: string,
): string {
  const base = basePrompt.trim();
  const knowledge = corpus.trim();
  if (!knowledge) return base;
  return `${base}${RETELL_KNOWLEDGE_PROMPT_MARKER}${knowledge.slice(0, 12_000)}`;
}
