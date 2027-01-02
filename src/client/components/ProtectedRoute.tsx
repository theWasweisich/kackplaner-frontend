import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import type { ApiError } from "@/api/client";
import { useAuth } from "@/context/AuthContext";

interface ProtectedRouteProps {
    loadingFallback?: ReactNode;
    errorFallback?: (error: ApiError, retry: () => void) => ReactNode;
    loginPath?: string;
}

export function ProtectedRoute({
                                   loadingFallback = null,
                                   errorFallback,
                                   loginPath = "/login",
                               }: ProtectedRouteProps) {
    const auth = useAuth();
    const location = useLocation();

    const handleRetry = () => {
        void auth.refresh();
    };

    if (auth.status === "loading") {
        return <>{loadingFallback}</>;
    }

    if (auth.status === "error") {
        if (errorFallback) {
            return <>{errorFallback(auth.error, handleRetry)}</>;
        }

        return (
            <div role="alert">
                <p>{auth.error.message}</p>
                <button type="button" onClick={handleRetry}>
                    Retry
                </button>
            </div>
        );
    }

    if (auth.status === "unauthenticated") {
        return <Navigate to={loginPath} replace state={{ from: location }} />;
    }

    return <Outlet />;
}