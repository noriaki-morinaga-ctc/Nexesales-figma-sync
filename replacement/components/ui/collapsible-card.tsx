import { useEffect, useId, useLayoutEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from './collapsible';
import { cn } from './utils';
import {
  CARD_CLASS,
  CARD_HEADER_CLASS,
  CARD_TITLE_CLASS,
} from '@/styles/commonStyles';

interface CollapsibleCardProps {
  // ヘッダーに表示するタイトル（文字列・任意要素どちらも可）
  title: React.ReactNode;
  // 開閉状態（制御モード。省略時は defaultOpen による非制御モード）
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  // 非制御モードの初期開閉状態（既定は展開）
  defaultOpen?: boolean;
  // 外側カードの className 上書き・追加
  className?: string;
  // 本文ラッパーの className（省略時は children をそのまま描画）
  contentClassName?: string;
  // 親フレックスの余り高さいっぱいまでカードを広げる。
  // 一覧グリッドのように「ページではなくカードの中だけをスクロールさせたい」場合に使う。
  // 開いている間だけ伸び、折り畳み時はヘッダーのみの高さに戻る。
  fillParent?: boolean;
  // ヘッダーバーに置く操作要素（ボタン・入力・ラジオなど）。
  // 開閉トリガー（button要素）の外側に描画されるため、
  // クリックしてもカードは開閉せず、HTMLのbuttonネスト制約にも違反しない。
  // 指定時はシェブロンが操作要素の右側（バー右端）に配置される。
  headerActions?: React.ReactNode;
  // タイトルのすぐ右に置く表示の切替（値を変えず見え方だけ変えるもの。実数表示／差分表示・原価軸・表示単位など）。
  // 一括操作などの更新系は置かず headerActions へ（→ 02 §6「カードの見出しの行の左右」・UX-135）。
  // headerActions と同じく開閉トリガーの外側に描画され、押してもカードは開閉しない。
  titleActions?: React.ReactNode;
  // タイトルの文字に足すクラス（例：複数のカードでタイトルの幅をそろえ、titleActions の位置を縦にそろえる min-w-*）
  titleClassName?: string;
  // 折り畳んでいる間だけタイトルの右に出す要約（検索条件カードで、値が入っている項目を
  // buildSearchSummary（ui/search-summary.ts）で並べた文字列を渡す）。入りきらない分は
  // 末尾を「…」で省略し、ホバーで全文を出す。空文字・省略時は何も出さない。
  collapsedSummary?: string;
  children: React.ReactNode;
}

// シェブロン（開閉状態で回転）。Radix の data-state を使うため制御／非制御どちらでも動作する。
// 色は紺系（brand-navy-700、ホバーで brand-navy-900。UI/UX UX-031 → 01「画面の配色」）
const Chevron = () => (
  <ChevronDown className="h-5 w-5 text-brand-navy-700 transition-transform duration-500 ease-in-out motion-reduce:transition-none group-hover:text-brand-navy-900 group-data-[state=open]:rotate-180" />
);

// 折り畳んでいる間だけ出す要約。開閉トリガー（group）の data-state で出し分ける。
const CollapsedSummary = ({ summary }: { summary?: string }) =>
  summary ? (
    <span
      className="hidden min-w-0 flex-1 truncate text-left text-sm text-gray-700 group-data-[state=closed]:block group-data-[state=closed]:animate-in group-data-[state=closed]:fade-in group-data-[state=closed]:duration-300"
      title={summary}
    >
      {summary}
    </span>
  ) : null;

// 余り高さいっぱいに広げるカード（fillParent）を開くときの動き。開くと同時にカードが余り高さまで伸びる
//（data-[state=open]:flex-1）ため、本文の高さの動き（globals.css の .collapsible-card-content）が効かず一瞬で開く。
// そこで、閉じていたときの高さ（見出しの行と枠）から開いた後の高さまで、カードの最小・最大の高さを
// 本文の開く動きと同じ 0.5 秒・ease-in-out で動かす（globals.css の --open-motion-duration ほか。UX-250）（Web Animations API。JS で測った値のため inline の指定。
// 閉じる動きは本文の高さの動きで出る）。開閉の印（data-state）が変わった直後、描く前に測って動かす
//（onOpenChange は非制御のとき描き直した後に呼ばれ、開く前の高さを測れないため）。
// Figma 計画一覧 #42・UI/UX UX-228（→ 02 §10.3 CollapsibleCard）
const FILL_CARD_OPEN_MS = 500;
const FILL_CARD_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';
// 1rem = 12.8px で rem に直す（→ CLAUDE.md）
const toRem = (px: number) => `${px / 12.8}rem`;
const useFillCardOpenMotion = (cardId: string, enabled: boolean) => {
  useEffect(() => {
    if (!enabled) return;
    const card = document.querySelector<HTMLElement>(
      `[data-collapsible-card="${CSS.escape(cardId)}"]`
    );
    if (!card) return;
    const observer = new MutationObserver(() => {
      if (card.dataset.state !== 'open') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
      // 閉じていたときの高さ＝見出しの行＋上下の枠
      const header = card.firstElementChild as HTMLElement | null;
      if (!header) return;
      const from =
        header.getBoundingClientRect().height +
        (card.offsetHeight - card.clientHeight);
      const to = card.getBoundingClientRect().height;
      if (to - from < 1) return;
      card.animate(
        [
          { minHeight: toRem(from), maxHeight: toRem(from) },
          { minHeight: toRem(to), maxHeight: toRem(to) },
        ],
        { duration: FILL_CARD_OPEN_MS, easing: FILL_CARD_EASING }
      );
    });
    observer.observe(card, {
      attributes: true,
      attributeFilter: ['data-state'],
    });
    return () => observer.disconnect();
  }, [cardId, enabled]);
};

// 基本情報・経費項目別合計値などで使う開閉カードの共通部品。
// headerActions を渡すとヘッダー右側に操作要素を配置でき、それらは開閉しない
// （タイトル部とシェブロンが開閉トリガー／操作要素はトリガーの外側）。
export function CollapsibleCard({
  title,
  open,
  onOpenChange,
  defaultOpen = true,
  className,
  contentClassName,
  fillParent = false,
  headerActions,
  titleActions,
  titleClassName,
  collapsedSummary,
  children,
}: CollapsibleCardProps) {
  // 右端のシェブロン（アイコンだけのボタン）の名前。タイトルが文字列ならそれを含める（→ 06）
  const toggleLabel =
    typeof title === 'string' ? `${title}の表示を切り替え` : '表示を切り替え';
  // 余り高さいっぱいに広げるカードを開くときの動きに使う、カードの目印（ui/collapsible は ref を受け取らないため data 属性で探す）
  const cardId = useId();
  useFillCardOpenMotion(cardId, fillParent);
  // 閉じて始まり、まだ一度も開いていないか。最初の表示では Radix が動きを止めるため、閉じる動きの最後の状態
  //（高さ 0・非表示）にならず中身が見えてしまう。その間だけ CSS で隠す（globals.css の data-initially-closed。UX-181）
  // 印は、開く動きに要る本文の高さを Radix が測った後（子の layout effect の後）、描く前に付ける
  const [startsClosed] = useState(() => !(open ?? defaultOpen));
  const [isInitiallyClosed, setIsInitiallyClosed] = useState(false);
  useLayoutEffect(() => {
    if (startsClosed) setIsInitiallyClosed(true);
  }, [startsClosed]);
  // 制御モードで親が開いたとき（開いた後は、閉じる動きに要る高さを Radix が測れるよう印を外す）
  if (isInitiallyClosed && open) setIsInitiallyClosed(false);
  const handleOpenChange = (next: boolean) => {
    if (next) setIsInitiallyClosed(false);
    onOpenChange?.(next);
  };
  return (
    <Collapsible
      open={open}
      onOpenChange={handleOpenChange}
      data-collapsible-card={cardId}
      defaultOpen={open === undefined ? defaultOpen : undefined}
      className={cn(
        // 白地・枠・影は共通のカード（CARD_CLASS。UI/UX UX-031）
        CARD_CLASS,
        'overflow-hidden mb-3',
        // 開いている間だけ余り高さを取る（折り畳み時に空のカードが伸びないようにする）
        fillParent && 'flex flex-col min-h-0 data-[state=open]:flex-1',
        className,
      )}
    >
      {headerActions || titleActions ? (
        // 操作要素がある場合：トリガーを「タイトル」と「シェブロン」に分け、
        // 操作要素はトリガーの外側に置く。シェブロンは常にバー右端。
        // titleActions はタイトルのすぐ右、headerActions はシェブロンの左（右寄せ）。
        <div className={cn(CARD_HEADER_CLASS, 'w-full gap-2 hover:bg-slate-50 transition-colors')}>
          {/* 開閉トリガーは画面ロック（screen-locked）下でも操作可能に保つ。
              data-keep-active でグレーアウト対象から除外し、pointer-events-auto で
              クリックを有効化する（ロック外では無害）。 */}
          <CollapsibleTrigger
            data-keep-active
            className={cn(
              'group flex items-center gap-4 text-left outline-none focus:outline-none focus-visible:outline-none focus:ring-0 pointer-events-auto',
              !titleActions && 'min-w-0 flex-1',
            )}
          >
            <span
            className={cn(
              CARD_TITLE_CLASS,
              // 要約を出すカードはタイトルを縮めず、要約の側を省略する
              collapsedSummary && 'shrink-0',
              titleClassName,
            )}
          >
              {title}
            </span>
            <CollapsedSummary summary={collapsedSummary} />
          </CollapsibleTrigger>
          {titleActions && (
            <>
              {/* タイトルとの間は gap-2 に ml-6 を足して 2rem 空け、タイトルとタイトル行の操作を見分けやすくする（UX-134。以前は 1rem） */}
              <div className="ml-6 flex items-center gap-2">{titleActions}</div>
              {/* タイトル側の操作と右端の間の余白も開閉トリガーにする（バーの任意の場所で開閉）。
                  見た目は空のため、キーボード操作・読み上げの対象からは外す。 */}
              <CollapsibleTrigger
                data-keep-active
                tabIndex={-1}
                aria-hidden="true"
                className="flex-1 self-stretch outline-none focus:outline-none pointer-events-auto"
              />
            </>
          )}
          {headerActions && (
            // シェブロンとの間は gap-2 に mr-2 を足して 1rem 空け、操作要素と開閉ボタンが詰まって見えないようにする
            <div className="mr-2 flex items-center gap-2">{headerActions}</div>
          )}
          <CollapsibleTrigger
            data-keep-active
            aria-label={toggleLabel}
            title={toggleLabel}
            className="group shrink-0 transition-colors outline-none focus:outline-none focus-visible:outline-none focus:ring-0 pointer-events-auto"
          >
            <Chevron />
          </CollapsibleTrigger>
        </div>
      ) : (
        // 操作要素が無い場合：バー全体が開閉トリガー
        <CollapsibleTrigger
          data-keep-active
          className={cn(
            CARD_HEADER_CLASS,
            'group w-full justify-between gap-4 hover:bg-slate-50 transition-colors outline-none focus:outline-none focus-visible:outline-none focus:ring-0 pointer-events-auto'
          )}
        >
          <span
            className={cn(
              CARD_TITLE_CLASS,
              // 要約を出すカードはタイトルを縮めず、要約の側を省略する
              collapsedSummary && 'shrink-0',
              titleClassName,
            )}
          >
            {title}
          </span>
          <CollapsedSummary summary={collapsedSummary} />
          <Chevron />
        </CollapsibleTrigger>
      )}
      {/* 開閉のアニメーションは globals.css の .collapsible-card-content（UX-046）。
          閉じても中身を消さずに残す（Radix 公式の forceMount）。開くたびに中の表（AG Grid）を作り直すと
          その間アニメーションが止まり、開く動きがぎこちなくなるため（UX-141）。閉じた中身は CSS で高さ 0・非表示にする */}
      <CollapsibleContent
        forceMount
        data-initially-closed={isInitiallyClosed ? '' : undefined}
        className={cn(
          'collapsible-card-content',
          // 余りの高さに広げるのは開いている間だけ。閉じている間も flex-1 だと、本文の高さの動き（高さ 0）が効かず
          // 一瞬で閉じ、中の余白の分だけ高さが残るため（UX-228）
          fillParent && 'flex flex-col min-h-0 data-[state=open]:flex-1'
        )}
      >
        {contentClassName ? (
          <div className={contentClassName}>{children}</div>
        ) : (
          children
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
