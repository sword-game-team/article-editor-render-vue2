// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import Vue, { nextTick, type VNodeData } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import ArticleContentRenderer, {
  type AppGameCardClick, type AppGameCardNode, type AppGameLinkResolver, type ArticleDocument,
  validateArticleDocument,
} from '../src'
import Demo from '../demo/App.vue'
import { freezeDeep, paragraph, question } from './resource-fixtures'

const item = {
  id: 0, name: 'Atlas', category: 'Maps', rating: 0, version: '1.2', developer: 'Studio',
  icon: 'https://www.doitme.link/icon.png', banner: ' , /first.jpg , /second.jpg',
}
const card: AppGameCardNode = { type: 'appGameCard', attrs: { kind: 'app', item, labels: { developer: '团队' } } }
const article: ArticleDocument = freezeDeep({ type: 'doc', content: [card], used_components: ['app'] })

function renderCard(document: unknown, props = {}, on: VNodeData['on'] = {}) {
  return mount(Vue.extend({ render: h => h('article', [
    h(ArticleContentRenderer, { props: { document, strict: true, ...props }, on }),
  ]) }))
}

describe('appGameCard', () => {
  it('reads saved details and resolves each caption and image independently', () => {
    expect(validateArticleDocument(article)).toEqual({ valid: true, issues: [] })
    const wrapper = renderCard(article, { imageBaseUrl: '/assets', appGameCardLabels: { rating: '评分', developer: '开发者' } })
    expect(wrapper.text()).toContain('Atlas')
    expect(wrapper.text()).toContain('Maps')
    expect(wrapper.findAll('dt').wrappers.map(label => label.text())).toEqual(['评分', 'Version', '团队'])
    expect(wrapper.findAll('dd').wrappers.map(value => value.text())).toEqual(['0 ★', '1.2', 'Studio'])
    expect(wrapper.findAll('img').wrappers.map(image => image.attributes('src'))).toEqual(['/assets/icon.png', '/first.jpg'])
    expect(wrapper.find('a').exists()).toBe(false)
    wrapper.destroy()
  })

  it('resolves during reactive rendering and emits a cancellable native click with a snapshot', async () => {
    const state = Vue.observable({ prefix: '/apps' })
    const resolve: AppGameLinkResolver = (data, kind) => kind === 'app' ? state.prefix + '/' + data.id : null
    const click = vi.fn((payload: AppGameCardClick) => payload.event.preventDefault())
    const wrapper = renderCard(article, { resolveAppGameLink: resolve }, { 'app-game-click': click })
    const link = wrapper.find('a')
    expect(link.text()).toBe('View App')
    expect(link.attributes('href')).toBe('/apps/0')
    state.prefix = '/zh/apps'
    await nextTick()
    expect(link.attributes('href')).toBe('/zh/apps/0')
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    expect(link.element.dispatchEvent(event)).toBe(false)
    expect(click).toHaveBeenCalledTimes(1)
    expect(click.mock.calls[0][0]).toMatchObject({ item, kind: 'app', href: '/zh/apps/0', event })
    expect(click.mock.calls[0][0].item).not.toBe(item)
    wrapper.destroy()
  })

  it('skips resolution for unselected and hidden cards and omits empty URLs', () => {
    const resolve = vi.fn(() => ' ')
    const wrapper = renderCard({ type: 'doc', content: [
      { type: 'appGameCard', attrs: { kind: 'game' } }, card, question('gate'), card,
    ] }, { resolveAppGameLink: resolve })
    expect(wrapper.text()).toContain('待选择游戏')
    expect(wrapper.findAll('[data-node-type="appGameCard"]')).toHaveLength(2)
    expect(resolve).toHaveBeenCalledTimes(1)
    expect(wrapper.find('a').exists()).toBe(false)
    wrapper.destroy()
  })

  it('reports unsafe URLs and resolver failures while preserving valid card content', async () => {
    const document = { type: 'doc', content: [{ ...card, attrs: {
      ...card.attrs, displayImage: 'data:text/html,hello', item: { ...item, icon: 'javascript:void(0)' },
    } }] }
    const errors = vi.fn()
    const wrapper = renderCard(document, { resolveAppGameLink: () => 'javascript:void(0)' }, { 'render-error': errors })
    await nextTick()
    expect(wrapper.find('a,img').exists()).toBe(false)
    for (const path of ['/content/0', '/content/0/attrs/displayImage', '/content/0/attrs/item/icon']) {
      expect(errors).toHaveBeenCalledWith(expect.objectContaining({ code: 'UNSAFE_URL', path }))
    }
    wrapper.destroy()
    const failed = renderCard(article, { resolveAppGameLink: () => { throw Error('missing route') } }, { 'render-error': errors })
    await nextTick()
    expect(failed.text()).toContain('Atlas')
    expect(failed.find('a').exists()).toBe(false)
    expect(errors).toHaveBeenCalledWith(expect.objectContaining({ code: 'LINK_RESOLUTION_FAILED', path: '/content/0' }))
    failed.destroy()
  })

  it('keeps valid siblings in tolerant mode and validates component metadata', () => {
    const malformed = { type: 'doc', content: [
      { type: 'appGameCard', attrs: { kind: 'game', item: { id: ' ' } } }, paragraph('after'),
    ] }
    expect(validateArticleDocument(malformed).issues).toContainEqual(expect.objectContaining({
      code: 'MISSING_PROPERTY', path: '/content/0/attrs/item/name',
    }))
    const strict = renderCard(malformed)
    expect(strict.find('[role="alert"]').exists()).toBe(true)
    strict.destroy()
    const tolerant = renderCard(malformed, { strict: false })
    expect(tolerant.text()).toBe('after')
    tolerant.destroy()
    for (const ids of [['app', 'app'], ['other'], 'app']) {
      expect(validateArticleDocument({ ...article, used_components: ids }).valid).toBe(false)
    }
    expect(validateArticleDocument({ type: 'doc', content: [card] }).valid).toBe(true)
  })
})

