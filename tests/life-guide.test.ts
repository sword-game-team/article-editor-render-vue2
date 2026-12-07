// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import Vue, { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import ArticleContentRenderer, { validateArticleDocument } from '../src'
import { article, checklist, comparison, diagram, guide, observation, report, tips } from './life-guide-fixtures'

const dispose: Array<() => void> = []
afterEach(() => { dispose.splice(0).forEach(cleanup => cleanup()) })

function renderArticle(document: unknown, strict = true) {
  const wrapper = mount(Vue.extend({
    render: h => h('article', [h(ArticleContentRenderer, { props: { document, strict } })]),
  }), { attachTo: window.document.body })
  dispose.push(() => wrapper.destroy())
  return wrapper.element as HTMLElement
}

async function click(target: HTMLElement) {
  target.click()
  await nextTick()
}

async function changeSelection(select: HTMLSelectElement, value: string) {
  select.value = value
  select.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
}

function visibleText(root: HTMLElement) {
  const copy = root.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[hidden], [aria-hidden="true"]').forEach(node => node.remove())
  return copy.textContent ?? ''
}

function button(root: HTMLElement, name: string) {
  const match = Array.from(root.querySelectorAll('button')).find(node => !node.closest('[hidden]') && node.textContent === name)
  if (!match) throw new Error('Visible button not found: ' + name)
  return match
}

