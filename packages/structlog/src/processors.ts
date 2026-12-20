import type { LogEvent, ProcessorContext } from './types.ts';

export function addLogLevel(event: LogEvent, context: ProcessorContext): LogEvent {
    return { ...event, level: context.method };
}

/** Adds the current time as a `Date`, so each renderer can choose its own format. */
export function timeStamper(event: LogEvent): LogEvent {
    return { ...event, timestamp: new Date() };
}
