/**
 * ゲーム内 Dialog GUI およびチャット通知用の多言語テキスト定義（日本語 / 英語）。
 * すべての文字列は単一行かつ絵文字なしで定義し、マクロ展開破綻を防ぎます。
 */

import type { AdvancementFrame, GuiLanguage } from '../schema/types.js';

export interface DatapackMessages {
  launcherExternalTitle: string;
  launcherBodyLine1: string;
  launcherBodyLine2Prefix: string;
  launcherOpenHubLabel: string;
  launcherOpenHubTooltip: string;
  hubTitleSuffix: string;
  hubHint: string;
  hubSyncOn: string;
  hubSyncOff: string;
  hubRefreshLabel: string;
  hubRefreshTooltip: string;
  closeLabel: string;
  backToHubLabel: string;
  backToHubTooltip: string;
  backToListLabel: string;
  backToListTooltip: string;
  filterAll: string;
  filterAchieved: string;
  filterUnachieved: string;
  prevPageLabel: string;
  nextPageLabel: string;
  emptyPageMessage: string;
  statusAchieved: string;
  statusUnachieved: string;
  labelCategory: string;
  labelFrame: string;
  labelFirstClear: string;
  labelFirstDay: string;
  labelDaySuffix: string;
  labelAchievers: string;
  labelAchieverCountUnit: string;
  labelOrderPrefix: string;
  labelOrderSuffix: string;
  unachievedDescriptionNote: string;
  unknownPlayer: string;
  firstClearChatPrefix: string;
  firstClearChatBody: string;
  adminMenuTitle: string;
  adminToggleSyncLabel: string;
  adminToggleNotifyLabel: string;
  adminRescanLabel: string;
  adminFeedbackOffLabel: string;
  adminFeedbackOnLabel: string;
  adminResetLabel: string;
  adminResetConfirmTitle: string;
  adminResetConfirmBody: string;
  adminResetConfirmYes: string;
  adminResetConfirmNo: string;
  adminSyncToggledOn: string;
  adminSyncToggledOff: string;
  adminNotifyToggledOn: string;
  adminNotifyToggledOff: string;
  adminRescanDone: string;
  adminResetDone: string;
  adminFeedbackOffDone: string;
  adminFeedbackOnDone: string;
  frames: Record<AdvancementFrame, string>;
}

const JA_JP: DatapackMessages = {
  launcherExternalTitle: 'サーバー進捗一覧',
  launcherBodyLine1: 'サーバー全体で達成した進捗と初回達成者・達成者一覧を確認できます。',
  launcherBodyLine2Prefix: 'チャットコマンドからも開けます: ',
  launcherOpenHubLabel: 'サーバー進捗ハブを開く',
  launcherOpenHubTooltip: '全体の達成率と各カテゴリ一覧へ移動します',
  hubTitleSuffix: ' - サーバー共有進捗',
  hubHint: '一覧ボタンにカーソルを合わせると初回達成者を確認でき、クリックで詳細を開きます。',
  hubSyncOn: 'ON (全員のLキー進捗へ自動付与)',
  hubSyncOff: 'OFF (個人Lキー進捗は独立)',
  hubRefreshLabel: '最新状態に更新',
  hubRefreshTooltip: 'サーバーの最新達成状況を再読み込みします',
  closeLabel: '閉じる',
  backToHubLabel: 'トップ画面へ戻る',
  backToHubTooltip: 'サーバー進捗ハブへ戻ります',
  backToListLabel: '一覧へ戻る',
  backToListTooltip: '直前のカテゴリ進捗一覧へ戻ります',
  filterAll: 'すべて',
  filterAchieved: '達成済み',
  filterUnachieved: '未達成',
  prevPageLabel: '<< 前のページ',
  nextPageLabel: '次のページ >>',
  emptyPageMessage: '現在のフィルタ条件に一致する進捗はありません。',
  statusAchieved: '達成済み',
  statusUnachieved: '未達成',
  labelCategory: 'カテゴリ',
  labelFrame: '種別',
  labelFirstClear: '初回達成者',
  labelFirstDay: '初回達成日',
  labelDaySuffix: '日目',
  labelAchievers: '達成者一覧',
  labelAchieverCountUnit: '名',
  labelOrderPrefix: 'サーバー通算 #',
  labelOrderSuffix: ' 番目に達成',
  unachievedDescriptionNote: 'この進捗はまだサーバーの誰も達成していません。',
  unknownPlayer: '不明',
  firstClearChatPrefix: '[サーバー進捗] ',
  firstClearChatBody: ' が進捗を初達成しました: ',
  adminMenuTitle: 'サーバー進捗 - 管理者設定 (OP専用)',
  adminToggleSyncLabel: 'Lキー進捗の全員自動付与を切替',
  adminToggleNotifyLabel: '初回達成チャット通知を切替',
  adminRescanLabel: 'オンライン全員の既達成進捗を一括再スキャン',
  adminFeedbackOffLabel: 'コマンドフィードバックを OFF',
  adminFeedbackOnLabel: 'コマンドフィードバックを ON',
  adminResetLabel: 'サーバー進捗記録を初期化する...',
  adminResetConfirmTitle: 'サーバー進捗データの初期化確認',
  adminResetConfirmBody: 'サーバーに記録された全進捗の達成履歴・初回達成者・達成者一覧を初期化します。この操作は元に戻せません。',
  adminResetConfirmYes: '初期化を実行する',
  adminResetConfirmNo: 'キャンセル',
  adminSyncToggledOn: '[管理] Lキー進捗の全員自動付与を ON にしました。全プレイヤーへ同期します。',
  adminSyncToggledOff: '[管理] Lキー進捗の全員自動付与を OFF にしました（GUI共有のみ維持）。',
  adminNotifyToggledOn: '[管理] 初回達成チャット通知を ON にしました。',
  adminNotifyToggledOff: '[管理] 初回達成チャット通知を OFF にしました。',
  adminRescanDone: '[管理] オンライン中の全プレイヤーから既達成進捗を一括スキャンしました。',
  adminResetDone: '[管理] サーバー進捗記録をすべて初期化しました。',
  adminFeedbackOffDone: '[管理] コマンドフィードバックを OFF にしました（他コマンドの出力にも影響します）。',
  adminFeedbackOnDone: '[管理] コマンドフィードバックを ON に戻しました。',
  frames: {
    task: 'タスク',
    goal: '目標',
    challenge: '挑戦',
  },
};

