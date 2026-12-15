export function timeGreeting(date: Date, name?: string): { headline: string; note: string } {
  const hour = date.getHours()
  const trimmed = name?.trim() ?? ''
  const suffix = trimmed ? `, ${trimmed}` : ''

  if (hour >= 5 && hour <= 11) {
    return {
      headline: `Good morning${suffix}`,
      note: 'Everything is saved locally.',
    }
  }
  if (hour >= 12 && hour <= 17) {
    return {
      headline: `Good afternoon${suffix}`,
      note: 'Your links are right where you left them.',
    }
  }
  if (hour >= 18 && hour <= 21) {
    return {
      headline: `Good evening${suffix}`,
      note: 'Saved locally in your browser.',
    }
  }
  return {
    headline: `Late night${suffix}`,
    note: 'Saved locally in your browser.',
  }
}
