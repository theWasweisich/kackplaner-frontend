import type {CreateEventInput, UpdateEventInput} from "@/api/events.ts";
import styles from "./EventDayPanel.module.css";
import type {CalendarEvent} from "@shared/dataTransferObjects.ts";
import {useMemo, useState} from "react";
import {getLocalTimeZone, toDateTimeLocalInput} from "@shared/time.ts";

export interface EventDayPanelProps {
    selectedDate: Date;
    selectedEvent: CalendarEvent | null;
    error: string | null;
    onDeleteCurrentEvent: VoidFunction;
    onBackToMonthView: () => void;
}

function formatDateTimeLabel(date: Date, allDay: boolean): string {
    if (allDay) return date.toLocaleDateString([], { day: "2-digit", month: "2-digit", year: "2-digit" });
    return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
    });
}

function toDateTimeInputValue(
    value: Date | string | null | undefined,
    timeZone: string,
) {
    if (!value) return "";
    const iso = value instanceof Date ? value.toISOString() : value;
    return toDateTimeLocalInput(iso, timeZone);
}

export function EventDayPanel({ selectedDate, selectedEvent, error, onDeleteCurrentEvent, onBackToMonthView }: EventDayPanelProps) {
    const timeZone = useMemo(() => getLocalTimeZone(), []);
    const headerText = `${selectedEvent?.title ?? selectedDate.toLocaleDateString([], { weekday: "long" })}`;
    const subtitleText = formatDateTimeLabel(selectedDate, selectedEvent?.allDay ?? true);

    const handleCreate = () => {
    }

    return (
        <>
            <section className={styles.headerSection}>
                <button
                    onClick={onBackToMonthView}
                >
                    &larr; Month
                </button>
                <div className={styles.titleContainer}>
                    <h2>{headerText}</h2>
                    <span>{subtitleText}</span>
                </div>
            </section>

            { selectedEvent ? (
                <>
                    <section className={styles.eventInfoSection}>
                        <div className={styles.checkboxesSection}>
                            <label>
                                All Day
                                <input
                                    type="checkbox"
                                    checked={selectedEvent.allDay}
                                    disabled
                                />
                            </label>
                            <label>
                                Microlax
                                <input
                                    type="checkbox"
                                    checked={selectedEvent.microlax}
                                    disabled
                                />
                            </label>
                        </div>
                        <label>
                            Start
                            <input
                                type="datetime-local"
                                value={toDateTimeInputValue(selectedEvent.start, timeZone)}
                                disabled
                            />
                        </label>
                        <label>
                            End
                            <input
                                type="datetime-local"
                                value={toDateTimeInputValue(selectedEvent.end, timeZone)}
                                disabled
                            />
                        </label>
                    </section>
                    <section className={styles.deleteEventSection}>
                        <button
                            onClick={onDeleteCurrentEvent}
                        >
                            Delete Event
                        </button>
                    </section>
                </>
            ) : (
                <></>
            )}
        </>
    )
}