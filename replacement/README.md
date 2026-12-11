# Figma Make 取り込み用（main eadb9d5b 時点の src 一式）

前回の取り込み（main 60ff86f3）から src の 55 ファイルが変わりました（追加 3・変更 52）。
ファイルの削除・パッケージの追加・src/app の変更はありません。

Figma Make への指示：

GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）の replacement/ の中身で、src の次の55ファイルを置き換えてください（無いファイルは新しく作ってください）。replacement/ の中のパスは src/ からのパスと同じです（例：replacement/components/grid/CheckboxCellClick.tsx → src/components/grid/CheckboxCellClick.tsx）。作業途中のエラーは無視してください。

- src/components/grid/CellHoverCopy.tsx ← replacement/components/grid/CellHoverCopy.tsx
- src/components/grid/CheckboxCellClick.tsx ← replacement/components/grid/CheckboxCellClick.tsx
- src/components/grid/GridComponents.tsx ← replacement/components/grid/GridComponents.tsx
- src/components/grid/LegendHeader.tsx ← replacement/components/grid/LegendHeader.tsx
- src/components/grid/RequiredHeader.ts ← replacement/components/grid/RequiredHeader.ts
- src/components/grid/codeNameColumns.ts ← replacement/components/grid/codeNameColumns.ts
- src/components/grid/gridCommon.ts ← replacement/components/grid/gridCommon.ts
- src/components/grid/gridHooks.ts ← replacement/components/grid/gridHooks.ts
- src/components/grid/gridSetup.ts ← replacement/components/grid/gridSetup.ts
- src/components/grid/headerTooltips.ts ← replacement/components/grid/headerTooltips.ts
- src/components/grid/index.ts ← replacement/components/grid/index.ts
- src/components/grid/useRevealNewRows.ts ← replacement/components/grid/useRevealNewRows.ts
- src/components/grid/useSpannedCellRangeDrag.ts ← replacement/components/grid/useSpannedCellRangeDrag.ts
- src/components/layout/AppProviders.tsx ← replacement/components/layout/AppProviders.tsx
- src/components/ui/combo-cell-editor-width.ts ← replacement/components/ui/combo-cell-editor-width.ts
- src/components/ui/editable-combobox-cell-editor.tsx ← replacement/components/ui/editable-combobox-cell-editor.tsx
- src/components/ui/editable-combobox.tsx ← replacement/components/ui/editable-combobox.tsx
- src/components/ui/required-badge.tsx ← replacement/components/ui/required-badge.tsx
- src/components/ui/single-combobox-cell-editor.tsx ← replacement/components/ui/single-combobox-cell-editor.tsx
- src/components/ui/single-combobox.tsx ← replacement/components/ui/single-combobox.tsx
- src/components/ui/use-dropdown-placement.ts ← replacement/components/ui/use-dropdown-placement.ts
- src/features/actual/sales-actual-detail/page.tsx ← replacement/features/actual/sales-actual-detail/page.tsx
- src/features/master/distribution-retailer-master/utilsListColumns.tsx ← replacement/features/master/distribution-retailer-master/utilsListColumns.tsx
- src/features/payment/billing-edi-detail/components/ErrorList.tsx ← replacement/features/payment/billing-edi-detail/components/ErrorList.tsx
- src/features/payment/payment-detail-vending/page.tsx ← replacement/features/payment/payment-detail-vending/page.tsx
- src/features/payment/payment-detail-with-invoice/components/AdditionalEntrySplitPane.tsx ← replacement/features/payment/payment-detail-with-invoice/components/AdditionalEntrySplitPane.tsx
- src/features/payment/payment-detail-with-invoice/components/DetailTable.tsx ← replacement/features/payment/payment-detail-with-invoice/components/DetailTable.tsx
- src/features/payment/payment-detail-with-invoice/components/PaymentDetailPane.tsx ← replacement/features/payment/payment-detail-with-invoice/components/PaymentDetailPane.tsx
- src/features/payment/payment-detail-without-invoice/components/PaymentDetailPane.tsx ← replacement/features/payment/payment-detail-without-invoice/components/PaymentDetailPane.tsx
- src/features/payment/payment-detail-without-invoice/page.tsx ← replacement/features/payment/payment-detail-without-invoice/page.tsx
- src/features/payment/shared/payment-detail/PaymentAmountBreakdownTable.tsx ← replacement/features/payment/shared/payment-detail/PaymentAmountBreakdownTable.tsx
- src/features/payment/shared/payment-detail/PaymentNonProductExpensePane.tsx ← replacement/features/payment/shared/payment-detail/PaymentNonProductExpensePane.tsx
- src/features/payment/shared/payment-detail/PaymentPlanSelectionPane.tsx ← replacement/features/payment/shared/payment-detail/PaymentPlanSelectionPane.tsx
- src/features/payment/shared/payment-detail/nonProductExpenseConstants.ts ← replacement/features/payment/shared/payment-detail/nonProductExpenseConstants.ts
- src/features/payment/shared/quote/QuoteSelectionPane.tsx ← replacement/features/payment/shared/quote/QuoteSelectionPane.tsx
- src/features/payment/transfer-detail/components/NonProductExpensePane.tsx ← replacement/features/payment/transfer-detail/components/NonProductExpensePane.tsx
- src/features/payment/unamortized-project-billing-list/page.tsx ← replacement/features/payment/unamortized-project-billing-list/page.tsx
- src/features/sales-plan/managed-product-plan-detail/page.tsx ← replacement/features/sales-plan/managed-product-plan-detail/page.tsx
- src/features/sales-plan/plan-detail-margin-rate-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/plan-detail-margin-rate-fixed/components/DetailTable.tsx
- src/features/sales-plan/plan-detail-margin-rate-fixed/utilsDetailColumns.tsx ← replacement/features/sales-plan/plan-detail-margin-rate-fixed/utilsDetailColumns.tsx
- src/features/sales-plan/plan-detail-net-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/plan-detail-net-fixed/components/DetailTable.tsx
- src/features/sales-plan/plan-detail-vending/components/PlanDetailFooter.tsx ← replacement/features/sales-plan/plan-detail-vending/components/PlanDetailFooter.tsx
- src/features/sales-plan/plan-list/utilsColumns.tsx ← replacement/features/sales-plan/plan-list/utilsColumns.tsx
- src/features/sales-plan/promotion-cost-plan-unlinked/components/NonProductExpensePane.tsx ← replacement/features/sales-plan/promotion-cost-plan-unlinked/components/NonProductExpensePane.tsx
- src/features/sales-plan/promotion-cost-plan-unlinked/page.tsx ← replacement/features/sales-plan/promotion-cost-plan-unlinked/page.tsx
- src/features/sales-plan/sales-plan-simulation-margin-rate-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/sales-plan-simulation-margin-rate-fixed/components/DetailTable.tsx
- src/features/sales-plan/sales-plan-simulation-net-fixed/components/DetailTable.tsx ← replacement/features/sales-plan/sales-plan-simulation-net-fixed/components/DetailTable.tsx
- src/features/sales-plan/shared/common/DetailProductSelector.tsx ← replacement/features/sales-plan/shared/common/DetailProductSelector.tsx
- src/features/sales-plan/shared/common/OnlyNewProductToggle.tsx ← replacement/features/sales-plan/shared/common/OnlyNewProductToggle.tsx
- src/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanDetailScreen.tsx
- src/features/sales-plan/shared/plan-detail/PlanNonProductExpensePane.tsx ← replacement/features/sales-plan/shared/plan-detail/PlanNonProductExpensePane.tsx
- src/features/top/components/PlanListGrid.tsx ← replacement/features/top/components/PlanListGrid.tsx
- src/styles/grid.css ← replacement/styles/grid.css
- src/styles/gridStyles.ts ← replacement/styles/gridStyles.ts
- src/utils/payment/payment-detail/paymentBreakdownItems.ts ← replacement/utils/payment/payment-detail/paymentBreakdownItems.ts

上のうち、次の3ファイルは新しいファイルです。
- src/components/grid/CheckboxCellClick.tsx
- src/components/grid/useSpannedCellRangeDrag.ts
- src/features/sales-plan/shared/common/OnlyNewProductToggle.tsx

※ 上に無いファイルは変えないでください。src/app/App.tsx と src/main.tsx は置き換えません（AG Grid ライセンスキーと初期表示の画面〔currentPage の初期値〕は Figma Make 側の今のまま）。
※ import は @/ の別名（@ = src）を使います。vite.config の alias（'@' → ./src）はそのまま残してください。
※ ファイル名の大文字小文字は replacement/ のとおりにしてください。

（replacement/ には main eadb9d5b 時点の src 一式が入っています。App.tsx のライセンスキーは公開用に伏せ字 AG_GRID_LICENSE_KEY です。）
