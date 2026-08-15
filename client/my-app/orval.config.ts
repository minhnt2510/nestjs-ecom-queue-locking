import { defineConfig } from 'orval';

export default defineConfig({
  api: {
    input: '../../server/openapi.json',
    output: {
      target: './src/api/hooks.ts',
      schemas: './src/api/schemas',
      client: 'react-query',
      httpClient: 'axios',
      mode: 'tags-split',
      override: {
        query: {
          useQuery: true,
        },
      },
    },
  },
});
