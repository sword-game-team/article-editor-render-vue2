import Vue from 'vue'
import App from './App.vue'
import ResourceQuestionDemo from './ResourceQuestionDemo.vue'
import './demo.css'

Vue.config.productionTip = false
const demo = new URLSearchParams(window.location.search).get('demo')

new Vue({
  render: (h) => demo === 'resource-question'
    ? h(ResourceQuestionDemo)
    : h(App, { props: { cardDemo: demo === 'app-game-card' } }),
}).$mount('#app')
