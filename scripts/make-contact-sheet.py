from pathlib import Path
from PIL import Image, ImageDraw

root=Path(__file__).resolve().parents[1]/'screenshots'
sets={
  'overview-360-light.jpg':['home','prepare','capture','pair-select','analysis','result','detail','share-card','shared','settings'],
  'overview-430-dark.jpg':['home','prepare','capture-a','pair-select','analysis','result','detail','share-card','shared','settings'],
}
for output,names in sets.items():
    suffix='360-light' if '360' in output else '430-dark'
    tilew,tileh=220,510
    sheet=Image.new('RGB',(tilew*5,tileh*2),'#dce4e3')
    draw=ImageDraw.Draw(sheet)
    for i,name in enumerate(names):
        path=root/f'{name}-{suffix}.jpg'
        im=Image.open(path).convert('RGB')
        im.thumbnail((210,475))
        x=(i%5)*tilew+(tilew-im.width)//2; y=(i//5)*tileh+27
        sheet.paste(im,(x,y))
        draw.text(((i%5)*tilew+8,(i//5)*tileh+6),name,fill='#193341')
    sheet.save(root/output,quality=90)
