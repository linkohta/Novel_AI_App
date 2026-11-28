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
  imageTemplateName: string;
  setImageTemplateName: (value: string) => void;
  imageTemplateCount: string;
  setImageTemplateCount: (value: string) => void;
  onExportQueueTemplateFromImages: (files: File[]) => void;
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
  imageTemplateName,
  setImageTemplateName,
  imageTemplateCount,
  setImageTemplateCount,
  onExportQueueTemplateFromImages,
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

      <div className="row">
        <div>
          <label>テンプレート名（任意）</label>
          <input
            type="text"
            placeholder="画像から作成_日時"
            value={imageTemplateName}
            onChange={(e) => setImageTemplateName(e.target.value)}
          />
        </div>
        <div>
          <label>各行の枚数</label>
          <input
            type="number"
            min="1"
            max="100"
            value={imageTemplateCount}
            onChange={(e) => setImageTemplateCount(e.target.value)}
          />
        </div>
      </div>
      <label>画像からtxtを作成（PNGを複数選択）</label>
      <input
        type="file"
        accept="image/png"
        multiple
        onChange={(e) => handleMultipleFiles(e, onExportQueueTemplateFromImages)}
      />
      <p className="hint">
        NovelAIで生成したPNGを選ぶと、画像1枚を1行として（ファイル名順）プロンプト・ネガティブプロンプト・キャラクタープロンプトを並べた複数プロンプトテンプレートのtxtを書き出します。末尾に自動追加されたQuality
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
