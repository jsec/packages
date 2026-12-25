import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { configure, getLogger, mergeContext, redact, withContext } from '../src/index.ts';
import { captureLogs } from '../src/testing.ts';

async function logLater(event: string) {
    await Promise.resolve();
    getLogger().info(event);
}

describe('captureLogs', () => {
    let lines: string[];

    beforeEach(() => {
        lines = [];

        configure({
            level: 'trace',
            processors: [() => null],
            write: line => lines.push(line),
        });
    });

    it('should return events without running the configured processors or writing them', async () => {
        const events = await captureLogs(() =>
            withContext({ requestId: 'abc' }, () =>
                getLogger({ service: 'api' }).warn('slow', { ms: 5 }),
            ),
        );

        assert.deepStrictEqual(lines, []);
        assert.deepStrictEqual(events, [
            {
                event: 'slow',
                level: 'warn',
                ms: 5,
                requestId: 'abc',
                service: 'api',
            },
        ]);
    });

    it('should run only the given processors, in order', async () => {
        const events = await captureLogs(
            () => withContext({ token: 'abc' }, () => getLogger().info('saved', { password: 'x' })),
            { processors: [mergeContext, redact(['password', 'token'])] },
        );

        assert.deepStrictEqual(lines, []);
        assert.deepStrictEqual(events, [
            {
                event: 'saved',
                password: '[REDACTED]',
                token: '[REDACTED]',
            },
        ]);
    });

    it('should leave out events that a given processor drops', async () => {
        const events = await captureLogs(
            () => {
                getLogger().info('request', { path: '/health' });
                getLogger().info('request', { path: '/users' });
            },
            { processors: [event => (event.path === '/health' ? null : event)] },
        );

        assert.deepStrictEqual(events, [{ event: 'request', path: '/users' }]);
    });

    it('should keep concurrent captures separate', async () => {
        const [first, second] = await Promise.all([
            captureLogs(async () => logLater('a')),
            captureLogs(async () => logLater('b')),
        ]);

        assert.deepStrictEqual(first, [{ event: 'a', level: 'info' }]);
        assert.deepStrictEqual(second, [{ event: 'b', level: 'info' }]);
    });

    it('should pass errors from the callback to the caller', async () => {
        await assert.rejects(
            captureLogs(() => {
                throw new Error('callback failed');
            }),
            { message: 'callback failed' },
        );
    });
});
