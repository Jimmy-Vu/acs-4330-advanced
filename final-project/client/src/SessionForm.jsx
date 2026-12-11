import { useState } from 'react'
import { useQuery, useMutation } from '@apollo/client/react'
import { GET_LANGUAGES, ADD_STUDY_SESSION } from './queries.js'

export default function SessionForm() {
  const { data } = useQuery(GET_LANGUAGES)
  const [addSession, { loading, error }] = useMutation(ADD_STUDY_SESSION, {
    refetchQueries: ['GetStudySessions'],
  })
  const [languageId, setLanguageId] = useState('')
  const [duration, setDuration] = useState('30')
  const [activity, setActivity] = useState('')
  const [date, setDate] = useState(() => new Date().toLocaleDateString('en-CA'))

  const languages = data?.languages ?? []

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await addSession({
        variables: {
          languageId: languageId || languages[0].id,
          duration: Number(duration),
          activity,
          date,
        },
      })
      setActivity('')
    } catch {
    }
  }

  return (
    <section>
      <h2>Log a study session</h2>
      {languages.length === 0 ? (
        <p>Add a language first.</p>
      ) : (
        <form onSubmit={handleSubmit}>
          <select value={languageId || languages[0].id} onChange={e => setLanguageId(e.target.value)} aria-label="Language">
            {languages.map(language => (
              <option key={language.id} value={language.id}>{language.name}</option>
            ))}
          </select>
          <input
            type="number"
            min="1"
            max="1440"
            value={duration}
            onChange={e => setDuration(e.target.value)}
            aria-label="Duration in minutes"
            required
          />
          <input value={activity} onChange={e => setActivity(e.target.value)} placeholder="Activity" required />
          <input type="date" value={date} onChange={e => setDate(e.target.value)} aria-label="Date" required />
          <button disabled={loading}>Add session</button>
        </form>
      )}
      {error && <p role="alert">Could not add session: {error.message}</p>}
    </section>
  )
}
