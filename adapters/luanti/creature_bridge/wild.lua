-- Wild creatures that wander near players. Off unless creature_bridge.wild = true in minetest.conf.
local core = core or minetest
if core.settings:get("creature_bridge.wild") ~= "true" then return end

local limit = tonumber(core.settings:get("creature_bridge.wild_limit")) or 6
local alive = 0

local function wander(self)
  local turn = math.random() * math.pi * 2
  local speed = math.random() < 0.4 and 0 or 1
  self.object:set_velocity({ x = math.cos(turn) * speed, y = -4, z = math.sin(turn) * speed })
  self.object:set_yaw(turn)
end

core.register_entity("creature_bridge:wild", {
  initial_properties = { visual = "cube", textures = { "creature.png", "creature.png", "creature.png", "creature.png", "creature.png", "creature.png" },
    visual_size = { x = 0.5, y = 0.5 }, collisionbox = { -0.25, -0.25, -0.25, 0.25, 0.25, 0.25 },
    physical = true, static_save = false, nametag = "Wild creature" },
  on_activate = function(self)
    alive = alive + 1
    self.age, self.next_turn = 0, 0
  end,
  on_deactivate = function() alive = alive - 1 end,
  on_step = function(self, dtime)
    self.age = self.age + dtime
    if self.age > 300 then return self.object:remove() end
    self.next_turn = self.next_turn - dtime
    if self.next_turn <= 0 then
      self.next_turn = 3
      wander(self)
    end
  end,
})

local function spawn_near(player)
  local at = player:get_pos()
  local pos = { x = at.x + math.random(-12, 12), y = at.y + 2, z = at.z + math.random(-12, 12) }
  local node = core.get_node_or_nil(pos)
  if node and node.name == "air" then core.add_entity(pos, "creature_bridge:wild") end
end

local waited = 0
core.register_globalstep(function(dtime)
  waited = waited + dtime
  if waited < 10 then return end
  waited = 0
  for _, player in ipairs(core.get_connected_players()) do
    if alive >= limit then return end
    spawn_near(player)
  end
end)
