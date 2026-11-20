<script lang="ts">
import Vue, { type PropType } from 'vue'

export default Vue.extend({
  name: 'ResolverEditor',
  props: {
    title: { type: String, required: true },
    label: { type: String, required: true },
    parameters: { type: Array as PropType<string[]>, required: true },
    initialSource: { type: String, required: true },
    applySource: { type: Function as PropType<(source: string) => void>, required: true },
  },
  data() {
    return { draft: this.initialSource, applied: this.initialSource, error: '' }
  },
  methods: {
    apply(source: string): void {
      try {
        this.applySource(source)
        this.applied = this.draft = source
        this.error = ''
      } catch (error) {
        this.error = error instanceof Error ? error.message : String(error)
      }
    },
  },
})
</script>

<template>
  <section class="demo-resolver-editor" :aria-label="title">
    <div class="demo-resolver-editor__header">
      <h3>{{ title }}</h3>
      <span class="demo-code-state" :class="{ 'demo-code-state--pending': draft !== applied }">
        {{ draft === applied ? '已应用' : '待应用' }}
      </span>
    </div>
    <div class="demo-code-reference" aria-label="可用回调参数">
      <code v-for="parameter in parameters" :key="parameter">{{ parameter }}</code>
    </div>
    <label class="demo-code-field">
      <span>{{ label }}</span>
      <textarea v-model="draft" :aria-label="label" rows="8" spellcheck="false"></textarea>
    </label>
    <p class="demo-code-example"><slot /></p>
    <p v-if="error" class="demo-code-error" role="alert">无法应用：{{ error }}</p>
    <div class="demo-code-actions">
      <button class="demo-apply" type="button" @click="apply(draft)">应用回调</button>
      <button class="demo-secondary" type="button" @click="apply(initialSource)">恢复示例</button>
    </div>
  </section>
</template>
