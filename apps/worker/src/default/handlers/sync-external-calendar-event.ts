import {
  appointmentExternalCalendarService,
  appointmentService,
} from "@chatbotx.io/business"
import {
  type JobSyncExternalCalendarEventData,
  jobSyncExternalCalendarEventDataSchema,
} from "@chatbotx.io/worker-config"
import { normalizeError } from "universal-error-normalizer"
import { logger } from "../../lib/logger"
import {
  cancelGoogleCalendarEvent,
  createGoogleCalendarEvent,
} from "../../services/appointment-external-calendar-provider"

// NOTE: There is no cron reconciler for appointments stuck at
// externalSyncStatus "pending" (e.g. a dead-lettered job, or the
// connection-missing early return below) — unlike reconcileMetaCatalogSyncs
// for the sibling Meta Catalog sync feature. Follow-up needed.

const appointmentSummary = (input: { calendarName: string }) =>
  `Appointment: ${input.calendarName}`

export async function syncExternalCalendarEvent(
  rawData: JobSyncExternalCalendarEventData,
) {
  const data = jobSyncExternalCalendarEventDataSchema.parse(rawData)
  const appointment = await appointmentService.findByOrFail({
    workspaceId: data.workspaceId,
    id: data.appointmentId,
    includeDeleted: true,
  })
  const externalConnectionId = appointment.calendar.externalConnectionId

  if (!externalConnectionId) {
    return
  }

  if (data.operation === "create" && appointment.status !== "scheduled") {
    await appointmentService.markExternalSyncSucceeded({
      workspaceId: data.workspaceId,
      appointmentId: data.appointmentId,
      externalEventId: appointment.externalEventId,
    })
    return
  }

  if (data.operation === "create" && appointment.externalEventId) {
    // A BullMQ retry after a partial failure (the Google event was created
    // but the DB write recording it never landed) must not re-create it.
    if (appointment.externalSyncStatus !== "synced") {
      await appointmentService.markExternalSyncSucceeded({
        workspaceId: data.workspaceId,
        appointmentId: data.appointmentId,
        externalEventId: appointment.externalEventId,
      })
    }
    return
  }

  let createdEventId: string | undefined

  try {
    const connection =
      await appointmentExternalCalendarService.getGoogleConnectionForProviderCall(
        {
          workspaceId: data.workspaceId,
          integrationId: externalConnectionId,
        },
      )

    if (data.operation === "create") {
      const result = await createGoogleCalendarEvent({
        workspaceId: data.workspaceId,
        connection,
        calendarId: connection.providerCalendarId,
        summary: appointmentSummary({
          calendarName: appointment.calendar.name,
        }),
        location: appointment.locationDetail ?? undefined,
        startAt: appointment.startAt.toISOString(),
        endAt: appointment.endAt.toISOString(),
        timeZone: appointment.calendar.timezone,
        attendees: appointment.contact.email
          ? [{ email: appointment.contact.email }]
          : undefined,
      })
      createdEventId = result.eventId

      await appointmentService.markExternalSyncSucceeded({
        workspaceId: data.workspaceId,
        appointmentId: data.appointmentId,
        externalEventId: result.eventId,
      })
      return
    }

    if (appointment.externalEventId) {
      await cancelGoogleCalendarEvent({
        workspaceId: data.workspaceId,
        connection,
        calendarId: connection.providerCalendarId,
        eventId: appointment.externalEventId,
      })
    }

    await appointmentService.markExternalSyncSucceeded({
      workspaceId: data.workspaceId,
      appointmentId: data.appointmentId,
      externalEventId: appointment.externalEventId,
    })
  } catch (error) {
    await appointmentService.markExternalSyncFailed({
      workspaceId: data.workspaceId,
      appointmentId: data.appointmentId,
      // Google may have already created the event before the DB write
      // failed; persist it so a retry sees "already synced" (see guard
      // above) instead of creating a duplicate.
      externalEventId: createdEventId,
    })
    logger.error(
      {
        err: normalizeError(error),
        workspaceId: data.workspaceId,
        appointmentId: data.appointmentId,
        operation: data.operation,
      },
      "External calendar event sync failed",
    )
    throw error
  }
}
