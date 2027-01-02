-- The mod is loaded against a stand-in engine that records what it is asked to do.
local function engine(settings)
  local e = { log = {}, fetches = {}, chat = {}, entities = {}, hooks = {}, emerged = {}, spawn = true }
  e.nodes, e.defs, e.stored, e.later, e.town = {}, {}, {}, {}, {
    places = { { name = "lodge", x = 8, z = -6 }, { name = "grove", x = -8, z = -6 }, { name = "pond", x = -8, z = 8 },
      { name = "dam", x = 8, z = 8 }, { name = "cave", x = 0, z = 12 } },
    scenery = { { model = "road_straight.glb", x = 3, z = 1 }, { model = "bench.glb", x = -4, z = -1 } },
  }
  local core = {
    get_modpath = function() return "creature_bridge" end,
    register_node = function(name, def) e.defs[name] = def end,
    set_node = function(p, node) e.nodes[p.x .. "," .. p.y .. "," .. p.z] = node.name end,
    after = function(_, f) e.later[#e.later + 1] = f end,
    get_mod_storage = function()
      return { get_int = function(_, k) return e.stored[k] or 0 end, set_int = function(_, k, v) e.stored[k] = v end }
    end,
    settings = { get = function(_, key) return settings[key] end },
    log = function(level, message) e.log[#e.log + 1] = level .. " " .. message end,
    register_entity = function(name, def) e.entity = { name = name, def = def } end,
    string_to_pos = function(text)
      local x, y, z = text:match("^%((-?%d+),(-?%d+),(-?%d+)%)$")
      return x and { x = tonumber(x), y = tonumber(y), z = tonumber(z) }
    end,
    forceload_block = function() end,
    emerge_area = function(pos, _, done)
      e.emerged[#e.emerged + 1] = pos
      done(pos, nil, 1)
      done(pos, nil, 0)
    end,
    add_entity = function(pos)
      if not e.spawn then return nil end
      local object = { pos = pos }
      function object:set_properties(p) self.nametag = p.nametag end
      function object:remove() self.removed = true end
      e.entities[#e.entities + 1] = object
      return object
    end,
    chat_send_all = function(text) e.chat[#e.chat + 1] = text end,
    write_json = function(value) return value end,
    parse_json = function(value) if type(value) == "string" then return e.town end return value end,
    register_on_joinplayer = function(f) e.hooks.join = f end,
    register_on_leaveplayer = function(f) e.hooks.leave = f end,
    register_globalstep = function(f) e.hooks.step = f end,
  }
  if settings.http ~= false then
    core.request_http_api = function()
      return { fetch = function(request, done) e.fetches[#e.fetches + 1] = { request = request, done = done } end }
    end
  else
    core.request_http_api = function() return nil end
  end
  return e, core
end

local function load(settings, global)
  local e, core = engine(settings)
  _G.core, _G.minetest = nil, nil
  _G[global or "core"] = core
  dofile("creature_bridge/init.lua")
  return e
end

-- Waits for the next poll and answers it.
local function answer(e, reply)
  e.hooks.step(2)
  e.fetches[#e.fetches].done(reply)
end

local function commands(...)
  return { succeeded = true, code = 200, data = { commands = { ... } } }
end

describe("creature_bridge", function()
  local token = { ["creature_bridge.token"] = "t" }
  after_each(function() _G.core, _G.minetest = nil, nil end)

  it("stays off without a token or http access", function()
    for _, settings in ipairs({ {}, { ["creature_bridge.token"] = "t", http = false } }) do
      local e = load(settings)
      assert.is_nil(e.hooks.step)
      assert.matches("off", e.log[1])
    end
  end)

  it("also runs where the engine is still called minetest", function()
    local e = load(token, "minetest")
    assert.are.equal("creature_bridge:character", e.entity.name)
  end)

  it("reports players coming and going", function()
    local e = load({ ["creature_bridge.token"] = "t", ["creature_bridge.url"] = "http://b", ["creature_bridge.world"] = "w" })
    local player = { get_player_name = function() return "sam" end }
    e.hooks.join(player)
    e.hooks.leave(player)
    assert.are.equal("http://b/v1/worlds/w/events", e.fetches[1].request.url)
    assert.are.same({ type = "joined", player = "sam" }, e.fetches[1].request.data)
    assert.are.equal("left", e.fetches[2].request.data.type)
    e.fetches[1].done()
  end)

  it("polls every two seconds, one request at a time", function()
    local e = load(token)
    e.hooks.step(1)
    assert.are.equal(0, #e.fetches)
    e.hooks.step(1)
    e.hooks.step(5)
    assert.are.equal(1, #e.fetches)
    assert.are.equal("http://127.0.0.1:8095/v1/worlds/luanti/commands", e.fetches[1].request.url)
  end)

  it("ignores failed and empty answers", function()
    local e = load(token)
    answer(e, { succeeded = false })
    answer(e, { succeeded = true, code = 500 })
    answer(e, { succeeded = true, code = 200 })
    answer(e, { succeeded = true, code = 200, data = {} })
    assert.are.equal(0, #e.entities + #e.chat)
  end)

  it("shows a character at its place and replaces it when it moves", function()
    local e = load({ ["creature_bridge.token"] = "t", ["creature_bridge.place_park"] = "1,2,3" })
    local show = { type = "show", characterId = "a", name = "Pip", near = "park" }
    answer(e, commands(show))
    answer(e, commands(show))
    assert.are.same({ x = 1, y = 2, z = 3 }, e.entities[1].pos)
    assert.are.equal("Pip", e.entities[2].nametag)
    assert.is_true(e.entities[1].removed)
  end)

  it("uses a default spot for an unknown place and copes with a failed spawn", function()
    local e = load(token)
    e.spawn = false
    answer(e, commands({ type = "show", characterId = "a", name = "Pip", near = "nowhere" }, { type = "dance" }))
    assert.are.same({ x = 0, y = 10, z = 0 }, e.emerged[1])
    assert.are.equal(0, #e.entities)
  end)

  it("says lines under the character's name", function()
    local e = load(token)
    answer(e, commands(
      { type = "say", characterId = "a", text = "hi" },
      { type = "show", characterId = "a", name = "Pip", near = "x" },
      { type = "say", characterId = "a", text = "again" }))
    assert.are.same({ "<Someone> hi", "<Pip> again" }, e.chat)
  end)
end)

describe("other mods", function()
  after_each(function() _G.core, _G.minetest, _G.creature_bridge = nil, nil, nil end)

  it("can move a place and hear who appears and what they say", function()
    local e = load({ ["creature_bridge.token"] = "t" })
    local heard = {}
    _G.creature_bridge.register_place("pond", { x = 1, y = 2, z = 3 })
    _G.creature_bridge.register_on_show(function(id, name) heard[#heard + 1] = id .. " " .. name end)
    _G.creature_bridge.register_on_say(function(_, name, text) heard[#heard + 1] = name .. " " .. text end)
    answer(e, commands({ type = "show", characterId = "a", name = "Birch", near = "pond" },
      { type = "say", characterId = "a", text = "hi" }))
    assert.are.same({ x = 1, y = 2, z = 3 }, e.entities[1].pos)
    assert.are.same({ "a Birch", "Birch hi" }, heard)
  end)
end)

describe("creature town", function()
  after_each(function() _G.core, _G.minetest = nil, nil end)
  local function node(e, x, y, z) return e.nodes[x .. "," .. y .. "," .. z] end
  local function run(e) for _, f in ipairs(e.later) do f() end end

  it("is not built unless asked for", function()
    local e = load({})
    assert.are.equal(0, #e.later)
  end)

  it("builds the four places and the roads once", function()
    local e = load({ ["creature_bridge.build_town"] = "true" })
    run(e)
    assert.are.equal("creature_bridge:roof", node(e, 8, 13, -6))
    assert.are.equal("air", node(e, 8, 10, -8))
    assert.are.equal("creature_bridge:wood", node(e, -8, 10, -4))
    assert.are.equal("creature_bridge:water", node(e, -8, 9, 8))
    assert.are.equal("creature_bridge:stone", node(e, 8, 10, 10))
    assert.are.equal("creature_bridge:road", node(e, 3, 9, 1))
    assert.are.equal("creature_bridge:grass", node(e, -4, 9, -1))
    assert.are.equal("air", node(e, 0, 10, 12))
    assert.is_not_nil(e.defs["creature_bridge:leaves"])
    assert.are.equal(1, e.stored.built)
  end)

  it("does not build over a world that already has it", function()
    local e, core = engine({ ["creature_bridge.build_town"] = "true" })
    e.stored.built = 1
    _G.core = core
    dofile("creature_bridge/init.lua")
    assert.are.equal(0, #e.later)
  end)

  it("can be moved, and characters stand at its places", function()
    local e = load({ ["creature_bridge.token"] = "t", ["creature_bridge.town_origin"] = "100,20,0" })
    answer(e, commands({ type = "show", characterId = "a", name = "Birch", near = "lodge" },
      { type = "show", characterId = "b", name = "Fern", near = "nowhere" }))
    assert.are.same({ x = 108, y = 20, z = -6 }, e.entities[1].pos)
    assert.are.same({ x = 100, y = 20, z = 0 }, e.entities[2].pos)
  end)

  it("falls back to the usual spot when the origin is not a position", function()
    local e = load({ ["creature_bridge.token"] = "t", ["creature_bridge.town_origin"] = "here" })
    answer(e, commands({ type = "show", characterId = "a", name = "Birch", near = "pond" }))
    assert.are.same({ x = -8, y = 10, z = 8 }, e.entities[1].pos)
  end)
end)
