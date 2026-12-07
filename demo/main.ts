import Vue from 'vue'
import App from './App.vue'
import LifeGuideDemo from './LifeGuideDemo.vue'
import ResourceQuestionDemo from './ResourceQuestionDemo.vue'
import './demo.css'

Vue.config.productionTip = false
const demo = new URLSearchParams(window.location.search).get('demo')

new Vue({
  render(h) {
    if (demo === 'life-guide') return h(LifeGuideDemo)
    if (demo === 'resource-question') return h(ResourceQuestionDemo)
    return h(App, { props: { cardDemo: demo === 'app-game-card' } })
  },
}).$mount('#app')