describe('life guide reader', () => {
  it('moves through observation, condition, result and uncertain paths with per-card copy', async () => {
    const doc = article(guide('try_it_yourself', observation, { optionFallback: 'Choice {index}', restartButton: '  ' }))
    const root = renderArticle(doc)
    const observe = () => button(root, 'Choice 1')
    observe().focus()
    await click(observe())
    expect(visibleText(root)).toContain('The surface is dry.')
    expect(document.activeElement?.textContent).toContain('The surface is dry.')
    expect(document.activeElement).not.toBe(document.body)
    expect(visibleText(root)).not.toContain('Try the cloth.')
    await click(button(root, 'This applies'))
    expect(visibleText(root)).toContain('Try the cloth.')
    expect(visibleText(root)).toContain('Stop at a scratch.')
    await click(button(root, 'Choose again'))
    await click(observe())
    await click(button(root, 'Does not apply / unsure'))
    expect(visibleText(root)).toContain('Consult the manual.')
  })

  it('synchronizes numbered pins and the keyboard-accessible point list', async () => {
    const root = renderArticle(article(guide('visual_guide', diagram, { pointLabel: '{label} / {index}' })))
    expect(root.querySelector('img')?.alt).toBe('Parts of the shelf')
    const pins = root.querySelectorAll<HTMLButtonElement>('button[aria-label]')
    expect([...pins].map(pin => pin.getAttribute('aria-label'))).toEqual(['Edge / 1', 'Joint / 2'])
    const choices = [...root.querySelectorAll<HTMLButtonElement>('button')].filter(choice => !choice.hasAttribute('aria-label'))
    await click(pins[1]!)
    expect(choices[1]!.getAttribute('aria-pressed')).toBe('true')
    expect(visibleText(root)).toContain('Find the seam.')
    await click(choices[0]!)
    expect(pins[0]!.getAttribute('aria-pressed')).toBe('true')
    expect(visibleText(root)).not.toContain('Find the seam.')

    const withoutImage = renderArticle(article(guide('visual_guide', { ...diagram, image: { ...diagram.image, src: '' } })))
    expect(withoutImage.querySelector('img')).toBeNull()
    const joint = [...withoutImage.querySelectorAll('button')].find(choice => choice.textContent?.includes('Joint'))!
    await click(joint)
    expect(visibleText(withoutImage)).toContain('Find the seam.')
  })

  it('filters comparison rows while preserving column and row headers and missing values', async () => {
    const root = renderArticle(article(guide('method_comparison', comparison)))
    const select = root.querySelector('select')!
    expect(select.labels?.length).toBeTruthy()
    expect([...root.querySelectorAll('th[scope="col"]')].map(th => th.textContent)).toContain('Brush')
    expect(visibleText(root)).toContain('Short')
    const location = Array.from(select.options).find(option => option.textContent === 'Location')!
    await changeSelection(select, location.value)
    expect(visibleText(root)).not.toContain('Short')
    expect(visibleText(root)).toContain('Inside')
    expect(visibleText(root)).toContain('—')
    expect(root.querySelector('th[scope="row"]')).toBeTruthy()
    await changeSelection(select, select.options[0]!.value)
    expect(visibleText(root)).toContain('Short')
  })

  it('renders verified report disclosures and omits unverified or incomplete evidence', () => {
    const doc = article(
      guide('our_tests', report),
      guide('our_tests', { ...report, verified: false, result: 'Unverified result' }),
      guide('our_tests', { ...report, records: [], result: 'Unsubstantiated result' }),
      guide('our_tests', { ...report, photos: [{ alt: '', src: 'data:text/html,bad' }], result: 'Invalid photo' }),
    )
    const root = renderArticle(doc)
    expect(root.textContent).toContain(report.result)
    expect(root.textContent).toContain(report.limits)
    expect(root.textContent).not.toMatch(/Unverified result|Unsubstantiated result|Invalid photo/)
    expect([...root.querySelectorAll('details > summary')].map(s => s.textContent)).toEqual(['How we tested', 'Original records and photos'])
    expect(root.querySelector('a')?.getAttribute('href')).toBe('/log.pdf')
    expect(root.querySelector('img')?.alt).toBe('Sample after wiping')
  })

  it('keeps checklist progress independent per instance and outside the article data', async () => {
    const doc = article(...Array.from({ length: 2 }, () => guide('interactive_checklist', checklist, { progress: '{checked} of {total}' })))
    const initial = JSON.stringify(doc)
    const root = renderArticle(doc)
    const inputs = root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
    const progress = () => [...root.querySelectorAll('[role="status"]')].map(status => status.textContent)
    expect(inputs).toHaveLength(2)
    expect(inputs[0]!.labels?.[0]?.textContent).toContain('Check the label')
    expect(progress()).toEqual(['0 of 1', '0 of 1'])
    await click(inputs[0]!)
    expect(progress()).toEqual(['1 of 1', '0 of 1'])
    await click(button(root, 'Reset'))
    expect(inputs[0]!.checked).toBe(false)
    expect(progress()).toEqual(['0 of 1', '0 of 1'])
    expect(JSON.stringify(doc)).toBe(initial)
  })

  it('preserves progress on normal rerenders and resets it for a new article', async () => {
    const doc = article(guide('interactive_checklist', checklist))
    const props = Vue.observable({ document: doc, articleKey: 'one', resourceQuestionFooterText: '' })
    const view = mount(Vue.extend({ render: h => h('article', [h(ArticleContentRenderer, { props: { ...props } })]) }))
    dispose.push(() => view.destroy())
    const progress = () => view.find('[role="status"]').text()
    await view.find('input').setChecked(true)
    props.resourceQuestionFooterText = 'Changed'
    await nextTick()
    expect(progress()).toBe('Checked 1 / 1')
    props.articleKey = 'two'
    await nextTick()
    expect(progress()).toBe('Checked 0 / 1')
    await view.find('input').setChecked(true)
    props.document = article(guide('interactive_checklist', checklist))
    await nextTick()
    expect(progress()).toBe('Checked 0 / 1')
  })

  it('keeps tip limitations visible and displays source text and label overrides as plain text', async () => {
    const node = guide('practical_tips', tips, { details: 'More steps', sources: '<b>Sources</b>' })
    const sources = [
      { publisher: 'Maker', title: 'Manual', reference: 'Chapter 3', supports: 'Steps' },
      { publisher: 'Maker', title: 'Website', reference: '/manual', supports: 'Model' },
      { publisher: '', title: '', reference: 'javascript:void(0)', supports: '' },
    ]
    const root = renderArticle(article({ ...node, attrs: { ...node.attrs, sources } }))
    const panels = root.querySelectorAll('details')
    expect(panels).toHaveLength(2)
    expect(panels[0]!.textContent).not.toContain('Match the model first.')
    expect(root.textContent).toContain('Match the model first.')
    const details = panels[0]!.querySelector('summary')!
    expect(details.textContent).toBe('More steps')
    await click(details)
    expect(panels[0]!.open).toBe(true)
    expect(panels[0]!.textContent).toContain('Find the appendix.')
    expect(panels[1]!.querySelector('summary')?.textContent).toBe('<b>Sources</b>')
    expect(root.querySelector('summary b')).toBeNull()
    expect([...root.querySelectorAll('a')].map(a => a.getAttribute('href'))).toEqual(['/manual'])
  })

  it('omits a malformed guide in tolerant mode while keeping valid siblings', () => {
    const malformed = guide('interactive_checklist', { groups: [null], stop: 'Broken guide' })
    const doc = article(malformed, guide('practical_tips', tips))
    const tolerant = renderArticle(doc, false)
    expect(tolerant.querySelector('[role="alert"]')).toBeNull()
    expect(tolerant.textContent).toContain('Read the manual')
    expect(tolerant.textContent).not.toContain('Broken guide')
    expect(renderArticle(doc).querySelector('[role="alert"]')).toBeTruthy()
  })

  it('validates guide-specific fields and metadata, rejects out-of-range coordinates and unknown labels', () => {
    const validGuides = [
      guide('try_it_yourself', observation), guide('visual_guide', diagram), guide('method_comparison', comparison),
      guide('our_tests', report), guide('interactive_checklist', checklist), guide('practical_tips', tips),
    ]
    expect(validateArticleDocument({ ...article(...validGuides), used_components: validGuides.map(node => node.attrs.kind) }))
      .toEqual({ valid: true, issues: [] })
    for (const bad of [
      guide('visual_guide', { ...diagram, points: [{ ...diagram.points[0], x: 101 }] }),
      guide('visual_guide', diagram, { reset: 'Reset' }),
      guide('try_it_yourself', { ...observation, options: [{}] }),
      guide('practical_tips', checklist), guide('other', tips),
    ]) {
      const { valid, issues } = validateArticleDocument(article(bad))
      expect(valid).toBe(false)
      expect(issues.some(issue => issue.path.startsWith('/content/0'))).toBe(true)
    }
  })
})
