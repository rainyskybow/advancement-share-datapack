/**
 * 破壊的操作（初期化・上書き読込・タブ削除・外部パック削除）の前に確認を行うネイティブ <dialog> モーダル。
 * showModal()・<form method="dialog">・closedby="any"（未対応ブラウザ向けポインタ座標フォールバック付き）を採用し、
 * フォーカス閉じ込め・背景inert化・Escキー終了・呼び出し元へのフォーカス復帰をブラウザ標準挙動に委譲します。
 */

import { useEffect, useId, useRef } from 'react';
import { CloseIcon } from './Icons.js';

export interface ConfirmDialogRequest {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
}

interface ConfirmDialogProps {
  request: ConfirmDialogRequest | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * ポインタ座標がダイアログ本体の矩形外にあるかを判定します（padding や子要素間の隙間クリック誤爆を防止）。
 */
function isPointerOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

export function ConfirmDialog({ request, onConfirm, onCancel }: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const onConfirmRef = useRef(onConfirm);
  const onCancelRef = useRef(onCancel);
  const titleId = useId();
  const descId = useId();

  onConfirmRef.current = onConfirm;
  onCancelRef.current = onCancel;

  // 開閉状態の同期（showModal() 後に安全なキャンセル操作へ初期フォーカスを移動）
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (request) {
      if (!dialog.open) {
        dialog.returnValue = '';
        dialog.showModal();
        cancelBtnRef.current?.focus();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [request]);

  // close イベントから選択結果を取得して直後に returnValue をリセット
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const result = dialog.returnValue;
      dialog.returnValue = '';
      if (result === 'confirm') {
        onConfirmRef.current();
      } else {
        onCancelRef.current();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, []);

  // closedby="any" 非対応ブラウザ（Safari 等）向けのライトディスミスフォールバック
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;

    const handlePointerDown = (event: PointerEvent) => {
      if (!dialog.open) return;
      pressedOutside = isPointerOutsideDialog(event, dialog);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!dialog.open) return;
      if (pressedOutside && isPointerOutsideDialog(event, dialog)) {
        dialog.close('cancel');
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const closedByProps = { closedby: 'any' } as Record<string, string>;
  const isDanger = (request?.tone ?? 'danger') === 'danger';

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={request ? titleId : undefined}
      aria-describedby={request ? descId : undefined}
      {...closedByProps}
    >
      {request ? (
        <form method="dialog" className="confirm-dialog-form">
          <div className="confirm-dialog-header">
            <h1 id={titleId} className="confirm-dialog-title">
              {request.title}
            </h1>
            <button
              type="submit"
              value="cancel"
              className="btn btn-sm btn-ghost btn-icon"
              aria-label="確認ダイアログを閉じる"
            >
              <CloseIcon />
            </button>
          </div>
          <p id={descId} className="confirm-dialog-message">
            {request.message}
          </p>
          <div className="confirm-dialog-actions">
            <button ref={cancelBtnRef} type="submit" value="cancel" className="btn">
              {request.cancelLabel ?? 'キャンセル'}
            </button>
            <button
              type="submit"
              value="confirm"
              className={`btn ${isDanger ? 'btn-danger' : 'btn-primary'}`}
            >
              {request.confirmLabel}
            </button>
          </div>
        </form>
      ) : null}
    </dialog>
  );
}
