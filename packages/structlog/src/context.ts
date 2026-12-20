import { AsyncLocalStorage } from 'node:async_hooks';

import type { Fields, LogEvent } from './types.ts';

const contextStorage = new AsyncLocalStorage<Fields>();

/** Adds the fields to every event logged by the callback. */
export function withContext<T>(fields: Fields, callback: () => T): T {
    return contextStorage.run({ ...contextStorage.getStore(), ...fields }, callback);
}

export function bindContext(fields: Fields): void {
    const context = contextStorage.getStore();

    if (!context) {
        throw new Error('bindContext() must be called inside a withContext() callback');
    }

    Object.assign(context, fields);
}

export function mergeContext(event: LogEvent): LogEvent {
    return { ...contextStorage.getStore(), ...event };
}
