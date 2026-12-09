import { useState } from 'react'
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { LOGIN, REGISTER, ME } from './queries.js'

export default function Auth() {
  const client = useApolloClient()
  const { data } = useQuery(ME)
  const [login, { error: loginError }] = useMutation(LOGIN)
  const [register, { error: registerError }] = useMutation(REGISTER)
  const [mode, setMode] = useState('login') // 'login' or 'register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const mutate = mode === 'login' ? login : register
      const { data } = await mutate({ variables: { email, password } })
      localStorage.setItem('token', data[mode].token)
      setEmail('')
      setPassword('')
      await client.resetStore() // refetch everything as the new user
    } catch {
      // error is shown below
    }
  }

  const handleLogout = async () => {
    localStorage.removeItem('token')
    await client.resetStore() // clear cached data from the old user
  }

  if (data?.me) {
    return (
      <p>
        Logged in as {data.me.email} ({data.me.role}){' '}
        <button onClick={handleLogout}>Log out</button>
      </p>
    )
  }

  const error = mode === 'login' ? loginError : registerError

  return (
    <form onSubmit={handleSubmit}>
      <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" required />
      <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" required />
      <button>{mode === 'login' ? 'Log in' : 'Register'}</button>{' '}
      <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? 'Need an account? Register' : 'Have an account? Log in'}
      </button>
      {error && <p role="alert">{error.message}</p>}
    </form>
  )
}
