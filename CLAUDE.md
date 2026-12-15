# CLAUDE.md

このファイルは、このリポジトリで作業する Claude Code (claude.ai/code) 向けのガイダンスです。
機能一覧・使い方は README.md を正とし、ここには「コードを触るときに知っておくこと」だけを書く。

どのプロジェクトにも共通するルールは `.claude/rules/` に分けてあり（ClaudeProjectTemplate から取り込み）、セッション開始時に自動で読み込まれる。
このファイルには **このプロジェクト固有の情報** だけを書く。各機能の細かい仕様と実装の理由は [docs/features.md](docs/features.md) にある。機能を触るときは該当箇所を必ず読む。

## プロジェクト概要

NovelAI の画像生成 API にプロンプトを送信し、生成された画像を保存・閲覧するアプリです（`package.json` の description: 「Novel AI 画像生成プロンプト送信・保存アプリ」）。Electronによるデスクトップアプリで、UIは React + Vite（`src/`）で書かれている。（以前はCapacitorによるAndroid版も同じUIを共有していたが、廃止して削除した。）

- 対象 OS は Windows（`npm run dist:win` で NSIS インストーラーとポータブル版を作る）
- デフォルトブランチは `master`

## 技術スタック

- TypeScript 6（`strict`）。メインプロセス側は `tsc`（`tsconfig.electron.json`）、レンダラー側は Vite 8 でビルドする
- Electron 44、electron-builder 26（パッケージング）、electron-vite 6（`npm run dev` 専用）
- React 19（状態管理ライブラリなし）
- fflate（NovelAI API の ZIP レスポンスの展開）
- 開発ツール: ESLint 10（`eslint.config.js`）、Prettier 3（`.prettierrc.json`）。自動テストは未導入（「未確定事項」参照）

## コマンド

```bash
npm install            # 依存関係のインストール
npm run dev            # electron-vite dev で main.ts/preload.ts/src をHMR付きでビルドし、実際のElectronアプリを起動（window.apiはpreload.ts経由の本物のIPC。out-dev/ に一時ビルドされ、gitignore対象）
npm start              # vite build（src/→www/）と tsc -p tsconfig.electron.json（main.ts/preload.ts/electron/shared→electron-dist/）を実行してから electron . でデスクトップ版を起動
npm run build:web      # src/ を vite build で www/ にビルド
npm run build:electron # main.ts/preload.ts/electron/**/*.ts/shared/novelai.mts を tsc -p tsconfig.electron.json で electron-dist/ にコンパイル
npm run dist           # build:web・build:electron を実行後、electron-builder で実行中のOS向けに単独アプリをビルド（dist/ に出力）
npm run dist:win       # Windows向けにNSISインストーラー(.exe)とポータブル版(.exe)を明示的にビルド

# コミット前に通すチェック（lint・format:check・typecheck をまとめたもの）
npm run check

npm run lint           # ESLint（@typescript-eslint で .ts/.tsx/.mts を解析し、src/**/*.tsx には react-hooks の rules-of-hooks（error）/ exhaustive-deps（warn）を適用）
npm run format         # main.ts / preload.ts / electron / shared / src / ルートの *.ts を Prettier で自動整形
npm run format:check   # 整形が必要な差分がないかチェックのみ行う
npm run typecheck      # tsc --noEmit で src/ 側（tsconfig.app.json）・electron/main/preload/shared側（tsconfig.electron.json）の両方を型検査
```

- CI は PR と `master` への push ごとに、Claude Code の設定の検査（`.github/workflows/claude-config.yml` の `claude-config`。テンプレートの管理ファイルなので書き換えない）と、`npm run check`・`build:web`・`build:electron`（`ci.yml` の `project-checks`、windows-latest）を実行する。
- 画面の確認は `npm run dev` で実際のElectronアプリを起動して行う（`window.api` はpreload経由でのみ提供されるため、`npx vite preview` 等でブラウザ単体表示すると `window.api` が無く動作しない）。
- 依存関係を追加・更新したら `npm audit` で既知の脆弱性が無いことを確認する。
- **バージョンの記載箇所**（`/release` で書き換える）: `package.json` の `version` と `package-lock.json`（2か所）。`npm version <バージョン> --no-git-tag-version` で書き換える（タグはマージ後のデフォルトブランチのコミットに付けるため、`npm version` にコミットとタグを作らせない）。バージョンはインストーラーとポータブル版のファイル名に使われる。

### デスクトップ版の単独アプリ化（electron-builder）

`npm run dist`（または `npm run dist:win`）を実行すると、`dist/` 配下に以下が生成される。

- `dist/win-unpacked/` — 展開済みの単独実行可能アプリ（`NovelAI 画像生成.exe` を直接実行可能）。
- `dist/NovelAI 画像生成 Setup <version>.exe` — NSIS形式のインストーラー。
- `dist/NovelAI 画像生成 <version>.exe` — インストール不要のポータブル版exe。

`package.json` の `build.files` で `src/`（Reactソース。ビルド成果物である`www/`だけを同梱すれば動く）・`output/`・`dist/` など Electron 実行に不要なディレクトリを除外している。`main.ts` の生成画像保存先は `output/`（プロジェクト直下）ではなく `app.getPath('documents')/NovelAI/output/` であり、これはパッケージ化されたアプリのインストール先が読み取り専用であることに対応するための設計（上記アーキテクチャ節を参照）。新しくファイルを永続化する機能を追加する際も、書き込み先には必ず `app.getPath(...)` が返すユーザー領域のパスを使うこと。

## 構成と責務

本アプリは **UI層を React + Vite で書き、Electronのレンダラープロセスで動かし、ファイルI/OやNovelAI APIの呼び出しは「window.api」（preload.ts経由のIPC）を境界にメインプロセス側へ任せる** 構成になっている。`src/` が Vite のプロジェクトルート（`vite.config.mts` の `root: 'src'`）であり、`vite build` の出力（`build.outDir: '../www'`）が `www/` に生成される。**`www/` はビルド成果物であり、手で編集しない**（gitignore対象、`npm run build:web` で再生成）。

