import { useState } from 'react';
import type { ImageTemplateDraft, ImageTemplateEntry } from '../types/domain';
import { serializeQueueTemplate } from '../utils/templateTextFormat';
import { exportTemplateFile } from '../utils/templateFileIO';
import { errorMessage } from '../utils/errorMessage';
import { clampCount } from '../utils/numbers';
import {
  buildQueueTemplateRows,
  compareFileNames,
  defaultImageTemplateName,
  readImageTemplateSources,
} from '../utils/queueTemplateFromImages';

// 「画像からtxtを作成」機能：選択したNovelAI生成PNGを読み取って並び順指定
// ダイアログ（QueueTemplateFromImagesModal）で並べ替え・除外・追加し、1画像＝1行の
// 複数プロンプトテンプレートとしてtxtに書き出す。テンプレート一覧への保存は行わず、
// 書き出したtxtは「txtファイルからインポート」で読み込める。複数プロンプト
// 連続生成のリストやテンプレート一覧には依存しないため、useQueueTemplateDraftとは
// 別のフックにしている。
export function useQueueTemplateFromImages(setStatus: (status: string) => void) {
  const [imageTemplateDraft, setImageTemplateDraft] = useState<ImageTemplateDraft | null>(null);
  // 各行の枚数。全行一括の枚数指定（useQueueItemsのbulkCount）と同じくその場限りの
  // 操作用の入力のためsettings.jsonには永続化しないが、続けて何度も作るときに
  // 毎回入れ直さずに済むよう、起動中はダイアログを閉じても値を保持する。
  // テンプレート名のほうは、残っていると次に別の画像から作ったtxtをインポートした
  // ときに同名のテンプレートを上書きしやすくなるため、ダイアログを開くたびに空にする
  // （imageTemplateDraft.name）。
  const [imageTemplateCount, setImageTemplateCount] = useState('1');

  async function readEntries(
    files: File[]
  ): Promise<{ entries: ImageTemplateEntry[]; skipped: string[] }> {
    const { sources, skipped } = await readImageTemplateSources(files);
    return {
      entries: sources.map(({ file, row }) => ({ id: window.crypto.randomUUID(), file, row })),
      skipped,
    };
  }

  function updateEntries(updater: (entries: ImageTemplateEntry[]) => ImageTemplateEntry[]) {
    setImageTemplateDraft((prev) => (prev ? { ...prev, entries: updater(prev.entries) } : prev));
  }

  // 「画像からtxtを作成」でPNGを選んだとき：読み取ってファイル名順に並べた
  // 並び順指定ダイアログを開く。1枚も読み取れなければダイアログは開かない。
  async function openImageTemplateDialog(files: File[]) {
    if (!files.length) return;
    // 枚数が多いと読み取りに少し時間がかかるため、ダイアログが開くまでの間も
    // 操作が受け付けられたことが分かるようにする。
    setStatus('画像を読み込んでいます...');
    try {
      const { entries, skipped } = await readEntries(files);
      if (!entries.length) {
        setStatus(
          [
            '選択した画像からNovelAIの生成情報を読み取れませんでした',
            `読み取れなかった画像: ${skipped.join(' / ')}`,
          ].join('。')
        );
        return;
      }
      setImageTemplateDraft({ name: '', entries, skipped });
      setStatus(`${entries.length}枚の画像を読み込みました。順番を指定してtxtを書き出してください`);
    } catch (err) {
      setStatus(`画像の読み込みに失敗しました: ${errorMessage(err)}`);
    }
  }

  // ダイアログの「画像を追加」：読み取った画像を一覧の末尾に足す（追加分どうしは
  // ファイル名順）。読み取れなかった画像はダイアログ内の一覧外の表示に加える
  // （同じ画像を選び直しても同じ文言が並ばないよう重複は除く）。
  async function addImageTemplateFiles(files: File[]) {
    if (!files.length) return;
    try {
      const { entries, skipped } = await readEntries(files);
      setImageTemplateDraft((prev) =>
        prev
          ? {
              ...prev,
              entries: [...prev.entries, ...entries],
              skipped: [...new Set([...prev.skipped, ...skipped])],
            }
          : prev
      );
    } catch (err) {
      setStatus(`画像の読み込みに失敗しました: ${errorMessage(err)}`);
    }
  }

  // from番目の行をto番目へ移す（↑↓ボタンは隣へ、ドラッグ＆ドロップは任意の位置へ）。
  function moveImageTemplateEntry(from: number, to: number) {
    updateEntries((entries) => {
      if (from === to || from < 0 || to < 0 || from >= entries.length || to >= entries.length) {
        return entries;
      }
      const next = [...entries];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function removeImageTemplateEntry(id: string) {
    updateEntries((entries) => entries.filter((entry) => entry.id !== id));
  }

  // 手で並べ替えた順をやめ、ダイアログを開いた直後と同じファイル名の自然順に戻す
  // （除外した画像は戻さず、追加した画像も含めて並べ直す）。
  function sortImageTemplateEntriesByFileName() {
    updateEntries((entries) =>
      [...entries].sort((a, b) => compareFileNames(a.file.name, b.file.name))
    );
  }

  function setImageTemplateName(name: string) {
    setImageTemplateDraft((prev) => (prev ? { ...prev, name } : prev));
  }

  function closeImageTemplateDialog() {
    setImageTemplateDraft(null);
  }

  // 一覧の順に1画像＝1行としてtxtへ書き出す。保存ダイアログをキャンセルした
  // 場合は、並べ替えた内容をやり直さずに済むよう並び順指定ダイアログを開いたままにする。
  async function exportImageTemplate() {
    if (!imageTemplateDraft?.entries.length) return;
    try {
      const name = imageTemplateDraft.name.trim() || defaultImageTemplateName();
      const rows = buildQueueTemplateRows(
        imageTemplateDraft.entries.map((entry) => entry.row),
        clampCount(imageTemplateCount)
      );
      const { saved, message } = await exportTemplateFile(
        name,
        serializeQueueTemplate({ name, rows })
      );
      const { skipped } = imageTemplateDraft;
      const skippedNote = skipped.length ? `読み取れなかった画像: ${skipped.join(' / ')}` : '';
      setStatus([message, saved ? skippedNote : ''].filter(Boolean).join('。'));
      if (saved) setImageTemplateDraft(null);
    } catch (err) {
      setStatus(`画像からのtxt作成に失敗しました: ${errorMessage(err)}`);
    }
  }

  return {
    imageTemplateDraft,
    imageTemplateCount,
    setImageTemplateCount,
    setImageTemplateName,
    openImageTemplateDialog,
    addImageTemplateFiles,
    moveImageTemplateEntry,
    removeImageTemplateEntry,
    sortImageTemplateEntriesByFileName,
    closeImageTemplateDialog,
    exportImageTemplate,
  };
}

// フックの戻り値の型。タブコンポーネント・AppModalsへまとめて渡すために公開する。
export type UseQueueTemplateFromImagesResult = ReturnType<typeof useQueueTemplateFromImages>;
