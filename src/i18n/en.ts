export const en = {
  // Header & navigation
  newPage: 'New page',
  privacyBlur: 'Privacy blur',
  enablePrivacy: 'Enable privacy blur',
  disablePrivacy: 'Disable privacy blur',
  shareCard: 'Share card',
  settings: 'Settings',
  addLink: 'Add link',
  githubRepo: 'Vesper on GitHub (opens in a new tab)',

  // Search & boards
  searchPlaceholder: 'Search bookmarks...',
  searchAria: 'Search bookmarks on this page',
  clearSearch: 'Clear search',
  myBoards: 'My boards',
  newBoard: 'New board',
  gridView: 'Grid view',
  listView: 'List view',
  noBoardsYet: 'No boards yet',
  noMatches: 'No matching bookmarks',
  addBoard: 'Add board',
  addFirstBoard: 'Create a board to start organizing links on this page.',
  clearFilter: 'Clear filter',
  links: 'links',
  link: 'link',
  boards: 'boards',
  board: 'board',

  // Greetings
  goodMorning: 'Good morning',
  goodAfternoon: 'Good afternoon',
  goodEvening: 'Good evening',
  lateNight: 'Late night',
  greetingMorningNote: 'Everything is saved locally.',
  greetingAfternoonNote: 'Your links are right where you left them.',
  greetingEveningNote: 'Saved locally in your browser.',
  greetingNightNote: 'Saved locally in your browser.',

  // Notifications
  undo: 'Undo',
  dismiss: 'Dismiss',
  backupReminder: 'Time for a local backup',
  exportNow: 'Export now',
  chromeSyncReminder: 'Time to sync Chrome bookmarks',
  syncNow: 'Sync now',
  firstTimeHere: 'First time here?',
  quickGuide: 'Quick guide',

  // Settings tabs
  tabAll: 'All',
  tabAppearance: 'Appearance',
  tabLayout: 'Layout',
  tabHeader: 'Header',
  tabBehavior: 'Behavior',
  tabSync: 'Backup & Sync',
  tabTools: 'Tools',
  searchSettings: 'Search settings...',

  // Key settings labels
  languageLabel: 'Language',
  languageAuto: 'Auto (Browser)',
  superDark: 'Super Dark',
  superDarkDesc: 'Pure black theme with no wallpaper or blur.',
  onlineLogos: 'Online site logos',
  onlineLogosDesc: 'Load favicons for unvisited sites automatically. Turn off for strict offline mode.',
  density: 'Density',
  highContrast: 'High contrast',
  highContrastDesc: 'Brighter text and clearer borders.',
  monoFont: 'Monospace font',
  monoFontDesc: 'Use a monospace font across boards and links.',
  showDomains: 'Show domains',
  showCounts: 'Show link counts',
  showGreeting: 'Time-of-day greeting',
  backupAndRestore: 'Backup and restore',
  syncLinkQr: 'Phone & PC Sync (Link / QR)',
  syncLinkQrDesc: 'Transfer bookmarks between phone and PC with a private compressed link or QR code. No account or server.',
  openSyncQr: 'Sync Link / QR',
  resetAllSettings: 'Reset all settings',

  // Dialog titles
  commandPalette: 'Command palette',
  editBoard: 'Edit board',
  editLink: 'Edit link',
  welcomeTitle: 'Welcome to Vesper',
  syncDevicesTitle: 'Sync between devices',
} as const

export type MessageKey = keyof typeof en
export type Messages = Record<MessageKey, string>
