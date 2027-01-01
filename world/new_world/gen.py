import random,json,difflib,re
random.seed(2026)
REAL="""afghanistan albania algeria andorra angola argentina armenia australia austria azerbaijan bahamas bahrain bangladesh barbados belarus belgium belize benin bhutan bolivia bosnia botswana brazil brunei bulgaria burkina burundi cambodia cameroon canada chad chile china colombia comoros congo croatia cuba cyprus czechia denmark djibouti dominica ecuador egypt eritrea estonia eswatini ethiopia fiji finland france gabon gambia georgia germany ghana greece grenada guatemala guinea guyana haiti honduras hungary iceland india indonesia iran iraq ireland israel italy jamaica japan jordan kazakhstan kenya kiribati kosovo kuwait kyrgyzstan laos latvia lebanon lesotho liberia libya liechtenstein lithuania luxembourg madagascar malawi malaysia maldives mali malta mauritania mauritius mexico micronesia moldova monaco mongolia montenegro morocco mozambique myanmar namibia nauru nepal netherlands nicaragua niger nigeria norway oman pakistan palau panama paraguay peru philippines poland portugal qatar romania russia rwanda samoa senegal serbia seychelles singapore slovakia slovenia somalia spain sudan suriname sweden switzerland syria taiwan tajikistan tanzania thailand togo tonga tunisia turkey turkmenistan tuvalu uganda ukraine uruguay uzbekistan vanuatu vatican venezuela vietnam yemen zambia zimbabwe""".split()
R={
'North':dict(on=['th','k','g','h','s','r','t','d','l','m','v','br'],v='oauee',co=['r','n','m','l','k','d'],suf=['mark','gard','vik','dal','heim'],n=45,tag='الشمال البارد'),
'East':dict(on=['k','sh','n','t','m','r','y','h','s','d','z'],v='aiuoae',co=['n','r','m'],suf=['shi','ran','mei','toro','kan'],n=45,tag='الشرق الطويل'),
'South':dict(on=['z','b','k','l','r','m','n','t','d','g','s'],v='aoaouia',co=['n','m','r','l'],suf=['nda','ma','ba','ko','sa'],n=45,tag='الجنوب الحار'),
'West':dict(on=['v','m','l','s','r','t','k','d','b','p','f','g'],v='aeiouo',co=['n','r','l','s','m'],suf=['ia','onia','avia','eria','ora'],n=45,tag='الغرب القديم'),
'Center':dict(on=['s','m','l','p','c','r','d','v','n','f','t'],v='eiaeou',co=['r','n','l','m'],suf=['ra','en','ire','enne','ona'],n=45,tag='الوسط التجاري'),
'Islands':dict(on=['m','t','n','k','l','v','h','p','f','s','r'],v='aouiea',co=[],suf=['oa','ki','ai','ua','ele'],n=40,tag='الجزر'),
}
AR={'a':'ا','e':'ي','i':'ي','o':'و','u':'و','b':'ب','d':'د','f':'ف','g':'ج','h':'ه','k':'ك','l':'ل','m':'م','n':'ن','p':'ب','r':'ر','s':'س','t':'ت','v':'ڤ','z':'ز','y':'ي','c':'س','x':'كس'}
def ar(n):
    n=n.lower();out='';i=0
    while i<len(n):
        two=n[i:i+2]
        if two=='sh':out+='ش';i+=2;continue
        if two=='th':out+='ث';i+=2;continue
        ch=n[i]
        if i==0 and ch in 'aeiou':out+={'a':'أ','e':'إ','i':'إ','o':'أو','u':'أو'}[ch]
        elif ch in 'aeiou' and i>0 and n[i-1] in 'aeiou' and ch==n[i-1]:pass
        elif ch in 'aeiou' and i>0 and (ch in 'aeiou')==True and False:pass
        else:out+=AR[ch]
        i+=1
    # drop vowel letter after a consonant for short 'a' mid-word: keep as is (readable)
    return out
def syl(r):
    c=R[r];s=random.choice(c['on'])+random.choice(c['v'])
    if c['co'] and random.random()<.35:s+=random.choice(c['co'])
    return s
def ok(n,size=None):
    if re.search(r'(..).*\1',n) and len(n)>6:return False
    if re.search(r'([bcdfghjklmnprstvz]).*\1.*\1',n):return False
    if re.search(r'rr|kk|mm|nn|dd|ll|ss',n):return False
    if re.search(r'[^aeiou]{4}',n) or re.search(r'(.)\1\1',n):return False
    if not 4<=len(n)<=(12 if size=='l' else 9):return False
    for x in REAL:
        if difflib.SequenceMatcher(None,n,x).ratio()>.72 or x.startswith(n[:5]) and len(n)>=5 and n[:5]==x[:5]:return False
    return True
def make(r,size):
    c=R[r]
    if size=='s':n=syl(r)+syl(r)
    elif size=='m':n=syl(r)+syl(r)+syl(r)
    else:n=syl(r)+syl(r)+random.choice(c['suf']) if random.random()<.7 else syl(r)+syl(r)+syl(r)+random.choice(c['suf'])
    if size=='s':n=n[:7]
    return n.capitalize()
names=[];seen=set();out=[]
for r,c in R.items():
    k=0;plan=['s']*int(c['n']*.4)+['m']*int(c['n']*.4);plan+=['l']*(c['n']-len(plan))
    random.shuffle(plan)
    for size in plan:
        for _ in range(500):
            n=make(r,size)
            if ok(n.lower(),size) and n.lower() not in seen and all(difflib.SequenceMatcher(None,n.lower(),s).ratio()<.8 for s in seen):
                seen.add(n.lower());out.append((r,size,n));break
caps=set()
res=[]
for r,size,n in out:
    for _ in range(500):
        cp=make(r,'s')
        if ok(cp.lower()) and cp.lower() not in seen and cp.lower() not in caps:caps.add(cp.lower());break
    res.append(dict(region=r,size=size,name=n,ar=ar(n),capital=cp,capital_ar=ar(cp)))
json.dump(res,open('countries.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(len(res))
for r in R:
    print('\n##',r,R[r]['tag']);print(' · '.join(f"{x['name']} ({x['ar']})" for x in res if x['region']==r))
