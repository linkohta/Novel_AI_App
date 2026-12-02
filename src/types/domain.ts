// アプリのUI層（src/）全体で共有するドメイン型。
// プロンプトチャンク・テンプレート・お気に入り・キャラクター・複数プロンプト
// 連続生成のリストなど、settings.json / *.json に永続化される形をおおむね
// そのまま反映している。IPC境界の緩い型（src/types/window-api.ts）を再利用する。

import type { GenerateImageParams } from './window-api';

export interface Character {
  id: string;
  prompt: string;
  negativePrompt: string;
  enabled: boolean;
}

// 複数プロンプト連続生成の行ごとのキャラクターは左パネルのものと同じ形。
export type QueueCharacter = Character;

// AIポーション（Vibe Transfer）用の参照画像1件分。imageはbase64文字列
// （data URLのprefixは含まない。sourceが'vibeFile'の場合はNovelAI公式の
// ポーションセットファイルに含まれる事前エンコード済みのvibeデータ）で保持する。
// sourceは'image'（画像アップロード）と'vibeFile'（.naiv4vibeファイルからの
// 読み込み）を区別する。'vibeFile'の場合、informationExtractedは元ファイルの
// 値をそのまま使い（再エンコードなしに変更できないため）UI上は編集不可にする。
export interface VibeTransferImage {
  id: string;
  image: string;
  informationExtracted: number;
  referenceStrength: number;
  source: 'image' | 'vibeFile';
}

export interface QueueItem {
  id: string;
  prompt: string;
  negativePrompt: string;
  count: number | string;
  characters: QueueCharacter[];
  vibeTransferImages: VibeTransferImage[];
}

export interface NamedItem {
  id: string;
  name: string;
  text: string;
}

export type JsonValue = any;

export interface FavoriteArtist {
  id: string;
  name: string;
  [key: string]: JsonValue;
}

export interface FavoriteCharacter {
  id: string;
  name: string;
  series?: string;
  [key: string]: JsonValue;
}

// お気に入り作品（作品名のみ）。nameに作品名を持つ。
export interface FavoriteSeries {
  id: string;
  name: string;
  [key: string]: JsonValue;
}

// 保存済みの複数プロンプトテンプレートの1行。実際にはQueueTemplateDraftRowの
// 形のまま保存されるが、古い保存データやtxtインポート由来のデータでは
// count/enabledが欠けている可能性があるため省略可能として扱い、利用側で
// 既定値（枚数1・有効）を補う。
export interface QueueTemplateRow {
  prompt: string;
  negativePrompt: string;
  count?: number | string;
  characters: { prompt: string; negativePrompt: string; enabled?: boolean }[];
}

export interface QueueTemplate {
  id: string;
  name: string;
  rows: QueueTemplateRow[];
}

export interface QueueTemplateDraftCharacter {
  prompt: string;
  negativePrompt: string;
  enabled: boolean;
}

export interface QueueTemplateDraftRow {
  prompt: string;
  negativePrompt: string;
  count: number | string;
  characters: QueueTemplateDraftCharacter[];
}

export interface QueueTemplateDraft {
  id: string | null;
  name: string;
  rows: QueueTemplateDraftRow[];
}

export interface QueueTemplateApplyState {
  template: QueueTemplate;
}

// 「画像からtxtを作成」で画像1枚から読み取った、テンプレート1行分の内容。
// 枚数は並び順指定ダイアログで全行共通に指定するため含めない。
export type ImageTemplateRowContent = Omit<QueueTemplateDraftRow, 'count'>;

// 並び順指定ダイアログの1行（画像1枚）。
export interface ImageTemplateEntry {
  // 並べ替え・除外で行を特定するためのid（同じ画像を2回追加しても区別できるよう、
  // ファイル名ではなく追加のたびに採番する）。
  id: string;
  // サムネイル表示用（保存はしない）。
  file: File;
  row: ImageTemplateRowContent;
}

// 並び順指定ダイアログの状態。開いている間だけ存在する（永続化しない）。
export interface ImageTemplateDraft {
  name: string;
  entries: ImageTemplateEntry[];
  // 読み取れなかったため一覧に含めていない画像（「ファイル名: 理由」の形）。
  skipped: string[];
}

export interface HistoryItem {
  fileName: string;
  filePath: string;
  seed: number;
  dataUrl: string;
}

export interface TemplateApplyState {
  template: NamedItem;
  onApply: (value: string) => void;
}

// 左パネルの各<details>セクションの開閉状態（App.tsxのDEFAULT_SECTION_STATE
// を参照）。将来セクションが増える可能性があるためインデックスシグネチャも許容する。
export interface SectionState {
  promptSection?: boolean;
  characterSection?: boolean;
  batchSection?: boolean;
  promptQueueSection?: boolean;
  vibeSection?: boolean;
  [key: string]: boolean | undefined;
}

// useNamedList / useFavoritesListの戻り値の形（フック定義から`ReturnType`で
// 導出すると循環参照になりやすいため、ここで明示的な型として定義しておく）。
export interface NamedListApi<TItem, TNewItem = TItem> {
  items: TItem[];
  addItem: (item: TNewItem) => Promise<void>;
  editItem: (item: TItem) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
}

// App.tsxのbuildGenerateParamsに渡す上書き用パラメータ。vibeTransferImagesは
// 送信直前のエンコード要否（画像アップロード由来かどうか）を判定できるよう、
// IPC送信用の絞り込んだ型ではなくVibeTransferImage（source等を含む）で受け取る。
// 連続生成・複数プロンプト連続生成のフックも同じ型でbuildGenerateParamsを呼ぶ。
export type GenerateParamsExtra = Partial<Omit<GenerateImageParams, 'vibeTransferImages'>> & {
  vibeTransferImages?: VibeTransferImage[];
};
