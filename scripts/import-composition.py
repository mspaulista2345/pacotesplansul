"""Extract original workbook sections into structured dashboard data; never modify uploads."""
import csv,json,re,glob,warnings
from pathlib import Path
import openpyxl
warnings.filterwarnings('ignore', category=UserWarning)

def text(v):
 return ' '.join(str(v).split()) if v is not None else ''

def cell_data(c):
 v=c.value
 if isinstance(v,(int,float)):
  return {'value':round(v,8),'kind':'money' if 'R$' in c.number_format else 'number'}
 return {'value':text(v),'kind':'text'}

def extract(s,start=6,end=None):
 sections=[]; current=None; financial=None;left=0
 for row in s.iter_rows(min_row=start,max_row=end):
  cells=[c for c in row if c.value is not None]
  if not cells:continue
  # The account table normally starts in column A, but some sheets shift it to the right.
  start_cell=next((i for i,c in enumerate(row) if 'SEGMENTO DA CONTA' in text(c.value)),None)
  if start_cell is not None:financial=row[0].row;left=start_cell;break
  # Bold list items ("* Tirofiban", "01 conjunto (Kit)...") belong to the section above them.
  item=re.match(r'[*•\d]',text(cells[0].value)) and current
  if len(cells)==1 and cells[0].font.bold and not item:
   current={'title':text(cells[0].value).rstrip(':'),'rows':[],'notes':[]}
   sections.append(current)
  else:
   if current is None:
    current={'title':'Composição do pacote','rows':[],'notes':[]};sections.append(current)
   if len(cells)==1 and isinstance(cells[0].value,str) and (len(text(cells[0].value))>70 or cells[0].column==1 or item):
    current['notes'].append(text(cells[0].value))
   else:
    current['rows'].append({'cells':{str(c.column):cell_data(c) for c in cells},'header':all(c.font.bold for c in cells)})
 account=None;incidents=None
 if financial:
  top=list(s.iter_rows(min_row=financial,max_row=financial))[0]
  account={'title':'Segmento da conta','headers':['Segmento da conta',text(top[left+1].value) or 'Valor'],'rows':[]}
  # The incidents table sits to the right of the account amounts, after one or two empty columns.
  right=[c for c in top[left+2:] if c.value is not None];head_cols=[]
  if right:incidents={'title':text(right[0].value),'headers':[],'rows':[]}
  for row in s.iter_rows(min_row=financial+1):
   if row[left].value is not None:
    account['rows'].append({'label':text(row[left].value),'amount':cell_data(row[left+1]),'emphasis':bool(row[left].font.bold)})
   vals=[cell_data(c) for c in row[left+2:] if c.value is not None]
   # Some sheets place the incidents title one row below the account title.
   if vals and incidents is None:
    if 'TABELA' in str(vals[0]['value']).upper():incidents={'title':vals[0]['value'],'headers':[],'rows':[]}
    continue
   if vals:
    if not incidents['headers']:
     head_cols=[i for i,c in enumerate(row) if i>=left+2 and c.value is not None]
     incidents['headers']=[text(row[i].value) for i in head_cols]
    # A row with blanks keeps each value under its own heading.
    else: incidents['rows'].append(vals if len(vals)>=len(head_cols) else [cell_data(row[i]) for i in head_cols])
 return {'sections':sections,'account':account,'incidents':incidents}

if __name__=='__main__':
 import argparse
 parser=argparse.ArgumentParser();parser.add_argument('--catalog',required=True);parser.add_argument('--uploads',required=True);parser.add_argument('--output',required=True);args=parser.parse_args()
 packages=json.load(open(args.catalog))
 ids={(p['source_file'],p['source_sheet']):p['id'] for p in packages}
 allrows=[]
 for path in glob.glob(str(Path(args.uploads)/'*.xlsx')):
  for s in openpyxl.load_workbook(path,data_only=True):
   key=(Path(path).name,s.title)
   if key not in ids:continue
   comp=extract(s);allrows.append({'id':ids[key],'composition':json.dumps(comp,ensure_ascii=False)})
 with open(args.output,'w') as f:
  w=csv.DictWriter(f,fieldnames=['id','composition']);w.writeheader();w.writerows(allrows)
 print(f'Composição extraída: {len(allrows)} pacotes')
 p=next(r for r in allrows if r['id']==1); print(json.dumps(json.loads(p['composition']),ensure_ascii=False,indent=2))
