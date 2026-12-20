# jsec's packages

TypeScript packages published to npm under the `@jarsec` scope.

## Packages

| Package             | Description                                                 | README                                             |
| ------------------- | ----------------------------------------------------------- | -------------------------------------------------- |
| `@jarsec/structlog` | Structured logging for Node.js, based on Python's structlog | [packages/structlog](packages/structlog/README.md) |

## Development

The repo uses pnpm workspaces and Turborepo.

```sh
pnpm install
```

| Command          | What it does                                                            |
| ---------------- | ----------------------------------------------------------------------- |
| `pnpm build`     | Builds each package                                                     |
| `pnpm lint`      | Runs oxlint on the repo, then type checks each package                  |
| `pnpm format`    | Formats the repo with oxfmt                                             |
| `pnpm test`      | Builds each package, then runs its tests                                |
| `pnpm changeset` | Records a version bump and changelog entry for the packages you changed |
