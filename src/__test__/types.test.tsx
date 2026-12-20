import { expect, test } from 'bun:test'
import type { CreateEmailResponse, CreateEmailResponseSuccess } from 'resend'
import { createEmail, defineTemplates } from '../index'
import type { EmailProvider, SendOptions } from '../index'

type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false
type Assert<T extends true> = T
type Not<T extends boolean> = T extends true ? false : true

function Welcome({ name }: { name: string }) {
  return <p>{name}</p>
}

function NoProps() {
  return null
}

function OptionalProps({ count }: { count?: number }) {
  return <p>{count}</p>
}

const templates = defineTemplates({
  welcome: { component: Welcome, subject: (props) => props.name },
  none: { component: NoProps, subject: 'None' },
  optional: { component: OptionalProps, subject: 'Optional' },
})

const provider: EmailProvider = {
  emails: {
    send: async () => ({ data: { id: 'email_123' }, error: null, headers: null }),
  },
}

const email = createEmail({ provider, templates })
const strict = createEmail({ provider, templates, throwOnError: true })

type SubjectFn<K extends keyof typeof templates> = Extract<
  (typeof templates)[K]['subject'],
  (props: never) => string
>

type WelcomeOptions = Parameters<typeof email.send<'welcome'>>[1]
type NoneOptions = Parameters<typeof email.send<'none'>>[1]
type OptionalOptions = Parameters<typeof email.send<'optional'>>[1]

export type TypeAssertions = [
  Assert<Equals<Parameters<SubjectFn<'welcome'>>[0], { name: string }>>,
  Assert<Equals<Parameters<typeof email.send>[0], 'welcome' | 'none' | 'optional'>>,
  Assert<Not<{ to: string } extends WelcomeOptions ? true : false>>,
  Assert<Not<{ to: string; props: {} } extends WelcomeOptions ? true : false>>,
  Assert<{ to: string; props: { name: string } } extends WelcomeOptions ? true : false>,
  Assert<{ to: string } extends NoneOptions ? true : false>,
  Assert<{ to: string } extends OptionalOptions ? true : false>,
  Assert<Not<{ to: string; props: { count: string } } extends OptionalOptions ? true : false>>,
  Assert<Equals<Awaited<ReturnType<typeof email.send>>, CreateEmailResponse>>,
  Assert<Equals<Awaited<ReturnType<typeof strict.send>>, CreateEmailResponseSuccess>>,
  Assert<Equals<Parameters<typeof email.render<'none'>>, [template: 'none', options?: { props?: Record<string, never> }]>>,
  Assert<Equals<Parameters<typeof email.render<'welcome'>>, [template: 'welcome', options: { props: { name: string } }]>>,
  Assert<SendOptions<{}> extends { idempotencyKey?: string } ? true : false>,
]

test('type assertions are checked by tsc', () => {
  const assertions: TypeAssertions = [
    true, true, true, true, true, true, true, true, true, true, true, true, true,
  ]
  expect(assertions.every(Boolean)).toBe(true)
})
