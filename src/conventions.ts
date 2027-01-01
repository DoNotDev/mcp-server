import { existsSync, readFileSync } from 'fs';

/** What to write instead of a native HTML tag: `use` names real framework components. */
interface HtmlAlternative {
  use: string;
  from: string;
}

const COMPONENTS = '@donotdev/components';
const UI = '@donotdev/ui';

/** Native HTML tags → framework replacement guidance */
export const HTML_ALTERNATIVES: Record<string, HtmlAlternative> = {
  div: { use: 'Stack, Grid, Card or Section', from: COMPONENTS },
  span: { use: 'Text', from: COMPONENTS },
  p: { use: 'Text', from: COMPONENTS },
  h1: { use: 'Text level="h1"', from: COMPONENTS },
  h2: { use: 'Text level="h2"', from: COMPONENTS },
  h3: { use: 'Text level="h3"', from: COMPONENTS },
  h4: { use: 'Text level="h4"', from: COMPONENTS },
  h5: { use: 'Text level="h5"', from: COMPONENTS },
  h6: { use: 'Text level="h6"', from: COMPONENTS },
  button: { use: 'Button', from: COMPONENTS },
  a: { use: 'Link path="..."', from: UI },
  input: { use: 'Input', from: COMPONENTS },
  textarea: { use: 'Textarea', from: COMPONENTS },
  select: { use: 'Select', from: COMPONENTS },
  form: { use: 'EntityFormRenderer or Form', from: UI },
  table: { use: 'DataTable', from: COMPONENTS },
  tr: { use: 'DataTable', from: COMPONENTS },
  td: { use: 'DataTable', from: COMPONENTS },
  th: { use: 'DataTable', from: COMPONENTS },
  ul: { use: 'List items={[...]}', from: COMPONENTS },
  ol: { use: 'List ordered items={[...]}', from: COMPONENTS },
  li: { use: 'the items prop of List', from: COMPONENTS },
  img: { use: 'Card cover, ImageGallery or Avatar', from: COMPONENTS },
  section: { use: 'Section', from: COMPONENTS },
  nav: { use: 'HeaderNavigation or DnDevNavigationMenu', from: UI },
  header: { use: 'the header slots of the layout preset', from: UI },
  footer: {
    use: 'the footer slots of the layout preset (FooterBranding, FooterCopyright, FooterLegalLinks)',
    from: UI,
  },
};

/** Props that agents hallucinate, with the components that do not have them. */
export const DENIED_PROPS: {
  prop: string;
  components: string[];
  message: string;
}[] = [
  {
    prop: 'size',
    components: ['Button', 'Text', 'Icon', 'Card', 'Stack', 'Badge'],
    message:
      '`size` is not a prop of this component. Use `level` for Text; the others have no size.',
  },
  {
    prop: 'tone',
    components: ['Button', 'Text', 'Badge', 'Alert'],
    message: '`tone` is not a prop of this component. Use `variant` instead.',
  },
  {
    prop: 'color',
    components: ['Button', 'Text', 'Icon', 'Badge', 'Card'],
    message:
      '`color` is not a framework prop. Colors come from `variant` and the theme.',
  },
  {
    prop: 'padding',
    components: ['Card', 'Stack', 'Section', 'Grid'],
    message:
      '`padding` is not a framework prop. The component sets its own padding; use `gap` between children.',
  },
  {
    prop: 'margin',
    components: ['Card', 'Stack', 'Section', 'Grid', 'Button', 'Text'],
    message: '`margin` is not a framework prop. Use `gap` on the parent Stack.',
  },
  {
    prop: 'spacing',
    components: ['Card', 'Section', 'Stack', 'Grid'],
    message: '`spacing` is not a framework prop. Use `gap` on Stack or Grid.',
  },
  {
    prop: 'columns',
    components: ['Grid', 'List'],
    message:
      '`columns` is not a prop of this component. Use `cols` on Grid; List has one column.',
  },
  {
    prop: 'background',
    components: ['Card', 'Section', 'Stack', 'Grid'],
    message:
      '`background` is not a framework prop. Use `variant` on Card or `tone` on Section.',
  },
  {
    prop: 'fields',
    components: ['Form', 'DataTable', 'Card'],
    message:
      '`fields` is not a prop of this component. Form fields come from the entity (EntityFormRenderer); DataTable takes `columns`.',
  },
];

