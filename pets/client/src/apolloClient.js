import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client'
import { SetContextLink } from '@apollo/client/link/context'
import { relayStylePagination } from '@apollo/client/utilities'

const httpLink = new HttpLink({ uri: 'http://localhost:4000/' })

const authLink = new SetContextLink(({ headers }) => {
  const token = localStorage.getItem('token')
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  }
})

const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          // Merge pages into one list. Each species keeps its own list.
          petsConnection: relayStylePagination(['species']),
        },
      },
    },
  }),
})

export default client
