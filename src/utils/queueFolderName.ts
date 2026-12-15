import { sanitizePathSegment } from '../../shared/novelai.mjs';

// 自動設定するフォルダ名の最大文字数。変数の値には長いタグ列も入るため、
// 「保存先フォルダ＋フォルダ名_タイムスタンプ＋画像ファイル名」がWindowsの
// パス長の上限（260文字）を超えて保存に失敗しないよう短く切り詰める。
const MAX_FOLDER_NAME_LENGTH = 80;

// 複数プロンプトテンプレートの適用時に自動設定する、保存先フォルダ名を組み立てる。
// 変数に入力された値をテンプレート内の出現順に「_」でつなげ、つなげる値が無い
// （変数が無い・すべて空欄）場合はテンプレート名を使う。入力欄に表示された名前と
// 実際のフォルダ名が一致するよう、使えない文字の置換もここで済ませる。
// 順番をvaluesのキーから取らずvariablesを受け取るのは、「1」「2」のような数字だけの
// 変数名がObject.keysでは出現順ではなく数値順に並んでしまうため。
export function queueFolderNameFromTemplate(
  templateName: string,
  variables: string[],
  values: Record<string, string>
): string {
  const joined = variables
    .map((name) => sanitizePathSegment(values[name] || ''))
    .filter(Boolean)
    .join('_');
  // サロゲートペアの途中で切らないよう、コードポイント単位で数える。
  const truncated = Array.from(joined || templateName)
    .slice(0, MAX_FOLDER_NAME_LENGTH)
    .join('');
  // 切り詰めた結果、末尾に空白やドットが来ることがあるため最後にも整える。
  return sanitizePathSegment(truncated);
}
