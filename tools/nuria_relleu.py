# Relleu real de la vall de Nuria per al joc: MDT de 5 i 25 m de l'ICGC (CC BY 4.0) mostrejat als eixos del joc -> src/core/mapas/nuria_relleu.js (a prop, 10 m) i nuria_lluny.js (horitzo, 64 m; nomes per coure)
import base64,sys
from geo import *
OUT=sys.argv[1]
def omple(a):
    a=a.copy(); it=0
    while np.isnan(a).any() and it<400:
        b=np.pad(a,1,constant_values=np.nan); st=np.stack([b[1:-1,:-2],b[1:-1,2:],b[:-2,1:-1],b[2:,1:-1]]); m=np.nanmean(st,0); q=np.isnan(a)&~np.isnan(m); a[q]=m[q]-14; it+=1
    return a
def suau(a,k=1):
    for _ in range(k):
        b=np.pad(a,1,mode='edge'); a=(4*b[1:-1,1:-1]+2*(b[1:-1,:-2]+b[1:-1,2:]+b[:-2,1:-1]+b[2:,1:-1])+b[:-2,:-2]+b[:-2,2:]+b[2:,:-2]+b[2:,2:])/16
    return a
def escriu(nom,x0,z0,pas,nx,nz,quant,docs,sm):
    X,Z=np.meshgrid(x0+np.arange(nx)*pas,z0+np.arange(nz)*pas); a=alt(X,Z); a[(a<300)]=np.nan; print(nom,'sense dades',int(np.isnan(a).sum()),'de',a.size); a=suau(omple(a)-Y0,sm); q=np.round((a+100)/quant).astype('<u2'); d=q.astype(int); d[:,1:]-=q[:,:-1].astype(int); d=(d.astype('<i2')).tobytes()
    b=base64.b64encode(d).decode(); open(OUT+'/'+nom,'w',newline='\r\n').write('// '+docs+'\n// Generado por tools/nuria_relleu.py; cotas relativas (el lago a 100 m), enteros de 16 bits en diferencias por filas.\nexport default { x0: %d, z0: %d, pas: %d, nx: %d, nz: %d, u: %g, base: -100, d: \'%s\' };\n'%(x0,z0,pas,nx,nz,quant,b)); print(nom,len(b)//1024,'KB  y',a.min().round(),a.max().round())
escriu('nuria_relleu.js',-640,-480,10,151,151,.05,'Relieve real de la Vall de Nuria cada 10 m, en los ejes del juego. Fuente: Model Digital del Terreny de l\'ICGC (CC BY 4.0).',1)
escriu('nuria_lluny.js',-4224,-4224,64,133,133,.2,'Horizonte real de la Vall de Nuria cada 64 m, en los ejes del juego (solo lo lee bake.mjs). Fuente: Model Digital del Terreny de l\'ICGC (CC BY 4.0).',0)
