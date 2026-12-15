import ModalOverlay from './ModalOverlay';
import TemplateVariableDialog from './TemplateVariableDialog';
import {
  extractQueueTemplateVariables,
  substituteQueueTemplateRows,
} from '../../utils/templateVariables';
import { queueFolderNameFromTemplate } from '../../utils/queueFolderName';
import type { QueueTemplateApplyState, QueueTemplateRow } from '../../types/domain';
import type { FavoriteOptionGroup } from '../../utils/favorites';

interface QueueTemplateApplyModalProps {
  applyState: QueueTemplateApplyState | null;
  favoriteOptionGroups: FavoriteOptionGroup[];
  onCancel: () => void;
  // folderNameは変数の値から組み立てた保存先フォルダ名。
  onConfirm: (rows: QueueTemplateRow[], folderName: string) => void;
}

export default function QueueTemplateApplyModal({
  applyState,
  favoriteOptionGroups,
  onCancel,
  onConfirm,
}: QueueTemplateApplyModalProps) {
  const variables = extractQueueTemplateVariables(applyState?.template.rows || []);

  return (
    <ModalOverlay open={!!applyState}>
      {applyState && (
        <TemplateVariableDialog
          key={applyState.template.id}
          fieldsId="queueTemplateApplyFields"
          favoriteOptionGroups={favoriteOptionGroups}
          variables={variables}
          onCancel={onCancel}
          onConfirm={(values) =>
            onConfirm(
              substituteQueueTemplateRows(applyState.template.rows, values),
              queueFolderNameFromTemplate(applyState.template.name, variables, values)
            )
          }
        />
      )}
    </ModalOverlay>
  );
}
