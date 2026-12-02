// 複数のNovelAI生成PNGから、複数プロンプトテンプレートの行（1画像＝1行）を
// 組み立てる。画像の解析は pngMetadata.ts、txtへの変換は templateTextFormat.ts が
// 担い、ここでは並び順・Quality Tagsの除去・読み取れなかった画像の集計だけを行う。
// 読み取った画像はtxtへ書き出す前に並び順指定ダイアログ（QueueTemplateFromImagesModal）
// で並べ替えられるため、「読み取り」と「行の組み立て」を分けている。
import type { ImageTemplateRowContent, QueueTemplateDraftRow } from '../types/domain';
import { extractNovelAiMetadata } from './pngMetadata';
import { errorMessage } from './errorMessage';
import { stripQualityTags } from '../../shared/novelai.mjs';

// 画像1枚分の読み取り結果。
export interface ImageTemplateSource {
  file: File;
  row: ImageTemplateRowContent;
}

export interface ImageTemplateSources {
  sources: ImageTemplateSource[];
  // 読み取れなかった画像（「ファイル名: 理由」の形）。
  skipped: string[];
}

// ファイル名の自然順（「2」が「10」より前）で比較する。ファイル選択ダイアログが
// 返す順序はOSや選び方によって変わるため、並び順指定ダイアログの初期順と
// 「ファイル名順に戻す」はこの順に揃える。本アプリや公式サイトの保存ファイル名は
// 生成日時・連番を含むため、多くの場合は生成順になる。
export function compareFileNames(a: string, b: string): number {
  return a.localeCompare(b, 'ja', { numeric: true });
}

// 各画像のプロンプト・ネガティブプロンプト・キャラクタープロンプトを読み取る
// （ファイル名順に並べ直して返す）。同じプロンプトの画像が複数あっても、
// まとめずに画像ごとに別の行にする。プロンプトの末尾に自動追加されたQuality Tagsは
// 取り除く（読み込んだテンプレートを「Quality Tagsを自動追加する」ONのまま使っても
// 二重にならないようにするため）。Quality Tagsはベースのプロンプトにしか連結
// されないため、キャラクタープロンプトとネガティブプロンプトはそのまま使う。
export async function readImageTemplateSources(files: File[]): Promise<ImageTemplateSources> {
  const sources: ImageTemplateSource[] = [];
  const skipped: string[] = [];
  const sorted = [...files].sort((a, b) => compareFileNames(a.name, b.name));
  for (const file of sorted) {
    try {
      const meta = await extractNovelAiMetadata(file);
      if (!meta) {
        skipped.push(`${file.name}: NovelAIの生成情報がありません`);
        continue;
      }
      sources.push({
        file,
        row: {
          prompt: stripQualityTags(meta.prompt),
          negativePrompt: meta.negativePrompt,
          characters: meta.characters.map((c) => ({
            prompt: c.prompt,
            negativePrompt: c.negativePrompt,
            enabled: true,
          })),
        },
      });
    } catch (err) {
      skipped.push(`${file.name}: ${errorMessage(err)}`);
    }
  }
  return { sources, skipped };
}

// 並べ替え済みの各画像の内容に、全行共通の枚数を付けてテンプレートの行にする。
export function buildQueueTemplateRows(
  contents: ImageTemplateRowContent[],
  count: number
): QueueTemplateDraftRow[] {
  return contents.map((content) => ({ ...content, count: String(count) }));
}

// テンプレート名が未入力のときの既定名。txtをインポートすると同名のテンプレートは
// 上書きされるため、固定の名前ではなく作成日時を付けて毎回別の名前にする。
export function defaultImageTemplateName(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`;
  const time = `${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  return `画像から作成_${date}_${time}`;
}
