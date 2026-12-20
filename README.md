<div align="center">
  <img src="./banner.png" />

  <p>
    <a href="https://retemp.vercel.app">Website</a>
    ·
    <a href="https://github.com/fakhyy/retemp/issues">Issues</a>
  </p>
</div>

# Retemp

Typed, lightweight email sending for **Resend** + **React** email templates.

```ts
const email = createEmail({ provider: resend, templates: { ... } })

await email.send('welcome', {
  to: 'user@example.com',
  props: { name: 'Alice' },
})
```

Template names, component props and dynamic subjects are all **type-checked** against your template definitions.

## Installation

```sh
bun add @fakhyy/retemp resend react react-dom
```

```sh
npm install @fakhyy/retemp resend react react-dom
```

> **Peer dependencies:** `resend ^6.17.1`, `react ^18 || ^19`, `react-dom ^18 || ^19`. Requires Node.js 20+. ESM only.

## Quick Start

```ts
import { Resend } from 'resend'
import { createEmail, defineTemplates } from '@fakhyy/retemp'
import { WelcomeEmail } from './emails/welcome'
import { ResetPassword } from './emails/reset-password'

const resend = new Resend(process.env.RESEND_API_KEY)

const email = createEmail({
  provider: resend,
  defaults: { from: 'Acme <noreply@acme.com>' },
  templates: defineTemplates({
    welcome: {
      component: WelcomeEmail,
      subject: (props) => `Welcome, ${props.name}!`,
    },
    resetPassword: {
      component: ResetPassword,
      subject: 'Reset your password',
    },
  }),
})

const { data, error } = await email.send('welcome', {
  to: 'alice@example.com',
  props: { name: 'Alice' },
})
```

## API

### `createEmail(options)`

Creates a typed email client with `send` and `render`.

| Option         | Type                                 | Required | Description                                                       |
| -------------- | ------------------------------------ | -------- | ----------------------------------------------------------------- |
| `provider`     | `EmailProvider`                      | yes      | A `Resend` instance, or anything with a compatible `emails.send`. |
| `templates`    | `Templates`                          | yes      | Map of named templates (see `defineTemplates`).                   |
| `defaults`     | `{ from?, replyTo? }`                | no       | Fallback `from` / `replyTo` for every send.                       |
| `throwOnError` | `boolean`                            | no       | Throw `EmailSendError` instead of returning `{ error }`.          |

### `email.send(template, options)`

| Option           | Type                    | Required | Description                                                     |
| ---------------- | ----------------------- | -------- | --------------------------------------------------------------- |
| `to`             | `string \| string[]`    | yes      | Recipient(s).                                                   |
| `props`          | component props         | if the component has required props | Props forwarded to the React component. |
| `from`           | `string`                | no       | Overrides `defaults.from`.                                      |
| `replyTo`        | `string \| string[]`    | no       | Overrides `defaults.replyTo`.                                   |
| `subject`        | `string`                | no       | Overrides the template's subject.                               |
| `idempotencyKey` | `string`                | no       | Sent as Resend's `Idempotency-Key`, so retries never double-send. |
| `cc`, `bcc`, `attachments`, `headers`, `tags`, `scheduledAt`, `topicId`, `text` | — | no | Passed straight through to Resend. |

**Return value**

- By default, resolves to Resend's `{ data, error, headers }`. Resend does **not** throw on API errors, so check `error`.
- With `throwOnError: true`, resolves to `data` (`{ id }`) and throws an `EmailSendError` (with `.error` and `.template`) on failure.

**Throws** if no `from` address is resolved, or with `UnknownTemplateError` if the template name doesn't exist (only possible from untyped code).

### `email.render(template, { props })`

Renders a template **without sending**, which is useful for previews, snapshot tests or other providers.

```ts
const { subject, html, text } = await email.render('welcome', { props: { name: 'Alice' } })
```

The options argument can be omitted for components without required props.

### `defineTemplates(templates)`

Identity helper that returns the same object with full type inference. Each `subject` function receives the props of **its own** component:

```ts
const templates = defineTemplates({
  confirmSignup: {
    component: ConfirmSignupEmail,
    subject: 'Please confirm your email',
  },
  magicLink: {
    component: MagicLinkEmail,
    subject: (props) => `Your sign-in link for ${props.email}`,
  },
})
```

Passing templates inline to `createEmail` gets the same inference.

### `TemplateDefinition<C>`

```ts
type TemplateDefinition<C extends EmailComponent> = {
  component: C
  subject: string | ((props: PropsOf<C>) => string)
}
```

Also exported: `EmailClient`, `EmailProvider`, `Templates`, `PropsOf`, `SendOptions`, `SendResult`, `RenderedEmail`, `EmailSendError`, `UnknownTemplateError`.

## How It Works

1. You define a map of templates; each pairs a React component with a subject line.
2. `createEmail` wires the templates to a Resend provider and returns `send` and `render`.
3. `send` resolves `from` / `replyTo`, computes the subject, creates the React element, and delegates to `resend.emails.send()`, which renders it to HTML.

Rendering uses `@react-email/render`, which Resend lists as an optional peer dependency. Retemp installs it for you.

## Examples

### Error handling

```ts
const email = createEmail({ provider: resend, templates, throwOnError: true })

try {
  const { id } = await email.send('welcome', { to, props: { name } })
} catch (err) {
  if (err instanceof EmailSendError) {
    console.error(err.error.name, err.error.statusCode)
  }
}
```

### Attachments, tags and idempotency

```ts
await email.send('invoice', {
  to: customer.email,
  props: { invoice },
  attachments: [{ filename: `invoice-${invoice.id}.pdf`, content: pdfBuffer }],
  tags: [{ name: 'category', value: 'billing' }],
  idempotencyKey: `invoice/${invoice.id}`,
})
```

### Overriding subject or sender per call

```ts
await email.send('resetPassword', {
  to: 'user@example.com',
  from: 'Security <security@acme.com>',
  subject: 'Your custom subject here',
})
```

### Testing with a mock provider

```ts
import type { EmailProvider } from '@fakhyy/retemp'

const provider: EmailProvider = {
  emails: { send: async () => ({ data: { id: 'test' }, error: null, headers: null }) },
}
```

## Type Safety

```ts
// ❌ property "name" is missing in props
email.send('welcome', { to: 'a@b.com', props: {} })

// ❌ "nonexistent" is not a template name
email.send('nonexistent', { to: 'a@b.com' })

// ❌ property "nmae" does not exist on type { name: string }
defineTemplates({ welcome: { component: WelcomeEmail, subject: (p) => p.nmae } })
```

## License

MIT
