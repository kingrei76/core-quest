import { useState } from 'react'
import { useQuests } from '../../hooks/useQuests'
import { DIFFICULTIES } from '../../config/constants'
import { DISCIPLESHIP_PACK, firstDueDate } from '../../config/discipleship'
import styles from './DiscipleshipPack.module.css'

// One-tap seeder for the covenant-path quest pack. Pack items are matched
// against existing quests by title (any status), so recurrence respawns and
// completed instances both count as "already on the board" — tapping Add
// never duplicates.
export default function DiscipleshipPack() {
  const { quests, loading, createQuest } = useQuests()
  const [busy, setBusy] = useState(false)
  const [added, setAdded] = useState(0)

  const existingTitles = new Set(quests.map(q => q.title.trim().toLowerCase()))
  const missing = DISCIPLESHIP_PACK.filter(
    item => !existingTitles.has(item.title.toLowerCase()),
  )

  const seed = async () => {
    if (busy || missing.length === 0) return
    setBusy(true)
    let count = 0
    for (const item of missing) {
      const { error } = await createQuest({
        title: item.title,
        description: item.description,
        category: 'faith',
        difficulty: item.difficulty,
        xp_value: DIFFICULTIES[item.difficulty].xp,
        due_date: firstDueDate(item.firstDue),
        recurrence: item.recurrence,
      })
      if (!error) count += 1
    }
    setAdded(count)
    setBusy(false)
  }

  if (loading) return null

  return (
    <div className={styles.section}>
      <div className={styles.heading}>
        <h3>🕊️ Discipleship</h3>
        {missing.length > 0 && (
          <button onClick={seed} className={styles.addBtn} disabled={busy}>
            {busy ? 'Adding…' : `+ Add pack (${missing.length})`}
          </button>
        )}
      </div>

      {missing.length === 0 ? (
        <p className={styles.hint}>
          {added > 0
            ? `Added ${added} quest${added === 1 ? '' : 's'} — the covenant path is on your board.`
            : 'All practices are on your board. Small and simple things.'}
        </p>
      ) : (
        <>
          <p className={styles.hint}>
            Recurring Faith quests for daily prayer and study, Sabbath prep,
            ministering, temple worship, and family history.
          </p>
          <ul className={styles.list}>
            {missing.map(item => (
              <li key={item.title} className={styles.row}>
                <span className={styles.label}>{item.title}</span>
                <span className={styles.meta}>{item.recurrence}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
