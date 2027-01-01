import { readFileSync } from 'fs';
import { relative } from 'path';

import {
  MCP_GUIDELINES_DIR,
  WAI_WAY_DIR,
  getPackageGuidelineDirs,
  escapeRegExp,
  listMarkdownFiles,
  assertString,
  appendFrameworkRecoverHint,
} from '../config';
import type { ToolResult } from '../config';

export const definition = {
  name: 'get_guideline',
  description:
    'Fetch framework guidelines: package `guidelines/` topics plus MCP-shipped setup docs (SETUP_*). Use search_framework to discover filenames.',
  inputSchema: {
    type: 'object',
    properties: {
      topic: {
        type: 'string',
        description:
          'Topic with optional section (e.g., "styling", "styling:colors")',
      },
    },
    required: ['topic'],
  },
};

/** Text under the first `##`+ heading containing `section`, sub-headings included. */
function findSection(content: string, section: string): string | null {
  const heading = content.match(
    new RegExp(`^(#{2,})\\s+.*${escapeRegExp(section)}.*$`, 'im')
  );
  if (!heading) return null;
  const body = content.slice(heading.index! + heading[0].length);
  const next = body.search(new RegExp(`^#{2,${heading[1]!.length}}\\s`, 'm'));
  return (next === -1 ? body : body.slice(0, next)).trim();
}

export function handler(args: Record<string, unknown> | undefined): ToolResult {
  assertString(args?.topic, 'topic');
  const fullTopic = args?.topic;
  const [topic, section] = fullTopic.split(':');
  const sources: Array<{ dir: string; type: string; depth: number }> = [
    { dir: MCP_GUIDELINES_DIR, type: 'MCP', depth: 2 },
    { dir: WAI_WAY_DIR, type: 'WAI-WAY', depth: 3 },
    ...getPackageGuidelineDirs().map(({ dir }) => ({
      dir,
      type: 'GUIDELINE',
      depth: 0,
    })),
  ];
  for (const source of sources) {
    for (const filePath of listMarkdownFiles(source.dir, source.depth)) {
      const file = relative(source.dir, filePath) || filePath;
      if (topic && file.toLowerCase().includes(topic.toLowerCase())) {
        const content = readFileSync(filePath, 'utf-8');
        if (!section) {
          return {
            content: [
              {
                type: 'text',
                text: `[${source.type}] ${file}:\n\n${content.trim()}`,
              },
            ],
          };
        }
        const sectionText = findSection(content, section);
        if (sectionText) {
          return {
            content: [
              {
                type: 'text',
                text: `[${source.type}] ${topic} > ${section}:\n\n${sectionText}`,
              },
            ],
          };
        }
      }
    }
  }
  return {
    content: [
      {
        type: 'text',
        text: appendFrameworkRecoverHint(
          `No guideline found for: ${fullTopic}`
        ),
      },
    ],
    isError: true,
  };
}
