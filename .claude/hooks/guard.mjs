// PreToolUse hook: stops risky actions until the owner approves them, in every
// permission mode (bypassPermissions included). Answering "ask" makes Claude
// Code show the owner a prompt; with nobody to answer, the action is refused.
// Rules: CLAUDE.md 4, 6, 10, 23. Test: node --test .claude/hooks/guard.test.mjs
//
// Limit: it reads commands, it doesn't run them. A script file that opens .env
// or the database by itself is not seen, unless it is one of the known ones.
import { pathToFileURL } from "node:url";

const INTERPRETERS = /^(node|tsx|ts-node|bun|deno|python3?|py|perl|ruby)$/;
const SHELLS = /^(bash|sh|zsh|dash|powershell|pwsh|cmd)$/;
const WRAPPERS = /^(command|sudo|env|time|nohup|exec|xargs|npx|pnpx|timeout|then|do|else|if|while|until|!|\{|&)$/;
// Name or list files, or carry free text; none of them prints a .env file.
const ENV_SAFE = /^(ls|dir|test|\[|\[\[|git|gh|codex|claude|echo|printf|find|stat|get-childitem|test-path|get-item|write-output|write-host)$/;

// ---------- shell ----------

/** Splits a command line into simple commands, each a list of tokens. */
export function parseShell(text, powershell = false) {
  const commands = [];
  const nested = [];
  let tokens = [];
  let token = "";
  let started = false;
  const endToken = () => {
    if (started) tokens.push(token);
    token = "";
    started = false;
  };
  const endCommand = () => {
    endToken();
    if (tokens.length) commands.push(tokens);
    tokens = [];
  };
  const esc = powershell ? "`" : "\\";
  // The end of the `)` that closes the `$(` before `from`.
  const closing = (from) => {
    let depth = 1;
    for (let j = from; j < text.length; j += 1) {
      if (text[j] === "(") depth += 1;
      else if (text[j] === ")" && (depth -= 1) === 0) return j;
    }
    return text.length;
  };
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (c === esc && i + 1 < text.length) {
      i += 1;
      if (text[i] !== "\n") {
        token += text[i];
        started = true;
      }
    } else if (c === "'") {
      const end = text.indexOf("'", i + 1);
      const stop = end === -1 ? text.length : end;
      token += text.slice(i + 1, stop);
      started = true;
      i = stop;
    } else if (c === '"') {
      started = true;
      for (i += 1; i < text.length && text[i] !== '"'; i += 1) {
        if (text[i] === esc && i + 1 < text.length) {
          i += 1;
          token += text[i];
        } else if (text[i] === "$" && text[i + 1] === "(") {
          const end = closing(i + 2);
          nested.push(text.slice(i + 2, end));
          i = end;
        } else if (text[i] === "`" && !powershell) {
          const end = text.indexOf("`", i + 1);
          const stop = end === -1 ? text.length : end;
          nested.push(text.slice(i + 1, stop));
          i = stop;
        } else token += text[i];
      }
    } else if (c === "#" && !started) {
      const end = text.indexOf("\n", i);
      i = (end === -1 ? text.length : end) - 1;
    } else if (/[;|&\n()`]/.test(c)) endCommand();
    else if (/[\s<>]/.test(c)) endToken();
    else {
      token += c;
      started = true;
    }
  }
  endCommand();
  for (const part of nested) commands.push(...parseShell(part, powershell));
  return commands;
}

/** Takes heredoc and here-string bodies out; returns the ones fed to a program. */
function splitHeredocs(text) {
  const bodies = [];
  let rest = text.replace(
    /^(.*?)<<-?[ \t]*(['"]?)([A-Za-z_]\w*)\2(.*)\n([\s\S]*?)(?:\n[ \t]*\3[ \t]*(?=\n|$)|$(?![\s\S]))/gm,
    (_, before, _q, _name, after, body) => {
      bodies.push({ line: `${before} ${after}`, body });
      return `${before} ${after}`;
    },
  );
  rest = rest.replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, " HERESTRING ");
  return { rest, bodies };
}

const baseName = (word) => word.replace(/^.*[\\/]/, "").replace(/\.(exe|cmd|bat|ps1)$/i, "").toLowerCase();

/** Drops VAR=x, sudo, npx, `timeout 5` … so the first token is the program. */
function program(tokens) {
  let i = 0;
  while (i < tokens.length) {
    const name = baseName(tokens[i]);
    if (/^\w+=/.test(tokens[i]) || WRAPPERS.test(name)) {
      i += 1;
      while (WRAPPERS.test(name) && i < tokens.length && /^(-|\d+[smh]?$)/.test(tokens[i])) i += 1;
    } else break;
  }
  return { name: tokens[i] ? baseName(tokens[i]) : "", args: tokens.slice(i + 1) };
}

// ---------- git ----------

function checkGit(args) {
  let i = 0;
  while (i < args.length && args[i].startsWith("-")) {
    if (args[i] === "-c" && /^alias\./i.test(args[i + 1] ?? "")) return "a git alias made on the fly";
    i += /^(-C|-c|--git-dir|--work-tree|--namespace)$/.test(args[i]) ? 2 : 1;
  }
  const sub = args[i];
  const rest = args.slice(i + 1);
  const short = (letter) => rest.some((a) => new RegExp(`^-[a-zA-Z]*${letter}`).test(a));
  if (sub === "push" || sub === "send-pack") return "git push";
  if (sub === "stash" && !/^(list|show)$/.test(rest[0] ?? "")) return "git stash";
  if (sub === "reset" && rest.some((a) => /^--har/.test(a))) return "git reset --hard";
  if (sub === "add" || sub === "stage") {
    const everything = rest.some((a) => /^(--all|--update|\.|\.\/|\*|:\/|:)$/.test(a)) || short("[Au]");
    if (everything) return "git add of everything (add your own files by path)";
  }
  if (sub === "commit") {
    const options = rest.slice(0, rest.findIndex((a) => a === "--") === -1 ? undefined : rest.indexOf("--"));
    if (options.some((a) => a === "--all" || /^-[a-ln-zA-Z]*a/.test(a))) return "git commit -a (commit your own files by path)";
  }
  return null;
}

// ---------- .env files ----------

const EXAMPLE = /\.(example|sample|template)$/i;
const ENV_NAMES = [".env", ".env.local", ".env.staging", ".env.production", ".env.development.local"];

export function isEnvPath(path) {
  const name = String(path).replace(/^.*[\\/=:]/, "").replace(/["']/g, "");
  if (EXAMPLE.test(name)) return false;
  if (/^\.env($|\.|rc$)/i.test(name)) return true;
  if (!/^[.*?[]/.test(name) || !/[*?[]/.test(name) || !name.includes(".e")) return false;
  const glob = name.replace(/[.+^${}()|\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
  try {
    return ENV_NAMES.some((n) => new RegExp(`^${glob}$`, "i").test(n));
  } catch {
    return true;
  }
}

/** A quoted or bare .env path inside a script (never `process.env`). */
function scriptReadsEnv(text) {
  const found = text.match(/(?<![\w\])}])\.env(\.[\w-]+)*(?=$|["'`\s),;])/g) ?? [];
  return found.some((path) => !EXAMPLE.test(path));
}

function checkEnv(name, args) {
  if (ENV_SAFE.test(name)) return null;
  const values = [...args];
  if (/^(grep|egrep|rg|select-string|sls)$/.test(name)) {
    const pattern = values.findIndex((a) => !a.startsWith("-"));
    if (pattern !== -1) values.splice(pattern, 1);
  }
  const hit = values.some((a) => (/\s/.test(a) ? INTERPRETERS.test(name) && scriptReadsEnv(a) : isEnvPath(a) || (INTERPRETERS.test(name) && scriptReadsEnv(a))));
  return hit ? "reading a .env file" : null;
}

// ---------- database ----------

const READ_FUNCTIONS =
  /^(count|sum|avg|min|max|coalesce|nullif|greatest|least|round|floor|ceil|abs|length|char_length|octet_length|lower|upper|trim|btrim|ltrim|rtrim|replace|substring|substr|left|right|split_part|concat|concat_ws|format|position|strpos|starts_with|md5|now|age|extract|date_trunc|date_part|date|make_date|make_interval|timezone|cast|exists|in|any|all|some|not|and|or|on|as|by|where|when|then|else|case|from|select|over|filter|within|partition|using|values|union|except|intersect|having|limit|offset|with|recursive|materialized|join|lateral|distinct|between|like|ilike|is|interval|array|row|numeric|decimal|varchar|char|timestamp|timestamptz|time|row_number|rank|dense_rank|lag|lead|first_value|last_value|ntile|percentile_cont|percentile_disc|mode|stddev|variance|bool_and|bool_or|every|unnest|generate_series|cardinality|current_setting|version|obj_description|col_description|format_type|has_\w+_privilege|(to|array|string|json|jsonb|regexp|pg_get|pg_size)_\w+|pg_(total_)?relation_size|pg_table_size|pg_indexes_size|pg_database_size)$/;

/** True only for SQL that surely changes nothing; unknown functions may write. */
export function isReadOnlySql(sql) {
  const clean = String(sql).replace(
    /--[^\n]*|\/\*[\s\S]*?\*\/|\bE'(?:[^'\\]|\\[\s\S]|'')*'|'(?:[^']|'')*'|"(?:[^"]|"")*"|\$(\w*)\$[\s\S]*?\$\1\$/gi,
    (part) => (/^(--|\/\*)/.test(part) ? " " : part.startsWith('"') ? "quoted_name" : "''"),
  ).toLowerCase();
  const statements = clean.split(";").map((s) => s.trim()).filter(Boolean);
  if (!statements.length) return false;
  return statements.every((s) => {
    if (!/^\(*\s*(select|with|explain|show|values|table)\b/.test(s)) return false;
    if (/\b(insert|update|delete|merge|truncate|drop|alter|create|grant|revoke|copy|into|refresh|call)\b/.test(s)) return false;
    return [...s.matchAll(/([a-z_][\w.]*)\s*\(/g)].every(([, fn]) => READ_FUNCTIONS.test(fn.replace(/^pg_catalog\./, "")));
  });
}

const LOCAL_DB = /(^|[@/=\s])(localhost|127\.0\.0\.1|\[::1\])([:/\s]|$)/;

function checkDatabase(name, args) {
  const line = args.join(" ");
  if (/^(psql|pg_restore|pgcli)$/.test(name)) return LOCAL_DB.test(line) ? null : "a direct database connection";
  if (name === "supabase" && /\b(db (push|reset|remote)|migration (up|repair)|link|functions deploy|secrets set)\b/.test(line)) return "a Supabase change";
  if (/^(git|gh|codex|claude|echo|printf|grep|rg|ls|cat|head|tail|sed|wc|diff)$/.test(name)) return null;
  if (name === "drizzle-kit" || /(^|\s)drizzle-kit(\s|$)/.test(line)) return "drizzle-kit (rule 6)";
  if (/^(pnpm|npm|yarn|turbo)$/.test(name) && args.some((a) => /^(db:(migrate|generate|push)|backfill:.+)$/.test(a))) return "a database script";
  if (args.some((a) => /(^|[\\/])scripts[\\/]/.test(a) && /packages[\\/]db[\\/]|^(\.[\\/])?scripts[\\/](charge-fee|copy-store|delete-|import-|launch-)/.test(a) && /\.(ts|mjs|js)$/.test(a) && !/create-test-database/.test(a))) return "a script that writes to the database";
  if (/^(curl|wget|invoke-webrequest|invoke-restmethod|iwr|irm)$/.test(name)) {
    const writes = /(^|\s)(-d|--data\S*|--json|-F|--form\S*|-T|--upload-file|-Body)(\s|=|$)|(-X|--request|-Method)[\s=]*(POST|PUT|PATCH|DELETE)/i.test(line);
    if (/supabase\.(co|com)/i.test(line) && writes) return "a Supabase API write";
  }
  return null;
}

// ---------- entry ----------

export function checkShell(text, powershell = false, depth = 0) {
  if (depth > 4) return "a deeply nested command";
  const { rest, bodies } = splitHeredocs(text.replace(/\r\n/g, "\n"));
  for (const { line, body } of bodies) {
    for (const tokens of parseShell(line, powershell)) {
      const { name } = program(tokens);
      if (SHELLS.test(name)) {
        const reason = checkShell(body, /^(powershell|pwsh)$/.test(name), depth + 1);
        if (reason) return reason;
      }
      if (INTERPRETERS.test(name) && scriptReadsEnv(body)) return "reading a .env file";
      if (name === "psql" && !LOCAL_DB.test(line)) return "a direct database connection";
    }
  }
  for (const tokens of parseShell(rest, powershell)) {
    const { name, args } = program(tokens);
    if (SHELLS.test(name) || name === "eval" || name === "invoke-expression" || name === "iex") {
      const flag = args.findIndex((a) => /^(-\w*c|-command|\/c)$/i.test(a));
      const inner = name === "eval" || /^i/.test(name) ? args.join(" ") : flag === -1 ? "" : args.slice(flag + 1).join(" ");
      const reason = inner && checkShell(inner, !/^(bash|sh|zsh|dash|eval|cmd)$/.test(name), depth + 1);
      if (reason) return reason;
    }
    const reason = (name === "git" && checkGit(args)) || checkEnv(name, args) || checkDatabase(name, args);
    if (reason) return reason;
    // `find … -exec cat .env`, `-exec git push`
    const exec = args.findIndex((a) => /^-(exec|execdir|ok)$/.test(a));
    if (name === "find" && exec !== -1) {
      const inner = program(args.slice(exec + 1));
      if (args.some(isEnvPath) && !ENV_SAFE.test(inner.name)) return "reading a .env file";
      if (inner.name === "git" && checkGit(inner.args)) return checkGit(inner.args);
    }
  }
  return null;
}

export function check(tool, input = {}) {
  if (tool === "Bash" || tool === "PowerShell") return checkShell(String(input.command ?? ""), tool === "PowerShell");
  if (tool === "Read" || tool === "Edit") return isEnvPath(input.file_path ?? "") ? "reading a .env file" : null;
  if (tool === "Grep") return isEnvPath(input.path ?? "") || String(input.glob ?? "").split(/[,{}\s]+/).some(isEnvPath) ? "reading a .env file" : null;
  if (/^mcp__.*supabase.*__/i.test(tool)) {
    const action = tool.replace(/^.*__/, "");
    if (action === "execute_sql") return isReadOnlySql(input.query ?? "") ? null : "a production database write";
    return /^(list_|get_|search_docs$|query_logs$|generate_typescript_types$)/.test(action) ? null : `Supabase ${action}`;
  }
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let reason;
  try {
    let raw = "";
    for await (const chunk of process.stdin) raw += chunk;
    const call = JSON.parse(raw);
    reason = check(call.tool_name, call.tool_input);
  } catch (error) {
    reason = `a call the guard could not read (${error.message})`;
  }
  if (reason) {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          permissionDecision: "ask",
          permissionDecisionReason: `Tallaby guard: ${reason} needs the owner's approval. If it is refused, don't work around it: say what you wanted to do and why.`,
        },
      }),
    );
  }
}
