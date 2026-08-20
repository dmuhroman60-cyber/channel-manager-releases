import { readFile } from 'node:fs/promises';

/**
 * Loads a `.env` file.
 *
 * Node's own `process.loadEnvFile` refuses to set any variable that already
 * exists in the environment - including one set to an empty string. That makes
 * for a genuinely confusing failure: a stale `export OPENAI_API_KEY=` in a shell
 * silently beats the `.env` file, and the pipeline quietly falls back to its
 * offline director with no indication why.
 *
 * The rule here is the conventional one: a real exported value still wins, but
 * an unset *or empty* variable takes the file's value.
 */
export async function loadEnvFile(path: string): Promise<string[]> {
  let contents: string;
  try {
    contents = await readFile(path, 'utf8');
  } catch {
    return []; // No .env is normal; offline fallbacks apply.
  }

  const applied: string[] = [];

  for (const [key, value] of Object.entries(parseEnvFile(contents))) {
    const current = process.env[key];
    if (current !== undefined && current !== '') continue;

    process.env[key] = value;
    applied.push(key);
  }

  return applied;
}

/** Exported for tests: the parsing is where the surprises live. */
export function parseEnvFile(contents: string): Record<string, string> {
  const result: Record<string, string> = {};

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) continue;

    const withoutExport = line.startsWith('export ') ? line.slice(7).trim() : line;
    const separator = withoutExport.indexOf('=');
    if (separator <= 0) continue;

    const key = withoutExport.slice(0, separator).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;

    result[key] = unquote(withoutExport.slice(separator + 1).trim());
  }

  return result;
}

function unquote(value: string): string {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1);
    }
  }

  // An unquoted trailing comment is not part of the value.
  return value.replace(/\s+#.*$/, '');
}
