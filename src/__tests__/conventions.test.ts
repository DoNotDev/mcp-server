import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  DENIED_PROPS,
  HTML_ALTERNATIVES,
  checkFileConventions,
  checkSymbolUsage,
} from '../conventions';

const PACKAGES = join(__dirname, '..', '..', '..');

function symbolIndex(pkg: string): Record<string, string> {
  return JSON.parse(
    readFileSync(join(PACKAGES, pkg, 'src', 'symbol-index.json'), 'utf-8')
  );
}

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'mcp-conventions-'));
});
afterAll(() => {
  rmSync(dir, { recursive: true });
});

function check(source: string): string[] {
  const file = join(dir, 'Page.tsx');
  writeFileSync(file, source);
  return checkFileConventions(file);
}

describe('advice given to agents', () => {
  const indexes: Record<string, Record<string, string>> = {
    '@donotdev/components': symbolIndex('components'),
    '@donotdev/ui': symbolIndex('ui'),
  };

  it('names only components that exist in the package it gives', () => {
    for (const { use, from } of Object.values(HTML_ALTERNATIVES)) {
      for (const name of use.match(/\b[A-Z]\w+/g) ?? []) {
        expect(indexes[from], `${name} from ${from}`).toHaveProperty(name);
      }
    }
  });

  it('refuses only props the component does not declare', () => {
    const all = {
      ...indexes['@donotdev/ui'],
      ...indexes['@donotdev/components'],
    };
    for (const { prop, components } of DENIED_PROPS) {
      for (const name of components) {
        const declared = [`${name}Props`, `${name}OwnProps`]
          .map((key) => all[key] ?? '')
          .join('\n');
        expect(all, name).toHaveProperty(name);
        expect(declared, `${name}.${prop}`).not.toMatch(
          new RegExp(`^\\s+${prop}\\??:`, 'm')
        );
      }
    }
  });
});

describe('checkFileConventions', () => {
  it('accepts multi-line imports in the expected order', () => {
    expect(
      check(
        [
          'import {',
          '  useEffect,',
          '  useState,',
          "} from 'react';",
          "import { Car } from 'lucide-react';",
          "import { useForm } from 'react-hook-form';",
          'import {',
          '  Stack,',
          "} from '@donotdev/components';",
          "import { a } from './a';",
        ].join('\n')
      )
    ).toEqual([]);
  });

  it('reports the line of an import out of order', () => {
    expect(
      check(
        "import { Stack } from '@donotdev/components';\nimport {\n  useState,\n} from 'react';"
      )
    ).toEqual([expect.stringMatching(/^L2: Import order violation/)]);
  });

  it('accepts columns on DataTable and refuses it on Grid', () => {
    const head = "import { DataTable, Grid } from '@donotdev/components';\n";
    expect(check(`${head}<DataTable columns={c} data={d} />`)).toEqual([]);
    expect(check(`${head}<Grid\n  columns={2}\n>`)).toEqual([
      expect.stringMatching(/^L3: <Grid>: `columns`/),
    ]);
  });

  it('reads a prop as belonging to the tag it is written in', () => {
    const head = "import { Section, Text } from '@donotdev/components';\n";
    expect(check(`${head}<Text>a</Text><Section tone="muted">`)).toEqual([]);
    expect(check(`${head}<Section><Text tone="muted">`)).toHaveLength(1);
  });

  it('reports a native tag alone on its line', () => {
    expect(
      check('import { Text } from \'@donotdev/components\';\n<div\n  id="a"\n>')
    ).toEqual([expect.stringMatching(/^L2: Native <div>/)]);
  });
});

describe('checkSymbolUsage', () => {
  it('asks for a lookup of rendered components only', () => {
    const file = join(dir, 'Usage.tsx');
    writeFileSync(
      file,
      [
        "import type { CardProps } from '@donotdev/components';",
        "import { Button as Btn, Card, BUTTON_VARIANT } from '@donotdev/components';",
        'const x = <Btn variant={BUTTON_VARIANT.PRIMARY} />;',
        'const y = <Card />;',
      ].join('\n')
    );
    expect(checkSymbolUsage([file], ['Card'])).toEqual([
      expect.stringContaining('lookup_symbol("Button")'),
    ]);
  });
});
