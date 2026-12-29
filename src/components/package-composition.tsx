import { ClipboardList, ReceiptText, Stethoscope } from 'lucide-react';
import { compositionSchema, formatCompositionCell, sectionColumns } from '@/lib/composition';
export function PackageComposition({ data }: { data: unknown }) {
  const parsed = compositionSchema.safeParse(data);
  if (!parsed.success) return <p className="composition-unavailable">A composição completa deste pacote não está disponível.</p>;
  const composition = parsed.data;
  // "COMPOSIÇÃO DO VALOR" é só a faixa acima das seções em algumas abas, sem conteúdo próprio.
  const sections = composition.sections.filter(s => s.title !== 'COMPOSIÇÃO DO VALOR' || s.rows.length > 0 || s.notes.length > 0);
  return <div className="package-composition">
    <div className="composition-intro"><ClipboardList size={18}/><div><h2>Composição completa do pacote</h2><p>Seções e valores organizados conforme a planilha original.</p></div></div>
    {sections.map((section, index) => {
      const columns = sectionColumns(section.rows);
      const headers = section.rows.filter(r => r.header);
      const body = section.rows.filter(r => !r.header);
      const daily = section.title === 'DIÁRIAS';
      return <section className="composition-section" key={`${section.title}-${index}`} aria-label={section.title}>
        <h3><span className="composition-section-number">{String(index + 1).padStart(2,'0')}</span>{section.title}</h3>
        {section.rows.length > 0 && <div className="composition-table-scroll" tabIndex={0} role="region" aria-label={`Tabela de ${section.title}`}><table className={`composition-table ${daily ? 'daily-table' : ''}`}>
          {(headers.length > 0 || daily) && <thead>{daily && headers.length === 0 ? <tr><th>Quantidade de diárias</th><th>Unidade / acomodação</th></tr> : headers.map((r,i) => <tr key={i}>{columns.map(c => <th key={c}>{formatCompositionCell(r.cells[c])}</th>)}</tr>)}</thead>}
          <tbody>{body.map((r,i) => <tr key={i}>{columns.map(c => <td key={c} className={typeof r.cells[c]?.value === 'number' || c === '1' && columns.length > 2 ? 'composition-numeric' : ''}>{formatCompositionCell(r.cells[c])}</td>)}</tr>)}</tbody>
        </table></div>}
        {section.notes.length > 0 && <div className="composition-notes">{section.notes.map((note,i) => <p key={i}>{note}</p>)}</div>}
        {section.rows.length === 0 && section.notes.length === 0 && <p className="composition-empty">Sem informações adicionais na planilha original.</p>}
      </section>;
    })}
    {(composition.account || composition.incidents) && <div className="composition-financial-grid">
      {composition.account && <section className="composition-section" aria-label="Segmento da conta"><h3><ReceiptText size={16}/>Segmento da conta</h3><div className="composition-table-scroll"><table className="composition-table account-table"><thead><tr>{composition.account.headers.map((h,i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{composition.account.rows.map((r,i) => <tr key={i} className={r.emphasis ? 'account-total' : ''}><td>{r.label}</td><td className="composition-numeric">{formatCompositionCell(r.amount)}</td></tr>)}</tbody></table></div></section>}
      {composition.incidents && <section className="composition-section" aria-label="Tabela de intercorrências"><h3><Stethoscope size={16}/>Tabela de intercorrências</h3><div className="composition-table-scroll" tabIndex={0} role="region" aria-label="Valores de intercorrências"><table className="composition-table incident-table"><thead><tr>{composition.incidents.headers.map((h,i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{composition.incidents.rows.map((r,i) => <tr key={i}>{r.map((c,j) => <td key={j} className={c.kind === 'money' || j===0 ? 'composition-numeric' : ''}>{formatCompositionCell(c)}</td>)}</tr>)}</tbody></table></div>{composition.incidents.rows.length === 0 && <p className="composition-empty">Sem intercorrências informadas na planilha.</p>}</section>}
    </div>}
  </div>;
}
