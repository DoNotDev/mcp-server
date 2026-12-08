import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { findSymbolIndexFile, getSymbolIndex, resetCaches } from '../../config';

const nm = mkdtempSync(join(tmpdir(), 'dndev-index-'));
const put = (rel: string, content = '{}') => {
  const file = join(nm, rel);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, content);
  return file;
};

describe('findSymbolIndexFile', () => {
  afterAll(() => rmSync(nm, { recursive: true, force: true }));

  it('finds the index at the root of a flattened package (published core)', () => {
    expect(findSymbolIndexFile(nm, '@donotdev/core')).toBeNull();
    const root = put('@donotdev/core/symbol-index.json');
    expect(findSymbolIndexFile(nm, '@donotdev/core')).toBe(root);
  });

  it('prefers dist/ over the other locations', () => {
    put('@donotdev/ui/src/symbol-index.json');
    const dist = put('@donotdev/ui/dist/symbol-index.json');
    expect(findSymbolIndexFile(nm, '@donotdev/ui')).toBe(dist);
  });
});

describe('getSymbolIndex', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'dndev-symbols-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));

  // Published functions before 2026-12-04: no index, declarations in lib/. Another package's
  // index used to switch the .d.ts scan off for every package, so callJev was never found.
  it('scans the declarations of a package that has no index, next to packages that have one', () => {
    const write = (rel: string, content: string) => {
      const file = join(tmp, rel);
      mkdirSync(join(file, '..'), { recursive: true });
      writeFileSync(file, content);
    };
    write('@donotdev/ai/dist/symbol-index.json', JSON.stringify({ createChatEngine: 'declare function createChatEngine(): void;' }));
    write('@donotdev/functions/lib/shared/ai/jev.d.ts', 'export declare function callJev(request: string): Promise<string>;\n');
    resetCaches();
    const index = getSymbolIndex(tmp);
    expect(index.get('createChatEngine')?.pkg).toBe('@donotdev/ai');
    expect(index.get('callJev')?.pkg).toBe('@donotdev/functions');
    resetCaches();
  });
});
