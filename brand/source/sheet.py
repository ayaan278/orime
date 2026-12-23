from build import *
W,MX=1600,80
def sec(y,t): return '<rect x="%d" y="%d" width="%d" height="2" fill="#aebdb2"/>'%(MX,y,W-2*MX)+T(MX,y+52,30,t,K,650)
b=''
# header
l,w=lockup(0,0,170,butterfly,'light'); b+='<g transform="translate(%d 70)">%s</g>'%(MX-10,l)
b+=T(W-MX,150,28,'Pick up a sheet. Make something.',K,550,'end')+T(W-MX,190,24,'Brand basics, shown with direction 1',Q,400,'end')
# colours
y=300;b+=sec(y,'Colours')
cols=[(S,'Table','Background'),(K,'Ink','Text, main button, dark icon'),(Q,'Quiet ink','Hints and small text'),(P,'Paper','Pale side, text on ink'),(O,'Paper orange','Coloured side, symbol')]
cw=(W-2*MX-4*24)/5
for i,(c,n,u) in enumerate(cols):
    x=MX+i*(cw+24)
    b+='<rect x="%.1f" y="%d" width="%.1f" height="170" rx="22" fill="%s"/>'%(x,y+85,cw,c)
    b+=T('%.1f'%x,y+293,25,n,K,650)+T('%.1f'%x,y+324,22,c,Q)+T('%.1f'%x,y+354,20,u,Q)
yy=y+400
b+=T(MX,yy+30,22,'Fold shades, for the symbol only',Q)
for i,(c,n) in enumerate(((M,'Mid'),(D,'Deep'),(PS,'Paper in shade'))):
    x=MX+400+i*330
    b+='<rect x="%d" y="%d" width="44" height="44" rx="10" fill="%s"/>'%(x,yy,c)+T(x+58,yy+30,22,n+'  '+c,Q)
b+=T(MX,yy+92,22,'Never set text in orange on the table colour: the contrast is only 2.0 to 1. Ink on it is 9.1 to 1, and quiet ink is 4.9 to 1.',K)
# font
y=860;b+=sec(y,'Font: Figtree')
b+=T(MX,y+135,64,'It’s awake. You made a butterfly.',K,650)
rows=[('Name and titles','weight 650, spacing -1%'),('Captions','weight 550, 20 px on a phone'),('Everything else','weight 400, 15 to 17 px, buttons 600')]
for i,(n,u) in enumerate(rows):
    x=MX+i*490;b+=T(x,y+200,26,n,K,(650,550,400)[i])+T(x,y+232,21,u,Q)
b+=T(MX,y+285,22,'Sentence case everywhere. One family, no second font. It is free to use in an app under the SIL Open Font License.',K)
# symbol use
y=1205;b+=sec(y,'Using the symbol')
bw=(W-2*MX-3*24)/4
def cell(i,bg,body,cap,cap2=''):
    x=MX+i*(bw+24)
    return '<rect x="%.1f" y="%d" width="%.1f" height="250" rx="22" fill="%s"/>'%(x,y+85,bw,bg)+'<g transform="translate(%.1f %d)">%s</g>'%(x,y+85,body)+T('%.1f'%x,y+370,22,cap,K,550)+T('%.1f'%x,y+400,20,cap2,Q)
c=bw/2
b+=cell(0,S,g(c-75,50,1.5,butterfly('light')),'On light','Three oranges')
b+=cell(1,K,g(c-75,50,1.5,butterfly('dark')),'On dark','Lower wings turn pale')
b+=cell(2,'#ffffff',g(c-75,50,1.5,butterfly('#000000')),'One colour','For print, stamps and tinted icons')
# clear space: one lower wing = 20% of width
s=1.2;x0=c-60;y0=65;m=.2*88*s;bx,by,bwid,bh=x0+6*s,y0+17.5*s,88*s,69*s
b+=cell(3,P,'<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="none" stroke="%s" stroke-width="2" stroke-dasharray="8 7"/>'%(bx-m,by-m,bwid+2*m,bh+2*m,Q)+g(x0,y0,s,butterfly('light')),'Clear space','A fifth of its width, all round')
y+=440
b+=T(MX,y+30,24,'Do',K,650)+T(MX+840,y+30,24,'Don’t',K,650)
for i,t in enumerate(('Use it at 20 px wide or larger.','Keep it upright and level.','Put it on the table colour, paper, ink, white or black.')): b+=T(MX,y+68+i*34,22,t,K)
for i,t in enumerate(('Add outlines, glows or shadows.','Recolour single wings.','Put it on photos, or on orange.')): b+=T(MX+840,y+68+i*34,22,t,K)
png('out/orime-brand-sheet.png',doc(W,y+200,b,'#e3e8e4'))
