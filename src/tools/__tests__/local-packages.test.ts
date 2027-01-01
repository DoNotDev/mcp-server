import { describe, expect, it } from 'vitest';

import { PUBLISHED_PACKAGES } from '../../../../tooling/src/bundler/constants';
import { GLOBAL_TOOLS, LOCAL_PACKAGES } from '../../config';

describe('LOCAL_PACKAGES', () => {
  it('lists every published package a consumer imports', () => {
    const consumer = PUBLISHED_PACKAGES.filter(
      (name) => name !== 'create-donotdev' && !GLOBAL_TOOLS.includes(name)
    );
    expect([...LOCAL_PACKAGES].sort()).toEqual([...consumer].sort());
  });
});
