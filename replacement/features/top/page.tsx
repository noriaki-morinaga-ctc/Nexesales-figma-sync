import { useCallback, useState } from 'react';
import { Bell, SquareCheckBig } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDepartment } from '@/components/ui/use-department';
import { HQ_DEPARTMENT } from '@/constants/departments';
import { CARD_TITLE_CLASS } from '@/styles/commonStyles';
import {
  isNoticeVisible,
  useNotices,
} from '@/features/master/notice-admin/useNotices';
import { NoticePanel } from '@/features/top/components/NoticePanel';
import { PlanListGrid } from '@/features/top/components/PlanListGrid';
import { SummaryGrids } from '@/features/top/components/SummaryGrids';
import { TodoPanel } from '@/features/top/components/TodoPanel';
import { DAY_MS, TODO_COMPLETED_DISPLAY_DAYS } from '@/features/top/constants';
import type { TodoItem } from '@/features/top/top.types';
import { isNoticeRead, useNoticeReadAt } from '@/features/top/useNoticeReadAt';
import { TODO_ITEMS, TODO_NOW_TS } from '@/mocks/top';

// 右側タブ
type TopTabType = 'todo' | 'notice';

// タブ見出しの共通 className（下線で選択中を示す。選択色はタブごとに付与）
const TAB_TRIGGER_CLASS =
  'flex-none h-full gap-2 px-4 py-2 rounded-none border-0 border-b-2 border-transparent text-base font-bold text-gray-600 hover:text-gray-900 data-[state=active]:bg-transparent data-[state=active]:shadow-none';

// タブの中身の className。タブを切り替えても並び順・開いているカード・完了済の開閉を保持するため、
// 非選択のタブも forceMount でマウントしたまま非表示にする（5.項目一覧 No.33）
const TAB_CONTENT_CLASS = 'min-h-0 data-[state=inactive]:hidden';

// タブの件数の className（ToDo 一覧・お知らせで同じ形。選択中のタブはタブの色、非選択は灰色）
const TAB_COUNT_CLASS = 'ml-1 rounded-full border-transparent';
const TAB_COUNT_INACTIVE_CLASS = 'bg-gray-300 text-gray-700';

// 日付（時刻を切り捨てた日）の通し番号
const toDayNumber = (ts: number) => {
  const d = new Date(ts);
  return Math.floor(
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / DAY_MS
  );
};

// 画面に出す ToDo（EV-03 ①）：未対応のものすべてと、完了日時の日付からシステム日付まで
// 30 日以内の完了済のもの（日付で比べ、31 日以上たったものは出さない）
const isTodoDisplayed = (item: TodoItem) =>
  !item.isCompleted ||
  (item.completedAt !== undefined &&
    toDayNumber(TODO_NOW_TS) - toDayNumber(item.completedAt) <=
      TODO_COMPLETED_DISPLAY_DAYS);

