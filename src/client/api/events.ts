import type { EventDTO } from "@shared/dataTransferObjects";
import {type ApiError, bffRequest, isRecord} from "./client";
import type {Result} from "@shared/results.ts";

export interface ListEventsParams {
    fromDate?: string;
    toDate?: string;
    limit?: number;
    offset?: number;
}

export interface ListEventsResponse {
    events: EventDTO[];
    total: number;
    limit: number;
    offset: number;
}

export interface EventResponse {
    event: EventDTO;
}

export interface CreateEventInput {
    title: string;
    start: string;
    end?: string | null;
    microlax?: boolean;
    allDay?: boolean;
}

export interface UpdateEventInput {
    title?: string;
    start?: string;
    end?: string | null;
    microlax?: boolean;
    allDay?: boolean;
}

function isEventDTO(value: unknown): value is EventDTO {
    return (
        isRecord(value) &&
        typeof value.id === "string" &&
        (typeof value.title === "string" || value.title === null) &&
        typeof value.start === "string" &&
        (typeof value.end === "string" || value.end === null) &&
        typeof value.microlax === "boolean" &&
        typeof value.allDay === "boolean"
    );
}

function isEventResponse(value: unknown): value is EventResponse {
    return isRecord(value) && isEventDTO(value.event);
}

function isListEventsResponse(value: unknown): value is ListEventsResponse {
    return (
        isRecord(value) &&
        Array.isArray(value.events) &&
        value.events.every(isEventDTO) &&
        typeof value.total === "number" &&
        Number.isInteger(value.total) &&
        typeof value.limit === "number" &&
        Number.isInteger(value.limit) &&
        typeof value.offset === "number" &&
        Number.isInteger(value.offset)
    );
}

export function listEvents(
    params: ListEventsParams = {},
    signal?: AbortSignal,
): Promise<Result<ListEventsResponse, ApiError>> {
    const query = new URLSearchParams();
    if (params.fromDate !== undefined) query.set("fromDate", params.fromDate);
    if (params.toDate !== undefined) query.set("toDate", params.toDate);
    if (params.limit !== undefined) query.set("limit", String(params.limit));
    if (params.offset !== undefined) query.set("offset", String(params.offset));

    const qs = query.toString();
    const path = qs ? `/api/events?${qs}` : "/api/events";

    return bffRequest(path, isListEventsResponse, { signal, method: "GET" });
}

export function getEventById(
    eventId: string,
    signal?: AbortSignal,
): Promise<Result<EventResponse, ApiError>> {
    return bffRequest(
        `/api/events/${encodeURIComponent(eventId)}`,
        isEventResponse,
        { signal, method: "GET" },
    );
}

export function createEvent(
    input: CreateEventInput,
    signal?: AbortSignal,
): Promise<Result<EventResponse, ApiError>> {
    return bffRequest("/api/events", isEventResponse, {
        method: "POST",
        body: input,
        signal,
    });
}

export function updateEvent(
    eventId: string,
    input: UpdateEventInput,
    signal?: AbortSignal,
): Promise<Result<EventResponse, ApiError>> {
    return bffRequest(
        `/api/events/${encodeURIComponent(eventId)}`,
        isEventResponse,
        {
            method: "PATCH",
            body: input,
            signal,
        },
    );
}

export function deleteEvent(
    eventId: string,
    signal?: AbortSignal,
): Promise<Result<void, ApiError>> {
    return bffRequest(`/api/events/${encodeURIComponent(eventId)}`, null, {
        method: "DELETE",
        signal,
    });
}