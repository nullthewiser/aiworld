-- The starter town. town.json is a copy of levels/town.json, so the block world and the 3D Town agree.
local core = core or minetest
local dir = core.get_modpath("creature_bridge")
local file = assert(io.open(dir .. "/town.json", "r"))
local town = core.parse_json(file:read("*a"))
file:close()

local HALF, SKY = 15, 7
local colors = { grass = "#4f8a3a", road = "#55585c", water = "#3a7bd5", wood = "#8a5a33",
  leaves = "#2f6f3a", roof = "#a33b2f", stone = "#9a948a" }
for name, color in pairs(colors) do
  core.register_node("creature_bridge:" .. name, {
    description = "Creature town " .. name, tiles = { "creature.png^[colorize:" .. color .. ":220" },
    groups = { cracky = 3, oddly_breakable_by_hand = 1 },
  })
end

local s = core.settings:get("creature_bridge.town_origin")
local origin = core.string_to_pos("(" .. (s or "0,10,0") .. ")") or { x = 0, y = 10, z = 0 }

-- Coordinates are relative to the origin; y = 0 is where characters stand.
local function fill(name, x1, x2, y1, y2, z1, z2)
  local node = { name = name == "air" and "air" or "creature_bridge:" .. name }
  for x = x1, x2 do
    for y = y1, y2 do
      for z = z1, z2 do
        core.set_node({ x = origin.x + x, y = origin.y + y, z = origin.z + z }, node)
      end
    end
  end
end

local shapes = {}
function shapes.lodge(x, z)
  fill("wood", x - 2, x + 2, 0, 2, z - 2, z + 2)
  fill("air", x - 1, x + 1, 0, 2, z - 1, z + 1)
  fill("air", x, x, 0, 1, z - 2, z - 2)
  fill("roof", x - 2, x + 2, 3, 3, z - 2, z + 2)
end
function shapes.grove(x, z)
  for _, at in ipairs({ { -2, -2 }, { 2, -1 }, { 0, 2 } }) do
    local tx, tz = x + at[1], z + at[2]
    fill("leaves", tx - 1, tx + 1, 3, 4, tz - 1, tz + 1)
    fill("wood", tx, tx, 0, 3, tz, tz)
  end
end
function shapes.pond(x, z) fill("water", x - 3, x + 3, -1, -1, z - 3, z + 3) end
function shapes.dam(x, z) fill("stone", x - 3, x + 3, 0, 1, z + 2, z + 2) end

local function build()
  fill("air", -HALF, HALF, 0, SKY, -HALF, HALF)
  fill("grass", -HALF, HALF, -1, -1, -HALF, HALF)
  for _, prop in ipairs(town.scenery or {}) do
    if prop.model:match("^road_") then fill("road", prop.x - 1, prop.x + 1, -1, -1, prop.z - 1, prop.z + 1) end
  end
  for _, place in ipairs(town.places) do
    if shapes[place.name] then shapes[place.name](place.x, place.z) end
  end
  core.log("action", "[creature_bridge] town built")
end

-- Building replaces what is there, so it only happens when asked for, and only once per world.
local storage = core.get_mod_storage()
if core.settings:get("creature_bridge.build_town") == "true" and storage:get_int("built") ~= 1 then
  core.after(0, function()
    local low = { x = origin.x - HALF, y = origin.y - 1, z = origin.z - HALF }
    local high = { x = origin.x + HALF, y = origin.y + SKY, z = origin.z + HALF }
    core.emerge_area(low, high, function(_, _, left)
      if left > 0 then return end
      build()
      storage:set_int("built", 1)
    end)
  end)
end

-- Where a character stands at a place.
return function(name)
  for _, place in ipairs(town.places) do
    if place.name == name then return { x = origin.x + place.x, y = origin.y, z = origin.z + place.z } end
  end
  return origin
end
