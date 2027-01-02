import type {SessionDTO} from "@shared/dataTransferObjects.ts";
import {Err, Result} from "@shared/results.ts";
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import {
    getCurrentUser,
    login as apiLogin,
    logout as apiLogout,
    type LoginInput,
} from "@/api/auth.ts";
import type {ApiError} from "@/api/client.ts";

export class AuthStatusLoading {
    readonly status = "loading" as const;
    readonly user: null = null;
    readonly error: null = null;

    constructor() {}
}

export class AuthStatusAuthenticated {
    readonly status = "authenticated" as const;
    readonly user: SessionDTO;
    readonly error: null = null;

    constructor(user: SessionDTO) {
        this.user = user;
    }
}

export class AuthStatusUnauthenticated {
    readonly status = "unauthenticated" as const;
    readonly user: null = null;
    readonly error: null = null;

    constructor() {}
}

export class AuthStatusError {
    readonly status = "error" as const;
    readonly user: null = null;
    readonly error: ApiError;

    constructor(error: ApiError) {
        this.error = error;
    }
}

type AuthState =
    | AuthStatusLoading
    | AuthStatusAuthenticated
    | AuthStatusUnauthenticated
    | AuthStatusError;

interface AuthActions {
    login: (input: LoginInput) => Promise<Result<SessionDTO, ApiError>>;
    logout: () => Promise<Result<void, ApiError>>;
    refresh: (options?: { silent?: boolean }) => Promise<void>;
    clearSession: () => void;
    hasPermission: (permission: string) => boolean;
}

export type AuthContextValue = AuthState & AuthActions;

const LOADING_STATE: AuthStatusLoading = new AuthStatusLoading();
const UNAUTHENTICATED_STATE: AuthStatusUnauthenticated = new AuthStatusUnauthenticated();

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<AuthState>(LOADING_STATE);
    const requestSeqRef = useRef(0);
    const activeControllerRef = useRef<AbortController | null>(null);

    const cancelPendingRefresh = useCallback(() => {
        requestSeqRef.current += 1;
        activeControllerRef.current?.abort();
        activeControllerRef.current = null;
    }, []);

    const refresh = useCallback(async (options?: { silent?: boolean }) => {
        const seq = ++requestSeqRef.current;
        activeControllerRef.current?.abort();

        const controller = new AbortController();
        activeControllerRef.current = controller;

        if (!options?.silent) {
            setState((prev) => (prev.status === "loading" ? prev : LOADING_STATE));
        }

        const res = await getCurrentUser(controller.signal);

        if (activeControllerRef.current === controller) {
            activeControllerRef.current = null;
        }
        if (seq !== requestSeqRef.current || controller.signal.aborted) {
            return;
        }

        if (!res.ok) {
            if (res.error.code === "aborted") {
                return;
            }
            if (res.error.code === "unauthorized") {
                setState(UNAUTHENTICATED_STATE);
                return;
            }
            setState(new AuthStatusError(res.error));
            return;
        }
        setState(new AuthStatusAuthenticated(res.value.user));
    }, []);

    useEffect(() => {
        void refresh();
        return cancelPendingRefresh;
    }, [refresh, cancelPendingRefresh]);

    const login = useCallback(
        async (input: LoginInput): Promise<Result<SessionDTO, ApiError>> => {
            const res = await apiLogin(input);
            if (res instanceof Err) {
                return res;
            }

            cancelPendingRefresh();
            setState({ status: "authenticated", user: res.value.user, error: null });
            return Result.ok(res.value.user);
        },
        [cancelPendingRefresh],
    );

    const logout = useCallback(async (): Promise<Result<void, ApiError>> => {
        const res = await apiLogout();
        if (res instanceof Err) {
            return res;
        }

        cancelPendingRefresh();
        setState(UNAUTHENTICATED_STATE);
        return res;
    }, [cancelPendingRefresh]);

    const clearSession = useCallback(() => {
        cancelPendingRefresh();
        setState(UNAUTHENTICATED_STATE);
    }, [cancelPendingRefresh]);

    const permissions =
        state.status === "authenticated" ? state.user.permissions : undefined;

    const hasPermission = useCallback(
        (permission: string) => permissions?.includes(permission) ?? false,
        [permissions],
    );

    const actions = useMemo<AuthActions>(
        () => ({ login, logout, refresh, clearSession, hasPermission }),
        [login, logout, refresh, clearSession, hasPermission],
    );

    const value = useMemo<AuthContextValue>(() => {
        switch (state.status) {
            case "loading":
                return { status: "loading", user: null, error: null, ...actions };
            case "authenticated":
                return {
                    status: "authenticated",
                    user: state.user,
                    error: null,
                    ...actions,
                };
            case "unauthenticated":
                return {
                    status: "unauthenticated",
                    user: null,
                    error: null,
                    ...actions,
                };
            case "error":
                return {
                    status: "error",
                    user: null,
                    error: state.error,
                    ...actions,
                };
        }
    }, [state, actions]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}