// ── Types ────────────────────────────────────────────────────────────────────

/** Supported branch type prefixes */
export type BranchType =
  | 'feature'
  | 'fix'
  | 'bugfix'
  | 'hotfix'
  | 'release'
  | 'chore'
  | 'docs'
  | 'test'
  | 'refactor'
  | 'ci'
  | 'perf'
  | 'style'
  | 'build'
  | 'revert'
  | 'wip'
  | string;

/** Configuration for branch name parsing and validation */
export interface BranchNameConfig {
  /** Allowed branch type prefixes (default: common conventional types) */
  allowedTypes?: BranchType[];
  /** Separator between parts (default: '-') */
  separator?: string;
  /** Maximum total branch name length (default: 63 — typical Git hosting limit) */
  maxLength?: number;
  /** Require a ticket number in the branch name (default: false) */
  requireTicket?: boolean;
  /** Regex pattern for ticket number extraction */
  ticketPattern?: RegExp;
}

/** Result of parsing a branch name */
export interface ParsedBranch {
  /** The original raw branch name */
  raw: string;
  /** Branch type prefix (e.g. "feature", "fix"), null if none detected */
  type: string | null;
  /** Extracted ticket/issue number, null if none found */
  ticket: string | null;
  /** The descriptive part of the branch name */
  description: string;
  /** Whether the branch name passes validation */
  valid: boolean;
  /** List of validation issues found */
  issues: string[];
}

/** Template variables for branch name generation */
export interface BranchTemplate {
  type: BranchType;
  ticket?: string;
  description: string;
}

// ── Constants ───────────────────────────────────────────────────────────────

const DEFAULT_ALLOWED_TYPES: BranchType[] = [
  'feature', 'fix', 'bugfix', 'hotfix', 'release', 'chore',
  'docs', 'test', 'refactor', 'ci', 'perf', 'style', 'build',
  'revert', 'wip',
];

const DEFAULT_SEPARATOR = '-';
const DEFAULT_MAX_LENGTH = 63;

/** Characters that Git forbids in branch names */
const FORBIDDEN_CHARS = /[\s~\^:\[\]\\\0\u0080-\uFFFF]+/g;

/** Characters that should be replaced with the separator */
const REPLACE_WITH_SEPARATOR = /[_\s.]+/g;

