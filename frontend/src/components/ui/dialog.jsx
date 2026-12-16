import { Dialog } from 'radix-ui'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
export function Modal({ title, open, onClose, children, wide }) {
  return (
    <Dialog.Root
      open={!!open}
      onOpenChange={(value) => {
        if (!value) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35" />
        <Dialog.Content
          aria-describedby={undefined}
          className={
            'fixed top-1/2 left-1/2 z-50 max-h-[92dvh] w-[94%] -translate-1/2 overflow-auto rounded-lg bg-white p-5 md:p-7 ' +
            (wide ? 'max-w-3xl' : 'max-w-md')
          }
        >
          <div className="between mb-5">
            <Dialog.Title className="text-xl font-bold">{title}</Dialog.Title>
            <Dialog.Close aria-label="Close" className="size-9 rounded hover:bg-muted">
              <FontAwesomeIcon icon={faXmark} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
