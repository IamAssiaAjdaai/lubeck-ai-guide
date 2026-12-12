"""Reproducible local reviewer bundles; no coordinator files, network or dependencies."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[3] / 'docs/qa/marketing-saas/product-420'
for reviewer in ('A', 'B'):
    source = root / 'reviewers' / reviewer
    with ZipFile(root / f'reviewer-{reviewer}.zip', 'w', compression=ZIP_DEFLATED) as archive:
        for file in sorted(source.rglob('*.md')):
            if file.is_symlink():
                raise RuntimeError('REVIEW_PACKET_SYMLINK_NOT_ALLOWED')
            info = ZipInfo(str(file.relative_to(source)), date_time=(2026, 10, 22, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            archive.writestr(info, file.read_bytes())
    with ZipFile(root / f'reviewer-{reviewer}.zip') as archive:
        assert len(archive.namelist()) == 24
        assert archive.testzip() is None
        assert not any('coordinator' in name or 'KEY' in name for name in archive.namelist())
print('REVIEW_BUNDLES_VERIFIED: 2 archives, 24 files each, coordinator key excluded')
