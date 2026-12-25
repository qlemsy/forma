import type { Script } from "./scripts";

const s = (id: string, title: string, desc: string, lang: string, cat: Script["cat"], file: string, code: string): Script => ({ id, title, desc, lang, cat, file, code });

export const EXTRA_SCRIPTS: Script[] = [
  s("copy-clipboard", "Copy to clipboard", "Copy text with a fallback for older browsers.", "javascript", "JavaScript", "copy.js",
`export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    document.execCommand("copy");
    t.remove();
  }
}`),
  s("deep-clone", "Deep clone and merge", "Clone nested objects and merge them without mutation.", "javascript", "JavaScript", "objects.js",
`export const clone = (o) => structuredClone(o);

export function merge(a, b) {
  const out = { ...a };
  for (const k in b) {
    out[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) ? merge(a[k] ?? {}, b[k]) : b[k];
  }
  return out;
}`),
  s("sleep-queue", "Promise queue with limit", "Run async tasks with a maximum number in parallel.", "javascript", "JavaScript", "queue.js",
`export async function pool(tasks, limit = 3) {
  const results = [];
  let i = 0;
  async function worker() {
    while (i < tasks.length) {
      const n = i++;
      results[n] = await tasks[n]();
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}`),
  s("format-money", "Format money and dates", "Intl helpers for currency, relative time and numbers.", "javascript", "JavaScript", "format.js",
`export const money = (n, cur = "USD", loc = "en-US") =>
  new Intl.NumberFormat(loc, { style: "currency", currency: cur }).format(n);

export const ago = (date, loc = "en") => {
  const s = Math.round((date - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(loc, { numeric: "auto" });
  if (Math.abs(s) < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (Math.abs(s) < 86400) return rtf.format(Math.round(s / 3600), "hour");
  return rtf.format(Math.round(s / 86400), "day");
};`),
  s("dark-scrollbar", "Custom scrollbar", "Thin themed scrollbar for WebKit and Firefox.", "css", "Web", "scrollbar.css",
`* {
  scrollbar-width: thin;
  scrollbar-color: #3a3a40 transparent;
}
*::-webkit-scrollbar { width: 8px; height: 8px; }
*::-webkit-scrollbar-thumb { background: #3a3a40; border-radius: 8px; }
*::-webkit-scrollbar-track { background: transparent; }`),
  s("gradient-text", "Animated gradient text", "Moving gradient fill for headlines.", "css", "Web", "gradient-text.css",
`.gradient-text {
  background: linear-gradient(90deg, #6aa84f, #38bdf8, #a78bfa, #6aa84f);
  background-size: 300% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: flow 6s linear infinite;
}
@keyframes flow {
  to { background-position: 300% 0; }
}`),
  s("tilt-card", "3D tilt card", "A card that tilts toward the cursor.", "javascript", "Web", "tilt.js",
`const card = document.querySelector(".card");
card.style.transition = "transform .15s ease-out";
card.addEventListener("pointermove", (e) => {
  const r = card.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  card.style.transform = "perspective(700px) rotateY(" + x * 14 + "deg) rotateX(" + -y * 14 + "deg) scale(1.03)";
});
card.addEventListener("pointerleave", () => (card.style.transform = ""));`),
  s("modal-dialog", "Modal with <dialog>", "A native modal with backdrop and close on outside click.", "html", "Web", "modal.html",
`<button id="open">Open</button>
<dialog id="dlg">
  <h3>Hello</h3>
  <p>This is a native modal.</p>
  <button id="close">Close</button>
</dialog>
<style>
  dialog { border: 0; border-radius: 16px; padding: 24px; }
  dialog::backdrop { background: rgba(0, 0, 0, .5); backdrop-filter: blur(4px); }
</style>
<script>
  const dlg = document.getElementById("dlg");
  open.onclick = () => dlg.showModal();
  close.onclick = () => dlg.close();
  dlg.onclick = (e) => e.target === dlg && dlg.close();
</script>`),
  s("py-scraper", "Page title scraper", "Fetch a page and print the title and all links.", "python", "Python/Bash", "scrape.py",
`import sys
import requests
from bs4 import BeautifulSoup

url = sys.argv[1]
html = requests.get(url, timeout=15, headers={"User-Agent": "Mozilla/5.0"}).text
soup = BeautifulSoup(html, "html.parser")
print(soup.title.string if soup.title else "No title")
for a in soup.find_all("a", href=True):
    print(a["href"])
# pip install requests beautifulsoup4`),
  s("py-sqlite", "SQLite notes CLI", "Add and list notes in a local SQLite file.", "python", "Python/Bash", "notes.py",
`import sqlite3, sys

db = sqlite3.connect("notes.db")
db.execute("CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, text TEXT, ts DEFAULT CURRENT_TIMESTAMP)")

if len(sys.argv) > 1 and sys.argv[1] == "add":
    db.execute("INSERT INTO notes (text) VALUES (?)", (" ".join(sys.argv[2:]),))
    db.commit()
else:
    for row in db.execute("SELECT id, ts, text FROM notes ORDER BY id DESC"):
        print(row)`),
  s("py-organize", "Sort files by type", "Moves files in a folder into Images, Docs and Other.", "python", "Python/Bash", "organize.py",
`import shutil, sys
from pathlib import Path

root = Path(sys.argv[1])
groups = {"Images": {".png", ".jpg", ".jpeg", ".gif", ".webp"}, "Docs": {".pdf", ".docx", ".txt", ".md"}}
for f in root.iterdir():
    if f.is_file():
        target = next((g for g, e in groups.items() if f.suffix.lower() in e), "Other")
        (root / target).mkdir(exist_ok=True)
        shutil.move(str(f), root / target / f.name)`),
  s("bash-deploy", "Git pull and restart", "Update a project and restart it with pm2.", "bash", "Python/Bash", "deploy.sh",
`#!/usr/bin/env bash
set -euo pipefail
cd "\${1:?Pass the project folder}"
git pull --ff-only
npm ci --omit=dev
npm run build
pm2 restart app || pm2 start npm --name app -- start
echo "Deployed at $(date)"`),
  s("discord-welcome", "Discord welcome message", "Greets new members in a channel with an embed.", "javascript", "Bots", "welcome.js",
`import { Client, GatewayIntentBits, EmbedBuilder } from "discord.js";

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });

client.on("guildMemberAdd", (member) => {
  const ch = member.guild.systemChannel;
  if (!ch) return;
  const embed = new EmbedBuilder()
    .setTitle("Welcome!")
    .setDescription("Glad to see you, " + member.user.username + ".")
    .setColor(0x6aa84f);
  ch.send({ embeds: [embed] });
});

client.login(process.env.TOKEN);`),
  s("tg-buttons", "Telegram inline buttons", "A message with buttons and a callback handler (aiogram).", "python", "Bots", "buttons.py",
`import asyncio
from aiogram import Bot, Dispatcher, F, types
from aiogram.filters import Command
from aiogram.utils.keyboard import InlineKeyboardBuilder

bot = Bot("YOUR_TOKEN")
dp = Dispatcher()

@dp.message(Command("menu"))
async def menu(m: types.Message):
    kb = InlineKeyboardBuilder()
    kb.button(text="Yes", callback_data="yes")
    kb.button(text="No", callback_data="no")
    await m.answer("Do you like it?", reply_markup=kb.as_markup())

@dp.callback_query(F.data.in_({"yes", "no"}))
async def answer(c: types.CallbackQuery):
    await c.message.edit_text("You chose: " + c.data)

asyncio.run(dp.start_polling(bot))`),
  s("mc-fly", "Spigot: /fly toggle", "Toggles flight for the player who runs the command.", "java", "Minecraft", "FlyCommand.java",
`import org.bukkit.command.*;
import org.bukkit.entity.Player;

public class FlyCommand implements CommandExecutor {
    @Override
    public boolean onCommand(CommandSender sender, Command cmd, String label, String[] args) {
        if (!(sender instanceof Player player)) {
            sender.sendMessage("Players only");
            return true;
        }
        boolean on = !player.getAllowFlight();
        player.setAllowFlight(on);
        player.sendMessage(on ? "§aFlight enabled" : "§cFlight disabled");
        return true;
    }
}`),
  s("mc-spawn", "Spigot: set and use /spawn", "Saves a spawn point in config and teleports players to it.", "java", "Minecraft", "SpawnCommand.java",
`import org.bukkit.Location;
import org.bukkit.command.*;
import org.bukkit.entity.Player;
import org.bukkit.plugin.java.JavaPlugin;

public class SpawnCommand implements CommandExecutor {
    private final JavaPlugin plugin;
    public SpawnCommand(JavaPlugin plugin) { this.plugin = plugin; }

    @Override
    public boolean onCommand(CommandSender sender, Command cmd, String label, String[] args) {
        if (!(sender instanceof Player p)) return true;
        if (cmd.getName().equalsIgnoreCase("setspawn")) {
            plugin.getConfig().set("spawn", p.getLocation());
            plugin.saveConfig();
            p.sendMessage("§aSpawn saved");
        } else {
            Location loc = plugin.getConfig().getLocation("spawn");
            if (loc == null) p.sendMessage("§cSpawn is not set");
            else p.teleport(loc);
        }
        return true;
    }
}`),
  s("rbx-leaderboard-kills", "Roblox: kills and deaths counter", "Adds Kills and Deaths to leaderstats and updates them on every kill.", "lua", "Roblox", "KillsDeaths.server.lua",
`local Players = game:GetService("Players")

Players.PlayerAdded:Connect(function(player)
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	stats.Parent = player
	for _, name in { "Kills", "Deaths" } do
		local v = Instance.new("IntValue")
		v.Name = name
		v.Parent = stats
	end

	player.CharacterAdded:Connect(function(char)
		local hum = char:WaitForChild("Humanoid")
		hum.Died:Connect(function()
			stats.Deaths.Value += 1
			local tag = hum:FindFirstChild("creator")
			local killer = tag and tag.Value
			if killer and killer:FindFirstChild("leaderstats") then
				killer.leaderstats.Kills.Value += 1
			end
		end)
	end)
end)`),
  s("rbx-pet-follow", "Roblox: pet that follows the player", "Moves a pet model smoothly behind the character every frame.", "lua", "Roblox", "PetFollow.server.lua",
`local RunService = game:GetService("RunService")
local Players = game:GetService("Players")

local function spawnPet(player, template)
	local pet = template:Clone()
	pet.Parent = workspace
	RunService.Heartbeat:Connect(function()
		local char = player.Character
		local root = char and char:FindFirstChild("HumanoidRootPart")
		if not root or not pet.PrimaryPart then return end
		local goal = root.CFrame * CFrame.new(3, 1, 4)
		pet:PivotTo(pet:GetPivot():Lerp(goal, 0.12))
	end)
end

Players.PlayerAdded:Connect(function(player)
	player.CharacterAdded:Connect(function()
		spawnPet(player, game.ServerStorage.Pet)
	end)
end)`),
  s("rbx-gamepass", "Roblox: game pass check", "Checks that a player owns a game pass and gives a perk.", "lua", "Roblox", "GamePass.server.lua",
`local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")

local PASS_ID = 0 -- put your game pass ID here

Players.PlayerAdded:Connect(function(player)
	local ok, owns = pcall(MarketplaceService.UserOwnsGamePassAsync, MarketplaceService, player.UserId, PASS_ID)
	if ok and owns then
		player.CharacterAdded:Connect(function(char)
			char:WaitForChild("Humanoid").WalkSpeed = 24
		end)
	end
end)

MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player, id, bought)
	if bought and id == PASS_ID then
		player:LoadCharacter()
	end
end)`),
  s("rbx-day-night", "Roblox: day and night cycle", "Moves the sun and changes the sky smoothly over time.", "lua", "Roblox", "DayNight.server.lua",
`local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")

local DAY_LENGTH = 300 -- seconds for a full day

RunService.Heartbeat:Connect(function(dt)
	Lighting.ClockTime = (Lighting.ClockTime + dt * 24 / DAY_LENGTH) % 24
end)`),
  s("rbx-spin-part", "Roblox: spinning and bobbing part", "A collectible that spins and floats using TweenService.", "lua", "Roblox", "SpinPart.server.lua",
`local TweenService = game:GetService("TweenService")
local part = script.Parent

local info = TweenInfo.new(2, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true)
TweenService:Create(part, info, { Position = part.Position + Vector3.new(0, 2, 0) }):Play()

task.spawn(function()
	while true do
		part.CFrame *= CFrame.Angles(0, math.rad(2), 0)
		task.wait()
	end
end)`),
];
