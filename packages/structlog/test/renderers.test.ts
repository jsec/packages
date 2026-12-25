import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';

import type { LogEvent } from '../src/index.ts';

import { consoleRenderer, getLogger, jsonRenderer } from '../src/index.ts';

const context = { logger: getLogger(), method: 'info' } as const;
const renderJson = jsonRenderer();

function createError(message: string, stackFrames: string[], options?: ErrorOptions) {
    const error = new Error(message, options);
    error.stack = [`Error: ${message}`, ...stackFrames].join('\n');

    return error;
}

function render(event: LogEvent) {
    return consoleRenderer({ colors: false })(event, context);
}

function createErrorInAnotherContext(): unknown {
    return runInNewContext(`
        const first = new Error('first');
        first.stack = 'Error: first';

        const error = new AggregateError([first], 'all failed');
        error.stack = 'AggregateError: all failed';
        error;
    `);
}

describe('consoleRenderer', () => {
    describe('layout', () => {
        it('should order the columns and sort the remaining fields', () => {
            // oxlint-disable-next-line sort-keys -- The test checks how the renderer orders these.
            const line = render({
                userId: 1,
                logger: 'app.users',
                name: 'Ada Lovelace',
                event: 'user_login',
                level: 'info',
                timestamp: new Date(2026, 11, 9, 2, 4, 1),
            });

            assert.strictEqual(
                line,
                "2026-12-09 02:04:01 [info ] user_login                     [app.users] name='Ada Lovelace' userId=1",
            );
        });

        it('should keep field order and event width when configured', () => {
            const renderer = consoleRenderer({
                colors: false,
                padEventTo: 0,
                sortKeys: false,
            });

            // oxlint-disable-next-line sort-keys -- The test checks how the renderer orders these.
            const event = {
                event: 'saved',
                b: 1,
                a: 2,
            };

            assert.strictEqual(renderer(event, context), 'saved b=1 a=2');
        });

        it('should keep values on one line', () => {
            const line = render({
                event: 'saved',
                nested: { a: { b: { c: { d: 1 } } } },
                text: 'one\ntwo',
            });

            assert.strictEqual(
                line,
                `${'saved'.padEnd(30)} nested={ a: { b: { c: { d: 1 } } } } text='one\\ntwo'`,
            );
        });

        it('should quote strings that contain terminal control characters', () => {
            assert.strictEqual(
                render({ event: 'saved', name: '\u001B[2J' }),
                `${'saved'.padEnd(30)} name='\\x1B[2J'`,
            );
        });
    });

    describe('colors', () => {
        it('should use the structlog colors', () => {
            const line = consoleRenderer({ colors: true, padEventTo: 0 })(
                {
                    event: 'slow',
                    level: 'warn',
                    ms: 5,
                },
                context,
            );

            assert.strictEqual(
                line,
                '[\u001B[33m\u001B[1mwarn \u001B[22m\u001B[39m] \u001B[1mslow\u001B[22m \u001B[36mms\u001B[39m=\u001B[35m5\u001B[39m',
            );
        });

        it('should color messages red and library frames gray', () => {
            const ownFrame = '    at save (/app/src/users.ts:1:1)';
            const libraryFrame = '    at query (/app/node_modules/pg/client.js:1:1)';
            const nodeFrame =
                '    at process.processTicksAndRejections (node:internal/process/task_queues:105:5)';
            const err = createError('failed', [ownFrame, libraryFrame, nodeFrame]);

            const [, ...errorLines] = consoleRenderer({ colors: true })(
                { err, event: 'failed' },
                context,
            ).split('\n');

            assert.deepStrictEqual(errorLines, [
                '\u001B[31mError: failed\u001B[39m',
                ownFrame,
                `\u001B[90m${libraryFrame}\u001B[39m`,
                `\u001B[90m${nodeFrame}\u001B[39m`,
            ]);
        });
    });

    describe('errors', () => {
        it('should print causes and aggregate errors below the line', () => {
            const cause = createError('refused', ['    at connect (/app/a.ts:1:1)']);
            const err = new AggregateError([createError('first', [])], 'all failed', { cause });
            err.stack = 'AggregateError: all failed';

            assert.strictEqual(
                render({ err, event: 'job_failed' }),
                [
                    'job_failed',
                    'AggregateError: all failed',
                    '  [cause]: Error: refused',
                    '      at connect (/app/a.ts:1:1)',
                    '  [error 1]: Error: first',
                ].join('\n'),
            );
        });

        it('should print errors from other fields below the line with their field name', () => {
            const line = render({
                err: createError('first', []),
                event: 'failed',
                reason: createError('second', []),
                userId: 1,
            });

            assert.strictEqual(
                line,
                [`${'failed'.padEnd(30)} userId=1`, 'Error: first', '[reason]: Error: second'].join(
                    '\n',
                ),
            );
        });

        it('should print custom error properties between the stack and the cause', () => {
            const cause = createError('refused', []);
            const err = Object.assign(createError('failed', [], { cause }), {
                code: 'E_BAD',
                name: 'RequestError',
                response: { body: { id: 1 } },
            });

            assert.strictEqual(
                render({ err, event: 'failed' }),
                [
                    'failed',
                    'Error: failed',
                    '  code=E_BAD response={ body: [Object] }',
                    '  [cause]: Error: refused',
                ].join('\n'),
            );
        });

        it('should print errors created in another JavaScript context', () => {
            const err = createErrorInAnotherContext();

            assert.strictEqual(
                render({ err, event: 'failed' }),
                'failed\nAggregateError: all failed\n  [error 1]: Error: first',
            );
        });

        it('should print a custom errors property that is not a list', () => {
            const err = Object.assign(createError('invalid', []), { errors: { name: 'required' } });

            assert.strictEqual(
                render({ err, event: 'failed' }),
                "failed\nError: invalid\n  errors={ name: 'required' }",
            );
        });

        it('should stop at an error that is its own cause', () => {
            const err = createError('loop', []);
            err.cause = err;

            assert.strictEqual(
                render({ err, event: 'failed' }),
                'failed\nError: loop\n  [cause]: [Circular]',
            );
        });

        it('should show err as a field when it is not an Error', () => {
            assert.strictEqual(
                render({ err: 'timeout', event: 'failed' }),
                `${'failed'.padEnd(30)} err=timeout`,
            );
        });
    });
});

