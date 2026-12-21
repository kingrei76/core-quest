// Per-club wording and look for the public read-through page (ReadThroughPage).
// Cradle is a series of books; Atomic Habits is one book split into sections.
// Cradle's text here must stay exactly what its page said before this file existed.

const CRADLE = {
  name: 'Cradle',
  theme: '',
  Unit: 'Book',
  unit: 'book',
  units: 'books',
  whole: 'series',
  defaultStart: 8,
  colors: ['#ffcf5a', '#ff7aa8', '#6fd3ff', '#9cf27a', '#c79bff', '#ff9a5a', '#5ae0c0', '#f0f0f0'],
  tagline: 'Each level stays sealed until everyone finishes that book.',
  climbIntro: 'Faces sit on the book each person is reading now. A level unseals the moment the last of us finishes that book.',
  revealLine: 'Lindon’s level for this book is now unsealed for all of you.',
  lastOneUnseals: 'unseals the level for everyone',
  clubNightLevel: 'Lindon reaches',
  likedHint: 'Scenes, fights, moments you loved',
  dislikedHint: 'Slow spots, things that bugged you',
  noteHint: 'A theory, a favorite moment, a question for the group…',
  mvpLabel: 'Character of the book',
  mvpHint: 'Who carried this one?',
  habit: false,
  climbName: 'The Climb',
  clubName: 'Club night',
  loadingText: 'Loading the climb…',
  finishSubmit: 'Seal it and climb',
  finishMoves: 'Sealing it moves you up a rung',
  joinLabel: 'Join the climb',
}

const ATOMIC_HABITS = {
  name: 'Atomic Habits',
  theme: 'light',
  Unit: 'Section',
  unit: 'section',
  units: 'sections',
  whole: 'book',
  defaultStart: 0,
  colors: ['#e0a100', '#e5487f', '#2f9bd6', '#3fae5a', '#8b5cf6', '#f0782e', '#14b8a6', '#475569'],
  tagline: 'Tiny changes, read together. Everyone’s habits for a section stay hidden until the whole group finishes it.',
  climbIntro: 'Faces sit on the section each person is reading now. A section’s habits are revealed the moment the last of us finishes it.',
  revealLine: 'Everyone’s habits for this section are now revealed. See them on Check-in.',
  lastOneUnseals: 'reveals everyone’s habits for this section',
  clubNightLevel: 'Habit loop',
  likedHint: 'Ideas that clicked, stories that stuck',
  dislikedHint: 'Parts that dragged or didn’t convince you',
  noteHint: 'An idea that stuck, something you tried, a question for the group…',
  mvpLabel: 'Biggest idea from this section',
  mvpHint: 'The one idea you’ll remember',
  habit: true,
  habitLabel: 'The habit I’m going to try',
  habitHint: 'Small and specific, like “Read 2 pages after coffee”',
  climbName: '1% Better',
  clubName: 'Check-in',
  loadingText: 'Getting 1% better…',
  finishSubmit: 'Log it and keep going',
  finishMoves: 'Logging it moves you to the next section',
  joinLabel: 'Join the group',
}

const CLUBS = { cradle: CRADLE, 'atomic-habits': ATOMIC_HABITS }

export const clubText = (seriesId) => CLUBS[seriesId] || CRADLE
