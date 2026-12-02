import TemplateChipList from '../TemplateChipList';
import type { QueueTemplate } from '../../types/domain';
import { handleMultipleFiles } from '../../utils/fileInput';

interface QueueTemplatePanelProps {
  queueTemplates: QueueTemplate[];
  queueRunning: boolean;
  onSaveAsQueueTemplate: () => void;
  onApplyQueueTemplate: (template: QueueTemplate) => void;
  onEditQueueTemplate: (template: QueueTemplate) => void;
  onDeleteQueueTemplate: (id: string) => void;
  onExportQueueTemplate: (template: QueueTemplate) => void;
  onImportQueueTemplateFiles: (files: File[]) => void;
  // 「画像からtxtを作成」でPNGを選んだとき（並び順指定ダイアログを開く）。
  onOpenImageTemplateDialog: (files: File[]) => void;
}

// 「複数プロンプト連続生成」セクション内の複数プロンプトテンプレート欄
// （現在の内容の保存・txtインポート・画像からのtxt作成・一覧）。
export default function QueueTemplatePanel({
  queueTemplates,
  queueRunning,
  onSaveAsQueueTemplate,
  onApplyQueueTemplate,
  onEditQueueTemplate,
  onDeleteQueueTemplate,
  onExportQueueTemplate,
  onImportQueueTemplateFiles,
  onOpenImageTemplateDialog,
}: QueueTemplatePanelProps) {
  return (
    <>
      <label>複数プロンプトテンプレート</label>
      <button
        type="button"
        className="secondary"
        onClick={onSaveAsQueueTemplate}
        disabled={queueRunning}
      >
        現在の内容をテンプレートとして保存
      </button>

      <label>txtファイルからインポート（同名のテンプレートは上書きされます）</label>
      <input
        type="file"
        accept=".txt,text/plain"
        multiple
        onChange={(e) => handleMultipleFiles(e, onImportQueueTemplateFiles)}
      />

      <label>画像からtxtを作成（PNGを複数選択）</label>
      <input
        type="file"
        accept="image/png"
        multiple
        onChange={(e) => handleMultipleFiles(e, onOpenImageTemplateDialog)}
      />
      <p className="hint">
        NovelAIで生成したPNGを選ぶと、画像の順番を指定するダイアログが開きます（初期状態はファイル名順）。並べ替えた順に画像1枚を1行として、プロンプト・ネガティブプロンプト・キャラクタープロンプトを並べた複数プロンプトテンプレートのtxtを書き出します。末尾に自動追加されたQuality
        Tagsは取り除きます。書き出したtxtは上の「txtファイルからインポート」で読み込めます。
      </p>

      <TemplateChipList
        listId="queueTemplateList"
        templates={queueTemplates}
        applyDisabled={queueRunning}
        onApply={onApplyQueueTemplate}
        onEdit={onEditQueueTemplate}
        onExport={onExportQueueTemplate}
        onDelete={onDeleteQueueTemplate}
      />
    </>
  );
}
