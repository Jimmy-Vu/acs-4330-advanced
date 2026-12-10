import DataLoader from 'dataloader'

export function createLoaders({ Pet, Shelter, User }) {
  return {
    shelterById: new DataLoader(async (ids) => {
      const shelters = await Shelter.find({ _id: { $in: ids } }).exec()
      const byId = new Map(shelters.map(s => [s.id, s]))
      return ids.map(id => byId.get(id) ?? null)
    }),

    userById: new DataLoader(async (ids) => {
      const users = await User.find({ _id: { $in: ids } }).exec()
      const byId = new Map(users.map(u => [u.id, u]))
      return ids.map(id => byId.get(id) ?? null)
    }),

    petsByShelterId: new DataLoader(async (shelterIds) => {
      const pets = await Pet.find({ shelterId: { $in: shelterIds } }).exec()
      const groups = new Map(shelterIds.map(id => [id, []]))
      for (const pet of pets) {
        groups.get(pet.shelterId.toString())?.push(pet)
      }
      return shelterIds.map(id => groups.get(id))
    }),
  }
}
