const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

interface Entry {
    count: number;
    resetAt: number;
}

const attempts = new Map<string, Entry>();

function prune(now: number): void {
    if (attempts.size < 500) return;
    for (const [key, entry] of attempts) {
        if (entry.resetAt <= now) {
            attempts.delete(key);
        }
    }
}

export function isRateLimited(key: string): boolean {
    const now = Date.now();
    prune(now);

    const existing = attempts.get(key);
    if (!existing || existing.resetAt <= now) return false;
    return existing.count >= MAX_ATTEMPTS;
}

export function recordFailedAttempt(key: string): void {
    const now = Date.now();
    prune(now);

    const existing = attempts.get(key);
    if (!existing || existing.resetAt <= now) {
        attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
        return;
    }
    existing.count += 1;
}

export function clearAttempts(key: string): void {
    attempts.delete(key);
}