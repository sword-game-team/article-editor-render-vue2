export const observation = {
  question: 'Which mark do you see?', uncertain: 'Consult the manual.',
  options: [{ label: '', condition: 'The surface is dry.', nextStep: 'Try the cloth.', stop: 'Stop at a scratch.' }],
}

export const diagram = {
  image: { src: '/map.png', alt: 'Parts of the shelf', type: 'diagram', credit: 'Illustrator' },
  points: [
    { x: 0, y: 10, label: 'Edge', detail: 'Find the rim.', limit: '' },
    { x: 75, y: 100, label: 'Joint', detail: 'Find the seam.', limit: 'Wood only.' },
  ],
}

export const comparison = {
  dimensions: ['Time', 'Location'],
  methods: [{ name: 'Cloth', values: ['Short', 'Inside'] }, { name: 'Brush', values: ['Long'] }],
  recommendation: 'Choose by location.',
}

export const report = {
  baseline: 'Dry sample', variable: 'Damp cloth', conditions: 'Room temperature', repetitions: 'Three',
  result: 'The mark faded.', limits: 'One surface only.', verified: true,
  records: [{ label: 'Log book', url: '/log.pdf' }], photos: [{ src: '/sample.jpg', alt: 'Sample after wiping' }],
}

export const checklist = {
  groups: [{ title: 'Before use', items: [{ label: 'Check the label', criterion: 'Legible', exception: 'Damaged' }] }],
  stop: 'Stop if unknown.',
}

export const tips = {
  tips: [{ action: 'Read the manual', when: 'Before use', limit: 'Match the model first.', steps: 'Find the appendix.', alternative: 'Visit the maker.' }],
}

export function guide(kind: string, data: object, labels: Record<string, string> = {}) {
  return { type: 'lifeGuide', attrs: { kind, title: '', intro: '', sources: [], data, labels } }
}

export function article(...content: unknown[]) {
  return { type: 'doc', content }
}
