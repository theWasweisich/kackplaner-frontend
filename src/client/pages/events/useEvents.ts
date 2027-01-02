import type {CalendarEvent} from "@shared/dataTransferObjects.ts";
import {useAuth} from "@/context/AuthContext.tsx";
import {useCallback, useEffect, useRef, useState} from "react";
import type {ApiError} from "@/api/client.ts";
import {Err, Result} from "@shared/results.ts";
import {
    createEvent,
    type CreateEventInput, deleteEvent,
    listEvents,
    type ListEventsResponse, updateEvent,
    type UpdateEventInput
} from "@/api/events.ts";
import {EVENT_LIST_DEFAULT_LIMIT} from "@shared/events/validation.ts";

export function useEvents() {
    const { clearSession } = useAuth();
    const [result, setResult] = useState<Result<
        ListEventsResponse,
        ApiError
    > | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const controllerRef = useRef<AbortController | null>(null);

    const reloadEvents = useCallback(async () => {
        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;

        setIsLoading(true);

        const res = await listEvents(
            { limit: EVENT_LIST_DEFAULT_LIMIT, offset: 0 },
            controller.signal,
        );

        if (controller.signal.aborted) {
            return;
        }
        controllerRef.current = null;

        if (res instanceof Err && res.error.code === "unauthorized") {
            clearSession();
            return;
        }

        setResult(res);
        setIsLoading(false);
    }, [clearSession]);

    useEffect(() => {
        void reloadEvents();
        return () => {
            controllerRef.current?.abort();
        };
    }, [reloadEvents]);

    const createEvent = useCallback(
        async (input: CreateEventInput): Promise<Result<CalendarEvent, ApiError>> => {
            const res = await createEvent(input);
            if (res instanceof Err) {
                if (res.error.code === "unauthorized") clearSession();
                return res;
            }

            const created = res.value;
            setResult((prev): Result<ListEventsResponse, ApiError> | null => {
                if (!prev || prev instanceof Err) return prev;
                return Result.ok({
                    ...prev.value,
                    events: [...prev.value.events, created],
                    total: prev.value.total + 1,
                });
            });
            return Result.ok(created);
        },
        [clearSession],
    )

    const update = useCallback(
        async (
            eventId: string,
            input: UpdateEventInput,
        ): Promise<Result<CalendarEvent, ApiError>> => {
            const res = await updateEvent(eventId, input);
            if (res instanceof Err) {
                if (res.error.code === "unauthorized") {
                    clearSession();
                }
                return res;
            }

            const updated = res.value.event;
            setResult((prev): Result<ListEventsResponse, ApiError> | null => {
                if (!prev || prev instanceof Err) return prev;
                return Result.ok({
                    ...prev.value,
                    events: prev.value.events.map((ev) =>
                        ev.id === updated.id ? updated : ev,
                    ),
                });
            });
            return Result.ok(updated);
        },
        [clearSession],
    );

    const remove = useCallback(
        async (eventId: string): Promise<Result<void, ApiError>> => {
            const res = await deleteEvent(eventId);
            if (res instanceof Err) {
                if (res.error.code === "unauthorized") {
                    clearSession();
                }
                return res;
            }

            setResult((prev) => {
                if (!prev || prev instanceof Err) return prev;
                return Result.ok({
                    ...prev.value,
                    events: prev.value.events.filter((ev) => ev.id !== eventId),
                    total: Math.max(0, prev.value.total - 1),
                });
            });
            return res;
        },
        [clearSession],
    );

    return {
        result,
        isLoading,
        reload: reloadEvents,
        create: createEvent,
        update,
        remove,
    }
}