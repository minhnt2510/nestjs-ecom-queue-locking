import { defineConfig } from 'orval';

export default defineConfig({
  api: {
    input: {
      target: '../../server/openapi.json',
      validation: false,
    },
    output: {
      target: './src/api/generated/api.ts',
      client: 'react-query',
      httpClient: 'axios',
      mode: 'tags',
      clean: true,
      override: {
        query: {
          useQuery: true,
        },
      },
    },
  },
});
