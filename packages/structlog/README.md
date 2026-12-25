# @jarsec/structlog

Structured logging for Node.js, based on Python's [structlog](https://www.structlog.org/). This is an unofficial port and isn't affiliated with the original project.

- Every event passes through a list of functions that you control.
- Terminal output uses structlog's layout and colors. Other output is JSON.
- Loggers are immutable: adding a field returns a new logger.
- There are no runtime dependencies.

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

## Log an error

```ts
log.error('job_failed', { err, job: 'sync' });
```

In a terminal, the stack is printed below the line. Custom properties such as `code` are logged too, so use [`redact()`](#hide-sensitive-fields) if your errors include request headers.

## Add fields to a logger

```ts
const userLog = log.bind({ userId: 1 });
const serviceLog = userLog.unbind('userId');
const emptyLog = userLog.new();
```

Each call returns a new logger. `log` keeps its own fields.

## Add fields to a whole request

Every event logged inside `withContext()` includes its fields, including after an `await`. `bindContext()` adds more fields from inside it:

```ts
import { bindContext, withContext } from '@jarsec/structlog';

await withContext({ requestId }, async () => {
    const user = await authenticate(request);
    bindContext({ userId: user.id });

    await handleRequest(request);
});
```

## Change the output

```ts
import { configure, jsonRenderer } from '@jarsec/structlog';

configure({
    level: 'info',
    renderer: jsonRenderer(),
    write: line => process.stderr.write(line),
});
```

Call `configure()` once at startup. It also changes loggers that already exist. To set just the log level, use the `LOG_LEVEL` environment variable instead.

## Send logs to Datadog or Google Cloud Logging

Both show the `message` field as the log text. Write the event text there instead of in `event`:

```ts
import { configure, jsonRenderer } from '@jarsec/structlog';

configure({ renderer: jsonRenderer({ eventKey: 'message' }) });
```

## Hide sensitive fields

Add `redact()` after `mergeContext`, so it also checks fields from `withContext()`:

```ts
import { addLogLevel, configure, mergeContext, redact, timeStamper } from '@jarsec/structlog';

configure({
    processors: [
        mergeContext,
        redact(['password', 'token', 'authorization', 'cookie']),
        addLogLevel,
        timeStamper,
    ],
});
```

## Drop or change events

Write a processor. Return the event to keep it, or `null` to drop it:

```ts
import {
    addLogLevel,
    configure,
    mergeContext,
    timeStamper,
    type Processor,
} from '@jarsec/structlog';

const dropHealthChecks: Processor = event => (event.path === '/health' ? null : event);

configure({
    processors: [mergeContext, dropHealthChecks, addLogLevel, timeStamper],
});
```

## Test what your code logs

```ts
import { captureLogs } from '@jarsec/structlog/testing';

const events = await captureLogs(() => createUser({ name: 'Ada' }));

expect(events).toEqual([{ event: 'user_created', level: 'info', name: 'Ada' }]);
```

`captureLogs()` doesn't run your configured processors. To test them, pass the list:

```ts
const events = await captureLogs(() => login({ password: 'x' }), {
    processors: [redact(['password'])],
});

expect(events).toMatchObject([{ event: 'user_login', password: '[REDACTED]' }]);
```

## Reference

### `getLogger(fields?)`

Returns a `Logger` with the given fields.

### `Logger`

| Method                  | Description                                                                      |
| ----------------------- | -------------------------------------------------------------------------------- |
| `trace(event, fields?)` | Logs at `trace`. `debug`, `info`, `warn`, `error` and `fatal` work the same way. |
| `bind(fields)`          | Returns a new logger with these fields added.                                    |
| `unbind(...names)`      | Returns a new logger without these fields.                                       |
| `new(fields?)`          | Returns a new logger with only these fields.                                     |
| `isEnabled(level)`      | Returns whether events at this level are logged.                                 |

The levels, from least to most severe, are `trace`, `debug`, `info`, `warn`, `error` and `fatal`.

Fields can have any name except `event`, `level` and `timestamp`. A logger copies the fields it's given, so changing the original object later doesn't change the logger.

### `configure(options)`

Changes the options you pass, and keeps the current value of the others.

| Option       | Default                                                                   | Description                                                 |
| ------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `level`      | `LOG_LEVEL`, ignoring case, otherwise `'trace'`                           | Calls below this level do nothing. An unknown level throws. |
| `processors` | `[mergeContext, addLogLevel, timeStamper]`                                | Run in order on every event.                                |
| `renderer`   | `consoleRenderer()` when stdout is a terminal, otherwise `jsonRenderer()` | Turns the event into one line of text.                      |
| `write`      | Writes to stdout                                                          | Receives each line, including its trailing newline.         |

### `withContext(fields, callback)`

Runs the callback and returns its result. Events logged inside it include the fields, as long as `mergeContext` is one of the processors. Calls can be nested, and the inner call's fields win when names match.

### `bindContext(fields)`

Adds fields to the innermost `withContext()` call that's running. Throws if there isn't one.

### Processors

A processor is a function `(event, context) => event | null`. `context` contains `logger` and `method`, the level method that was called. Returning `null` drops the event. Processors are synchronous, and an error thrown by one reaches the code that called the logger.

| Processor      | Description                                                                   |
| -------------- | ----------------------------------------------------------------------------- |
| `mergeContext` | Adds the `withContext()` fields. The event's own fields win when names match. |
| `addLogLevel`  | Adds `level`.                                                                 |
| `timeStamper`  | Adds `timestamp` as a `Date`.                                                 |

### `redact(names)`

Returns a processor that replaces the value of every field with one of these names with `'[REDACTED]'`.

- Names match whole field names, ignoring case. `'token'` matches `Token` but not `accessToken`.
- Fields are checked at any depth inside plain objects, arrays and errors, including an error's custom properties, its `cause` and the errors in an `AggregateError`. An error's `message` and `stack` aren't changed.
- Other objects, such as a `Map`, a `URL` or an instance of a class, are logged unchanged.
- The processor logs copies, so your own objects aren't changed.

### `jsonRenderer(options?)`

Writes the event as one line of JSON.

- A `Date` is written as a UTC ISO string, and a `BigInt` as a string.
- An error is written as an object with `name`, `message`, `stack`, `cause`, `errors` and any custom properties.
- An object that contains itself is written as `"[Circular]"` where it repeats.

| Option     | Default   | Description                                                                               |
| ---------- | --------- | ----------------------------------------------------------------------------------------- |
| `eventKey` | `'event'` | The name of the field for the event text. A field that already has this name is replaced. |

### `consoleRenderer(options?)`

Writes the timestamp in local time, the level, the event, the `logger` field in brackets, then the remaining fields as `key=value`. Errors are printed below the line, with library stack frames in gray, followed by their custom properties, `cause` and `AggregateError` errors.

| Option       | Default                                                   | Description                                   |
| ------------ | --------------------------------------------------------- | --------------------------------------------- |
| `colors`     | Decided by Node from stdout, `NO_COLOR` and `FORCE_COLOR` | Whether to use colors.                        |
| `padEventTo` | `30`                                                      | Minimum width of the event text.              |
| `sortKeys`   | `true`                                                    | Whether to sort the remaining fields by name. |

### `captureLogs(callback, options?)`

Imported from `@jarsec/structlog/testing`. Runs the callback, waits for it if it returns a promise, and returns the events it logged. The events aren't written.

- By default, events include bound fields, `withContext()` fields and `level`, but not `timestamp`.
- Events below the configured level aren't captured.
- Captures that run at the same time don't see each other's events.

| Option       | Default                       | Description                                                       |
| ------------ | ----------------------------- | ----------------------------------------------------------------- |
| `processors` | `[mergeContext, addLogLevel]` | Run in order on every captured event, replacing the default list. |

### Types

| Type                     | Description                                                          |
| ------------------------ | -------------------------------------------------------------------- |
| `Fields`                 | The fields you pass to a logger.                                     |
| `LogEvent`               | An event as processors and renderers receive it. Always has `event`. |
| `Level`                  | One of the level names.                                              |
| `Processor`              | `(event: LogEvent, context: ProcessorContext) => LogEvent \| null`   |
| `ProcessorContext`       | `{ logger: Logger; method: Level }`                                  |
| `Renderer`               | `(event: LogEvent, context: ProcessorContext) => string`             |
| `Configuration`          | `configure()` options.                                               |
| `ConsoleRendererOptions` | `consoleRenderer()` options.                                         |
| `JsonRendererOptions`    | `jsonRenderer()` options.                                            |
| `CaptureLogsOptions`     | `captureLogs()` options.                                             |

## License

MIT. The terminal layout and API design come from [structlog](https://github.com/hynek/structlog) by Hynek Schlawack and contributors.
