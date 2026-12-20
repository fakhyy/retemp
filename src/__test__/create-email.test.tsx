import { beforeEach, expect, mock, test } from 'bun:test'
import { isValidElement } from 'react'
import type {
  CreateEmailOptions as ResendPayload,
  CreateEmailRequestOptions,
  CreateEmailResponse,
} from 'resend'
import {
  createEmail,
  defineTemplates,
  EmailSendError,
  UnknownTemplateError,
} from '../index'

function Greeting({ name }: { name: string }) {
  return <p>Hello {name}</p>
}

function Empty() {
  return <p>Nothing to see</p>
}

const ok: CreateEmailResponse = {
  data: { id: 'email_123' },
  error: null,
  headers: null,
}

const failed: CreateEmailResponse = {
  data: null,
  error: { name: 'validation_error', message: 'Invalid `to`', statusCode: 422 },
  headers: null,
}

const mockSend = mock(
  async (
    _payload: ResendPayload,
    _options?: CreateEmailRequestOptions,
  ): Promise<CreateEmailResponse> => ok,
)

const provider = { emails: { send: mockSend } }

const templates = defineTemplates({
  greeting: {
    component: Greeting,
    subject: (props) => `Hello, ${props.name}!`,
  },
  empty: { component: Empty, subject: 'Static Subject' },
})

function lastCall() {
  const call = mockSend.mock.calls.at(-1)
  if (!call) {
    throw new Error('provider.emails.send was not called')
  }
  return call
}

beforeEach(() => {
  mockSend.mockClear()
  mockSend.mockImplementation(async () => ok)
})

test('defineTemplates returns the same object', () => {
  expect(defineTemplates(templates)).toBe(templates)
})

test('send uses defaults.from', async () => {
  const email = createEmail({
    provider,
    defaults: { from: 'Default <default@test.com>' },
    templates,
  })

  await email.send('empty', { to: 'user@test.com' })

  expect(mockSend).toHaveBeenCalledTimes(1)
  expect(lastCall()[0].from).toBe('Default <default@test.com>')
})

test('send uses per-call from over defaults.from', async () => {
  const email = createEmail({
    provider,
    defaults: { from: 'Default <default@test.com>' },
    templates,
  })

  await email.send('empty', {
    to: 'user@test.com',
    from: 'Override <override@test.com>',
  })

  expect(lastCall()[0].from).toBe('Override <override@test.com>')
})

test('send throws when no from is configured, without calling provider', async () => {
  const email = createEmail({ provider, templates })

  await expect(email.send('empty', { to: 'user@test.com' })).rejects.toThrow(
    'No `from` address configured',
  )
  expect(mockSend).not.toHaveBeenCalled()
})

test('send uses static subject', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  await email.send('empty', { to: 'user@test.com' })

  expect(lastCall()[0].subject).toBe('Static Subject')
})

test('send uses dynamic subject function', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  await email.send('greeting', { to: 'user@test.com', props: { name: 'Alice' } })

  expect(lastCall()[0].subject).toBe('Hello, Alice!')
})

test('send uses per-call subject over template subject', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  await email.send('empty', { to: 'user@test.com', subject: 'Override Subject' })

  expect(lastCall()[0].subject).toBe('Override Subject')
})

test('send resolves replyTo from defaults, including arrays', async () => {
  const email = createEmail({
    provider,
    defaults: { from: 'a@test.com', replyTo: ['r1@test.com', 'r2@test.com'] },
    templates,
  })

  await email.send('empty', { to: 'user@test.com' })

  expect(lastCall()[0].replyTo).toEqual(['r1@test.com', 'r2@test.com'])
})

test('send resolves replyTo from per-call option', async () => {
  const email = createEmail({
    provider,
    defaults: { from: 'a@test.com', replyTo: 'default@test.com' },
    templates,
  })

  await email.send('empty', { to: 'user@test.com', replyTo: 'override@test.com' })

  expect(lastCall()[0].replyTo).toBe('override@test.com')
})

test('send supports multiple recipients', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  await email.send('empty', { to: ['alice@test.com', 'bob@test.com'] })

  expect(lastCall()[0].to).toEqual(['alice@test.com', 'bob@test.com'])
})