/** Default ticket pattern: matches PROJ-123, #123, JIRA-456, etc. */
const DEFAULT_TICKET_PATTERN = /(?:^|[-/])([A-Z][A-Z0-9_]*-\d+|#?\d+)(?:$|[-/])/;

// ── Helpers ─────────────────────────────────────────────────────────────────

function resolveConfig(config?: Partial<BranchNameConfig>): {
  allowedTypes: BranchType[];
  separator: string;
  maxLength: number;
  requireTicket: boolean;
  ticketPattern: RegExp;
} {
  return {
    allowedTypes: config?.allowedTypes ?? DEFAULT_ALLOWED_TYPES,
    separator: config?.separator ?? DEFAULT_SEPARATOR,
    maxLength: config?.maxLength ?? DEFAULT_MAX_LENGTH,
    requireTicket: config?.requireTicket ?? false,
    ticketPattern: config?.ticketPattern ?? DEFAULT_TICKET_PATTERN,
  };
}

// ── Core Functions ──────────────────────────────────────────────────────────

/**
 * Parse a branch name into its constituent parts.
 *
 * @example
 * ```ts
 * parse('feature/PROJ-123-add-login')
 * // => { raw: 'feature/PROJ-123-add-login', type: 'feature', ticket: 'PROJ-123', description: 'add-login', valid: true, issues: [] }
 * ```
 */
export function parse(
  branchName: string,
  config?: Partial<BranchNameConfig>,
): ParsedBranch {
  const cfg = resolveConfig(config);
  const issues: string[] = [];
  let type: string | null = null;
  let ticket: string | null = null;
  let description = branchName;

  // Extract type prefix (e.g. "feature/")
  const typeMatch = branchName.match(/^([a-zA-Z]+)\/([^/]+)$/);
  if (typeMatch) {
    const candidateType = typeMatch[1].toLowerCase();
    if (cfg.allowedTypes.includes(candidateType)) {
      type = candidateType;
      description = typeMatch[2];
    }
  }

  // Extract ticket number
  const ticketMatch = description.match(cfg.ticketPattern);
  if (ticketMatch) {
    ticket = ticketMatch[1];
    // Remove ticket from description
    description = description.replace(ticketMatch[0], cfg.separator).replace(
      new RegExp(`^\\${cfg.separator}+|\\${cfg.separator}+$`, 'g'),
      '',
    );
  }

  // Validate
  if (cfg.requireTicket && ticket === null) {
    issues.push('Branch name must include a ticket number');
  }

  if (branchName.length > cfg.maxLength) {
    issues.push(`Branch name exceeds maximum length of ${cfg.maxLength} characters`);
  }

  if (FORBIDDEN_CHARS.test(branchName)) {
    issues.push('Branch name contains forbidden characters');
  }

  if (branchName.startsWith('-') || branchName.endsWith('-') || branchName.startsWith('.') || branchName.endsWith('.')) {
    issues.push('Branch name cannot start or end with "-" or "."');
  }

  if (branchName.includes('..')) {
    issues.push('Branch name cannot contain ".."');
  }

  if (branchName.includes('@{')) {
    issues.push('Branch name cannot contain "@{"');
  }

  const valid = issues.length === 0;

  return { raw: branchName, type, ticket, description, valid, issues };
}

/**
 * Sanitize a free-form string into a valid Git branch name.
 *
 * @example
 * ```ts
 * sanitize('My Cool Feature! (v2)')
 * // => 'my-cool-feature-v2'
 * ```
 */
export function sanitize(
  input: string,
  config?: Partial<BranchNameConfig>,
): string {
  const cfg = resolveConfig(config);

  let result = input
    .toLowerCase()
    .trim()
    // Remove forbidden characters
    .replace(FORBIDDEN_CHARS, cfg.separator)
    // Replace common separators with the configured separator
    .replace(REPLACE_WITH_SEPARATOR, cfg.separator)
    // Remove non-alphanumeric (except separator and /)
    .replace(new RegExp(`[^a-z0-9${cfg.separator.startsWith('\\') ? cfg.separator : `\\${cfg.separator}`}/]`, 'g'), '')
    // Collapse consecutive separators
    .replace(new RegExp(`\\${cfg.separator}{2,}`, 'g'), cfg.separator)
    // Remove leading/trailing separators per segment
    .split('/')
    .map((segment) => segment.replace(new RegExp(`^\\${cfg.separator}+|\\${cfg.separator}+$`, 'g'), ''))
    .filter(Boolean)
    .join('/');

  // Enforce max length
  if (result.length > cfg.maxLength) {
    result = result.substring(0, cfg.maxLength);
    // Don't end mid-separator
    result = result.replace(new RegExp(`\\${cfg.separator}+$`), '');
  }

  return result || 'branch';
}

/**
 * Generate a branch name from a template.
 *
 * @example
 * ```ts
 * generate({ type: 'feature', ticket: 'PROJ-123', description: 'Add user login' })
 * // => 'feature/PROJ-123-add-user-login'
 * ```
 */
export function generate(
  template: BranchTemplate,
  config?: Partial<BranchNameConfig>,
): string {
  const cfg = resolveConfig(config);

  const typePart = template.type.toLowerCase();
  const desc = sanitize(template.description, config);
  const ticketPart = template.ticket
    ? template.ticket.toUpperCase().replace(/^#/, '')
    : null;

  let branchName: string;
  if (ticketPart) {
    branchName = `${typePart}/${ticketPart}-${desc}`;
  } else {
    branchName = `${typePart}/${desc}`;
  }

  // Enforce max length
  if (branchName.length > cfg.maxLength) {
    branchName = branchName.substring(0, cfg.maxLength);
    branchName = branchName.replace(/\${cfg.separator}+$/, '');
  }

  return branchName;
}

/**
 * Validate a branch name and return true if it's valid.
 */
export function isValid(
  branchName: string,
  config?: Partial<BranchNameConfig>,
): boolean {
  return parse(branchName, config).valid;
}

/**
 * Extract a ticket/issue number from a branch name.
 *
 * @example
 * ```ts
 * extractTicket('feature/PROJ-456-add-logout')
 * // => 'PROJ-456'
 * ```
 */
export function extractTicket(
  branchName: string,
  config?: Partial<BranchNameConfig>,
): string | null {
  return parse(branchName, config).ticket;
}

// ── BranchName Utility Class ────────────────────────────────────────────────

/**
 * OOP interface for working with branch names.
 *
 * @example
 * ```ts
 * const branch = BranchName.from('feature/PROJ-123-add-login');
 * console.log(branch.type);        // 'feature'
 * console.log(branch.ticket);      // 'PROJ-123'
 * console.log(branch.description); // 'add-login'
 * console.log(branch.valid);       // true
 *
 * const generated = BranchName.create({
 *   type: 'fix',
 *   ticket: 'BUG-99',
 *   description: 'Fix crash on startup',
 * });
 * console.log(generated.toString()); // 'fix/BUG-99-fix-crash-on-startup'
 * ```
 */
export class BranchName {
  public readonly raw: string;
  public readonly type: string | null;
  public readonly ticket: string | null;
  public readonly description: string;
  public readonly valid: boolean;
  public readonly issues: readonly string[];

  private constructor(parsed: ParsedBranch) {
    this.raw = parsed.raw;
    this.type = parsed.type;
    this.ticket = parsed.ticket;
    this.description = parsed.description;
    this.valid = parsed.valid;
    this.issues = Object.freeze(parsed.issues);
  }

  /** Parse an existing branch name */
  static from(branchName: string, config?: Partial<BranchNameConfig>): BranchName {
    return new BranchName(parse(branchName, config));
  }

  /** Generate a new branch name from a template */
  static create(template: BranchTemplate, config?: Partial<BranchNameConfig>): BranchName {
    const generated = generate(template, config);
    return new BranchName(parse(generated, config));
  }

  /** Returns the full branch name string */
  toString(): string {
    return this.raw;
  }

  /** Returns the branch name in a normalized/sanitized form */
  toNormalized(config?: Partial<BranchNameConfig>): string {
    return sanitize(this.raw, config);
  }

  /** Check if this branch is of a given type */
  isType(type: BranchType): boolean {
    return this.type?.toLowerCase() === type.toLowerCase();
  }
}
