import { AsyncLocalStorage } from 'node:async_hooks';

import type { Fields, Level, LogEvent } from './types.ts';

import { getConfiguration } from './configuration.ts';
import { mergeContext } from './context.ts';
import { addLogLevel } from './processors.ts';
import { LEVELS } from './types.ts';

export const captureStorage = new AsyncLocalStorage<LogEvent[]>();

export class Logger {
    readonly #fields: Fields;

    constructor(fields: Fields) {
        this.#fields = { ...fields };
    }

    bind(fields: Fields): Logger {
        return new Logger({ ...this.#fields, ...fields });
    }

    unbind(...keys: string[]): Logger {
        const remainingFields = Object.entries(this.#fields).filter(([key]) => !keys.includes(key));

        return new Logger(Object.fromEntries(remainingFields));
    }

    // oxlint-disable-next-line class-methods-use-this -- Called on a logger, like bind() and unbind().
    new(fields: Fields = {}): Logger {
        return new Logger(fields);
    }

    trace(event: string, fields?: Fields): void {
        this.#log('trace', event, fields);
    }

    debug(event: string, fields?: Fields): void {
        this.#log('debug', event, fields);
    }

    info(event: string, fields?: Fields): void {
        this.#log('info', event, fields);
    }

    warn(event: string, fields?: Fields): void {
        this.#log('warn', event, fields);
    }

    error(event: string, fields?: Fields): void {
        this.#log('error', event, fields);
    }

    fatal(event: string, fields?: Fields): void {
        this.#log('fatal', event, fields);
    }

    #log(method: Level, message: string, fields?: Fields): void {
        const configuration = getConfiguration();

        if (LEVELS.indexOf(method) < LEVELS.indexOf(configuration.level)) {
            return;
        }

        const context = { logger: this, method };
        const capturedEvents = captureStorage.getStore();
        let event: LogEvent = { ...this.#fields, ...fields, event: message };

        if (capturedEvents) {
            capturedEvents.push(addLogLevel(mergeContext(event), context));

            return;
        }

        for (const processor of configuration.processors) {
            const processedEvent = processor(event, context);

            if (processedEvent === null) {
                return;
            }

            event = processedEvent;
        }

        configuration.write(`${configuration.renderer(event, context)}\n`);
    }
}

export function getLogger(fields: Fields = {}): Logger {
    return new Logger(fields);
}
