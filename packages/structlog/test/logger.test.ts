import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { beforeEach, describe, it } from 'node:test';

import type { LogEvent } from '../src/index.ts';

import {
    addLogLevel,
    bindContext,
    configure,
    getLogger,
    mergeContext,
    withContext,
} from '../src/index.ts';

async function authenticate() {
    await Promise.resolve();
    bindContext({ userId: 1 });
}

function dropHealthChecks(event: LogEvent) {
    return event.path === '/health' ? null : event;
}

function runScript(script: string, env: NodeJS.ProcessEnv = {}) {
    return execFileSync(process.execPath, ['--input-type=module', '--eval', script], {
        cwd: import.meta.dirname,
        encoding: 'utf8',
        env: { ...process.env, ...env },
        stdio: 'pipe',
    });
}

describe('logger', () => {
    let events: LogEvent[];
    let lines: string[];

    beforeEach(() => {
        events = [];
        lines = [];

        configure({
            level: 'trace',
            processors: [mergeContext, addLogLevel],
            renderer: event => {
                events.push(event);

                return event.event;
            },
            write: line => lines.push(line),
        });
    });

    describe('bound fields', () => {
        it('should add bound fields to a new logger only', () => {
            const logger = getLogger({ service: 'api' });

            logger.bind({ userId: 1 }).info('bound');
            logger.info('original');

            assert.deepStrictEqual(events, [
                {
                    event: 'bound',
                    level: 'info',
                    service: 'api',
                    userId: 1,
                },
                {
                    event: 'original',
                    level: 'info',
                    service: 'api',
                },
            ]);
        });

        it('should keep its fields when the caller changes the original object', () => {
            const fields = { userId: 1 };
            const logger = getLogger(fields);
            const replacedLogger = logger.new(fields);

            fields.userId = 2;
            logger.info('created');
            replacedLogger.info('replaced');

            assert.deepStrictEqual(events, [
                {
                    event: 'created',
                    level: 'info',
                    userId: 1,
                },
                {
                    event: 'replaced',
                    level: 'info',
                    userId: 1,
                },
            ]);
        });

        it('should remove fields with unbind', () => {
            getLogger({ service: 'api', userId: 1 }).unbind('userId', 'missing').info('unbound');

            assert.deepStrictEqual(events, [
                {
                    event: 'unbound',
                    level: 'info',
                    service: 'api',
                },
            ]);
        });

        it('should replace all fields with new', () => {
            getLogger({ service: 'api' }).new({ userId: 1 }).info('replaced');

            assert.deepStrictEqual(events, [
                {
                    event: 'replaced',
                    level: 'info',
                    userId: 1,
                },
            ]);
        });

        it('should prefer fields from the log call', () => {
            getLogger({ userId: 1 }).info('called', { userId: 2 });

            assert.deepStrictEqual(events, [
                {
                    event: 'called',
                    level: 'info',
                    userId: 2,
                },
            ]);
        });

        it('should reject reserved field names at compile time and keep the event text', () => {
            // @ts-expect-error -- `event` is reserved.
            getLogger().info('kept', { event: 'replaced' });

            assert.deepStrictEqual(events, [{ event: 'kept', level: 'info' }]);
        });
    });

    describe('levels', () => {
        it('should log each level with its own name', () => {
            const logger = getLogger();

            logger.trace('a');
            logger.debug('b');
            logger.info('c');
            logger.warn('d');
            logger.error('e');
            logger.fatal('f');

            assert.deepStrictEqual(
                events.map(event => event.level),
                ['trace', 'debug', 'info', 'warn', 'error', 'fatal'],
            );
        });

        it('should skip events below the minimum level for existing loggers', () => {
            const logger = getLogger();
            configure({ level: 'warn' });

            logger.info('skipped');
            logger.warn('logged');

            assert.deepStrictEqual(lines, ['logged\n']);
        });

        it('should report which levels are enabled', () => {
            const logger = getLogger();
            configure({ level: 'warn' });

            assert.strictEqual(logger.isEnabled('info'), false);
            assert.strictEqual(logger.isEnabled('warn'), true);
            assert.strictEqual(logger.isEnabled('error'), true);
        });

        it('should reject an unknown level', () => {
            // @ts-expect-error -- `verbose` is not a level.
            assert.throws(() => configure({ level: 'verbose' }), /Unknown log level "verbose"/);
        });
    });

    describe('processors', () => {
        it('should pass each result to the next processor', () => {
            configure({
                processors: [
                    event => ({ ...event, count: 1 }),
                    event => ({ ...event, count: Number(event.count) + 1 }),
                ],
            });

            getLogger().info('counted');

            assert.deepStrictEqual(events, [{ count: 2, event: 'counted' }]);
        });

        it('should drop the event when a processor returns null', () => {
            configure({ processors: [dropHealthChecks] });

            getLogger().info('request', { path: '/health' });
            getLogger().info('request', { path: '/users' });

            assert.deepStrictEqual(events, [{ event: 'request', path: '/users' }]);
        });

        it('should pass processor errors to the caller', () => {
            configure({
                processors: [
                    () => {
                        throw new Error('broken processor');
                    },
                ],
            });

            assert.throws(() => getLogger().info('failed'), { message: 'broken processor' });
        });
    });

    describe('default configuration', () => {
        it('should write JSON when stdout is not a terminal', () => {
            const script =
                "import { getLogger } from '@jarsec/structlog'; getLogger().info('started', { port: 3000 })";
            const stdout = runScript(script);

            assert.partialDeepStrictEqual(JSON.parse(stdout), {
                event: 'started',
                level: 'info',
                port: 3000,
            });
        });

        it('should use the level from LOG_LEVEL, ignoring case', () => {
            const script =
                "import { getLogger } from '@jarsec/structlog'; getLogger().info('started'); getLogger().warn('slow')";
            const stdout = runScript(script, { LOG_LEVEL: 'WARN' });

            assert.partialDeepStrictEqual(JSON.parse(stdout), { event: 'slow', level: 'warn' });
        });

        it('should use trace when LOG_LEVEL is empty', () => {
            const script =
                "import { getLogger } from '@jarsec/structlog'; getLogger().trace('started')";
            const stdout = runScript(script, { LOG_LEVEL: '' });

            assert.partialDeepStrictEqual(JSON.parse(stdout), { event: 'started', level: 'trace' });
        });

        it('should throw on import when LOG_LEVEL is unknown', () => {
            const script = "import '@jarsec/structlog'";

            assert.throws(
                () => runScript(script, { LOG_LEVEL: 'loud' }),
                /Unknown log level "loud"/,
            );
        });
    });

    describe('async context', () => {
        it('should include a field bound after an await in a called function', async () => {
            await withContext({ requestId: 'abc' }, async () => {
                await authenticate();
                getLogger().info('authenticated');
            });

            assert.deepStrictEqual(events, [
                {
                    event: 'authenticated',
                    level: 'info',
                    requestId: 'abc',
                    userId: 1,
                },
            ]);
        });

        it('should keep concurrent contexts separate', async () => {
            await Promise.all(
                ['a', 'b'].map(async requestId =>
                    withContext({ requestId }, async () => {
                        await Promise.resolve();
                        bindContext({ path: `/${requestId}` });

                        await Promise.resolve();
                        getLogger().info('handled');
                    }),
                ),
            );

            assert.deepStrictEqual(events, [
                {
                    event: 'handled',
                    level: 'info',
                    path: '/a',
                    requestId: 'a',
                },
                {
                    event: 'handled',
                    level: 'info',
                    path: '/b',
                    requestId: 'b',
                },
            ]);
        });

        it('should not change the outer context from a nested one', () => {
            withContext({ requestId: 'abc' }, () => {
                withContext({ step: 1 }, () => {
                    bindContext({ requestId: 'changed' });
                    getLogger().info('inner');
                });
                getLogger().info('outer');
            });

            assert.deepStrictEqual(events, [
                {
                    event: 'inner',
                    level: 'info',
                    requestId: 'changed',
                    step: 1,
                },
                {
                    event: 'outer',
                    level: 'info',
                    requestId: 'abc',
                },
            ]);
        });

        it('should throw when bindContext is called outside withContext', () => {
            assert.throws(
                () => bindContext({ userId: 1 }),
                /must be called inside a withContext\(\) callback/,
            );
        });
    });
});
