import type { ReactNode } from 'react';

interface ModalOverlayProps {
  open: boolean;
  children: ReactNode;
  // ダイアログ本体（.modal）に追加するクラス。既定幅（420px）では狭いダイアログの
  // 幅を変える場合などに使う。
  className?: string;
}

export default function ModalOverlay({ open, children, className }: ModalOverlayProps) {
  if (!open) return null;
  return (
    <div className="modal-overlay open">
      <div className={className ? `modal ${className}` : 'modal'}>{children}</div>
    </div>
  );
}
