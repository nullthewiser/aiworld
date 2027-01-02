#!/usr/bin/env python3
"""The smallest world adapter: prints what characters do. Copy it to put them in any game or engine.

    BRIDGE_URL=http://127.0.0.1:8095 BRIDGE_WORLD=demo BRIDGE_TOKEN=<secret> python3 adapter.py
"""
import base64
import hashlib
import hmac
import http.client
import json
import os
import time
import urllib.parse
import uuid

BASE = f"{os.environ.get('BRIDGE_URL', 'http://127.0.0.1:8095')}/v1/worlds/{os.environ.get('BRIDGE_WORLD', 'demo')}"


def signature(secret, body):
    """Standard Webhooks headers: the secret signs each request and never travels."""
    message_id, now = str(uuid.uuid4()), str(int(time.time()))
    digest = hmac.new(secret.encode(), f"{message_id}.{now}.{body}".encode(), hashlib.sha256).digest()
    return {"webhook-id": message_id, "webhook-timestamp": now, "webhook-signature": "v1," + base64.b64encode(digest).decode()}


def call(path, body=None):
    text = json.dumps(body) if body else ""
    url = urllib.parse.urlsplit(BASE + path)
    # Only web addresses: the signed request is never read from a file or sent another way.
    kinds = {"http": http.client.HTTPConnection, "https": http.client.HTTPSConnection}
    connection = kinds[url.scheme](url.netloc, timeout=10)
    headers = signature(os.environ["BRIDGE_TOKEN"], text)
    if body:
        headers["Content-Type"] = "application/json"
    try:
        connection.request("POST" if body else "GET", url.path, text.encode() if body else None, headers)
        reply = connection.getresponse()
        answer = reply.read()
        if reply.status >= 300:
            raise RuntimeError(f"the bridge answered {reply.status}")
        return json.loads(answer or "null")
    finally:
        connection.close()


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
