#!/usr/bin/env python3
"""The smallest world adapter: prints what characters do. Copy it to put them in any game or engine.

    BRIDGE_URL=http://127.0.0.1:8095 BRIDGE_WORLD=demo BRIDGE_TOKEN=<secret> python3 adapter.py
"""
import json
import os
import time
import urllib.request

BASE = f"{os.environ.get('BRIDGE_URL', 'http://127.0.0.1:8095')}/v1/worlds/{os.environ.get('BRIDGE_WORLD', 'demo')}"


def call(path, body=None):
    request = urllib.request.Request(BASE + path, data=json.dumps(body).encode() if body else None)
    request.add_header("Authorization", f"Bearer {os.environ['BRIDGE_TOKEN']}")
    if body:
        request.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(request, timeout=10) as reply:
        return json.loads(reply.read() or "null")


def main():
    names = {}
    call("/events", {"type": "joined", "player": "example"})
    while True:
        for command in call("/commands")["commands"]:
            if command["type"] == "show":
                names[command["characterId"]] = command["name"]
                print(f"{command['name']} is at the {command['near']}", flush=True)
            elif command["type"] == "say":
                print(f"<{names.get(command['characterId'], 'Someone')}> {command['text']}", flush=True)
        time.sleep(2)


if __name__ == "__main__":
    main()
