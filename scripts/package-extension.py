"""Package dist contents at the archive root; replace any previous archive."""
from pathlib import Path
import zipfile

extension = Path(__file__).resolve().parents[1] / 'extension'
dist = extension / 'dist'
if not (dist / 'manifest.json').is_file():
    raise SystemExit('Build the extension before packaging')
archive = extension / 'dist.zip'
with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED) as package:
    for path in sorted(dist.rglob('*')):
        if path.is_file():
            package.write(path, path.relative_to(dist).as_posix())
print(f'Packaged {archive}')
