"""Validate a built Chrome Web Store archive, including all manifest entry points."""
from pathlib import Path
import json
import struct
import zipfile

archive = Path(__file__).resolve().parents[1] / 'extension' / 'dist.zip'
with zipfile.ZipFile(archive) as package:
    names = set(package.namelist())
    assert 'manifest.json' in names, 'manifest.json must be at archive root'
    assert not any(n.startswith('dist/') or '.test.' in n for n in names)
    manifest = json.loads(package.read('manifest.json'))
    assert manifest['manifest_version'] == 3
    assert manifest['minimum_chrome_version'] == '127'
    required = [manifest['background']['service_worker'], manifest['action']['default_popup'], manifest['options_page']]
    for content in manifest['content_scripts']:
        required.extend(content['js'])
    for size, path in manifest['icons'].items():
        required.append(path)
        data = package.read(path)
        assert data[:8] == b'\x89PNG\r\n\x1a\n'
        assert struct.unpack('>II', data[16:24]) == (int(size), int(size))
    for path in required:
        assert path in names, f'Missing manifest resource: {path}'
    assert 'http://localhost' not in package.read('manifest.json').decode(), 'Development manifest packaged'
print(f'Validated {archive}: {len(names)} files; MV3 entry points and icons present')
