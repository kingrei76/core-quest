import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import App from './App'
import LoginPage from './components/auth/LoginPage'
import AuthCallback from './components/auth/AuthCallback'
import OnboardingPage from './components/onboarding/OnboardingPage'
import BarkToBoatPage from './components/boat/BarkToBoatPage'
import ReadThroughPage from './components/club/ReadThroughPage'
import InboxPage from './components/inbox/InboxPage'
import QuestsPage from './components/quests/QuestsPage'
import WeekPage from './components/week/WeekPage'
import HQPage from './components/hq/HQPage'
import CharacterPage from './components/character/CharacterPage'
import NotesPage from './components/notes/NotesPage'
import EncounterSpike from './components/spike/EncounterSpike'
import CombatPage from './components/combat/CombatPage'
import HouseholdApp from './household/HouseholdApp'
import './index.css'

// The second site (built with VITE_APP=household) shows only the Household board, on every path.
// index.html sets window.__HOUSEHOLD__ when the page is opened at the Team MLP address.
// When a new release's service worker takes over (see src/sw.js), reload once so the page matches it.
// Skipped on the very first visit, when there was no earlier version to replace.
if ('serviceWorker' in navigator) {
  const hadVersion = Boolean(navigator.serviceWorker.controller)
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadVersion || reloaded) return
    reloaded = true
    window.location.reload()
  })
}

const HOUSEHOLD_ONLY = import.meta.env.VITE_APP === 'household' || window.__HOUSEHOLD__ === true

const router = createBrowserRouter(HOUSEHOLD_ONLY ? [{ path: '*', element: <HouseholdApp /> }] : [
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/auth/callback',
    element: <AuthCallback />,
  },
  {
    path: '/onboarding',
    element: <OnboardingPage />,
  },
  {
    // Standalone PUBLIC page (no auth, no AppShell). Anyone with the link can
    // read/write the shared dog-sitting fund. See src/hooks/useBoatFund.js.
    path: '/bark-to-boat',
    element: <BarkToBoatPage />,
  },
  {
    // Standalone PUBLIC book-club read-through (no auth, no AppShell). Series-aware;
    // Cradle is the first. Levels stay sealed server-side; see src/hooks/useBookClub.js.
    path: '/cradle',
    element: <ReadThroughPage seriesId="cradle" />,
  },
  {
    // Second club, same page: one book split into sections, its own members.
    path: '/atomic-habits',
    element: <ReadThroughPage key="atomic-habits" seriesId="atomic-habits" />,
  },
  {
    // Household money board: its own frame and sign-in gate, nothing from the rest of the app.
    // See src/household/ and docs/design/household-implementation-notes.md.
    path: '/household',
    element: <HouseholdApp />,
  },
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Navigate to="/inbox" replace /> },
      { path: 'inbox', element: <InboxPage /> },
      { path: 'quests', element: <QuestsPage /> },
      { path: 'week', element: <WeekPage /> },
      { path: 'hq', element: <HQPage /> },
      { path: 'character', element: <CharacterPage /> },
      { path: 'notes', element: <NotesPage /> },
      { path: 'combat', element: <CombatPage /> },
      { path: 'encounter', element: <EncounterSpike /> },
    ],
  },
])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
)