describe('app/game card demo', () => {
  it('updates the two sets of captions with the applied article JSON', async () => {
    const demo = mount(Demo, { propsData: { cardDemo: true } })
    const input = demo.findComponent({ name: 'JsonDocumentInput' })
    const textarea = input.find('textarea')
    const sample: { content: AppGameCardNode[] } = JSON.parse((textarea.element as HTMLTextAreaElement).value)
    expect(sample.content[0].attrs.labels).toEqual({ rating: '评分', version: '版本', developer: '开发者' })
    sample.content[0].attrs.labels = { rating: '用户评分', version: '发行版本', developer: '发行商' }
    sample.content[1].attrs.labels = { developer: '制作团队' }
    await textarea.setValue(JSON.stringify(sample))
    await input.find('button').trigger('click')
    expect(demo.findAll('[data-node-type="appGameCard"] dt').wrappers.map(term => term.text())).toEqual([
      '用户评分', '发行版本', '发行商', 'Rating', 'Version', '制作团队',
    ])
    demo.destroy()
  })

  it('applies and resets a custom detail route and keeps the last working function on syntax errors', async () => {
    const demo = mount(Demo, { propsData: { cardDemo: true } })
    const editor = demo.find('[aria-label="自定义卡片跳转链接"]')
    const input = editor.find('textarea')
    const apply = editor.findAll('button').wrappers.find(button => button.text() === '应用回调')!
    const restore = editor.findAll('button').wrappers.find(button => button.text() === '恢复示例')!
    const appLink = () => demo.find('[data-kind="app"] a')
    const gameLink = () => demo.find('[data-kind="game"] a')
    expect(appLink().attributes('href')).toBe('/catalog/apps/42')
    expect(gameLink().text()).toBe('View Game')
    await input.setValue('(item, kind) => kind === "app" ? "/store?id=" + item.id : null')
    await apply.trigger('click')
    expect(appLink().attributes('href')).toBe('/store?id=42')
    expect(gameLink().exists()).toBe(false)
    await appLink().trigger('click')
    expect(demo.find('#article-button-result').text()).toContain('/store?id=42')
    await input.setValue('function (')
    await apply.trigger('click')
    expect(editor.find('[role="alert"]').exists()).toBe(true)
    expect(appLink().attributes('href')).toBe('/store?id=42')
    await restore.trigger('click')
    expect(gameLink().attributes('href')).toBe('/catalog/games/grid-maze')
    demo.destroy()
  })
})
