// 複数のNovelAI生成PNGから、複数プロンプトテンプレートの行（1画像＝1行）を
// 組み立てる。画像の解析は pngMetadata.ts、txtへの変換は templateTextFormat.ts が
// 担い、ここでは並び順・Quality Tagsの除去・読み取れなかった画像の集計だけを行う。
import type { QueueTemplateDraftRow } from '../types/domain';
import { extractNovelAiMetadata } from './pngMetadata';
import { errorMessage } from './errorMessage';
import { stripQualityTags } from '../../shared/novelai.mjs';

export interface QueueTemplateRowsFromImages {
  rows: QueueTemplateDraftRow[];
  // 読み取れなかった画像（「ファイル名: 理由」の形）。
  skipped: string[];
}

// ファイル選択ダイアログが返す順序はOSや選び方によって変わるため、ファイル名の
// 自然順（「2」が「10」より前）に並べ直して行の順番を決める。本アプリや公式
// サイトの保存ファイル名は生成日時・連番を含むため、多くの場合は生成順になる。
function sortByFileName(files: File[]): File[] {
  return [...files].sort((a, b) => a.name.localeCompare(b.name, 'ja', { numeric: true }));
}

// 各画像のプロンプト・ネガティブプロンプト・キャラクタープロンプトを1行ずつ
// 並べる。同じプロンプトの画像が複数あっても、まとめずに画像ごとに別の行にする。
// プロンプトの末尾に自動追加されたQuality Tagsは取り除く（読み込んだテンプレートを
// 「Quality Tagsを自動追加する」ONのまま使っても二重にならないようにするため）。
// Quality Tagsはベースのプロンプトにしか連結されないため、キャラクタープロンプトと
// ネガティブプロンプトはそのまま使う。
export async function buildQueueTemplateRowsFromImages(
  files: File[],
  count: number
): Promise<QueueTemplateRowsFromImages> {
  const rows: QueueTemplateDraftRow[] = [];
  const skipped: string[] = [];
  for (const file of sortByFileName(files)) {
    try {
      const meta = await extractNovelAiMetadata(file);
      if (!meta) {
        skipped.push(`${file.name}: NovelAIの生成情報がありません`);
        continue;
      }
      rows.push({
        prompt: stripQualityTags(meta.prompt),
        negativePrompt: meta.negativePrompt,
        count: String(count),
        characters: meta.characters.map((c) => ({
          prompt: c.prompt,
          negativePrompt: c.negativePrompt,
          enabled: true,
        })),
      });
    } catch (err) {
      skipped.push(`${file.name}: ${errorMessage(err)}`);
    }
  }
  return { rows, skipped };
}

// テンプレート名が未入力のときの既定名。txtをインポートすると同名のテンプレートは
// 上書きされるため、固定の名前ではなく作成日時を付けて毎回別の名前にする。
export function defaultImageTemplateName(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`;
  const time = `${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
  return `画像から作成_${date}_${time}`;
}
