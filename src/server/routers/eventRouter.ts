import { Router } from "express";
import { z } from "zod";
import { Err } from "../../shared/results.ts";
import { sendCoreApiError } from "../api/errors.ts";
import {
    createEvent,
    deleteEvent,
    getEventById,
    listEvents,
    toEventDTO,
    updateEvent,
} from "../api/events.ts";
import {
    idParamSchema,
    isoDateTimeSchema,
    parseInput,
} from "../http/validation.ts";
import {
    EVENT_LIST_DEFAULT_LIMIT,
    EVENT_LIST_MAX_LIMIT,
    EVENT_TITLE_MAX_LENGTH
} from "../../shared/events/validation.ts";
import { jsonBody } from "../middlewares/jsonBody.ts";
import { getSession, requireSession } from "../middlewares/requireSession.ts";

const titleSchema = z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(200, "Title is too long")
    .optional();

const listEventsQuerySchema = z
    .object({
        fromDate: isoDateTimeSchema.optional(),
        toDate: isoDateTimeSchema.optional(),
        limit: z.coerce
            .number()
            .int()
            .min(1)
            .max(EVENT_LIST_MAX_LIMIT)
            .default(EVENT_LIST_DEFAULT_LIMIT),
        offset: z.coerce.number().int().min(0).default(0),
    })
    .refine(
        (data) =>
            !data.fromDate ||
            !data.toDate ||
            Date.parse(data.toDate) >= Date.parse(data.fromDate),
        { message: "toDate must be on or after fromDate", path: ["toDate"] },
    );

const createEventSchema = z
    .object({
        title: titleSchema,
        start: isoDateTimeSchema,
        end: isoDateTimeSchema.nullable().optional(),
        microlax: z.boolean().default(false),
        allDay: z.boolean().default(false),
    })
    .refine(
        (data) => !data.end || Date.parse(data.end) >= Date.parse(data.start),
        { message: "end must be on or after start", path: ["end"] },
    );

const updateEventSchema = z
    .object({
        title: titleSchema.optional(),
        start: isoDateTimeSchema.optional(),
        end: isoDateTimeSchema.nullable().optional(),
        microlax: z.boolean().optional(),
        allDay: z.boolean().optional(),
    })
    .refine((data) => Object.values(data).some((value) => value !== undefined), {
        message: "At least one field must be provided",
    })
    .refine(
        (data) =>
            !data.start ||
            !data.end ||
            Date.parse(data.end) >= Date.parse(data.start),
        { message: "end must be on or after start", path: ["end"] },
    );

export const eventRouter = Router();

eventRouter.use(requireSession);

eventRouter.get("/", async (req, res) => {
    const session = getSession(req);
    const query = parseInput(listEventsQuerySchema, req.query, res);
    if (query instanceof Err) return;

    const result = await listEvents(
        { ...query.value, userId: session.userId },
        session.userId,
        req.requestId,
    );
    if (result instanceof Err) {
        sendCoreApiError(res, result.error);
        return;
    }

    res.json({
        events: result.value.events.map(toEventDTO),
        total: result.value.total,
        limit: result.value.limit,
        offset: result.value.offset,
    });
});

eventRouter.get("/:id", async (req, res) => {
    const session = getSession(req);
    const params = parseInput(idParamSchema, req.params, res);
    if (params instanceof Err) return;

    const result = await getEventById(
        params.value.id,
        session.userId,
        req.requestId,
    );
    if (result instanceof Err) {
        sendCoreApiError(res, result.error, { "not-found": "Event not found" });
        return;
    }

    if (result.value.event.userId !== session.userId) {
        res.status(404).json({ error: "Event not found" });
        return;
    }

    res.json({ event: toEventDTO(result.value.event) });
});

eventRouter.post("/", jsonBody, async (req, res) => {
    const session = getSession(req);
    const body = parseInput(createEventSchema, req.body, res);
    if (body instanceof Err) return;

    const result = await createEvent(
        { ...body.value, userId: session.userId },
        session.userId,
        req.requestId,
    );
    if (result instanceof Err) {
        sendCoreApiError(res, result.error);
        return;
    }

    req.logger.info("Event created", { eventId: result.value.event.id });
    res.status(201).json({ event: toEventDTO(result.value.event) });
});

eventRouter.patch("/:id", jsonBody, async (req, res) => {
    const session = getSession(req);
    const params = parseInput(idParamSchema, req.params, res);
    if (params instanceof Err) return;

    const body = parseInput(updateEventSchema, req.body, res);
    if (body instanceof Err) return;

    const existing = await getEventById(
        params.value.id,
        session.userId,
        req.requestId,
    );
    if (existing instanceof Err) {
        sendCoreApiError(res, existing.error, { "not-found": "Event not found" });
        return;
    }
    if (existing.value.event.userId !== session.userId) {
        res.status(404).json({ error: "Event not found" });
        return;
    }

    const result = await updateEvent(
        params.value.id,
        body.value,
        session.userId,
        req.requestId,
    );
    if (result instanceof Err) {
        sendCoreApiError(res, result.error, { "not-found": "Event not found" });
        return;
    }

    const fields = Object.entries(body.value)
        .filter(([, value]) => value !== undefined)
        .map(([key]) => key);

    req.logger.info("Event updated", {
        eventId: result.value.event.id,
        fields,
    });
    res.json({ event: toEventDTO(result.value.event) });
});

eventRouter.delete("/:id", async (req, res) => {
    const session = getSession(req);
    const params = parseInput(idParamSchema, req.params, res);
    if (params instanceof Err) return;

    const existing = await getEventById(
        params.value.id,
        session.userId,
        req.requestId,
    );
    if (existing instanceof Err) {
        sendCoreApiError(res, existing.error, { "not-found": "Event not found" });
        return;
    }
    if (existing.value.event.userId !== session.userId) {
        res.status(404).json({ error: "Event not found" });
        return;
    }

    const result = await deleteEvent(
        params.value.id,
        session.userId,
        req.requestId,
    );
    if (result instanceof Err) {
        sendCoreApiError(res, result.error, { "not-found": "Event not found" });
        return;
    }

    req.logger.info("Event deleted", { eventId: params.value.id });
    res.status(204).send();
});