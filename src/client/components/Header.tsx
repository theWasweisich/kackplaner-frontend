import { Err } from "@shared/results";
import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useAuth } from "@/context/AuthContext";
import styles from "./Header.module.css";

interface NavItem {
    to: string;
    label: string;
    permissions?: string[];
}

const NAV_ITEMS: NavItem[] = [
    { to: "/events", label: "Events" },
    // { to: "/account", label: "Account" },
    // { to: "/admin", label: "Admin", permission: "users:read" },
];

export function Header() {
    const auth = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [logoutError, setLogoutError] = useState<string | null>(null);

    const visibleNavItems =
        auth.status === "authenticated"
            ? NAV_ITEMS.filter(
                (item) => !item.permissions || item.permissions.map(auth.hasPermission),
            )
            : [];

    const handleLogout = async () => {
        setIsLoggingOut(true);
        setLogoutError(null);

        const res = await auth.logout();
        setIsLoggingOut(false);

        if (res instanceof Err) {
            setLogoutError(res.error.message);
            return;
        }

        void navigate("/login", { replace: true });
    };

    const showSignIn =
        auth.status === "unauthenticated" && location.pathname !== "/login";

    return (
        <header className={styles.header}>
            <div className={styles.inner}>
                <div className={styles.left}>
                    <Link
                        to={auth.status === "authenticated" ? "/events" : "/login"}
                        className={styles.brand}
                    >
                        Kackplaner
                    </Link>

                    {visibleNavItems.length > 0 && (
                        <nav aria-label="Primary" className={styles.nav}>
                            {visibleNavItems.map((item) => (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    className={({ isActive }) =>
                                        isActive
                                            ? `${styles.navLink} ${styles.navLinkActive}`
                                            : styles.navLink
                                    }
                                >
                                    {item.label}
                                </NavLink>
                            ))}
                        </nav>
                    )}
                </div>

                <div className={styles.right}>
                    {auth.status === "loading" && (
                        <span className={styles.userSkeleton} aria-hidden="true" />
                    )}

                    {auth.status === "authenticated" && (
                        <>
							<span className={styles.userLabel}>
								{auth.user.displayName || auth.user.username}
							</span>
                            <button
                                type="button"
                                disabled={isLoggingOut}
                                onClick={() => {
                                    void handleLogout();
                                }}
                                className={styles.actionButton}
                            >
                                {isLoggingOut ? "Logging out..." : "Log out"}
                            </button>
                        </>
                    )}

                    {showSignIn && (
                        <Link to="/login" className={styles.actionLink}>
                            Sign in
                        </Link>
                    )}
                </div>
            </div>

            {logoutError && (
                <p role="alert" className={styles.errorBar}>
                    {logoutError}
                </p>
            )}
        </header>
    );
}