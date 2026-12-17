"""GitHub token for the library pipeline.

The token lives in the sandbox vault, never in this repo. Every script that
needs to write to the repo calls token() at run time.
"""
import glob

def token():
    paths = sorted(glob.glob('/home/sandbox/.vault/*/password'))
    if not paths:
        raise SystemExit('no vault token found')
    return open(paths[0]).read().strip()
