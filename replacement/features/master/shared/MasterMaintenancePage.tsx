// 型1 マスタメンテCRUD型 画面の本体（検索条件 ＋ 一覧 ＋ 右ペイン ＋ 確認ダイアログ）。
// 画面側は MasterScreenDef とモックの初期データを渡すだけで、全マスタ共通の標準仕様
// （マスタ画面標準化 p.7）に沿った画面になる。モックのためデータはメモリ上で保持する。
// 2026-10-30 画面設計標準 ver0.3・guidelines（10/28〜29）への準拠：
// ・画面名はヘッダーに出す（ScreenTitle）。外周の余白は px-3 pt-3 pb-3、一覧画面の型（→ 05）
// ・未保存の入力の破棄確認は RightPane（dirty）に任せ、画面では持たない（→ 02 §13.1）
// ・モック用の権限切替は SingleCombobox（絞り込み欄なし）。shadcn の Select は使わない（→ 02 §4）
// ・画面初期表示時に先頭の検索条件へフォーカスする（→ 06 初期フォーカス）
// 2026-11-17 Q&A QC-016：登録・コピー登録で複数選択した項目（multiCreate）は、選んだ値ごとに 1 件ずつ登録する
// 2026-11-17（2回目）修正依頼 SR-018：未保存の入力の判定に、ラジオボタンの選択（「残りの候補から選ぶ」を選んだだけの状態）も含める
// 2026-11-25 Q&A QC-024：無効化の解除（確認ダイアログ MSG-C-007 → 無効化フラグを外す → トースト MSG-S-022。型1 ルール R-21）。
// Q&A QC-026：一覧の既定の並び順は、一覧に渡す行の並びで付ける（masterUtils.sortRowsByDefault。指定の無い画面はデータの並びのまま）

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  masterConfirmMessage,
  masterMessage,
} from '@/utils/common/masterMessages';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ScreenTitle } from '@/components/ui/screen-title';
import { SingleCombobox } from '@/components/ui/single-combobox';
import { BUTTON_STYLES, FORM_LABEL_CLASS } from '@/styles/commonStyles';
import { MasterSearchCard } from './MasterSearchCard';
import { MasterListCard } from './MasterListCard';
import { MasterEditPane } from './MasterEditPane';
import type {
  MasterCriteria,
  MasterCriteriaValue,
  MasterDraft,
  MasterGridRow,
  MasterPaneMode,
  MasterRow,
  MasterScreenDef,
} from './masterTypes';
import {
  MOCK_USER_NAME,
  applyCriteria,
  businessKeyDisplay,
  deleteKeyDisplay,
  downloadUploadSheet,
  draftFromRow,
  emptyDraft,
  endOfTimeOf,
  hasUpdate,
  isExpiredRow,
  nextAutoNumber,
  nowString,
  periodBefore,
  predecessorOf,
  resolveMasterDef,
  rowValuesFromDraft,
  withCascade,
  withGenerationInfo,
} from './masterUtils';
import { draftKeysOf } from './masterRadio';
import {
  expandDrafts,
  reactivateErrors,
  validateDrafts,
} from './masterValidation';
import { sortRowsByDefault } from './masterSort';

// 権限（モック）：参照＝全ユーザー、更新＝マスタ管理者。参照のみは更新系ボタンを非活性で表示する（10/2 決定6）
type MockRole = 'maintainer' | 'viewer';
const ROLE_OPTIONS: { value: MockRole; label: string }[] = [
  { value: 'maintainer', label: 'マスタ管理者（更新可）' },
  { value: 'viewer', label: '参照のみ' },
];

type ConfirmKind = 'delete' | 'inactivate' | 'reactivate';

interface ConfirmTarget {
  kind: ConfirmKind;
  row: MasterRow;
}

/**
 * 確認ダイアログの文言（共通メッセージ一覧の 1 行目＝タイトル、2 行目＝本文）と実行ボタン（操作名 → 02 §5）。
 * 削除は世代管理のマスタなら適用開始も主キーのため併せて出す。無効化の解除は Q&A QC-024（2026-11-25）
 */
