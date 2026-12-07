import protocol from '../../protocol/article-content-protocol-v1.json'
import type { LifeGuideAttrs, LifeGuideData } from './life-guide-types.js'
import { replaceImageBaseUrl } from './url.js'

const labelDefaults = new Map(
  protocol.documentSchema.definitions.lifeGuide.properties.attrs.oneOf.map(({ properties }) => [
    properties.kind.const,
    Object.entries(properties.labels.properties).map(([key, schema]) => [key, schema.default] as const),
  ]),
)

export function getLifeGuideLabels(attrs: LifeGuideAttrs): Record<string, string> {
  const overrides: Record<string, string | undefined> = attrs.labels ?? {}
  return Object.fromEntries((labelDefaults.get(attrs.kind) ?? []).map(([key, fallback]) =>
    [key, overrides[key]?.trim() || fallback]))
}

export function formatLifeGuideLabel(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(index|label|checked|total)\}/g, (token, key: string) =>
    String(values[key] ?? token))
}

export function lifeGuideLink(value: string): string | undefined {
  const url = value.trim()
  if (!url || /[\u0000-\u0020\u007f\\]/u.test(url)) return
  try {
    const { protocol } = new URL(url, 'https://article-content-renderer.invalid/')
    if (protocol === 'https:' || protocol === 'http:') return url
  } catch { /* Incomplete draft URL. */ }
}

/** Editorial references can also be plain chapter names or attachment identifiers. */
export function lifeGuideSourceLink(value: string): string | undefined {
  return /^(https?:\/\/|\/|\.\.?\/)/i.test(value.trim()) ? lifeGuideLink(value) : undefined
}

export function lifeGuideImage(value: string, imageBaseUrl: string): string | undefined {
  const url = replaceImageBaseUrl(value, imageBaseUrl)
  if (typeof url !== 'string') return
  if (/^data:image\/(?:png|jpeg|webp|gif|avif|bmp);base64,[a-z\d+/=]+$/i.test(url)) return url
  return lifeGuideLink(url)
}

export function canPublishLifeGuideTest(data: LifeGuideData['our_tests'], imageBaseUrl: string): boolean {
  return data.verified &&
    [data.baseline, data.variable, data.conditions, data.repetitions, data.result, data.limits]
      .every(value => value.trim().length > 0) &&
    data.records.length > 0 && data.records.every(record => lifeGuideLink(record.url)) &&
    data.photos.length > 0 && data.photos.every(photo => lifeGuideImage(photo.src, imageBaseUrl))
}
