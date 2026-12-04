# Render the existing red FTB / black TRI mark as a home-screen icon, no dependencies.
import math, os, struct, zlib, sys
root=sys.argv[1] if len(sys.argv)>1 else 'site'
os.makedirs(root+'/icons',exist_ok=True)
def rect(x,y,a,b,c,d): return a<=x<c and b<=y<d
def ellipse(x,y,cx,cy,rx,ry): return ((x-cx)/rx)**2+((y-cy)/ry)**2<=1
def sample(u,v):
    x=(u-.165)*100/.67
    y=(v-.286)*68/.428
    # Reconstructed letter shapes from the supplied FTB race artwork.
    red=rect(x,y,1,1,65,12) or rect(x,y,39,12,54,46) or rect(x,y,1,15,15,46) or rect(x,y,1,15,37,28)
    b=(rect(x,y,57,1,81,46) or (x>=80 and (ellipse(x,y,80,13,16,12) or ellipse(x,y,81,33,18,13)))) and not (rect(x,y,57,12,79,18) or ellipse(x,y,79,15,5,3) or rect(x,y,70,26,81,35) or ellipse(x,y,81,30.5,6,4.5))
    if red or b:
        t=(math.sin(y*.18)+1)*.5
        return (int(199+48*t),int(9+20*t),int(16+19*t))
    black=rect(x,y,31,49,68,50.5) or rect(x,y,31,65,68,66.5)
    black=black or rect(x,y,36,53,45,55.5) or rect(x,y,39,55,42,63)
    black=black or rect(x,y,47,53,50,63) or rect(x,y,50,53,55,55.5) or rect(x,y,53,55.5,56,58.5) or rect(x,y,50,58,54,60) or (59<=y<63 and 52+(y-59)*.7<=x<55+(y-59)*.7)
    black=black or rect(x,y,58,53,64,55.5) or rect(x,y,60,55,62.5,61) or rect(x,y,58,61,64,63)
    return (18,18,18) if black else (255,255,255)
def chunk(t,b): return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b)&0xffffffff)
def render(n):
    rows=[]
    for j in range(n):
        row=bytearray([0])
        for i in range(n):
            if j/n<.27 or j/n>.73 or i/n<.15 or i/n>.85: row.extend((255,255,255));continue
            values=[sample((i+dx)/n,(j+dy)/n) for dx,dy in ((.25,.25),(.75,.25),(.25,.75),(.75,.75))]
            row.extend(round(sum(v[k] for v in values)/4) for k in range(3))
        rows.append(row)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows),9))+chunk(b'IEND',b'')
for n in (180,192,512):
    with open(root+'/icons/ftb-'+str(n)+'.png','wb') as f:f.write(render(n))
