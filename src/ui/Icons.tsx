import type { KeyboardEvent } from 'react'
import {
  BookOpen,
  Bookmark,
  BriefcaseBusiness,
  Camera,
  Check,
  CirclePlay,
  CodeXml,
  Coffee,
  Compass,
  Flame,
  Folder,
  Gamepad2,
  Globe,
  GraduationCap,
  Heart,
  House,
  Layers,
  Music,
  Palette,
  Plane,
  Sparkles,
  Star,
  UserRound,
  Users,
  Zap,
} from 'lucide-react'
import { accents } from '../workspace/model'

const icons = new Map(
  Object.entries({
    home: House,
    briefcase: BriefcaseBusiness,
    user: UserRound,
    folder: Folder,
    star: Star,
    palette: Palette,
    code: CodeXml,
    sparkles: Sparkles,
    play: CirclePlay,
    book: BookOpen,
    users: Users,
    heart: Heart,
    plane: Plane,
    music: Music,
    games: Gamepad2,
    globe: Globe,
    bookmark: Bookmark,
    layers: Layers,
    coffee: Coffee,
    camera: Camera,
    zap: Zap,
    school: GraduationCap,
    explore: Compass,
    flame: Flame,
  }),
)
const iconNames = Array.from(icons.keys())

export function SymbolIcon({ name, size = 18 }: { name: string; size?: number }) {
  const Icon = icons.get(name) ?? Folder
  return <Icon size={size} aria-hidden />
}

interface ChoicePickerProps {
  kind: 'color' | 'icon'
  value: string
  onChange: (value: string) => void
}

export function ChoicePicker({ kind, value, onChange }: ChoicePickerProps) {
  const icon = kind === 'icon'
  const options: readonly string[] = icon ? iconNames : accents
  // An imported color or icon may not appear among the built-in choices.
  const tabStop = Math.max(0, options.indexOf(value))

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const step = icon ? 8 : 1
    const count = options.length
    const positions: Record<string, number> = {
      ArrowRight: tabStop + 1,
      ArrowLeft: tabStop - 1,
      ArrowDown: tabStop + step,
      ArrowUp: tabStop - step,
      Home: 0,
      End: count - 1,
    }
    const position = positions[event.key]
    if (typeof position !== 'number') return
    event.preventDefault()
    const next = (position + count) % count
    const choice = options[next]
    if (choice === undefined) return
    event.currentTarget.querySelectorAll('button')[next]?.focus()
    onChange(choice)
  }

  return (
    <fieldset>
      <legend className="mb-2">{icon ? 'Icon' : 'Board color'}</legend>
      <input type="hidden" value={value} name={kind} />
      <div className={icon ? 'grid grid-cols-8 gap-1' : 'flex justify-between'} onKeyDown={navigate}>
        {options.map((name, index) => (
          <button
            type="button"
            className={icon ? 'choice' : 'swatch'}
            key={name}
            tabIndex={index === tabStop ? 0 : -1}
            title={icon ? name : undefined}
            style={icon ? undefined : { background: name }}
            aria-label={icon ? name + ' icon' : 'Color ' + name}
            aria-pressed={name === value}
            onClick={() => onChange(name)}
          >
            {icon ? <SymbolIcon name={name} /> : name === value && <Check size={16} strokeWidth={3} />}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
