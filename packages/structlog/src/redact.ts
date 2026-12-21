import type { Processor } from './types.ts';

const REDACTED = '[REDACTED]';

type Copies = Map<object, unknown>;

/** Includes plain objects from another JavaScript context. */
function isPlainObject(value: object): value is Record<string, unknown> {
    const prototype = Reflect.getPrototypeOf(value);

    return prototype === null || Reflect.getPrototypeOf(prototype) === null;
}

/**
 * Replaces the value of every field with one of these names, ignoring case, with `'[REDACTED]'`.
 * Checks plain objects, arrays and errors at any depth, and returns copies of them.
 */
export function redact(names: string[]): Processor {
    const hiddenNames = new Set(names.map(name => name.toLowerCase()));

    function redactField(key: string, value: unknown, copies: Copies): unknown {
        return hiddenNames.has(key.toLowerCase()) ? REDACTED : redactValue(value, copies);
    }

    function redactObject(
        object: Record<string, unknown>,
        copies: Copies,
    ): Record<string, unknown> {
        const copy: Record<string, unknown> = {};
        copies.set(object, copy);

        for (const key of Object.keys(object)) {
            copy[key] = redactField(key, object[key], copies);
        }

        return copy;
    }

    function redactError(error: Error, copies: Copies): Error {
        // The copy must pass `Error.isError()`, which only passes objects made by an error constructor.
        const copy = new Error(error.message);
        Reflect.setPrototypeOf(copy, Reflect.getPrototypeOf(error));
        copies.set(error, copy);

        for (const key of Object.getOwnPropertyNames(copy)) {
            Reflect.deleteProperty(copy, key);
        }

        for (const key of Object.getOwnPropertyNames(error)) {
            const value: unknown = Reflect.get(error, key);
            const isMessageOrStack = key === 'message' || key === 'stack';

            Object.defineProperty(copy, key, {
                configurable: true,
                enumerable: Object.getOwnPropertyDescriptor(error, key)?.enumerable,
                value: isMessageOrStack ? value : redactField(key, value, copies),
                writable: true,
            });
        }

        return copy;
    }

    function redactValue(value: unknown, copies: Copies): unknown {
        if (typeof value !== 'object' || value === null) {
            return value;
        }

        if (copies.has(value)) {
            return copies.get(value);
        }

        if (Error.isError(value)) {
            return redactError(value, copies);
        }

        if (Array.isArray(value)) {
            const copy: unknown[] = [];
            copies.set(value, copy);

            for (const item of value) {
                copy.push(redactValue(item, copies));
            }

            return copy;
        }

        if (!isPlainObject(value)) {
            return value;
        }

        return redactObject(value, copies);
    }

    return event => {
        const fields = redactObject(event, new Map());

        return { ...fields, event: event.event };
    };
}
