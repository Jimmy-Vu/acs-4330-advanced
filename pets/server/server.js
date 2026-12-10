import { ApolloServer } from '@apollo/server'
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer'
import { expressMiddleware } from '@as-integrations/express5'
import { makeExecutableSchema } from '@graphql-tools/schema'
import { useServer } from 'graphql-ws/use/ws'
import { WebSocketServer } from 'ws'
import { createServer } from 'http'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import 'dotenv/config'
import typeDefs from './schema.js'
import resolvers from './resolvers.js'
import Pet from './models/Pet.js'
import Shelter from './models/Shelter.js'
import User from './models/User.js'
import { getUserFromToken } from './auth.js'

await mongoose.connect(process.env.MONGO_URI)
console.log('Connected to MongoDB')

// One schema, shared by the HTTP server and the WebSocket server
const schema = makeExecutableSchema({ typeDefs, resolvers })
const models = { Pet, Shelter, User }

const app = express()
const httpServer = createServer(app)

// WebSocket server for subscriptions
const wsServer = new WebSocketServer({ server: httpServer, path: '/graphql' })
const wsCleanup = useServer(
  {
    schema,
    // Runs once per WebSocket connection
    context: async (ctx) => ({
      user: getUserFromToken(ctx.connectionParams?.authorization),
      ...models,
    }),
  },
  wsServer
)

// Apollo Server for queries and mutations
const server = new ApolloServer({
  schema,
  plugins: [
    // Shut down the HTTP server cleanly
    ApolloServerPluginDrainHttpServer({ httpServer }),
    // Shut down the WebSocket server cleanly
    {
      async serverWillStart() {
        return {
          async drainServer() {
            await wsCleanup.dispose()
          },
        }
      },
    },
  ],
})

await server.start()

app.use(
  '/graphql',
  cors(),
  express.json(),
  expressMiddleware(server, {
    // Runs once per HTTP request
    context: async ({ req }) => ({
      user: getUserFromToken(req.headers.authorization),
      ...models,
    }),
  })
)

const PORT = process.env.PORT || 4000
httpServer.listen(PORT, () => {
  console.log(`Server ready at http://localhost:${PORT}/graphql`)
})
