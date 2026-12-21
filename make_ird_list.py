"""IRData 폴더의 .ird 목록(ird-list.json)을 만듭니다. GitHub Pages 같은 정적 호스팅용.
IRData에 파일을 추가·삭제한 뒤 실행하세요:  python make_ird_list.py
(저장소의 GitHub Actions 워크플로가 push 때 자동으로도 실행합니다.)"""
import json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent
NAME = re.compile(r'[A-Z][a-z]?-\d{1,3}[mn]?\.ird', re.I)
items = [{'name': p.name, 'bytes': p.stat().st_size}
         for p in sorted((ROOT / 'IRData').glob('*'))
         if p.is_file() and not p.is_symlink() and NAME.fullmatch(p.name)]
(ROOT / 'ird-list.json').write_text(json.dumps(items, separators=(',', ':')) + '\n', encoding='utf-8')
print(f'ird-list.json: {len(items)} files')
