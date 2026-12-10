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
import { createLoaders } from './loaders.js'

await mongoose.connect(process.env.MONGO_URI)
console.log('Connected to MongoDB')

const schema = makeExecutableSchema({ typeDefs, resolvers })
const models = { Pet, Shelter, User }

const app = express()
const httpServer = createServer(app)

const wsServer = new WebSocketServer({ server: httpServer, path: '/graphql' })
const wsCleanup = useServer(
  {
    schema,
    context: async (ctx) => ({
      user: getUserFromToken(ctx.connectionParams?.authorization),
      ...models,
      loaders: createLoaders(models),
    }),
  },
  wsServer
)

const server = new ApolloServer({
  schema,
  plugins: [
    ApolloServerPluginDrainHttpServer({ httpServer }),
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
    context: async ({ req }) => ({
      user: getUserFromToken(req.headers.authorization),
      ...models,
      loaders: createLoaders(models),
    }),
  })
)

const PORT = process.env.PORT || 4000
httpServer.listen(PORT, () => {
  console.log(`Server ready at http://localhost:${PORT}/graphql`)
})
