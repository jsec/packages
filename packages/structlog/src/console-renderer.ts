import { inspect, styleText } from 'node:util';

import type { Level, LogEvent, Renderer } from './types.ts';

type Style = Parameters<typeof styleText>[0];
type Paint = (style: Style, text: string) => string;

export type ConsoleRendererOptions = {
    colors?: boolean;
    padEventTo?: number;
    sortKeys?: boolean;
};

const DEFAULT_EVENT_WIDTH = 30;
const LEVEL_WIDTH = 5;
const ERROR_INDENT = '  ';
const NEEDS_QUOTES = /[\s='"\p{Cc}]/u;
const STACK_FRAME = /^\s+at /;
const LIBRARY_FRAME = /node_modules|\(node:|at (?:async )?node:/;

/** Error properties that are printed in the stack or as nested errors. */
const STANDARD_ERROR_KEYS = new Set(['name', 'message', 'stack', 'cause']);

const LEVEL_STYLES = {
    debug: 'green',
    error: 'red',
    fatal: 'red',
    info: 'green',
    trace: 'green',
    warn: 'yellow',
} satisfies Record<Level, Style>;

function isLevel(value: unknown): value is Level {
    return typeof value === 'string' && Object.hasOwn(LEVEL_STYLES, value);
}

function formatValue(value: unknown, depth: number | null = null): string {
    if (typeof value === 'string' && !NEEDS_QUOTES.test(value)) {
        return value;
    }

    return inspect(value, {
        breakLength: Infinity,
        compact: true,
        depth,
    });
}

function formatTimestamp(timestamp: unknown, localTime: Intl.DateTimeFormat): string {
    return timestamp instanceof Date ? localTime.format(timestamp) : formatValue(timestamp);
}

function formatLevel(level: unknown, paint: Paint): string {
    const text = formatValue(level).padEnd(LEVEL_WIDTH);

    if (!isLevel(level)) {
        return `[${text}]`;
    }

    return `[${paint([LEVEL_STYLES[level], 'bold'], text)}]`;
}

function formatStackLine(line: string, paint: Paint): string {
    if (!STACK_FRAME.test(line)) {
        return paint('red', line);
    }

    return LIBRARY_FRAME.test(line) ? paint('gray', line) : line;
}

function formatField(key: string, valueText: string, paint: Paint): string {
    return `${paint('cyan', key)}=${paint('magenta', valueText)}`;
}

function formatErrorProperties(error: Error, paint: Paint): string[] {
    const customProperties = Object.entries(error).filter(([key, value]) => {
        const isErrorList = key === 'errors' && Array.isArray(value);

        return !isErrorList && !STANDARD_ERROR_KEYS.has(key);
    });

    // Some errors contain whole request and response objects, so only print one level of them.
    return customProperties.map(([key, value]) => formatField(key, formatValue(value, 0), paint));
}

function getNestedErrors(error: Error): [string, unknown][] {
    const nestedErrors: [string, unknown][] = [];

    if (error.cause !== undefined) {
        nestedErrors.push(['cause', error.cause]);
    }

    if ('errors' in error && Array.isArray(error.errors)) {
        for (const [index, nestedError] of error.errors.entries()) {
            nestedErrors.push([`error ${index + 1}`, nestedError]);
        }
    }

    return nestedErrors;
}

function formatError(error: unknown, paint: Paint, parents: unknown[] = []): string {
    if (parents.includes(error)) {
        return paint('red', '[Circular]');
    }

    if (!Error.isError(error)) {
        return paint('red', formatValue(error));
    }

    const stack = error.stack ?? String(error);
    const lines = stack.split('\n').map(line => formatStackLine(line, paint));

    const properties = formatErrorProperties(error, paint);

    if (properties.length > 0) {
        lines.push(ERROR_INDENT + properties.join(' '));
    }

    for (const [label, nestedError] of getNestedErrors(error)) {
        const nestedText = `[${label}]: ${formatError(nestedError, paint, [...parents, error])}`;
        const indentedLines = nestedText.split('\n').map(line => ERROR_INDENT + line);

        lines.push(...indentedLines);
    }

    return lines.join('\n');
}

/** Creates a renderer that uses the same line layout and colors as Python's structlog. */
export function consoleRenderer(options: ConsoleRendererOptions = {}): Renderer {
    const eventWidth = options.padEventTo ?? DEFAULT_EVENT_WIDTH;
    const sortKeys = options.sortKeys ?? true;

    // Swedish dates use the YYYY-MM-DD HH:MM:SS format.
    const localTime = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'medium' });

    function paint(style: Style, text: string) {
        if (options.colors === false) {
            return text;
        }

        // With validateStream on, styleText checks the terminal, NO_COLOR and FORCE_COLOR.
        return styleText(style, text, { validateStream: options.colors === undefined });
    }

    return (logEvent: LogEvent) => {
        const { event, level, logger, timestamp, ...fields } = logEvent;
        const keys = sortKeys ? Object.keys(fields).toSorted() : Object.keys(fields);
        const parts: string[] = [];
        const errorTexts: string[] = [];

        if (timestamp !== undefined) {
            parts.push(paint('dim', formatTimestamp(timestamp, localTime)));
        }

        if (level !== undefined) {
            parts.push(formatLevel(level, paint));
        }

        parts.push(paint('bold', event.padEnd(eventWidth)));

        if (logger !== undefined) {
            parts.push(`[${paint(['blue', 'bold'], formatValue(logger))}]`);
        }

        for (const key of keys) {
            const value = fields[key];

            if (Error.isError(value)) {
                const label = key === 'err' ? '' : `[${key}]: `;
                errorTexts.push(label + formatError(value, paint));

                continue;
            }

            parts.push(formatField(key, formatValue(value), paint));
        }

        const line = parts.join(' ').trimEnd();

        return [line, ...errorTexts].join('\n');
    };
}
