import type { ICellRendererParams } from 'ag-grid-community';

import type { ProductData } from '@/types/salesPlanRetail';

import { isEdiBreakdownRow } from './utilsEdiMatching';

// サマリ商品のセル：内訳行は「└」を付けて字下げする（補足8-6 図4-3）。開閉の印は行頭の EDI の列に出す。
export function EdiBreakdownSummaryCell(
  params: ICellRendererParams<ProductData>
) {
  const text = params.valueFormatted ?? String(params.value ?? '');
  if (!isEdiBreakdownRow(params.data)) return <span>{text}</span>;
  return (
    <span className="pl-4">
      <span aria-hidden="true">└ </span>
      {text}
    </span>
  );
}
