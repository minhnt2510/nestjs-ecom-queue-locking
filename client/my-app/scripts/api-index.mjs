// Sinh lại src/api/hooks.ts (barrel) sau khi orval tạo file theo tag trong src/api/generated.
import { readdirSync, writeFileSync } from 'node:fs';

const names = readdirSync('src/api/generated')
  .filter((f) => f.endsWith('.ts'))
  .map((f) => f.slice(0, -3))
  .sort();
writeFileSync(
  'src/api/hooks.ts',
  '// Điểm vào duy nhất cho client API sinh bởi orval (`npm run api:gen`): mỗi tag OpenAPI một file trong ./generated.\n' +
    names.map((n) => `export * from './generated/${n}';\n`).join(''),
);
