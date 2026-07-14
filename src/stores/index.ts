import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

import useCandidateStore from './modules/candidate'
import useRouteCacheStore from './modules/routeCache'

const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)

export { useCandidateStore, useRouteCacheStore }
export default pinia
