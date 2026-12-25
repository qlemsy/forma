export const COMMANDS = [
  { name: "explain", hint: "Explain code step by step", prompt: "Explain this code step by step: what it does, how the parts connect and what could surprise a reader." },
  { name: "fix", hint: "Find and fix a bug", prompt: "Find the cause of this problem and fix it. Say what was wrong before showing the fix, and change as little as possible." },
  { name: "review", hint: "Code review", prompt: "Review this code. List real bugs, security problems and risks first, ordered by severity, with a fix for each. Skip style remarks." },
  { name: "tests", hint: "Write tests", prompt: "Write tests for this code, including edge cases and failures. Use the test framework the code already uses, or name the one you chose." },
  { name: "refactor", hint: "Make it cleaner", prompt: "Refactor this code for readability without changing its behaviour. Explain each change in one line." },
  { name: "optimize", hint: "Make it faster", prompt: "Find the performance bottlenecks in this code and fix the ones that matter. Say what gets faster and why." },
  { name: "types", hint: "Add types", prompt: "Add precise types to this code. Avoid any. Point out places where the types reveal a bug." },
  { name: "docs", hint: "Write documentation", prompt: "Write short documentation for this code: purpose, how to use it, parameters and one example." },
  { name: "commit", hint: "Commit message from a diff", prompt: "Write a commit message for these changes: a summary line under 72 characters, then why the change was made." },
  { name: "sql", hint: "Write or check a query", prompt: "Write or check this SQL query. Ask for the schema if it matters, and mention the indexes it needs." },
] as const;

/** Turns "/fix the login form" into the full instruction, so typing a command also works without the menu. */
export function expandCommand(text: string) {
  const [, name, rest = ""] = /^\/([a-z]+)(?:\s+([\s\S]*))?$/i.exec(text) ?? [];
  const command = COMMANDS.find((c) => c.name === name?.toLowerCase());
  return command ? [command.prompt, rest.trim()].filter(Boolean).join("\n\n") : text;
}

/** A short chat title: an expanded command reads as its name plus what the person added. */
export function titleFor(text: string) {
  const command = COMMANDS.find((c) => text.startsWith(c.prompt));
  if (!command) return text;
  const rest = text.slice(command.prompt.length).trim().replace(/\s+/g, " ");
  return rest ? `${command.hint}: ${rest}` : command.hint;
}
