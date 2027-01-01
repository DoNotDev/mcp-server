import { readFileSync } from 'fs';
import { relative } from 'path';

import {
  MCP_GUIDELINES_DIR,
  WAI_WAY_DIR,
  getPackageGuidelineDirs,
  findNodeModules,
  getSymbolIndex,
  listMarkdownFiles,
  assertString,
  appendFrameworkRecoverHint,
} from '../config';
import type { ToolResult } from '../config';

export const definition = {
  name: 'search_framework',
  description:
    'Search package guidelines, MCP-shipped setup docs, WAI-WAY templates, and public symbols for a keyword.',
  inputSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Keyword or phrase' },
    },
    required: ['query'],
  },
};

export function handler(args: Record<string, unknown> | undefined): ToolResult {
  assertString(args?.query, 'query');
  const query = args?.query.toLowerCase();
  const results: string[] = [];

  const sources = [
    { dir: MCP_GUIDELINES_DIR, prefix: '[MCP] ', depth: 2 },
    { dir: WAI_WAY_DIR, prefix: '[WAI-WAY] ', depth: 3 },
    ...getPackageGuidelineDirs().map(({ dir, pkg }) => ({
      dir,
      prefix: `[GUIDELINE] ${pkg}/`,
      depth: 0,
    })),
  ];
  for (const { dir, prefix, depth } of sources) {
    for (const file of listMarkdownFiles(dir, depth)) {
      if (readFileSync(file, 'utf-8').toLowerCase().includes(query))
        results.push(`${prefix}${relative(dir, file)}`);
    }
  }

  const nodeModules = findNodeModules();
  if (nodeModules) {
    const index = getSymbolIndex(nodeModules);
    const byPkg = new Map<string, string[]>();
    for (const [sym, entry] of index) {
      if (sym.toLowerCase().includes(query)) {
        const list = byPkg.get(entry.pkg) ?? [];
        list.push(sym);
        byPkg.set(entry.pkg, list);
      }
    }
    for (const [pkg, syms] of byPkg) {
      results.push(`[SYMBOL] ${pkg}: ${syms.join(', ')}`);
    }
  }

  return {
    content: [
      {
        type: 'text',
        text:
          results.length > 0
            ? `Results:\n${results.join('\n')}`
            : appendFrameworkRecoverHint('No results found.'),
      },
    ],
  };
}
