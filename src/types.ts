import type { ComponentProps, ComponentType } from 'react'
import type {
  Attachment,
  CreateEmailOptions as ResendEmailPayload,
  CreateEmailRequestOptions,
  CreateEmailResponse,
  CreateEmailResponseSuccess,
  Tag,
} from 'resend'

export type EmailComponent = ComponentType<any>

export type PropsOf<C extends EmailComponent> =
  unknown extends ComponentProps<C> ? Record<string, never> : ComponentProps<C>

export type TemplateDefinition<C extends EmailComponent = EmailComponent> = {
  component: C
  subject: string | ((props: PropsOf<C>) => string)
}

export type ComponentMap = Record<string, EmailComponent>

export type Templates<TComponents extends ComponentMap> = {
  [K in keyof TComponents]: TemplateDefinition<TComponents[K]>
}

export interface EmailProvider {
  emails: {
    send: (
      payload: ResendEmailPayload,
      options?: CreateEmailRequestOptions,
    ) => Promise<CreateEmailResponse>
  }
}

export type EmailDefaults = {
  from?: string
  replyTo?: string | string[]
}

export interface CreateEmailOptions<
  TComponents extends ComponentMap,
  TThrow extends boolean = false,
> {
  provider: EmailProvider
  defaults?: EmailDefaults
  templates: Templates<TComponents>
  throwOnError?: TThrow
}

export type PropsField<P> = {} extends P ? { props?: P } : { props: P }

export type ResendPassthrough = {
  cc?: string | string[]
  bcc?: string | string[]
  replyTo?: string | string[]
  attachments?: Attachment[]
  headers?: Record<string, string>
  tags?: Tag[]
  scheduledAt?: string
  topicId?: string | null
  text?: string
}

export type SendOptions<P> = {
  to: string | string[]
  from?: string
  subject?: string
  idempotencyKey?: string
} & ResendPassthrough &
  PropsField<P>

export type SendResult<TThrow extends boolean> = TThrow extends true
  ? CreateEmailResponseSuccess
  : CreateEmailResponse

export type RenderArgs<P> = {} extends P
  ? [options?: PropsField<P>]
  : [options: PropsField<P>]

export type RenderedEmail = {
  subject: string
  html: string
  text: string
}

export interface EmailClient<
  TComponents extends ComponentMap,
  TThrow extends boolean = false,
> {
  send<K extends keyof TComponents & string>(
    template: K,
    options: SendOptions<PropsOf<TComponents[K]>>,
  ): Promise<SendResult<TThrow>>
  render<K extends keyof TComponents & string>(
    template: K,
    ...args: RenderArgs<PropsOf<TComponents[K]>>
  ): Promise<RenderedEmail>
}
