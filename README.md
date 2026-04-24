# ts-branch-name

Parse, validate, sanitize and generate Git branch names with ticket extraction, convention enforcement, and type-safe templates.

## Install

```bash
npm install ts-branch-name
```

## Usage

### Parse a branch name

```ts
import { parse } from 'ts-branch-name';

const result = parse('feature/PROJ-123-add-login');
// {
//   raw: 'feature/PROJ-123-add-login',
//   type: 'feature',
//   ticket: 'PROJ-123',
//   description: 'add-login',
//   valid: true,
//   issues: []
// }
```

### Validate a branch name

```ts
import { isValid } from 'ts-branch-name';

isValid('feature/add-login');    // true
isValid('invalid..branch');      // false
isValid('-starts-with-dash');    // false
```

### Sanitize user input

```ts
import { sanitize } from 'ts-branch-name';

sanitize('My Cool Feature! (v2)'); // 'my-cool-feature-v2'
sanitize('Fix: bug #123');         // 'fix-bug-123'
```

### Generate a branch name

```ts
import { generate } from 'ts-branch-name';

generate({ type: 'feature', ticket: 'PROJ-123', description: 'Add user login' });
// 'feature/PROJ-123-add-user-login'

generate({ type: 'fix', description: 'Crash on startup' });
// 'fix/crash-on-startup'
```

### Extract a ticket number

```ts
import { extractTicket } from 'ts-branch-name';

extractTicket('feature/PROJ-456-add-logout'); // 'PROJ-456'
extractTicket('fix/42-fix-bug');              // '42'
```

### BranchName class (OOP)

```ts
import { BranchName } from 'ts-branch-name';

const branch = BranchName.from('feature/PROJ-99-refactor');
branch.type;        // 'feature'
branch.ticket;      // 'PROJ-99'
branch.description; // 'refactor'
branch.valid;       // true
branch.isType('feature'); // true

const generated = BranchName.create({
  type: 'hotfix',
  ticket: 'BUG-7',
  description: 'Fix memory leak',
});
generated.toString(); // 'hotfix/BUG-7-fix-memory-leak'
```

### Custom configuration

```ts
import { parse, generate } from 'ts-branch-name';

// Require tickets in branch names
parse('feature/add-login', { requireTicket: true });

// Custom allowed types
parse('custom/something', { allowedTypes: ['custom'] });

// Custom max length
parse(longName, { maxLength: 100 });

// Custom ticket pattern
parse('feature/ABC-999-desc', { ticketPattern: /(?:^|[-/])(ABC-\d+)(?:$|[-/])/ });
```

## API

| Function | Description |
|---|---|
| `parse(name, config?)` | Parse a branch name into type, ticket, description, and validation results |
| `sanitize(input, config?)` | Sanitize free-form text into a valid branch name |
| `generate(template, config?)` | Generate a branch name from a type, optional ticket, and description |
| `isValid(name, config?)` | Returns `true` if the branch name is valid |
| `extractTicket(name, config?)` | Extract a ticket/issue number from a branch name |

## Configuration

| Option | Default | Description |
|---|---|---|
| `allowedTypes` | `['feature','fix','bugfix','hotfix','release',...]` | Recognized branch type prefixes |
| `separator` | `'-'` | Separator between name parts |
| `maxLength` | `63` | Maximum branch name length |
| `requireTicket` | `false` | Require a ticket number in the name |
| `ticketPattern` | `/([A-Z]+-\d+\|#?\d+)/` | Regex for ticket extraction |

## License

MIT
