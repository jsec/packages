# @jarsec/structlog

## 0.3.0

### Minor Changes

- 0ac4dc6: Add a `processors` option to `captureLogs()` to run a list of processors on the captured events.
- 4a04fc7: Add the `eventKey` option to `jsonRenderer()` to write the event text under another field name.
- 0cf740a: Read the default level from the `LOG_LEVEL` environment variable.
- 5a465ea: Add `isEnabled()` to loggers to check whether a level is logged.

## 0.2.0

### Minor Changes

- e8bfac1: Add `redact()` to hide sensitive fields.
