import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// `node scripts/x.mjs` 로 직접 돌렸는지. 경로의 공백·한글, 대소문자·NFD 차이, 심볼릭 링크로 달리 적어도 같은 파일로 본다.
export function isMain(url, argv1 = process.argv[1]) {
  if (!argv1) return false;
  try {
    return realpathSync.native(fileURLToPath(url)) === realpathSync.native(argv1);
  } catch {
    return false;
  }
}
