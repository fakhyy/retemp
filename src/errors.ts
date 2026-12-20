import type { ErrorResponse } from 'resend'

export class EmailSendError extends Error {
  readonly template: string
  readonly error: ErrorResponse

  constructor(template: string, error: ErrorResponse) {
    super(`Failed to send "${template}" email: ${error.message}`)
    this.name = 'EmailSendError'
    this.template = template
    this.error = error
  }
}

export class UnknownTemplateError extends Error {
  readonly template: string

  constructor(template: string) {
    super(`Unknown email template "${template}"`)
    this.name = 'UnknownTemplateError'
    this.template = template
  }
}
