import { ROBLOX_SCRIPTS } from "./roblox";
import { EXTRA_SCRIPTS } from "./scripts2";

export interface Script {
  id: string;
  title: string;
  desc: string;
  lang: string;
  cat: "JavaScript" | "Python/Bash" | "Bots" | "Roblox" | "Web" | "Minecraft";
  file: string;
  code: string;
}

const BASE: Script[] = [
  {
    id: "debounce",
    title: "debounce and throttle",
    desc: "Rate-limit calls for search, scroll and resize.",
    lang: "javascript",
    cat: "JavaScript",
    file: "utils.js",
    code: `export function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function throttle(fn, limit = 200) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last >= limit) {
      last = now;
      fn(...args);
    }
  };
}`,
  },
  {
    id: "fetch-retry",
    title: "fetch with retries",
    desc: "A request with a timeout and exponential backoff between attempts.",
    lang: "javascript",
    cat: "JavaScript",
    file: "fetchRetry.js",
    code: `export async function fetchRetry(url, options = {}, retries = 3, timeout = 8000) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, { ...options, signal: ctrl.signal });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.json();
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 2 ** attempt * 500));
    } finally {
      clearTimeout(t);
    }
  }
}`,
  },
  {
    id: "theme-toggle",
    title: "Theme switcher",
    desc: "Dark and light theme with the choice saved in localStorage.",
    lang: "javascript",
    cat: "Web",
    file: "theme.js",
    code: `const root = document.documentElement;
const saved = localStorage.getItem("theme");
const prefersDark = matchMedia("(prefers-color-scheme: dark)").matches;

function setTheme(theme) {
  root.dataset.theme = theme;
  localStorage.setItem("theme", theme);
}

setTheme(saved || (prefersDark ? "dark" : "light"));

document.querySelector("#theme-btn").addEventListener("click", () => {
  setTheme(root.dataset.theme === "dark" ? "light" : "dark");
});`,
  },
  {
    id: "glass-card",
    title: "Glass card",
    desc: "CSS glassmorphism with blur and a thin border.",
    lang: "css",
    cat: "Web",
    file: "glass.css",
    code: `.glass {
  background: rgba(255, 255, 255, 0.08);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);
  transition: transform 0.3s, border-color 0.3s;
}

.glass:hover {
  transform: translateY(-4px);
  border-color: rgba(255, 255, 255, 0.4);
}`,
  },
  {
    id: "rename-files",
    title: "Bulk file rename",
    desc: "Adds a number and prefix to every file in a folder.",
    lang: "python",
    cat: "Python/Bash",
    file: "rename_files.py",
    code: `import sys
from pathlib import Path

folder = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
prefix = sys.argv[2] if len(sys.argv) > 2 else "file"

files = sorted(p for p in folder.iterdir() if p.is_file() and p.name != Path(__file__).name)
for i, p in enumerate(files, start=1):
    new = p.with_name(f"{prefix}_{i:03d}{p.suffix}")
    print(p.name, "->", new.name)
    p.rename(new)`,
  },
  {
    id: "csv-json",
    title: "CSV to JSON",
    desc: "Converts a table into an array of JSON objects.",
    lang: "python",
    cat: "Python/Bash",
    file: "csv_to_json.py",
    code: `import csv
import json
import sys

src, dst = sys.argv[1], sys.argv[2]

with open(src, newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))

with open(dst, "w", encoding="utf-8") as f:
    json.dump(rows, f, ensure_ascii=False, indent=2)

print(f"Done: {len(rows)} rows")`,
  },
  {
    id: "password",
    title: "Password generator",
    desc: "Strong passwords via the secrets module.",
    lang: "python",
    cat: "Python/Bash",
    file: "password.py",
    code: `import secrets
import string

def generate(length: int = 16, symbols: bool = True) -> str:
    alphabet = string.ascii_letters + string.digits
    if symbols:
        alphabet += "!@#$%^&*-_"
    return "".join(secrets.choice(alphabet) for _ in range(length))

if __name__ == "__main__":
    for _ in range(5):
        print(generate())`,
  },
  {
    id: "discord-bot",
    title: "Discord bot with discord.js",
    desc: "A bot with a /ping command. Needs Node.js 18+ and a bot token.",
    lang: "javascript",
    cat: "Bots",
    file: "bot.js",
    code: `// npm i discord.js
import { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder } from "discord.js";

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

const commands = [new SlashCommandBuilder().setName("ping").setDescription("Connection check")].map((c) => c.toJSON());
await new REST({ version: "10" }).setToken(TOKEN).put(Routes.applicationCommands(CLIENT_ID), { body: commands });

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
client.on("interactionCreate", async (i) => {
  if (i.isChatInputCommand() && i.commandName === "ping") await i.reply("Pong!");
});
client.once("ready", () => console.log("Bot logged in as", client.user.tag));
client.login(TOKEN);`,
  },
  {
    id: "telegram-bot",
    title: "Telegram bot with aiogram",
    desc: "A bot with a /start command and echo replies.",
    lang: "python",
    cat: "Bots",
    file: "tg_bot.py",
    code: `# pip install aiogram
import asyncio
import os

from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import Message

dp = Dispatcher()

@dp.message(CommandStart())
async def start(m: Message):
    await m.answer("Hi! Send me something.")

@dp.message()
async def echo(m: Message):
    await m.answer(m.text or "I only understand text")

async def main():
    await dp.start_polling(Bot(os.environ["BOT_TOKEN"]))

asyncio.run(main())`,
  },
  {
    id: "roblox-leaderstats",
    title: "Roblox: leaderboard",
    desc: "Creates Coins in leaderstats when a player joins. Put it in ServerScriptService.",
    lang: "lua",
    cat: "Roblox",
    file: "Leaderstats.server.lua",
    code: `local Players = game:GetService("Players")

Players.PlayerAdded:Connect(function(player)
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	stats.Parent = player

	local coins = Instance.new("IntValue")
	coins.Name = "Coins"
	coins.Value = 0
	coins.Parent = stats
end)`,
  },
  {
    id: "backup",
    title: "Folder backup",
    desc: "Archives a folder to tar.gz with the date in the name.",
    lang: "bash",
    cat: "Python/Bash",
    file: "backup.sh",
    code: `#!/usr/bin/env bash
set -euo pipefail

SRC="\${1:?Specify the folder to back up}"
DEST="\${2:-$HOME/backups}"
mkdir -p "$DEST"

NAME="$(basename "$SRC")-$(date +%Y-%m-%d_%H-%M).tar.gz"
tar -czf "$DEST/$NAME" -C "$(dirname "$SRC")" "$(basename "$SRC")"
echo "Saved: $DEST/$NAME"`,
  },
];

