# @jarsec/structlog

Structured logging for Node.js, based on Python's [structlog](https://www.structlog.org/). This is an unofficial port and isn't affiliated with the original project.

- Every event passes through a list of functions that you control.
- Terminal output uses structlog's layout and colors. Other output is JSON.
- Loggers are immutable: adding a field returns a new logger.
- There are no runtime dependencies.

## Install

Requires Node.js 24 or later. The package is ESM only.

```sh
npm install @jarsec/structlog
```

## Log an event

```ts
import { getLogger } from '@jarsec/structlog';

const log = getLogger({ service: 'api' });

log.info('user_login', { userId: 1, name: 'Ada Lovelace' });
```

In a terminal:

```
2026-12-19 22:54:01 [info ] user_login                     name='Ada Lovelace' service=api userId=1
```

When stdout isn't a terminal:

```json
{
    "service": "api",
    "userId": 1,
    "name": "Ada Lovelace",
    "event": "user_login",
    "level": "info",
    "timestamp": "2026-12-20T03:54:01.000Z"
}
```

The levels are `trace`, `debug`, `info`, `warn`, `error` and `fatal`. You can use any field name except `event`, `level` and `timestamp`, which the logger sets.

A field called `logger` is shown in brackets after the event in terminal output.

### Errors

Pass an error as `err`:

```ts
log.error('job_failed', { err, job: 'sync' });
```

In a terminal, the stack is printed below the line, followed by any `cause` and `AggregateError` errors. Errors in other fields are printed the same way, after the field name in brackets. In JSON, the error becomes an object with `name`, `message`, `stack`, `cause` and `errors`.

Properties added to an error, such as `code` or `statusCode`, are logged too. Some libraries add request details, including headers, to their errors. Use a processor to remove anything sensitive.

### Bound fields

Each method returns a new logger:

```ts
const userLog = log.bind({ userId: 1 }); // adds fields
const serviceLog = userLog.unbind('userId'); // removes fields
const emptyLog = userLog.new(); // replaces all fields
```

## Add fields to a whole request

`withContext()` adds fields to every event logged by its callback, including in functions it calls and after an `await`:

```ts
import { bindContext, withContext } from '@jarsec/structlog';

await withContext({ requestId }, async () => {
    const user = await authenticate(request);
    bindContext({ userId: user.id });

    await handleRequest(request);
});
```

`bindContext()` adds fields to the current `withContext()` call, and throws if there isn't one.

## Configure

```ts
import { addLogLevel, configure, jsonRenderer, mergeContext, timeStamper } from '@jarsec/structlog';

configure({
    level: 'info',
    processors: [mergeContext, addLogLevel, timeStamper],
    renderer: jsonRenderer,
    write: line => process.stderr.write(line),
});
```

| Option       | Default                                                     | Description                                         |
| ------------ | ----------------------------------------------------------- | --------------------------------------------------- |
| `level`      | `'trace'`                                                   | Calls below this level do nothing.                  |
| `processors` | `[mergeContext, addLogLevel, timeStamper]`                  | Functions that run in order on every event.         |
| `renderer`   | `consoleRenderer()` in a terminal, otherwise `jsonRenderer` | Turns the event into text.                          |
| `write`      | Writes to stdout                                            | Receives each line, including its trailing newline. |

Options you leave out keep their current values. Changes apply to existing loggers too.

`consoleRenderer()` accepts `colors`, `padEventTo` (default `30`) and `sortKeys` (default `true`). Without `colors`, Node decides based on stdout, `NO_COLOR` and `FORCE_COLOR`.

### Write a processor

A processor receives the event and returns the event to pass on, or `null` to drop it. Processors are synchronous.

```ts
import {
    configure,
    mergeContext,
    addLogLevel,
    timeStamper,
    type Processor,
} from '@jarsec/structlog';

const dropHealthChecks: Processor = event => (event.path === '/health' ? null : event);

const redactPassword: Processor = event =>
    'password' in event ? { ...event, password: '[REDACTED]' } : event;

configure({
    processors: [mergeContext, dropHealthChecks, redactPassword, addLogLevel, timeStamper],
});
```

If a processor throws, the error reaches the code that called the logger.

The second argument contains `logger` and `method`, the name of the level method that was called.

## Test logged events

`captureLogs()` returns the events logged by its callback and doesn't write them:

```ts
import { captureLogs } from '@jarsec/structlog/testing';

const events = await captureLogs(() => createUser({ name: 'Ada' }));

expect(events).toEqual([{ event: 'user_created', level: 'info', name: 'Ada' }]);
```

Captured events include bound fields and `withContext()` fields. Your processors don't run, and events below the configured level aren't captured. Captures that run at the same time don't see each other's events.

## License

MIT. The terminal layout and API design come from [structlog](https://github.com/hynek/structlog) by Hynek Schlawack and contributors.
