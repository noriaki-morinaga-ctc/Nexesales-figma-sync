import { useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  type NoticeItem,
  bodyPreviewText,
  isNoticeVisible,
  renderNoticeBody,
  useNotices,
} from '@/features/master/notice-admin/useNotices';
import { Badge } from '@/components/ui/badge';
import {
  NOTICE_TITLE_COLOR_CLASS,
  NOTICE_TYPE_BADGE_CLASS,
  TYPE_CONFIG,
} from '@/features/master/notice-admin/components/NoticeUi';
import {
  CARD_ACTION_BUTTON_CLASS,
  CARD_ACTION_DONE_CLASS,
  CARD_ITEM_CLASS,
  CARD_TRIGGER_CLASS,
  DETAIL_LABEL_CLASS,
  EMPTY_MESSAGE,
  SORT_ITEM_CLASS,
} from '@/features/top/constants';
import { isNoticeRead } from '@/features/top/useNoticeReadAt';
import { useScrollOpenedCardIntoView } from '@/features/top/useScrollOpenedCardIntoView';

// 並び替えモード: priority=重要度順（既定） / date=掲載日時順
type NoticeSortType = 'priority' | 'date';

// 重要 → 一般 の順位
const rankOf = (n: NoticeItem) => (n.type === 'important' ? 0 : 1);

// 並び替え（掲載日時は "YYYY/MM/DD HH:mm" のため文字列比較で降順にできる）
const sortNotices = (notices: NoticeItem[], sort: NoticeSortType) =>
  [...notices].sort((a, b) => {
    if (sort === 'priority') {
      // 重要度順: 重要 → 一般、同区分内は掲載日時の降順
      if (rankOf(a) !== rankOf(b)) return rankOf(a) - rankOf(b);
      return b.date.localeCompare(a.date);
    }
    // 掲載日時順: 掲載日時の降順を最優先（同時刻は重要を上位＋id 昇順で安定化）
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    if (rankOf(a) !== rankOf(b)) return rankOf(a) - rankOf(b);
    return a.id - b.id;
  });

interface NoticePanelProps {
  // ログインユーザーの既読日時（お知らせ ID → 既読日時）
  readAt: Record<number, string>;
  onMarkRead: (id: number) => void;
  onMarkUnread: (id: number) => void;
}

// お知らせタブの中身。お知らせメンテ画面で「公開中」のお知らせのみ表示する
export function NoticePanel({
  readAt,
  onMarkRead,
  onMarkUnread,
}: NoticePanelProps) {
  const notices = useNotices();
  const [sort, setSort] = useState<NoticeSortType>('priority');
  // 展開中のカード（同時に1件のみ）
  const [expandedId, setExpandedId] = useState<string>('');
  // 一覧の枠。カードを開いたら、押したカードが枠の一番上に来る位置まで枠の中だけをスクロールする
  const listRef = useRef<HTMLDivElement>(null);
  useScrollOpenedCardIntoView(listRef, expandedId);

  const sortedNotices = useMemo(
    () => sortNotices(notices.filter(isNoticeVisible), sort),
    [notices, sort]
  );

  // セグメントの再押下で選択が外れないようにする（常にどちらかを選択）
  const handleSortChange = (value: string) => {
    if (value === 'priority' || value === 'date') setSort(value);
  };

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* 並び替え: 重要度順／掲載日時順 */}
      <div className="flex items-center justify-end gap-2 pb-2 shrink-0">
        <span className="text-xs text-gray-500">並び替え</span>
        <ToggleGroup
          type="single"
          variant="outline"
          value={sort}
          onValueChange={handleSortChange}
          aria-label="お知らせの並び替え"
        >
          <ToggleGroupItem value="priority" className={SORT_ITEM_CLASS}>
            重要度順
          </ToggleGroupItem>
          <ToggleGroupItem value="date" className={SORT_ITEM_CLASS}>
            掲載日時順
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto min-h-0">
        {sortedNotices.length === 0 && (
          <p className="py-6 text-center text-sm text-gray-500">
            {EMPTY_MESSAGE}
          </p>
        )}

        <Accordion
          type="single"
          collapsible
          value={expandedId}
          onValueChange={setExpandedId}
          className="space-y-2"
        >
          {sortedNotices.map((notice) => {
            const value = String(notice.id);
            const isExpanded = expandedId === value;
            const preview = bodyPreviewText(notice.body);
            const isRead = isNoticeRead(notice, readAt);
            // 種別バッジは「重要」のみ（badge 未定義の種別は出さない＝日時が左詰めになる。メンテ画面のプレビューと同じ）
            const typeConfig = TYPE_CONFIG[notice.type];
            return (
              <AccordionItem
                key={notice.id}
                value={value}
                data-card-value={value}
                className={CARD_ITEM_CLASS}
              >
                <AccordionTrigger className={CARD_TRIGGER_CLASS}>
                  <div className="min-w-0 flex-1">
                    {/* 上段: 重要バッジ（重要のみ）・掲載日時（右側の「既読にする」ボタン分は空けておく） */}
                    <div className="flex items-center gap-2 mb-1 pr-28">
                      {typeConfig.badge && (
                        <Badge
                          className={`${NOTICE_TYPE_BADGE_CLASS} ${typeConfig.badge}`}
                        >
                          {typeConfig.label}
                        </Badge>
                      )}
                      <span className="text-xs text-gray-500">
                        {notice.date}
                      </span>
                    </div>
                    <h3
                      className={`text-sm font-bold mb-1 truncate ${NOTICE_TITLE_COLOR_CLASS}`}
                    >
                      {notice.title}
                    </h3>
                    {/* 本文プレビュー（折りたたみ時のみ・1行） */}
                    {!isExpanded && preview && (
                      <p className="text-xs text-gray-600 truncate">
                        {preview}
                      </p>
                    )}
                  </div>
                </AccordionTrigger>

                {/* 開閉トリガー（button）の外側に置き、ボタンの入れ子を避ける。カードの開閉と並び順は変えない。
                    未読は「既読にする」、既読は灰色の「既読」を表示する（5.項目一覧 No.52）。
                    「既読」は押すと未読に戻す（カードを開いていなくても押せる）。マウスを載せると「未読に戻す」と出す（ほかの画面と同じ title 属性） */}
                {isRead ? (
                  <button
                    type="button"
                    onClick={() => onMarkUnread(notice.id)}
                    className={CARD_ACTION_DONE_CLASS}
                    title="未読に戻す"
                    aria-label={`「${notice.title}」を未読に戻す`}
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    既読
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onMarkRead(notice.id)}
                    className={CARD_ACTION_BUTTON_CLASS}
                    aria-label={`「${notice.title}」を既読にする`}
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    既読にする
                  </button>
                )}

                <AccordionContent className="px-3 pb-3">
                  <div className="pt-2 border-t border-blue-200/70">
                    <p className={DETAIL_LABEL_CLASS}>本文</p>
                    {notice.body.length > 0 ? (
                      <div className="space-y-1.5">
                        {renderNoticeBody(notice.body)}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500 italic">
                        本文はありません
                      </p>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </div>
    </div>
  );
}
