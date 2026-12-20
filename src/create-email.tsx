import { EmailSendError, UnknownTemplateError } from './errors'
import type {
  ComponentMap,
  CreateEmailOptions,
  EmailClient,
  PropsOf,
  RenderedEmail,
  SendOptions,
  SendResult,
  TemplateDefinition,
} from './types'

export function createEmail<
  TComponents extends ComponentMap,
  TThrow extends boolean = false,
>({
  provider,
  defaults,
  templates,
  throwOnError,
}: CreateEmailOptions<TComponents, TThrow>): EmailClient<TComponents, TThrow> {
  function resolve(template: string, props: unknown) {
    if (!Object.hasOwn(templates, template)) {
      throw new UnknownTemplateError(template)
    }
    const definition = templates[template] as unknown as TemplateDefinition
    const resolvedProps = (props ?? {}) as PropsOf<typeof definition.component>
    const subject =
      typeof definition.subject === 'function'
        ? definition.subject(resolvedProps)
        : definition.subject
    const Component = definition.component
    return {
      subject,
      element: <Component {...resolvedProps} />,
    }
  }

  async function send<K extends keyof TComponents & string>(
    template: K,
    options: SendOptions<PropsOf<TComponents[K]>>,
  ): Promise<SendResult<TThrow>> {
    const {
      props,
      from: fromOverride,
      subject: subjectOverride,
      replyTo: replyToOverride,
      idempotencyKey,
      ...passthrough
    } = options

    const resolved = resolve(template, props)

    const from = fromOverride ?? defaults?.from
    if (!from) {
      throw new Error(
        'No `from` address configured. Provide one in defaults or per send().',
      )
    }

    const replyTo = replyToOverride ?? defaults?.replyTo

    const response = await provider.emails.send(
      {
        ...passthrough,
        from,
        replyTo,
        subject: subjectOverride ?? resolved.subject,
        react: resolved.element,
      },
      idempotencyKey ? { idempotencyKey } : undefined,
    )

    if (!throwOnError) {
      return response as SendResult<TThrow>
    }
    if (response.error) {
      throw new EmailSendError(template, response.error)
    }
    return response.data as SendResult<TThrow>
  }

  async function render(
    template: string,
    options?: { props?: unknown },
  ): Promise<RenderedEmail> {
    const resolved = resolve(template, options?.props)
    const { render: renderHtml, toPlainText } = await import(
      '@react-email/render'
    )
    const html = await renderHtml(resolved.element)
    return {
      subject: resolved.subject,
      html,
      text: toPlainText(html),
    }
  }

  return {
    send,
    render,
  }
}
