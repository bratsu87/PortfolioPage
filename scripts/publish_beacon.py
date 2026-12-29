"""Publish fingerprints only. This job never executes downloaded JavaScript."""
import base64
import json
import os
import subprocess
import time
import urllib.request
from check_beacon import download, digest, PIN, ROOT, SITE, NoRedirect

FILE = "beacon-releases.json"


def releases(raw):
    doc = json.loads(raw)
    if set(doc) != {"approved", "blocked"} or not 1 <= len(doc["approved"]) <= 3:
        raise ValueError("Invalid release list")
    for key in ("approved", "blocked"):
        if not isinstance(doc[key], list) or not all(PIN.fullmatch(h) for h in doc[key]):
            raise ValueError("Invalid SHA-384")
    if set(doc["blocked"]).intersection(doc["approved"]):
        raise ValueError("Blocked version in release list")
    return doc


def next_release(old, candidate, rollback):
    versions, blocked = old["approved"], old["blocked"]
    if rollback:
        if len(versions) < 2:
            raise ValueError("No older release")
        return {"approved": versions[1:], "blocked": blocked + [versions[0]]}
    if not PIN.fullmatch(candidate) or candidate in blocked:
        raise ValueError("Invalid or previously rolled-back version")
    if candidate == versions[0]:
        return old
    if candidate in versions:
        raise ValueError("Unexpected upstream downgrade")
    return {"approved": [candidate, *versions[:2]], "blocked": blocked}


def api(path, method="GET", data=None):
    cmd = ["gh", "api", "repos/bratsu87/PortfolioPage/" + path, "-X", method]
    if data is not None:
        cmd.extend(["--input", "-"])
    return json.loads(subprocess.check_output(cmd, input=json.dumps(data).encode() if data else None, timeout=40))


def published():
    with urllib.request.build_opener(NoRedirect).open(
            urllib.request.Request(SITE + "/" + FILE + "?check=" + str(time.time_ns()),
                headers={"User-Agent": "PortfolioMetrics/1.0 (+https://brandontsueda.com/)",
                         "Accept": "application/json", "Cache-Control": "no-cache"}), timeout=12) as res:
        return releases(res.read(8192))


def main():
    rollback = os.environ.get("ROLLBACK") == "true"
    candidate = os.environ.get("CANDIDATE", "")
    current = api("contents/" + FILE + "?ref=main")
    old = releases(base64.b64decode(current["content"]))
    if old != releases((ROOT / FILE).read_bytes()):
        raise RuntimeError("Release list changed while checking")
    if not rollback and digest(download()) != candidate:
        raise RuntimeError("Independent vendor downloads disagree")
    new = next_release(old, candidate, rollback)
    if api("git/ref/heads/main")["object"]["sha"] != os.environ["GITHUB_SHA"]:
        raise RuntimeError("Main changed during validation. Retry on the new revision.")
    if old != new:
        raw = (json.dumps(new, indent=2) + "\n").encode()
        api("contents/" + FILE, "PUT", {
            "branch": "main", "sha": current["sha"],
            "message": ("Roll back" if rollback else "Approve") + " portfolio beacon " + new["approved"][0][:16],
            "content": base64.b64encode(raw).decode()})
    elif published() == new:
        print("Published fingerprint is current. No changes.")
        return
    # GITHUB_TOKEN commits don't implicitly rebuild branch-based Pages.
    api("pages/builds", "POST")
    for _ in range(24):
        time.sleep(10)
        if published() == new:
            print("Published and verified", new["approved"][0])
            return
    raise RuntimeError("Pages did not publish the expected manifest")


if __name__ == "__main__":
    main()
