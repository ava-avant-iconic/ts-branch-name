import {
  parse,
  sanitize,
  generate,
  isValid,
  extractTicket,
  BranchName,
} from './index';

// ── parse() ─────────────────────────────────────────────────────────────────

describe('parse', () => {
  it('parses a conventional feature branch with ticket', () => {
    const result = parse('feature/PROJ-123-add-login');
    expect(result.type).toBe('feature');
    expect(result.ticket).toBe('PROJ-123');
    expect(result.description).toBe('add-login');
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('parses a fix branch with # ticket', () => {
    const result = parse('fix/42-crash-on-startup');
    expect(result.type).toBe('fix');
    expect(result.ticket).toBe('42');
    expect(result.description).toBe('crash-on-startup');
    expect(result.valid).toBe(true);
  });

  it('parses a branch without type prefix', () => {
    const result = parse('just-a-branch-name');
    expect(result.type).toBeNull();
    expect(result.ticket).toBeNull();
    expect(result.description).toBe('just-a-branch-name');
    expect(result.valid).toBe(true);
  });

  it('parses a branch with dash separator between type and desc', () => {
    const result = parse('feature-add-settings');
    expect(result.type).toBeNull(); // "feature-add-settings" not "feature/..."
  });

  it('detects forbidden characters', () => {
    const result = parse('feature/test~branch');
    expect(result.valid).toBe(false);
    expect(result.issues.length).toBeGreaterThan(0);
  });

  it('detects name starting with dash', () => {
    const result = parse('-invalid-branch');
    expect(result.valid).toBe(false);
    expect(result.issues).toContain('Branch name cannot start or end with "-" or "."');
  });

  it('detects name ending with dot', () => {
    const result = parse('invalid.');
    expect(result.valid).toBe(false);
    expect(result.issues).toContain('Branch name cannot start or end with "-" or "."');
  });

  it('detects double dot', () => {
    const result = parse('invalid..branch');
    expect(result.valid).toBe(false);
    expect(result.issues).toContain('Branch name cannot contain ".."');
  });

  it('detects @{ sequence', () => {
    const result = parse('invalid@{branch');
    expect(result.valid).toBe(false);
    expect(result.issues).toContain('Branch name cannot contain "@{"');
  });

  it('flags missing ticket when requireTicket is true', () => {
    const result = parse('feature/add-login', { requireTicket: true });
    expect(result.valid).toBe(false);
    expect(result.issues).toContain('Branch name must include a ticket number');
  });

  it('accepts branch with ticket when requireTicket is true', () => {
    const result = parse('feature/PROJ-1-add-login', { requireTicket: true });
    expect(result.valid).toBe(true);
    expect(result.ticket).toBe('PROJ-1');
  });

  it('flags branch exceeding max length', () => {
    const longName = 'feature/' + 'a'.repeat(70);
    const result = parse(longName, { maxLength: 63 });
    expect(result.valid).toBe(false);
    expect(result.issues).toContain('Branch name exceeds maximum length of 63 characters');
  });

  it('uses custom allowed types', () => {
    const result = parse('custom/something', { allowedTypes: ['custom'] });
    expect(result.type).toBe('custom');
  });

  it('returns null type for unknown type prefix', () => {
    const result = parse('unknown/something');
    expect(result.type).toBeNull();
  });

  it('uses custom ticket pattern', () => {
    const result = parse('feature/ABC-999-desc', {
      ticketPattern: /(?:^|[-/])(ABC-\d+)(?:$|[-/])/,
    });
    expect(result.ticket).toBe('ABC-999');
  });
});

// ── sanitize() ──────────────────────────────────────────────────────────────

describe('sanitize', () => {
  it('converts to lowercase and replaces spaces', () => {
    expect(sanitize('My Cool Feature')).toBe('my-cool-feature');
  });

  it('removes special characters', () => {
    expect(sanitize('Fix: bug #123!')).toBe('fix-bug-123');
  });

  it('collapses multiple separators', () => {
    expect(sanitize('a---b')).toBe('a-b');
  });

  it('truncates to max length', () => {
    const result = sanitize('a'.repeat(100), { maxLength: 10 });
    expect(result.length).toBeLessThanOrEqual(10);
  });

  it('returns "branch" for empty input', () => {
    expect(sanitize('')).toBe('branch');
    expect(sanitize('!!!')).toBe('branch');
  });

  it('handles slashes for grouping', () => {
    expect(sanitize('feature/My Feature')).toBe('feature/my-feature');
  });

  it('strips leading and trailing separators', () => {
    expect(sanitize('--hello--')).toBe('hello');
  });

  it('uses custom separator', () => {
    expect(sanitize('hello world test', { separator: '_' })).toBe('hello_world_test');
  });
});

// ── generate() ──────────────────────────────────────────────────────────────

describe('generate', () => {
  it('generates a conventional branch name with ticket', () => {
    const result = generate({
      type: 'feature',
      ticket: 'PROJ-123',
      description: 'Add user login',
    });
    expect(result).toContain('feature');
    expect(result).toContain('PROJ-123');
    expect(result).toContain('add-user-login');
  });

  it('generates a branch name without ticket', () => {
    const result = generate({
      type: 'fix',
      description: 'Crash on startup',
    });
    expect(result).toContain('fix');
    expect(result).toContain('crash-on-startup');
  });

  it('sanitizes description in output', () => {
    const result = generate({
      type: 'feature',
      description: 'Some Wild!!! Feature (v2)',
    });
    expect(result).toContain('some-wild-feature-v2');
  });

  it('converts type to lowercase', () => {
    const result = generate({ type: 'FEATURE', description: 'test' });
    expect(result).toContain('feature');
  });
});

// ── isValid() ───────────────────────────────────────────────────────────────

describe('isValid', () => {
  it('returns true for valid branch names', () => {
    expect(isValid('feature/add-login')).toBe(true);
    expect(isValid('main')).toBe(true);
    expect(isValid('release/v2.0')).toBe(true);
  });

  it('returns false for invalid branch names', () => {
    expect(isValid('invalid..branch')).toBe(false);
    expect(isValid('-starts-with-dash')).toBe(false);
    expect(isValid('has~tilde')).toBe(false);
  });
});

// ── extractTicket() ─────────────────────────────────────────────────────────

describe('extractTicket', () => {
  it('extracts PROJ-123 from branch name', () => {
    expect(extractTicket('feature/PROJ-123-add-login')).toBe('PROJ-123');
  });

  it('returns null when no ticket present', () => {
    expect(extractTicket('feature/add-login')).toBeNull();
  });

  it('extracts numeric ticket', () => {
    expect(extractTicket('fix/42-fix-bug')).toBe('42');
  });
});

// ── BranchName class ────────────────────────────────────────────────────────

describe('BranchName', () => {
  describe('from', () => {
    it('creates BranchName from existing branch', () => {
      const branch = BranchName.from('feature/PROJ-99-refactor');
      expect(branch.type).toBe('feature');
      expect(branch.ticket).toBe('PROJ-99');
      expect(branch.description).toBe('refactor');
      expect(branch.valid).toBe(true);
      expect(branch.toString()).toBe('feature/PROJ-99-refactor');
    });
  });

  describe('create', () => {
    it('creates BranchName from template', () => {
      const branch = BranchName.create({
        type: 'hotfix',
        ticket: 'BUG-7',
        description: 'Fix memory leak',
      });
      expect(branch.toString()).toContain('hotfix');
      expect(branch.toString()).toContain('BUG-7');
      expect(branch.toString()).toContain('fix-memory-leak');
    });
  });

  describe('isType', () => {
    it('matches type case-insensitively', () => {
      const branch = BranchName.from('feature/test');
      expect(branch.isType('feature')).toBe(true);
      expect(branch.isType('FEATURE')).toBe(true);
      expect(branch.isType('fix')).toBe(false);
    });
  });

  describe('toNormalized', () => {
    it('returns sanitized version', () => {
      const branch = BranchName.from('my-branch');
      expect(branch.toNormalized()).toBe('my-branch');
    });
  });
});
