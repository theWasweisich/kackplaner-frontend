import type {Logger} from "winston";
import type {SessionData} from "../auth/sessionCookie.ts";

declare global {
    namespace Express {
        interface Request {
            requestId: string;
            logger: Logger;
            session?: SessionData;
        }
    }
}

export {};