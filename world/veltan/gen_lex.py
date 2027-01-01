import random,csv,re,glob,collections
random.seed(1727)
C=['p','t','k','b','d','g','m','n','s','sh','z','v','l','r','h'];V=list('aeiou')
RES={'na','ta','nu','ke','sa','mi','tu','lo','mina','tuni','loni'}
BADEND=('ma','ra','ki','sa','un','ol','tor','lan','ren','bel','ni','ro')
CORE={'hello':'salo','thank':'maro','please':'veli','yes':'sa','no':'nu','one':'ka','two':'shu','three':'tem','four':'vor','five':'pil','six':'zan','seven':'lek','eight':'bor','nine':'dun','ten':'sem',
'friend':'bavi','enemy':'gorun','house':'ruve','city':'kaste','country':'nomu','water':'ova','food':'sela','money':'kobi','trade':'tashe','peace':'shilen','war':'barun',
'go':'ira','come':'ema','see':'lumi','say':'toka','give':'dasu','take':'gelo','want':'bena','have':'huka','know':'sivo','make':'kera','big':'tolo','small':'piki','good':'zuli','bad':'kreg','today':'nuri','tomorrow':'zeta',
'I':'mi','you':'tu','he/she':'lo','we':'mina','you(pl)':'tuni','they':'loni'}
CORE_POS={'trade':'n','peace':'n','war':'n','money':'n','water':'n','food':'n','city':'n','country':'n','house':'n','friend':'n','enemy':'n','hello':'x'}
rows=[];seen=set()
for f in sorted(glob.glob('src/g*.txt')):
    for ln in open(f,encoding='utf8'):
        ln=ln.strip()
        if not ln or ln.count('|')!=2:continue
        en,p,ar=ln.split('|')
        k=(en,p)
        if k in seen:continue
        seen.add(k);rows.append((en,p,ar))
used=set(RES)|set(CORE.values())
def syl():
    s=random.choice(C)+random.choice(V)
    if random.random()<.25:s+=random.choice(['n','n','m','r','l','s'])
    return s
def okroot(w):
    if w in used or len(w)<2:return False
    if w.endswith(BADEND):return False
    if re.search(r'[^aeiou]{3}',w.replace('sh','S')):return False
    if re.search(r'(.)\1',w):return False
    return True
def newroot(n_syl):
    for _ in range(2000):
        w=''.join(syl() for _ in range(n_syl))
        if okroot(w):return w
    raise Exception('x')
corekeys={}
out=[]
for en,p,ar in rows:
    if en in CORE and CORE_POS.get(en,p)==p and en not in corekeys:
        w=CORE[en];corekeys[en]=1
    else:
        ns=1 if p=='x' and random.random()<.7 else (2 if random.random()<.6 else 3)
        w=newroot(ns)
    used.add(w);out.append(dict(v=w,pos=p,ar=ar,en=en,kind='root'))
# derivations
AFF={'v':[('tor','من {a}'),('ma','{a} (اسم الفعل)'),('lan','مكان {a}'),('bel','ما يمكن أن {a}'),('un','عكس أن {a}'),('ro','{a} مرة أخرى'),('ol','{a} بشدة')],
 'n':[('lan','مكان {a}'),('tor','من يعمل في {a}'),('ki','{a} صغير'),('ol','{a} كبير'),('ren','مجموعة {a}'),('sa','خاص بـ{a}')],
 'a':[('un','عكس {a}'),('ma','حالة كونه {a}'),('ra','بشكل {a}'),('ol','أكثر {a}'),('ki','{a} قليلًا'),('sa','يصبح {a}'),('tor','من هو {a}')]}
POS_D={'v':'v','n':'n','a':'a'}
roots=[r for r in out if r['pos'] in AFF]
need=10000-len(out);print('roots',len(out),'need derived',need)
pool=[]
maxk=max(len(x) for x in AFF.values())
for i in range(maxk):
    for r in roots:
        if i<len(AFF[r['pos']]):pool.append((r,AFF[r['pos']][i]))
der=[];dseen=set(used)
for r,(suf,tpl) in pool:
    if len(der)>=need:break
    w=r['v']+suf
    if w in dseen:continue
    dseen.add(w)
    npos={'v':{'tor':'n','ma':'n','lan':'n','bel':'a','un':'v','ro':'v','ol':'v'},'n':{'lan':'n','tor':'n','ki':'n','ol':'n','ren':'n','sa':'a'},'a':{'un':'a','ma':'n','ra':'x','ol':'a','ki':'a','sa':'v','tor':'n'}}[r['pos']][suf]
    der.append(dict(v=w,pos=npos,ar=tpl.format(a=r['ar']),en=r['en']+' +'+suf,kind='derived'))
allw=out+der
print('total',len(allw))
MAP={'sh':'ش','z':'تس','h':'خ','v':'و','p':'پ','b':'ب','t':'ت','k':'ك','d':'د','g':'گ','m':'م','n':'ن','s':'س','l':'ل','r':'ر','a':'ا','e':'ي','i':'ي','o':'و','u':'و'}
def pron(w):
    o='';i=0
    while i<len(w):
        if w[i:i+2]=='sh':o+='ش';i+=2
        else:o+=MAP[w[i]];i+=1
    return o
for w in allw:w['pr']=pron(w['v'])
allw.sort(key=lambda x:x['v'])
with open('LEXICON_veltan_ar.csv','w',encoding='utf-8-sig',newline='') as f:
    wr=csv.writer(f);wr.writerow(['veltan','pronunciation_ar','pos','arabic','english','kind'])
    for w in allw:wr.writerow([w['v'],w['pr'],w['pos'],w['ar'],w['en'],w['kind']])
with open('LEXICON_ar_veltan.csv','w',encoding='utf-8-sig',newline='') as f:
    wr=csv.writer(f);wr.writerow(['arabic','veltan','pronunciation_ar','pos','english','kind'])
    for w in sorted(allw,key=lambda x:x['ar']):wr.writerow([w['ar'],w['v'],w['pr'],w['pos'],w['en'],w['kind']])
print(collections.Counter(w['pos'] for w in allw),len(set(w['v'] for w in allw)))
print([ (w['v'],w['ar']) for w in allw[:6]])