export default function TopDashboard() {
  // ヘッダーで選択中の部署。統括本部のときは左側をサマリ一覧にする（→ ui/use-department）
  const { department } = useDepartment();
  const isHq = department === HQ_DEPARTMENT;

  const [activeTab, setActiveTab] = useState<TopTabType>('todo');
  const [todos, setTodos] = useState<TodoItem[]>(() =>
    TODO_ITEMS.filter(isTodoDisplayed)
  );

  // お知らせの既読日時。タブの未読件数とカードの両方で使うため、ここで持つ
  const notices = useNotices();
  const {
    readAt,
    markRead: handleMarkRead,
    markUnread: handleMarkUnread,
  } = useNoticeReadAt();

  // 「完了にする」（EV-09）：完了日時を押下した日時にする（完了済の先頭に並ぶ）
  const handleComplete = useCallback((id: number) => {
    const completedAt = Date.now();
    setTodos((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isCompleted: true, completedAt } : item
      )
    );
    toast.success('ToDoを完了にしました。');
  }, []);

  // 「未完了に戻す」（EV-10）：完了日時を空にする（未対応の今の並び順の位置に戻る）
  const handleRevert = useCallback((id: number) => {
    setTodos((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, isCompleted: false, completedAt: undefined }
          : item
      )
    );
    toast.success('ToDoを未完了に戻しました。');
  }, []);

  const handleTabChange = (value: string) => {
    if (value === 'todo' || value === 'notice') setActiveTab(value);
  };

  const undoneCount = todos.filter((t) => !t.isCompleted).length;
  // 未読のお知らせの件数（公開中のお知らせのうち未読のもの）。［既読にする］・［未読に戻す］でその場で変わる
  const unreadCount = notices.filter(
    (n) => isNoticeVisible(n) && !isNoticeRead(n, readAt)
  ).length;
  const isTodoTab = activeTab === 'todo';

  return (
    <div className="min-w-300 h-full min-h-160 flex flex-col">
      <div className="px-3 pt-3 pb-3 flex flex-col flex-1 min-h-0">
        <div className="grid grid-cols-12 grid-rows-1 gap-6 flex-1 min-h-0">
          {/* 左側: 販売計画一覧（統括本部はサマリ一覧） */}
          <section className="col-span-7 flex flex-col min-h-0">
            <div className="flex items-center h-10 px-1 mb-3 border-b border-gray-300 shrink-0">
              <h2 className={CARD_TITLE_CLASS}>
                {isHq ? 'サマリ一覧' : '販売計画一覧'}
              </h2>
            </div>
            {isHq ? (
              <SummaryGrids />
            ) : (
              <div className="flex-1 min-h-0">
                <PlanListGrid />
              </div>
            )}
          </section>

          {/* 右側: ToDo一覧／お知らせ タブ */}
          <section className="col-span-5 flex flex-col min-h-0">
            <Tabs
              value={activeTab}
              onValueChange={handleTabChange}
              className="flex-1 min-h-0 gap-0"
            >
              <TabsList className="h-10 w-full justify-start p-0 mb-3 rounded-none border-b border-gray-300 bg-transparent shrink-0">
                <TabsTrigger
                  value="todo"
                  className={`${TAB_TRIGGER_CLASS} data-[state=active]:border-red-600 data-[state=active]:text-red-600`}
                >
                  <SquareCheckBig className="size-5" aria-hidden="true" />
                  ToDo一覧
                  <Badge
                    className={`${TAB_COUNT_CLASS} ${isTodoTab ? 'bg-red-600 text-white' : TAB_COUNT_INACTIVE_CLASS}`}
                    aria-label={`未完了 ${undoneCount}件`}
                  >
                    {undoneCount}
                  </Badge>
                </TabsTrigger>
                <TabsTrigger
                  value="notice"
                  className={`${TAB_TRIGGER_CLASS} data-[state=active]:border-orange-700 data-[state=active]:text-orange-700`}
                >
                  <Bell className="size-5" aria-hidden="true" />
                  お知らせ
                  {/* 未読の件数。0 件のときは出さない */}
                  {unreadCount > 0 && (
                    <Badge
                      className={`${TAB_COUNT_CLASS} ${isTodoTab ? TAB_COUNT_INACTIVE_CLASS : 'bg-orange-700 text-white'}`}
                      aria-label={`未読 ${unreadCount}件`}
                    >
                      {unreadCount}
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>

              <TabsContent
                value="todo"
                forceMount
                className={TAB_CONTENT_CLASS}
              >
                <TodoPanel
                  todos={todos}
                  onComplete={handleComplete}
                  onRevert={handleRevert}
                />
              </TabsContent>
              <TabsContent
                value="notice"
                forceMount
                className={TAB_CONTENT_CLASS}
              >
                <NoticePanel
                  readAt={readAt}
                  onMarkRead={handleMarkRead}
                  onMarkUnread={handleMarkUnread}
                />
              </TabsContent>
            </Tabs>
          </section>
        </div>
      </div>
    </div>
  );
}
