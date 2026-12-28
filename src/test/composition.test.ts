import { describe, it, expect } from 'vitest';
import { extraFees, formatCompositionCell, sectionColumns } from '@/lib/composition';
describe('Composição do Excel', () => {
 it('preserva códigos sem separadores', () => expect(formatCompositionCell({value:30213053,kind:'number'})).toBe('30213053'));
 it('preserva quantidades fracionárias de diárias', () => expect(formatCompositionCell({value:2.1,kind:'number'})).toBe('2,1'));
 it('preserva valores monetários inclusive zero', () => {expect(formatCompositionCell({value:7772.42,kind:'money'})).toMatch(/7\.772,42/);expect(formatCompositionCell({value:0,kind:'money'})).toMatch(/0,00/);});
 it('mantém todas as colunas da tabela de honorários na ordem original', () => expect(sectionColumns([{cells:{'9':{value:5,kind:'number'},'2':{value:'Tireoidectomia',kind:'text'},'1':{value:30213053,kind:'number'},'6':{value:'9A',kind:'text'},'7':{value:100,kind:'number'},'8':{value:2,kind:'number'}}}])).toEqual(['1','2','6','7','8','9']));
 it('mostra o honorário neonatal dos pacotes de parto', () => {
  const fee = { label: 'HONORÁRIO NEO', code: '98421334', value: 360.23 };
  expect(extraFees({ sections: [], account: null, incidents: null, extras: [fee] })).toEqual([fee]);
  expect(extraFees({ sections: [], account: null, incidents: null })).toEqual([]);
 });
});
