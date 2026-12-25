import JSZip from "jszip";

export interface Entry {
  path: string;
  size: number;
  read: () => Promise<string>;
}
export interface Source {
  name: string;
  entries: Entry[];
  note?: string;
}

export const MAX_FILE = 200 * 1024;
export const MAX_TOTAL = 400 * 1024;

const SKIP_DIR = /(^|\/)(node_modules|\.git|dist|build|out|\.next|\.nuxt|coverage|vendor|target|venv|\.venv|__pycache__|\.idea|\.vscode|bin|obj)\//;
const SKIP_FILE = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|poetry\.lock|composer\.lock|\.DS_Store|\.env(\.(?!example$)[\w.-]+)?)$/i;
const BINARY =
  /\.(png|jpe?g|gif|webp|avif|ico|bmp|tiff?|psd|pdf|zip|rar|7z|gz|tar|mp[34]|webm|mov|avi|wav|ogg|flac|woff2?|ttf|otf|eot|exe|dll|so|dylib|class|jar|pyc|o|a|wasm|glb|gltf|fbx|blend|db|sqlite|rbxl|rbxm|map|min\.js|min\.css)$/i;

const SECRET = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(sk-[\w-]{20,}|gsk_\w{20,}|ghp_\w{30,}|github_pat_\w{30,}|AIza[\w-]{35}|xai-\w{30,}|AKIA[0-9A-Z]{16})\b/;

const hasSecret = (text: string) => SECRET.test(text);
export const tokensOf = (bytes: number) => Math.ceil(bytes / 4);

