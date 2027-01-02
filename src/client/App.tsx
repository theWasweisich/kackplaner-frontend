import {BrowserRouter, Navigate, Outlet, Route, Routes, useLocation} from "react-router";
import {AppLayout} from "@/components/AppLayout.tsx";
import LoginPage from "@/pages/login/LoginPage.tsx";
import {isRecord} from "@/api/client.ts";
import {AuthProvider, useAuth} from "@/context/AuthContext.tsx";
import {ProtectedRoute} from "@/components/ProtectedRoute.tsx";
import EventsPage from "@/pages/events/EventsPage.tsx";
import {ConfirmProvider} from "@/context/ConfirmContext.tsx";

function getReturnPath(state: unknown, fallback = "/events"): string {
    if (!isRecord(state) || !isRecord(state.from)) return fallback;

    const {pathname, search, hash} = state.from;
    if (
        typeof pathname !== "string" ||
        !pathname.startsWith("/") ||
        pathname.startsWith("//") ||
        pathname.startsWith("/\\") ||
        pathname === "/login" ||
        pathname.startsWith("/login/")
    ) {
        return fallback;
    }

    const safeSearch = typeof search === "string" ? search : "";
    const safeHash = typeof hash === "string" ? hash : "";
    return `${pathname}${safeSearch}${safeHash}`;
}

function RedirectIfAuthenticated() {
    const auth = useAuth();
    const location = useLocation();

    if (auth.status === "loading") {
        return null;
    }

    if (auth.status === "authenticated") {
        return <Navigate to={getReturnPath(location.state)} replace/>;
    }

    return <Outlet/>;
}

export function App() {
    return (
        <BrowserRouter>
            <ConfirmProvider>
                <AuthProvider>
                    <Routes>
                        <Route element={<AppLayout/>}>
                            <Route element={<RedirectIfAuthenticated/>}>
                                <Route path="/login" element={<LoginPage/>}/>
                            </Route>

                            <Route element={<ProtectedRoute/>}>
                                <Route path="/" element={<Navigate to="/events" replace/>}/>

                                <Route path="/events" element={<EventsPage/>}/>
                            </Route>

                            <Route path="*" element={<Navigate to="/events" replace/>}/>
                        </Route>
                    </Routes>
                </AuthProvider>
            </ConfirmProvider>
        </BrowserRouter>
    )
}