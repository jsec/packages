import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';

import type { LogEvent } from '../src/index.ts';

import { getLogger, jsonRenderer, redact } from '../src/index.ts';

const context = { logger: getLogger(), method: 'info' } as const;
const renderJson = jsonRenderer();

function redactEvent(names: string[], event: LogEvent) {
    return redact(names)(event, context);
}

describe('redact', () => {
    describe('matching', () => {
        it('should hide matching fields at any depth, including inside arrays', () => {
            const event = redactEvent(['password', 'token'], {
                event: 'saved',
                password: 'hunter2',
                request: { body: { token: 'abc' } },
                users: [{ name: 'Ada', password: 'hunter2' }],
            });

            assert.deepStrictEqual(event, {
                event: 'saved',
                password: '[REDACTED]',
                request: { body: { token: '[REDACTED]' } },
                users: [{ name: 'Ada', password: '[REDACTED]' }],
            });
        });

        it('should ignore case', () => {
            const event = redactEvent(['authorization'], {
                event: 'request',
                headers: { Authorization: 'Bearer abc' },
            });

            assert.deepStrictEqual(event, {
                event: 'request',
                headers: { Authorization: '[REDACTED]' },
            });
        });

        it('should replace a matching object entirely', () => {
            const event = redactEvent(['headers'], {
                event: 'request',
                headers: { authorization: 'Bearer abc', host: 'example.test' },
            });

            assert.deepStrictEqual(event, { event: 'request', headers: '[REDACTED]' });
        });

        it('should keep fields whose names only contain a listed name', () => {
            const event = redactEvent(['token'], {
                accessToken: 'abc',
                event: 'counted',
                tokenCount: 3,
            });

            assert.deepStrictEqual(event, {
                accessToken: 'abc',
                event: 'counted',
                tokenCount: 3,
            });
        });

        it('should keep the order of the fields', () => {
            // oxlint-disable-next-line sort-keys -- The test checks that the processor keeps this order.
            const event = redactEvent(['password'], {
                userId: 1,
                event: 'saved',
                password: 'hunter2',
            });

            assert.deepStrictEqual(Object.keys(event ?? {}), ['userId', 'event', 'password']);
        });
    });

    describe('errors', () => {
        it('should hide custom properties and fields in nested errors', () => {
            const cause = Object.assign(new Error('refused'), { token: 'abc' });
            const requestError = Object.assign(new Error('unauthorized'), {
                response: { headers: { authorization: 'Bearer abc' }, status: 401 },
            });
            const err = new AggregateError([requestError], 'all failed', { cause });

            const event = redactEvent(['authorization', 'token'], { err, event: 'failed' });

            assert.ok(Error.isError(event?.err));
            assert.ok(event.err instanceof AggregateError);
            const written: unknown = JSON.parse(renderJson(event, context));

            assert.deepStrictEqual(written, {
                err: {
                    cause: {
                        message: 'refused',
                        name: 'Error',
                        stack: cause.stack,
                        token: '[REDACTED]',
                    },
                    errors: [
                        {
                            message: 'unauthorized',
                            name: 'Error',
                            response: { headers: { authorization: '[REDACTED]' }, status: 401 },
                            stack: requestError.stack,
                        },
                    ],
                    message: 'all failed',
                    name: 'AggregateError',
                    stack: err.stack,
                },
                event: 'failed',
            });
        });

        it('should keep the message and stack when they are listed', () => {
            const err = new Error('failed');

            const event = redactEvent(['message', 'stack'], { err, event: 'failed' });

            assert.ok(Error.isError(event?.err));
            assert.strictEqual(event.err.message, 'failed');
            assert.strictEqual(event.err.stack, err.stack);
        });

        it('should hide fields in errors created in another JavaScript context', () => {
            const err: unknown = runInNewContext(`
                const error = new Error('failed');
                error.token = 'abc';
                error;
            `);

            const event = redactEvent(['token'], { err, event: 'failed' });

            assert.ok(Error.isError(event?.err));
            assert.strictEqual(Reflect.get(event.err, 'token'), '[REDACTED]');
        });
    });

    describe('copying', () => {
        it(`should leave the caller's objects and errors unchanged`, () => {
            const user = { name: 'Ada', password: 'hunter2' };
            const err = Object.assign(new Error('failed'), { token: 'abc' });

            redactEvent(['password', 'token'], {
                err,
                event: 'saved',
                user,
            });

            assert.deepStrictEqual(user, { name: 'Ada', password: 'hunter2' });
            assert.strictEqual(err.token, 'abc');
        });

        it('should point objects that contain themselves to their copies', () => {
            const user: Record<string, unknown> = { password: 'hunter2' };
            const session: Record<string, unknown> = { user };
            user.self = user;
            user.session = session;

            const event = redactEvent(['password'], { event: 'saved', session });

            assert.ok(event);
            assert.strictEqual(
                renderJson(event, context),
                '{"event":"saved","session":{"user":{"password":"[REDACTED]","self":"[Circular]","session":"[Circular]"}}}',
            );
        });

        it('should leave other kinds of objects as they are', () => {
            const date = new Date(0);
            const fields = new Map([['password', 'hunter2']]);
            const instance = new (class Credentials {
                password = 'hunter2';
            })();
            const url = new URL('https://example.test/?token=abc');

            const event = redactEvent(['password', 'token'], {
                date,
                event: 'saved',
                fields,
                instance,
                url,
            });

            assert.strictEqual(event?.date, date);
            assert.strictEqual(event.fields, fields);
            assert.strictEqual(event.instance, instance);
            assert.strictEqual(event.url, url);
        });
    });
});
