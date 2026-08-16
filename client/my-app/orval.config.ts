import { defineConfig } from 'orval';

export default defineConfig({
  api: {
    input: '../../server/openapi.json',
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
