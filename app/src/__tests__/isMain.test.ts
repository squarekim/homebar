import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from '../../scripts/isMain.mjs';

const file = resolve(__dirname, '../../scripts/makePublicSeed.mjs');
const url = pathToFileURL(file).href;

describe('isMain — 스크립트를 직접 돌렸는지', () => {
  it('같은 파일이면 참 (이 폴더처럼 경로에 공백·한글이 있어도)', () => {
    expect(isMain(url, file)).toBe(true);
  });
  it('대소문자·NFD 로 달리 적어도 같은 파일 (그렇게 열리는 macOS 에서만)', () => {
    for (const alias of [file.replace('makePublicSeed', 'MAKEPUBLICSEED'), file.normalize('NFD')]) {
      if (existsSync(alias)) expect(isMain(url, alias)).toBe(true);
    }
  });
  it('다른 파일·없는 파일·인자 없음은 거짓 (vite·테스트가 import 할 때 본문이 돌지 않게)', () => {
    expect(isMain(url, resolve(__dirname, '../../scripts/addMixerRecipes.mjs'))).toBe(false);
    expect(isMain(url, '/no/such/file.mjs')).toBe(false);
    expect(isMain(url, undefined)).toBe(false);
  });
});
