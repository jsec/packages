# jsec's packages

TypeScript packages published to npm under the `@jarsec` scope.

## Packages

| Package                 | Description                                                 | README                                                     |
| ----------------------- | ----------------------------------------------------------- | ---------------------------------------------------------- |
| `@jarsec/eslint-config` | ESLint configurations                                       | [packages/eslint-config](packages/eslint-config/README.md) |
| `@jarsec/oxlint-config` | oxlint and oxfmt configurations                             | [packages/oxlint-config](packages/oxlint-config/README.md) |
| `@jarsec/structlog`     | Structured logging for Node.js, based on Python's structlog | [packages/structlog](packages/structlog/README.md)         |
| `@jarsec/tsconfig`      | TypeScript configurations                                   | [packages/tsconfig](packages/tsconfig/README.md)           |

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

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/). Run `lefthook install` once to add the `commit-msg` hook.