const MORE: Script[] = [
  {
    id: "use-local-storage",
    title: "React hook useLocalStorage",
    desc: "State that survives a page reload.",
    lang: "typescript",
    cat: "JavaScript",
    file: "useLocalStorage.ts",
    code: `import { useEffect, useState } from "react";

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);

  return [value, setValue] as const;
}`,
  },
  {
    id: "reveal",
    title: "Reveal blocks on scroll",
    desc: "IntersectionObserver and a CSS transition for smooth sections.",
    lang: "javascript",
    cat: "Web",
    file: "reveal.js",
    code: `// CSS: .rv{opacity:0;transform:translateY(18px);transition:.7s}  .rv.in{opacity:1;transform:none}
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("in")),
  { threshold: 0.12 },
);
document.querySelectorAll(".rv").forEach((el) => io.observe(el));`,
  },
  {
    id: "express-api",
    title: "REST API with Express",
    desc: "An in-memory task list: GET, POST, DELETE.",
    lang: "javascript",
    cat: "JavaScript",
    file: "server.js",
    code: `// npm i express
import express from "express";

const app = express();
app.use(express.json());

let todos = [];
let nextId = 1;

app.get("/todos", (_req, res) => res.json(todos));

app.post("/todos", (req, res) => {
  const todo = { id: nextId++, text: String(req.body.text || ""), done: false };
  todos.push(todo);
  res.status(201).json(todo);
});

app.delete("/todos/:id", (req, res) => {
  todos = todos.filter((t) => t.id !== Number(req.params.id));
  res.sendStatus(204);
});

app.listen(3000, () => console.log("http://localhost:3000"));`,
  },
  {
    id: "fastapi",
    title: "FastAPI: mini service",
    desc: "Validation via pydantic and auto docs at /docs.",
    lang: "python",
    cat: "Python/Bash",
    file: "main.py",
    code: `# pip install fastapi uvicorn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI()
items: dict[int, dict] = {}

class Item(BaseModel):
    name: str
    price: float

@app.post("/items/{item_id}")
def create(item_id: int, item: Item):
    items[item_id] = item.model_dump()
    return items[item_id]

@app.get("/items/{item_id}")
def read(item_id: int):
    if item_id not in items:
        raise HTTPException(404, "Not found")
    return items[item_id]

# run: uvicorn main:app --reload`,
  },
  {
    id: "guess",
    title: "Guess the number",
    desc: "A console game in Python in 15 lines.",
    lang: "python",
    cat: "Python/Bash",
    file: "guess.py",
    code: `import random

secret = random.randint(1, 100)
tries = 0

while True:
    try:
        n = int(input("Number from 1 to 100: "))
    except ValueError:
        print("Enter a whole number")
        continue
    tries += 1
    if n < secret:
        print("Higher")
    elif n > secret:
        print("Lower")
    else:
        print(f"Guessed in {tries} tries!")
        break`,
  },
  {
    id: "mc-heal",
    title: "Spigot: /heal command",
    desc: "A plugin with a command that heals the player. Also needs plugin.yml (below) and the Spigot/Paper API.",
    lang: "java",
    cat: "Minecraft",
    file: "HealPlugin.java",
    code: `package me.example.heal;

import org.bukkit.command.Command;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;

public class HealPlugin extends JavaPlugin {
    @Override
    public boolean onCommand(CommandSender sender, Command cmd, String label, String[] args) {
        if (!cmd.getName().equalsIgnoreCase("heal")) return false;
        if (!(sender instanceof Player player)) {
            sender.sendMessage("Players only");
            return true;
        }
        player.setHealth(20.0);
        player.setFoodLevel(20);
        player.sendMessage("§aYou have been healed");
        return true;
    }
}

/* plugin.yml:
name: HealPlugin
version: 1.0
main: me.example.heal.HealPlugin
api-version: "1.21"
commands:
  heal:
    description: Restore health
    permission: heal.use
*/`,
  },
  {
    id: "mc-join",
    title: "Spigot: join message",
    desc: "A listener for PlayerJoinEvent.",
    lang: "java",
    cat: "Minecraft",
    file: "JoinPlugin.java",
    code: `package me.example.join;

import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerJoinEvent;
import org.bukkit.plugin.java.JavaPlugin;

public class JoinPlugin extends JavaPlugin implements Listener {
    @Override
    public void onEnable() {
        getServer().getPluginManager().registerEvents(this, this);
    }

    @EventHandler
    public void onJoin(PlayerJoinEvent e) {
        e.setJoinMessage("§a+ §f" + e.getPlayer().getName() + " joined the server");
    }
}`,
  },
];

export const SCRIPTS: Script[] = [...BASE, ...ROBLOX_SCRIPTS, ...MORE, ...EXTRA_SCRIPTS];

export const SCRIPT_CATS = ["All", "JavaScript", "Python/Bash", "Bots", "Roblox", "Web", "Minecraft"] as const;
