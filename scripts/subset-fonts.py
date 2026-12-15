# 글꼴 줄이기: Noto Sans KR / Noto Serif KR(OFL) 가변 글꼴을 이 앱이 쓰는 글자로만 잘라 woff2로 만든다.
# 들어가는 글자: 아스키, 자주 쓰는 문장부호, KS X 1001 완성형 한글 2,350자, 그리고 src/ 안 모든 파일에 나오는 글자(한자 포함).
# 원본은 fonts-src/에 두고(저장소에 넣지 않음) 결과만 public/fonts/에 둔다.
# 사용법: python scripts/subset-fonts.py   (pip install fonttools brotli)
import pathlib
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent
chars = set(chr(c) for c in range(0x20, 0x7F))
chars |= set('·…“”‘’「」『』《》〈〉—–→←↑↓✓★☆○●◎※〻♙▤⚙　、。！？～')
for lead in range(0xB0, 0xC9):
    for trail in range(0xA1, 0xFF):
        try:
            chars.add(bytes([lead, trail]).decode('euc-kr'))
        except UnicodeDecodeError:
            pass
for path in (root / 'src').rglob('*'):
    if path.is_file() and path.suffix in {'.js', '.json', '.vue', '.css'}:
        chars |= set(path.read_text(encoding='utf-8'))
chars |= set((root / 'index.html').read_text(encoding='utf-8'))
text = ''.join(sorted(c for c in chars if c.isprintable()))
print(len(text), 'characters')

for name in ['NotoSansKR-VF', 'NotoSerifKR-VF']:
    source = root.parent / 'modu-palja' / 'fonts-src' / f'{name}.ttf'
    target = root / 'public' / 'fonts' / f'{name}.subset.woff2'
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['*']
    options.name_IDs = ['*']
    options.notdef_outline = True
    font = subset.load_font(str(source), options)
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=text)
    subsetter.subset(font)
    subset.save_font(font, str(target), options)
    print(target.name, target.stat().st_size // 1024, 'KB')


