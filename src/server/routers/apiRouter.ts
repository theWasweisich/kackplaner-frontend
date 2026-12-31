import { Router } from "express";
import {authRouter} from "./authRouter.ts";
import {eventRouter} from "./eventRouter.ts";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/events", eventRouter);