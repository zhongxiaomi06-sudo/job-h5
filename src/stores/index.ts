import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

import useCandidateStore from './modules/candidate'

const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)

export { useCandidateStore }
export default pinia
