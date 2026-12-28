"""Signs, menus and posters. All names are invented."""
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import random,os,glob
F='/usr/share/fonts/truetype/google-fonts/ofl/'
def font(n,s):return ImageFont.truetype(glob.glob('package/**/'+n+'.ttf',recursive=True)[0],s)
BC='BarlowCondensed_700Bold';BS='BarlowCondensed_600SemiBold';os.makedirs('img',exist_ok=True)
def fit(d,t,n,w,s):
    while s>10 and d.textlength(t,font=font(n,s))>w:s-=4
    return font(n,s)
def sign(name,w,h,bg,fg,lines,fnt=BC,edge=None,arrow=None):
    im=Image.new('RGB',(w,h),bg);d=ImageDraw.Draw(im);n=len(lines);H=h/n
    if edge:d.rectangle([0,h-h*.07,w,h],fill=edge)
    for i,l in enumerate(lines):
        f=fit(d,l,fnt,w*.86-(h*.7 if arrow else 0),int(H*.74));d.text((w/2+(h*.3 if arrow else 0),H*(i+.48)),l,font=f,fill=fg,anchor='mm')
    if arrow:
        x,y,s=h*.5,h*.48,h*.26
        P={'up':[(0,-1),(.8,0),(.28,0),(.28,1),(-.28,1),(-.28,0),(-.8,0)],'left':[(-1,0),(0,-.8),(0,-.28),(1,-.28),(1,.28),(0,.28),(0,.8)]}[arrow];d.polygon([(x+a*s,y+b*s) for a,b in P],fill=fg)
    im.save(f'img/{name}.png')
def menu(name,title,items,col):
    im=Image.new('RGB',(900,1100),(22,24,24));d=ImageDraw.Draw(im);d.rectangle([24,24,876,1076],outline=col,width=6);d.text((450,115),title,font=fit(d,title,BC,760,120),fill=col,anchor='mm');y=235
    for a,b in items:
        d.text((80,y),a,font=font(BS,58),fill=(240,236,224),anchor='lm');d.text((820,y),b,font=font(BC,58),fill=col,anchor='rm');d.line([80,y+44,820,y+44],fill=(70,72,70),width=2);y+=108
    im.save(f'img/{name}.png')
def poster(name,top,big,sub,bg,fg,acc,seed):
    random.seed(seed);im=Image.new('RGB',(800,1130),bg);d=ImageDraw.Draw(im)
    for i in range(9):
        r=1250-i*120;c=tuple(int(bg[k]+(acc[k]-bg[k])*(i/12)) for k in range(3));d.ellipse([400-r/2,820-r/2,400+r/2,820+r/2],fill=c)
    d.ellipse([255,660,545,950],fill=(176,24,34));
    for k in range(-1,2):d.arc([255+k*9,660,545+k*9,950],-62,62,fill=(240,232,220),width=4);
    for a in range(24):d.line([395,672+a*11.4,412,672+a*11.4],fill=(245,238,226),width=4)
    d.text((400,95),top,font=fit(d,top,BS,680,64),fill=fg,anchor='mm')
    for i,l in enumerate(big):d.text((400,215+i*150),l,font=fit(d,l,BC,700,190),fill=fg,anchor='mm')
    d.text((400,1050),sub,font=fit(d,sub,BS,700,60),fill=fg,anchor='mm');im.save(f'img/{name}.png')
G=(14,74,48);Y=(246,194,24);W=(246,244,236)
sign('gate',2048,256,(12,24,20),W,['GATE 2'],edge=Y);sign('blocks',1400,280,G,W,['BLOCKS G – L'],arrow='left',edge=Y);sign('blocks_up',1100,240,G,W,['BLOCK I'],arrow='up',edge=Y)
sign('toilets',900,240,G,W,['TOILETS'],edge=Y);sign('bar',1600,300,(18,12,10),(255,196,96),['BOUNDARY BAR'],edge=(180,60,30));sign('grill',1500,280,(150,28,26),W,['BRAAI BROTHERS']);sign('bunny',1500,280,(232,168,30),(40,22,10),['THE BUNNY BOX']);sign('coffee',1500,280,(24,62,66),(250,236,208),['THIRD UMPIRE COFFEE'])
sign('kiosk',1500,260,(170,34,30),W,['PIES  ·  CHIPS  ·  COLD DRINKS']);sign('exit',520,220,(8,120,56),W,['EXIT']);sign('L0',600,600,(12,24,20),Y,['LEVEL','0'])
menu('m_grill','OFF THE BRAAI',[('Boerewors roll','R65'),('Steak roll','R85'),('Lamb chops','R110'),('Pap and chakalaka','R45'),('Mielie on the cob','R30'),('Slap chips','R40'),('Cold drink','R25')],(240,120,60))
menu('m_bunny','BUNNY CHOW',[('Quarter mutton','R95'),('Quarter chicken','R85'),('Quarter bean','R65'),('Samoosas (3)','R40'),('Sambals','R15'),('Mango lassi','R45')],(246,194,60))
menu('m_coffee','COFFEE AND SWEET',[('Flat white','R38'),('Cappuccino','R38'),('Rooibos latte','R42'),('Hot chocolate','R40'),('Koeksister','R25'),('Milk tart','R45')],(120,200,196))
menu('m_bar','ON TAP',[('Lager 500 ml','R60'),('Pale ale 500 ml','R65'),('Cider 500 ml','R60'),('Alcohol-free','R45'),('Wine','R55'),('Water','R20'),('Under 18? No sale',' ')],(255,196,96))
poster('p1','NIGHT CRICKET',['UNDER','THE LIGHTS'],'SAMPLE POSTER',(16,28,60),W,(236,120,40),1);poster('p2','SUMMER AT',['THE','BULLRING'],'SAMPLE POSTER',(12,70,46),W,(246,194,24),2);poster('p3','FAMILY DAY',['BRING','THE KIDS'],'SAMPLE POSTER',(196,60,40),W,(250,214,90),3)
