-- What other mods can use. Add creature_bridge to your mod's optional_depends, then call these.
local api = { version = 1, places = {}, on_show = {}, on_say = {} }

--- Gives a place a position, or adds one of your own.
function api.register_place(name, pos) api.places[name] = pos end
--- fn(characterId, name, pos) runs when a character appears.
function api.register_on_show(fn) api.on_show[#api.on_show + 1] = fn end
--- fn(characterId, name, text) runs when a character speaks.
function api.register_on_say(fn) api.on_say[#api.on_say + 1] = fn end
--- Used by this mod to tell the others.
function api.run(list, ...)
  for _, fn in ipairs(list) do fn(...) end
end

return api
