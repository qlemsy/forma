import { ArrowUpRight } from "lucide-react";
import { AUTHOR, CONTACTS } from "../lib/site";

export function About() {
  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <h2 className="text-lg font-semibold">{AUTHOR.name}</h2>
      <div className="text-sm text-mute">qlemsy · Europe</div>
      <p className="mt-3 text-sm">Software and web developer. Creating clean interfaces and open-source tools. Cookies help me work!</p>
      <ul className="mt-4 divide-y divide-line">
        {CONTACTS.map((c) => (
          <li key={c.label}>
            <a href={c.url} target="_blank" rel="noreferrer" className="group flex items-center gap-3 py-2.5 text-sm">
              <span className="w-20 shrink-0 text-mute">{c.label}</span>
              <span className="min-w-0 flex-1 truncate group-hover:text-accent">{c.value}</span>
              <ArrowUpRight size={14} className="shrink-0 text-mute group-hover:text-accent" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