- **UI (`src/`)** — 画面本体（React）。
  - `src/index.html` — Viteのエントリーテンプレート。`<div id="root">` と `src/main.tsx` へのモジュールスクリプトのみを持つ。
  - `src/main.tsx` — エントリーポイント。`<App />` を `#root` にマウントする（`window.api`は`preload.ts`が事前に用意している）。
  - `src/App.tsx` — トップレベルコンポーネント。左パネルの各セクションへ渡すpropsの組み立てとJSXの構成、および他のどのフックにも属さない少数の横断的な状態（`apiKey`/`prompt`/`outputDir`等の単純な入力値、画面下部のステータス表示`status`、複数のフックで共有する`templateApplyState`）に絞っている。機能ごとにまとまった状態・ハンドラは以下のカスタムフックへ切り出し、App.tsxからは戻り値を分割代入するか、戻り値オブジェクトごとタブコンポーネント（`PromptTab`/`BatchTab`）・`AppModals`へ渡して使うだけになっている（元々1000行超あったApp.tsxを段階的に分割した結果の構成。各フックは`export type UseXxxResult = ReturnType<typeof useXxx>`で戻り値の型を公開している）。
    - `src/hooks/useModelParams.ts` — 生成パラメータ（モデル・サイズ・ステップ数・スケール・サンプラー・シード・Quality Tags・Variety+）のstate一式。シード以外は「モデル」タブの入力値で、シードのみ「プロンプト」タブの`PromptSection`に表示する（App.tsxから`seed`/`setSeed`を個別に渡す）。`ModelSection`へはスプレッドでそのまま渡し、`useSettingsPersistence`にも同様に展開して渡す。
    - `src/hooks/useGeneration.ts` — 生成リクエストの組み立て（`buildGenerateParams`。AIポーション参照画像の送信直前エンコードもここで呼ぶ）・生成結果と履歴（`recordResult`/`showHistoryItem`）・「生成する」ボタンの単発生成（`handleGenerate`）。連続生成・複数プロンプト連続生成のフックも`buildGenerateParams`/`recordResult`を共有する。
    - `src/hooks/useSubscriptionInfo.ts` — 「Anlas / Opus残量を確認」の結果と確認中／エラー表示。
    - `src/hooks/useCharacters.ts` — 左パネル「キャラクタープロンプト」セクションのキャラクター一覧と、「キャラクター名で追加」フォーム（名前・作品名・組み合わせるチャンク／テンプレート）。
    - `src/hooks/useFocusedField.ts` — フォーカス中のプロンプト系フィールド（チャンク/お気に入り挿入・テンプレート反映の対象）を`focusedFieldKey`（`'prompt'` / `'negativePrompt'` / `` `char:${index}:prompt` `` / `` `queue:${id}:prompt` `` 等の文字列）で管理し、`resolveFocusedField()`で都度その時点の最新値・setterを解決する`insertIntoFocused()`/`resolveFocusedField()`を提供する。DOM要素への直接アクセスは行わない。
    - `src/hooks/usePromptLibrary.ts` — 「プロンプトチャンク」「プロンプトテンプレート」セクションの保存・編集・適用ハンドラ。
    - `src/hooks/useFavoritesHandlers.ts` — 「お気に入り」セクションの保存・編集ハンドラ。
    - `src/hooks/useQueueItems.ts` — 複数プロンプト連続生成のリスト自体のstate/CRUD。
    - `src/hooks/useQueueTemplateDraft.ts` — 複数プロンプトテンプレートの保存・編集ダイアログのドラフトと適用状態、および関連ハンドラ。適用時に保存先フォルダ名（`queueFolderName`）も自動設定する。
    - `src/hooks/useQueueTemplateFromImages.ts` — 「画像からtxtを作成」の画像の順番を指定するダイアログの状態（読み取った画像の一覧・テンプレート名）と各行の枚数、並べ替え・除外・追加・txt書き出しのハンドラ。複数プロンプト連続生成のリストやテンプレート一覧に依存しないため`useQueueTemplateDraft`とは別のフックにしている。
    - `src/hooks/useBatchGeneration.ts` / `src/hooks/useQueueGeneration.ts` — それぞれ連続生成・複数プロンプト連続生成の実行ループ（進捗ステータス・中断フラグ・待機処理）。両者は「もう片方が実行中なら開始しない」という相互ガードがあるため、それぞれの`running`フラグ自体（`batchRunning`/`queueRunning`）と、`currentSettings()`が参照する`batchCount`/`batchInterval`/`queueInterval`/`queueFolderName`はフック化せずApp.tsx側に残し、フックには値と相手側の`running`フラグ・自分の`setRunning`を渡すだけにしている（双方をフック内部の状態にすると互いのフックが循環参照になるため）。
    - `src/hooks/useSettingsPersistence.ts` — 画面上のフォーム入力全般の起動時読み込み・デバウンス自動保存・`currentSettings()`の組み立てと、「保存先フォルダ」の変更ハンドラ。永続化すべき入力欄を追加する際は、このフック内の起動時読み込み処理と`currentSettings`（および依存配列）の両方に追加する必要がある（docs/features.md の「設定の永続化」を参照）。
    - `src/hooks/useImageMetadataLoader.ts` — 「画像からプロンプトを読み込む」機能の2つのハンドラ（単一プロンプト用・複数プロンプト連続生成の行用）。いずれも`src/utils/pngMetadata.ts`で抽出した値を対応するsetterへ反映するだけの自己完結した処理のため、他のフックの状態を必要としない。
    - 上記いずれの機能領域にも当てはまらない一枚岩の状態（`templateApplyState`等）は、複数のフックから共有される場合に限りApp.tsx側で保持し、フックには値とsetterを渡す。
  - `src/components/*.tsx` — 機能ごとのプレゼンテーションコンポーネント（`Section`, `SettingsTab`, `PromptTab`, `BatchTab`, `PromptSection`, `TemplatesSection`, `FavoritesSection`, `CharactersSection`/`CharacterCard`, `VibeTransferSection`/`VibeTransferList`/`VibeTransferCard`, `ModelSection`, `BatchSection`, `PromptQueueSection`, `RunControls`, `TemplateChipList`, `ResultPanel`）。`SettingsTab`は左パネル「設定」タブの中身（APIキー・残量確認・保存先フォルダ。フォルダの欄は`OutputDirField`を通常用・複数プロンプト連続生成用で共用）、`PromptTab`/`BatchTab`はそれぞれ「プロンプト」「連続生成」タブの中身で、App.tsxから各フックの戻り値オブジェクト（`charactersApi`/`vibeApi`/`queueApi`/`queueTemplateApi`/`imageTemplateApi`）を受け取って配下のセクションへ配線するだけの束ね役。`VibeTransferList`はAIポーション参照画像の一覧＋「参照強度をバランス調整」＋追加欄、`VibeTransferCard`はその1枚分のカードで、単一プロンプト用（`VibeTransferSection`）と複数プロンプト連続生成の各行（`queue/QueueItemCard`）で共用している。`CharacterCard`はidに依存しない（`prompt`/`negativePrompt`/`enabled`のみ受け取る）ため、複数プロンプトテンプレートの編集ダイアログからも再利用している。`RunControls`は「連続生成する／中断する」ボタン行とステータス表示、`TemplateChipList`は「適用／編集／エクスポート／削除」付きのテンプレート一覧チップで、いずれも連続生成系・テンプレート系の2か所で共用する。状態は持たず、props経由でApp.tsxの状態とハンドラを受け取る。`AppModals.tsx`は編集・適用系モーダル8種（下記`src/components/modals/*.tsx`）をまとめてレンダリングするだけの束ね役で、`usePromptLibrary`/`useQueueTemplateDraft`/`useQueueTemplateFromImages`/`useFavoritesHandlers`の戻り値オブジェクトを受け取る。
  - `src/components/queue/*.tsx` — `PromptQueueSection`の内訳。`QueueItemCard`（1行分のカード。行に対する操作一式は`QueueItemHandlers`型として1つのpropsにまとめて受け取る）、`QueueBulkControls`（枚数・AIポーションの全行一括操作）、`QueueTemplatePanel`（複数プロンプトテンプレートの保存・インポート・画像からのtxt作成・一覧）。
  - `src/components/modals/*.tsx` — 編集・適用モーダル（`NamedItemEditModal`（プロンプトチャンク／プロンプトテンプレートの編集。見出し・ラベル文言だけをpropsで変える）, `TemplateApplyModal`, `QueueTemplateEditModal`, `QueueTemplateApplyModal`, `QueueTemplateFromImagesModal`（「画像からtxtを作成」の画像の順番指定）, `FavNameEditModal`（お気に入りアーティスト／お気に入り作品の編集。見出し・ラベル文言だけをpropsで変える）, `FavCharEditModal`）と共通部品（`ModalOverlay`（`className`でダイアログ本体の幅などを変えられる。既定幅420pxでは狭い`QueueTemplateFromImagesModal`は`.image-order-modal`で広げている）, `ModalButtons`（キャンセル／保存ボタン行。`confirmDisabled`で確定ボタンを無効にできる）, `TemplateVariableDialog`（テンプレート変数の入力欄・「お気に入りから選択...」と「反映」。単一／複数プロンプトテンプレートの適用モーダルで共用し、置換処理は呼び出し側が行う））。`ModalOverlay` は `open` が falsy なら何も描画しない（旧実装のような `.open` クラス切り替えではなく、条件付きレンダリングで開閉する）。各モーダル（管理モーダル含む）の「保存」「キャンセル」「閉じる」等のボタン行（`.modal-buttons`）は、内容が長くダイアログがスクロールしても常に見えるよう、CSSの `position: sticky` でスクロール領域（`.modal`）の下端に固定表示している。新しいモーダルを追加する際も、ボタン行は `.modal` 直下（または直下のFragment内）の末尾に `.modal-buttons` として置くこと（別のラッパー要素の中に入れるとstickyの効く範囲がそのラッパー内に限定され、固定されなくなる）。
  - `src/hooks/useNamedList.ts` — チャンク・テンプレート・お気に入り・複数プロンプトテンプレートに共通する「読み込み→追加→編集→削除のたびにサーバー側の最新リストで置き換える」パターンを提供するフック。`src/hooks/useFavoritesList.ts` はこれを`kind`（`'artist'`/`'character'`/`'series'`）でラップしてお気に入りに使う。
  - `src/utils/templateVariables.ts` — `"変数名"` プレースホルダーの抽出・置換ロジック（純粋関数、Reactに依存しない）。
  - `src/utils/queueFolderName.ts` — 複数プロンプトテンプレートの適用時に、変数の値から保存先フォルダ名を組み立てる純粋関数。
  - `src/utils/templateTextFormat.ts` / `src/utils/templateFileIO.ts` — テンプレートのtxtインポート・エクスポート用の書式変換（純粋関数）と、ファイル読み込み・同名上書き・書き出しの共通処理（docs/features.md の「テンプレートのtxtインポート・エクスポート」を参照）。
  - `src/utils/queueTemplateFromImages.ts` — 複数のNovelAI生成PNGの読み取り（ファイル名順、Quality Tags除去）と、並べ替え済みの読み取り結果から複数プロンプトテンプレートの行（1画像＝1行）を組み立てる処理（docs/features.md の「画像からの複数プロンプトテンプレートtxt作成」を参照）。
  - `src/utils/vibeTransferFiles.ts` — AIポーションの参照画像ファイル（画像／ポーションセット）を`VibeTransferImage`へ変換する共通処理（`readVibeTransferImageFile`/`readVibeTransferSetFile`/`withNewIds`と既定値`DEFAULT_REFERENCE_STRENGTH`等）。`useVibeTransfer`（単一プロンプト用）と`useQueueItems`（行ごと・全行一括）の両方から使う。
  - `src/utils/characters.ts` — キャラクター1件の生成（`makeCharacter`）と、生成リクエストに含める有効なキャラクターの絞り込み（`activeCharacters`）。`src/utils/numbers.ts` — 生成回数／枚数の1〜100への丸め（`clampCount`）と生成間隔の解釈（`parseIntervalSec`）。`src/utils/ids.ts` — 古い保存データへのid補完（`ensureId`）。
  - `src/utils/errorMessage.ts` — catchした値からユーザー向けメッセージを取り出す`errorMessage(err)`。`(err as Error).message`とは書かず、必ずこれを使う。
  - `src/utils/fileInput.ts` — `<input type="file">`のonChange用ヘルパー（`handleSingleFile`/`handleMultipleFiles`）。選択ファイルの取り出しと、同じファイルを選び直せるようにする`value`のリセットをまとめている。
  - `src/utils/sleep.ts` — `useBatchGeneration`/`useQueueGeneration`が生成間隔の待機に使う共通の`sleep(ms)`と、待機中のカウントダウン表示に使う`waitWithCountdown(totalSeconds, { onTick, shouldStop })`。後者は残り秒数を`setTimeout`の呼び出し回数で数えるのではなく、開始時刻からの経過時間（`Date.now()`）で毎回計算し直しており、ウィンドウの非アクティブ化等で1回の`sleep`呼び出しが1秒より長くかかった場合でも、本来の終了時刻に追いつく形でカウントダウンが進む（後述の`backgroundThrottling: false`と合わせて「非アクティブ時に待機カウントが進まなくなる」問題への対策）。
  - `src/styles.css` — 全体のスタイル（旧 `www/index.html` の `<style>` をそのまま移植）。折りたたみセクションは `<details className="section">` をReactの `open`/`onToggle` で制御しており、CSSの矢印回転等はHTML版と同じ仕組み。**`#root { display: flex; height: 100vh; }` は必須**（旧HTML版では`body`が`.left`/`.right`の直接の親でこのスタイルを持っていたが、Reactは`#root`配下にマウントするため、`body`ではなく`#root`にflexレイアウトを持たせる必要がある。これを外すと`.left`/`.right`が横並びでなく縦積みになり、`.left`が高さの制約を失って`.generate-sticky`の固定表示や生成画像の表示位置が壊れる）。
