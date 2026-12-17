# Figma Make 取り込み用（main 2d5716e0 時点の src 一式）

前回の取り込み（main 3ea58c2d）から src の 42 ファイルが変わりました（追加 5・変更 37）。
ファイルの削除・パッケージの追加・src/app の変更はありません。

Figma Make への指示：

GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）の replacement/ の中身で、src の次の42ファイルを置き換えてください（無いファイルは新しく作ってください）。replacement/ の中のパスは src/ からのパスと同じです（例：replacement/components/ui/collapsible-card.tsx → src/components/ui/collapsible-card.tsx）。作業途中のエラーは無視してください。

- src/components/grid/GridComponents.tsx ← replacement/components/grid/GridComponents.tsx
- src/components/grid/RowActions.tsx ← replacement/components/grid/RowActions.tsx
- src/components/grid/autoSizeOpenedGroupColumns.ts ← replacement/components/grid/autoSizeOpenedGroupColumns.ts
- src/components/grid/gridSetup.ts ← replacement/components/grid/gridSetup.ts
- src/components/grid/index.ts ← replacement/components/grid/index.ts
- src/components/grid/rowEnterMotion.ts ← replacement/components/grid/rowEnterMotion.ts
- src/components/grid/useFitGridHeightToRows.ts ← replacement/components/grid/useFitGridHeightToRows.ts
- src/components/shared/common/ExpandArea.tsx ← replacement/components/shared/common/ExpandArea.tsx
- src/components/shared/common/FormulaGuideToggle.tsx ← replacement/components/shared/common/FormulaGuideToggle.tsx
- src/components/ui/collapsible-card.tsx ← replacement/components/ui/collapsible-card.tsx
- src/components/ui/confirm-dialog.tsx ← replacement/components/ui/confirm-dialog.tsx
- src/components/ui/resizable-panel.tsx ← replacement/components/ui/resizable-panel.tsx
- src/features/actual/sales-actual-detail/page.tsx ← replacement/features/actual/sales-actual-detail/page.tsx
- src/features/master/shared/MasterListCard.tsx ← replacement/features/master/shared/MasterListCard.tsx
- src/features/payment/billing-edi-detail/page.tsx ← replacement/features/payment/billing-edi-detail/page.tsx
- src/features/payment/payment-detail-vending/components/DeleteDetailDialog.tsx ← replacement/features/payment/payment-detail-vending/components/DeleteDetailDialog.tsx
- src/features/payment/payment-detail-vending/components/EvidenceUploadPane.tsx ← replacement/features/payment/payment-detail-vending/components/EvidenceUploadPane.tsx
- src/features/payment/payment-detail-vending/components/EvidenceViewerPane.tsx ← replacement/features/payment/payment-detail-vending/components/EvidenceViewerPane.tsx
- src/features/payment/payment-detail-vending/components/RowMenuCellRenderer.tsx ← replacement/features/payment/payment-detail-vending/components/RowMenuCellRenderer.tsx
- src/features/payment/payment-detail-vending/components/SplitCountPopover.tsx ← replacement/features/payment/payment-detail-vending/components/SplitCountPopover.tsx
- src/features/payment/payment-detail-vending/page.tsx ← replacement/features/payment/payment-detail-vending/page.tsx
- src/features/payment/payment-list/page.tsx ← replacement/features/payment/payment-list/page.tsx
- src/features/payment/shared/payment-detail/CollapsibleBreakdownTable.tsx ← replacement/features/payment/shared/payment-detail/CollapsibleBreakdownTable.tsx
- src/features/payment/transfer-detail/components/NonProductExpensePane.tsx ← replacement/features/payment/transfer-detail/components/NonProductExpensePane.tsx
- src/features/sales-plan/annual-plan-creation/page.tsx ← replacement/features/sales-plan/annual-plan-creation/page.tsx
- src/features/sales-plan/managed-product-plan-list/page.tsx ← replacement/features/sales-plan/managed-product-plan-list/page.tsx
- src/features/sales-plan/plan-detail-vending/components/AggregationPane.tsx ← replacement/features/sales-plan/plan-detail-vending/components/AggregationPane.tsx
- src/features/sales-plan/plan-detail-vending/constants.ts ← replacement/features/sales-plan/plan-detail-vending/constants.ts
- src/features/sales-plan/plan-detail-vending/page.tsx ← replacement/features/sales-plan/plan-detail-vending/page.tsx
- src/features/sales-plan/promotion-cost-plan-unlinked/page.tsx ← replacement/features/sales-plan/promotion-cost-plan-unlinked/page.tsx
- src/features/sales-plan/shared/common/AggregationItemTreeTable.tsx ← replacement/features/sales-plan/shared/common/AggregationItemTreeTable.tsx
- src/features/sales-plan/shared/common/StoreTierFields.tsx ← replacement/features/sales-plan/shared/common/StoreTierFields.tsx
- src/features/sales-plan/shared/plan-detail/AnnualTotalTab.tsx ← replacement/features/sales-plan/shared/plan-detail/AnnualTotalTab.tsx
- src/features/sales-plan/shared/plan-detail/PlanAggregationConditionBar.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanAggregationConditionBar.tsx
- src/features/sales-plan/shared/plan-detail/PlanAggregationPane.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanAggregationPane.tsx
- src/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx
- src/features/sales-plan/shared/plan-detail/PromotionCostTotalTab.tsx ← replacement/features/sales-plan/shared/plan-detail/PromotionCostTotalTab.tsx
- src/features/sales-plan/shared/plan-detail/useAggItemSpanFit.ts ← replacement/features/sales-plan/shared/plan-detail/useAggItemSpanFit.ts
- src/features/sales-plan/shared/plan-detail/usePlanAggPeriod.ts ← replacement/features/sales-plan/shared/plan-detail/usePlanAggPeriod.ts
- src/styles/globals.css ← replacement/styles/globals.css
- src/styles/grid.css ← replacement/styles/grid.css
- src/styles/gridStyles.ts ← replacement/styles/gridStyles.ts

新しく作るファイル（上の一覧に含まれます）：

- src/components/grid/autoSizeOpenedGroupColumns.ts
- src/components/grid/rowEnterMotion.ts
- src/components/shared/common/ExpandArea.tsx
- src/features/payment/payment-detail-vending/components/SplitCountPopover.tsx
- src/features/sales-plan/shared/plan-detail/useAggItemSpanFit.ts

※ 上に無いファイルは変えないでください。src/app/App.tsx と src/main.tsx は置き換えません（AG Grid ライセンスキーと初期表示の画面〔currentPage の初期値〕は Figma Make 側の今のまま）。
※ import は @/ の別名（@ = src）を使います。vite.config の alias（'@' → ./src）はそのまま残してください。
※ ファイル名の大文字小文字は replacement/ のとおりにしてください。
※ src/styles/globals.css は CSS の新しい書き方（@starting-style・transition-behavior: allow-discrete）を含みます。書き換えずにそのまま取り込んでください。

（replacement/ には main 2d5716e0 時点の src 一式が入っています。App.tsx のライセンスキーは公開用に伏せ字 AG_GRID_LICENSE_KEY です。）
