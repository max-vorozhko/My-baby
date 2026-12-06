import { useEffect, useState } from 'react'
import type { BottleContent, BreastSide, Child } from '@/db/types'
import { addBottle, addBreastFeeding, getLastBottle } from '@/db/actions'
import { useFeedingsSince } from '@/db/hooks'
import { DAY_MS, formatTime, toLocalInput } from '@/lib/time'
import { Sheet } from '@/ui/Sheet'
import { Button, Segmented, inputCls } from '@/ui/kit'
import { DateTimeField } from '@/ui/DateTimeField'
import { lastSide } from './labels'

const AMOUNTS = [60, 90, 120, 150, 180, 210]
const SIDES: { side: BreastSide; label: string }[] = [
  { side: 'left', label: 'Ліва' }, { side: 'right', label: 'Права' }, { side: 'both', label: 'Обидві' },
]

/**
 * Годування — просто факт, без таймера: тап по стороні записує годування.
 * Час за замовчуванням «зараз»; якщо годували раніше — «Змінити час».
 * Пляшечка — 1 тап з останньою кількістю.
 */
export function FeedingSheet({ open, onClose, child }: { open: boolean; onClose: () => void; child: Child }) {
  const [since] = useState(() => Date.now() - 2 * DAY_MS)
  const recent = useFeedingsSince(child.id, since)
  const last = lastSide(recent)
  const [content, setContent] = useState<BottleContent>('formula')
  const [amount, setAmount] = useState(120)
  /** '' — зараз; інакше локальний час `YYYY-MM-DDTHH:mm`. */
  const [at, setAt] = useState('')

  useEffect(() => {
    if (!open) return
    getLastBottle().then((b) => { setContent(b.content); setAmount(b.amountMl) })
    setAt('')
  }, [open])

  const when = () => (at ? new Date(at) : new Date())
  const invalid = !!at && (Number.isNaN(new Date(at).getTime()) || new Date(at).getTime() > Date.now() + 60_000)
  const breast = async (side: BreastSide) => { await addBreastFeeding(child.id, side, when()); onClose() }
  const bottle = async () => { await addBottle(child.id, content, amount, when()); onClose() }

  return (
    <Sheet open={open} onClose={onClose} title="Годування">
      <div className="space-y-6">
        {at ? (
          <DateTimeField label="Коли" value={at} onChange={setAt} />
        ) : (
          <button onClick={() => setAt(toLocalInput(new Date().toISOString()))}
            className="flex min-h-11 w-full items-center justify-between rounded-2xl bg-surface px-4 text-left shadow-soft">
            <span><span className="text-muted">Коли:</span> <b>зараз, {formatTime(Date.now())}</b></span>
            <span className="text-sm font-semibold text-accent">Змінити</span>
          </button>
        )}

        <div>
          <p className="mb-2 text-sm font-semibold text-muted">Груди</p>
          <div className="grid grid-cols-3 gap-2">
            {SIDES.map(({ side, label }) => (
              <button key={side} disabled={invalid} onClick={() => breast(side)}
                className="min-h-16 rounded-3xl bg-surface text-lg font-semibold shadow-soft active:scale-[0.97] disabled:opacity-40">
                {label}
                {last === side && <span className="block text-xs font-normal text-muted">минулого разу</span>}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-muted">Пляшечка</p>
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
          <Button className="mt-4 w-full" disabled={amount < 5 || invalid} onClick={bottle}>Записати {amount} мл</Button>
        </div>
      </div>
    </Sheet>
  )
}
