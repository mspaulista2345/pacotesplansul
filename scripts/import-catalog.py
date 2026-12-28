"""Build the full catalog CSV (packages + composition) from the original workbooks; never modifies uploads."""
import argparse,csv,glob,importlib.util,json,re,unicodedata,warnings
from pathlib import Path
import openpyxl
warnings.filterwarnings('ignore',category=UserWarning)
spec=importlib.util.spec_from_file_location('composition',Path(__file__).parent/'import-composition.py')
composition=importlib.util.module_from_spec(spec);spec.loader.exec_module(composition)
NAMES={'CIRURGIA_CABEÇA_E_PESCOÇO.xlsx':'Cirurgia de cabeça e pescoço','PACOTE_AMBULATORIAL.xlsx':'Ambulatorial','PACOTE_ANGIOLOGIA.xlsx':'Angiologia','PACOTE_BRONCOSCOPIA.xlsx':'Broncoscopia','PACOTE_CIRURGIA_DE_MÃO.xlsx':'Cirurgia de mão','PACOTE_CIRURGIA_GERAL.xlsx':'Cirurgia geral','PACOTE_CIRURGIA_TORÁCICA.xlsx':'Cirurgia torácica',
'PACOTE_COLONOSCOPIA_ENDOSCOPIA2.xlsx':'Endoscopia e colonoscopia','PACOTE_ENDOCRINOLOGIA.xlsx':'Endocrinologia','PACOTE_ENDOMETRIOSE.xlsx':'Endometriose','PACOTE_GINECOLOGIA_OBSTETRÍCIA_COMPLETO_OK_1.xlsx':'Ginecologia e obstetrícia','PACOTE_HEMOTERAPIA.xlsx':'Hemoterapia','PACOTE_MASTOLOGIA.xlsx':'Mastologia','PACOTE_OFTALMOLOGIA.xlsx':'Oftalmologia','PACOTE_ONCOLOGIA.xlsx':'Oncologia','PACOTE_ORTOPEDIA.xlsx':'Ortopedia','PACOTE_OTORRINOLARINGOLOGIA.xlsx':'Otorrinolaringologia'}
SKIP={'ÍNDICE','LISTA DE PACOTES','PACOTES'}
# Hidden second lines left over in some title cells; the visible title is the first line.
LEFTOVER={'VIDEOLAPAROSCOPIA','VIDEOENDOSCOPIA','COLECTOMIA TOTAL POR VIDEOLAPAROSCOPIA'}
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
for path in sorted(glob.glob(str(Path(args.uploads)/'*.xlsx'))):
 source=unicodedata.normalize('NFC',Path(path).name)
 for s in openpyxl.load_workbook(path,data_only=True):
  if s.title.replace('_',' ').strip() in SKIP:continue
  # Row holding "Valor Total (Parte Hospitalar)": normally 4, but some sheets have an extra line above it.
  head=next(r for r in range(1,12) if 'Parte Hospitalar' in str(s.cell(r,1).value or ''))
  name=title(str(s.cell(3,3).value or s.title))
  codes=[re.findall(r'\b\d{8}\b',str(s.cell(head,c).value or '')) for c in (1,3,5)]
  vals=[round(float(v),2) if isinstance(v,(int,float)) else '' for v in (s.cell(head+1,c).value for c in (1,3,5,7))]
  proc=[{'code':proc_code(r[0]),'name':str(r[1] or ''),'porte':str(r[5] or '')} for r in list(s.values)[head+2:] if proc_code(r[0])]
  # Extra fee columns beyond hospital, surgeon, anesthesia and total (e.g. neonatology in deliveries).
  extras=[{'label':' '.join(re.sub(r'\(?\b\d{8}\b\)?','',str(s.cell(head,c).value)).split()),'code':(re.findall(r'\b\d{8}\b',str(s.cell(head,c).value)) or [''])[0],'value':round(float(s.cell(head+1,c).value),2)} for c in (2,4,6) if s.cell(head,c).value and isinstance(s.cell(head+1,c).value,(int,float))]
  comp=composition.extract(s,head+2)
  if extras:comp['extras']=extras
  details=[' | '.join(str(v) for v in r if v is not None) for r in list(s.values)[head+1:] if any(v is not None for v in r)]
  allcodes=[c for g in codes for c in g]+[e['code'] for e in extras if e['code']]+[p['code'] for p in proc]
  first=lambda g:g[0] if g else ''
  rows.append({'id':len(rows)+1,'name':name,'specialty':NAMES[source],'code':first(codes[0]) or first(allcodes),'hospital_code':first(codes[0]),'medical_code':first(codes[1]),'anesthesia_code':first(codes[2]),'hospital_value':vals[0],'medical_value':vals[1],'anesthesia_value':vals[2],'total_value':vals[3],'source_file':source,'source_sheet':s.title,'procedures':json.dumps(proc,ensure_ascii=False),'details':json.dumps(details,ensure_ascii=False),'search_text':plain(' '.join([name,NAMES[source]]+allcodes)),'composition':json.dumps(comp,ensure_ascii=False)})
with open(args.output,'w') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
print('Pacotes:',len(rows))
