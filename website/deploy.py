#!/usr/bin/env python3
"""Publish this folder to the Netlify site www.asa-th.com.

The live site was uploaded by drag-and-drop, so Netlify holds files (the
photos in assets/img) that this folder does not. A deploy here sends the
full file list Netlify expects: every file the live site has, with the
files in this folder taking their place. Only files whose content changed
are uploaded; the photos stay as they are.

    python3 website/deploy.py            # preview: prints a draft URL, the live site is untouched
    python3 website/deploy.py --prod     # publishes to www.asa-th.com
    ... --drop=/assets/img/old.jpg       # also takes that file off the site (repeatable)

Before anything is sent it lists the files that will change. A file that
the live site changed after this folder was last synced shows up there too,
which is the cue to sync first (see website/README.md).

The Netlify token is not read here: the session's network proxy adds it to
requests to api.netlify.com. Elsewhere, set NETLIFY_AUTH_TOKEN.
"""
import hashlib
import json
import os
import sys
import time
import urllib.parse
import urllib.request

SITE_ID = "80117d31-b1f1-47db-839a-f9258765b74a"
API = "https://api.netlify.com/api/v1"
HERE = os.path.dirname(os.path.abspath(__file__))
SKIP = {"deploy.py", "README.md"}


def call(method, path, body=None, raw=None):
    headers = {"Authorization": "Bearer " + os.environ.get("NETLIFY_AUTH_TOKEN", "proxy-injected")}
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    elif raw is not None:
        data = raw
        headers["Content-Type"] = "application/octet-stream"
    req = urllib.request.Request(API + path, data=data, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=120) as r:
        text = r.read()
    return json.loads(text) if text else None


def local_files():
    out = {}
    for root, _, names in os.walk(HERE):
        for n in names:
            full = os.path.join(root, n)
            rel = "/" + os.path.relpath(full, HERE).replace(os.sep, "/")
            if rel.lstrip("/") in SKIP or "/." in rel:
                continue
            out[rel] = full
    return out


def main():
    prod = "--prod" in sys.argv
    drop = [a[len("--drop="):] for a in sys.argv if a.startswith("--drop=")]
    live = {f["path"]: f["sha"] for f in call("GET", f"/sites/{SITE_ID}/files")}
    local = local_files()

    files = dict(live)
    by_sha = {}
    changed = []
    for path, full in sorted(local.items()):
        blob = open(full, "rb").read()
        sha = hashlib.sha1(blob).hexdigest()
        by_sha.setdefault(sha, []).append(path)
        if live.get(path) != sha:
            changed.append(("new" if path not in live else "changed", path))
        files[path] = sha
    for path in drop:
        if path in local or path not in live:
            sys.exit(f"--drop={path}: still in this folder, or not on the live site; stopped.")
        del files[path]
        changed.append(("removed", path))

    if not changed:
        print("Nothing differs from the live site.")
        return
    print("Files that will differ from the live site:")
    for kind, path in changed:
        print(f"  {kind:8} {path}")

    deploy = call("POST", f"/sites/{SITE_ID}/deploys",
                  {"files": files, "draft": not prod})
    for sha in deploy.get("required", []):
        for path in by_sha.get(sha, []):
            call("PUT", f"/deploys/{deploy['id']}/files" + urllib.parse.quote(path),
                 raw=open(local[path], "rb").read())
            print("  uploaded", path)
    missing = [s for s in deploy.get("required", []) if s not in by_sha]
    if missing:
        sys.exit(f"Netlify asked for {len(missing)} file(s) this folder does not have; stopped.")

    for _ in range(60):
        state = call("GET", f"/deploys/{deploy['id']}")
        if state["state"] in ("ready", "error"):
            break
        time.sleep(2)
    print("state:", state["state"])
    print("preview:" if not prod else "published:", state.get("deploy_ssl_url") or state.get("ssl_url"))
    print("deploy id:", deploy["id"])


if __name__ == "__main__":
    main()
