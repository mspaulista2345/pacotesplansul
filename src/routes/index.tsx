import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { Activity, ArrowDownUp, ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, FileSpreadsheet, FolderOpen, Grid2X2, HeartPulse, Layers3, List, Search, ShieldCheck, SlidersHorizontal, Stethoscope, X } from 'lucide-react';
import { getPackages, getSummary } from '@/lib/catalog.functions';
import { money, catalogSearchSchema } from '@/lib/catalog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import type { Database } from '@/integrations/supabase/types';
import { PackageComposition } from '@/components/package-composition';
import { extraFees } from '@/lib/composition';

type Package = Database['public']['Tables']['hospital_packages']['Row'];
const summaryOptions = queryOptions({ queryKey: ['catalog-summary'], queryFn: () => getSummary(), staleTime: 300_000 });
const listOptions = (s: { q?: string | undefined; specialty?: string | undefined; page?: number | undefined; sort?: string | undefined }) => queryOptions({ queryKey: ['packages', s.q ?? '', s.specialty ?? '', s.page ?? 1, s.sort ?? 'name'], queryFn: () => getPackages({ data: { q: s.q ?? '', specialty: s.specialty ?? '', page: s.page ?? 1, sort: s.sort ?? 'name' } }), staleTime: 60_000 });
export const Route = createFileRoute('/')({
  validateSearch: catalogSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => { await Promise.all([context.queryClient.ensureQueryData(summaryOptions), context.queryClient.ensureQueryData(listOptions(deps))]); },
  head: () => ({ meta: [{ title: 'Pacotes Hospitalares | Catálogo de procedimentos' }, { name: 'description', content: 'Consulte pacotes hospitalares por nome, código ou especialidade, com valores e composição detalhada.' }, { property: 'og:title', content: 'Pacotes Hospitalares' }, { property: 'og:description', content: 'Todos os seus pacotes hospitalares em uma única consulta.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: Dashboard,
});
const tones = ['mint', 'violet', 'blue', 'peach', 'rose', 'sand', 'cyan', 'indigo', 'coral', 'magenta', 'green', 'wine', 'teal', 'amber', 'slate', 'lime', 'plum', 'sky', 'gold', 'brick', 'forest', 'lilac', 'steel'];
const specialties = ['Angiologia', 'Cirurgia geral', 'Cirurgia torácica', 'Ambulatorial', 'Cirurgia de cabeça e pescoço', 'Cirurgia de mão', 'Broncoscopia', 'Endoscopia e colonoscopia', 'Ginecologia e obstetrícia', 'Mastologia', 'Oncologia', 'Hemoterapia', 'Oftalmologia', 'Ortopedia', 'Otorrinolaringologia', 'Endocrinologia', 'Endometriose', 'Pediatria', 'Urologia', 'Hemodinâmica', 'Neurocirurgia', 'Radiocirurgia', 'Radioiodoterapia'];
function specialtyTone(name: string) { return tones[specialties.indexOf(name)] ?? 'mint'; }
/** Kits de materiais têm só o valor total, sem parte hospitalar nem honorários. */
function hasBreakdown(p: Package) { return [p.hospital_value, p.medical_value, p.anesthesia_value].some(v => v !== null) || Boolean(p.hospital_code || p.medical_code || p.anesthesia_code); }
function SpecialtyBadge({ name }: { name: string }) { return <span className={`specialty-badge tone-${specialtyTone(name)}`}><span />{name}</span>; }
function Dashboard() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: summary } = useSuspenseQuery(summaryOptions);
  const { data: result, isFetching } = useSuspenseQuery(listOptions(search));
  const [selected, setSelected] = useState<Package | null>(null);
  const [about, setAbout] = useState(false);
  const [ready, setReady] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { setReady(true); }, []);
  const page = Math.max(1, search.page ?? 1);
  const pages = Math.max(1, Math.ceil(result.total / 12));
  const setFilter = (fields: Partial<typeof search>) => { void navigate({ to: '/', search: (old) => ({ ...old, ...fields }), replace: true, resetScroll: false }); };
  const clear = () => setFilter({ q: '', specialty: '', page: 1 });
  const groups = summary.groups ?? [];
  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="Pacotes Hospitalares — início"><span className="brand-icon"><HeartPulse size={23} strokeWidth={1.8} /></span><span>Pacotes<span className="brand-sub">Hospitalares</span></span></a>
      <div className="sidebar-section-label">ÁREA DE CONSULTA</div>
      <button className="nav-item active" onClick={clear}><Layers3 size={19} />Catálogo de pacotes<span className="nav-count">{summary.total}</span></button>
      <button className="nav-item" onClick={() => document.getElementById('specialty-filter')?.focus()}><Stethoscope size={19} />Especialidades<span className="nav-count plain">{summary.specialties}</span></button>
      <div className="sidebar-separator" />
      <div className="sidebar-section-label">ESPECIALIDADES</div>
      <div className="sidebar-specialties">{groups.map(g => <button key={g.specialty} className={`sidebar-specialty ${search.specialty === g.specialty ? 'selected' : ''}`} onClick={() => setFilter({ specialty: g.specialty, page: 1 })}><span className={`specialty-dot tone-${specialtyTone(g.specialty)}`} /><span>{g.specialty}</span><small>{g.count}</small></button>)}</div>
      <div className="sidebar-bottom"><div className="source-note"><span className="source-icon"><FileSpreadsheet size={19} /></span><strong>Uma base, todas as consultas</strong><p>Seus pacotes organizados a partir das planilhas originais.</p><span className="source-check"><Check size={13} />{summary.files} planilhas integradas</span></div><button className="nav-item help" onClick={() => setAbout(true)}><CircleHelp size={18} />Sobre os dados<ArrowRight size={15} /></button><div className="sidebar-footer"><span className="status-dot" />Catálogo disponível</div></div>
    </aside>
    <div className="main-shell">
      <header className="topbar"><div className="breadcrumbs"><span>Área de consulta</span><ChevronRight size={14} /><strong>Catálogo de pacotes</strong></div><span className="access-pill"><ShieldCheck size={15} />Consulta pública</span></header>
      <main>
        <div className="page-heading"><div><span className="eyebrow">INFORMAÇÃO QUE FACILITA O CUIDADO</span><h1>Catálogo de pacotes<span className="heading-dot">.</span></h1><p>Encontre o pacote certo. Consulte códigos, especialidades e valores em um só lugar.</p></div><span className="catalog-stamp"><span className="status-dot" />Base consolidada</span></div>
        <section className="stats-grid" aria-label="Resumo do catálogo">
          <div className="stat-card"><div className="stat-top"><span>Total de pacotes</span><span className="stat-icon tone-mint"><Layers3 size={20} /></span></div><strong>{summary.total}</strong><p><span className="tiny-dot" />Disponíveis para consulta</p></div>
          <div className="stat-card"><div className="stat-top"><span>Especialidades</span><span className="stat-icon tone-violet"><Stethoscope size={20} /></span></div><strong>{summary.specialties}</strong><p>Diferentes áreas de atendimento</p></div>
          <div className="stat-card"><div className="stat-top"><span>Planilhas integradas</span><span className="stat-icon tone-blue"><FileSpreadsheet size={20} /></span></div><strong>{summary.files.toString().padStart(2,'0')}</strong><p>Informações das fontes originais</p></div>
          <div className="stat-card"><div className="stat-top"><span>Valor médio dos pacotes</span><span className="stat-icon tone-peach"><Activity size={20} /></span></div><strong className="stat-money">{money(summary.average)}</strong><p>Considerando todos os pacotes</p></div>
        </section>
        <section className="catalog-panel" aria-label="Pesquisa de pacotes">
          <div className="catalog-panel-heading"><span className="panel-title"><FolderOpen size={19} />Explore o catálogo</span><span className="panel-caption">Uma busca. Todas as especialidades.</span></div>
          <div className="filter-row"><div className="search-field"><Search size={20} /><input ref={input} aria-label="Pesquisar pacotes" placeholder="Pesquise por nome, código ou especialidade..." value={search.q ?? ''} onChange={e => setFilter({ q: e.target.value, page: 1 })} />{search.q ? <button aria-label="Limpar pesquisa" onClick={() => setFilter({q:'',page:1})}><X size={16} /></button> : <span className="search-hint">Buscar</span>}</div><Select value={search.specialty || 'all'} onValueChange={v => setFilter({ specialty: v === 'all' ? '' : v, page: 1 })}><SelectTrigger id="specialty-filter" aria-label="Filtrar por especialidade" className="specialty-select"><SlidersHorizontal size={16} /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Todas as especialidades</SelectItem>{groups.map(g => <SelectItem key={g.specialty} value={g.specialty}>{g.specialty}</SelectItem>)}</SelectContent></Select></div>
          <div className="quick-filters"><span>Explorar:</span>{['Todas', 'Cirurgia geral', 'Angiologia', 'Ambulatorial', 'Cirurgia torácica'].map(s => <button key={s} className={(search.specialty ?? '') === (s === 'Todas' ? '' : s) ? 'chosen' : ''} onClick={() => setFilter({ specialty: s === 'Todas' ? '' : s, page: 1 })}>{s}</button>)}</div>
          <div className="results-toolbar"><div><strong>{result.total} pacotes</strong><span> encontrados{search.specialty ? ` em ${search.specialty}` : ' no catálogo'}</span>{isFetching && <span className="fetching"> • Atualizando</span>}</div><div className="view-controls"><Select value={search.sort ?? 'name'} onValueChange={v => setFilter({ sort: v, page: 1 })}><SelectTrigger aria-label="Ordenar pacotes" className="sort-select"><ArrowDownUp size={14} /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="name">Nome (A–Z)</SelectItem><SelectItem value="price-asc">Menor valor</SelectItem><SelectItem value="price-desc">Maior valor</SelectItem></SelectContent></Select><div className="view-switch"><button aria-label="Visualizar em lista" aria-pressed={search.view !== 'grid'} onClick={() => setFilter({ view: 'list' })}><List size={17} /></button><button aria-label="Visualizar em cartões" aria-pressed={search.view === 'grid'} onClick={() => setFilter({ view: 'grid' })}><Grid2X2 size={16} /></button></div></div></div>
          {result.rows.length === 0 ? <div className="empty-state"><Search size={30} /><h2>Nenhum pacote encontrado</h2><p>Tente outro nome ou código, ou escolha uma especialidade diferente.</p><button className="primary-button" onClick={clear}>Limpar filtros</button></div> : search.view === 'grid' ? <div className="package-grid">{result.rows.map(p => <button className="package-tile" key={p.id} onClick={() => setSelected(p)}><SpecialtyBadge name={p.specialty} /><h3>{p.name.toLocaleLowerCase('pt-BR')}</h3><code>{p.code}</code><div><strong>{money(p.total_value)}</strong><ArrowRight size={17} /></div></button>)}</div> : <div className="table-scroll"><table className="packages-table"><thead><tr><th>CÓDIGO DO PACOTE</th><th>NOME DO PACOTE</th><th>ESPECIALIDADE</th><th className="value-cell">VALOR TOTAL</th><th><span className="sr-only">Detalhes</span></th></tr></thead><tbody>{result.rows.map(p => <tr key={p.id}><td><code>{p.code}</code></td><td><button className="package-name" onClick={() => setSelected(p)}>{p.name.toLocaleLowerCase('pt-BR')}</button></td><td><SpecialtyBadge name={p.specialty} /></td><td className="value-cell">{money(p.total_value)}</td><td><button className="detail-button" aria-label={`Ver detalhes de ${p.name}`} onClick={() => setSelected(p)}><ArrowRight size={17} /></button></td></tr>)}</tbody></table></div>}
          <div className="pagination"><span>Mostrando <strong>{result.rows.length ? (page - 1) * 12 + 1 : 0}–{Math.min(page * 12, result.total)}</strong> de <strong>{result.total}</strong> pacotes</span><div><button className="page-arrow" aria-label="Página anterior" disabled={page <= 1} onClick={() => setFilter({ page: page - 1 })}><ChevronLeft size={16} /></button>{Array.from({length:Math.min(5,pages)},(_,i) => { const n = Math.max(1,Math.min(page - 2,pages - 4)) + i;return <button key={n} className={`page-number ${page===n?'current':''}`} aria-label={`Página ${n}`} aria-current={page === n ? 'page' : undefined} onClick={() => setFilter({page:n})}>{n}</button>;})}{pages>5 && <span className="pages-total">/ {pages}</span>}<button className="page-arrow" aria-label="Próxima página" disabled={page >= pages} onClick={() => setFilter({ page: page + 1 })}><ChevronRight size={16} /></button></div></div>
        </section>
        <section className="distribution"><div className="distribution-heading"><div><h2>Um olhar sobre as especialidades</h2><p>Como os pacotes estão distribuídos no catálogo.</p></div><span>{summary.specialties} especialidades</span></div><div className="distribution-bar">{groups.map(g => <div key={g.specialty} className={`tone-${specialtyTone(g.specialty)}`} style={{width:`${g.count / summary.total * 100}%`}} title={`${g.specialty}: ${g.count} pacotes`} />)}</div><div className="distribution-legend">{groups.map(g => <button key={g.specialty} onClick={() => setFilter({specialty:g.specialty,page:1})}><span className={`specialty-dot tone-${specialtyTone(g.specialty)}`} />{g.specialty}<strong>{g.count}</strong></button>)}</div></section>
        <footer className="page-footer"><span><ShieldCheck size={14} />Valores e informações preservados das planilhas de origem.</span><span>Pacotes Hospitalares · Central de consulta</span></footer>
      </main>
    </div>
    <Dialog open={selected !== null} onOpenChange={open => { if(!open)setSelected(null); }}><DialogContent className="detail-dialog">{selected && <><SpecialtyBadge name={selected.specialty}/><DialogTitle className="detail-title">{selected.name}</DialogTitle><DialogDescription>Composição completa, procedimentos e valores da planilha original.</DialogDescription><div className="detail-total"><span>Valor total do pacote</span><strong>{money(selected.total_value)}</strong></div>{hasBreakdown(selected) && <div className="breakdown">{[{label:'Parte hospitalar',value:selected.hospital_value,code:selected.hospital_code},{label:'Honorários médicos',value:selected.medical_value,code:selected.medical_code},...extraFees(selected.composition),{label:'Anestesiologia',value:selected.anesthesia_value,code:selected.anesthesia_code}].map(item => <div key={item.label}><span>{item.label}<code>{item.code || 'Código não informado'}</code></span><strong>{money(item.value)}</strong></div>)}</div>}<PackageComposition data={selected.composition} /><div className="detail-source"><FileSpreadsheet size={15}/><span>Origem: {selected.source_file}<br/>Aba: {selected.source_sheet}</span></div></>}</DialogContent></Dialog>
    <Dialog open={about} onOpenChange={setAbout}><DialogContent><BookOpen className="text-primary" size={26}/><DialogTitle>Sobre os dados do catálogo</DialogTitle><DialogDescription>{summary.total} pacotes organizados a partir das {summary.files} planilhas fornecidas.</DialogDescription><p className="about-copy">Os valores são os totais informados nas planilhas, sem reajustes. O código exibido na lista corresponde à parte hospitalar. A pesquisa também encontra os códigos de honorários, anestesiologia e procedimentos incluídos. Campos vazios são apresentados como “Não informado”.</p><p className="about-copy">Abra um pacote para consultar a composição, os procedimentos e as informações completas da aba original.</p></DialogContent></Dialog>
    {ready && <span hidden data-testid="catalog-ready" />}
  </div>;
}
