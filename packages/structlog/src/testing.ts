import type { LogEvent, Processor } from './types.ts';

import { mergeContext } from './context.ts';
import { processorStorage } from './logger.ts';
import { addLogLevel } from './processors.ts';

export type CaptureLogsOptions = {
    processors?: Processor[];
};

export async function captureLogs(
    callback: () => unknown,
    options: CaptureLogsOptions = {},
): Promise<LogEvent[]> {
    const events: LogEvent[] = [];
    const processors = options.processors ?? [mergeContext, addLogLevel];

    const collectEvent: Processor = event => {
        events.push(event);

        return null;
    };

    await processorStorage.run([...processors, collectEvent], callback);

    return events;
}
