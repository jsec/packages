import type { Level, Processor, Renderer } from './types.ts';

import { consoleRenderer } from './console-renderer.ts';
import { mergeContext } from './context.ts';
import { jsonRenderer } from './json-renderer.ts';
import { addLogLevel, timeStamper } from './processors.ts';
import { isLevel, LEVELS } from './types.ts';

export type Configuration = {
    level: Level;
    processors: Processor[];
    renderer: Renderer;
    write: (line: string) => unknown;
};

const logLevel = process.env.LOG_LEVEL?.toLowerCase();
const isLogLevelSet = logLevel !== undefined && logLevel !== '';

let configuration: Configuration = {
    level: checkLevel(isLogLevelSet ? logLevel : 'trace'),
    processors: [mergeContext, addLogLevel, timeStamper],
    renderer: process.stdout.isTTY ? consoleRenderer() : jsonRenderer(),
    write: line => process.stdout.write(line),
};

export function getConfiguration(): Configuration {
    return configuration;
}

/** Changes the given options for every logger. */
export function configure(options: Partial<Configuration>): void {
    configuration = {
        level: checkLevel(options.level ?? configuration.level),
        processors: options.processors ?? configuration.processors,
        renderer: options.renderer ?? configuration.renderer,
        write: options.write ?? configuration.write,
    };
}

function checkLevel(name: string): Level {
    if (!isLevel(name)) {
        throw new Error(`Unknown log level "${name}". Use one of: ${LEVELS.join(', ')}`);
    }

    return name;
}
