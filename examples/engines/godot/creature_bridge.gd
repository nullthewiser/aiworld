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
		_request.request("%s/v1/worlds/%s/commands" % [bridge_url, world], ["Authorization: Bearer %s" % token])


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
