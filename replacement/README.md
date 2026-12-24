# Figma Make 取り込み用（main 1fee31d0 時点の src 一式）

前回の取り込み（main a6ee2370）から src の 9 ファイルが変わりました（追加 7・変更 2）。エラー表示の見本の画面（ルート ID：error-sample）の追加です。
ファイルの削除・パッケージの追加はありません。

Figma Make への指示：

GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）の replacement/ の中身で、src の次の9ファイルを追加・置き換えしてください。無いフォルダーは作ってください。replacement/ の中のパスは src/ からのパスと同じです。作業途中のエラーは無視してください。

- （置き換え）src/app/routes.test.ts ← replacement/app/routes.test.ts
- （置き換え）src/app/routes.tsx ← replacement/app/routes.tsx
- （追加）src/features/sample/error-sample/components/ErrorDisplays.tsx ← replacement/features/sample/error-sample/components/ErrorDisplays.tsx
- （追加）src/features/sample/error-sample/components/ErrorSampleGrid.tsx ← replacement/features/sample/error-sample/components/ErrorSampleGrid.tsx
- （追加）src/features/sample/error-sample/components/ErrorSamplePane.tsx ← replacement/features/sample/error-sample/components/ErrorSamplePane.tsx
- （追加）src/features/sample/error-sample/page.tsx ← replacement/features/sample/error-sample/page.tsx
- （追加）src/features/sample/error-sample/utils.test.ts ← replacement/features/sample/error-sample/utils.test.ts
- （追加）src/features/sample/error-sample/utils.ts ← replacement/features/sample/error-sample/utils.ts
- （追加）src/mocks/sample/error-sample.ts ← replacement/mocks/sample/error-sample.ts

※ 上に無いファイルは変えないでください。src/app/App.tsx と src/main.tsx は置き換えません。

（replacement/ には main 1fee31d0 時点の src 一式が入っています。App.tsx のライセンスキーは公開用に伏せ字 AG_GRID_LICENSE_KEY です。）
