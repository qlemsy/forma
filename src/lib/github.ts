const API = "https://api.github.com";

const base64 = (data: string | Uint8Array) => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
};

async function call(token: string, path: string, method: string, body: unknown) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok) return data;
  if (res.status === 401) throw new Error("GitHub rejected the token. Check it and try again.");
  if (res.status === 403 || res.status === 404) throw new Error(`The token has no permission to do this. It needs the "repo" scope, or "public_repo" for a public repository. (${data.message ?? res.status})`);
  if (res.status === 422) throw new Error("GitHub did not accept this name. A repository with it may already exist.");
  throw new Error(`GitHub error ${res.status}: ${data.message ?? ""}`);
}

export async function uploadToGitHub(token: string, name: string, isPrivate: boolean, files: Record<string, string | Uint8Array>) {
  const repo = await call(token, "/user/repos", "POST", { name, private: isPrivate, description: "Created with Forma" });
  try {
    for (const [path, data] of Object.entries(files))
      await call(token, `/repos/${repo.full_name}/contents/${path}`, "PUT", { message: `Add ${path}`, content: base64(data) });
  } catch (e) {
    throw new Error(`The repository ${repo.full_name} was created, but the upload did not finish. ${(e as Error).message}`);
  }
  return repo.html_url as string;
}
