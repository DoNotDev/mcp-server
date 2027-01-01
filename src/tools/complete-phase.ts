import { existsSync } from 'fs';

import {
  PHASES,
  WAI_WAY_DIR,
  getProtocol,
  saveProtocol,
  safePath,
  checkCoverageGate,
  loadContextForPhase,
  loadArgs,
  appendLesson,
  readImplementation,
  parseProgress,
  expectString,
  expectStringArray,
} from '../config';
import type { ToolResult } from '../config';
import { checkFileConventions, checkSymbolUsage } from '../conventions';

export const definition = {
  name: 'complete_phase',
  description:
    'Validate and submit phase for user review. Pass files to run convention checks and symbol verification. Phase stays pending until user calls approve_phase.',
  inputSchema: {
    type: 'object',
    properties: {
      files: {
        type: 'array',
        items: { type: 'string' },
        description:
          'File paths to validate (relative to project root). Convention checks + symbol usage verification run automatically.',
      },
      lesson: {
        type: 'string',
        description: 'Optional lesson learned during this phase',
      },
      summary: {
        type: 'string',
        description:
          'Brief outcome summary for the captain\'s log (e.g., "8 pages scaffolded, auth flow complete")',
      },
    },
  },
};

export function handler(args: Record<string, unknown> | undefined): ToolResult {
  const protocol = getProtocol();
  if (protocol.currentPhase === null) {
    return {
      content: [{ type: 'text', text: 'No active phase to complete.' }],
      isError: true,
    };
  }

  if (protocol.pendingReview) {
    protocol.pendingReview = false;
    saveProtocol(protocol);
  }

  const completedPhase = protocol.currentPhase;
  const completedName = protocol.phaseName;
  const moduleTag = protocol.currentModule
    ? ` [${protocol.currentModule}]`
    : '';
  const files: string[] =
    args?.files != null
      ? expectStringArray(args.files, 'files')
      : [];

  const validationIssues: string[] = [];
  const safeFiles: { original: string; resolved: string }[] = [];

  if (files.length > 0) {
    for (const file of files) {
      const resolved = safePath(file);
      if (!resolved) {
        validationIssues.push(
          `- BLOCKED: "${file}" resolves outside project root. Skipped.`
        );
        continue;
      }
      safeFiles.push({ original: file, resolved });
    }

    for (const sf of safeFiles) {
      const issues = checkFileConventions(sf.resolved);
      if (issues.length > 0) {
        validationIssues.push(
          `\n### ${sf.original}`,
          ...issues.map((iss) => `- ${iss}`)
        );
      }
    }

    const symbolWarnings = checkSymbolUsage(
      safeFiles.map((sf) => sf.resolved),
      protocol.lookedUpSymbols
    );
    if (symbolWarnings.length > 0) {
      validationIssues.push(`\n### Unverified Component Usage`);
      validationIssues.push(...symbolWarnings.map((w) => `- ${w}`));
    }

    const cssFiles = safeFiles.filter((sf) =>
      /\.(css|module\.css|scss|sass|less)$/.test(sf.resolved)
    );
    if (cssFiles.length > 0) {
      validationIssues.push(`\n### Custom CSS Files`);
      for (const sf of cssFiles) {
        validationIssues.push(
          `- BLOCKED: "${sf.original}" — custom CSS files are not allowed. Use framework components, variant props, and theme tokens instead.`
        );
      }
    }
  }

  const coverageResult = checkCoverageGate();
  if (coverageResult) {
    validationIssues.push(`\n### Test Coverage`);
    validationIssues.push(coverageResult);
  }

  const waiWayDir = existsSync(WAI_WAY_DIR) ? WAI_WAY_DIR : null;
  if (waiWayDir) {
    const ctx = loadContextForPhase(waiWayDir, completedPhase);
    if (ctx) {
      validationIssues.push(
        `\n### Done Criteria`,
        `**Required:** ${ctx.done_when}`,
        `**Expected output:** ${ctx.output}`,
        ``,
        `Verify these criteria are met.`
      );
    }
  }

  const projectArgs = loadArgs();
  const hasBlockingIssues = validationIssues.some(
    (i) =>
      i.startsWith('- L') ||
      i.includes('Unverified Component') ||
      i.includes('BLOCKED')
  );

  if (hasBlockingIssues && projectArgs.strictness === 'enforced') {
    const parts = [
      `## Validation Failed: Phase ${completedPhase} (${completedName})${moduleTag}`,
      ``,
      `**Status:** ISSUES FOUND — fix before completing phase`,
      `**Strictness:** enforced (change in .dndev/args.json to override)`,
      ...validationIssues,
      ``,
      `### Type Check`,
      `Run \`dndev type-check\` or \`bun run type-check\` to verify TypeScript compiles without errors.`,
      ``,
      `Fix the issues above, then call \`complete_phase({ files: [...] })\` again.`,
    ];
    return { content: [{ type: 'text', text: parts.join('\n') }] };
  }

  const lesson =
    args?.lesson != null
      ? expectString(args.lesson, 'lesson')
      : undefined;
  if (lesson) {
    const phaseTag =
      completedPhase !== null
        ? ` [Phase ${completedPhase}: ${completedName}]`
        : '';
    appendLesson(lesson, phaseTag);
  }

  const summary =
    args?.summary != null
      ? expectString(args.summary, 'summary')
      : undefined;
  protocol.pendingLogData = {
    files_touched: safeFiles.length,
    summary,
    validation: hasBlockingIssues
      ? projectArgs.strictness === 'warnings'
        ? 'warnings'
        : 'failed'
      : 'passed',
  };

  protocol.pendingReview = true;
  saveProtocol(protocol);

  const symbolCount = protocol.lookedUpSymbols.length;
  const nextPhase = PHASES.find((p) => p.id === completedPhase + 1);
  const nextInfo = nextPhase
    ? `Next: Phase ${nextPhase.id} (${nextPhase.name})`
    : 'This was the final phase.';

  const validationLabel = hasBlockingIssues
    ? `ISSUES FOUND, not blocking (strictness: ${projectArgs.strictness})`
    : files.length > 0
      ? 'PASSED'
      : 'No files provided (skipped)';

  let implLine = '';
  const implContent = readImplementation();
  if (implContent) {
    const { stats } = parseProgress(implContent, `Phase ${completedPhase}`);
    implLine = `**Implementation:** ${stats.done}/${stats.total} items (${stats.percent}%)`;
  }

  const parts = [
    `## Phase ${completedPhase} (${completedName})${moduleTag} — Ready for Review`,
    ``,
    `**Validation:** ${validationLabel}`,
    `**Symbols looked up:** ${symbolCount} (${protocol.lookedUpSymbols.join(', ') || 'none'})`,
    implLine,
    lesson ? `**Lesson recorded:** ${lesson}` : '',
    ...validationIssues,
    ``,
    `### User Review Required`,
    ``,
    `Present the phase output to the user. Ask them to verify:`,
    `- Does the output match what they expected?`,
    `- Are there any issues or changes needed?`,
    ``,
    `**After user confirms:** call \`approve_phase()\` to advance.`,
    `**If user wants changes:** make the changes, then call \`complete_phase({ files: [...] })\` again.`,
    ``,
    nextInfo,
  ].filter(Boolean);

  return { content: [{ type: 'text', text: parts.join('\n') }] };
}
