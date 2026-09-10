import { defineConfig } from 'orval';

export default defineConfig({
  api: {
    input: {
      target: '../../server/openapi.json',
      validation: false,
    },
    output: {
      target: './src/api/hooks.ts',
      client: 'react-query',
      httpClient: 'axios',
      mode: 'single',
      override: {
        query: {
          useQuery: true,
        },
      },
    },
  },
});
