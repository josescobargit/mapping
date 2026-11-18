import { createClient } from '@supabase/supabase-js'
import { identityService as core } from './identity-core.mjs'
export { normalizeUsername,passwordProblem } from './identity-core.mjs'
export const identityService=options=>core({...options,clientFactory:createClient})
