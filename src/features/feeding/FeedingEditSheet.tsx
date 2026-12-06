import { useEffect, useState } from 'react'
import type { BottleContent, BreastSide, Feeding } from '@/db/types'
import { deleteFeeding, saveFeeding } from '@/db/actions'
import { fromLocalInput, toLocalInput } from '@/lib/time'
import { Sheet } from '@/ui/Sheet'
import { Button, Field, Segmented, inputCls } from '@/ui/kit'
import { DateTimeField } from '@/ui/DateTimeField'

export function FeedingEditSheet({ feeding, onClose }: { feeding: Feeding | null; onClose: () => void }) {
  const [start, setStart] = useState('')
  const [side, setSide] = useState<BreastSide>('left')
  const [content, setContent] = useState<BottleContent>('formula')
  const [amount, setAmount] = useState(0)

  useEffect(() => {
    if (!feeding) return
    setStart(toLocalInput(feeding.start_at))
    setSide(feeding.side ?? 'left')
    setContent(feeding.bottle_content ?? 'formula')
    setAmount(feeding.amount_ml ?? 0)
  }, [feeding])

  if (!feeding) return null
  const breast = feeding.kind === 'breast'
  const s = start ? new Date(start).getTime() : NaN
  const error = Number.isNaN(s) ? 'Вкажіть час'
    : !breast && amount < 5 ? 'Вкажіть кількість'
    : null

  const save = async () => {
    const at = fromLocalInput(start)
    await saveFeeding(feeding.id, breast
      ? { start_at: at, end_at: at, side }
      : { start_at: at, end_at: at, bottle_content: content, amount_ml: amount })
    onClose()
  }
  const remove = async () => {
    if (!confirm('Видалити запис?')) return
    await deleteFeeding(feeding.id)
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title={breast ? 'Грудне годування' : 'Пляшечка'}>
      <div className="space-y-4">
        {breast ? (
          <>
            <Field label="Сторона" group>
              <Segmented<BreastSide> value={side} onChange={setSide} options={[{ value: 'left', label: 'Ліва' }, { value: 'right', label: 'Права' }, { value: 'both', label: 'Обидві' }]} />
            </Field>
            <DateTimeField label="Час" value={start} onChange={setStart} />
          </>
        ) : (
          <>
            <Field label="Що" group>
              <Segmented<BottleContent> value={content} onChange={setContent} options={[{ value: 'formula', label: 'Суміш' }, { value: 'breast_milk', label: 'Зціджене' }]} />
            </Field>
            <Field label="Кількість, мл">
              <input type="number" inputMode="numeric" className={inputCls} value={amount} onChange={(ev) => setAmount(Number(ev.target.value) || 0)} />
            </Field>
            <DateTimeField label="Час" value={start} onChange={setStart} />
          </>
        )}
        {error && <p className="text-sm text-sos">{error}</p>}
        <div className="flex gap-2">
          <Button variant="ghost" className="text-sos" onClick={remove}>Видалити</Button>
          <Button className="flex-1" disabled={!!error} onClick={save}>Зберегти</Button>
        </div>
      </div>
    </Sheet>
  )
}
