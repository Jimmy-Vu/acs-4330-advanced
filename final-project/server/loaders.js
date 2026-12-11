import DataLoader from 'dataloader'

export function createLoaders({ Language }) {
  return {
    languageById: new DataLoader(async (ids) => {
      const languages = await Language.find({ _id: { $in: ids } }).exec()
      const byId = new Map(languages.map(l => [l.id, l]))
      return ids.map(id => byId.get(id) ?? null)
    }),
  }
}