/** Tailwind utility class prefixes: detect className misuse */
const TAILWIND_PREFIXES = [
  'bg-',
  'text-',
  'p-',
  'px-',
  'py-',
  'pt-',
  'pb-',
  'pl-',
  'pr-',
  'ps-',
  'pe-',
  'm-',
  'mx-',
  'my-',
  'mt-',
  'mb-',
  'ml-',
  'mr-',
  'ms-',
  'me-',
  'flex',
  'grid',
  'w-',
  'h-',
  'min-w-',
  'min-h-',
  'max-w-',
  'max-h-',
  'gap-',
  'space-',
  'rounded-',
  'border-',
  'shadow-',
  'opacity-',
  'justify-',
  'items-',
  'self-',
  'overflow-',
  'z-',
];

const FRAMEWORK_IMPORT = /@donotdev\//;
const COMMENT_START = /^\s*(?:\/\/|\/\*|\*)/;
const NATIVE_TAG = new RegExp(
  `<(${Object.keys(HTML_ALTERNATIVES).join('|')})(?=[\\s>/]|$)`
);
const DENIED_PROP_CHECKS = DENIED_PROPS.map((denied) => ({
  ...denied,
  pattern: new RegExp(`\\b${denied.prop}\\s*=(?![=>])`),
}));
/** Lines above a prop searched for the tag that holds it. */
const OWNER_LOOKBACK_LINES = 5;

