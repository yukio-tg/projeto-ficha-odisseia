"""Gera ornamentos.svg nesta pasta (python gerar.py): volutas com curvatura crescente (clotoide) e traço que engrossa e afina."""
import math
from pathlib import Path
def f(v): return ('%.1f'%v).rstrip('0').rstrip('.') if '.' in '%.1f'%v else '%.1f'%v
def suave(pts):
    n=len(pts); m=lambda a,b:((a[0]+b[0])/2,(a[1]+b[1])/2)
    p0=m(pts[-1],pts[0]); d=f'M{f(p0[0])} {f(p0[1])}'
    for i in range(n):
        q=m(pts[i],pts[(i+1)%n]); d+=f'Q{f(pts[i][0])} {f(pts[i][1])} {f(q[0])} {f(q[1])}'
    return d+'Z'
def bola(x,y,r): return f'M{f(x-r)} {f(y)}a{f(r)} {f(r)} 0 1 0 {f(2*r)} 0a{f(r)} {f(r)} 0 1 0 {f(-2*r)} 0Z'
def voluta(x,y,ang,L,k0,k1,w,pot=2.2,ini=.5,fimw=.8,bol=1.9,espelho=False):
    """ang em graus (0=direita, 90=cima); k>0 vira no sentido anti-horario; w = meia largura maxima"""
    N=26; sub=20; a=math.radians(ang); e=[];d=[]
    for i in range(N+1):
        t=i/N
        ww=(ini+(w-ini)*math.sin(math.pi*min(1,t*1.15))**1.0) if t<.87 else fimw
        ww=max(ww,fimw if t>.5 else ini)
        nx,ny=-math.sin(a),-math.cos(a)
        e.append((x+nx*ww,y+ny*ww)); d.append((x-nx*ww,y-ny*ww))
        if i<N:
            for j in range(sub):
                s=(i+j/sub)/N; k=k0+(k1-k0)*s**pot; ds=L/N/sub
                a+=k*ds; x+=math.cos(a)*ds; y-=math.sin(a)*ds
    out=suave(e+d[::-1])+bola(x,y,bol)
    return out
def par(x,y,ang,L,k0,k1,w,**o):
    return voluta(x,-y,ang,L,k0,k1,w,**o)+voluta(x,y,-ang,L,-k0,-k1,w,**o)

# remate: base na borda (x=0), aponta para a direita, eixo y=0; 52 de largura
remate=par(27,.6,172,50,-.045,-.42,1.7)
remate+=par(25,.5,28,24,.02,.62,1.2,bol=1.5)
remate+='M0-1.1H30V1.1H0Z'
remate+='M27 0Q30-3.4 33 0Q30 3.4 27 0Z'
remate+='M33 0C36-.8 38-4 41-4C44-3 48-.9 53 0C48 .9 44 3 41 4C38 4 36 .8 33 0Z'
# florao do topo (base em y=0, aponta para cima), centrado em x=0
def florao():
    p=''
    for s in (1,-1):
        v=lambda x,y,a,L,k0,k1,w,**o: voluta(s*x,y,a if s==1 else 180-a,L,s*k0,s*k1,w,**o)
        p+=v(1.5,-1,74,36,-.03,-.5,1.5,bol=1.6)
        p+=v(6,-.8,4,38,-.01,.62,1.2,pot=4,bol=1.4)
    p+='M0-22C-1-17-4.2-13-4.2-9.5C-4.2-6-1.5-4-1.2 0H1.2C1.5-4 4.2-6 4.2-9.5C4.2-13 1-17 0-22Z'
    return p
# centro do divisor da Geral: losango concavo (cantos da moldura) entre pares de volutas; a haste sai em x=+-80
# partes em paths separados: juntas, os cruzamentos virariam furos
divisor=''.join(f'<path d="{d}"/>' for d in (
    par(20,.8,12,46,-.015,.42,1.6),
    par(76,.6,170,34,-.02,-.46,1.4,bol=1.6),
    'M18-1H80V1H18Z',
    'M43 0Q48-4.6 53 0Q48 4.6 43 0Z'))
losango='M0-19Q4-4 19 0Q4 4 0 19Q-4 4-19 0Q-4-4 0-19Z'
W,H=148,116
fora=f'M18 1H{W-18}V5A14 14 0 0 0 {W-4} 19H{W-1}V{H-19}H{W-4}A14 14 0 0 0 {W-18} {H-5}V{H-1}H18V{H-5}A14 14 0 0 0 4 {H-19}H1V19H4A14 14 0 0 0 18 5Z'
dentro=f'M23 6.5H{W-23}A19 19 0 0 0 {W-6.5} 23V{H-23}A19 19 0 0 0 {W-23} {H-6.5}H23A19 19 0 0 0 6.5 {H-23}V23A19 19 0 0 0 23 6.5Z'
svg=f'''<svg xmlns="http://www.w3.org/2000/svg">
<!-- Ornamentos das ações por rodada (Combate) e do divisor da Geral. Tudo em currentColor; usados com <use href="...#id">. -->
<symbol id="moldura" viewBox="0 0 {W} {H}">
<path fill="none" stroke="currentColor" stroke-width="2" d="{fora}"/>
<path fill="none" stroke="currentColor" stroke-width=".8" d="{dentro}"/>
<path fill="currentColor" d="{bola(6,6,2.3)}{bola(W-6,6,2.3)}{bola(W-6,H-6,2.3)}{bola(6,H-6,2.3)}"/>
</symbol>
<symbol id="remate" viewBox="0 -24 54 48"><path fill="currentColor" d="{remate}"/></symbol>
<symbol id="florao" viewBox="-44 -24 88 24"><path fill="currentColor" d="{florao()}"/></symbol>
<symbol id="divisor" viewBox="-80 -26 160 52"><g fill="currentColor">{divisor}<g transform="scale(-1 1)">{divisor}</g><path d="M0-8Q2-2 8 0Q2 2 0 8Q-2 2-8 0Q-2-2 0-8Z{bola(0,-23,1.8)}{bola(0,23,1.8)}"/></g><path fill="none" stroke="currentColor" stroke-width="1.8" d="{losango}"/></symbol>
</svg>
'''
(Path(__file__).parent / 'ornamentos.svg').write_text(svg, encoding='utf-8', newline='\n')
