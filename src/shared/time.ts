export const DEFAULT_TIME_ZONE = "Europe/Berlin";

const LOCAL_DATETIME_RE =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

const LOCAL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(value: number): string {
    return String(value).padStart(2, "0");
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const probe = new Date(Date.UTC(year, month - 1, day));
    return (
        probe.getUTCFullYear() === year &&
        probe.getUTCMonth() === month - 1 &&
        probe.getUTCDate() === day
    );
}

export function resolveTimeZone(value: unknown): string {
    if (typeof value !== "string" || value.trim().length === 0) {
        return DEFAULT_TIME_ZONE;
    }
    try {
        Intl.DateTimeFormat(undefined, { timeZone: value });
        return value;
    } catch {
        return DEFAULT_TIME_ZONE;
    }
}

export function getLocalTimeZone(): string {
    try {
        return resolveTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {
        return DEFAULT_TIME_ZONE;
    }
}

function getZonedParts(ms: number, timeZone: string) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    }).formatToParts(new Date(ms));

    const read = (type: Intl.DateTimeFormatPartTypes): number => {
        const value = parts.find((part) => part.type === type)?.value;
        return value ? Number.parseInt(value, 10) : 0;
    };

    const rawHour = read("hour");
    return {
        year: read("year"),
        month: read("month"),
        day: read("day"),
        hour: rawHour === 24 ? 0 : rawHour,
        minute: read("minute"),
        second: read("second"),
    };
}

function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
    // Truncate to whole seconds so sub-second values don't skew the computed offset.
    const wholeSecMs = Math.trunc(utcMs / 1000) * 1000;
    const parts = getZonedParts(wholeSecMs, timeZone);
    const asUtc = Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second,
    );
    return asUtc - wholeSecMs;
}

/**
 * Converts a local wall-clock string ("YYYY-MM-DDTHH:mm[:ss]") in `timeZone`
 * to a UTC ISO 8601 string. Returns null on malformed or impossible dates.
 */
export function localWallTimeToIso(
    value: string,
    timeZone: string,
): string | null {
    const match = LOCAL_DATETIME_RE.exec(value.trim());
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = match[6] ? Number(match[6]) : 0;

    if (
        !isValidCalendarDate(year, month, day) ||
        hour > 23 ||
        minute > 59 ||
        second > 59
    ) {
        return null;
    }

    const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);

    // Two-pass adjustment resolves DST boundaries predictably.
    const offset1 = getTimeZoneOffsetMs(naiveUtcMs, timeZone);
    const offset2 = getTimeZoneOffsetMs(naiveUtcMs - offset1, timeZone);
    return new Date(naiveUtcMs - offset2).toISOString();
}

export function localDateToIso(
    value: string,
    timeZone: string,
    boundary: "start" | "end",
): string | null {
    const trimmed = value.trim();
    if (!LOCAL_DATE_RE.test(trimmed)) return null;
    const time = boundary === "start" ? "00:00:00" : "23:59:59";
    return localWallTimeToIso(`${trimmed}T${time}`, timeZone);
}

/**
 * Shifts a plain "YYYY-MM-DD" calendar date by `deltaDays` using UTC arithmetic
 * to avoid DST drift (e.g., FullCalendar's exclusive all-day end vs. inclusive DB end).
 */
export function shiftPlainDate(dateStr: string, deltaDays: number): string {
    const match = LOCAL_DATE_RE.exec(dateStr.trim());
    if (!match) return dateStr;

    const shifted = new Date(
        Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays),
    );
    return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

export function toDateTimeLocalInput(iso: string, timeZone: string): string {
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return "";
    const parts = getZonedParts(ms, timeZone);
    return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function toDateInput(iso: string, timeZone: string): string {
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return "";
    const parts = getZonedParts(ms, timeZone);
    return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function formatEventTime(
    event: { start: string; end: string | null; allDay: boolean },
    timeZone: string,
): string {
    const startMs = Date.parse(event.start);
    if (Number.isNaN(startMs)) return "";
    const endMs = event.end ? Date.parse(event.end) : Number.NaN;
    const hasValidEnd = !Number.isNaN(endMs);

    if (event.allDay) {
        const dateFmt = new Intl.DateTimeFormat("en-GB", {
            timeZone,
            year: "numeric",
            month: "short",
            day: "2-digit",
        });
        const startLabel = dateFmt.format(new Date(startMs));
        if (!hasValidEnd) return `${startLabel} (all day)`;

        const endLabel = dateFmt.format(new Date(endMs));
        return startLabel === endLabel
            ? `${startLabel} (all day)`
            : `${startLabel} – ${endLabel} (all day)`;
    }

    const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    });
    const startLabel = dateTimeFmt.format(new Date(startMs));
    if (!hasValidEnd || event.end === null) return startLabel;

    const startDay = toDateInput(event.start, timeZone);
    const endDay = toDateInput(event.end, timeZone);
    if (startDay === endDay) {
        const timeFmt = new Intl.DateTimeFormat("en-GB", {
            timeZone,
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        });
        return `${startLabel} – ${timeFmt.format(new Date(endMs))}`;
    }

    return `${startLabel} – ${dateTimeFmt.format(new Date(endMs))}`;
}

export function isSameDay(a: Date, b: Date): boolean {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}