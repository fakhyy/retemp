export { createEmail } from './create-email'
export { defineTemplates } from './define-templates'
export { EmailSendError, UnknownTemplateError } from './errors'

export type {
  ComponentMap,
  CreateEmailOptions,
  EmailClient,
  EmailComponent,
  EmailDefaults,
  EmailProvider,
  PropsOf,
  RenderedEmail,
  ResendPassthrough,
  SendOptions,
  SendResult,
  TemplateDefinition,
  Templates,
} from './types'
