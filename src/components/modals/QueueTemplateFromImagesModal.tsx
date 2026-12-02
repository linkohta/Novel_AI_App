import { useEffect, useState, type DragEvent } from 'react';
import ModalOverlay from './ModalOverlay';
import ModalButtons from './ModalButtons';
import type { ImageTemplateDraft, ImageTemplateEntry } from '../../types/domain';
import { handleMultipleFiles } from '../../utils/fileInput';

// ドラッグ中の行を表すデータ形式。並べ替え以外の場所（テンプレート名の入力欄など）へ
// ドロップされても文字列が挿入されないよう、text/plainではなく独自の形式にする。
const DRAG_TYPE = 'application/x-novelai-image-template-entry';

// 画像ファイルのサムネイル。object URLはこの部品が表示されている間だけ有効にし、
// 行の除外やダイアログを閉じたとき（アンマウント時）に解放する。URLをフック側の
// 状態に持たせず表示する部品自身に生成・解放を任せることで、解放漏れを防いでいる
// （StrictModeでエフェクトが2回実行されても、最後に作ったURLが残る）。
function FileThumbnail({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  if (!url) return <div className="image-order-thumb" />;
  // 行全体をドラッグできるよう、画像自体のドラッグ（画像URLのドラッグ）は無効にする。
  return <img className="image-order-thumb" src={url} alt="" draggable={false} />;
}

interface ImageOrderListProps {
  entries: ImageTemplateEntry[];
  onMove: (from: number, to: number) => void;
  onRemove: (id: string) => void;
}

// 並べ替え可能な画像の一覧。「↑」「↓」で隣と入れ替えるほか、行をドラッグして
// 任意の位置へ移せる（HTML標準のドラッグ＆ドロップ。追加ライブラリは使わない）。
function ImageOrderList({ entries, onMove, onRemove }: ImageOrderListProps) {
  // ドラッグ中の行と、ドロップ先として強調している行。ドラッグ操作中だけの表示上の
  // 一時的な状態のため、フックではなくこの部品で持つ（ResultPanelのページ番号と同様）。
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  function resetDrag() {
    setDragIndex(null);
    setDropIndex(null);
  }

  function handleDragStart(e: DragEvent<HTMLLIElement>, index: number) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(DRAG_TYPE, String(index));
    setDragIndex(index);
  }

  function handleDragOver(e: DragEvent<HTMLLIElement>, index: number) {
    // 一覧の行以外（OSからドラッグしてきたファイル等）は受け付けない。
    if (dragIndex === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dropIndex !== index) setDropIndex(index);
  }

  function handleDragLeave(e: DragEvent<HTMLLIElement>, index: number) {
    // 行の中の子要素（サムネイル・ボタン等）へ移っただけのときは強調を消さない。
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDropIndex((prev) => (prev === index ? null : prev));
  }

  function handleDrop(e: DragEvent<HTMLLIElement>, index: number) {
    e.preventDefault();
    if (dragIndex !== null) onMove(dragIndex, index);
    resetDrag();
  }

  return (
    <ol className="image-order-list">
      {entries.map((entry, index) => {
        const classNames = ['image-order-item'];
        if (index === dragIndex) classNames.push('dragging');
        // ドロップすると、ドラッグ中の行はこの行の位置に入る。下へ動かすときはこの行の
        // 下、上へ動かすときはこの行の上に入るため、線を出す側を変える。
        if (dragIndex !== null && index === dropIndex && index !== dragIndex) {
          classNames.push(dragIndex < index ? 'drop-after' : 'drop-before');
        }
        const prompt = entry.row.prompt.trim();
        return (
          <li
            key={entry.id}
            className={classNames.join(' ')}
            draggable
            onDragStart={(e) => handleDragStart(e, index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDragLeave={(e) => handleDragLeave(e, index)}
            onDrop={(e) => handleDrop(e, index)}
            onDragEnd={resetDrag}
          >
            <span className="image-order-handle" aria-hidden="true">
              ≡
            </span>
            <span className="image-order-index">{index + 1}</span>
            <FileThumbnail file={entry.file} />
            <div className="image-order-info">
              <div className="image-order-name" title={entry.file.name}>
                {entry.file.name}
              </div>
              <div className="image-order-prompt" title={prompt}>
                {prompt || '(プロンプト未入力)'}
              </div>
            </div>
            <div className="image-order-buttons">
              <button
                type="button"
                className="secondary"
                title="1つ上へ"
                onClick={() => onMove(index, index - 1)}
                disabled={index === 0}
              >
                ↑
              </button>
              <button
                type="button"
                className="secondary"
                title="1つ下へ"
                onClick={() => onMove(index, index + 1)}
                disabled={index === entries.length - 1}
              >
                ↓
              </button>
              <button type="button" className="secondary" onClick={() => onRemove(entry.id)}>
                除外
              </button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

interface QueueTemplateFromImagesModalProps {
  draft: ImageTemplateDraft | null;
  count: string;
  onChangeName: (name: string) => void;
  onChangeCount: (count: string) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (id: string) => void;
  onAddFiles: (files: File[]) => void;
  onSortByFileName: () => void;
  onCancel: () => void;
  onExport: () => void;
}

// 「画像からtxtを作成」の並び順指定ダイアログ。選んだ画像を上から順に1行ずつ
// 複数プロンプトテンプレートの行にするため、書き出す前に順番を並べ替え・除外・
// 追加できるようにする（初期状態はファイル名の自然順）。
export default function QueueTemplateFromImagesModal({
  draft,
  count,
  onChangeName,
  onChangeCount,
  onMove,
  onRemove,
  onAddFiles,
  onSortByFileName,
  onCancel,
  onExport,
}: QueueTemplateFromImagesModalProps) {
  return (
    <ModalOverlay open={!!draft} className="image-order-modal">
      {draft && (
        <>
          <h2>画像からtxtを作成</h2>
          <div className="row">
            <div>
              <label>テンプレート名（任意）</label>
              <input
                type="text"
                placeholder="画像から作成_日時"
                value={draft.name}
                onChange={(e) => onChangeName(e.target.value)}
              />
            </div>
            <div className="image-order-count">
              <label>各行の枚数</label>
              <input
                type="number"
                min="1"
                max="100"
                value={count}
                onChange={(e) => onChangeCount(e.target.value)}
              />
            </div>
          </div>
          <p className="hint">
            上から順に、画像1枚が複数プロンプトテンプレートの1行になります。行をドラッグするか「↑」「↓」で並べ替えられます。表示しているプロンプトは、末尾に自動追加されたQuality
            Tagsを取り除いた書き出し時の内容です。
          </p>
          {draft.skipped.length > 0 && (
            <p className="hint image-order-skipped">
              読み取れなかったため一覧に含めていない画像: {draft.skipped.join(' / ')}
            </p>
          )}

          <div className="image-order-toolbar">
            <span>{`${draft.entries.length}枚`}</span>
            <button
              type="button"
              className="secondary"
              onClick={onSortByFileName}
              disabled={draft.entries.length < 2}
            >
              ファイル名順に戻す
            </button>
          </div>
          {draft.entries.length ? (
            <ImageOrderList entries={draft.entries} onMove={onMove} onRemove={onRemove} />
          ) : (
            <p className="hint">一覧に画像がありません。下の「画像を追加」から追加してください。</p>
          )}

          <label>画像を追加（PNGを複数選択可、一覧の末尾に追加します）</label>
          <input
            type="file"
            accept="image/png"
            multiple
            onChange={(e) => handleMultipleFiles(e, onAddFiles)}
          />

          <ModalButtons
            onCancel={onCancel}
            onConfirm={onExport}
            confirmLabel="txtを書き出す"
            confirmDisabled={!draft.entries.length}
          />
        </>
      )}
    </ModalOverlay>
  );
}
