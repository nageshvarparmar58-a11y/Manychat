import { normalizeLanguage } from "../contact-locale"

/**
 * Resolves a bilingual (en/vi) copy dictionary for a contact/inbox language
 * hint. Shared by every appointment-scheduling call site that sends
 * chat-message copy (worker handlers + this package's service layer) so the
 * `normalizeLanguage(x) === "vi" ? dictionary.vi : dictionary.en` resolution
 * logic lives in exactly one place. Dictionary contents stay call-site
 * specific — only the resolution is shared.
 */
export function resolveAppointmentCopy<K extends string>(
  language: string | null | undefined,
  dictionary: { en: Record<K, string>; vi: Record<K, string> },
): Record<K, string> {
  return normalizeLanguage(language) === "vi" ? dictionary.vi : dictionary.en
}
