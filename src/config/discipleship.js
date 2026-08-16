// The Discipleship quest pack — recurring covenant-path practices seeded as
// ordinary Faith quests. XP is kept symbolic (trivial/easy) on purpose:
// streaks and achievements carry the reward weight for sacred practices, not
// point compensation (see docs/design/lds-spiritual-integration-implementation-notes.md).
//
// firstDue controls the initial due_date; recurrence spawning then takes over
// via nextDueDate (src/utils/recurrence.js), which shifts from the prior due.
//   'today'      → due today
//   0–6          → the next occurrence of that weekday (0 = Sunday, 6 = Saturday)
//   'mid-month'  → the 15th (this month if still ahead, else next month)

export const DISCIPLESHIP_PACK = [
  {
    title: 'Morning prayer',
    description: 'Start the day on your knees.',
    difficulty: 'trivial',
    recurrence: 'daily',
    firstDue: 'today',
  },
  {
    title: 'Evening prayer',
    description: 'Close the day with gratitude.',
    difficulty: 'trivial',
    recurrence: 'daily',
    firstDue: 'today',
  },
  {
    title: 'Come, Follow Me study',
    description: "This week's Come, Follow Me reading — a few verses counts.",
    difficulty: 'easy',
    recurrence: 'daily',
    firstDue: 'today',
  },
  {
    title: 'Sabbath preparation',
    description: 'Wrap up errands and chores so Sunday can be a day apart.',
    difficulty: 'easy',
    recurrence: 'weekly',
    firstDue: 6, // Saturday
  },
  {
    title: 'Record one impression',
    description: 'Write down one spiritual impression from the week.',
    difficulty: 'easy',
    recurrence: 'weekly',
    firstDue: 0, // Sunday
  },
  {
    title: 'Family history: 15 minutes',
    description: 'Indexing, FamilySearch, or a family story — 15 minutes counts.',
    difficulty: 'easy',
    recurrence: 'weekly',
    firstDue: 0, // Sunday
  },
  {
    title: 'Ministering check-in',
    description: 'Visit, call, or genuinely check in on your ministering families.',
    difficulty: 'medium',
    recurrence: 'monthly',
    firstDue: 'mid-month',
  },
  {
    title: 'Temple session',
    description: 'Attend the temple — a session, initiatories, or baptisms.',
    difficulty: 'medium',
    recurrence: 'monthly',
    firstDue: 'mid-month',
  },
]

function formatLocalDate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Resolve a pack item's firstDue spec to a YYYY-MM-DD local date.
export function firstDueDate(spec, now = new Date()) {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  if (spec === 'today') return formatLocalDate(today)
  if (spec === 'mid-month') {
    const fifteenth = new Date(today.getFullYear(), today.getMonth(), 15)
    if (fifteenth < today) fifteenth.setMonth(fifteenth.getMonth() + 1)
    return formatLocalDate(fifteenth)
  }
  // Weekday number: next occurrence, today included.
  const d = new Date(today)
  d.setDate(d.getDate() + ((spec - d.getDay() + 7) % 7))
  return formatLocalDate(d)
}
