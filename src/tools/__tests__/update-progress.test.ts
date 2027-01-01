import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readImplementation, writeImplementation } from '../../config';
import { handler } from '../update-progress';

vi.mock('../../config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../config')>()),
  readImplementation: vi.fn(),
  writeImplementation: vi.fn(),
}));

const PLAN = '- [x] HomePage hero\n- [ ] HomePage footer\n\n## Notes\n';

const written = () => vi.mocked(writeImplementation).mock.calls[0]?.[0] ?? '';

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(readImplementation).mockReturnValue(PLAN);
});

describe('update_progress', () => {
  it('ticks the first matching item still open', () => {
    handler({ item: 'HomePage', done: true });
    expect(written()).toContain('- [x] HomePage footer');
  });

  it('succeeds saying so when the only match is already in that state', () => {
    const result = handler({ item: 'hero', done: true });
    expect(result.isError).toBeUndefined();
    expect(JSON.stringify(result.content)).toContain('Already ticked');
  });

  it('writes a note with $ patterns as typed', () => {
    handler({ item: 'footer', done: true, note: "price in $& and $' kept" });
    expect(written()).toContain("## Notes\n- price in $& and $' kept");
  });
});
