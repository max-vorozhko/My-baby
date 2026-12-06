import { Fragment, useEffect, useState } from 'react'
import type { Child, Feeding, Meal, Reaction, SkinCare, Sleep } from '@/db/types'
import { useFeedingsSince, useMealsSince, useReactionsSince, useSkinCareSince, useSleepsSince } from '@/db/hooks'
import { getFood } from '@/data/foods'
import { deleteMeal, deleteReaction, deleteSkinCare } from '@/db/actions'
import { REACTION_LABEL } from '@/features/food/ReactionSheet'
import { Sheet } from '@/ui/Sheet'
import { Button } from '@/ui/kit'
import { DAY_MS, formatDuration, formatTime, useNow } from '@/lib/time'
import { IconBottle, IconDrop, IconFood, IconSleep, IconSun } from '@/ui/icons'
import { Card } from '@/ui/kit'
import { SleepEditSheet } from '@/features/sleep/SleepEditSheet'
import { FeedingEditSheet } from '@/features/feeding/FeedingEditSheet'
import { feedingTitle } from '@/features/feeding/labels'
import { FoodImage } from '@/ui/FoodImage'
import { wakeWindows, type WakeWindow } from '@/lib/sleep'

type Item = { t: string; wake?: WakeWindow; sleep?: Sleep; feeding?: Feeding; meal?: Meal; reaction?: Reaction; care?: SkinCare }

const CARE_LABEL = { emollient: 'Крем-емолент', bath: 'Купання', prescribed: 'Засіб від лікаря' } as const

const mealTitle = (m: Meal) => m.items.map((i) => getFood(i.food_id)?.name_uk ?? '?').join(', ')

