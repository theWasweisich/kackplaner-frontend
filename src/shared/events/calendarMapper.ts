import type { CalendarEvent } from "../dataTransferObjects.ts";
import {
    localDateToIso,
    shiftPlainDate,
    toDateInput,
    toDateTimeLocalInput,
} from "../time.ts";
import type { EventFormInput } from "./validation.ts";

export interface EventFormValues extends EventFormInput {
    id: string | null;
}

export interface CalendarSelectRange {
    start: Date;
    end: Date;
    startStr: string;
    endStr: string;
    allDay: boolean;
}

export interface CalendarMoveInput {
    id: string;
    start: Date | null;
    end: Date | null;
    startStr: string;
    endStr: string;
    allDay: boolean;
}

export interface MoveEventPayload {
    id: string;
    allDay: boolean;
    start: string;
    end: string | null;
}

export function createEmptyEventForm(): EventFormValues {
    return {
        id: null,
        title: "",
        start: "",
        end: "",
        allDay: false,
        microlax: false,
    };
}

export function toCalendarEvent(ev: CalendarEvent, timeZone: string) {
    const className = ev.microlax ? "kp-event-microlax" : undefined;

    if (ev.allDay) {
        return {
            id: ev.id,
            title: ev.title ?? "Untitled event",
            start: toDateInput(ev.start, timeZone),
            // FullCalendar all-day end dates are exclusive; DB end is inclusive (23:59:59).
            end: ev.end ? shiftPlainDate(toDateInput(ev.end, timeZone), 1) : undefined,
            allDay: true,
            className,
            extendedProps: { microlax: ev.microlax },
        };
    }

    return {
        id: ev.id,
        title: ev.title ?? "Untitled event",
        start: ev.start,
        end: ev.end ?? undefined,
        allDay: false,
        className,
        extendedProps: { microlax: ev.microlax },
    };
}

export function selectRangeToFormValues(
    range: CalendarSelectRange,
    timeZone: string,
): EventFormValues {
    if (range.allDay) {
        const startDate = range.startStr.slice(0, 10);
        const inclusiveEnd = shiftPlainDate(range.endStr.slice(0, 10), -1);
        return {
            ...createEmptyEventForm(),
            allDay: true,
            start: startDate,
            // Leave end blank for single-day all-day events so the backend stores null.
            end: inclusiveEnd > startDate ? inclusiveEnd : "",
        };
    }

    return {
        ...createEmptyEventForm(),
        allDay: false,
        start: toDateTimeLocalInput(range.start.toISOString(), timeZone),
        end: toDateTimeLocalInput(range.end.toISOString(), timeZone),
    };
}

export function eventToFormValues(
    ev: CalendarEvent,
    timeZone: string,
): EventFormValues {
    return {
        id: ev.id,
        title: ev.title ?? "",
        allDay: ev.allDay,
        microlax: ev.microlax,
        start: ev.allDay
            ? toDateInput(ev.start, timeZone)
            : toDateTimeLocalInput(ev.start, timeZone),
        end: ev.end
            ? ev.allDay
                ? toDateInput(ev.end, timeZone)
                : toDateTimeLocalInput(ev.end, timeZone)
            : "",
    };
}

export function calendarMoveToPayload(
    move: CalendarMoveInput,
    timeZone: string,
): MoveEventPayload | null {
    if (!move.start) return null;

    if (move.allDay) {
        const startDate = move.startStr.slice(0, 10);
        const startIso = localDateToIso(startDate, timeZone, "start");
        if (!startIso) return null;

        let endIso: string | null = null;
        if (move.endStr) {
            const inclusiveEnd = shiftPlainDate(move.endStr.slice(0, 10), -1);
            if (inclusiveEnd > startDate) {
                endIso = localDateToIso(inclusiveEnd, timeZone, "end");
                if (!endIso) return null;
            }
        }

        return {
            id: move.id,
            allDay: true,
            start: startIso,
            end: endIso,
        };
    }

    return {
        id: move.id,
        allDay: false,
        start: move.start.toISOString(),
        end: move.end ? move.end.toISOString() : null,
    };
}

export function convertAllDayInputs(
    current: { start: string; end: string },
    allDay: boolean,
): { start: string; end: string } {
    if (allDay) {
        return {
            start: current.start ? current.start.slice(0, 10) : "",
            end: current.end ? current.end.slice(0, 10) : "",
        };
    }

    return {
        start:
            current.start.length === 10 ? `${current.start}T09:00` : current.start,
        end: current.end.length === 10 ? `${current.end}T10:00` : current.end,
    };
}