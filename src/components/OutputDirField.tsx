interface OutputDirFieldProps {
  label: string;
  value: string;
  // 未設定（空文字列）のときに欄へ表示する、実際の保存先の説明。
  emptyText: string;
  resetLabel: string;
  onChoose: () => void;
  onReset: () => void;
}

// 「設定」タブの保存先フォルダ1件分の欄（通常の生成用・複数プロンプト連続生成用で共用）。
export default function OutputDirField({
  label,
  value,
  emptyText,
  resetLabel,
  onChoose,
  onReset,
}: OutputDirFieldProps) {
  return (
    <>
      <label>{label}</label>
      <div className="output-dir-row">
        <input type="text" readOnly value={value || emptyText} />
        <button type="button" onClick={onChoose}>
          参照...
        </button>
        {value && (
          <button type="button" onClick={onReset}>
            {resetLabel}
          </button>
        )}
      </div>
    </>
  );
}
