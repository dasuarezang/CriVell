import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../design'

export function OpenButton({ onFile }: { onFile: (file: File) => void }) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)

  return (
    <div className="flex flex-col items-start gap-2 border-t border-edge pt-4">
      <Button variant="secondary" onClick={() => input.current?.click()}>
        {t('open.button')}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        data-testid="open-cv"
        accept=".pdf,.docx,.tex,.zip,.json,application/pdf,application/json"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // se puede volver a elegir el mismo
          event.target.value = ''
          if (file) onFile(file)
        }}
      />
      <p className="m-0 text-sm">{t('open.hint')}</p>
    </div>
  )
}
