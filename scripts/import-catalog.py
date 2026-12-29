"""Build the full catalog CSV (packages + composition) from the original workbooks; never modifies uploads."""
import argparse,csv,glob,importlib.util,json,re,sys,unicodedata,warnings
sys.dont_write_bytecode=True
from pathlib import Path
import openpyxl
warnings.filterwarnings('ignore',category=UserWarning)
spec=importlib.util.spec_from_file_location('composition',Path(__file__).parent/'import-composition.py')
composition=importlib.util.module_from_spec(spec);spec.loader.exec_module(composition)
NAMES={'CIRURGIA_CABEÇA_E_PESCOÇO.xlsx':'Cirurgia de cabeça e pescoço','PACOTE_AMBULATORIAL.xlsx':'Ambulatorial','PACOTE_ANGIOLOGIA.xlsx':'Angiologia','PACOTE_BRONCOSCOPIA.xlsx':'Broncoscopia','PACOTE_CIRURGIA_DE_MÃO.xlsx':'Cirurgia de mão','PACOTE_CIRURGIA_GERAL.xlsx':'Cirurgia geral','PACOTE_CIRURGIA_TORÁCICA.xlsx':'Cirurgia torácica',
'PACOTE_COLONOSCOPIA_ENDOSCOPIA2.xlsx':'Endoscopia e colonoscopia','PACOTE_ENDOCRINOLOGIA.xlsx':'Endocrinologia','PACOTE_ENDOMETRIOSE.xlsx':'Endometriose','PACOTE_GINECOLOGIA_OBSTETRÍCIA_COMPLETO_OK_1.xlsx':'Ginecologia e obstetrícia','PACOTE_HEMOTERAPIA.xlsx':'Hemoterapia','PACOTE_MASTOLOGIA.xlsx':'Mastologia','PACOTE_OFTALMOLOGIA.xlsx':'Oftalmologia','PACOTE_ONCOLOGIA.xlsx':'Oncologia','PACOTE_ORTOPEDIA.xlsx':'Ortopedia','PACOTE_OTORRINOLARINGOLOGIA.xlsx':'Otorrinolaringologia',
'PACOTE_PEDIATRIA.xlsx':'Pediatria','PACOTE_UROLOGIA.xlsx':'Urologia','PACOTES_HEMODINAMICA_CATE_ANGIOPLASTIA.xlsx':'Hemodinâmica','PACOTES_HEMODINAMICA_TAVI_ADULTO_E_PEDIÁTRICO.xlsx':'Hemodinâmica','PACOTES_NEUROCIRURGIA.xlsx':'Neurocirurgia','PACOTES_RADIOCIRURGIA.xlsx':'Radiocirurgia','RADIOIODOTERAPIA.xlsx':'Radioiodoterapia'}
# The hemodynamics workbooks call their own package list "Cardiologia", so that word finds them too.
ALIASES={'Hemodinâmica':'Cardiologia'}
SKIP={'ÍNDICE','LISTA DE PACOTES','PACOTES'}
# Hidden second lines left over in some title cells; the visible title is the first line.
LEFTOVER={'VIDEOLAPAROSCOPIA','VIDEOENDOSCOPIA','COLECTOMIA TOTAL POR VIDEOLAPAROSCOPIA','(CONVENCIONAL)','POSTECTOMIA PEDIÁTRICA','ABERTO (CONVENCIONAL) - UNILATERAL'}
# Titles whose leftover text cannot be told apart by line alone, written as Excel shows them.
TITLES={('PACOTE_PEDIATRIA.xlsx','COLECTOMIA TOTAL OU PARCIAL'):'COLECTOMIA PEDIÁTRICA TOTAL OU PARCIAL COM OU SEM COLOSTOMIA – TRATAMENTO CIRÚRGICO ABERTO (CONVENCIONAL)',
('PACOTE_PEDIATRIA.xlsx','COLECTOMIA TOTAL  PARCIAL VIDEO'):'COLECTOMIA PEDIÁTRICA TOTAL OU PARCIAL COM OU SEM COLOSTOMIA – TRATAMENTO CIRÚRGICO POR VIDEOLAPAROSCOPIA',
('PACOTE_PEDIATRIA.xlsx','HÉRNIA UMBILICAL ASSOCIADA'):'HÉRNIA UMBILICAL PEDIÁTRICA – TRATAMENTO CIRÚRGICO – ASSOCIADA À POSTECTOMIA PEDIÁTRICA'}
def title(v):
 lines=[' '.join(l.split()) for l in v.strip().split('\n')]
 return ' '.join(lines[:1]+[l for l in lines[1:] if l and l not in LEFTOVER])
def proc_code(v):
 if isinstance(v,(int,float)):return str(int(v)) if v>=10000000 else ''
 m=re.match(r'\s*(\d{8})\b',v) if isinstance(v,str) else None
 return m.group(1) if m else ''
def plain(v):
 return ''.join(c for c in unicodedata.normalize('NFD',v.lower()) if unicodedata.category(c)!='Mn')
