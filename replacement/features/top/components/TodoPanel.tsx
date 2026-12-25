import { useMemo, useRef, useState } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { CheckCircleToggle } from '@/components/ui/check-circle-toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAppNavigation } from '@/components/ui/use-app-navigation';
import { NOTICE_TITLE_COLOR_CLASS } from '@/features/master/notice-admin/components/NoticeUi';
import {
  CARD_ACTION_POSITION_CLASS,
  CARD_ITEM_CLASS,
  CARD_TRIGGER_CLASS,
  DETAIL_LABEL_CLASS,
  EMPTY_MESSAGE,
  SORT_ITEM_CLASS,
  TODO_NEW_PERIOD_MS,
} from '@/features/top/constants';
import type { TodoItem } from '@/features/top/top.types';
import { useScrollOpenedCardIntoView } from '@/features/top/useScrollOpenedCardIntoView';
import { TODO_NOW_TS } from '@/mocks/top';

// 掲載日の表示形式（YYYY/MM/DD）
const formatPostDate = (ts: number) => {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}/${m}/${day}`;
};

// 掲載日が1週間以内なら「新着」。完了済みは新着扱いしない
const isNewTodo = (item: TodoItem) =>
  !item.isCompleted && TODO_NOW_TS - item.postedAt <= TODO_NEW_PERIOD_MS;

// 完了済みグループ（Accordion）の項目値
const COMPLETED_GROUP_VALUE = 'completed';

// 未対応の並び順（5.項目一覧 No.37「並び替え（ToDo）」）
// 新しい順：掲載日の新しい順 / 古い順：掲載日の古い順。どちらも同じ掲載日は ID の昇順
const compareActive = (a: TodoItem, b: TodoItem, isDesc: boolean) =>
  (isDesc ? b.postedAt - a.postedAt : a.postedAt - b.postedAt) || a.id - b.id;

// 完了済の並び順（EV-03 ②・5.項目一覧 No.46）：完了日時の新しい順、同じ完了日時は ID の降順
const compareCompleted = (a: TodoItem, b: TodoItem) =>
  (b.completedAt ?? 0) - (a.completedAt ?? 0) || b.id - a.id;

interface TodoPanelProps {
  todos: TodoItem[];
  onComplete: (id: number) => void;
  onRevert: (id: number) => void;
}

// ToDo 一覧タブの中身。未完了は掲載日順（切替可）、完了済は「完了済（N件）」に集約する
export function TodoPanel({ todos, onComplete, onRevert }: TodoPanelProps) {
  // 画面の切り替え（→ ui/use-app-navigation）
  const navigate = useAppNavigation();
  // 展開中のカード（同時に1件のみ）。Accordion の value（文字列）で保持する
  const [expandedId, setExpandedId] = useState<string>('');
  // 一覧の枠。カードを開いたら、開いたカードの下端が画面の表示領域から見切れるときだけ、下端が見える位置まで
  // 枠の中と外側の表示領域をスクロールする。カードの上端が画面の表示領域の上へ隠れる位置まではスクロールしない
  const listRef = useRef<HTMLDivElement>(null);
  useScrollOpenedCardIntoView(listRef, expandedId, 'screen-bottom');
  // 完了済のまとまり（「完了済 N件」）の開閉。開いたときは、開いた完了済の末尾を画面の表示領域の下端に合わせる。
  // 開いた完了済が画面より高いときは、見出しが画面の表示領域の最上部に残る位置までにする
  const [completedOpen, setCompletedOpen] = useState<string>('');
  useScrollOpenedCardIntoView(listRef, completedOpen, 'screen-bottom');
  // 並び順: true=掲載日の新しい順（既定） / false=古い順
  const [isSortDesc, setIsSortDesc] = useState(true);

  // 未完了 ToDo（掲載日順・新しい順／古い順を切替）。未完了に戻したものも今の並び順の位置に入る
  const activeTodos = useMemo(
    () =>
      todos
        .filter((t) => !t.isCompleted)
        .sort((a, b) => compareActive(a, b, isSortDesc)),
    [todos, isSortDesc]
  );

  // 完了済 ToDo（完了日時の新しい順。完了にしたものは先頭に来る）
  const completedTodos = useMemo(
    () => todos.filter((t) => t.isCompleted).sort(compareCompleted),
    [todos]
  );

  // 並び替えの切替（セグメント）。選んだ値で新しい順／古い順を決める
  const handleSortChange = (value: string) => {
    if (value === 'desc') setIsSortDesc(true);
    if (value === 'asc') setIsSortDesc(false);
  };

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* 並び替え: 新しい順／古い順（お知らせの並び替えと同じセグメント） */}
      <div className="flex items-center justify-end gap-2 pb-2 shrink-0">
        <span className="text-xs text-gray-600">並び替え</span>
        <ToggleGroup
          type="single"
          variant="outline"
          value={isSortDesc ? 'desc' : 'asc'}
          onValueChange={handleSortChange}
          aria-label="ToDoの並び替え"
        >
          <ToggleGroupItem value="desc" className={SORT_ITEM_CLASS}>
            新しい順
          </ToggleGroupItem>
          <ToggleGroupItem value="asc" className={SORT_ITEM_CLASS}>
            古い順
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto min-h-0 space-y-2">
        {activeTodos.length === 0 && (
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
          {activeTodos.map((item) => {
            const value = String(item.id);
            const isExpanded = expandedId === value;
            return (
              <AccordionItem
                key={item.id}
                value={value}
                data-card-value={value}
                className={CARD_ITEM_CLASS}
              >
                <AccordionTrigger className={CARD_TRIGGER_CLASS}>
                  <div className="min-w-0 flex-1">
                    {/* 上段: 新着バッジ＋掲載日（右側の「完了にする」ボタン分は空けておく） */}
                    <div className="flex items-center gap-2 mb-1 pr-28">
                      {isNewTodo(item) && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold text-white bg-red-600">
                          新着
                        </span>
                      )}
                      <span className="text-xs text-gray-500 whitespace-nowrap">
                        {formatPostDate(item.postedAt)}
                      </span>
                    </div>
                    <h3
                      className={`text-sm font-bold mb-1 truncate ${NOTICE_TITLE_COLOR_CLASS}`}
                    >
                      {item.title}
                    </h3>
                    {/* 説明文プレビュー（折りたたみ時のみ・1行） */}
                    {!isExpanded && item.description && (
                      <p className="text-xs text-gray-500 truncate">
                        {item.description}
                      </p>
                    )}
                  </div>
                </AccordionTrigger>

                {/* 開閉トリガー（button）の外側に置き、ボタンの入れ子を避ける。
                    位置は上段の右端（シェブロンの左隣）。未完了のため、枠だけのチェックサークルを出す */}
                <CheckCircleToggle
                  checked={false}
                  onToggle={() => onComplete(item.id)}
                  tooltipOff="完了にする"
                  tooltipOn="未完了に戻す"
                  ariaLabel={`「${item.title}」を完了にする`}
                  className={CARD_ACTION_POSITION_CLASS}
                />

                <AccordionContent className="px-3 pb-3">
                  <div className="pt-2 border-t border-blue-200/70 space-y-2.5">
                    {item.description && (
                      <div>
                        <p className={DETAIL_LABEL_CLASS}>本文</p>
                        <p className="text-xs text-gray-700 whitespace-pre-line">
                          {item.description}
                        </p>
                      </div>
                    )}
                    {/* 遷移先は遷移先 URL があるときだけ表示する（5.項目一覧 No.44）。
                        遷移先名称があれば名称、無ければ遷移先 URL の文字をそのままリンクにする */}
                    {item.actionRouteId && (
                      <div className="flex items-baseline gap-1.5">
                        <span
                          className={`${DETAIL_LABEL_CLASS} whitespace-nowrap`}
                        >
                          遷移先
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            item.actionRouteId && navigate(item.actionRouteId)
                          }
                          className="text-xs text-left text-brand-blue hover:text-brand-blue-dark hover:underline break-all focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          {item.actionLabel ?? item.actionUrl} ›
                        </button>
                      </div>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>

        {/* 完了済み ToDo（「完了済 N件」に集約・ドリルダウン） */}
        {completedTodos.length > 0 && (
          <Accordion
            type="single"
            collapsible
            value={completedOpen}
            onValueChange={setCompletedOpen}
          >
            <AccordionItem
              value={COMPLETED_GROUP_VALUE}
              data-card-value={COMPLETED_GROUP_VALUE}
              className="rounded-lg border border-gray-200 bg-gray-50 last:border-b"
            >
              <AccordionTrigger className="items-center px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:no-underline hover:bg-gray-100">
                <span className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    完了済
                  </span>
                  <span>{completedTodos.length}件</span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-2 pb-2 space-y-1.5">
                {completedTodos.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-gray-200 rounded-md p-2.5"
                  >
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs text-gray-500">
                        {formatPostDate(item.postedAt)}
                      </span>
                      {/* 完了済のため、塗ったチェックサークルを出す。押すと未完了に戻す */}
                      <CheckCircleToggle
                        checked
                        onToggle={() => onRevert(item.id)}
                        tooltipOff="完了にする"
                        tooltipOn="未完了に戻す"
                        ariaLabel={`「${item.title}」を未完了に戻す`}
                        className="ml-auto -my-0.5"
                      />
                    </div>
                    <h4 className="text-xs font-bold text-gray-500 truncate">
                      {item.title}
                    </h4>
                  </div>
                ))}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        )}
      </div>
    </div>
  );
}
