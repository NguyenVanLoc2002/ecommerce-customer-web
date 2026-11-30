"""Export Playwright action timing without DOM, URLs, network, or argument data."""
import json
import re
import sys
import zipfile

source, destination = sys.argv[1:]
actions = []
with zipfile.ZipFile(source) as archive:
    for filename in archive.namelist():
        if not filename.endswith(".trace"):
            continue
        pending = {}
        with archive.open(filename) as stream:
            for line in stream:
                event = json.loads(line)
                call = event.get("callId")
                if event.get("type") == "before":
                    method = event.get("method", "")
                    if not re.fullmatch(r"[A-Za-z][A-Za-z0-9]{0,40}", method):
                        continue
                    action = {"method": method, "startMs": event["startTime"]}
                    actions.append(action)
                    pending[call] = action
                elif event.get("type") == "after" and call in pending:
                    action = pending.pop(call)
                    action["durationMs"] = round(event["endTime"] - action["startMs"], 1)
                    action["error"] = bool(event.get("error"))
with open(destination, "w", encoding="utf-8") as stream:
    json.dump(actions, stream, indent=2)
