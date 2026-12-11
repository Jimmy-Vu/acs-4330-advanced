import { useQuery } from '@apollo/client/react'
import { ME } from './queries.js'
import Auth from './Auth.jsx'
import Languages from './Languages.jsx'
import SessionForm from './SessionForm.jsx'
import Sessions from './Sessions.jsx'

export default function App() {
  const { data, loading, error } = useQuery(ME)

  return (
    <main>
      <h1>Language Tracker</h1>
      <Auth />
      {loading && <p>Loading...</p>}
      {error && <p role="alert">Error: {error.message}</p>}
      {data?.me ? (
        <>
          <Languages />
          <SessionForm />
          <Sessions />
        </>
      ) : (
        !loading && <p>Log in or register to track your study sessions.</p>
      )}
    </main>
  )
}
