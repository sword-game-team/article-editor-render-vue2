import protocol from '../../protocol/article-content-protocol-v1.json'

const sourcePattern = new RegExp(protocol.documentSchema.definitions.resourceQuestionImage.properties.src.pattern)

/** Keep question image URLs aligned with their schema, including the allowed raster data URLs. */
export function sanitizeResourceQuestionImageUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !sourcePattern.test(value)) return null
  try {
    const url = new URL(value, 'https://article-content-renderer.invalid/')
    return ['http:', 'https:', 'data:'].includes(url.protocol) ? value : null
  } catch {
    return null
  }
}
