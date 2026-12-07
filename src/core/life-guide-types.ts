export interface LifeGuideSource {
  publisher: string
  title: string
  reference: string
  supports: string
}

export interface LifeGuideData {
  try_it_yourself: {
    question: string
    uncertain: string
    options: { label: string; condition: string; nextStep: string; stop: string }[]
  }
  visual_guide: {
    image: { src: string; alt: string; type: 'photo' | 'diagram'; credit: string }
    points: { x: number; y: number; label: string; detail: string; limit: string }[]
  }
  method_comparison: {
    dimensions: string[]
    methods: { name: string; values: string[] }[]
    recommendation: string
  }
  our_tests: {
    baseline: string
    variable: string
    conditions: string
    repetitions: string
    result: string
    limits: string
    records: { label: string; url: string }[]
    photos: { alt: string; src: string }[]
    verified: boolean
  }
  interactive_checklist: {
    groups: { title: string; items: { label: string; criterion: string; exception: string }[] }[]
    stop: string
  }
  practical_tips: {
    tips: { action: string; when: string; limit: string; steps: string; alternative: string }[]
  }
}

export type LifeGuideKind = keyof LifeGuideData

interface LifeGuideLabelKeys {
  try_it_yourself: 'condition' | 'nextStep' | 'stop' | 'uncertainHeading' | 'optionFallback' |
    'uncertainButton' | 'confirmButton' | 'declineButton' | 'restartButton' | 'uncertainFallback'
  visual_guide: 'pointLabel' | 'pointGroup' | 'diagram' | 'photo' | 'limit'
  method_comparison: 'dimension' | 'allDimensions' | 'recommendation' | 'emptyValue'
  our_tests: 'result' | 'limits' | 'method' | 'baseline' | 'variable' | 'conditions' | 'repetitions' | 'evidence'
  interactive_checklist: 'stop' | 'criterion' | 'exception' | 'progress' | 'reset'
  practical_tips: 'when' | 'limit' | 'steps' | 'alternative' | 'details'
}

export type LifeGuideLabels<K extends LifeGuideKind = LifeGuideKind> =
  Partial<Record<'componentName' | 'sources' | LifeGuideLabelKeys[K], string>>

export type LifeGuideAttrs<K extends LifeGuideKind = LifeGuideKind> = {
  [Kind in K]: {
    kind: Kind
    title: string
    intro: string
    sources: LifeGuideSource[]
    data: LifeGuideData[Kind]
    labels?: LifeGuideLabels<Kind>
  }
}[K]

export interface LifeGuideNode<K extends LifeGuideKind = LifeGuideKind> {
  type: 'lifeGuide'
  attrs: LifeGuideAttrs<K>
}
