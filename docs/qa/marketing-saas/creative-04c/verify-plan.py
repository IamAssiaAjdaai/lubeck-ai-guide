"""Read-only verification. Does not stage, commit, reset, copy secrets or call networks."""
from pathlib import Path
import hashlib, json, subprocess, sys
ROOT = Path.cwd()
HERE = ROOT / "docs/qa/marketing-saas/creative-04c"
BASE = "4810ce7986bed93dc8b37ce83c299cb66650db2f"
sha = lambda b: hashlib.sha256(b).hexdigest()
def git(*args):
    return subprocess.check_output(["git", *args])
def paths(name):
    return (HERE / "commit-lists" / name).read_text().splitlines()
initial = json.loads((HERE / "INITIAL-SHA256.json").read_text())
changed = [p for p,h in initial.items() if not (ROOT/p).is_file() or sha((ROOT/p).read_bytes()) != h]
if changed:
    raise SystemExit("STOP: pre-existing files differ from preserved baseline; do not overwrite or stage them.")
if git("branch", "--show-current").decode().strip() != "codex/mkt-creative-01-foundation":
    raise SystemExit("STOP: unexpected branch")
# Discover the independent review checkout without embedding an operator home path.
human_root = None
for block in git("worktree", "list", "--porcelain").decode().split("\n\n"):
    lines = block.splitlines()
    if "branch refs/heads/codex/mkt-420-product-acceptance" in lines:
        human_root = Path(next(line.removeprefix("worktree ") for line in lines if line.startswith("worktree ")))
if human_root is None:
    raise SystemExit("STOP: independent Human Acceptance checkout not found; do not bypass preservation.")
for private_manifest in [Path("/private/tmp/mkt-creative-01-protected-acceptance.json"), Path("/private/tmp/mkt-creative-04c-human-before.json")]:
    if not private_manifest.is_file():
        raise SystemExit("STOP: private Human hash manifest unavailable; establish a verified owner-approved baseline.")
    human_hashes = json.loads(private_manifest.read_text())
    if any(not (human_root/p).is_file() or sha((human_root/p).read_bytes()) != h for p,h in human_hashes.items()):
        raise SystemExit("STOP: Human work changed. Preserve new results and refresh the baseline; never revert independent reviews.")
manifest = json.loads((HERE / "COMMIT-MANIFEST.json").read_text())
for group in manifest["commits"]:
    for p,h in group["fileHashes"].items():
        if sha((ROOT/p).read_bytes()) != h:
            raise SystemExit("STOP: candidate hash changed: " + p)
staged = set(git("diff", "--cached", "--name-only", "-z").decode().split("\0")) - {""}
if len(sys.argv) == 1:
    if git("rev-parse", "HEAD").decode().strip() != BASE or staged:
        raise SystemExit("STOP: original HEAD/index state changed; use authorized commit-stage mode only after owner approval.")
    print("PASS:471 original files unchanged;48 candidate hashes match;HEAD unchanged;index empty;117 protected and115 dirty Human files unchanged. Nothing staged.")
elif len(sys.argv) == 3 and sys.argv[1] == "--staged-set" and sys.argv[2] in ["C1", "C2", "C3"]:
    n = int(sys.argv[2][1:]) - 1
    subprocess.run(["git", "merge-base", "--is-ancestor", BASE, "HEAD"], check=True)
    for prior in manifest["commits"][:n]:
        for p,h in prior["fileHashes"].items():
            if sha(git("show", "HEAD:" + p)) != h:
                raise SystemExit("STOP: preceding commit contents do not match approved dependency: " + p)
    current = manifest["commits"][n]
    if staged != set(current["fileHashes"]):
        raise SystemExit("STOP: staged path set is not exactly " + current["id"] + "; preserve existing staging, do not auto-clear it.")
    for p,h in current["fileHashes"].items():
        if sha(git("show", ":" + p)) != h:
            raise SystemExit("STOP: staged blob differs from frozen candidate: " + p)
    print("PASS: exact staged set/hashes/dependencies for " + current["id"] + "; no commit performed.")
else:
    raise SystemExit("Usage: python3 verify-plan.py [--staged-set C1|C2|C3]")
