<script setup lang="ts">
import { computed, defineComponent, h, nextTick, ref, watch } from 'vue'
import type { LifeGuideAttrs } from '../core/life-guide-types.js'
import {
  formatLifeGuideLabel, getLifeGuideLabels, lifeGuideImage, lifeGuideLink, lifeGuideSourceLink,
} from '../core/life-guide.js'

const props = defineProps<{
  guide: LifeGuideAttrs
  imageBaseUrl: string
  documentIdentity: unknown
}>()

const GuideDetail = defineComponent({
  name: 'LifeGuideDetail',
  props: {
    label: { type: String, required: true },
    text: { type: String, required: true },
  },
  setup(fields) {
    return () => fields.text.trim()
      ? h('div', { class: 'acp-life-guide__detail' }, [h('strong', fields.label), h('span', fields.text)])
      : null
  },
})

const labels = computed(() => getLifeGuideLabels(props.guide))
const step = ref<'choice' | 'condition' | 'result' | 'uncertain'>('choice')
const selectedObservation = ref(0)
const activePoint = ref(0)
const dimension = ref('')
const checked = ref<string[]>([])
const session = ref(0)
const stepPanel = ref<HTMLElement | null>(null)
const option = computed(() => props.guide.kind === 'try_it_yourself'
  ? props.guide.data.options[selectedObservation.value] : undefined)
const point = computed(() => props.guide.kind === 'visual_guide'
  ? props.guide.data.points[activePoint.value] : undefined)
const guideImage = computed(() => props.guide.kind === 'visual_guide'
  ? lifeGuideImage(props.guide.data.image.src, props.imageBaseUrl) : undefined)
const shownDimensions = computed(() => props.guide.kind === 'method_comparison'
  ? props.guide.data.dimensions.map((name, index) => ({ name, index }))
    .filter(row => !dimension.value || dimension.value === String(row.index)) : [])
const taskCount = computed(() => props.guide.kind === 'interactive_checklist'
  ? props.guide.data.groups.reduce((sum, group) => sum + group.items.length, 0) : 0)
const sources = computed(() => props.guide.sources.map(source => ({
  ...source,
  name: [source.publisher, source.title].filter(value => value.trim()).join(' · '),
  href: lifeGuideSourceLink(source.reference),
})))

function optionLabel(label: string, index: number) {
  return label.trim() || formatLifeGuideLabel(labels.value.optionFallback, { index: index + 1 })
}

function changeStep(next: typeof step.value, index?: number) {
  if (index !== undefined) selectedObservation.value = index
  step.value = next
  nextTick(() => stepPanel.value?.focus())
}

function resetSession() {
  step.value = 'choice'
  selectedObservation.value = 0
  activePoint.value = 0
  dimension.value = ''
  checked.value = []
  // Remount native disclosures when a different document or guide occupies this location.
  session.value++
}
watch([() => props.guide, () => props.documentIdentity], resetSession)
</script>