parser=argparse.ArgumentParser();parser.add_argument('--uploads',required=True);parser.add_argument('--output',required=True);args=parser.parse_args()
rows=[]
FIELDS=['id','name','specialty','code','hospital_code','medical_code','anesthesia_code','hospital_value','medical_value','anesthesia_value','total_value','source_file','source_sheet','procedures','details','search_text','composition']
def add(**r):
 r['search_text']=plain(' '.join([r['name'],r['specialty']]+r.pop('codes')+[ALIASES[k] for k in [r['specialty']] if k in ALIASES]))
 for k in('procedures','details','composition'):r[k]=json.dumps(r[k],ensure_ascii=False)
 rows.append({'id':len(rows)+1,**r})
def add_kits(s,source):
 """Material kits carry one code and one total, and a sheet may stack several of them."""
 starts=[r for r in range(1,s.max_row+1) if re.match(r'CÓDIGO:\s*\d{8}',str(s.cell(r,1).value or ''))]
 for i,top in enumerate(starts):
  end=starts[i+1]-2 if i+1<len(starts) else s.max_row
  assert 'VALOR TOTAL' in str(s.cell(top+1,1).value),(source,s.title)
  code=re.search(r'\d{8}',s.cell(top,1).value).group()
  details=[' | '.join(str(c) for c in r if c is not None) for r in s.iter_rows(min_row=top+2,max_row=end,values_only=True) if any(c is not None for c in r)]
  add(name=title(s.cell(top,3).value),specialty=NAMES[source],code=code,hospital_code='',medical_code='',anesthesia_code='',hospital_value='',medical_value='',anesthesia_value='',total_value=round(float(s.cell(top+2,1).value),2),source_file=source,source_sheet=s.title,procedures=[],details=details,composition=composition.extract(s,top+3,end),codes=[code])
# NAMES order keeps the ids already published: new workbooks go at the end of NAMES.
order=list(NAMES);paths={unicodedata.normalize('NFC',Path(p).name):p for p in glob.glob(str(Path(args.uploads)/'*.xlsx'))}
for source in sorted(paths,key=order.index):
 path=paths[source]
 for s in openpyxl.load_workbook(path,data_only=True):
  if s.title.replace('_',' ').strip() in SKIP:continue
  # Row holding "Valor Total (Parte Hospitalar)": normally 4, but some sheets have an extra line above it.
  head=next((r for r in range(1,12) if 'Parte Hospitalar' in str(s.cell(r,1).value or '')),None)
  if head is None:add_kits(s,source);continue
  name=TITLES.get((source,s.title)) or title(str(s.cell(3,3).value or s.title))
  codes=[re.findall(r'\b\d{8}\b',str(s.cell(head,c).value or '')) for c in (1,3,5)]
  vals=[round(float(v),2) if isinstance(v,(int,float)) else '' for v in (s.cell(head+1,c).value for c in (1,3,5,7))]
  proc=[{'code':proc_code(r[0]),'name':str(r[1] or ''),'porte':str(r[5] or '')} for r in list(s.values)[head+2:] if proc_code(r[0])]
  # Extra fee columns beyond hospital, surgeon, anesthesia and total (e.g. neonatology in deliveries).
  extras=[{'label':' '.join(re.sub(r'\(?\b\d{8}\b\)?','',str(s.cell(head,c).value)).split()),'code':(re.findall(r'\b\d{8}\b',str(s.cell(head,c).value)) or [''])[0],'value':round(float(s.cell(head+1,c).value),2)} for c in (2,4,6) if s.cell(head,c).value and isinstance(s.cell(head+1,c).value,(int,float))]
  comp=composition.extract(s,head+2)
  if extras:comp['extras']=extras
  # Some sheets list the surgeries covered between the title and the values.
  scope=[t for t in (composition.text(c.value) for r in s.iter_rows(min_row=4,max_row=head-1) for c in r) if t and t!=name]
  if scope:comp['sections'].insert(0,{'title':'DESCRIÇÃO','rows':[],'notes':scope})
  details=[' | '.join(str(v) for v in r if v is not None) for r in list(s.values)[head+1:] if any(v is not None for v in r)]
  allcodes=[c for g in codes for c in g]+[e['code'] for e in extras if e['code']]+[p['code'] for p in proc]
  first=lambda g:g[0] if g else ''
  add(name=name,specialty=NAMES[source],code=first(codes[0]) or first(allcodes),hospital_code=first(codes[0]),medical_code=first(codes[1]),anesthesia_code=first(codes[2]),hospital_value=vals[0],medical_value=vals[1],anesthesia_value=vals[2],total_value=vals[3],source_file=source,source_sheet=s.title,procedures=proc,details=details,composition=comp,codes=allcodes+scope)
with open(args.output,'w') as f:
 w=csv.DictWriter(f,fieldnames=FIELDS);w.writeheader();w.writerows(rows)
print('Pacotes:',len(rows))
