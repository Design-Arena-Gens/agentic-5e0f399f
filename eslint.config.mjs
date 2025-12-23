import nextConfig from '@next/eslint-plugin-next';

/** @type {import('eslint').Linter.Config[]} */
const config = [
  {
    ignores: ['node_modules', '.next']
  },
  {
    extends: ['next/core-web-vitals']
  }
];

export default config;
