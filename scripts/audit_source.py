#!/usr/bin/env python3
"""Fail closed on unexpected public source files. Does not inspect personal inputs."""
from pathlib import Path
import hashlib, re
ROOT=Path(__file__).resolve().parents[1]
ALLOW={
 '.gitignore','.gitattributes','README.md','README.ru.md','requirements.txt',
 'scripts/audit_source.py','scripts/build_classic.py','scripts/build_layout.py','scripts/build_local.py','scripts/make_labels.py',
 'tests/edge_matrix.py','tests/edge_fixtures.py','web/name-preview.js','validator/EdgeMatrix.cs','tests/studio_smoke.py','tests/persistence.py','tests/ai_protocol.py','validator/Program.cs','validator/test.csproj',
 'web/app.js','web/bridge.js','web/credits.html','web/engine.js','web/fflate-LICENSE.txt','web/fflate.js','web/guide.js','web/guide.css',
 'web/fitting.js','web/ai.js','web/ai-endpoint.html','web/ai-endpoint.css','web/ai-endpoint.js','web/bulk.js','web/clubs.js','web/studio.css','CHANGELOG.md','web/index.html','web/sheets.js','web/style.css','web/workbench.css','web/workbench.js',
}
found=set()
for p in ROOT.rglob('*'):
    rel=p.relative_to(ROOT).as_posix()
    if rel.startswith('.git/') or rel=='.git': continue
    if p.is_symlink(): raise SystemExit('Unexpected symlink: '+rel)
    if p.is_dir(): continue
    found.add(rel)
    if rel not in ALLOW: raise SystemExit('Unexpected file in SOURCE tree: '+rel)
    raw=p.read_bytes()
    try: content=raw.decode('utf-8')
    except UnicodeDecodeError: raise SystemExit('Not a UTF-8 text file: '+rel)
    if '\x00' in content: raise SystemExit('Binary data in '+rel)
    if rel.startswith('web/') and re.search(r'[A-Za-z0-9+/=]{160,}',content):
        raise SystemExit('Possible encoded game data in '+rel)
    if rel.startswith('web/') and re.search(r'data:image/[^\s,]+,\s*[A-Za-z0-9+/=]{16,}',content):
        raise SystemExit('Possible embedded image in '+rel)
    print(hashlib.sha256(raw).hexdigest(),rel)
if found!=ALLOW: raise SystemExit('Missing source files: '+', '.join(sorted(ALLOW-found)))
print('PASS: expected source-only UTF-8 files; no embedded image payload detected.')
