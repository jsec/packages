import type { LogEvent, Renderer } from './types.ts';

export type JsonRendererOptions = {
    eventKey?: string;
};

type Ancestor = {
    original: object;
    written: object;
};

function serializeError(error: Error) {
    // oxlint-disable-next-line sort-keys -- The name and message are easier to find at the start.
    const standardProperties = {
        name: error.name,
        message: error.message,
        stack: error.stack,
        cause: error.cause,
        errors: 'errors' in error ? error.errors : undefined,
    };

    return Object.assign(standardProperties, error);
}

/** Creates a renderer that writes each event as one line of JSON. */
export function jsonRenderer(options: JsonRendererOptions = {}): Renderer {
    const eventKey = options.eventKey ?? 'event';

    if (eventKey === 'event') {
        return toJson;
    }

    return (logEvent: LogEvent) => {
        const { event, ...fields } = logEvent;

        return toJson({ ...fields, [eventKey]: event });
    };
}

function toJson(event: object): string {
    const ancestors: Ancestor[] = [];

    return JSON.stringify(event, function replace(this: object, _key, value: unknown) {
        if (typeof value === 'bigint') {
            return value.toString();
        }

        if (typeof value !== 'object' || value === null) {
            return value;
        }

        const parentIndex = ancestors.findIndex(ancestor => ancestor.written === this);
        ancestors.splice(parentIndex + 1);

        if (ancestors.some(ancestor => ancestor.original === value)) {
            return '[Circular]';
        }

        const written = Error.isError(value) ? serializeError(value) : value;
        ancestors.push({ original: value, written });

        return written;
    });
}
