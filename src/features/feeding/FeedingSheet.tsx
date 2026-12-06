import { useEffect, useState } from 'react'
import type { BottleContent, BreastSide, Child } from '@/db/types'
import { addBottle, addPastBreast, getLastBottle, startBreast } from '@/db/actions'
import { useFeedingsSince } from '@/db/hooks'
import { DAY_MS, toLocalInput } from '@/lib/time'
import { Sheet } from '@/ui/Sheet'
import { Button, Segmented, inputCls } from '@/ui/kit'
import { DateTimeField } from '@/ui/DateTimeField'
import { lastSide } from './labels'

const AMOUNTS = [60, 90, 120, 150, 180, 210]
const MINUTES = [5, 10, 15, 20, 30]
export type FeedingMode = 'now' | 'past'
type Mode = FeedingMode

/**
 * Годування: груди — таймер в 1 тап або «Вже було» (сторона, коли, скільки хвилин);
 * пляшечка — 1 тап з останньою кількістю.
 */
export function FeedingSheet({ open, onClose, child, initialMode = 'now' }: {
  open: boolean; onClose: () => void; child: Child; initialMode?: Mode
}) {
  const [since] = useState(() => Date.now() - 2 * DAY_MS)
  const recent = useFeedingsSince(child.id, since)
  const last = lastSide(recent)
  const [content, setContent] = useState<BottleContent>('formula')
  const [amount, setAmount] = useState(120)
  const [mode, setMode] = useState<Mode>('now')
  const [side, setSide] = useState<BreastSide>('left')
  const [start, setStart] = useState('')
  const [minutes, setMinutes] = useState(15)

  useEffect(() => {
    if (!open) return
    getLastBottle().then((b) => { setContent(b.content); setAmount(b.amountMl) })
    setMode(initialMode)
    setMinutes(15)
    setStart(toLocalInput(new Date(Date.now() - 20 * 60_000).toISOString()))
    // Цього разу, найімовірніше, інша сторона, ніж минулого.
    setSide(last === 'left' ? 'right' : 'left')
  }, [open])

  const breast = async (s: BreastSide) => { await startBreast(child.id, s); onClose() }
  const savePast = async () => { await addPastBreast(child.id, side, new Date(start), minutes); onClose() }
  const bottle = async () => { await addBottle(child.id, content, amount); onClose() }
  const pastInvalid = !start || Number.isNaN(new Date(start).getTime()) || new Date(start).getTime() > Date.now()

  return (
    <Sheet open={open} onClose={onClose} title="Годування">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">Груди</p>
        <div className="w-52">
          <Segmented<Mode> value={mode} onChange={setMode} options={[
            { value: 'now', label: 'Зараз' }, { value: 'past', label: 'Вже було' },
          ]} />
        </div>
      </div>

      {mode === 'now' ? (
        <div className="grid grid-cols-2 gap-2">
          {(['left', 'right'] as const).map((s) => (
            <button key={s} onClick={() => breast(s)} className="min-h-16 rounded-3xl bg-surface text-lg font-semibold shadow-soft">
              {s === 'left' ? 'Ліва' : 'Права'}
              {last === s && <span className="block text-xs font-normal text-muted">минулого разу</span>}
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <Segmented<BreastSide> value={side} onChange={setSide} options={[
            { value: 'left', label: 'Ліва' }, { value: 'right', label: 'Права' }, { value: 'both', label: 'Обидві' },
          ]} />
          <DateTimeField label="Почали" value={start} onChange={setStart} />
          <div>
            <p className="mb-2 text-sm text-muted">Скільки тривало</p>
            <div className="grid grid-cols-5 gap-2">
              {MINUTES.map((m) => (
                <button key={m} onClick={() => setMinutes(m)}
                  className={`min-h-12 rounded-2xl border font-semibold tabular-nums ${minutes === m ? 'border-accent bg-accent-soft' : 'border-line bg-surface text-muted'}`}>
                  {m}
                </button>
              ))}
            </div>
          </div>
          <Button className="w-full" disabled={pastInvalid} onClick={savePast}>Записати {minutes} хв</Button>
        </div>
      )}

      <p className="mt-6 mb-2 text-sm font-semibold text-muted">Пляшечка</p>
      <Segmented<BottleContent> value={content} onChange={setContent} options={[
        { value: 'formula', label: 'Суміш' }, { value: 'breast_milk', label: 'Зціджене' },
      ]} />
      <div className="mt-3 grid grid-cols-3 gap-2">
        {AMOUNTS.map((a) => (
          <button key={a} onClick={() => setAmount(a)}
            className={`min-h-12 rounded-2xl border font-semibold tabular-nums ${amount === a ? 'border-accent bg-accent-soft' : 'border-line bg-surface text-muted'}`}>
            {a}
          </button>
        ))}
      </div>
      <label className="mt-3 flex items-center gap-2">
        <span className="whitespace-nowrap text-sm text-muted">Інша, мл</span>
        <input type="number" inputMode="numeric" min={5} max={400} className={`${inputCls} w-28`}
          value={amount} onChange={(e) => setAmount(Math.max(0, Math.min(400, Number(e.target.value) || 0)))} />
      </label>
      <Button className="mt-4 w-full" variant={mode === 'past' ? 'secondary' : 'primary'} disabled={amount < 5} onClick={bottle}>Записати {amount} мл</Button>
    </Sheet>
  )
}
