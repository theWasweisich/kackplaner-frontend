import type {ComponentProps} from "react";
import type FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import deLocale from "@fullcalendar/react/locales/de";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import formaThemePlugin from "@fullcalendar/react/themes/forma";


export const gridView = "dayGridMonth" as const;
export const dayTimeView = "timeGridSingleDay" as const;

export type CalendarViews = typeof gridView | typeof dayTimeView;

export type CalendarProps = ComponentProps<typeof FullCalendar>;

export const CALENDAR_LOCALES = [
    deLocale
] as const satisfies CalendarProps["locales"];

export const CALENDAR_PLUGINS = [
    dayGridPlugin,
    timeGridPlugin,
    interactionPlugin,
    formaThemePlugin
] satisfies CalendarProps["plugins"];

export const CALENDAR_VIEWS = {
    [dayTimeView]: {
        type: "timeGrid",
        dayCount: 1,
        dayHeaderFormat: {
            weekday: "long",
            day: "numeric"
        },
        titleFormat: {
            weekday: "short",
            day: "numeric",
            month: "long",
            year: "numeric",
        },
    }
} satisfies CalendarProps["views"];

export const TIME_FORMAT = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
} satisfies CalendarProps["eventTimeFormat"];