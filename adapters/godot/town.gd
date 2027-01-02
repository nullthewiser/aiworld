# A small world for characters: a marker at each place in the town, and a named figure for whoever is shown.
# Uses the sample bridge script, so the contract lives in one place.
extends Node3D

const Bridge := preload("../../examples/engines/godot/creature_bridge.gd")
const TOWN := "res://../../levels/town.json"

@export var bridge_url := "http://127.0.0.1:8095"
@export var token := ""

var _places := {}
var _characters := {}


func _ready() -> void:
	var town: Variant = JSON.parse_string(FileAccess.get_file_as_string(ProjectSettings.globalize_path(TOWN)))
	for place in (town.places if town is Dictionary else []):
		var at := Vector3(place.x, 0, place.z)
		_places[place.name] = at
		_add_label(place.name, at + Vector3(0, 2.5, 0))
	var bridge := Bridge.new()
	bridge.bridge_url = bridge_url
	bridge.token = token
	bridge.shown.connect(_show)
	bridge.said.connect(_say)
	add_child(bridge)


func _add_label(text: String, at: Vector3) -> Label3D:
	var label := Label3D.new()
	label.text = text
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.position = at
	add_child(label)
	return label


func _show(character_id: String, display_name: String, place: String) -> void:
	if not _characters.has(character_id):
		var figure := MeshInstance3D.new()
		figure.mesh = CapsuleMesh.new()
		add_child(figure)
		var name_label := _add_label(display_name, Vector3.ZERO)
		_characters[character_id] = {"figure": figure, "label": name_label, "name": display_name}
	var who: Dictionary = _characters[character_id]
	var at: Vector3 = _places.get(place, Vector3.ZERO) + Vector3(0, 1, 0)
	who.figure.position = at
	who.label.position = at + Vector3(0, 1.5, 0)
	who.label.text = who.name


func _say(character_id: String, text: String) -> void:
	if _characters.has(character_id):
		var who: Dictionary = _characters[character_id]
		who.label.text = "%s: %s" % [who.name, text]
