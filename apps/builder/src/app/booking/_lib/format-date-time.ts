/**
 * Formats an appointment instant for display on the public booking pages
 * (schedule confirmation, cancellation). Shared so every booking page renders
 * the same date/time whichever page the invitee lands on.
 */
export function formatDateTime(value: Date, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(value)
}
