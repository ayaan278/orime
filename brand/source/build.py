import math,os,resvg_py
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
O,M,D,P,PS,K,Q,S='#ee6c47','#d9552f','#b5401f','#fbf4e9','#e6d8c3','#21302a','#465a50','#c9d5cc'
W2='fig/package/files/figtree-latin-wght-normal.woff2'
FF=[]
for w in(400,550,650):
    f=instantiateVariableFont(TTFont(W2),{'wght':w}); f.flavor=None
    for n in f['name'].names:
        if n.nameID in(1,4,16): n.string='Fig%d'%w
        if n.nameID in(2,17): n.string='Regular'
        if n.nameID==6: n.string='Fig%d'%w
    f['OS/2'].usWeightClass=400
    f.save('f%d.ttf'%w); FF.append('f%d.ttf'%w)
wf=TTFont('f650.ttf')
def word(txt,x,y,size,fill,track=-0.01):
    gs=wf.getGlyphSet();cm=wf.getBestCmap();u=wf['head'].unitsPerEm;s=size/u;d='';cx=x
    kern={}
    for c in txt:
        g=cm[ord(c)];p=SVGPathPen(gs,ntos=lambda v:('%.2f'%v).rstrip('0').rstrip('.'));gs[g].draw(TransformPen(p,(s,0,0,-s,cx,y)));d+=p.getCommands();cx+=wf['hmtx'][g][0]*s+track*size
    return '<path d="%s" fill="%s"/>'%(d,fill),cx-x
def pts(p): return ' '.join(('%.2f'%a).rstrip('0').rstrip('.')+','+('%.2f'%b).rstrip('0').rstrip('.') for a,b in p)
def poly(p,f): return '<polygon points="%s" fill="%s"/>'%(pts(p),f)
mir=lambda q:[(100-x,y) for x,y in q]
# 1 butterfly, simplified from the app's finished model seen from above. Box 6..94
U=[(6,17.5),(48,36.5),(48,51.5),(28,57.5),(20,50.5)]
L=[(27.5,60),(48,53.9),(48,68.5),(38,86.5),(27,72.5)]
def butterfly(m):
    a,b,c,d={'light':(O,M,M,D),'dark':(O,M,P,PS)}.get(m) or (m,)*4
    return poly(U,a)+poly(mir(U),b)+poly(L,c)+poly(mir(L),d)
# 2 first fold: a square, one corner folded over a 45 degree line
def first(m):
    a,b,c=12,88,48
    fl=[(a,b-c),(a+c,b-c),(a+c,b)]
    if m in('light','dark'): return poly([(a,a),(b,a),(b,b),(a+c,b),(a,b-c)],O)+poly(fl,P)
    g=3.4
    return poly([(a,a),(b,a),(b,b),(a+c+g,b),(a+c+g,b-c-g),(a,b-c-g)],m)+poly(fl,m)
# 3 paper O: a ring of paper, folded along a chord that clears the hole
def paperO(m):
    r,h,d,ang=41,18.5,27,-38
    rot=lambda x,y:(50+x*math.cos(math.radians(ang))-y*math.sin(math.radians(ang)),50+x*math.sin(math.radians(ang))+y*math.cos(math.radians(ang)))
    f=lambda *p:'%.2f %.2f'%rot(*p)
    H=math.sqrt(r*r-d*d)
    flap='<path d="M%sA%s %s 0 0 0 %sZ" fill="%s"/>'%(f(d,-H),r,r,f(d,H),P if m in('light','dark') else m)
    if m in('light','dark'):
        return '<path fill-rule="evenodd" d="M%sA%s %s 0 1 0 %sZM%sA%s %s 0 1 0 %sA%s %s 0 1 0 %sZ" fill="%s"/>'%(f(d,-H),r,r,f(d,H),f(-h,0),h,h,f(h,0),h,h,f(-h,0),O)+flap
    R=r+3.4;c=2*d
    def meet(q): # where a circle of radius q round the middle meets the flap's edge plus the gap
        x=(q*q-R*R+c*c)/(2*c); return x,math.sqrt(q*q-x*x)
    (X,Y),(x,y)=meet(r),meet(h)
    return '<path d="M%sA%s %s 0 1 0 %sA%s %s 0 0 1 %sA%s %s 0 1 1 %sA%s %s 0 0 1 %sZ" fill="%s"/>'%(f(X,-Y),r,r,f(X,Y),R,R,f(x,y),h,h,f(x,-y),R,R,f(X,-Y),m)+flap
DIR=[('1-butterfly','Butterfly',butterfly,'What you make. Drawn from the finished model in the app.'),
     ('2-first-fold','First fold',first,'What you do. A square sheet, one corner folded over.'),
     ('3-paper-o','Paper O','','The name. A ring of paper with one fold, as the letter O.')]
DIR[2]=(DIR[2][0],DIR[2][1],paperO,DIR[2][3])
def g(x,y,s,b): return '<g transform="translate(%.2f %.2f) scale(%.4f)">%s</g>'%(x,y,s,b)
def icon(x,y,sz,fn,m='light',bg=None,rx=.225,k=.74):
    bg=bg or (S if m=='light' else K)
    s=sz/100
    return '<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx="%.2f" fill="%s"/>'%(x,y,sz,sz,sz*rx,bg)+g(x+sz*(1-k)/2,y+sz*(1-k)/2,s*k,fn(m))
def lockup(x,y,h,fn,m='light',ink=K):
    "symbol height h, then the name"
    if fn is paperO or getattr(fn,'o',0): # the ring stands in for the capital O
        sz=h*.92;k=sz*.735/82*100
        w,adv=word('rime',x+k*.935-sz*.004,y+h*.80,sz,ink)
        return g(x-k*.09,y+h*.80-sz*.35-k/2,k/100,fn(m))+w,k*.935+adv
    gap=.2 if fn is first or getattr(fn,'f',0) else .12
    w,adv=word('Orime',x+h*(1+gap),y+h*.745,h*.74,ink)
    return g(x,y,h/100,fn(m))+w,h*(1+gap)+adv
T=lambda x,y,s,t,f=K,w=400,a='start':'<text x="%s" y="%s" font-family="Fig%d" font-size="%s" fill="%s" text-anchor="%s">%s</text>'%(x,y,w,s,f,a,t)
def png(name,svg):
    open(name,'wb').write(bytes(resvg_py.svg_to_bytes(svg_string=svg,font_files=FF,skip_system_fonts=True)))
def doc(w,h,b,bg=None): return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %g %g" width="%g" height="%g">%s%s</svg>'%(w,h,w,h,'<rect width="100%%" height="100%%" fill="%s"/>'%bg if bg else '',b)