/** Стрічка подій доби; тап по запису — редагування. */
export function DayFeed({ child, dayStart, show = 'all', empty }: {
  child: Child; dayStart: number; show?: 'all' | 'sleep' | 'feeding' | 'food' | 'eating'; empty?: string
}) {
  const now = useNow(30_000)
  const dayEnd = dayStart + DAY_MS
  const sleeps = useSleepsSince(child.id, dayStart)
  const feedings = useFeedingsSince(child.id, dayStart)
  const [editSleep, setEditSleep] = useState<Sleep | null>(null)
  const [editFeeding, setEditFeeding] = useState<Feeding | null>(null)
  const meals = useMealsSince(child.id, dayStart)
  const reactions = useReactionsSince(child.id, dayStart)
  const care = useSkinCareSince(child.id, dayStart)
  const [view, setView] = useState<{ meal?: Meal; reaction?: Reaction } | null>(null)

  const items: Item[] = []
  if (show === 'all' || show === 'sleep') {
    for (const s of sleeps) {
      const end = s.end_at ? new Date(s.end_at).getTime() : now
      if (end > dayStart && new Date(s.start_at).getTime() < dayEnd) items.push({ t: s.start_at, sleep: s })
    }
    // Проміжки неспання між снами — щоб було видно не лише скільки спав, а й скільки не спав.
    // На екрані «Сон» показуємо й поточне неспання; у загальній стрічці воно дублювало б картку сну.
    for (const w of wakeWindows(sleeps, dayStart, now).filter((x) => show === 'sleep' || !x.ongoing)) items.push({ t: new Date(w.from).toISOString(), wake: w })
  }
  const inDay = (iso: string) => new Date(iso).getTime() < dayEnd
  if (show === 'all' || show === 'feeding' || show === 'eating') {
    for (const f of feedings) if (inDay(f.start_at)) items.push({ t: f.start_at, feeding: f })
  }
  if (show === 'all' || show === 'food' || show === 'eating') {
    for (const m of meals) if (inDay(m.at)) items.push({ t: m.at, meal: m })
    for (const r of reactions) if (inDay(r.at)) items.push({ t: r.at, reaction: r })
  }
  if (show === 'all') for (const c of care) if (inDay(c.at)) items.push({ t: c.at, care: c })
  items.sort((a, b) => b.t.localeCompare(a.t))

  if (items.length === 0) {
    if (empty === '') return null
    return <Card className="text-center text-muted">{empty ?? 'Записів за сьогодні ще немає'}</Card>
  }

  return (
    <>
      <ul className="overflow-hidden rounded-3xl bg-surface px-1 shadow-soft">
        {items.map((item, i) => {
          const { wake, sleep, feeding, meal, reaction, care: c } = item
          // Пунктир між записами; біля «неспання» не потрібен — воно саме роздільник.
          const sep = i > 0 && !wake && !items[i - 1].wake
          const row = (() => {
          if (wake) {
            // Неспання — тонкий роздільник між снами: лише тривалість, без повтору часу (він видно в сусідніх снах).
            return (
              <li key={`wake-${wake.from}`} className="flex items-center gap-3 px-4 py-1"
                aria-label={`Неспання ${formatDuration(wake.to - wake.from)}`}>
                <span className="h-px flex-1 bg-line" />
                <span className="text-xs text-muted">{wake.ongoing ? 'не спить' : 'неспання'}</span>
                <span className={`text-[15px] font-extrabold tabular-nums ${wake.ongoing ? 'text-amber-600 dark:text-amber-300' : 'text-ink'}`}>{formatDuration(wake.to - wake.from)}</span>
                <span className="h-px flex-1 bg-line" />
              </li>
            )
          }
          if (c) {
            return (
              <li key={c.id}>
                <button onClick={() => confirm(`Видалити запис «${CARE_LABEL[c.kind]}»?`) && deleteSkinCare(c.id)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-skin-soft text-skin"><IconDrop width={20} height={20} /></span>
                  <span className="flex-1">
                    <span className="block font-semibold">{CARE_LABEL[c.kind]}{c.product && ` · ${c.product}`}</span>
                    <span className="block text-sm text-muted">{formatTime(c.at)}</span>
                  </span>
                </button>
              </li>
            )
          }
          if (meal) {
            return (
              <li key={meal.id}>
                <button onClick={() => setView({ meal })} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-food-soft text-food"><IconFood width={20} height={20} /></span>
                  <span className="flex-1">
                    <span className="block font-semibold">{mealTitle(meal)}</span>
                    <span className="block text-sm text-muted">{formatTime(meal.at)}{meal.note && ` · ${meal.note}`}</span>
                  </span>
                </button>
              </li>
            )
          }
          if (reaction) {
            const fd = reaction.food_id ? getFood(reaction.food_id) : null
            return (
              <li key={reaction.id}>
                <button onClick={() => setView({ reaction })} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sos/15 font-bold text-sos">!</span>
                  <span className="flex-1">
                    <span className="block font-semibold">Реакція: {REACTION_LABEL[reaction.type].toLowerCase()}</span>
                    <span className="block text-sm text-muted">{formatTime(reaction.at)}{fd && ` · ${fd.name_uk}`}</span>
                  </span>
                </button>
              </li>
            )
          }
          if (sleep) {
            const end = sleep.end_at ? new Date(sleep.end_at).getTime() : now
            return (
              <li key={sleep.id}>
                <button onClick={() => setEditSleep(sleep)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left">
                  {sleep.kind === 'night'
                    ? <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300"><IconSleep width={20} height={20} /></span>
                    : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-500 dark:bg-amber-400/15 dark:text-amber-300"><IconSun width={22} height={22} /></span>}
                  <span className="flex-1">
                    <span className="block font-semibold">{sleep.kind === 'night' ? 'Нічний сон' : 'Денний сон'}{!sleep.end_at && ' · спить'}</span>
                    <span className="block text-sm text-muted">
                      {formatTime(sleep.start_at)}–{sleep.end_at ? formatTime(sleep.end_at) : 'зараз'}
                      {sleep.kind === 'night' && sleep.wake_ups > 0 && ` · пробуджень: ${sleep.wake_ups}`}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{formatDuration(end - new Date(sleep.start_at).getTime())}</span>
                </button>
              </li>
            )
          }
          const f = feeding!
          const dur = f.kind === 'breast' ? (f.end_at ? new Date(f.end_at).getTime() : now) - new Date(f.start_at).getTime() : null
          return (
            <li key={f.id}>
              <button onClick={() => setEditFeeding(f)} className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-feed-soft text-feed"><IconBottle width={20} height={20} /></span>
                <span className="flex-1">
                  <span className="block font-semibold">{feedingTitle(f)}{f.kind === 'breast' && !f.end_at && ' · зараз'}</span>
                  <span className="block text-sm text-muted">{formatTime(f.start_at)}</span>
                </span>
                {dur !== null && <span className="text-sm font-semibold tabular-nums">{formatDuration(dur)}</span>}
              </button>
            </li>
          )
          })()
          return sep ? <Fragment key={`g-${i}`}><li aria-hidden className="mx-3 border-t border-dashed border-line" />{row}</Fragment> : row
        })}
      </ul>
      <SleepEditSheet open={!!editSleep} onClose={() => setEditSleep(null)} childId={child.id} sleep={editSleep} />
      <FeedingEditSheet feeding={editFeeding} onClose={() => setEditFeeding(null)} />
      <RecordView view={view} onClose={() => setView(null)} />
    </>
  )
}

const SEVERITY = ['', 'легко', 'помірно', 'сильно']

function RecordView({ view, onClose }: { view: { meal?: Meal; reaction?: Reaction } | null; onClose: () => void }) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const r = view?.reaction
  const m = view?.meal
  useEffect(() => {
    if (!r?.photo) return
    const url = URL.createObjectURL(r.photo)
    setPhotoUrl(url)
    return () => { URL.revokeObjectURL(url); setPhotoUrl(null) }
  }, [r])
  if (!view) return null
  const close = onClose
  const remove = async () => {
    if (!confirm('Видалити запис?')) return
    if (m) await deleteMeal(m.id)
    if (r) await deleteReaction(r.id)
    close()
  }
  return (
    <Sheet open onClose={close} title={m ? `Прийом їжі · ${formatTime(m.at)}` : `Реакція · ${formatTime(r!.at)}`}>
      <div className="space-y-3">
        {m && (
          <ul className="space-y-1">
            {m.items.map((it) => {
              const f = getFood(it.food_id)
              return (
                <li key={it.food_id} className="flex items-center justify-between rounded-3xl bg-surface shadow-soft px-3 py-2">
                  <span className="flex items-center gap-3"><FoodImage food={f} size={36} />{f?.name_uk}</span>
                  <span className="text-muted">{it.amount ? `${it.amount} лож.` : ''} {it.liked === true ? '👍' : it.liked === false ? '👎' : ''}</span>
                </li>
              )
            })}
          </ul>
        )}
        {r && (
          <div className="rounded-3xl bg-surface shadow-soft p-4">
            <p className="font-semibold">{REACTION_LABEL[r.type]} · {SEVERITY[r.severity]}</p>
            {r.food_id && <p className="text-sm text-muted">Після: {getFood(r.food_id)?.name_uk}</p>}
            {r.note && <p className="mt-2 text-sm">{r.note}</p>}
            {photoUrl && <img src={photoUrl} alt="Фото реакції" className="mt-3 max-h-64 rounded-xl" />}
          </div>
        )}
        <Button variant="ghost" className="w-full text-sos" onClick={remove}>Видалити</Button>
      </div>
    </Sheet>
  )
}
