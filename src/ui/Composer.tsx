import { useEffect, useRef, useState } from 'react'
import { ArrowUp, BookOpen, Mic, Square, LoaderCircle, AudioLines, X } from 'lucide-react'
import { call, type T } from './client'
type Props = {
  t: T
  send: (v: string) => void
  busy: boolean
  menu: () => void
  voice: boolean
  intro: boolean
  placeholder: string
  initial?: string
}
export function Composer({ t, send, busy, menu, voice, intro, placeholder, initial }: Props) {
  const [text, setText] = useState(initial || ''),
    [msg, setMsg] = useState(''),
    [recording, setRecording] = useState(false),
    [transcribing, setTranscribing] = useState(false),
    [notice, setNotice] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null),
    recorder = useRef<MediaRecorder | undefined>(undefined)
  const recordingTimer = useRef<number | undefined>(undefined)
  useEffect(
    () => () => {
      const r = recorder.current
      if (r) {
        r.onstop = null
        r.stream.getTracks().forEach((track) => track.stop())
      }
      window.clearTimeout(recordingTimer.current)
    },
    []
  )
  useEffect(() => {
    const el = field.current
    if (el) {
      el.style.height = 'auto'
      el.style.height = Math.min(136, el.scrollHeight) + 'px'
    }
  }, [text])
  function submit() {
    if (!text.trim() || busy || recording || transcribing) return
    send(text.trim())
    setText('')
    setMsg('')
    setNotice(false)
    if (innerWidth > 767) field.current?.focus()
  }
  async function record() {
    setNotice(false)
    setMsg('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const parts: Blob[] = []
      const rec = new MediaRecorder(stream, { audioBitsPerSecond: 48000 })
      recorder.current = rec
      rec.ondataavailable = (e) => parts.push(e.data)
      rec.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        window.clearTimeout(recordingTimer.current)
        setRecording(false)
        setTranscribing(true)
        try {
          const response = await call<{ text: string }>('voice', new Blob(parts, { type: rec.mimeType }))
          setText(response.text)
          setMsg(
            t(
              'Проверьте текст, особенно суммы и время, затем отправьте.',
              'Мәтінді, соманы және уақытты тексеріп, жіберіңіз.'
            )
          )
        } catch {
          setMsg(
            t(
              'Речь не распознана. Попробуйте ещё раз или напишите текст.',
              'Дауысты тани алмадым. Қайталаңыз немесе мәтін жазыңыз.'
            )
          )
        } finally {
          setTranscribing(false)
        }
      }
      rec.start()
      setRecording(true)
      recordingTimer.current = window.setTimeout(() => {
        if (rec.state === 'recording') rec.stop()
      }, 20000)
    } catch {
      setMsg(
        t('Микрофон недоступен. Можно напечатать запрос.', 'Микрофон қолжетімсіз. Сұрақты жазыңыз.')
      )
    }
  }
  return (
    <div className={'composer' + (intro ? ' heroInput' : '')}>
      {notice && (
        <div className="micNotice">
          <span>
            {t(
              'До 20 секунд. Для расшифровки аудио отправится в Cloudflare. Не называйте личные данные.',
              '20 секундқа дейін. Дауыс Cloudflare сервисіне жіберіледі. Жеке деректерді айтпаңыз.'
            )}
          </span>
          <button className="chip" onClick={record}>
            {t('Записать', 'Жазу')}
          </button>
          <button className="iconBtn" aria-label="Закрыть" onClick={() => setNotice(false)}>
            <X size={16} />
          </button>
        </div>
      )}
      {msg && (
        <small role="status" className="hint">
          {msg}
        </small>
      )}
      <textarea
        aria-label={t('Сообщение', 'Хабарлама')}
        ref={field}
        rows={1}
        disabled={recording || transcribing}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={500}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            submit()
          }
        }}
        placeholder={
          recording
            ? t('Говорите…', 'Сөйлеңіз…')
            : transcribing
              ? t('Распознаю…', 'Танудамын…')
              : placeholder
        }
      />
      <div className="composerBar">
        <button className="menuBtn" onClick={menu}>
          <BookOpen size={16} />
          {t('Меню', 'Мәзір')}
        </button>
        <div>
          {text.length >= 440 && <small>{text.length}/500</small>}
          {voice && (
            <button
              aria-label={t('Голосовое сообщение', 'Дауыстық хабарлама')}
              className={'iconBtn' + (recording ? ' recording' : '')}
              onClick={() => (recording ? recorder.current?.stop() : setNotice(!notice))}
              disabled={transcribing || busy}
            >
              {recording ? (
                <>
                  <AudioLines size={18} />
                  <Square fill="currentColor" size={13} />
                </>
              ) : (
                <Mic size={21} />
              )}
            </button>
          )}
          <button
            type="button"
            disabled={busy || !text.trim() || recording || transcribing}
            onClick={submit}
            className="sendBtn"
            aria-label={t('Отправить', 'Жіберу')}
          >
            {busy ? (
              <LoaderCircle className="spin" size={19} />
            ) : (
              <ArrowUp size={22} strokeWidth={2.4} />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
