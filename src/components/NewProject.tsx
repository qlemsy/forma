import { useState, type FormEvent } from "react";
import { CodeXml } from "lucide-react";
import { chatsStore, uid, type Project } from "../lib/store";

const KINDS: Project["kind"][] = ["Game", "Website", "App", "3D model", "Other"];

export function NewProject({ onCreate }: { onCreate: (id: string) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Project["kind"] | null>(null);
  const ready = name.trim() && kind;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !kind) return;
    const id = uid();
    const project = { name: name.trim(), kind };
    chatsStore.set((p) => [{ id, title: project.name, updated: Date.now(), messages: [], project }, ...p]);
    onCreate(id);
  };

  return (
    <div className="flex h-full overflow-y-auto px-4 py-12">
      <form onSubmit={submit} className="m-auto w-full max-w-md space-y-4 rounded-2xl border border-line bg-card p-6">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight">
            <CodeXml size={22} className="text-accent" /> New project
          </h1>
          <p className="mt-1 text-sm text-mute">Name it and pick what you are building to start the chat.</p>
        </div>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder="Project name"
          className="w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-accent"
        />
        <div className="grid grid-cols-6 gap-2">
          {KINDS.map((k, i) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`${i < 3 ? "col-span-2" : "col-span-3"} rounded-lg border py-2 text-sm transition ${kind === k ? "border-accent bg-accent/15 text-accent" : "border-line text-mute hover:text-ink"}`}
            >
              {k}
            </button>
          ))}
        </div>
        <button disabled={!ready} className="w-full rounded-lg bg-accent py-2 text-sm font-semibold text-black disabled:opacity-40">
          Start building
        </button>
      </form>
    </div>
  );
}
