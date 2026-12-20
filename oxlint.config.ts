import base from '@jarsec/oxlint-config/lint/node';
import { defineConfig } from 'oxlint';

export default defineConfig({
    extends: [base],
    ignorePatterns: ['**/test/fixtures/**'],
    overrides: [
        {
            files: ['**/*.test.*'],
            rules: {
                'typescript/no-floating-promises': [
                    'error',
                    {
                        allowForKnownSafeCalls: [
                            {
                                from: 'package',
                                name: ['describe', 'it'],
                                package: 'node:test',
                            },
                        ],
                    },
                ],
            },
        },
    ],
});
