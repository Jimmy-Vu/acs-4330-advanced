import { useState } from 'react'
import { gql } from '@apollo/client'
import { useQuery, useMutation } from '@apollo/client/react'
import { GET_LANGUAGES, ADD_LANGUAGE } from './queries.js'

export default function Languages() {
  const { data, loading, error } = useQuery(GET_LANGUAGES)
  const [addLanguage, { loading: adding, error: addError }] = useMutation(ADD_LANGUAGE, {
    update(cache, { data }) {
      cache.modify({
        fields: {
          languages(existing = [], { readField }) {
            if (existing.some(ref => readField('id', ref) === data.addLanguage.id)) return existing
            const newRef = cache.writeFragment({
              data: data.addLanguage,
              fragment: gql`
                fragment NewLanguage on Language {
                  id
                  name
                  goalHours
                }
              `,
            })
            return [...existing, newRef]
          },
        },
      })
    },
  })
  const [name, setName] = useState('')
  const [goalHours, setGoalHours] = useState('100')

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await addLanguage({ variables: { name, goalHours: Number(goalHours) } })
      setName('')
    } catch {
    }
  }

  return (
    <section>
      <h2>Languages</h2>
      <form onSubmit={handleSubmit}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Language" required />
        <input
          type="number"
          min="1"
          value={goalHours}
          onChange={e => setGoalHours(e.target.value)}
          aria-label="Goal hours"
          required
        />
        <button disabled={adding}>Add language</button>
      </form>
      {addError && <p role="alert">Could not add language: {addError.message}</p>}
      {loading && <p>Loading...</p>}
      {error && <p role="alert">Error: {error.message}</p>}
      <ul>
        {data?.languages.map(language => (
          <li key={language.id}>{language.name} (goal: {language.goalHours} hours)</li>
        ))}
      </ul>
      {data?.languages.length === 0 && <p>No languages yet. Add one to start logging sessions.</p>}
    </section>
  )
}
