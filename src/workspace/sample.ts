import { accentAt, defaultPreferences, type Board, type Workspace } from './model.ts'

function board(name: string, icon: string, accent: number, column: number, sites: [string, string][]): Board {
  const id = 'sample-' + icon
  return {
    id,
    name,
    icon,
    color: accentAt(accent),
    column,
    links: sites.map(([title, site], i) => ({
      id: id + '-' + i,
      title,
      url: new URL('https://' + site).href,
    })),
  }
}

export const sample: Workspace = {
  activePageId: 'home',
  preferences: defaultPreferences,
  pages: [
    {
      id: 'home',
      name: 'Home',
      icon: 'home',
      boards: [
        board('Everyday', 'star', 0, 0, [
          ['Gmail', 'mail.google.com'],
          ['Google Calendar', 'calendar.google.com'],
          ['Google Drive', 'drive.google.com'],
          ['Notion', 'notion.so'],
        ]),
        board('Design', 'palette', 1, 1, [
          ['Figma', 'figma.com'],
          ['Dribbble', 'dribbble.com'],
          ['Pinterest', 'pinterest.com'],
          ['Framer', 'framer.com'],
        ]),
        board('Development', 'code', 2, 2, [
          ['GitHub', 'github.com'],
          ['Vercel', 'vercel.com'],
          ['Supabase', 'supabase.com'],
          ['Tailwind CSS', 'tailwindcss.com'],
        ]),
        board('AI Tools', 'sparkles', 3, 0, [
          ['ChatGPT', 'chatgpt.com'],
          ['Claude', 'claude.ai'],
          ['Perplexity', 'perplexity.ai'],
          ['Gemini', 'gemini.google.com'],
        ]),
        board('Entertainment', 'play', 5, 1, [
          ['YouTube', 'youtube.com'],
          ['Spotify', 'open.spotify.com'],
          ['Netflix', 'netflix.com'],
          ['Twitch', 'twitch.tv'],
        ]),
        board('Reading', 'book', 4, 2, [
          ['Medium', 'medium.com'],
          ['Reddit', 'reddit.com'],
          ['Product Hunt', 'producthunt.com'],
        ]),
      ],
    },
    {
      id: 'work',
      name: 'Work',
      icon: 'briefcase',
      boards: [
        board('Team', 'users', 2, 0, [
          ['Slack', 'slack.com'],
          ['Google Meet', 'meet.google.com'],
          ['Linear', 'linear.app'],
        ]),
        board('Projects', 'briefcase', 0, 1, [
          ['Notion', 'notion.so'],
          ['GitHub', 'github.com'],
        ]),
      ],
    },
    {
      id: 'personal',
      name: 'Personal',
      icon: 'user',
      boards: [
        board('Travel', 'plane', 3, 0, [
          ['Google Maps', 'maps.google.com'],
          ['Google Photos', 'photos.google.com'],
        ]),
        board('Inspiration', 'heart', 1, 1, [
          ['Figma Community', 'figma.com/community'],
          ['Dribbble', 'dribbble.com'],
          ['Mobbin', 'mobbin.com'],
        ]),
      ],
    },
  ],
}

export function blankWorkspace(): Workspace {
  return {
    activePageId: 'home',
    preferences: { ...defaultPreferences },
    pages: [{ id: 'home', name: 'Home', icon: 'home', boards: [] }],
  }
}

export function isStarterSample(workspace: Workspace): boolean {
  if (workspace.pages.length !== sample.pages.length) return false
  for (let p = 0; p < sample.pages.length; p++) {
    const a = workspace.pages[p]
    const b = sample.pages[p]
    if (!a || !b || a.id !== b.id || a.name !== b.name || a.boards.length !== b.boards.length) return false
    for (let i = 0; i < b.boards.length; i++) {
      const ba = a.boards[i]
      const bb = b.boards[i]
      if (!ba || !bb || ba.id !== bb.id || ba.links.length !== bb.links.length) return false
      for (let j = 0; j < bb.links.length; j++) {
        if (ba.links[j]?.url !== bb.links[j]?.url) return false
      }
    }
  }
  return true
}
