#!/usr/bin/env python3
"""Fail closed on unexpected public source files. Does not inspect personal inputs."""
from pathlib import Path
import hashlib, re
ROOT=Path(__file__).resolve().parents[1]
ALLOW={
 '.gitattributes',
 '.gitignore',
 'CHANGELOG.md',
 'README.md',
 'README.ru.md',
 'requirements.txt',
 'scripts/audit_source.py',
 'scripts/build_classic.py',
 'scripts/build_layout.py',
 'scripts/build_local.py',
 'scripts/make_labels.py',
 'tests/ai_protocol.py',
 'tests/edge_fixtures.py',
 'tests/edge_matrix.py',
 'tests/persistence.py',
 'tests/studio_smoke.py',
 'validator/EdgeMatrix.cs',
 'validator/Program.cs',
 'validator/test.csproj',
 'web/ai-endpoint.css',
 'web/ai-endpoint.html',
 'web/ai-endpoint.js',
 'web/ai.js',
 'web/app.js',
 'web/atelier/app.js',
 'web/atelier/engine.js',
 'web/atelier/fflate-LICENSE.txt',
 'web/atelier/fflate.js',
 'web/atelier/index.html',
 'web/atelier/storage.js',
 'web/atelier/studio.js',
 'web/atelier/style.css',
 'web/bridge.js',
 'web/bulk.js',
 'web/clubs.js',
 'web/credits.html',
 'web/engine.js',
 'web/fflate-LICENSE.txt',
 'web/fflate.js',
 'web/fitting.js',
 'web/forge.css',
 'web/forge.js',
 'web/guard.js',
 'web/guide.css',
 'web/guide.js',
 'web/index.html',
 'web/name-preview.js',
 'web/sheets.js',
 'web/shot.js',
 'web/studio-help.js',
 'web/studio.css',
 'web/style.css',
 'web/transfer.js',
 'web/workbench.css',
 'web/workbench.js',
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