- **共有ロジック (`shared/`)**
  - `shared/novelai.mts` — NovelAI APIへのリクエストボディ組み立て（`buildRequestBody` / `isV4Model`）、PNGに記録されたプロンプトから末尾のQuality Tagsを取り除く`stripQualityTags`（`QUALITY_TAGS`テーブルと同じ場所に置くため。レンダラー側の`src/utils/queueTemplateFromImages.ts`で使用）、生成画像の保存先サブフォルダ名を安全な文字列にする `sanitizeBatchFolder`（連続生成・複数プロンプト連続生成の `batch_<タイムスタンプ>` / `queue_<タイムスタンプ>` / `<フォルダ名>_<タイムスタンプ>` 等で使用、`electron/generation-handlers.ts`で使用）と、その1セグメント分の処理 `sanitizePathSegment`（Windowsで使えない文字を`_`に置換し末尾のドット・空白を除去する。`.`/`..` は空になるため親ディレクトリを辿れない。ユーザーが入力した日本語のフォルダ名を残すため英数字以外も許可しており、ステータス表示に実際のフォルダ名を出せるようレンダラー側の`useQueueGeneration`でも使うほか、テンプレートのtxtエクスポート時のファイル名決定`templateNameToFileName`でも共用する）、エンドポイントURL（`NOVELAI_IMAGE_ENDPOINT` / `NOVELAI_SUBSCRIPTION_ENDPOINT` / `NOVELAI_ENCODE_VIBE_ENDPOINT`）。**ネイティブESM**（`export function` / `export const`）で書かれている。`main.ts`（CommonJS）はNode標準の動的 `import()` で読み込み（`loadNovelaiModule()`、初回呼び出し時にPromiseをキャッシュ）、レンダラー側（`src/hooks/useVibeEncoding.ts`の`isV4Model`）は通常の `import { ... } from '../../shared/novelai.mjs'` で読み込む（Viteが `vite build` ではRollupで、`vite dev` ではesbuildのプリバンドルでそれぞれ解決する）。
    - **`shared/novelai.mts` を CommonJS (`module.exports`) に戻さないこと。** `main.ts`からの`require()`では動くが、Viteの開発サーバー（`npm run dev`）はローカルの相対パスファイルに対してCJS→ESM変換を行わないため、ブラウザ側で `module is not defined` エラーになり起動できなくなる（`vite build`によるプロダクションビルドはRollupが変換するため気づきにくいので注意）。
