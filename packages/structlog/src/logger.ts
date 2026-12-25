import { AsyncLocalStorage } from 'node:async_hooks';

import type { Fields, Level, LogEvent, Processor } from './types.ts';

import { getConfiguration } from './configuration.ts';
import { LEVELS } from './types.ts';

export const processorStorage = new AsyncLocalStorage<Processor[]>();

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

    // oxlint-disable-next-line class-methods-use-this -- Called on a logger, like info() and warn().
    isEnabled(level: Level): boolean {
        return LEVELS.indexOf(level) >= LEVELS.indexOf(getConfiguration().level);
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
        if (!this.isEnabled(method)) {
            return;
        }

        const configuration = getConfiguration();
        const context = { logger: this, method };
        const processors = processorStorage.getStore() ?? configuration.processors;
        let event: LogEvent = { ...this.#fields, ...fields, event: message };

        for (const processor of processors) {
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
