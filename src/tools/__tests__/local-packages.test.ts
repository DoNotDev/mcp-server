import { describe, expect, it } from 'vitest';

import { PUBLISHED_PACKAGES } from '../../../../tooling/src/bundler/constants';
import { GLOBAL_TOOLS, LOCAL_PACKAGES } from '../../config';

// The MCP server is published without the tooling: its package list is a copy, checked here.
// A package missing from it is invisible to lookup_symbol (2026-12-04: @donotdev/ai was).
describe('LOCAL_PACKAGES', () => {
  it('lists every published package a consumer imports', () => {
    const consumer = PUBLISHED_PACKAGES.filter(
      (name) => name !== 'create-donotdev' && !GLOBAL_TOOLS.includes(name)
    );
    expect([...LOCAL_PACKAGES].sort()).toEqual([...consumer].sort());
  });
});
