import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'

import useCandidateStore from './modules/candidate'
import useJobsStore from './modules/jobs'

const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)

export { useCandidateStore, useJobsStore }
export default pinia