test('send passes a React element with the given props', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  await email.send('greeting', { to: 'user@test.com', props: { name: 'Alice' } })

  const element = lastCall()[0].react
  expect(isValidElement(element)).toBe(true)
  expect(isValidElement(element) && element.props).toEqual({ name: 'Alice' })
})

test('send allows omitting props for components without props', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  await email.send('empty', { to: 'user@test.com' })

  const element = lastCall()[0].react
  expect(isValidElement(element) && element.props).toEqual({})
})

test('send forwards Resend passthrough options', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  await email.send('empty', {
    to: 'user@test.com',
    cc: 'cc@test.com',
    bcc: ['bcc@test.com'],
    headers: { 'X-Entity-Ref-ID': '123' },
    tags: [{ name: 'category', value: 'welcome' }],
    attachments: [{ filename: 'a.txt', content: 'hello' }],
    scheduledAt: '2027-01-01T00:00:00.000Z',
    text: 'plain text body',
  })

  expect(lastCall()[0]).toMatchObject({
    cc: 'cc@test.com',
    bcc: ['bcc@test.com'],
    headers: { 'X-Entity-Ref-ID': '123' },
    tags: [{ name: 'category', value: 'welcome' }],
    attachments: [{ filename: 'a.txt', content: 'hello' }],
    scheduledAt: '2027-01-01T00:00:00.000Z',
    text: 'plain text body',
  })
})

test('send passes idempotencyKey as a request option, not in the payload', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  await email.send('empty', { to: 'user@test.com', idempotencyKey: 'welcome/42' })

  expect(lastCall()[1]).toEqual({ idempotencyKey: 'welcome/42' })
  expect(lastCall()[0]).not.toHaveProperty('idempotencyKey')
})

test('send omits request options when no idempotencyKey is given', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  await email.send('empty', { to: 'user@test.com' })

  expect(lastCall()[1]).toBeUndefined()
})

test('send returns the full provider response by default, even on error', async () => {
  mockSend.mockImplementation(async () => failed)
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })

  const result = await email.send('empty', { to: 'user@test.com' })

  expect(result).toEqual(failed)
})

test('send with throwOnError returns data on success', async () => {
  const email = createEmail({
    provider,
    defaults: { from: 'a@test.com' },
    templates,
    throwOnError: true,
  })

  const result = await email.send('empty', { to: 'user@test.com' })

  expect(result).toEqual({ id: 'email_123' })
})

test('send with throwOnError throws EmailSendError on provider error', async () => {
  mockSend.mockImplementation(async () => failed)
  const email = createEmail({
    provider,
    defaults: { from: 'a@test.com' },
    templates,
    throwOnError: true,
  })

  const error = await email
    .send('empty', { to: 'user@test.com' })
    .catch((e: unknown) => e)

  expect(error).toBeInstanceOf(EmailSendError)
  expect(error).toMatchObject({
    template: 'empty',
    error: { name: 'validation_error', statusCode: 422 },
  })
})

test('send throws UnknownTemplateError for unknown and inherited keys', async () => {
  const email = createEmail({ provider, defaults: { from: 'a@test.com' }, templates })
  const untyped = email.send as (template: string, options: object) => Promise<unknown>

  for (const name of ['missing', 'toString', '__proto__']) {
    await expect(untyped(name, { to: 'user@test.com' })).rejects.toBeInstanceOf(
      UnknownTemplateError,
    )
  }
  expect(mockSend).not.toHaveBeenCalled()
})

test('render returns subject, html and text without sending', async () => {
  const email = createEmail({ provider, templates })

  const rendered = await email.render('greeting', { props: { name: 'Alice' } })

  expect(rendered.subject).toBe('Hello, Alice!')
  expect(rendered.html).toContain('<!DOCTYPE html')
  expect(rendered.html).toContain('Alice')
  expect(rendered.text).toContain('Hello Alice')
  expect(rendered.text).not.toContain('<')
  expect(mockSend).not.toHaveBeenCalled()
})

test('render works without options for components without props', async () => {
  const email = createEmail({ provider, templates })

  const rendered = await email.render('empty')

  expect(rendered.subject).toBe('Static Subject')
  expect(rendered.text).toContain('Nothing to see')
})
