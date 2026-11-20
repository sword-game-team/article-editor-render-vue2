import type { VNode } from 'vue'
import { replaceImageBaseUrl, sanitizeUrl } from '../../core/url.js'
import type { AppGameCardNode, AppGameData, AppGameKind } from '../../types.js'
import type { RenderContext } from '../types.js'

const fields = ['rating', 'version', 'developer'] as const
const defaultLabels = { rating: 'Rating', version: 'Version', developer: 'Developer' }

function cardImageUrl(value: string | undefined, path: string, context: RenderContext) {
  if (!value?.trim()) return null
  const url = sanitizeUrl(replaceImageBaseUrl(value, context.imageBaseUrl), 'image')
  if (!url) context.reportIssue({
    code: 'UNSAFE_URL', path, nodeType: 'appGameCard', message: 'Invalid card image URL.',
  })
  return url
}

function cardLink(item: Readonly<AppGameData>, kind: AppGameKind, path: string, context: RenderContext) {
  if (!context.resolveAppGameLink) return null
  try {
    const result = context.resolveAppGameLink(item, kind)
    if (!result?.trim()) return null
    const href = sanitizeUrl(result, 'link')
    if (!href) context.reportIssue({
      code: 'UNSAFE_URL', path, nodeType: 'appGameCard', message: 'Invalid card detail URL.',
    })
    return href
  } catch (error) {
    context.reportIssue({
      code: 'LINK_RESOLUTION_FAILED', path, nodeType: 'appGameCard',
      message: 'The app/game link resolver failed: ' + String(error),
    })
    return null
  }
}

export function renderAppGameCard({ attrs }: AppGameCardNode, path: string, context: RenderContext): VNode {
  const h = context.createElement
  const { kind, labels, displayImage } = attrs
  const item = attrs.item && Object.freeze({ ...attrs.item })
  const kindLabel = kind === 'app' ? '应用' : '游戏'
  const icon = cardImageUrl(item?.icon, path + '/attrs/item/icon', context)
  const banner = cardImageUrl(
    displayImage ?? item?.banner?.split(',').find(url => url.trim()),
    path + (displayImage ? '/attrs/displayImage' : '/attrs/item/banner'),
    context,
  )
  const info = [
    h('div', { class: 'acp-app-game-card__heading' }, [
      icon && h('img', { class: 'acp-app-game-card__icon', attrs: { src: icon, alt: '' } }),
      h('div', [
        h('strong', item?.name ?? '待选择' + kindLabel),
        item?.category && h('small', item.category),
      ]),
    ]),
  ]

  if (item) {
    const details = fields.map(field => {
      const value = item[field]
      const present = value != null && value !== ''
      return h('div', { key: field }, [
        h('dt', labels?.[field] ?? context.appGameCardLabels?.[field] ?? defaultLabels[field]),
        h('dd', [
          present ? String(value) : '—',
          field === 'rating' && present && h('span', { attrs: { 'aria-hidden': 'true' } }, ' ★'),
        ]),
      ])
    })
    info.push(h('dl', { class: 'acp-app-game-card__details' }, details))

    const href = cardLink(item, kind, path, context)
    if (href) {
      info.push(h('a', {
        class: 'acp-app-game-card__link',
        attrs: { href },
        on: { click: (event: MouseEvent) => context.emitAppGameClick({ item, kind, href, event }) },
      }, kind === 'app' ? 'View App' : 'View Game'))
    }
  }

  return h('section', {
    class: 'acp-app-game-card',
    attrs: { 'data-node-type': 'appGameCard', 'data-kind': kind },
  }, [
    h('div', { class: 'acp-app-game-card__info' }, info),
    banner && h('img', {
      class: 'acp-app-game-card__banner',
      attrs: { src: banner, alt: (item?.name ?? kindLabel) + '展示图' },
    }),
  ])
}
