-- The mod is loaded against a stand-in engine that records what it is asked to do.
local function engine(settings)
  local e = { log = {}, fetches = {}, chat = {}, entities = {}, hooks = {}, emerged = {}, spawn = true }
  local core = {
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
    parse_json = function(value) return value end,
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