describe('jsonRenderer', () => {
    it('should write timestamps as UTC ISO strings and BigInts as strings', () => {
        const line = renderJson(
            {
                amount: 10n,
                event: 'paid',
                timestamp: new Date(0),
            },
            context,
        );

        assert.strictEqual(
            line,
            '{"amount":"10","event":"paid","timestamp":"1970-01-01T00:00:00.000Z"}',
        );
    });

    it('should replace circular references but not repeated objects', () => {
        const shared = { id: 1 };
        const parent: Record<string, unknown> = { first: shared, second: shared };
        parent.self = parent;

        const line = renderJson(
            {
                event: 'saved',
                parent,
                shared,
            },
            context,
        );

        assert.deepStrictEqual(JSON.parse(line), {
            event: 'saved',
            parent: {
                first: { id: 1 },
                second: { id: 1 },
                self: '[Circular]',
            },
            shared: { id: 1 },
        });
    });

    it('should include custom error properties', () => {
        const err = Object.assign(createError('failed', []), { code: 'E_BAD', statusCode: 400 });

        const line = renderJson({ err, event: 'failed' }, context);

        assert.deepStrictEqual(JSON.parse(line), {
            err: {
                code: 'E_BAD',
                message: 'failed',
                name: 'Error',
                stack: 'Error: failed',
                statusCode: 400,
            },
            event: 'failed',
        });
    });

    it('should write errors created in another JavaScript context', () => {
        const line = renderJson({ err: createErrorInAnotherContext(), event: 'failed' }, context);

        assert.deepStrictEqual(JSON.parse(line), {
            err: {
                errors: [
                    {
                        message: 'first',
                        name: 'Error',
                        stack: 'Error: first',
                    },
                ],
                message: 'all failed',
                name: 'AggregateError',
                stack: 'AggregateError: all failed',
            },
            event: 'failed',
        });
    });

    it('should write errors as objects, including causes that repeat', () => {
        const err = new AggregateError([createError('first', [])], 'all failed');
        err.stack = 'AggregateError: all failed';
        err.cause = err;

        const line = renderJson({ err, event: 'failed' }, context);

        assert.deepStrictEqual(JSON.parse(line), {
            err: {
                cause: '[Circular]',
                errors: [
                    {
                        message: 'first',
                        name: 'Error',
                        stack: 'Error: first',
                    },
                ],
                message: 'all failed',
                name: 'AggregateError',
                stack: 'AggregateError: all failed',
            },
            event: 'failed',
        });
    });

    it('should rename the event field to eventKey', () => {
        const line = jsonRenderer({ eventKey: 'message' })(
            {
                duration: 5,
                event: 'user_login',
                userId: 1,
            },
            context,
        );

        assert.strictEqual(line, '{"duration":5,"userId":1,"message":"user_login"}');
    });

    it('should replace a field that has the same name as eventKey', () => {
        const line = jsonRenderer({ eventKey: 'message' })(
            { event: 'user_login', message: 'from a field' },
            context,
        );

        assert.strictEqual(line, '{"message":"user_login"}');
    });
});
