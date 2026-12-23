from build import *
import os
os.makedirs('out/svg',exist_ok=True)
for id,nm,fn,_ in DIR:
    w=lambda n,s:open('out/svg/%s-%s.svg'%(id,n),'w').write(s)
    w('symbol',doc(100,100,fn('light'))); w('symbol-dark',doc(100,100,fn('dark'))); w('symbol-one-colour',doc(100,100,fn('#000000')))
    w('icon',doc(1024,1024,icon(0,0,1024,fn,'light'))); w('icon-dark',doc(1024,1024,icon(0,0,1024,fn,'dark')))
    l,W_=lockup(0,0,100,fn,'light'); l=l if fn is butterfly else l.replace(P,PS)
    w('with-name',doc(round(W_+4),100,'<title>Orime</title>'+l)); l,W_=lockup(0,0,100,fn,'dark',P); w('with-name-dark',doc(round(W_+4),100,'<title>Orime</title>'+l))
