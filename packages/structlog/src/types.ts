import type { Logger } from './logger.ts';

export const LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;

export type Level = (typeof LEVELS)[number];

/** The logger sets `event`, `level` and `timestamp`, so callers can't. */
export type Fields = {
    [key: string]: unknown;
    event?: never;
    level?: never;
    timestamp?: never;
};

export type LogEvent = {
    [key: string]: unknown;
    event: string;
};

export type ProcessorContext = {
    logger: Logger;
    method: Level;
};

/** Returns the event to pass to the next processor, or `null` to drop it. */
export type Processor = (event: LogEvent, context: ProcessorContext) => LogEvent | null;

/** Turns the processed event into the text to write */
export type Renderer = (event: LogEvent, context: ProcessorContext) => string;
