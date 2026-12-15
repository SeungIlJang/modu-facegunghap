"""Generate UI-only fixtures. Run from this project; reference files are read, never changed."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
ref = root.parent / 'ai-human-scanner' / 'src' / 'data'
rules = json.loads((ref / 'physiognomy-rules.json').read_text(encoding='utf-8'))
config = json.loads((ref / 'score-config.json').read_text(encoding='utf-8'))
labels = {item['key']: item['label'] for item in config['scores']}
meanings = {
    '要豐闊平正，兩眉舒展': '눈썹 사이는 넓고 반듯하며 양쪽 눈썹이 편안히 펼쳐져야 한다는 뜻이에요.',
    '眉頭交者貧薄': '눈썹 머리가 맞닿으면 넉넉하지 못한 상으로 보았다는 뜻이에요.',
    '眉長過目，忠直有祿': '눈썹이 눈보다 길면 충직하고 녹이 따른다는 뜻이에요.',
    '眉短於目，心性孤獨': '눈썹이 눈보다 짧으면 마음이 외롭다고 보았다는 뜻이에요.',
    '昂者氣剛': '눈썹이 올라가면 기세가 굳세다고 보았다는 뜻이에요.',
    '尾垂眼者性懦': '눈썹 끝이 눈 쪽으로 처지면 성품이 부드럽다고 보았다는 뜻이에요.',
    '眼長而深，光潤者大貴': '눈이 길고 깊으며 빛이 나면 귀하게 보았다는 뜻이에요.',
    '短小者愚賤': '눈이 짧고 작으면 낮게 평가했다는 뜻이에요.',
    '卓起者性急': '눈꼬리가 솟으면 성미가 급하다고 보았다는 뜻이에요.',
}
def person(pid, offset):
    traits = {key: max(10, min(94, 46 + ((i * 17 + offset * 23) % 43))) for i, key in enumerate(labels)}
    readings = []
    for i, rule in enumerate(rules['rules']):
        band = ['high', 'low', 'mid'][(i + offset) % 3]
        entry = rule[band]
        reading = {
            'key': rule['key'], 'part': rule['part'], 'title': rule['title'],
            'band': band, 'bandLabel': entry.get('label', '표준에 가까움'),
            'measurement': f"{rule['label']} · 임시 측정값",
            'reading': '임시 풀이: 이 부위의 특징을 살펴본 뒤 서로의 차이를 이야기해 보세요.',
            'strength': 35 + (i * 7) % 55,
        }
        if entry.get('quote'):
            reading.update(quote=entry['quote'], reference=f"{rules['source']['title']} 권{entry['volume']} 〈{entry['section']}〉", url=rules['source']['volumes'][str(entry['volume'])])
        readings.append(reading)
    return {'id': pid, 'photoId': pid, 'portrait': f'/art/face-{pid}.svg', 'scores': {
        'readings': readings,
        'highlights': [{'label': '인성 점수', 'value': traits['kindness'], 'unit': '점'}],
        'additional': [{'key': key, 'label': label, 'value': traits[key], 'unit': '점'} for key, label in labels.items()],
        'fortune': {'key': 'people', 'name': '인복', 'reading': '임시 풀이'},
        'caution': {'key': 'none', 'name': '살펴볼 점', 'reading': '임시 풀이'},
        'wealth': {'title': '재물운', 'name': '고른 편', 'parts': []},
        'palaces': {'title': '관상 부위', 'items': [], 'excluded': []},
        'grade': {'grade': 'B'}, 'traits': traits,
        'fortunes': {'wealth': 52+offset*5, 'career': 61-offset*3, 'power': 54+offset*4, 'later': 63-offset*2, 'people': 72-offset*5}
    }}

persons = {p['id']: p for p in [person('a', 0), person('b', 1), person('c', 2), person('d', 3)]}
categories = {'love': '연애', 'business': '사업', 'friends': '친구', 'family': '가족'}
grades = [(85, '찰떡궁합'), (70, '척척궁합'), (55, '두근궁합'), (40, '알쏭궁합'), (0, '티격궁합')]
def compatibility(category, score, a='a', b='b', long=False):
    grade = next(name for threshold, name in grades if score >= threshold)
    traits = list(labels.items())
    comparisons = []
    for i, (key, label) in enumerate(traits):
        av = persons[a]['scores']['traits'][key]
        bv = persons[b]['scores']['traits'][key]
        comparisons.append({'key': key, 'label': label, 'a': av, 'b': bv, 'relation': ['잘 맞음', '부딪힘', '채워줌'][i % 3], 'reading': '임시 풀이: 두 사람이 이 성향을 함께 쓸 때의 모습을 살펴보세요.'})
    fortunes = []
    for key, name in [('wealth','재물운'),('career','출세운'),('power','권세운'),('later','말년운'),('people','인복')]:
        fortunes.append({'key':key,'label':name,'a':persons[a]['scores']['fortunes'][key],'b':persons[b]['scores']['fortunes'][key],'reading':'임시 풀이: 서로의 장점을 살피며 역할을 나눠 보세요.'})
    parts = []
    for ar, br in zip(persons[a]['scores']['readings'][:5], persons[b]['scores']['readings'][:5]):
        source = ar if ar.get('quote') else br
        parts.append({'key':ar['key'],'part':ar['title'],'a':{'band':ar['bandLabel'],'reading':ar['reading']},'b':{'band':br['bandLabel'],'reading':br['reading']},'quote':source.get('quote',''),'quoteMeaning':meanings.get(source.get('quote',''),'이 부위의 모습에 관한 옛 관상서의 구절이에요.'),'source':source.get('reference',''),'sourceUrl':source.get('url','')})
    explanation = '임시 풀이: 서로 다른 속도가 오히려 대화의 시작이 될 수 있어요.'
    if long: explanation *= 5
    return {'score':score,'grade':grade,'category':category,'categoryLabel':categories[category],
        'best':{'title':'말이 잘 통하는 순간','reading':explanation,'basis':{'trait':'유머 지수','part':'눈썹 사이','a':persons[a]['scores']['traits']['humor'],'b':persons[b]['scores']['traits']['humor']}},
        'caution':{'title':'서두를 때는 한 박자','reading':'임시 풀이: 결정을 앞두고 서로의 생각을 한 번씩 확인해 보세요.','basis':{'trait':'고집 지수','part':'눈꼬리','a':persons[a]['scores']['traits']['stubborn'],'b':persons[b]['scores']['traits']['stubborn']}},
        'traits':comparisons,'fortunes':fortunes,'parts':parts,
        'locked':[{'title':title,'reading':'임시 풀이: 두 사람의 얼굴 특징을 나란히 보며 풀어갈 내용입니다.'} for title in ['대화의 호흡','함께 일할 때','쉬는 방식','뜻밖의 장점']]}

scenarios = {
    'high':{'personA':'a','personB':'b','results':{key:compatibility(key,score) for key,score in zip(categories,[88,84,91,86])}},
    'middle':{'personA':'a','personB':'c','results':{key:compatibility(key,score,'a','c') for key,score in zip(categories,[64,60,68,62])}},
    'low':{'personA':'c','personB':'d','results':{key:compatibility(key,score,'c','d') for key,score in zip(categories,[34,39,31,37])}},
    'long':{'personA':'a','personB':'b','names':['무지개처럼 긴 첫 번째 별명입니다','두 번째 사람의 긴 별명입니다'],'results':{key:compatibility(key,78,'a','b',True) for key in categories}},
    'duplicate':{'personA':'a','personB':'a','error':'same-photo'},
}
out = {'_mock':True,'_note':'모든 풀이 문구는 임시입니다. 실제 궁합 계산이나 풀이가 아닙니다.', 'persons':persons,'scenarios':scenarios}
(root/'src'/'mock').mkdir(parents=True, exist_ok=True)
(root/'src'/'mock'/'scenarios.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
