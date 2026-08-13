import { z } from "zod"
import { encryptedDataSchema, encryptUtils } from "./encryption"

export const appointmentTokenPayloadSchema = z.object({
  appointmentId: z.string().min(1),
  workspaceId: z.string().min(1),
  contactId: z.string().min(1),
  conversationId: z.string().min(1).optional(),
  contactInboxId: z.string().min(1).optional(),
  flowVersionId: z.string().min(1).optional(),
  expiresAt: z.number(),
})

export type AppointmentTokenPayload = z.infer<
  typeof appointmentTokenPayloadSchema
>

export async function signAppointmentToken<TPayload extends object>(
  payload: TPayload,
  aad: string,
): Promise<string> {
  const encrypted = await encryptUtils.encryptObject(payload, aad)
  return Buffer.from(JSON.stringify(encrypted)).toString("base64url")
}

export async function verifyAppointmentToken<TPayload>(
  token: string,
  aad: string,
  schema: z.ZodType<TPayload>,
): Promise<TPayload> {
  const json = Buffer.from(token, "base64url").toString("utf8")
  const encrypted = encryptedDataSchema.parse(JSON.parse(json))
  if (encrypted.aad !== aad) {
    throw new Error("Appointment token type mismatch")
  }
  const payload = await encryptUtils.decryptObject(encrypted, schema, aad)
  const expiresAt =
    typeof payload === "object" && payload && "expiresAt" in payload
      ? payload.expiresAt
      : undefined
  if (typeof expiresAt !== "number" || expiresAt < Date.now()) {
    throw new Error("Appointment token has expired")
  }
  return payload
}
