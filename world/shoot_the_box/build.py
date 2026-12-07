import base64,json,glob,os
d=os.path.dirname(os.path.abspath(__file__))
img={os.path.basename(f)[:-4]:'data:image/png;base64,'+base64.b64encode(open(f,'rb').read()).decode() for f in glob.glob(d+'/assets/*.png')}
h=open(d+'/game.src.html',encoding='utf8').read().replace('__IMG__',json.dumps(img))
open(d+'/ShootTheBox.html','w',encoding='utf8').write(h);print(len(h)//1024,'KB')
