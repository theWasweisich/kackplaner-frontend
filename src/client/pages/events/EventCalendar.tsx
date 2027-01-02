import {
    type ComponentRef,
    type ReactNode,
    type RefObject,
    useCallback,
    useEffect, useImperativeHandle,
    useMemo,
    useRef,
    useState
} from "react";
import FullCalendar, {
    type CalendarRef,
    type DateClickInfo,
    type EventClickInfo,
    type EventDropInfo,
    type ViewApi,
    type FormatterInput,
    useCalendarController,
} from "@fullcalendar/react";
import type {CalendarEvent} from "@shared/dataTransferObjects.ts";
import {toCalendarEvent} from "@shared/events/calendarMapper.ts";
import {
    CALENDAR_LOCALES,
    CALENDAR_PLUGINS,
    CALENDAR_VIEWS, dayTimeView, gridView,
    TIME_FORMAT,
} from "@/pages/events/calendarConfig.ts";
import {useDragAutoScroll} from "@/pages/events/useDragAutoScroll.ts";

interface EventCalendarProps {
    events: CalendarEvent[];
    timeZone: string;
    onDateClick: (info: DateClickInfo) => void;
    onEventClick: (info: EventClickInfo) => void;
    onEventMoved: (info: EventDropInfo) => void;
    calendarRef: RefObject<CalendarRef | null>;
    isDayView: boolean;
    selectedDate: Date | null;
    ref?: RefObject<EventCalendarRef | null>;
}

export type EventCalendarRef = typeof EventCalendar;

export function EventCalendar(
    {
        events,
        timeZone,
        onDateClick,
        onEventClick,
        onEventMoved,
        calendarRef,
        isDayView,
        selectedDate,
        ref,
    }: EventCalendarProps
): ReactNode {
    const controller = useCalendarController();
    const calendarWrapperRef = useRef<HTMLDivElement>(null);

    const { onEventDragStart, onEventDragStop } = useDragAutoScroll(calendarWrapperRef);

    const calendarEvents = useMemo(
        () => events.map(ev => {
            const base = toCalendarEvent(ev, timeZone);
            return {
                ...base,
                className: base.className
                    ? `${base.className} kp-event-selected`
                    : `kp-event-selected`,
            };
        }),
        [events, timeZone],
    );

    useEffect(() => {
        (window as unknown as { calendar: typeof controller }).calendar = controller;
        console.log("Calendar exposed", controller);
    }, [controller]);

    return <div ref={calendarWrapperRef}>
        <FullCalendar
            ref={calendarRef}
            views={CALENDAR_VIEWS}
            controller={controller}
            plugins={CALENDAR_PLUGINS}
            initialView={gridView}
            locales={CALENDAR_LOCALES}
            headerToolbar={false}

            events={calendarEvents}
            firstDay={1}
            editable={isDayView}
            dayMaxEvents={true}
            eventTimeFormat={TIME_FORMAT}
            slotHeaderFormat={TIME_FORMAT}
            dateClick={onDateClick}
            eventClick={onEventClick}
            eventDrop={onEventMoved}

            dragScroll={false}
            eventDragStart={onEventDragStart}
            eventDragStop={onEventDragStop}
        />
    </div>
}