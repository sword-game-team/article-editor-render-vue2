<script lang="ts">
import Vue from 'vue'
import { ArticleContentRenderer, type ArticleDocument } from '../src'
import article from '../examples/life-guide.json'

export default Vue.extend({
  components: { ArticleContentRenderer },
  data: () => ({ article: article as ArticleDocument }),
})
</script>

<template>
  <main class="demo-shell">
    <header class="demo-hero">
      <a href="/">返回文章 Demo</a>
      <h1>生活指南</h1>
    </header>
    <ArticleContentRenderer :document="article" strict />
  </main>
</template>