/** Checks that apply to every line of a `.ts`/`.tsx` file. */
const LINE_CHECKS: {
  pattern: RegExp;
  message: string;
  note?: boolean;
  skipComments?: boolean;
  frameworkOnly?: boolean;
}[] = [
  {
    pattern: /style\s*=\s*\{\{/,
    message:
      'Inline style found. Prefer className or framework utilities when possible.',
    note: true,
  },
  {
    pattern: /fontSize|font-size/i,
    message: 'fontSize detected. Use Text level or Card title/subtitle props.',
    skipComments: true,
  },
  {
    pattern: /text-align:\s*(left|right)|textAlign:\s*['"]?(left|right)/i,
    message: 'textAlign left/right detected. Use start/end for RTL support.',
  },
  {
    pattern: /\brequire\s*\(/,
    message: 'require() found. Use ESM import.',
    skipComments: true,
  },
  {
    pattern:
      /\.toLocaleDateString|\.toLocaleTimeString|new Intl\.DateTimeFormat/i,
    message: 'Manual date formatting. Use formatDate() from @donotdev/core.',
  },
  {
    pattern: /(?:gap|spacing|size)=["'](?:xs|sm|md|lg|xl|2xl)["']/,
    message:
      'Invalid size token. DoNotDev uses none/tight/medium/large, not xs/sm/md/lg/xl.',
    frameworkOnly: true,
  },
];

/** Name of the component whose tag is open where `lines[index]` reaches `column`. */
function findOwnerComponent(
  lines: string[],
  index: number,
  column: number
): string | undefined {
  for (let i = index; i >= Math.max(0, index - OWNER_LOOKBACK_LINES); i--) {
    const text = i === index ? lines[i]!.slice(0, column) : lines[i]!;
    const tags = [...text.matchAll(/<([A-Z]\w+)\b/g)];
    if (tags.length > 0) return tags[tags.length - 1]![1];
  }
  return undefined;
}

/** Framework rules on one JSX line: native tags, invented props, Tailwind classes. */
function checkJsxLine(lines: string[], index: number): string[] {
  const line = lines[index]!;
  const issues: string[] = [];

  const tag = line.match(NATIVE_TAG)?.[1];
  if (tag) {
    const { use, from } = HTML_ALTERNATIVES[tag]!;
    issues.push(`Native <${tag}> detected. Use ${use} from ${from} instead.`);
  }

  for (const { pattern, components, message } of DENIED_PROP_CHECKS) {
    const column = line.search(pattern);
    if (column === -1) continue;
    const owner = findOwnerComponent(lines, index, column);
    if (owner && components.includes(owner)) {
      issues.push(`<${owner}>: ${message}`);
    }
  }

  const classes = line.match(/className="([^"]+)"/)?.[1]?.split(/\s+/);
  if (classes) {
    const hits = TAILWIND_PREFIXES.filter((prefix) =>
      classes.some(
        (cls) => cls.startsWith(prefix) || cls === prefix.replace(/-$/, '')
      )
    );
    if (hits.length > 0) {
      issues.push(
        `Tailwind utility classes in className (${hits.join(', ')}). Use framework components and props instead.`
      );
    }
  }

  return issues;
}

/** Rank of an import source in the expected order: React, vendors, @donotdev, relative. */
function importRank(source: string): number {
  if (/^react(-dom)?(\/|$)/.test(source)) return 1;
  if (source.startsWith('@donotdev/')) return 3;
  if (source.startsWith('.') || source.startsWith('@/')) return 4;
  return 2;
}

/** First import that comes after one it should precede, or null. */
function checkImportOrder(content: string): string | null {
  let lastRank = 0;
  for (const match of content.matchAll(
    /^import\s+(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm
  )) {
    const rank = importRank(match[1]!);
    if (rank < lastRank) {
      const line = content.slice(0, match.index).split('\n').length;
      return `L${line}: Import order violation. Expected: React > vendors > @donotdev > relative.`;
    }
    lastRank = rank;
  }
  return null;
}

/** Check a file for common convention violations */
export function checkFileConventions(filePath: string): string[] {
  if (!existsSync(filePath)) return [`File not found: ${filePath}`];
  const isTsx = filePath.endsWith('.tsx');
  if (!isTsx && !filePath.endsWith('.ts')) return [];

  const content = readFileSync(filePath, 'utf-8');
  const usesFramework = FRAMEWORK_IMPORT.test(content);
  const lines = content.split('\n');
  const issues: string[] = [];

  lines.forEach((line, index) => {
    const isComment = COMMENT_START.test(line);
    for (const check of LINE_CHECKS) {
      if (check.skipComments && isComment) continue;
      if (check.frameworkOnly && !usesFramework) continue;
      if (check.pattern.test(line)) {
        issues.push(
          `${check.note ? 'NOTE ' : ''}L${index + 1}: ${check.message}`
        );
      }
    }
    if (isTsx && usesFramework && !isComment) {
      issues.push(
        ...checkJsxLine(lines, index).map((issue) => `L${index + 1}: ${issue}`)
      );
    }
  });

  const importIssue = checkImportOrder(content);
  if (importIssue) issues.push(importIssue);
  return issues;
}

/**
 * Scan a list of files for @donotdev components rendered without prior lookup_symbol.
 *
 * ONLY checks components imported from @donotdev/* packages and used as JSX.
 * Skips: lucide-react icons, local components, types, constants.
 */
export function checkSymbolUsage(
  files: string[],
  lookedUpSymbols: string[]
): string[] {
  const warnings = new Set<string>();

  for (const filePath of files) {
    if (!existsSync(filePath)) continue;
    const content = readFileSync(filePath, 'utf-8');

    for (const [, specifiers] of content.matchAll(
      /import\s+{([^}]+)}\s+from\s+['"]@donotdev\/[^'"]+['"]/g
    )) {
      for (const specifier of specifiers!.split(',')) {
        const [name, localName = name] = specifier.trim().split(/\s+as\s+/);
        if (!name || !/^[A-Z]\w*$/.test(name)) continue;
        if (!new RegExp(`<${localName}\\b`).test(content)) continue;
        if (
          lookedUpSymbols.includes(name) ||
          lookedUpSymbols.includes(`${name}Props`)
        )
          continue;
        warnings.add(
          `${filePath}: <${name}> used but lookup_symbol("${name}") was never called. Props may be hallucinated.`
        );
      }
    }
  }

  return [...warnings];
}
