import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { configure, getLogger, withContext } from '../src/index.ts';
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

    it('should return events without running processors or writing them', async () => {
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
