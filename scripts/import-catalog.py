"""Build the full catalog CSV (packages + composition) from the original workbooks; never modifies uploads."""
import argparse,csv,glob,importlib.util,json,re,unicodedata,warnings
from pathlib import Path
import openpyxl
warnings.filterwarnings('ignore',category=UserWarning)
spec=importlib.util.spec_from_file_location('composition',Path(__file__).parent/'import-composition.py')
composition=importlib.util.module_from_spec(spec);spec.loader.exec_module(composition)
NAMES={'CIRURGIA_CABEÇA_E_PESCOÇO.xlsx':'Cirurgia de cabeça e pescoço','PACOTE_AMBULATORIAL.xlsx':'Ambulatorial','PACOTE_ANGIOLOGIA.xlsx':'Angiologia','PACOTE_BRONCOSCOPIA.xlsx':'Broncoscopia','PACOTE_CIRURGIA_DE_MÃO.xlsx':'Cirurgia de mão','PACOTE_CIRURGIA_GERAL.xlsx':'Cirurgia geral','PACOTE_CIRURGIA_TORÁCICA.xlsx':'Cirurgia torácica'}
SKIP={'ÍNDICE','LISTA DE PACOTES','PACOTES'}
def plain(v):
 return ''.join(c for c in unicodedata.normalize('NFD',v.lower()) if unicodedata.category(c)!='Mn')
parser=argparse.ArgumentParser();parser.add_argument('--uploads',required=True);parser.add_argument('--output',required=True);args=parser.parse_args()
rows=[]
for path in sorted(glob.glob(str(Path(args.uploads)/'*.xlsx'))):
 source=unicodedata.normalize('NFC',Path(path).name)
 for s in openpyxl.load_workbook(path,data_only=True):
  if s.title in SKIP:continue
  name=' '.join(str(s.cell(3,3).value or s.title).split())
  codes=[re.findall(r'\b\d{8}\b',str(s.cell(4,c).value or '')) for c in (1,3,5)]
  vals=[round(float(v),2) if isinstance(v,(int,float)) else '' for v in (s.cell(5,c).value for c in (1,3,5,7))]
  proc=[{'code':str(int(r[0])),'name':str(r[1] or ''),'porte':str(r[5] or '')} for r in list(s.values)[6:] if isinstance(r[0],(int,float)) and r[0]>=10000000]
  details=[' | '.join(str(v) for v in r if v is not None) for r in list(s.values)[5:] if any(v is not None for v in r)]
  allcodes=[c for g in codes for c in g]+[p['code'] for p in proc]
  first=lambda g:g[0] if g else ''
  rows.append({'id':len(rows)+1,'name':name,'specialty':NAMES[source],'code':first(codes[0]) or first(allcodes),'hospital_code':first(codes[0]),'medical_code':first(codes[1]),'anesthesia_code':first(codes[2]),'hospital_value':vals[0],'medical_value':vals[1],'anesthesia_value':vals[2],'total_value':vals[3],'source_file':source,'source_sheet':s.title,'procedures':json.dumps(proc,ensure_ascii=False),'details':json.dumps(details,ensure_ascii=False),'search_text':plain(' '.join([name,NAMES[source]]+allcodes)),'composition':json.dumps(composition.extract(s),ensure_ascii=False)})
with open(args.output,'w') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
print('Pacotes:',len(rows))
