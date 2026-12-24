"""Index the locally supplied Book 2 PDF. Never replace or redraw its pages."""
import json
import logging
import re
from pathlib import Path
from pypdf import PdfReader

root = Path(__file__).resolve().parents[1] / 'geography-popup-textbook-book2'
if root.drive.lower() != 'd:':
    raise RuntimeError("D: required")
logging.getLogger("pypdf").setLevel(logging.ERROR)
out = root / '_render-temp/review/whole-book'
out.mkdir(exist_ok=True, parents=True)
pdf = PdfReader(root / 'output/reference/textbook.pdf')
assert len(pdf.pages) == 134
pages = {i - 5: re.sub(r'\s+', '', p.extract_text()) for i, p in enumerate(pdf.pages, 1)}
assert '图1.23' in pages[17] and '图4.9' in pages[86]
(out / 'source.json').write_text(json.dumps(pages, ensure_ascii=False), encoding='utf-8')