const EN_US: DatapackMessages = {
  launcherExternalTitle: 'Server Advancements',
  launcherBodyLine1: 'View all server-wide completed advancements, first clear players, and achiever lists.',
  launcherBodyLine2Prefix: 'You can also open via command: ',
  launcherOpenHubLabel: 'Open Server Advancements Hub',
  launcherOpenHubTooltip: 'View overall completion rate and browse categories',
  hubTitleSuffix: ' - Server Advancements',
  hubHint: 'Hover over an item to preview first clear info, or click to view full details.',
  hubSyncOn: 'ON (Auto-grant to all players)',
  hubSyncOff: 'OFF (Personal L-key progress)',
  hubRefreshLabel: 'Refresh',
  hubRefreshTooltip: 'Reload latest server advancement status',
  closeLabel: 'Close',
  backToHubLabel: 'Back to Hub',
  backToHubTooltip: 'Return to Server Advancements Hub',
  backToListLabel: 'Back to List',
  backToListTooltip: 'Return to the previous category page',
  filterAll: 'All',
  filterAchieved: 'Achieved',
  filterUnachieved: 'Unachieved',
  prevPageLabel: '<< Prev Page',
  nextPageLabel: 'Next Page >>',
  emptyPageMessage: 'No advancements match the current filter.',
  statusAchieved: 'Achieved',
  statusUnachieved: 'Unachieved',
  labelCategory: 'Category',
  labelFrame: 'Frame',
  labelFirstClear: 'First Clear',
  labelFirstDay: 'First Day',
  labelDaySuffix: 'd',
  labelAchievers: 'Achievers',
  labelAchieverCountUnit: ' player(s)',
  labelOrderPrefix: 'Server Clear #',
  labelOrderSuffix: '',
  unachievedDescriptionNote: 'No one on the server has completed this advancement yet.',
  unknownPlayer: 'Unknown',
  firstClearChatPrefix: '[Server Advancements] ',
  firstClearChatBody: ' achieved for the first time: ',
  adminMenuTitle: 'Server Advancements - Admin Menu (OP Only)',
  adminToggleSyncLabel: 'Toggle Auto-Sync to All Players',
  adminToggleNotifyLabel: 'Toggle First Clear Chat Notice',
  adminRescanLabel: 'Rescan Online Players Advancements',
  adminFeedbackOffLabel: 'Set Command Feedback OFF',
  adminFeedbackOnLabel: 'Set Command Feedback ON',
  adminResetLabel: 'Reset Server Advancement Records...',
  adminResetConfirmTitle: 'Confirm Reset Server Records',
  adminResetConfirmBody: 'This will erase all recorded server advancements, first clears, and achiever lists. This cannot be undone.',
  adminResetConfirmYes: 'Confirm Reset',
  adminResetConfirmNo: 'Cancel',
  adminSyncToggledOn: '[Admin] Auto-sync to all players enabled. Syncing players now.',
  adminSyncToggledOff: '[Admin] Auto-sync to all players disabled (GUI sharing remains active).',
  adminNotifyToggledOn: '[Admin] First clear chat notifications enabled.',
  adminNotifyToggledOff: '[Admin] First clear chat notifications disabled.',
  adminRescanDone: '[Admin] Rescanned advancements for all online players.',
  adminResetDone: '[Admin] All server advancement records have been reset.',
  adminFeedbackOffDone: '[Admin] Command feedback turned OFF.',
  adminFeedbackOnDone: '[Admin] Command feedback turned ON.',
  frames: {
    task: 'Task',
    goal: 'Goal',
    challenge: 'Challenge',
  },
};

export function getDatapackMessages(language: GuiLanguage): DatapackMessages {
  return language === 'en_us' ? EN_US : JA_JP;
}
