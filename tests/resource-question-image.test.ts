// @vitest-environment jsdom
import Vue, { nextTick } from 'vue'
import { mount, type Wrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ArticleContentRenderer, { validateArticleDocument, type ArticleDocument, type ResourceQuestionImage } from '../src'
import { validateDocumentSchema } from '../src/protocols/v1/schema'
import { freezeDeep, paragraph, question } from './resource-fixtures'

const wrappers: Wrapper<Vue>[] = []
const imagePath = '/content/5/attrs/image'
function articleWithImage(image: unknown): ArticleDocument {
  const q = question('image-question', 'answer')
  q.attrs.image = image as ResourceQuestionImage
  return { type: 'doc', content: [
    ...Array.from({ length: 5 }, (_, index) => paragraph(`intro-${index}`)), q, paragraph('answer'),
  ] }
}
function render(article: ArticleDocument, props = {}) {
  const selected = vi.fn()
  const errors = vi.fn()
  const wrapper = mount(Vue.extend({ render: (h) => h('article', [h(ArticleContentRenderer, {
    props: { document: article, strict: true, ...props },
    on: { 'option-select': selected, 'render-error': errors },
  })]) }))
  wrappers.push(wrapper)
  return { wrapper, selected, errors }
}
afterEach(() => { wrappers.splice(0).forEach((wrapper) => wrapper.destroy()) })

describe('resource question image snapshots', () => {
  it('accepts the reported image shape at content/5, renders before the title and preserves option events', async () => {
    const image = {
      alt: 'あなたの寝つきタイプをチェック',
      src: 'https://asserts.gameseeks.com/icon/301b5a6278d60ef31ea0c1e1dfa78919b6469d49b725900c06ef08ea6babac54.png',
    }
    const article = freezeDeep(articleWithImage(image))
    const original = JSON.stringify(article)
    expect(validateDocumentSchema(article)).toEqual([])
    expect(validateArticleDocument(article)).toEqual({ valid: true, issues: [] })
    const { wrapper, selected } = render(article, { resourceQuestionFooterText: '请选择后继续。' })
    const group = wrapper.find('[data-question-id="image-question"]')
    expect(group.element.tagName).toBe('DIV')
    expect(group.attributes()).toMatchObject({ role: 'group', 'aria-label': 'Question image-question' })
    expect(group.find('fieldset,legend').exists()).toBe(false)
    expect(group.element.children[0].tagName).toBe('IMG')
    expect(Array.from(group.element.children).map((element) => element.className)).toEqual([
      'acp-resource-question__image', 'acp-resource-question__title', 'acp-resource-question__description',
      'acp-resource-question__options', 'acp-resource-question__footer',
    ])
    expect(group.find('.acp-resource-question__title').text()).toBe('Question image-question')
    expect(group.find('.acp-resource-question__description').text()).toBe('Saved description')
    expect(group.find('.acp-resource-question__footer').text()).toBe('请选择后继续。')
    expect(group.find('img').attributes()).toMatchObject(image)
    expect(wrapper.find('[data-anchor-id="answer"]').exists()).toBe(false)
    await group.find('button').trigger('click')
    expect(selected).toHaveBeenCalledTimes(1)
    expect(selected.mock.lastCall![0].option).toEqual({ id: 'stable-a', label: 'Same label', targetAnchorId: 'answer' })
    expect(JSON.stringify(article)).toBe(original)
  })

  it.each([
    '/question.png', 'images/question.png', '//cdn.example.com/question.png',
    'https://example.com/question.png', 'HTTP://example.com/question.png',
    'data:image/png;base64,aGVsbG8=',
  ])('validates and renders a protocol-supported image source %s', (src) => {
    const article = articleWithImage({ src })
    expect(validateDocumentSchema(article)).toEqual([])
    expect(validateArticleDocument(article).valid).toBe(true)
    expect(render(article).wrapper.find('img').attributes()).toMatchObject({ src, alt: '' })
  })

  it('preserves dimensions and text attributes and applies imageBaseUrl to question images', () => {
    const article = articleWithImage({ src: 'https://www.doitme.link/question.png', alt: '<b>Alt</b>', title: '<i>Title</i>', width: 800, height: 400 })
    expect(validateArticleDocument(article).valid).toBe(true)
    const { wrapper } = render(article, { imageBaseUrl: 'https://cdn.example.com/content/' })
    expect(wrapper.find('img').attributes()).toMatchObject({ src: 'https://cdn.example.com/content/question.png', alt: '<b>Alt</b>', title: '<i>Title</i>', width: '800', height: '400' })
    expect(wrapper.find('b,i').exists()).toBe(false)
  })

  it.each([
    null, '/question.png', {}, { src: '' }, { src: '/question.png', alt: null },
    { src: '/question.png', title: 123 }, { src: '/question.png', width: 0 },
    { src: '/question.png', height: 10001 }, { src: '/question.png', width: 1.5 },
    { src: '/question.png', onerror: 'alert(1)' },
  ])('rejects invalid image attributes %j with a precise issue path', (image) => {
    const article = articleWithImage(image)
    expect(validateDocumentSchema(article).length).toBeGreaterThan(0)
    const validation = validateArticleDocument(article)
    expect(validation.valid).toBe(false)
    expect(validation.issues.some((issue) => issue.path.startsWith(imagePath))).toBe(true)
    expect(render(article).wrapper.find('img').exists()).toBe(false)
  })

  it.each(['javascript:alert(1)', 'data:text/html;base64,aGVsbG8=', 'data:image/svg+xml;base64,aGVsbG8=', 'blob:https://example.com/image', 'https://example.com/a b.png', 'https://example.com/\\image.png'])('rejects unsafe or out-of-protocol image sources %s', (src) => {
    const article = articleWithImage({ src })
    expect(validateDocumentSchema(article).length).toBeGreaterThan(0)
    expect(validateArticleDocument(article).issues).toContainEqual(expect.objectContaining({ code: 'UNSAFE_URL', path: `${imagePath}/src` }))
    expect(render(article).wrapper.find('img').exists()).toBe(false)
  })

  it('omits unsafe rewritten URLs and reports the question image path', async () => {
    const article = articleWithImage({ src: 'https://www.doitme.link/question.png' })
    const { wrapper, errors } = render(article, { imageBaseUrl: 'javascript:alert(1)' })
    await nextTick()
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(true)
    expect(errors).toHaveBeenCalledWith(expect.objectContaining({ code: 'UNSAFE_URL', path: `${imagePath}/src` }))
  })
})
