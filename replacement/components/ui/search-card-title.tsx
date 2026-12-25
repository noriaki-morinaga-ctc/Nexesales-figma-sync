import { Search } from 'lucide-react';

// 検索条件カードのタイトル（虫眼鏡のアイコン＋「検索条件」。画面共通）。
// CollapsibleCard の title に渡す（title={<SearchCardTitle />}）。画面でアイコンと文字を組まない（→ 05「カードヘッダー」・UX-229）
export function SearchCardTitle() {
  return (
    <span className="flex items-center gap-2">
      <Search className="h-5 w-5 text-gray-700" aria-hidden="true" />
      検索条件
    </span>
  );
}
