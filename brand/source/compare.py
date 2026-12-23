from build import *
CW,G,MX=720,50,60
Wd=MX*2+CW*3+G*2;H=2010
b=T(MX,112,60,'Orime: three logo directions',K,650)
def neigh(x,y,sz,c): return '<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%.1f" fill="%s"/>'%(x,y,sz,sz,sz*.225,c)
for i,(id,nm,fn,say) in enumerate(DIR):
    x=MX+i*(CW+G); y=170
    b+=T(x,y+40,40,'%d. %s'%(i+1,nm),K,650)+T(x,y+82,25,say,Q)
    y+=115
    b+=icon(x,y,470,fn,'light'); b+=icon(x+500,y,220,fn,'dark')
    b+=T(x+500,y+262,23,'Dark mode',Q)
    # small literal sizes
    for sz,xx in((60,0),(40,80),(29,140),(20,187)): b+=icon(x+500+xx,y+470-60+(60-sz),sz,fn,'light')
    b+=T(x+500,y+390,23,'60, 40, 29 and 20 px',Q)
    y+=520
    # home screens
    for j,(bg,ns,lab) in enumerate((('#eef0ee',['#d5d9d6','#dcdfdc','#cfd4d0'],K),('#0d1110',['#2a302d','#232826','#303633'],'#fff'))):
        w=(CW-20)/2;xx=x+j*(w+20)
        b+='<rect x="%.1f" y="%.1f" width="%.1f" height="290" rx="34" fill="%s"/>'%(xx,y,w,bg)
        sz=98;gp=(w-3*sz)/4
        for r in range(2):
            for c in range(3):
                X,Y=xx+gp+c*(sz+gp),y+22+r*132
                if (r,c)==(0,1): b+=icon(X,Y,sz,fn,'light' if j==0 else 'dark')+T(X+sz/2,Y+sz+22,18,'Orime',lab,550,'middle')
                else: b+=neigh(X,Y,sz,ns[(r+c)%3])
    y+=335
    # lockups
    b+='<rect x="%d" y="%d" width="%d" height="230" rx="34" fill="%s"/>'%(x,y,CW,P)
    l,w=lockup(0,0,150,fn,'light'); 
    if i: l=l.replace(P,PS)
    b+='<g transform="translate(%.1f %.1f)">%s</g>'%(x+(CW-w)/2,y+40,l)
    y+=250
    b+='<rect x="%d" y="%d" width="%d" height="230" rx="34" fill="%s"/>'%(x,y,CW,K)
    l,w=lockup(0,0,150,fn,'dark',P); b+='<g transform="translate(%.1f %.1f)">%s</g>'%(x+(CW-w)/2,y+40,l)
    y+=250
    for j,(bg,c) in enumerate((('#ffffff','#000000'),('#000000','#ffffff'))):
        w=(CW-20)/2;xx=x+j*(w+20)
        b+='<rect x="%.1f" y="%.1f" width="%.1f" height="200" rx="34" fill="%s"/>'%(xx,y,w,bg)+g(xx+w/2-65,y+35,1.3,fn(c))
    y+=200
print(y)
png('out/orime-three-directions.png',doc(Wd,y+60,b,'#e3e8e4'))
