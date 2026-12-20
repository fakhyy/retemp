import type { ComponentMap, Templates } from './types'

export function defineTemplates<TComponents extends ComponentMap>(
  templates: Templates<TComponents>,
): Templates<TComponents> {
  return templates
}
