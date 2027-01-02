import type {UpdateEventInput} from "@/api/events.ts";
import styles from "./EventDayPanel.module.css";
import type {CalendarEvent} from "@shared/dataTransferObjects.ts";

export interface EventDayPanelProps {
    selectedDate: Date;
    selectedEvent: CalendarEvent | null;
    error: string | null;
    onDeleteCurrentEvent: VoidFunction;
    onUpdateCurrentEvent: (input: UpdateEventInput) => void;
    onBackToMonthView: () => void;
}

function formatDateTimeLabel(date: Date, allDay: boolean): string {
    if (allDay) return date.toLocaleDateString([], { day: "2-digit", month: "2-digit", year: "2-digit" });
    return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function EventDayPanel({ selectedDate, selectedEvent, error, onDeleteCurrentEvent, onBackToMonthView }: EventDayPanelProps) {
    const headerText = `${selectedEvent?.title ?? "Event"}`;
    const subtitleText = formatDateTimeLabel(selectedDate, selectedEvent?.allDay ?? true);

    return (
        <>
            <div className={styles.headerSection}>
                <div className={styles.titleContainer}>
                    <h2>{headerText}</h2>
                    <span>{subtitleText}</span>
                </div>
                <button
                    onClick={onBackToMonthView}
                >
                    Back to month
                </button>
            </div>
        </>
    )
}