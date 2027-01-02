import styles from "./LoginPage.module.css";
import {useAuth} from "@/context/AuthContext.tsx";
import {type SyntheticEvent, useRef, useState} from "react";
import {Err} from "@shared/results.ts";

export default function LoginPage() {
    const auth = useAuth();
    const passwordInputRef = useRef<HTMLInputElement>(null);

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (event: SyntheticEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (isSubmitting) return;

        const trimmedUsername = username.trim();
        if (!trimmedUsername) return setError("Username is required.");
        if (!password) return setError("Password is required");

        setIsSubmitting(true);
        setError(null);

        const res = await auth.login({
            username: trimmedUsername,
            password
        });

        if (res instanceof Err) {
            setIsSubmitting(false);

            const firstIssue = res.error.issues?.[0];
            if (res.error.code === "bad-request" && firstIssue) {
                setError(firstIssue.message);
            } else {
                setError(res.error.message);
            }

            if (res.error.code === "unauthorized") {
                setPassword("");
                passwordInputRef.current?.focus();
            }
        }
    }

    return (
        <div className={styles.centerer}>
            <form
                className={styles.loginForm}
                onSubmit={(event) => {
                    void handleSubmit(event);
                }}
            >
                <h1>Login</h1>

                {error && (<p role="alert" className={styles.error}>{error}</p>)}

                <div className={styles.formControls}>
                    <label>
                        Username:
                        <input
                            type="text"
                            autoComplete="username"
                            value={username}
                            onChange={event => {
                                setUsername(event.target.value);
                                if (error) setError(null);
                            }}
                            readOnly={isSubmitting}
                            required
                            placeholder="Your username"
                        />
                    </label>

                    <label>
                        Password:
                        <input
                            ref={passwordInputRef}
                            name="password"
                            type="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={event => {
                                setPassword(event.target.value);
                                if (error) setError(null);
                            }}
                            readOnly={isSubmitting}
                            placeholder="Your Password"
                            required
                        />
                    </label>

                    <button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? "Logging in..." : "Login"}
                    </button>
                </div>
            </form>
        </div>
    )
}