// Sabbath mode: on Sundays the board itself keeps the day apart. Purely
// presentational — nothing is hidden or blocked (a genuinely due worldly task
// must stay visible), spiritual quests are simply surfaced first.

export const SABBATH_FIRST = ['faith', 'relationships']

export function isSabbath(d = new Date()) {
  return d.getDay() === 0
}

// Stable partition: SABBATH_FIRST categories (in that order) float to the top,
// everything else keeps its existing relative order below them.
export function sabbathSort(quests) {
  const rank = (q) => {
    const i = SABBATH_FIRST.indexOf(q.category)
    return i === -1 ? SABBATH_FIRST.length : i
  }
  return [...quests].sort((a, b) => rank(a) - rank(b))
}