<template>
  <section :key="session" class="acp-life-guide" data-node-type="lifeGuide" :data-kind="guide.kind">
    <header>
      <small v-if="guide.title.trim()">{{ labels.componentName }}</small>
      <h3>{{ guide.title.trim() || labels.componentName }}</h3>
    </header>
    <p v-if="guide.intro.trim()">{{ guide.intro }}</p>

    <div v-if="guide.kind === 'try_it_yourself'" ref="stepPanel" tabindex="-1" :data-guide-step="step">
      <template v-if="step === 'choice'">
        <p v-if="guide.data.question.trim()">{{ guide.data.question }}</p>
        <div class="acp-life-guide__options">
          <button v-for="(item, index) in guide.data.options" :key="index" type="button"
            @click="changeStep('condition', index)">{{ optionLabel(item.label, index) }}</button>
          <button type="button" @click="changeStep('uncertain')">{{ labels.uncertainButton }}</button>
        </div>
      </template>
      <template v-else-if="step === 'uncertain'">
        <strong>{{ labels.uncertainHeading }}</strong>
        <p>{{ guide.data.uncertain.trim() || labels.uncertainFallback }}</p>
        <button type="button" @click="changeStep('choice')">{{ labels.restartButton }}</button>
      </template>
      <template v-else-if="option">
        <strong>{{ optionLabel(option.label, selectedObservation) }}</strong>
        <GuideDetail v-if="step === 'condition'" :label="labels.condition" :text="option.condition" />
        <GuideDetail v-else :label="labels.nextStep" :text="option.nextStep" />
        <GuideDetail :label="labels.stop" :text="option.stop" />
        <div class="acp-life-guide__options">
          <template v-if="step === 'condition'">
            <button type="button" @click="changeStep('result')">{{ labels.confirmButton }}</button>
            <button type="button" @click="changeStep('uncertain')">{{ labels.declineButton }}</button>
          </template>
          <button type="button" @click="changeStep('choice')">{{ labels.restartButton }}</button>
        </div>
      </template>
    </div>

    <template v-else-if="guide.kind === 'visual_guide'">
      <figure v-if="guideImage" class="acp-life-guide__figure">
        <div class="acp-life-guide__map">
          <img :src="guideImage" :alt="guide.data.image.alt" draggable="false">
          <button v-for="(item, index) in guide.data.points" :key="index" class="acp-life-guide__pin"
            type="button" :style="{ left: item.x + '%', top: item.y + '%' }"
            :aria-label="formatLifeGuideLabel(labels.pointLabel, { index: index + 1, label: item.label })"
            :aria-pressed="activePoint === index ? 'true' : 'false'" @click="activePoint = index">{{ index + 1 }}</button>
        </div>
        <figcaption>{{ [labels[guide.data.image.type], guide.data.image.credit].filter(Boolean).join(' · ') }}</figcaption>
      </figure>
      <div v-if="guide.data.points.length" class="acp-life-guide__options" role="group" :aria-label="labels.pointGroup">
        <button v-for="(item, index) in guide.data.points" :key="index" type="button"
          :aria-pressed="activePoint === index ? 'true' : 'false'" @click="activePoint = index">{{ index + 1 }}. {{ item.label }}</button>
      </div>
      <div v-if="point" class="acp-life-guide__entry" aria-live="polite">
        <strong>{{ activePoint + 1 }}. {{ point.label }}</strong>
        <p v-if="point.detail.trim()">{{ point.detail }}</p>
        <GuideDetail :label="labels.limit" :text="point.limit" />
      </div>
    </template>

    <template v-else-if="guide.kind === 'method_comparison'">
      <template v-if="guide.data.methods.length">
        <label v-if="guide.data.dimensions.length" class="acp-life-guide__dimension">
          {{ labels.dimension }}
          <select v-model="dimension">
            <option value="">{{ labels.allDimensions }}</option>
            <option v-for="(name, index) in guide.data.dimensions" :key="index" :value="String(index)">{{ name }}</option>
          </select>
        </label>
        <div class="acp-life-guide__comparison-wrap">
          <table class="acp-life-guide__comparison">
            <thead><tr>
              <th scope="col">{{ labels.dimension }}</th>
              <th v-for="(method, i) in guide.data.methods" :key="i" scope="col">{{ method.name }}</th>
            </tr></thead>
            <tbody><tr v-for="row in shownDimensions" :key="row.index">
              <th scope="row">{{ row.name }}</th>
              <td v-for="(method, i) in guide.data.methods" :key="i">
                <span class="acp-life-guide__mobile-method" aria-hidden="true">{{ method.name }}</span>
                <span>{{ (method.values[row.index] || '').trim() || labels.emptyValue }}</span>
              </td>
            </tr></tbody>
          </table>
        </div>
      </template>
      <GuideDetail :label="labels.recommendation" :text="guide.data.recommendation" />
    </template>

    <template v-else-if="guide.kind === 'our_tests'">
      <GuideDetail :label="labels.result" :text="guide.data.result" />
      <GuideDetail :label="labels.limits" :text="guide.data.limits" />
      <details>
        <summary>{{ labels.method }}</summary>
        <GuideDetail :label="labels.baseline" :text="guide.data.baseline" />
        <GuideDetail :label="labels.variable" :text="guide.data.variable" />
        <GuideDetail :label="labels.conditions" :text="guide.data.conditions" />
        <GuideDetail :label="labels.repetitions" :text="guide.data.repetitions" />
      </details>
      <details>
        <summary>{{ labels.evidence }}</summary>
        <ul>
          <li v-for="(record, index) in guide.data.records" :key="index">
            <a :href="lifeGuideLink(record.url)">{{ record.label.trim() || record.url }}</a>
          </li>
        </ul>
        <figure v-for="(photo, index) in guide.data.photos" :key="index" class="acp-life-guide__figure">
          <img :src="lifeGuideImage(photo.src, imageBaseUrl)" :alt="photo.alt">
          <figcaption v-if="photo.alt.trim()">{{ photo.alt }}</figcaption>
        </figure>
      </details>
    </template>

    <template v-else-if="guide.kind === 'interactive_checklist'">
      <GuideDetail :label="labels.stop" :text="guide.data.stop" />
      <div v-for="(group, groupIndex) in guide.data.groups" :key="groupIndex" class="acp-life-guide__entry">
        <strong>{{ group.title }}</strong>
        <ul class="acp-life-guide__checks">
          <li v-for="(item, index) in group.items" :key="index">
            <label><input v-model="checked" type="checkbox" :value="groupIndex + '-' + index"> {{ item.label }}</label>
            <GuideDetail :label="labels.criterion" :text="item.criterion" />
            <GuideDetail :label="labels.exception" :text="item.exception" />
          </li>
        </ul>
      </div>
      <div v-if="taskCount" class="acp-life-guide__options">
        <span role="status">{{ formatLifeGuideLabel(labels.progress, { checked: checked.length, total: taskCount }) }}</span>
        <button type="button" @click="checked = []">{{ labels.reset }}</button>
      </div>
    </template>

    <template v-else-if="guide.kind === 'practical_tips'">
      <div v-for="(tip, index) in guide.data.tips" :key="index" class="acp-life-guide__entry">
        <strong>{{ tip.action }}</strong>
        <GuideDetail :label="labels.when" :text="tip.when" />
        <GuideDetail :label="labels.limit" :text="tip.limit" />
        <details v-if="tip.steps.trim() || tip.alternative.trim()">
          <summary>{{ labels.details }}</summary>
          <GuideDetail :label="labels.steps" :text="tip.steps" />
          <GuideDetail :label="labels.alternative" :text="tip.alternative" />
        </details>
      </div>
    </template>

    <details v-if="sources.length">
      <summary>{{ labels.sources }}</summary>
      <ul class="acp-life-guide__sources">
        <li v-for="(source, index) in sources" :key="index">
          <strong v-if="source.name">{{ source.name }}</strong>
          <a v-if="source.href" :href="source.href">{{ source.reference }}</a>
          <span v-else-if="source.reference">{{ source.reference }}</span>
          <p v-if="source.supports.trim()">{{ source.supports }}</p>
        </li>
      </ul>
    </details>
  </section>
</template>
