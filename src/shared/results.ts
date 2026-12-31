export class Ok<T> {
    readonly ok = true as const;
    readonly value: T;

    constructor(value: T) {
        this.value = value;
    }
}

export class Err<E> {
    readonly ok = false as const;
    readonly error: E;

    constructor(error: E) {
        this.error = error;
    }
}

export type Result<T, E> = Ok<T> | Err<E>;

function err<E extends string>(error: E): Err<E>;
function err<E>(error: E): Err<E>;
function err<E>(error: E): Err<E> {
    return new Err<E>(error);
}

export const Result = {
    ok<T>(value: T): Ok<T> {
        return new Ok(value);
    },
    empty(): Ok<void> {
        return new Ok(undefined);
    },
    err,
} as const;