const confirmTextOf = (def: MasterScreenDef, confirm: ConfirmTarget | null) => {
  if (!confirm)
    return { title: '', description: '', label: 'OK', className: '' };
  const target = (display: string) => `${def.entityLabel}「${display}」`;
  if (confirm.kind === 'delete')
    return {
      ...masterConfirmMessage(
        'MSG-C-001',
        target(deleteKeyDisplay(def, confirm.row))
      ),
      label: '削除',
      className: BUTTON_STYLES.delete,
    };
  const reactivate = confirm.kind === 'reactivate';
  return {
    ...masterConfirmMessage(
      reactivate ? 'MSG-C-007' : 'MSG-C-006',
      target(businessKeyDisplay(def, confirm.row))
    ),
    label: reactivate ? '解除' : '無効化',
    className: BUTTON_STYLES.primary,
  };
};

interface MasterMaintenancePageProps {
  def: MasterScreenDef;
  initialRows: MasterRow[];
}

export function MasterMaintenancePage({
  def: screenDef,
  initialRows,
}: MasterMaintenancePageProps) {
  // 全マスタ共通のルール（適用終了年月日は必須・検索条件にしない 等）を当てた定義
  const def = useMemo(() => resolveMasterDef(screenDef), [screenDef]);
  const [rows, setRows] = useState<MasterRow[]>(initialRows);
  const [criteria, setCriteria] = useState<MasterCriteria>({});
  const [role, setRole] = useState<MockRole>('maintainer');
  const canEdit = role === 'maintainer';

  const [isPaneOpen, setIsPaneOpen] = useState(false);
  const [paneMode, setPaneMode] = useState<MasterPaneMode>('create');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<MasterDraft>(() => emptyDraft(def));
  // 破棄確認の判定に使う、ペインを開いた時点の入力値
  const [baseline, setBaseline] = useState<MasterDraft>(() => emptyDraft(def));
  const [errors, setErrors] = useState<string[]>([]);
  const [confirm, setConfirm] = useState<ConfirmTarget | null>(null);

  // 画面初期表示時に先頭の検索条件へフォーカスする（→ 06 初期フォーカス）
  useEffect(() => {
    const id = `${def.routeId}-search-${def.searchKeys[0] ?? ''}`;
    const frame = requestAnimationFrame(() => {
      document.getElementById(id)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [def]);

  // 検索条件を適用し、既定の並び順に並べてから世代を集約する（絞り込みで最新世代が外れても親が欠けないようにする）。
  // 並び順は SQL の ORDER BY に当たる（AG Grid の初期ソートは使わない。Q&A QC-026）
  const gridRows = useMemo<MasterGridRow[]>(
    () =>
      withGenerationInfo(
        def,
        sortRowsByDefault(def, applyCriteria(def, rows, criteria))
      ),
    [def, rows, criteria]
  );

  // 未保存の入力があるか（ペインを開いた時点の値との差。RightPane の破棄確認に渡す）
  const isDirty = useMemo(
    () =>
      draftKeysOf(def).some(
        (key) => (draft[key] ?? '') !== (baseline[key] ?? '')
      ),
    [def, draft, baseline]
  );

  // state の setter しか使わないため依存なしで安定させる（handleEdit／handleCopy の依存配列に入れる）
  const openPane = useCallback(
    (mode: MasterPaneMode, nextDraft: MasterDraft, id: string | null) => {
      setPaneMode(mode);
      setDraft(nextDraft);
      setBaseline(nextDraft);
      setEditingId(id);
      setErrors([]);
      setIsPaneOpen(true);
    },
    []
  );

  const handleCreate = () => openPane('create', emptyDraft(def), null);

  // 更新ペインは変更できる項目があるマスタだけ（主キーと無効化フラグだけのマスタは登録・無効化・削除のみ。Q&A QM-033）。
  // 適用期間を過ぎた行（lockExpired の画面）は開かない（修正依頼 SR-018 ③）
  const handleEdit = useCallback(
    (row: MasterGridRow) => {
      if (!hasUpdate(def) || isExpiredRow(def, row)) return;
      openPane('update', draftFromRow(def, row), row.id);
    },
    [def, openPane]
  );

  // コピー登録：値を引き継いだ登録ペインを開く。適用期間以外の主キーは変更不可で、
  // 新しい世代の適用開始は入力させ、適用終了は 4000/12/31（年月は 4000/12）にする（Q&A No.34⑦⑧）。
  // 自動採番のコードが主キー（一般卸メッシュコード）のときは同じコードの新しい世代なので引き継ぐ
  const handleCopy = useCallback(
    (row: MasterGridRow) => {
      const copied = draftFromRow(def, row);
      const autoField = def.fields.find((f) => f.key === def.autoNumberKey);
      if (def.autoNumberKey && !autoField?.pk) copied[def.autoNumberKey] = '';
      if (def.generation) {
        copied[def.generation.startKey] = '';
        copied[def.generation.endKey] = endOfTimeOf(def);
      }
      openPane('copy', copied, null);
    },
    [def, openPane]
  );

  const handleDelete = useCallback(
    (row: MasterGridRow) => setConfirm({ kind: 'delete', row }),
    []
  );
  const handleInactivate = useCallback(
    (row: MasterGridRow) => setConfirm({ kind: 'inactivate', row }),
    []
  );
  // 無効化の解除（無効化済みの行を有効に戻す。押し間違えの戻しも含む。Q&A QC-024）
  const handleReactivate = useCallback(
    (row: MasterGridRow) => setConfirm({ kind: 'reactivate', row }),
    []
  );

  const handleDraftChange = (key: string, value: string) => {
    setDraft((d) => withCascade(def, d, key, value));
  };

  const handleCriteriaChange = (key: string, value: MasterCriteriaValue) => {
    setCriteria((c) => withCascade(def, c, key, value));
  };

  // 閉じる：未保存の入力の確認は RightPane が行う（×・Esc・別のペインを開いたとき。画面設計標準 3.4）
  const closePane = () => {
    setIsPaneOpen(false);
    setErrors([]);
  };

  const handleSubmit = () => {
    // 複数選択して値ごとに登録する項目は、値ごとに重複・適用期間の重なりを見る（1 件でもエラーがあればどれも登録しない。Q&A QC-016）
    const messages = validateDrafts(def, draft, rows, paneMode, editingId);
    if (messages.length > 0) {
      setErrors(messages);
      return;
    }
    const now = nowString();
    if (paneMode !== 'update') {
      // 複数選択の項目があれば、選んだ値ごとに 1 件ずつ登録する（無ければ 1 件）
      const drafts = expandDrafts(def, draft, paneMode);
      const gen = def.generation;
      const stamp = Date.now();
      let nextRows = rows;
      let changedEnd = '';
      drafts.forEach((d, i) => {
        const autoNumber =
          def.autoNumberKey && !d[def.autoNumberKey]
            ? {
                [def.autoNumberKey]: nextAutoNumber(
                  nextRows,
                  def.autoNumberKey,
                  def.autoNumberPrefix ?? ''
                ),
              }
            : {};
        const created: MasterRow = {
          ...rowValuesFromDraft(def, d),
          ...autoNumber,
          id:
            drafts.length > 1
              ? `${def.routeId}-${stamp}-${i}`
              : `${def.routeId}-${stamp}`,
          createdBy: MOCK_USER_NAME,
          createdAt: now,
          updatedBy: MOCK_USER_NAME,
          updatedAt: now,
        };
        // 新しい世代を登録したら、前の世代の適用終了を新しい世代の適用開始の前日（前月）にする（10/21 決定）
        const predecessor = gen ? predecessorOf(def, nextRows, d) : undefined;
        const newEnd =
          gen && predecessor ? periodBefore(def, d[gen.startKey] ?? '') : '';
        if (predecessor) changedEnd = newEnd;
        nextRows = [
          ...nextRows.map((r) =>
            gen && r.id === predecessor?.id
              ? {
                  ...r,
                  [gen.endKey]: newEnd,
                  updatedBy: MOCK_USER_NAME,
                  updatedAt: now,
                }
              : r
          ),
          created,
        ];
      });
      setRows(nextRows);
      const endLabel = gen
        ? (def.fields.find((f) => f.key === gen.endKey)?.label ?? '')
        : '';
      // 複数件を登録したときは、対象に件数を添える（共通メッセージの文言は変えない）
      const createdLabel =
        drafts.length > 1
          ? `${def.entityLabel}（${drafts.length}件）`
          : def.entityLabel;
      toast.success(
        changedEnd
          ? masterMessage('MSG-S-019', createdLabel, endLabel, changedEnd)
          : masterMessage('MSG-S-003', createdLabel)
      );
      // コピー登録は1件ごとに閉じる（主キーを変更不可にしているため続けての登録には使わない）
      if (paneMode === 'copy') {
        closePane();
        return;
      }
      // 新規登録は入力をクリアして続けて登録できる（連続追加ボタンは設けない）
      const cleared = emptyDraft(def);
      setDraft(cleared);
      setBaseline(cleared);
      setErrors([]);
      return;
    }
    const values = rowValuesFromDraft(def, draft);
    setRows((prev) =>
      prev.map((r) =>
        r.id === editingId
          ? { ...r, ...values, updatedBy: MOCK_USER_NAME, updatedAt: now }
          : r
      )
    );
    toast.success(masterMessage('MSG-S-005', def.entityLabel));
    closePane();
  };

  const handleConfirm = () => {
    if (!confirm) return;
    const target = confirm.row;
    // 無効化の解除：無効化済みの行を除いて一意の組が、ほかの有効な行と同じなら戻さない（エラーはトースト）
    const reactivateErrs =
      confirm.kind === 'reactivate' ? reactivateErrors(def, rows, target) : [];
    if (reactivateErrs.length > 0) {
      toast.error(reactivateErrs.join('\n'));
      setConfirm(null);
      return;
    }
    if (confirm.kind === 'delete') {
      // 論理削除：削除したデータは業務ユーザーに表示しない（7/30 決定1・10）
      setRows((prev) => prev.filter((r) => r.id !== target.id));
      toast.success(masterMessage('MSG-S-002', def.entityLabel));
    } else {
      // 無効化はフラグを立て、無効化の解除はフラグを外す（行は残す）
      const inactive = confirm.kind === 'inactivate';
      setRows((prev) =>
        prev.map((r) =>
          r.id === target.id
            ? {
                ...r,
                inactive,
                updatedBy: MOCK_USER_NAME,
                updatedAt: nowString(),
              }
            : r
        )
      );
      toast.success(
        masterMessage(inactive ? 'MSG-S-018' : 'MSG-S-022', def.entityLabel)
      );
    }
    setConfirm(null);
  };

  const handleDownloadUploadSheet = () => {
    const fileName = downloadUploadSheet(def);
    toast.success(
      masterMessage('MSG-S-004', `アップロード用シート（${fileName}）`)
    );
  };

  const confirmText = confirmTextOf(def, confirm);

  const currentRow = editingId
    ? rows.find((r) => r.id === editingId)
    : undefined;

  // 一覧画面（検索条件＋グリッド1つ）の型：画面側に縦スクロールを出さず、グリッドの中だけをスクロールさせる（→ 05）
  return (
    <div className="min-w-300 h-full flex flex-col">
      <div className="px-3 pt-3 pb-3 flex-1 min-h-0 flex flex-col">
        {/* 画面名はヘッダー（システム名の右）に表示する */}
        <ScreenTitle title={def.title} />
        {/* モック用の権限切替（実装では画面操作権限マスタで判定する）。本文の最初の行の右端に置く */}
        <div className="mb-2 flex shrink-0 items-center justify-end gap-2">
          <label
            htmlFor={`${def.routeId}-role`}
            className={`${FORM_LABEL_CLASS} whitespace-nowrap`}
          >
            表示権限（モック）
          </label>
          <SingleCombobox
            id={`${def.routeId}-role`}
            className="w-52"
            options={ROLE_OPTIONS}
            value={role}
            onChange={(v) => setRole(v as MockRole)}
            searchable={false}
          />
        </div>

        <MasterSearchCard
          def={def}
          criteria={criteria}
          onChange={handleCriteriaChange}
          onClear={() => setCriteria({})}
        />

        <MasterListCard
          def={def}
          rows={gridRows}
          canEdit={canEdit}
          onCreate={handleCreate}
          onEdit={handleEdit}
          onCopy={handleCopy}
          onDelete={handleDelete}
          onInactivate={handleInactivate}
          onReactivate={handleReactivate}
          onDownloadUploadSheet={handleDownloadUploadSheet}
        />
      </div>

      <MasterEditPane
        def={def}
        open={isPaneOpen}
        mode={paneMode}
        draft={draft}
        dirty={isDirty}
        errors={errors}
        current={currentRow}
        onChange={handleDraftChange}
        onSubmit={handleSubmit}
        onClose={closePane}
      />

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        title={confirmText.title}
        description={confirmText.description}
        confirmLabel={confirmText.label}
        confirmClassName={confirmText.className}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