- **Electron側 (`window.api` の実装 = preload.ts + main.ts)**
  - `preload.ts` — `contextBridge` で `window.api` を公開する preload スクリプト（`loadSettings` / `saveSettings` / `generateImage` / `getSubscriptionInfo` / `openOutputFolder` / `chooseOutputFolder` / `loadChunks` / `saveChunk` / `updateChunk` / `deleteChunk` / `loadTemplates` / `saveTemplate` / `updateTemplate` / `deleteTemplate` / `loadQueueTemplates` / `saveQueueTemplate` / `updateQueueTemplate` / `deleteQueueTemplate` / `loadFavorites` / `saveFavorite` / `updateFavorite` / `deleteFavorite` / `encodeVibe` / `exportTextFile`）。`loadFavorites`等は第一引数に `kind`（`'artist'` / `'character'` / `'series'` のいずれか）を取る。ページの他のスクリプトより先に実行されるため、レンダラーは起動時点から`window.api`を利用できる。
  - `main.ts` — メインプロセスのエントリーポイント（`package.json` の `main` フィールドで指定）。`app.whenReady()`でのウィンドウ生成・メニュー構築・IPCハンドラ登録の呼び出しのみに絞っており、実装本体は以下の`electron/`配下の各モジュールに切り出している（元々1つのファイルに全IPCハンドラ・メニュー定義・API呼び出しが集中していたものを段階的に分割した結果の構成）。
  - `electron/` — Electronメインプロセス側の実装本体（すべてCommonJS、TypeScriptで記述）。
    - `electron/settings-store.ts` — `settings.json`等の永続化ファイルパス（`settingsPath`/`chunksPath`/`templatesPath`/`queueTemplatesPath`/`FAVORITE_PATHS`）と、その読み書きに使う`readJson`/`writeJson`、および保存先フォルダを解決する`getOutputDir(target)`をまとめたモジュール。`target`に`'queue'`を渡すと複数プロンプト連続生成専用の`settings.queueOutputDir`を優先し、未設定なら通常の保存先を返す。他の`electron/*.ts`すべてがこれに依存する土台。生成画像の保存先は既定で `app.getPath('documents')/NovelAI/output/` 配下（**`__dirname` 配下ではない**）。パッケージ化した配布版はインストール先（`Program Files` 等）が読み取り専用になるため、必ずユーザー領域である `documents` を書き込み先にすること。ユーザーが「設定」セクションから保存先フォルダを変更した場合は `settings.outputDir`（絶対パス文字列）が優先され、`getOutputDir()` が `settings.json` を都度読み直して解決する（空文字列・未設定時は既定値にフォールバック）。
    - `electron/menu.ts` — 日本語化した `Menu`（ファイル／編集／表示／ウィンドウ／ヘルプ）の構築。
    - `electron/window.ts` — `BrowserWindow`の生成。通常は `www/index.html`（Viteのビルド成果物）を読み込むが、`process.env.ELECTRON_RENDERER_URL`（`electron-vite dev` が設定する）がある場合はその開発サーバーURLを`loadURL`する。`webPreferences`は`backgroundThrottling: false`を指定しており（Electronの既定はtrue）、ウィンドウが最小化・非アクティブの間もレンダラー側の`setTimeout`が間引かれないようにしている。これは連続生成・複数プロンプト連続生成の待機カウントダウン（`src/utils/sleep.ts`の`waitWithCountdown`）がレンダラーのタイマーに依存しているため、既定のままだと非アクティブ時に待機カウントがほとんど進まなくなる不具合があったための対応。preloadのパスも `devServerUrl` の有無で `preload.js`（プロジェクト直下＝`electron-dist/preload.js`、本番ビルド時）と `out-dev/preload/preload.js`（`electron-vite dev`がTypeScriptをビルドした場所、開発時。いずれもコンパイル後のJS）を切り替える。**`electron-vite dev`はmain.ts/electron/配下を1ファイルにバンドルするため、バンドル後は`__dirname`がどのソースファイル由来のコードからでもバンドル出力先（`out-dev/main/`）を指す**（`electron/`配下に分割する前と`__dirname`の相対パス計算を変える必要がなかった理由）。本番ビルド（`tsc -p tsconfig.electron.json`）はバンドルせずファイルごとに個別コンパイルするため、`electron-dist/`配下でもソースと同じディレクトリ構成（`electron-dist/main.js` / `electron-dist/preload.js` / `electron-dist/electron/*.js`）が保たれ、`window.ts`の`path.join(__dirname, '..', 'preload.js')`という相対パス計算はTypeScript移行後も変更していない。
    - `electron/settings-handlers.ts` — `load-settings`/`save-settings`と、`open-output-folder`/`choose-output-folder`（`dialog.showOpenDialog`によるフォルダ選択ダイアログ）、`export-text-file`（テンプレートのtxtエクスポート。`dialog.showSaveDialog`で保存先を選ばせて書き込む）のIPCハンドラ。
    - `electron/list-handlers.ts` — プロンプトチャンク・プロンプトテンプレート・複数プロンプトテンプレートの `load-*`/`save-*`/`update-*`/`delete-*` IPCハンドラを、対象JSONファイルのパスと保存するフィールド名（チャンク/テンプレートなら`['name', 'text']`、複数プロンプトテンプレートなら`['name', 'rows']`）だけを渡す共通ヘルパー `registerListHandlers(prefix, filePath, fields)` で登録する。3コレクションでほぼ同一だったCRUDロジックの重複を排除している（`update`は`fields`に列挙したプロパティだけを対象アイテムへ反映し、`kind`ベースのお気に入りハンドラのような任意フィールドの丸ごとマージは行わない）。
    - `electron/favorite-handlers.ts` — お気に入りは `kind` ごとに `FAVORITE_PATHS` で切り替えたJSONファイルに保存する専用ハンドラ（`load-favorites` / `save-favorite` / `update-favorite` / `delete-favorite`）で実装。
    - `electron/novelai-client.ts` — NovelAI API呼び出し（`https`モジュールを使ったBearer認証付きリクエストの共通関数`requestNovelai`と、それを使う`requestImage`/`requestEncodeVibe`/`requestSubscriptionInfo`）と、`shared/novelai.mts`を動的`import()`で読み込む`loadNovelaiModule()`（初回呼び出し時にPromiseをキャッシュ）。
    - `electron/generation-handlers.ts` — `get-subscription-info`/`generate-image`/`encode-vibe`のIPCハンドラ。ZIPレスポンスの展開（`fflate`）とファイル保存もここで行う。`encode-vibe`はAIポーション（Vibe Transfer）の参照画像をV4系・V5系モデル向けに事前エンコードするためのもので、レスポンスの生バイナリをbase64文字列に変換して返す。
  - `electron.vite.config.ts` — `npm run dev`（`electron-vite dev`）専用の設定。`main.ts`/`preload.ts`をwatchビルドしつつ、`src/`のVite開発サーバーを起動し、実際のElectronアプリを自動起動する（HMR付き、`window.api`は本物のpreload経由IPC）。内部でesbuildを使ってTypeScriptを直接ビルドするため、tscによる事前コンパイルは不要。ビルド出力は `out-dev/`（gitignore対象、`main`は`out-dev/main/main.js`、`preload`は`out-dev/preload/preload.js`、`renderer`は`out-dev/renderer/`）。**本番パイプライン（`npm start` / `npm run dist` 等）はこの設定を使わず、`vite.config.ts` による通常の `vite build` → `www/`（レンダラー側）に加えて、`tsc -p tsconfig.electron.json`（`npm run build:electron`）による `main.ts`/`preload.ts`/`electron/**/*.ts`/`shared/novelai.mts` → `electron-dist/` へのコンパイル（メインプロセス側）を行う**（`electron.vite.config.ts`は開発時の起動体験を改善するためだけに追加したもので、パッケージング方式自体はTypeScript移行後もこの2系統のビルドを組み合わせる構成のまま変えていない）。`package.json`の`main`フィールドは`electron-dist/main.js`を指す。
  - 生成画像の保存先は既定で `app.getPath('documents')/NovelAI/output/` 配下（**`__dirname` 配下ではない**）。パッケージ化した配布版はインストール先（`Program Files` 等）が読み取り専用になるため、必ずユーザー領域である `documents` を書き込み先にすること。開発時（`npm start`）も同じパスが使われる。ユーザーが「設定」セクションから保存先フォルダを変更した場合は `settings.outputDir`（絶対パス文字列）が優先され、`main.ts` の `getOutputDir()` が `settings.json` を都度読み直して解決する（空文字列・未設定時は既定値にフォールバック）。`choose-output-folder` IPC は `dialog.showOpenDialog` でフォルダ選択ダイアログを表示し、選択されたパス（またはキャンセル時は`null`）を返すのみで、`settings.outputDir` への保存自体はレンダラー側の通常の設定保存フロー（`save-settings`）が行う。
  - 設定 (`settings.json`)、プロンプトチャンク (`chunks.json`)、プロンプトテンプレート (`templates.json`)、複数プロンプトテンプレート (`queue-templates.json`)、お気に入りアーティスト (`favorite-artists.json`)、お気に入りキャラクター (`favorite-characters.json`)、お気に入り作品 (`favorite-series.json`) は `app.getPath('userData')` 配下に保存される（リポジトリには含まれない）。
