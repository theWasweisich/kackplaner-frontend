import FullCalendar, {type ViewApi} from "@fullcalendar/react";
import type {
    DateClickInfo,
    EventClickInfo,
    EventDropInfo,
    FormatterInput,
} from "@fullcalendar/react";
import themePlugin from "@fullcalendar/react/themes/forma";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import styles from "./EventsPage.module.css";

import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/forma/theme.css";
import "@fullcalendar/react/themes/forma/palettes/purple.css";
import {useAuth} from "@/context/AuthContext.tsx";
import {type ComponentRef, useCallback, useContext, useDebugValue, useEffect, useMemo, useRef, useState} from "react";
import {getLocalTimeZone, isSameDay} from "@shared/time.ts";
import type {CalendarEvent} from "@shared/dataTransferObjects.ts";
import {useEvents} from "@/pages/events/useEvents.ts";
import {Err, type Result} from "@shared/results.ts";
import {EventCalendar} from "@/pages/events/EventCalendar.tsx";
import {createEmptyEventForm, type EventFormValues, eventToFormValues} from "@shared/events/calendarMapper.ts";
import {createEvent, type CreateEventInput, updateEvent} from "@/api/events.ts";
import type {ApiError} from "@/api/client.ts";
import {EventDayPanel} from "@/pages/events/EventDayPanel.tsx";
import {
    CALENDAR_LOCALES,
    CALENDAR_PLUGINS,
    CALENDAR_VIEWS,
    type CalendarViews,
    dayTimeView,
    gridView
} from "@/pages/events/calendarConfig.ts";

function getCurrentTimeString(offsetHours = 1): string {
    const hour = Math.max(0, new Date().getHours() - offsetHours);
    return `${String(hour).padStart(2, '0')}:00:00`;
}

export default function EventsPage() {
    const [isDayView, setIsDayView] = useState(false);
    const { result, isLoading, reload, create, update, remove } = useEvents();
    const timeZone = useMemo(() => getLocalTimeZone(), []);
    const [selectedDate, setSelectedDate] = useState<Date | null>(null);
    const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
    const dayEvents = useMemo(() => {
        if (!selectedDate || !result?.ok) return [];
        return result.value.events.filter(e => isSameDay(new Date(e.start), selectedDate));
    }, [result, selectedDate]);

    const selectedEvent = useMemo(
        () => dayEvents.find(e => e.id === selectedEventId) ?? null,
        [dayEvents, selectedEventId]
    );

    const calendarRef = useRef<ComponentRef<typeof FullCalendar>>(null);

    const handleDateClick = async (info: DateClickInfo) => {
        const nowIsDayView = info.view.type === dayTimeView;
        if (!nowIsDayView) {
            setSelectedDate(info.date);
            setSelectedEventId(null);
            setView(dayTimeView, info.date);
            return;
        }
        if (selectedEventId === null) {

        }
    };

    const handleEventClick = (info: EventClickInfo) => {
        const nowIsDayView = info.view.type === dayTimeView;
        if (selectedEventId === null) {
            setSelectedEventId(info.event.id);
        }

        if (!nowIsDayView) {
            setSelectedDate(info.event.start);
            setView(dayTimeView, info.event.start ?? undefined);
            return;
        }
    };

    const upsertEvent = async (input: Partial<CreateEventInput>) => {
        if (selectedEvent) {
            const updated = await update(selectedEvent.id, input);
            if (updated instanceof Err) {
                // todo: show error
                return;
            }
            return;
        }
    }

    const setView = (view: CalendarViews, date?: Date) => {
        setIsDayView(view === dayTimeView);
        calendarRef.current?.getApi().changeView(view, date ?? new Date());
    }

    const scrollToCurrentTime = () => {
        calendarRef.current?.getApi().scrollToTime(getCurrentTimeString());
    }

    if (result === null) {
        return <p>Loading events...</p>
    }

    if (result instanceof Err) {
        return (
            <div role="alert">
                <p>{result.error.message}</p>
                <button
                    type="button"
                    onClick={() => {
                        void reload();
                    }}
                >Retry</button>
            </div>
        )
    }

    return (
        <div className={styles.layout}>
            <div className={styles.calendarPane}>
                <EventCalendar
                    calendarRef={calendarRef}
                    events={result.value.events}
                    timeZone={timeZone}
                    isDayView={isDayView}
                    selectedDate={selectedDate}
                    onDateClick={handleDateClick}
                    onEventClick={handleEventClick}
                />
            </div>

            {isDayView && (
                <aside className={styles.panel} aria-label="Event Editor">
                    <EventDayPanel
                        selectedDate={selectedDate ?? new Date()}
                        onBackToMonthView={() => setView(gridView, selectedDate ?? undefined)}
                        error={""}
                        onDeleteCurrentEvent={() => {}}
                        onUpdateCurrentEvent={() => {}}
                        selectedEvent={selectedEvent}
                    />
                </aside>
            )}
        </div>
    )
}