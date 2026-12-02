# Figma Make 取り込み用（main 2d1d162c 時点の src 一式）

前回の取り込み（main 895601d2）から 254 ファイルが変わりました（追加 94・削除 2・変更 159。移動 1 を含む）。
削除したファイルがあるため、フォルダーごと完全置換してください。また、パッケージが 1 つ増えています。

Figma Make への指示：

1. 次のパッケージを追加してください（バージョンはこのとおり）。
   - pdfjs-dist 4.10.38

2. GitHub の Nexesales-figma-sync リポジトリ（main ブランチ）にある次のフォルダー・ファイルで、src の同じ名前のものを置き換えてください。
   対象フォルダーは完全置換（中にあるファイルをすべて消してから入れ直す）し、作業途中のエラーは無視してください。

| replacement/ | 置き換え先 |
|---|---|
| app/ | src/app/ |
| features/ | src/features/ |
| components/ | src/components/ |
| constants/ | src/constants/ |
| types/ | src/types/ |
| utils/ | src/utils/ |
| mocks/ | src/mocks/ |
| styles/ | src/styles/ |
| main.tsx | src/main.tsx |

※ 上の表にない src の中のもの（src/assets など Figma Make 側のファイル）は、消さずにそのまま残してください。
※ src/app/App.tsx の AG Grid ライセンスキーは公開用に伏せています（AG_GRID_LICENSE_KEY）。
   取り込み後、置き換える前の App.tsx にあった本物のキーに戻してください。
※ 初期表示の画面（App.tsx の currentPage の初期値）は、GitHub 側の値で上書きせず、Figma Make 側の今の設定のままにしてください。
※ src/styles/grid.css のプルダウンの ▼ は枠線（clip-path）で描く形です。文字の ▼ に戻さないでください。
※ src/components/grid/gridSetup.ts の setupAgGrid() の中で applyGridColorVariables() を呼んでいます。この呼び出しを消さないでください。
※ import は @/ の別名（@ = src）を使います。vite.config の alias（'@' → ./src）はそのまま残してください。
※ src/features/payment/payment-detail-vending/usePdfPageImages.ts は PDF.js のワーカーを
   'pdfjs-dist/build/pdf.worker.min.mjs?url' で読み込みます（Vite の ?url）。この書き方のまま残してください。
