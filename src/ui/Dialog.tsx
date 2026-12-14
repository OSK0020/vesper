import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { type LucideIcon, X } from 'lucide-react'

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
  icon: LucideIcon | undefined
}

export function Dialog({ title, onClose, children, icon: Icon }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true })
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} className="modal" aria-label={title} onCancel={onClose}>
      <div className={Icon ? 'modal-box' : 'modal-box palette'}>
        {Icon && (
          <header className="dialog-heading">
            <span className="dialog-symbol">
              <Icon size={20} />
            </span>
            <h2>{title}</h2>
            <button type="button" className="tool" onClick={onClose} aria-label="Close">
              <X size={19} />
            </button>
          </header>
        )}
        {children}
      </div>
      <form
        method="dialog"
        className="modal-backdrop"
        onSubmit={event => {
          event.preventDefault()
          onClose()
        }}
      >
        <button tabIndex={-1} aria-label="Dismiss dialog" />
      </form>
    </dialog>
  )
}
