export function timeGreeting(date: Date, name?: string): { headline: string; note: string } {
  const hour = date.getHours()
  const trimmed = name?.trim() ?? ''
  const suffix = trimmed ? `, ${trimmed}` : ''

  if (hour >= 5 && hour <= 11) {
    return {
      headline: `Good morning${suffix}`,
      note: 'Fresh start — everything stays saved locally.',
    }
  }
  if (hour >= 12 && hour <= 17) {
    return {
      headline: `Good afternoon${suffix}`,
      note: 'Stay in flow — your workspace is right here.',
    }
  }
  if (hour >= 18 && hour <= 21) {
    return {
      headline: `Good evening${suffix}`,
      note: 'Winding down — everything stays saved locally.',
    }
  }
  return {
    headline: `Late night${suffix}`,
    note: 'Quiet session — saved locally in your browser.',
  }
}
