import type { LogEvent } from './types.ts';

import { captureStorage } from './logger.ts';

export async function captureLogs(callback: () => unknown): Promise<LogEvent[]> {
    const events: LogEvent[] = [];
    await captureStorage.run(events, callback);

    return events;
}
