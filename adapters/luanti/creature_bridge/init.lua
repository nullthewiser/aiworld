-- Luanti adapter. Add to minetest.conf:
--   secure.http_mods = creature_bridge
--   creature_bridge.url, creature_bridge.world, creature_bridge.token
local core = core or minetest
-- The town works without the bridge, so it loads first.
local spot = dofile(core.get_modpath("creature_bridge") .. "/town.lua")
local http = core.request_http_api()
local url = core.settings:get("creature_bridge.url") or "http://127.0.0.1:8095"
local world = core.settings:get("creature_bridge.world") or "luanti"
local token = core.settings:get("creature_bridge.token")
if not http or not token then
  core.log("warning", "[creature_bridge] off: needs secure.http_mods and creature_bridge.token")
  return
end

local base = url .. "/v1/worlds/" .. world
local headers = { "Authorization: Bearer " .. token, "Content-Type: application/json" }
local names, objects = {}, {}

core.register_entity("creature_bridge:character", {
  initial_properties = { visual = "cube", textures = { "creature.png", "creature.png", "creature.png", "creature.png", "creature.png", "creature.png" },
    visual_size = { x = 0.8, y = 0.8 }, static_save = false },
})

-- Places come from the town; a world can override them with creature_bridge.place_<name> = x,y,z
local function place(name)
  local s = core.settings:get("creature_bridge.place_" .. name)
  return (s and core.string_to_pos("(" .. s .. ")")) or spot(name)
end

local function run(c)
  if c.type == "show" then
    names[c.characterId] = c.name
    local pos = place(c.near)
    core.forceload_block(pos, true)
    core.emerge_area(pos, pos, function(_, _, left)
      if left > 0 then return end
      if objects[c.characterId] then objects[c.characterId]:remove() end
      local obj = core.add_entity(pos, "creature_bridge:character")
      if obj then
        obj:set_properties({ nametag = c.name })
        objects[c.characterId] = obj
        core.log("action", "[creature_bridge] showing " .. c.name)
      end
    end)
  elseif c.type == "say" then
    local who = names[c.characterId] or "Someone"
    core.chat_send_all("<" .. who .. "> " .. c.text)
    core.log("action", "[creature_bridge] " .. who .. " said " .. c.text)
  end
end

local function event(kind, player)
  http.fetch({ url = base .. "/events", method = "POST", extra_headers = headers,
    data = core.write_json({ type = kind, player = player:get_player_name() }) }, function() end)
end
core.register_on_joinplayer(function(p) event("joined", p) end)
core.register_on_leaveplayer(function(p) event("left", p) end)

local waiting, elapsed = false, 0
core.register_globalstep(function(dtime)
  elapsed = elapsed + dtime
  if waiting or elapsed < 2 then return end
  waiting, elapsed = true, 0
  http.fetch({ url = base .. "/commands", timeout = 10, extra_headers = headers }, function(res)
    waiting = false
    if not res.succeeded or res.code ~= 200 then return end
    local body = core.parse_json(res.data)
    for _, c in ipairs(body and body.commands or {}) do run(c) end
  end)
end)
