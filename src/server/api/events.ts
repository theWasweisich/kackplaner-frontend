import { z } from "zod";
import type { CalendarEvent } from "../../shared/dataTransferObjects.ts";
import { coreRequest } from "./client.ts";

export const publicEventSchema = z.object({
    id: z.string(),
    title: z.string().nullable(),
    start: z.iso.datetime({ offset: true }),
    end: z.iso.datetime({ offset: true }).nullable(),
    microlax: z.boolean(),
    allDay: z.boolean(),
    userId: z.string().nullable(),
    createdAt: z.iso.datetime({ offset: true }),
    updatedAt: z.iso.datetime({ offset: true }),
});

export type PublicEvent = z.infer<typeof publicEventSchema>;

const eventResponseSchema = z.object({
    event: publicEventSchema,
});

const listEventsResponseSchema = z.object({
    events: z.array(publicEventSchema),
    total: z.number().int(),
    limit: z.number().int(),
    offset: z.number().int(),
});

export interface ListEventsParams {
    userId: string;
    fromDate?: string;
    toDate?: string;
    limit?: number;
    offset?: number;
}

export interface CreateEventPayload {
    userId: string;
    title?: string;
    start: string;
    end?: string | null;
    microlax: boolean;
    allDay: boolean;
}

export interface UpdateEventPayload {
    title?: string;
    start?: string;
    end?: string | null;
    microlax?: boolean;
    allDay?: boolean;
}

export function toEventDTO(ev: PublicEvent): CalendarEvent {
    return {
        id: ev.id,
        title: ev.title,
        start: ev.start,
        end: ev.end,
        microlax: ev.microlax,
        allDay: ev.allDay,
    };
}

export function listEvents(
    params: ListEventsParams,
    actingUserId: string,
    requestId?: string,
) {
    const query = new URLSearchParams({ userId: params.userId });
    if (params.fromDate) query.set("fromDate", params.fromDate);
    if (params.toDate) query.set("toDate", params.toDate);
    if (params.limit !== undefined) query.set("limit", String(params.limit));
    if (params.offset !== undefined) query.set("offset", String(params.offset));

    return coreRequest(
        `/api/v1/events?${query.toString()}`,
        listEventsResponseSchema,
        { actingUserId, requestId },
    );
}

export function getEventById(
    eventId: string,
    actingUserId: string,
    requestId?: string,
) {
    return coreRequest(
        `/api/v1/events/${encodeURIComponent(eventId)}`,
        eventResponseSchema,
        { actingUserId, requestId },
    );
}

export function createEvent(
    payload: CreateEventPayload,
    actingUserId: string,
    requestId?: string,
) {
    return coreRequest("/api/v1/events", eventResponseSchema, {
        method: "POST",
        body: payload,
        actingUserId,
        requestId,
    });
}

export function updateEvent(
    eventId: string,
    payload: UpdateEventPayload,
    actingUserId: string,
    requestId?: string,
) {
    return coreRequest(
        `/api/v1/events/${encodeURIComponent(eventId)}`,
        eventResponseSchema,
        {
            method: "PATCH",
            body: payload,
            actingUserId,
            requestId,
        },
    );
}

export function deleteEvent(
    eventId: string,
    actingUserId: string,
    requestId?: string,
) {
    return coreRequest(
        `/api/v1/events/${encodeURIComponent(eventId)}`,
        null,
        {
            method: "DELETE",
            actingUserId,
            requestId,
        },
    );
}