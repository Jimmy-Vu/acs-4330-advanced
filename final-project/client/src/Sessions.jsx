import { useState } from 'react'
import { useQuery, useMutation } from '@apollo/client/react'
import { GET_STUDY_SESSIONS, UPDATE_STUDY_SESSION, DELETE_STUDY_SESSION } from './queries.js'

const PAGE_SIZE = 10

function SessionRow({ session }) {
  const [editing, setEditing] = useState(false)
  const [updateSession, { loading: updating, error: updateError }] = useMutation(UPDATE_STUDY_SESSION, {
    refetchQueries: ['GetStudySessions'],
  })
  const [deleteSession, { loading: deleting, error: deleteError }] = useMutation(DELETE_STUDY_SESSION, {
    update(cache, _result, { variables }) {
      cache.evict({ id: cache.identify({ __typename: 'StudySession', id: variables.id }) })
      cache.gc()
    },
    refetchQueries: ['GetStudySessions'],
  })

  const handleSave = async (e) => {
    e.preventDefault()
    const form = new FormData(e.target)
    const duration = Number(form.get('duration'))
    const activity = form.get('activity').trim()
    const date = form.get('date')
    setEditing(false)
    try {
      await updateSession({
        variables: { id: session.id, duration, activity, date },
        optimisticResponse: {
          updateStudySession: {
            __typename: 'StudySession',
            id: session.id,
            duration,
            activity,
            date: new Date(date).toISOString(),
          },
        },
      })
    } catch {
    }
  }

  const handleDelete = async () => {
    try {
      await deleteSession({ variables: { id: session.id } })
    } catch {
    }
  }

  return (
    <li style={{ opacity: updating || deleting ? 0.5 : 1 }}>
      {editing ? (
        <form onSubmit={handleSave}>
          <input type="number" name="duration" min="1" max="1440" defaultValue={session.duration} aria-label="Duration in minutes" required />
          <input name="activity" defaultValue={session.activity} aria-label="Activity" required />
          <input type="date" name="date" defaultValue={session.date.slice(0, 10)} aria-label="Date" required />
          <button>Save</button>{' '}
          <button type="button" onClick={() => setEditing(false)}>Cancel</button>
        </form>
      ) : (
        <>
          {session.date.slice(0, 10)} · {session.language.name} · {session.duration} min · {session.activity}{' '}
          <button onClick={() => setEditing(true)} disabled={updating || deleting}>Edit</button>{' '}
          <button onClick={handleDelete} disabled={updating || deleting}>Delete</button>
        </>
      )}
      {updateError && <p role="alert">Could not update session: {updateError.message}</p>}
      {deleteError && <p role="alert">Could not delete session: {deleteError.message}</p>}
    </li>
  )
}

export default function Sessions() {
  const [page, setPage] = useState(0)
  const { data, previousData, loading, error } = useQuery(GET_STUDY_SESSIONS, {
    variables: { limit: PAGE_SIZE, offset: page * PAGE_SIZE },
    fetchPolicy: 'cache-and-network',
  })
  const result = (data ?? previousData)?.studySessions
  const totalPages = result ? Math.max(1, Math.ceil(result.total / PAGE_SIZE)) : 1

  if (result && page > totalPages - 1) setPage(totalPages - 1)

  return (
    <section>
      <h2>Study sessions</h2>
      {error && <p role="alert">Error: {error.message}</p>}
      {!result && !error && <p>Loading...</p>}
      {result && (
        <div style={{ opacity: loading ? 0.5 : 1 }}>
          {result.total === 0 && <p>No study sessions yet.</p>}
          <ul>
            {result.items.map(session => <SessionRow key={session.id} session={session} />)}
          </ul>
          <button onClick={() => setPage(p => p - 1)} disabled={page === 0}>Prev</button>
          <span> Page {page + 1} of {totalPages} ({result.total} sessions) </span>
          <button onClick={() => setPage(p => p + 1)} disabled={!result.hasMore}>Next</button>
        </div>
      )}
    </section>
  )
}