function usable(entries: Entry[]) {
  return entries
    .filter((e) => e.size <= MAX_FILE && !SKIP_DIR.test(e.path) && !SKIP_FILE.test(e.path) && !BINARY.test(e.path))
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** A folder or archive usually wraps everything in one directory: drop it from the paths. */
function unwrap(entries: Entry[]) {
  const top = entries[0]?.path.split("/")[0];
  if (!top || !entries.every((e) => e.path.startsWith(`${top}/`))) return { entries, top: "" };
  return { entries: entries.map((e) => ({ ...e, path: e.path.slice(top.length + 1) })), top };
}

/** Smallest and most telling files first, until the budget is spent. */
export function preselect(entries: Entry[], budget = 30_000) {
  const rank = (p: string) =>
    /^(readme|package\.json|tsconfig|vite\.config|next\.config|cargo\.toml|go\.mod|requirements\.txt|pyproject)/i.test(p) ? 0 : /^(src|app|lib)\//.test(p) ? 1 : /\.(md|txt|svg|csv)$/i.test(p) ? 3 : 2;
  const chosen = new Set<string>();
  let left = budget;
  for (const e of [...entries].sort((a, b) => rank(a.path) - rank(b.path) || a.size - b.size)) {
    const cost = tokensOf(e.size);
    if (cost > left) continue;
    chosen.add(e.path);
    left -= cost;
  }
  return chosen;
}

export async function fromZip(file: File): Promise<Source> {
  if (file.size > 30 * 1024 * 1024) throw new Error("The archive is larger than 30 MB");
  const zip = await JSZip.loadAsync(file).catch(() => {
    throw new Error("This is not a readable ZIP archive");
  });
  const entries = Object.values(zip.files)
    .filter((f) => !f.dir)
    .map((f) => ({
      path: f.name,
      // JSZip keeps the unpacked size here but does not declare it.
      size: (f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0,
      read: () => f.async("string"),
    }));
  return { name: file.name.replace(/\.zip$/i, ""), entries: usable(unwrap(entries).entries) };
}

export function fromFolder(files: File[]): Source {
  const entries = files.map((f) => ({ path: f.webkitRelativePath || f.name, size: f.size, read: () => f.text() }));
  const { entries: inner, top } = unwrap(entries);
  return { name: top || "folder", entries: usable(inner) };
}

export function parseRepo(input: string) {
  const m = /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|git@github\.com:)?(?!github\.com\/)([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/tree\/([^/?#]+)(?:\/([^?#]+?))?)?\/?$/.exec(input.trim());
  return m ? { owner: m[1], repo: m[2], branch: m[3], folder: m[4] } : null;
}

export async function fromGitHub(input: string, token?: string): Promise<Source> {
  const repo = parseRepo(input);
  if (!repo) throw new Error("Enter an address such as https://github.com/owner/repo");
  const base = `https://api.github.com/repos/${repo.owner}/${repo.repo}`;
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const get = async <T>(url: string) => {
    const res = await fetch(url, { headers }).catch(() => {
      throw new Error("Network error: could not reach GitHub");
    });
    if (res.status === 404) throw new Error(token ? "Repository or branch not found, or the token has no access to it" : "Repository or branch not found. A private one needs a GitHub token in Settings");
    if (res.status === 401) throw new Error("GitHub rejected the token saved in Settings");
    if (res.status === 403 || res.status === 429) throw new Error("GitHub's request limit is reached. Save a GitHub token in Settings, or wait an hour");
    if (!res.ok) throw new Error(`GitHub error ${res.status}`);
    return (await res.json()) as T;
  };

  const branch = repo.branch ?? (await get<{ default_branch: string }>(base)).default_branch;
  const tree = await get<{ tree: { path: string; type: string; size?: number; sha: string }[]; truncated: boolean }>(`${base}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
  const prefix = repo.folder ? `${repo.folder}/` : "";

  const entries = tree.tree
    .filter((t) => t.type === "blob" && t.path.startsWith(prefix))
    .map((t) => ({
      path: t.path.slice(prefix.length),
      size: t.size ?? 0,
      read: async () => {
        // Raw files do not count against the API limit; private ones are only served by the API.
        const url = token ? `${base}/git/blobs/${t.sha}` : `https://raw.githubusercontent.com/${repo.owner}/${repo.repo}/${encodeURIComponent(branch)}/${t.path.split("/").map(encodeURIComponent).join("/")}`;
        const res = await fetch(url, token ? { headers: { ...headers, Accept: "application/vnd.github.raw+json" } } : undefined);
        if (!res.ok) throw new Error(`Could not download ${t.path} (${res.status})`);
        return res.text();
      },
    }));
  return { name: repo.repo, entries: usable(entries), note: tree.truncated ? "The repository is very large, so GitHub returned only part of its files." : undefined };
}

/** Packs the chosen files into one text attachment. Files that look like they hold secrets are reported instead, unless allowed. */
export async function bundle(name: string, entries: Entry[], allowed: string[]) {
  const tooBig = new Error("The chosen files are larger than 400 KB together. Choose fewer.");
  if (entries.reduce((n, e) => n + e.size, 0) > MAX_TOTAL) throw tooBig;
  const parts: string[] = [];
  const paths: string[] = [];
  const secrets: string[] = [];
  for (let i = 0; i < entries.length; i += 8) {
    const batch = entries.slice(i, i + 8);
    const texts = await Promise.all(batch.map((e) => e.read()));
    texts.forEach((text, j) => {
      const { path } = batch[j];
      if (text.includes("\0")) return;
      if (hasSecret(text) && !allowed.includes(path)) return secrets.push(path);
      paths.push(path);
      parts.push(`=== ${path} ===\n${text}`);
    });
  }
  if (secrets.length) return { secrets };
  const text = `Project "${name}", ${paths.length} files.\n\nFiles:\n${paths.join("\n")}\n\n${parts.join("\n\n")}`;
  if (text.length > MAX_TOTAL) throw tooBig;
  return {
    secrets,
    attachment: {
      name: `${name} (${paths.length} ${paths.length === 1 ? "file" : "files"})`,
      kind: "text" as const,
      mime: "text/plain",
      text,
      tokens: Math.ceil(text.length / 4),
    },
  };
}
