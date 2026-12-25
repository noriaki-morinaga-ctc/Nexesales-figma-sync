// 商流販売店関連マスタ：商品分類の列見出し（一覧・計画単位ビューで同じ部品。T-065）。
// 最初の「/」の後で改行する（例：「AS/」「通常品」）。2 行目が列の幅に入らないときはさらに折り返す。
// AG Grid 公式の innerHeaderComponent で表示だけを変える（列名は名称のまま。エクスポート・列のメニューに改行を入れない）。
// 行間は共通（grid.css の折り返す見出しの line-height）のまま

import type { CustomInnerHeaderProps } from 'ag-grid-react';
import { splitProductClassHeader } from '@/features/master/distribution-retailer-master/utilsView';

export function ProductClassHeader({ displayName }: CustomInnerHeaderProps) {
  const [head, tail] = splitProductClassHeader(displayName);
  return (
    <span>
      {head}
      {tail && (
        <>
          <br />
          {tail}
        </>
      )}
    </span>
  );
}
