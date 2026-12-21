import { useState, useEffect, useCallback, useId } from 'react'
import { supabase } from '../config/supabase'

// Book-club read-through (first series: Cradle at /cradle). Like useBoatFund this is
// intentionally NOT scoped to a user: the page is public and everyone shares the
// club_* tables. Book levels are read through the club_books_view() RPC, which
// hides a level until every member has finished that book (the club_books table
// itself is not readable by anon). See 20261202014546_club_read_through.sql.
export function useBookClub(seriesId) {
  const id = useId()
  const [series, setSeries] = useState(null)
  const [books, setBooks] = useState([])
  const [members, setMembers] = useState([])
  const [entries, setEntries] = useState([])
  const [quotes, setQuotes] = useState([])
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchAll = useCallback(async () => {
    const [s, b, m, e, q, n] = await Promise.all([
      supabase.from('club_series').select('*').eq('id', seriesId).maybeSingle(),
      supabase.rpc('club_books_view', { p_series: seriesId }),
      supabase.from('club_members').select('*').eq('series_id', seriesId).order('created_at'),
      supabase.from('club_entries').select('*').eq('series_id', seriesId),
      supabase.from('club_quotes').select('*').eq('series_id', seriesId).order('created_at'),
      supabase.from('club_notes').select('*').eq('series_id', seriesId).order('created_at'),
    ])
    const firstErr = [s, b, m, e, q, n].find((r) => r.error)?.error
    setError(firstErr || null)
    if (s.data) setSeries(s.data)
    if (b.data) setBooks(b.data)
    if (m.data) setMembers(m.data)
    if (e.data) setEntries(e.data)
    if (q.data) setQuotes(q.data)
    if (n.data) setNotes(n.data)
    setLoading(false)
  }, [seriesId])

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  // Realtime: any change to members/entries/quotes refetches everything. A member
  // moving up can unseal a book (DB trigger), so books are refetched too.
  // useId() namespaces the channel per the project convention (commit 1f49491).
  useEffect(() => {
    const filter = `series_id=eq.${seriesId}`
    const channel = supabase.channel(`club-${seriesId}-${id}`)
    for (const table of ['club_members', 'club_entries', 'club_quotes', 'club_notes']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => fetchAll())
    }
    channel.subscribe()
    return () => supabase.removeChannel(channel)
  }, [id, seriesId, fetchAll])

  const addMember = async ({ name, color, current_idx }) => {
    const { data, error } = await supabase
      .from('club_members')
      .insert({ series_id: seriesId, name: name.trim(), color, current_idx })
      .select()
      .single()
    if (!error) await fetchAll()
    return { data, error }
  }

  const updateMember = async (memberId, patch) => {
    const { error } = await supabase.from('club_members').update(patch).eq('id', memberId)
    if (!error) await fetchAll()
    return { error }
  }

  // One survey per member per book; saving again replaces it.
  const saveEntry = async ({ member_id, book_idx, rating, liked, disliked, mvp, habit }) => {
    const { error } = await supabase.from('club_entries').upsert(
      {
        series_id: seriesId,
        member_id,
        book_idx,
        rating: rating || null,
        liked: liked || null,
        disliked: disliked || null,
        mvp: mvp || null,
        habit: habit || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'member_id,book_idx' }
    )
    return { error }
  }

  const addQuotes = async (member_id, book_idx, bodies) => {
    const rows = bodies
      .map((b) => b.trim())
      .filter(Boolean)
      .map((body) => ({ series_id: seriesId, member_id, book_idx, body }))
    if (!rows.length) return { error: null }
    const { error } = await supabase.from('club_quotes').insert(rows)
    return { error }
  }

  const deleteQuote = async (quoteId) => {
    const { error } = await supabase.from('club_quotes').delete().eq('id', quoteId)
    if (!error) await fetchAll()
    return { error }
  }

  // Reading notes: jot thoughts mid-book; doesn't move you up a rung.
  const addNote = async ({ member_id, book_idx, place, body }) => {
    const { error } = await supabase.from('club_notes').insert({
      series_id: seriesId,
      member_id,
      book_idx,
      place: place?.trim() || null,
      body: body.trim(),
    })
    if (!error) await fetchAll()
    return { error }
  }

  const deleteNote = async (noteId) => {
    const { error } = await supabase.from('club_notes').delete().eq('id', noteId)
    if (!error) await fetchAll()
    return { error }
  }

  return {
    series,
    books,
    members,
    entries,
    quotes,
    notes,
    loading,
    error,
    addMember,
    updateMember,
    saveEntry,
    addQuotes,
    deleteQuote,
    addNote,
    deleteNote,
    refresh: fetchAll,
  }
}
