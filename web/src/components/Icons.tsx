/**
 * 統一ラインアイコンセット（16px / stroke-width 1.5 / currentColor）および
 * Minecraft 進捗フレームの幾何学シルエット（Signature）とフラット単色ブランドマーク。
 * すべての装飾アイコンは aria-hidden="true" を付与し、テキスト役割色へ追従します。
 */

import type { ReactNode, SVGProps } from 'react';

type IconProps = Omit<SVGProps<SVGSVGElement>, 'aria-hidden' | 'role' | 'children'>;

function LineIcon({ children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** 進捗ツリーの直角ブランチ接続を象ったフラット単色ブランドマーク */
export function BrandMarkIcon(props: IconProps) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="square"
      strokeLinejoin="miter"
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3" y="9" width="6" height="6" rx="1" />
      <path d="M9 12h4V6.5h2" />
      <path d="M13 12v5.5h2" />
      <rect x="15" y="4" width="5" height="5" rx="2.5" />
      <rect x="15" y="15" width="5" height="5" rx="1" />
    </svg>
  );
}

/** Minecraft 進捗フレーム造形: ルート（二重額縁） */
export function FrameRootIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
      <rect x="7.5" y="7.5" width="9" height="9" rx="1" />
    </LineIcon>
  );
}

/** Minecraft 進捗フレーム造形: タスク（四角枠） */
export function FrameTaskIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
    </LineIcon>
  );
}

/** Minecraft 進捗フレーム造形: 目標（角丸枠） */
export function FrameGoalIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="4" y="4" width="16" height="16" rx="7" />
    </LineIcon>
  );
}

/** Minecraft 進捗フレーム造形: 挑戦（八角切り欠き枠） */
export function FrameChallengeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <polygon points="12 2.5 15 5 19 5 19 9 21.5 12 19 15 19 19 15 19 12 21.5 9 19 5 19 5 15 2.5 12 5 9 5 5 9 5" />
    </LineIcon>
  );
}

export function TreeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="9" width="5" height="6" rx="1" />
      <path d="M8 12h4V6h4" />
      <path d="M12 12v6h4" />
      <rect x="16" y="4" width="5" height="4" rx="1" />
      <rect x="16" y="16" width="5" height="4" rx="1" />
    </LineIcon>
  );
}

export function SlidersIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <line x1="4" y1="6" x2="7" y2="6" />
      <line x1="11" y1="6" x2="20" y2="6" />
      <circle cx="9" cy="6" r="2" />
      <line x1="4" y1="12" x2="13" y2="12" />
      <line x1="17" y1="12" x2="20" y2="12" />
      <circle cx="15" cy="12" r="2" />
      <line x1="4" y1="18" x2="8" y2="18" />
      <line x1="12" y1="18" x2="20" y2="18" />
      <circle cx="10" cy="18" r="2" />
    </LineIcon>
  );
}

export function ArchiveIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="4" width="18" height="4" rx="1" />
      <path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8" />
      <line x1="10" y1="13" x2="14" y2="13" />
    </LineIcon>
  );
}

export function FileCodeIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <polyline points="14 3 14 8 19 8" />
      <polyline points="10 13 8 15 10 17" />
      <polyline points="14 13 16 15 14 17" />
    </LineIcon>
  );
}

export function BookOpenIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v17H4.5A2.5 2.5 0 0 0 2 22z" />
      <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H12v17h7.5A2.5 2.5 0 0 1 22 22z" />
    </LineIcon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </LineIcon>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 4v11" />
      <polyline points="7 11 12 16 17 11" />
      <path d="M4 19h16" />
    </LineIcon>
  );
}

export function UploadIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 16V5" />
      <polyline points="7 9 12 4 17 9" />
      <path d="M4 19h16" />
    </LineIcon>
  );
}

export function SaveIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4z" />
      <path d="M8 4v5h7V4" />
      <rect x="8" y="13" width="8" height="7" />
    </LineIcon>
  );
}

export function RotateCcwIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <polyline points="4 4 4 9 9 9" />
      <path d="M5.5 14a7 7 0 1 0 1.4-6.4L4 9" />
    </LineIcon>
  );
}

export function FileTextIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <polyline points="14 3 14 8 19 8" />
      <line x1="9" y1="13" x2="15" y2="13" />
      <line x1="9" y1="17" x2="13" y2="17" />
    </LineIcon>
  );
}

export function LayoutAlignIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="3" y="4" width="6" height="6" rx="1" />
      <rect x="15" y="4" width="6" height="6" rx="1" />
      <rect x="15" y="14" width="6" height="6" rx="1" />
      <path d="M9 7h6" />
      <path d="M12 7v10h3" />
    </LineIcon>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </LineIcon>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <polyline points="5 12 10 17 19 7" />
    </LineIcon>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <polyline points="4 6 20 6" />
      <path d="M9 6V4h6v2" />
      <path d="M6 6l1 14h10l1-14" />
    </LineIcon>
  );
}

export function ZoomInIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16" y2="16" />
      <line x1="11" y1="8" x2="11" y2="14" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </LineIcon>
  );
}

export function ZoomOutIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16" y2="16" />
      <line x1="8" y1="11" x2="14" y2="11" />
    </LineIcon>
  );
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="11 6 5 12 11 18" />
    </LineIcon>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="13 6 19 12 13 18" />
    </LineIcon>
  );
}

export function ArrowUpIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <line x1="12" y1="19" x2="12" y2="5" />
      <polyline points="6 11 12 5 18 11" />
    </LineIcon>
  );
}

export function ArrowDownIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <polyline points="6 13 12 19 18 13" />
    </LineIcon>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16" y2="16" />
    </LineIcon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <LineIcon {...props}>
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="18" y1="6" x2="6" y2="18" />
    </LineIcon>
  );
}
