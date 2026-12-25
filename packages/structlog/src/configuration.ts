import type { Level, Processor, Renderer } from './types.ts';

import { consoleRenderer } from './console-renderer.ts';
import { mergeContext } from './context.ts';
import { jsonRenderer } from './json-renderer.ts';
import { addLogLevel, timeStamper } from './processors.ts';
import { LEVELS } from './types.ts';

export type Configuration = {
    level: Level;
    processors: Processor[];
    renderer: Renderer;
    write: (line: string) => unknown;
};

let configuration: Configuration = {
    level: 'trace',
    processors: [mergeContext, addLogLevel, timeStamper],
    renderer: process.stdout.isTTY ? consoleRenderer() : jsonRenderer(),
    write: line => process.stdout.write(line),
};

export function getConfiguration(): Configuration {
    return configuration;
}

/** Changes the given options for every logger. */
export function configure(options: Partial<Configuration>): void {
    const level = options.level ?? configuration.level;

    if (!LEVELS.includes(level)) {
        throw new Error(`Unknown log level "${level}". Use one of: ${LEVELS.join(', ')}`);
    }

    configuration = {
        level,
        processors: options.processors ?? configuration.processors,
        renderer: options.renderer ?? configuration.renderer,
        write: options.write ?? configuration.write,
    };
}
