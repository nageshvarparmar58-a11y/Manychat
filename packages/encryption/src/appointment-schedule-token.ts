import type { z } from "zod"
import {
  appointmentTokenPayloadSchema,
  signAppointmentToken,
  verifyAppointmentToken,
} from "./appointment-token-utils"

const TOKEN_AAD = "appointment-schedule-token"
const DEFAULT_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000

export const appointmentSchedulePayloadSchema = appointmentTokenPayloadSchema

export type AppointmentSchedulePayload = z.infer<
  typeof appointmentSchedulePayloadSchema
>

export async function signAppointmentScheduleToken(
  payload: Omit<AppointmentSchedulePayload, "expiresAt">,
  ttlMs = DEFAULT_TOKEN_TTL_MS,
): Promise<string> {
  return await signAppointmentToken(
    { ...payload, expiresAt: Date.now() + ttlMs },
    TOKEN_AAD,
  )
}

export async function verifyAppointmentScheduleToken(
  token: string,
): Promise<AppointmentSchedulePayload> {
  return await verifyAppointmentToken(
    token,
    TOKEN_AAD,
    appointmentSchedulePayloadSchema,
  )
}
