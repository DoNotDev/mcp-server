import {
  readImplementation,
  writeImplementation,
  parseProgress,
  assertString,
  assertBoolean,
  expectString,
} from '../config';
import type { ToolResult } from '../config';

export const definition = {
  name: 'update_progress',
  description:
    'Tick or untick an item in .dndev/implementation.md. Matches by substring. Optionally add a note.',
  inputSchema: {
    type: 'object',
    properties: {
      item: {
        type: 'string',
        description:
          'Substring to match the checklist item (e.g., "HomePage", "Product entity")',
      },
      done: {
        type: 'boolean',
        description: 'true = tick [x], false = untick [ ]',
      },
      note: {
        type: 'string',
        description: 'Optional note appended to the Notes section',
      },
    },
    required: ['item', 'done'],
  },
};

export function handler(args: Record<string, unknown> | undefined): ToolResult {
  assertString(args?.item, 'item');
  assertBoolean(args?.done, 'done');
  const itemMatch = args?.item;
  const done = args?.done;
  const note =
    args?.note != null
      ? expectString(args.note, 'note')
      : undefined;

  const content = readImplementation();
  if (!content) {
    return {
      content: [
        {
          type: 'text',
          text: 'No implementation.md found. Call init_implementation() first.',
        },
      ],
      isError: true,
    };
  }

  const lines = content.split('\n');
  const matchLower = itemMatch.toLowerCase();
  const matches = lines.flatMap((line, i) =>
    /^\s*- \[[ x]\]/i.test(line) && line.toLowerCase().includes(matchLower)
      ? [i]
      : []
  );
  const index =
    matches.find((i) => /^\s*- \[x\]/i.test(lines[i]!) !== done) ?? matches[0];

  if (index === undefined) {
    return {
      content: [
        {
          type: 'text',
          text: `No checklist item matching "${itemMatch}" found in implementation.md.`,
        },
      ],
      isError: true,
    };
  }

  const before = lines[index]!;
  lines[index] = done
    ? before.replace(/- \[ \]/, '- [x]')
    : before.replace(/- \[x\]/i, '- [ ]');
  const matchedLine = lines[index]!;
  const already =
    matchedLine === before ? `Already ${done ? 'ticked' : 'unticked'}` : 'Updated';

  let updated = lines.join('\n');
  updated = updated.replace(
    /\*\*Last updated:\*\*\s*.*/,
    `**Last updated:** ${new Date().toISOString()}`
  );

  if (note) {
    const noteEntry = `- ${note}`;
    if (updated.includes('## Notes')) {
      updated = updated.replace('## Notes', () => `## Notes\n${noteEntry}`);
    } else {
      updated += `\n## Notes\n${noteEntry}\n`;
    }
  }

  writeImplementation(updated);

  const { stats } = parseProgress(updated);
  return {
    content: [
      {
        type: 'text',
        text: `${already}: ${matchedLine.trim()}\nProgress: ${stats.done}/${stats.total} (${stats.percent}%)`,
      },
    ],
  };
}
