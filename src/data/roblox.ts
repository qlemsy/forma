import type { Script } from "./scripts";

const r = (id: string, title: string, desc: string, file: string, code: string): Script => ({
  id: `rbx-${id}`,
  title: `Roblox: ${title}`,
  desc,
  lang: "lua",
  cat: "Roblox",
  file,
  code,
});

export const ROBLOX_SCRIPTS: Script[] = [
  r("kill", "kill brick", "Lava or a trap: touching it sets health to zero. Script inside a Part.", "KillBrick.server.lua",
`local part = script.Parent

part.Touched:Connect(function(hit)
	local humanoid = hit.Parent and hit.Parent:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid.Health = 0
	end
end)`),
  r("coin", "respawning coin", "Picks a coin into leaderstats and brings it back after 5 seconds. Script inside a Part.", "Coin.server.lua",
`local coin = script.Parent
local Players = game:GetService("Players")
local VALUE, RESPAWN = 1, 5
local taken = false

coin.Touched:Connect(function(hit)
	if taken then return end
	local player = Players:GetPlayerFromCharacter(hit.Parent)
	local stats = player and player:FindFirstChild("leaderstats")
	if not stats then return end

	taken = true
	stats.Coins.Value += VALUE
	coin.Transparency = 1
	coin.CanTouch = false
	task.wait(RESPAWN)
	coin.Transparency = 0
	coin.CanTouch = true
	taken = false
end)`),
  r("datastore", "saving coins", "Loads and saves Coins through DataStore, including when the server shuts down.", "SaveData.server.lua",
`local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local store = DataStoreService:GetDataStore("PlayerData_v1")

local function load(player)
	local stats = player:WaitForChild("leaderstats")
	local ok, data = pcall(function()
		return store:GetAsync("u_" .. player.UserId)
	end)
	if ok and data then
		stats.Coins.Value = data.Coins or 0
	end
end

local function save(player)
	local stats = player:FindFirstChild("leaderstats")
	if not stats then return end
	local ok, err = pcall(function()
		store:SetAsync("u_" .. player.UserId, { Coins = stats.Coins.Value })
	end)
	if not ok then
		warn("Save failed:", err)
	end
end

Players.PlayerAdded:Connect(load)
Players.PlayerRemoving:Connect(save)
game:BindToClose(function()
	for _, p in Players:GetPlayers() do
		save(p)
	end
end)`),
  r("shop", "shop via RemoteEvent", "Server-side purchase check: the client cannot fake the price or balance. The BuyItem RemoteEvent lives in ReplicatedStorage.", "Shop.server.lua",
`local RS = game:GetService("ReplicatedStorage")
local buy = RS:WaitForChild("BuyItem")

local ITEMS = { Sword = 100, Speed = 250, Jump = 150 }

buy.OnServerEvent:Connect(function(player, itemName)
	if typeof(itemName) ~= "string" then return end
	local price = ITEMS[itemName]
	if not price then return end

	local coins = player.leaderstats.Coins
	if coins.Value < price then return end

	coins.Value -= price
	player:SetAttribute("Owns_" .. itemName, true)
end)`),
  r("sprint", "sprint on Shift", "LocalScript in StarterPlayerScripts. Speeds of 16 and 28.", "Sprint.client.lua",
`local UIS = game:GetService("UserInputService")
local Players = game:GetService("Players")
local WALK, RUN = 16, 28

local function humanoid()
	local char = Players.LocalPlayer.Character
	return char and char:FindFirstChildOfClass("Humanoid")
end

UIS.InputBegan:Connect(function(input, processed)
	if processed or input.KeyCode ~= Enum.KeyCode.LeftShift then return end
	local h = humanoid()
	if h then h.WalkSpeed = RUN end
end)

UIS.InputEnded:Connect(function(input)
	if input.KeyCode ~= Enum.KeyCode.LeftShift then return end
	local h = humanoid()
	if h then h.WalkSpeed = WALK end
end)`),
  r("doublejump", "double jump", "LocalScript in StarterPlayerScripts.", "DoubleJump.client.lua",
`local UIS = game:GetService("UserInputService")
local player = game:GetService("Players").LocalPlayer
local hum, used = nil, false

local function onChar(char)
	hum = char:WaitForChild("Humanoid")
	used = false
	hum.StateChanged:Connect(function(_, state)
		if state == Enum.HumanoidStateType.Landed then
			used = false
		end
	end)
end

if player.Character then onChar(player.Character) end
player.CharacterAdded:Connect(onChar)

UIS.JumpRequest:Connect(function()
	if hum and not used and hum:GetState() == Enum.HumanoidStateType.Freefall then
		used = true
		hum:ChangeState(Enum.HumanoidStateType.Jumping)
	end
end)`),
  r("checkpoint", "obby checkpoints", "A Checkpoints folder in Workspace with SpawnLocations inside. You respawn at the last one.", "Checkpoints.server.lua",
`local Players = game:GetService("Players")

for _, cp in workspace:WaitForChild("Checkpoints"):GetChildren() do
	if cp:IsA("SpawnLocation") then
		cp.Touched:Connect(function(hit)
			local player = Players:GetPlayerFromCharacter(hit.Parent)
			if player then
				player.RespawnLocation = cp
			end
		end)
	end
end`),
  r("rounds", "round system", "Waiting for players, countdown and timer. Read the text from ReplicatedStorage.RoundStatus on the client.", "Rounds.server.lua",
`local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")

local status = RS:FindFirstChild("RoundStatus")
if not status then
	status = Instance.new("StringValue")
	status.Name = "RoundStatus"
	status.Parent = RS
end

local MIN_PLAYERS, INTERMISSION, ROUND = 2, 15, 120

while true do
	while #Players:GetPlayers() < MIN_PLAYERS do
		status.Value = "Waiting for players…"
		task.wait(1)
	end
	for t = INTERMISSION, 1, -1 do
		status.Value = "Starting in " .. t
		task.wait(1)
	end
	-- teleport players to the arena here
	for t = ROUND, 1, -1 do
		status.Value = "Round: " .. t .. " s"
		task.wait(1)
	end
	status.Value = "Round over"
	task.wait(3)
end`),
  r("sword", "sword with damage", "Script inside a Tool with a Handle part. Cooldown and protection against double damage per swing.", "Sword.server.lua",
`local tool = script.Parent
local handle = tool:WaitForChild("Handle")
local DAMAGE, COOLDOWN = 25, 0.6
local last, hitThis = 0, {}

tool.Activated:Connect(function()
	if os.clock() - last < COOLDOWN then return end
	last = os.clock()
	table.clear(hitThis)

	local conn = handle.Touched:Connect(function(part)
		local hum = part.Parent and part.Parent:FindFirstChildOfClass("Humanoid")
		if hum and part.Parent ~= tool.Parent and not hitThis[hum] then
			hitThis[hum] = true
			hum:TakeDamage(DAMAGE)
		end
	end)
	task.wait(0.4)
	conn:Disconnect()
end)`),
  r("daily", "daily reward", "Gives 100 coins every 24 hours, the time is kept in DataStore.", "DailyReward.server.lua",
`local Players = game:GetService("Players")
local DS = game:GetService("DataStoreService"):GetDataStore("DailyReward_v1")
local DAY, REWARD = 24 * 60 * 60, 100

Players.PlayerAdded:Connect(function(player)
	local key = "u_" .. player.UserId
	local ok, last = pcall(DS.GetAsync, DS, key)
	if not ok then return end

	local now = os.time()
	if not last or now - last >= DAY then
		pcall(DS.SetAsync, DS, key, now)
		player:WaitForChild("leaderstats").Coins.Value += REWARD
	end
end)`),
  r("dropper", "tycoon dropper", "Script inside a dropper Part: drops a cube every 2 seconds with its price in the Value attribute.", "Dropper.server.lua",
`local dropper = script.Parent
local Debris = game:GetService("Debris")
local VALUE, INTERVAL = 5, 2

while true do
	local p = Instance.new("Part")
	p.Size = Vector3.new(1, 1, 1)
	p.Color = Color3.fromRGB(255, 200, 0)
	p.Material = Enum.Material.Neon
	p.Position = dropper.Position - Vector3.new(0, dropper.Size.Y / 2 + 1, 0)
	p:SetAttribute("Value", VALUE)
	p.Parent = workspace
	Debris:AddItem(p, 15)
	task.wait(INTERVAL)
end`),
  r("collector", "tycoon collector", "Script inside a collector Part. The OwnerUserId attribute holds the tycoon owner.", "Collector.server.lua",
`local collector = script.Parent
local Players = game:GetService("Players")

collector.Touched:Connect(function(hit)
	local value = hit:GetAttribute("Value")
	if not value then return end
	hit:Destroy()

	local owner = Players:GetPlayerByUserId(collector:GetAttribute("OwnerUserId") or 0)
	local stats = owner and owner:FindFirstChild("leaderstats")
	if stats then
		stats.Coins.Value += value
	end
end)`),
  r("dig", "digging with a random find", "A ProximityPrompt at the dig site: finds with rarity weights and a cooldown per spot.", "Dig.server.lua",
`local prompt = script.Parent:WaitForChild("ProximityPrompt")

local LOOT = {
	{ name = "Pottery shard", weight = 60, value = 5 },
	{ name = "Coin", weight = 25, value = 20 },
	{ name = "Amphora", weight = 10, value = 80 },
	{ name = "Golden mask", weight = 5, value = 500 },
}

local function roll()
	local total = 0
	for _, l in LOOT do total += l.weight end
	local r = math.random() * total
	for _, l in LOOT do
		r -= l.weight
		if r <= 0 then return l end
	end
	return LOOT[1]
end

local busy = false
prompt.Triggered:Connect(function(player)
	if busy then return end
	busy = true
	prompt.Enabled = false
	task.wait(2)

	local item = roll()
	local stats = player:FindFirstChild("leaderstats")
	if stats then stats.Coins.Value += item.value end
	print(player.Name, "found", item.name)

	task.wait(5)
	prompt.Enabled = true
	busy = false
end)`),
  r("museum", "museum passive income", "Pays coins for exhibits every second. Exhibits: an Exhibits folder on the player with rarity StringValues.", "MuseumIncome.server.lua",
`local Players = game:GetService("Players")
local INCOME = { Common = 1, Rare = 5, Epic = 20 }

while true do
	task.wait(1)
	for _, player in Players:GetPlayers() do
		local stats = player:FindFirstChild("leaderstats")
		local exhibits = player:FindFirstChild("Exhibits")
		if stats and exhibits then
			local sum = 0
			for _, e in exhibits:GetChildren() do
				sum += INCOME[e.Value] or 0
			end
			stats.Coins.Value += sum
		end
	end
end`),
  r("steal", "stealing an item", "A ProximityPrompt on an item of another base: the thief becomes the new owner. Attributes OwnerUserId and Value.", "Steal.server.lua",
`local item = script.Parent
local prompt = item:WaitForChild("ProximityPrompt")

prompt.Triggered:Connect(function(thief)
	local ownerId = item:GetAttribute("OwnerUserId")
	if ownerId == thief.UserId then return end

	item:SetAttribute("OwnerUserId", thief.UserId)
	thief:SetAttribute("Carrying", item:GetAttribute("Value") or 0)
	-- next, weld the item to the thief and carry it to their base
end)`),
  r("npc", "enemy that chases the player", "Script inside an NPC model with a Humanoid and HumanoidRootPart.", "EnemyChase.server.lua",
`local npc = script.Parent
local hum = npc:WaitForChild("Humanoid")
local root = npc:WaitForChild("HumanoidRootPart")
local Players = game:GetService("Players")
local RANGE, DAMAGE = 60, 10

local function nearest()
	local best, dist = nil, RANGE
	for _, p in Players:GetPlayers() do
		local c = p.Character
		local r = c and c:FindFirstChild("HumanoidRootPart")
		local h = c and c:FindFirstChildOfClass("Humanoid")
		if r and h and h.Health > 0 then
			local d = (r.Position - root.Position).Magnitude
			if d < dist then best, dist = r, d end
		end
	end
	return best, dist
end

while hum.Health > 0 do
	local target, dist = nearest()
	if target then
		hum:MoveTo(target.Position)
		if dist < 5 then
			target.Parent.Humanoid:TakeDamage(DAMAGE)
			task.wait(1)
		end
	end
	task.wait(0.2)
end`),
  r("tween-ui", "smooth UI window", "LocalScript in a ScreenGui with a Frame and an OpenButton: the window appears with a spring.", "TweenUI.client.lua",
`local TweenService = game:GetService("TweenService")
local gui = script.Parent
local frame = gui:WaitForChild("Frame")
local button = gui:WaitForChild("OpenButton")

frame.AnchorPoint = Vector2.new(0.5, 0.5)
frame.Position = UDim2.fromScale(0.5, 0.5)
frame.Visible = false

local info = TweenInfo.new(0.35, Enum.EasingStyle.Back, Enum.EasingDirection.Out)

button.MouseButton1Click:Connect(function()
	frame.Size = UDim2.fromScale(0, 0)
	frame.Visible = true
	TweenService:Create(frame, info, { Size = UDim2.fromScale(0.4, 0.5) }):Play()
end)`),
  r("teleport", "teleport to another place", "A pad with Touched that sends the player to another Place. Insert your own PlaceId.", "TeleportPad.server.lua",
`local TeleportService = game:GetService("TeleportService")
local Players = game:GetService("Players")
local PLACE_ID = 0 -- insert the place ID

script.Parent.Touched:Connect(function(hit)
	local player = Players:GetPlayerFromCharacter(hit.Parent)
	if player then
		TeleportService:Teleport(PLACE_ID, player)
	end
end)`),
];
