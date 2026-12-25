import type { ReactNode } from "react";
import { ArrowUpRight, Code2, EyeOff, KeyRound, Route, ShieldAlert } from "lucide-react";
import { keysStore, useStore } from "../lib/store";
import { AUTHOR, REPO_URL } from "../lib/site";

const ROUTES: [string, string][] = [
  ["Send a message", "Your chat, attached files, your instructions and the model name go to the provider you picked: Anthropic, OpenAI, Google, DeepSeek, Groq, Mistral, xAI or OpenRouter."],
  ["Test a key", "The key goes to the service that issued it."],
  ["Make a 3D model", "Your description and fal key go to fal.ai, which also hosts the finished file."],
  ["Import from GitHub", "The repository address, and your GitHub token if you saved one, go to api.github.com. Public files are downloaded from raw.githubusercontent.com."],
  ["Upload to GitHub", "The project files and your GitHub token go to api.github.com."],
  [
    "Save a project",
      "It stays in this browser and is not sent anywhere.",
  ],
  ["See template previews", "Photos and fonts load from images.unsplash.com, fonts.googleapis.com and fonts.gstatic.com, so those services see your IP address."],
  ["Open a 3D viewer", "The viewer script loads from cdn.jsdelivr.net, which sees your IP address."],
];

function Block({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8 first:mt-0">
      <h3 className="mb-3 flex items-center gap-2 text-[15px] font-semibold">
        <span className="text-mute">{icon}</span>
        {title}
      </h3>
      <div className="rounded-2xl border border-line bg-card p-5 text-sm leading-relaxed text-mute">{children}</div>
    </section>
  );
}

const list = "list-disc space-y-1.5 pl-4 marker:text-accent";

export function Privacy() {
  const keys = useStore(keysStore);
  const saved = Object.values(keys).filter(Boolean).length;
  return (
    <div>
      <Block title="Your keys" icon={<KeyRound size={16} />}>
        <ul className={list}>
          <li>Keys are saved in this browser only. Forma has no accounts and no server that receives them.</li>
          <li>A key is sent only to the service that issued it: when you send a message, test the key or upload.</li>
          <li>Keys are not encrypted on your device. Anyone who can use this browser profile, or an extension that can read this page, can see them.</li>
          <li>Make a separate key for Forma, set a spending limit in the provider's dashboard and delete the key there when you stop using it.</li>
        </ul>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
          <span>{saved ? `${saved} saved in this browser` : "No keys saved in this browser"}</span>
          <button
            disabled={!saved}
            onClick={() => confirm("Remove all saved keys? This cannot be undone.") && keysStore.set({})}
            className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-xs transition hover:border-red-500/60 hover:text-red-400 disabled:opacity-40"
          >
            Remove keys
          </button>
        </div>
      </Block>

      <Block title="Where your data goes" icon={<Route size={16} />}>
        <dl className="divide-y divide-line">
          {ROUTES.map(([action, text]) => (
            <div key={action} className="grid gap-1 py-3 first:pt-0 last:pb-0 md:grid-cols-[11rem_1fr] md:gap-4">
              <dt className="font-medium text-ink">{action}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </Block>

      <Block title="No tracking" icon={<EyeOff size={16} />}>
        <ul className={list}>
          <li>Forma has no analytics, no ads and no tracking scripts, and it sets no cookies.</li>
          <li>Whoever hosts this site can still see ordinary visit logs.</li>
          <li>Each provider handles what you send under its own privacy policy. Free tiers may use it to improve their models, so do not send secrets.</li>
        </ul>
      </Block>

      <Block title="Code from AI and other people" icon={<ShieldAlert size={16} />}>
        <ul className={list}>
          <li>Previews and the Run button use a sandbox that cannot read your keys or chats.</li>
          <li>Code in a sandbox can still load things from the internet. Open downloaded files with the same care as any file from a stranger.</li>
          <li>The Tools section works inside your browser and sends nothing by itself. Ask AI only fills in the message box.</li>
        </ul>
      </Block>

      {REPO_URL && (
        <Block title="Source code" icon={<Code2 size={16} />}>
          Forma is made by{" "}
          <a href={AUTHOR.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">
            {AUTHOR.name}
          </a>
          . You can check every statement on this page yourself.{" "}
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
            Read the code on GitHub <ArrowUpRight size={13} />
          </a>
        </Block>
      )}
    </div>
  );
}
