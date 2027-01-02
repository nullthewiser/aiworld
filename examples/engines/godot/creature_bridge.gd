# Godot 4: add as a Node, set the three values, and connect to `shown` and `said`.
extends Node

signal shown(character_id: String, display_name: String, place: String)
signal said(character_id: String, text: String)

@export var bridge_url := "http://127.0.0.1:8095"
@export var world := "godot"
@export var token := ""

var _request := HTTPRequest.new()


func _ready() -> void:
	add_child(_request)
	_request.timeout = 10.0
	_request.request_completed.connect(_on_commands)
	var timer := Timer.new()
	timer.wait_time = 2.0
	timer.autostart = true
	timer.timeout.connect(_poll)
	add_child(timer)


func _poll() -> void:
	# A request still under way is left to finish.
	if _request.get_http_client_status() == HTTPClient.STATUS_DISCONNECTED:
		_request.request("%s/v1/worlds/%s/commands" % [bridge_url, world], _signature(""))


# Standard Webhooks headers: the secret signs each request and never travels.
func _signature(body: String) -> PackedStringArray:
	var id := "%d-%d" % [Time.get_ticks_usec(), randi()]
	var now := str(int(Time.get_unix_time_from_system()))
	var digest := Crypto.new().hmac_digest(HashingContext.HASH_SHA256, token.to_utf8_buffer(), ("%s.%s.%s" % [id, now, body]).to_utf8_buffer())
	return ["webhook-id: %s" % id, "webhook-timestamp: %s" % now, "webhook-signature: v1,%s" % Marshalls.raw_to_base64(digest)]


func _on_commands(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	if result != HTTPRequest.RESULT_SUCCESS or code != 200:
		return
	var reply: Variant = JSON.parse_string(body.get_string_from_utf8())
	if not reply is Dictionary:
		return
	for command in reply.get("commands", []):
		if command.type == "show":
			shown.emit(command.characterId, command.name, command.near)
		elif command.type == "say":
			said.emit(command.characterId, command.text)
