import type {CalendarEvent} from "@shared/dataTransferObjects.ts";
import {useAuth} from "@/context/AuthContext.tsx";
import {useCallback, useEffect, useRef, useState} from "react";
import type {ApiError} from "@/api/client.ts";
import {Err, Result} from "@shared/results.ts";
import {
    type CreateEventInput,
    type ListEventsResponse,
    type UpdateEventInput
} from "@/api/events.ts";
import * as api from "@/api/events";
import {EVENT_LIST_DEFAULT_LIMIT} from "@shared/events/validation.ts";

interface UseEventsValue {
    isLoading: boolean;
    result: Result<ListEventsResponse, ApiError> | null;
    reloadEvents: () => Promise<void>;
    createEvent: (input: CreateEventInput) => Promise<Result<CalendarEvent, ApiError>>;
    updateEvent: (eventId: string, input: UpdateEventInput) => Promise<Result<CalendarEvent, ApiError>>;
    removeEvent: (eventId: string) => Promise<Result<void, ApiError>>;
}

export function useEvents(): UseEventsValue {
    const {clearSession} = useAuth();
    const [result, setResult] = useState<Result<ListEventsResponse, ApiError> | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const controllerRef = useRef<AbortController | null>(null);

    const reloadEvents = useCallback(async () => {
        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;

        setIsLoading(true);

        const res = await api.listEvents(
            {limit: EVENT_LIST_DEFAULT_LIMIT, offset: 0},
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

    async function createEvent(input: CreateEventInput): Promise<Result<CalendarEvent, ApiError>> {
        const res = await api.createEvent(input);
        if (res instanceof Err) {
            if (res.error.code === "unauthorized") clearSession();
            return res;
        }

        const created = res.value;
        setResult((prev): Result<ListEventsResponse, ApiError> | null => {
            if (!prev || prev instanceof Err) return prev;
            return Result.ok({
                ...prev.value,
                events: [...prev.value.events, created.event],
                total: prev.value.total + 1,
            });
        });
        return Result.ok(created.event);
    }

    const updateEvent = async (eventId: string, input: UpdateEventInput): Promise<Result<CalendarEvent, ApiError>> => {
            const res = await api.updateEvent(eventId, input);
            if (res instanceof Err) {
                if (res.error.code === "unauthorized") {
                    clearSession();
                }
                return res;
            }

            const updated = res.value;
            setResult((prev): Result<ListEventsResponse, ApiError> | null => {
                if (!prev || prev instanceof Err) return prev;
                return Result.ok({
                    ...prev.value,
                    events: prev.value.events.map((ev: CalendarEvent): CalendarEvent =>
                        ev.id === updated.event.id ? updated.event : ev,
                    ),
                });
            });
            return Result.ok(updated.event);
        };

    const removeEvent = useCallback(
        async (eventId: string): Promise<Result<void, ApiError>> => {
            const res = await api.deleteEvent(eventId);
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
        reloadEvents,
        createEvent,
        updateEvent,
        removeEvent,
    }
}