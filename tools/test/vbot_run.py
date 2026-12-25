# runs the Node playtime bot for Vesper (tools/test/vbot.mjs) from the suite
import subprocess, os, sys
r = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vbot.mjs')], capture_output=True, text=True)
print(r.stdout + r.stderr)
sys.exit(r.returncode)
