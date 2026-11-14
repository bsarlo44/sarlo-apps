#!/usr/bin/env python3
"""Extract factual observance labels from pdftotext -layout USCCB annual calendar.
Produces a DRAFT. Review all labels and variants before promoting to app data.
Never extracts readings or computes unverified future-year calendars.
"""
import sys,re,json,hashlib,datetime,pathlib
source=pathlib.Path(sys.argv[1]); year=int(sys.argv[2]); target=pathlib.Path(sys.argv[3]); raw=source.read_text()
months=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER']
config=json.loads(pathlib.Path(sys.argv[4]).read_text()) if len(sys.argv)>4 else json.loads((pathlib.Path(__file__).parent/f'liturgy-seasons-{year}.json').read_text())
assert config['year']==year, 'Season config must match the year'
entries={}
for m,month in enumerate(months,1):
    header=re.search(r'\b'+month+r' '+str(year)+r'\b',raw)
    if not header: raise ValueError('Missing month '+month)
    section=raw[header.end():]
    if m<12: section=section[:re.search(r'\b'+months[m]+r' '+str(year)+r'\b',section).start()]
    else: section=section.split('APPENDIX')[0]
    matches=list(re.finditer(r'^\s*(\d{1,2})\s+(SUN|Mon|Tue|Wed|Thu|Fri|Sat)\s+(.+)$',section,re.M))
    for index,match in enumerate(matches):
        day=int(match[1]); date=f'{year}-{m:02}-{day:02}'
        try: datetime.date.fromisoformat(date)
        except ValueError: continue
        text=section[match.end():matches[index+1].start() if index+1<len(matches) else len(section)]
        title=re.split(r'\s{2,}(?:white|green|red|violet|rose|black)',match[3])[0].strip()
        cont=[]
        for line in text.splitlines():
            if not line.strip(): continue
            if line.startswith(' '*10) and not re.search(r'\b(?:Solemnity|Memorial|Feast|Obligation)\b',line) and not re.search(r'\d|\[',line): cont.append(line.strip())
            else: break
        title=' '.join([title]+cont)
        rank=re.search(r'^\s*(Solemnity|Feast|Memorial)\b',text,re.M)
        optional=[]
        for bracket in re.findall(r'\[([^\]]+)\]',text,re.S):
            bracket=' '.join(bracket.split())
            if bracket!='Holyday of Obligation' and not re.search(r'\d',bracket): optional.append(bracket)
        season='Christmas' if date<=config['christmasEnd'] or date>=config['christmasStart'] else 'Lent' if config['lentStart']<=date<config['holyThursday'] else 'Holy Week; Paschal Triduum begins in the evening' if date==config['holyThursday'] else 'Paschal Triduum' if config['holyThursday']<date<config['easter'] else 'Easter' if config['easter']<=date<=config['pentecost'] else 'Advent' if config['adventStart']<=date<config['christmasStart'] else 'Ordinary Time'
        entry={'date':date,'title':title,'season':season,'rank':rank[1] if rank else None,'optionalMemorials':optional,'holyDayOfObligation':'[Holyday of Obligation]' in text,'qualification':'U.S. Roman Rite; diocesan and parish calendars may differ. Consult your diocese for obligations.'}
        if date in entries:
            entries[date].setdefault('variants',[]).append(entry)
        else: entries[date]=entry
expected=(datetime.date(year+1,1,1)-datetime.date(year,1,1)).days
assert len(entries)==expected, len(entries)
output={'year':year,'jurisdiction':'Roman Rite, dioceses of the United States','source':config['source'],'sourceRevision':'REVIEW REQUIRED','sourceTextSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'dataVersion':str(year)+'.draft','verificationDate':datetime.date.today().isoformat(),'status':'draft','entries':list(entries.values())}
target.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
print(f'Draft written: {len(entries)} dates. Review before promoting.')
