export default function resolveAppGameLink(item, kind, catalogPath = '/catalog') {
  const prefix = catalogPath.trim()
  if (!prefix) return null

  const section = kind === 'app' ? 'apps' : 'games'
  const id = encodeURIComponent(String(item.id))
  return `${prefix.replace(/\/+$/, '')}/${section}/${id}`
}
