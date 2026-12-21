/**
 * クリップボードコピーとボタン近傍の状態フィードバックを統合した共通コピーボタン。
 * onResult 指定時は親の共通ライブリージョンへ読み上げを委譲して近傍チップは視覚表示のみとし、
 * onResult 未指定時（または announceLocally=true）のみ role="status" で読み上げます。
 * VoiceOver 向け連続同一メッセージ対策と非HTTPS環境向けのフォールバック（フォーカス復帰付き）を備えます。
 */

import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon } from './Icons.js';

interface CopyButtonProps {
  /** コピー対象の文字列（またはクリック時に遅延生成する関数） */
  text: string | (() => string);
  /** ボタンに表示するラベル */
  label: string;
  /** スクリーンリーダー向けに同名ボタンを識別するための補足対象名（省略可） */
  targetName?: string;
  /** 追加のボタンクラス名 */
  className?: string;
  /** コピー結果の親コールバック（任意・指定時は親の共通ライブリージョンへ読み上げを委譲） */
  onResult?: (ok: boolean) => void;
  /** ボタン近傍のツールチップをライブリージョンとして読み上げるか（既定: onResult 未指定時のみ true） */
  announceLocally?: boolean;
}

// VoiceOver は同一ライブリージョンへ前回と全く同じ文字列が書き込まれると再読み上げを省略するため追跡する
let lastAnnouncement = '';

/**
 * navigator.clipboard が利用不可または拒否された環境向けの最終フォールバックコピー。
 */
function legacyCopy(text: string): boolean {
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.className = 'copy-fallback-field';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

export function CopyButton({
  text,
  label,
  targetName,
  className = 'btn btn-sm',
  onResult,
  announceLocally = !onResult,
}: CopyButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [liveMessage, setLiveMessage] = useState('');
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  function announce(ok: boolean) {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);

    let msg = ok ? 'コピーしました' : 'コピー失敗';
    if (msg === lastAnnouncement) {
      msg += '\u00A0';
    }
    lastAnnouncement = msg;

    setStatus(ok ? 'copied' : 'failed');
    setLiveMessage('');
    rafRef.current = window.requestAnimationFrame(() => {
      setLiveMessage(msg);
    });

    timerRef.current = window.setTimeout(() => {
      setStatus('idle');
      setLiveMessage('');
    }, 2000);
  }

  async function handleCopy() {
    const resolved = typeof text === 'function' ? text() : text;
    if (!resolved) return;

    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(resolved);
        ok = true;
      } else {
        ok = legacyCopy(resolved);
      }
    } catch {
      ok = legacyCopy(resolved);
    }

    announce(ok);
    onResult?.(ok);
  }

  const stateAttrs =
    status === 'copied'
      ? { 'data-copied': '' }
      : status === 'failed'
        ? { 'data-failed': '' }
        : {};

  return (
    <span className="copy-control">
      <button
        type="button"
        className={`${className} copy-button`}
        onClick={() => void handleCopy()}
        {...stateAttrs}
      >
        {status === 'copied' ? <CheckIcon /> : <CopyIcon />}
        <span>{label}</span>
        {targetName ? <span className="visually-hidden">（{targetName}）</span> : null}
      </button>
      <span
        className={`copy-tip${status !== 'idle' ? ' visible' : ''}${status === 'failed' ? ' failed' : ''}`}
        role={announceLocally ? 'status' : undefined}
        aria-hidden={announceLocally ? undefined : true}
      >
        {liveMessage}
      </span>
    </span>
  );
}
