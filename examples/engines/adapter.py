#!/usr/bin/env python3
"""The smallest world adapter: prints what characters do. Copy it to put them in any game or engine.

    BRIDGE_URL=http://127.0.0.1:8095 BRIDGE_WORLD=demo BRIDGE_TOKEN=<secret> python3 adapter.py
"""
import base64
import hashlib
import hmac
import json
import os
import time
import urllib.request
import uuid

BASE = f"{os.environ.get('BRIDGE_URL', 'http://127.0.0.1:8095')}/v1/worlds/{os.environ.get('BRIDGE_WORLD', 'demo')}"


def signature(secret, body):
    """Standard Webhooks headers: the secret signs each request and never travels."""
    message_id, now = str(uuid.uuid4()), str(int(time.time()))
    digest = hmac.new(secret.encode(), f"{message_id}.{now}.{body}".encode(), hashlib.sha256).digest()
    return {"webhook-id": message_id, "webhook-timestamp": now, "webhook-signature": "v1," + base64.b64encode(digest).decode()}


def call(path, body=None):
    text = json.dumps(body) if body else ""
    request = urllib.request.Request(BASE + path, data=text.encode() if body else None)
    for name, value in signature(os.environ["BRIDGE_TOKEN"], text).items():
        request.add_header(name, value)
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
