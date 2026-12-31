import { Result } from "../results.ts";
import { localDateToIso, localWallTimeToIso } from "../time.ts";

export const EVENT_TITLE_MAX_LENGTH = 200;
export const EVENT_LIST_DEFAULT_LIMIT = 100;
export const EVENT_LIST_MAX_LIMIT = 100;

export interface EventFormInput {
    title: string;
    start: string;
    end: string;
    allDay: boolean;
    microlax: boolean;
}

export interface NormalizedEventPayload {
    title: string;
    start: string;
    end: string | null;
    allDay: boolean;
    microlax: boolean;
}

export interface EventFormError {
    field: "title" | "start" | "end";
    message: string;
}

/**
 * Validates and normalizes EventDialog form inputs into ISO 8601 UTC strings
 * ready for `/api/events`.
 *
 * When sending a create (`POST`), omit `end` if `null` so the backend's
 * default end-time rule applies (`start + 1h` for timed events, `null` for all-day).
 * When sending an update (`PATCH`), pass `end: null` explicitly to clear it.
 */
export function parseEventFormInput(
    input: EventFormInput,
    timeZone: string,
): Result<NormalizedEventPayload, EventFormError> {
    const title = input.title.trim();
    if (title.length === 0) {
        return Result.err({ field: "title", message: "Title is required." });
    }
    if (title.length > EVENT_TITLE_MAX_LENGTH) {
        return Result.err({
            field: "title",
            message: `Title must be ${EVENT_TITLE_MAX_LENGTH} characters or fewer.`,
        });
    }

    const start = input.allDay
        ? localDateToIso(input.start, timeZone, "start")
        : localWallTimeToIso(input.start, timeZone);

    if (start === null) {
        return Result.err({
            field: "start",
            message: input.allDay
                ? "Enter a valid start date."
                : "Enter a valid start date and time.",
        });
    }

    let end: string | null = null;
    if (input.end.trim().length > 0) {
        end = input.allDay
            ? localDateToIso(input.end, timeZone, "end")
            : localWallTimeToIso(input.end, timeZone);

        if (end === null) {
            return Result.err({
                field: "end",
                message: input.allDay
                    ? "Enter a valid end date."
                    : "Enter a valid end date and time.",
            });
        }

        if (Date.parse(end) < Date.parse(start)) {
            return Result.err({
                field: "end",
                message: "End must be on or after start.",
            });
        }
    }

    return Result.ok({
        title,
        start,
        end,
        allDay: input.allDay,
        microlax: input.microlax,
    });
}