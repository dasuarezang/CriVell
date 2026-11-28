import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../design'
import { downloadBackup } from '../export/download'
import type { Project } from '../model/schema'
import type { ProjectStore } from '../store/projectStore'
import { MAX_FILE, type Read, type Reason } from './read'
import { readFile } from './readFile'

type State =
  | { kind: 'idle' }
  | { kind: 'opened' }
  | { kind: 'failed'; reason: Reason }
  | { kind: 'confirm'; project: Project; file: string }

/** Si no hay nada escrito, no hay nada que perder al abrir otro. */
const isBlank = ({ header, sections, layout }: Project) =>
  Object.values(header).every((value) => !value.length) &&
  sections.every((s) => (s.kind === 'summary' ? !s.text : !s.entries.length)) &&
  !layout.photo.assetId

const dragsFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files')

/** Abrir un CV guardado: eligiéndolo o soltándolo en cualquier parte de la página. */
export function useOpenCv(store: ProjectStore, onOpened: () => void) {
  const { t } = useTranslation()
  const [state, setState] = useState<State>({ kind: 'idle' })
  // si se eligen dos seguidos, cuenta el último
  const latest = useRef(0)

  const replace = useCallback(
    (project: Project) => {
      store.getState().update(() => project)
      setState({ kind: 'opened' })
      onOpened()
    },
    [store, onOpened],
  )

  const open = useCallback(
    async (file: File) => {
      if (!store.getState().ready) return
      const turn = ++latest.current
      let result: Read
      try {
        result =
          file.size > MAX_FILE
            ? { ok: false, reason: 'too-big' }
            : await readFile(new Uint8Array(await file.arrayBuffer()))
      } catch (error) {
        console.error(error)
        result = { ok: false, reason: 'damaged' }
      }
      if (turn !== latest.current) return
      if (!result.ok) setState({ kind: 'failed', reason: result.reason })
      else if (isBlank(store.getState().project)) replace(result.project)
      else setState({ kind: 'confirm', project: result.project, file: file.name })
    },
    [store, replace],
  )

  useEffect(() => {
    const over = (event: DragEvent) => {
      if (dragsFiles(event)) event.preventDefault()
    }
    const drop = (event: DragEvent) => {
      if (!dragsFiles(event)) return
      // un campo para elegir archivo ya sabe recibirlo
      if (event.target instanceof HTMLInputElement && event.target.type === 'file') return
      event.preventDefault()
      const file = event.dataTransfer?.files[0]
      if (file) void open(file)
    }
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  }, [open])

  const cancel = useRef<HTMLDivElement>(null)
  const asking = state.kind === 'confirm'
  useEffect(() => {
    if (asking) cancel.current?.querySelector('button')?.focus()
  }, [asking])

  const close = () => setState({ kind: 'idle' })

  const notice = (
    <>
      {state.kind === 'opened' && (
        <p role="status" className="m-0 text-sm">
          {t('open.opened')}
        </p>
      )}
      {state.kind === 'failed' && (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="m-0">
            {t(`open.${state.reason}`)}
          </p>
          <Button variant="secondary" onClick={close}>
            {t('open.close')}
          </Button>
        </div>
      )}
      {state.kind === 'confirm' && (
        <div
          ref={cancel}
          role="alertdialog"
          aria-labelledby="open-confirm"
          className="flex flex-col items-start gap-3 border-2 border-ink p-4"
        >
          <p id="open-confirm" className="m-0 break-words">
            {t('open.confirm', { file: state.file })}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={close}>
              {t('open.cancel')}
            </Button>
            <Button variant="secondary" onClick={() => downloadBackup(store.getState().project)}>
              {t('open.backupFirst')}
            </Button>
            <Button onClick={() => replace(state.project)}>{t('open.accept')}</Button>
          </div>
        </div>
      )}
    </>
  )

  return { open, notice }
}