- **依存関係**
  - `react` / `react-dom`: UIフレームワーク本体。
  - `vite` / `@vitejs/plugin-react`: `src/` のビルド（devDependency）。JSXのトランスパイルとバンドルを担当する。
  - `fflate`: NovelAI APIのレスポンス（ZIP形式で画像が返る）を展開するために使用（Electronメインプロセスで使用、旧`adm-zip`から置き換え）。
  - `electron`: デスクトップアプリフレームワーク（devDependency）。
  - `electron-builder`: デスクトップ版を単独実行可能なインストーラー/実行ファイルにパッケージングする（devDependency）。設定は `package.json` の `build` フィールド。
  - `electron-vite`: `npm run dev` 専用の開発用ランチャー（devDependency、`electron.vite.config.ts`）。本番ビルド（`vite build`）には関与しない。
  - `eslint-plugin-react-hooks`: `src/**/*.tsx` のHooksルール（`rules-of-hooks` / `exhaustive-deps`）をESLintで検査するためのプラグイン（devDependency、`eslint.config.js`）。
  - **`package.json` の `overrides`（`global-agent: ^4.1.3`）**: `electron-builder@26` → `app-builder-lib` → `@electron/get@3`（`electron` 本体が使う `@electron/get@5` とは別に、入れ子で入る）→ `global-agent@3` → `roarr` → `sprintf-js` という間接依存が、`sprintf-js` のDoS脆弱性（[GHSA-hp3w-g68c-fv3c](https://github.com/advisories/GHSA-hp3w-g68c-fv3c)、修正版なし）で `npm audit` に引っかかるため、`global-agent` だけを `roarr` に依存しない4.x系へ強制している。`npm audit fix --force` が提案する解決策は `electron-builder@26.5.0` への**ダウングレード**であり、`@electron/get` 自体を5.x系へ上書きする方法も `@electron/get@5` がESM専用で `app-builder-lib` からの `require()` と噛み合わないため、どちらも採用していない。`global-agent@4` もCommonJSのまま `bootstrap()` をexportしており、`@electron/get@3` の使い方（プロキシ環境変数 `ELECTRON_GET_USE_PROXY` 指定時に `require('global-agent').bootstrap()` を呼ぶだけ）とは互換がある。electron-builderの安定版が `@electron/get@5` 以降へ移行した（27系の正式版等）時点でこの `overrides` は不要になるため、electron-builderを更新したら `overrides` を外して `npm audit` が通るか確認すること。


### TypeScript構成

- `tsconfig.base.json` — 全体で共有する`strict: true`等の基本設定。
- `tsconfig.app.json` — `src/**/*.{ts,tsx}` と `shared/novelai.mts` を対象とするレンダラー側の設定（`target: ES2022`, `lib: [ES2022, DOM, DOM.Iterable]`, `module: ESNext`, `moduleResolution: bundler`, `jsx: react-jsx`, `noEmit: true`。型検査専用で、実際のトランスパイル・バンドルはVite/esbuildが行う）。
- `tsconfig.electron.json` — `main.ts` / `preload.ts` / `electron/**/*.ts` / `shared/novelai.mts` / `src/types/window-api.ts`（preload.tsが型のみ参照するため）を対象とするNode/Electronメインプロセス側の設定（`module: NodeNext`, `moduleResolution: NodeNext`, `outDir: electron-dist`）。**`module: NodeNext`は拡張子ベースでファイルごとにCommonJS/ESMを自動判定する**ため、同じ`tsc`呼び出し内で`main.ts`/`electron/**/*.ts`はCommonJS（`.js`出力）、`shared/novelai.mts`はESM（`.mjs`出力）として正しくコンパイルされ、`electron/novelai-client.ts`の動的`import('../shared/novelai.mjs')`によるESM読み込みパターン（上記「共有ロジック」節）がTypeScript移行後も維持される。`npm run build:electron`（`tsc -p tsconfig.electron.json`）で実行し、出力先`electron-dist/`はソースと同じディレクトリ構成を保つ（バンドルしない）。
- `tsconfig.json` — ルート直下で開くエディタ向けに`tsconfig.app.json`をextendsするだけのデフォルト（`src/`配下の編集で型情報が効くようにするため）。electron側を編集する際は`tsconfig.electron.json`を明示的に参照する。
- `src/types/window-api.ts` — `window.api`のインターフェース`WindowApi`（`declare global`で`Window`型を拡張）。`preload.ts`は`const api: WindowApi = {...}`と型注釈を付けて実装しているため、メソッドを追加・変更した際に型定義との不一致を`npm run typecheck`のコンパイルエラーとして検出できる。
- `src/types/domain.ts` — `Character` / `QueueItem` / `NamedItem` / `SectionState` 等、UI層で共有するドメイン型。IPC境界（`window.api`の戻り値が`GenericListItem`のような緩い型になっている箇所）や複雑なコールバック引数など、型として厳密にモデル化する価値が低い箇所は`any`/`unknown`を限定的に使っている（`eslint-disable-next-line @typescript-eslint/no-explicit-any`付き）。
- `@typescript-eslint/parser` / `@typescript-eslint/eslint-plugin`: ESLintでTypeScriptを解析するためのdevDependency。TSファイルではESLint組み込みの`no-undef`を無効化している（DOM lib型やtype-only importをno-undefが誤検知するため。未定義の型自体の検出は`tsc`の役割）。

- **フォーマット（Prettier, `.prettierrc.json`）**: シングルクォート、セミコロンあり、`printWidth: 100`、`trailingComma: "es5"`。手動でスタイルを合わせようとせず、必ず `npm run format` に任せる。
- **命名規則**:
  - 変数・関数は `camelCase`、変更されない設定値の定数は `UPPER_SNAKE_CASE`（例: `NOVELAI_IMAGE_ENDPOINT`, `FAVORITE_KEYS`）。
  - Reactコンポーネントは `PascalCase` のファイル名・関数名（例: `CharactersSection.tsx`）、hooksは `useXxx` 命名（例: `useNamedList.ts`）。
  - `main.ts`/`preload.ts`/`electron/`/`shared/`側のファイル名は `kebab-case`。
- **モジュール形式の使い分け**:
  - `main.ts` / `preload.ts` / `electron/*.ts` — TypeScript + CommonJS意味論（`import`/`export`構文で書くが、`tsconfig.electron.json`の`module: NodeNext`により`.ts`は拡張子ベースでCommonJSとしてコンパイルされ`require`/`module.exports`相当の出力になる）。
  - `shared/novelai.mts` — TypeScript + ネイティブESM（`.mts`拡張子は`module`設定によらず常にESM＝`.mjs`出力になる。CommonJSに戻さないこと）。
  - `src/**/*.{ts,tsx}` — ESM（`import` / `export`）。Vite（`vite build`）で `www/` にバンドルされる。JSXの自動ランタイムを使うため、コンポーネントファイルで `import React from 'react'` は不要。
- **文字列・関数定義**: 文字列はシングルクォート、変数展開が必要な場合のみテンプレートリテラルを使う。トップレベルの関数は `function` 宣言、コールバック/イベントハンドラはアロー関数。非同期処理は必ず `async/await` を使い、`.then()` チェーンは書かない。
- **エラーメッセージ**: ユーザー向けに表示されるエラーは日本語で `throw new Error('...')` する（既存の `APIキーを入力してください` 等のパターンに従う）。
- **Reactの状態管理**: Redux等の外部状態管理ライブラリは導入しない。`App.tsx` がアプリ全体の状態を持ち、`src/components/*.tsx` は基本的に状態を持たないpropsベースのコンポーネントとする（既存の分割に合わせる）。DOMを直接操作しない（`document.getElementById` 等をコンポーネント内で使わない。既存コードで参照が必要なのは `App.tsx` の `charNameByNameRef`（フォーカス移動）程度に留めている）。
- **Hooksのルール**: `eslint-plugin-react-hooks`（`react-hooks/rules-of-hooks` / `react-hooks/exhaustive-deps`）が `src/**/*.tsx` に適用されており、`npm run lint` で検査される。`useEffect`/`useCallback`/`useMemo` の依存配列は原則としてlintの指摘通り過不足なく書く（意図的に外す場合のみ理由をコメントで残す）。
- **リストの `key`**: `Array.prototype.map` でリストをレンダリングする際、要素の並び替え・削除が起こり得る配列（`characters` 等）では配列のインデックスではなく、要素が持つ安定した一意のID（例: 生成時に付与する `crypto.randomUUID()`）を `key` に使う。並び替え・削除が起こらない固定リスト（`MODEL_OPTIONS` 等の定数配列）はインデックスキーでも問題ない。


## プロジェクト固有のルール

### 開発ルール

- **セキュリティ**: `preload.ts` の `contextBridge` によるAPI公開パターンを維持し、`nodeIntegration` をレンダラーで有効化しない。APIキーなどの機密情報をログ出力・平文でリポジトリにコミットしない。
- **`window.api` の型定義と実装を同期させる**: `window.api` に新しいメソッドを追加・変更する場合は、`src/types/window-api.ts`の`WindowApi`型、`preload.ts`（`ipcRenderer.invoke`の呼び出し）、`electron/*-handlers.ts`（`ipcMain.handle`のハンドラ）の3か所を必ず揃えて更新し、シグネチャ・戻り値の形を一致させる。
- **UIとロジックの分離**: `src/`（Reactコンポーネント）にNovelAI APIの直接呼び出しやファイルI/Oを書かず、必ず `window.api` 経由でメインプロセスとやり取りする（レンダラーでは`nodeIntegration`を有効化していないため、Node.jsのAPIは使えない）。
- **共通ロジックは `shared/` に置く**: NovelAI APIのリクエスト形式（`buildRequestBody`）やモデル判定（`isV4Model`）など、メインプロセスとレンダラーの両方で必要になるロジックは`shared/novelai.mts`のようにネイティブESMモジュールとして切り出し、メインプロセス（`electron/novelai-client.ts`）からは動的`import()`、レンダラー（`src/`）からは通常の`import`で読み込む。同じロジックを両側に重複実装しない。
- **小さな変更を積み重ねる**: 過剰な抽象化は避け、必要になってから一般化する。ただしUI層のビルドツール（Vite）・フレームワーク（React）は本アプリの明示的な方針として既に採用済みであり、「ビルドツールを増やさない」原則は適用しない——新しい依存追加はREADME/CLAUDE.mdの更新とセットで検討すること。
- **エラーハンドリング**: API呼び出し失敗時は `App.tsx` の `try/catch` で捕捉し、`status` の状態に反映してユーザー向けメッセージを表示する既存パターンに従う。
- **コミット前確認**: `output/` ディレクトリに生成された画像ファイルや、APIキーを含む設定ファイルを誤ってコミットしないよう `.gitignore` を確認する。`.gitignore` は「再生成できるもの（ビルド成果物・依存パッケージ）」「実行時に生成されるもの（生成画像・ログ）」「個人環境に依存するもの（Claude Codeのworktree・個人設定、OS/エディタの自動生成ファイル）」を追跡対象外にする方針で、各項目に再生成方法や理由をコメントで残している。新しい生成物・一時ファイルが出る仕組みを追加した場合は同じ方針で追記すること。一度コミットされたファイルは `.gitignore` に追加しても追跡され続けるため、`git rm --cached <path>` で追跡対象から外すこと（`out2.log` がこの状態で残っていたため外した）。
- **連続リクエストへの配慮**: NovelAI APIへの連続リクエストはAnlas消費とレート制限のリスクがあるため、間隔を空けずに大量リクエストする機能は追加しない。バッチ処理を実装する場合は生成間隔（待機時間）を必須にし、中断できる手段を用意する。
- 機能を追加・修正したときは、README.md・CLAUDE.md に加えて [docs/features.md](docs/features.md) にも反映すること。依存関係を追加・更新した場合は `THIRD_PARTY_NOTICES.md` のライセンス一覧も見直し、`npm audit` で既知の脆弱性が無いことを確認すること（見つかった場合はまず `npm audit fix` を試し、`--force` が必要な破壊的更新になる場合は影響を確認してから対応する）。

### リファクタリング方針

コードを整理・改善する際は次の方針に従う。**挙動を変えないこと**を大前提とし、機能変更とリファクタリングは同じコミットに混ぜない（混ぜるとレビュー時にどちらの差分か判別できなくなるため）。

- **重複は共通モジュールへ切り出す**: 同じ処理が2か所以上にコピーされている場合、Reactに依存しない処理は `src/utils/`（純粋関数）へ、画面部品は `src/components/` の共通コンポーネントへ切り出す（例: 参照画像ファイルの読み込み `vibeTransferFiles.ts`、参照画像カード `VibeTransferCard.tsx`、ファイル選択ハンドラ `fileInput.ts`、エラーメッセージの取り出し `errorMessage.ts`）。メインプロセスとレンダラーの両方で必要なロジックは `shared/novelai.mts` に置く（「開発ルール」参照）。「フックを自己完結させるためにあえて重複させている」といった理由の重複も、共通モジュール化で自己完結性を損なわずに解消できるなら解消する（過去に `fileToBase64` がこの理由で2か所に重複していた）。
- **App.tsxを肥大化させない**: App.tsxは各フックの呼び出し・横断的な少数の状態・JSXの組み立てに限る。まとまった状態とハンドラはカスタムフック（`src/hooks/`）へ、まとまったJSX（例: 「設定」タブの中身 `SettingsTab.tsx`）はコンポーネントへ切り出す。propsの受け渡しが増えることは許容し、Context等の新しい仕組みは導入しない（コンポーネントが状態を持たずpropsだけで完結する現在の構成を保つため）。
- **定型コードは小さなヘルパーで畳む**: 配列の特定要素だけを更新する `prev.map((item, i) => (i === index ? ... : item))` のような定型は、フック内に `updateItemAt` / `updateDraftRowAt` のようなローカル関数を用意して使う。ただし1〜2回しか使わないものまで無理に抽象化しない。
- **型を正確にする**: `any` / `as any` は使わない。`window.api` が返す緩い型（`GenericListItem` 等）をUI側の具体的な型へ読み替える必要がある場合は、IPC境界（`useNamedList` に渡す直前など）で1回だけ明示的にキャストし、理由をコメントに残す（例: App.tsxの `queueTemplatesList`、`useFavoritesList`）。保存データの実際の形と食い違う型定義は、古いデータで欠け得るフィールドを省略可能にするなど実態に合わせ、利用側で既定値を補う（例: `QueueTemplateRow` と `useQueueTemplateDraft` の `toDraftRows`）。同じ型を複数ファイルで再定義せず、`src/types/domain.ts` に置いて共有する（例: `GenerateParamsExtra`）。
- **スタイルはCSSへ**: JSX内のインラインスタイル（`style={{...}}`）は増やさず、`src/styles.css` にクラスとして定義する（例: 参照画像サムネイルの `.vibe-thumb`）。
- **検証**: リファクタリング後は `npm run typecheck` / `npm run lint` / `npm run format:check` / `npm run build:web` / `npm run build:electron` がすべて通ることを確認する。自動テストは無いため、切り出した純粋関数は必要に応じて入出力を確認し、UIに関わる変更は実際に画面を表示して確認する。画面の確認は `npm run dev` で実際のElectronアプリを起動して行う（`window.api` はpreload経由でのみ提供されるため、`npx vite preview` 等でブラウザ単体表示すると `window.api` が無く動作しない）。


## 未確定事項

- 自動テストは未導入。`.claude/rules/testing.md` は壊れると困る判定にユニットテストを求めているが、このリポジトリにはテストの仕組み（Vitest 等）が無く、純粋関数（`shared/novelai.mts`・`src/utils/`）も入出力を手で確認しているだけ。導入するかは未定
- `src/types/domain.ts` の `JsonValue` は `any`（`eslint-disable` 付き）のまま。`.claude/rules/coding.md` は `any` を禁じているので、`unknown` への置き換えを別の PR で検討する
- ClaudeProjectTemplate から取り込んだ PowerShell ツール向けのフック（`.claude/settings.json` の `"if": "PowerShell(git commit *)"` 等）が Claude Code 上で実際に発火するかは未確認。フックのスクリプト自体は CI の `claude-config` で検査している
