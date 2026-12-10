import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client'
import { SetContextLink } from '@apollo/client/link/context'
import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { relayStylePagination } from '@apollo/client/utilities'
import { createClient } from 'graphql-ws'
import { OperationTypeNode } from 'graphql'

const authHeader = () => {
  const token = localStorage.getItem('token')
  return token ? `Bearer ${token}` : ''
}

const httpLink = new HttpLink({ uri: 'http://localhost:4000/graphql' })

const authLink = new SetContextLink(({ headers }) => ({
  headers: { ...headers, authorization: authHeader() },
}))

const wsLink = new GraphQLWsLink(
  createClient({
    url: 'ws://localhost:4000/graphql',
    // Sent once, when the WebSocket connects. Our subscriptions are public, so a login
    // after that does not need a reconnect.
    connectionParams: () => ({ authorization: authHeader() }),
  })
)

const splitLink = ApolloLink.split(
  ({ operationType }) => operationType === OperationTypeNode.SUBSCRIPTION,
  wsLink, // true  → WebSocket
  authLink.concat(httpLink) // false → HTTP with auth header
)

const client = new ApolloClient({
  link: splitLink,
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
