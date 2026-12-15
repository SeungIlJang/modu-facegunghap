"""Create original SVG artwork; no external images or icon set."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
art=root/'public'/'art'; art.mkdir(parents=True,exist_ok=True)
def save(name,body,w=256,h=256):
    (art/name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>\n',encoding='utf-8')
def face(x,y,r,stroke,smile=True):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="#FFF9F0" stroke="{stroke}" stroke-width="5"/><path d="M{x-r*.45} {y-r*.25} Q{x} {y-r*.72} {x+r*.45} {y-r*.25}" fill="none" stroke="#45505A" stroke-width="5" stroke-linecap="round"/><circle cx="{x-r*.28}" cy="{y}" r="3" fill="#45505A"/><circle cx="{x+r*.28}" cy="{y}" r="3" fill="#45505A"/><path d="M{x-r*.22} {y+r*.34} Q{x} {y+r*.52 if smile else y+r*.3} {x+r*.22} {y+r*.34}" fill="none" stroke="#B86770" stroke-width="4" stroke-linecap="round"/>'
save('face-a.svg',face(128,128,103,'#166576'))
save('face-b.svg',face(128,128,103,'#934355'))
save('face-c.svg',face(128,128,103,'#166576',False))
save('face-d.svg',face(128,128,103,'#934355',False))
pair='<rect width="400" height="220" rx="24" fill="#E5EFEB"/><path d="M30 195 Q200 160 370 195" fill="none" stroke="#9BBDBA" stroke-width="3"/>'+face(115,103,70,'#166576')+face(285,103,70,'#934355')
save('hero-pair.svg',pair,400,220)
save('group-photo.svg','<rect width="360" height="220" rx="18" fill="#E5EFEB"/>'+face(76,110,48,'#166576')+face(180,110,48,'#934355')+face(284,110,48,'#617B85'),360,220)
save('measure-lines.svg','<path d="M24 100 L68 70 L110 100 L154 55 L198 100 L240 70" fill="none" stroke="#166576" stroke-width="4" stroke-dasharray="7 7"/><circle cx="24" cy="100" r="7" fill="#166576"/><circle cx="240" cy="70" r="7" fill="#934355"/>',264,140)
for key,symbol,color in [('love','♡','#934355'),('business','◇','#166576'),('friends','✳','#166576'),('family','⌂','#934355')]:
    save(f'category-{key}.svg',f'<circle cx="128" cy="128" r="108" fill="#E5EFEB"/><circle cx="128" cy="128" r="86" fill="#FFF9F0" stroke="{color}" stroke-width="5"/><text x="128" y="166" text-anchor="middle" font-family="sans-serif" font-size="110" fill="{color}">{symbol}</text>')
for n in range(1,6):
    save(f'grade-{n}.svg',f'<circle cx="128" cy="128" r="110" fill="#E5EFEB" stroke="#166576" stroke-width="7"/><path d="M128 34 L151 95 L216 98 L165 137 L184 200 L128 164 L72 200 L91 137 L40 98 L105 95 Z" fill="#FFF9F0" stroke="#934355" stroke-width="6"/><text x="128" y="147" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="62" fill="#193341">{n}</text>')
save('empty.svg','<rect x="22" y="70" width="212" height="156" rx="22" fill="#E5EFEB" stroke="#166576" stroke-width="5"/><path d="M64 174 Q128 128 192 174" fill="none" stroke="#934355" stroke-width="6"/><circle cx="92" cy="124" r="8" fill="#166576"/><circle cx="164" cy="124" r="8" fill="#934355"/>')
save('face-guide.svg','<ellipse cx="128" cy="128" rx="88" ry="112" fill="none" stroke="#166576" stroke-width="6" stroke-dasharray="12 8"/>'+face(128,128,72,'#934355'))
mark='<rect width="1024" height="1024" rx="220" fill="#165665"/><circle cx="341" cy="503" r="197" fill="#FFF9F0" stroke="#92D2D7" stroke-width="18"/><circle cx="683" cy="503" r="197" fill="#FFF9F0" stroke="#F0B2C0" stroke-width="18"/><path d="M270 470 Q340 397 412 470 M612 470 Q683 397 754 470" fill="none" stroke="#193341" stroke-width="19"/><path d="M290 558 Q341 602 392 558 M632 558 Q683 602 734 558" fill="none" stroke="#934355" stroke-width="17"/><path d="M475 747 Q512 703 549 747" fill="none" stroke="#FFF9F0" stroke-width="24" stroke-linecap="round"/>'
save('app-mark.svg',mark,1024,1024)
resources=root/'resources'; resources.mkdir(exist_ok=True)
(resources/'icon.svg').write_text((art/'app-mark.svg').read_text(encoding='utf-8'),encoding='utf-8')
splash='<rect width="2732" height="2732" fill="#F2F5F3"/><circle cx="1366" cy="1250" r="580" fill="#E5EFEB"/><g transform="translate(854 742)">'+mark+'</g><text x="1366" y="2050" text-anchor="middle" font-family="sans-serif" font-size="125" font-weight="bold" fill="#193341">모두의 관상궁합</text>'
(resources/'splash.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="2732" height="2732" viewBox="0 0 2732 2732">{splash}</svg>\n',encoding='utf-8')
save('share-background.svg','<rect width="800" height="1000" fill="#E5EFEB"/><rect x="38" y="38" width="724" height="924" rx="32" fill="none" stroke="#165665" stroke-width="12"/><circle cx="200" cy="180" r="80" fill="#DCEBED"/><circle cx="600" cy="820" r="80" fill="#F5E6E9"/>',800,1000)
