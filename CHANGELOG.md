# @fakhyy/retemp

## 0.2.0

### Minor Changes

- c355316: - `subject` functions now receive the template component's props, fully typed (previously `any`).
  - `send()` returns Resend's typed `CreateEmailResponse` instead of `any`.
  - New `throwOnError` option: `send()` resolves to `data` and throws `EmailSendError` on provider errors.
  - New `email.render(template, { props })` returns `{ subject, html, text }` without sending.
  - `send()` forwards Resend options: `cc`, `bcc`, `attachments`, `headers`, `tags`, `scheduledAt`, `topicId`, `text`, plus `idempotencyKey`.
  - `props` is optional for components with no required props.
  - Unknown template names throw `UnknownTemplateError` instead of a `TypeError`.
  - `defaults.from` is now optional and `replyTo` accepts arrays.
  - Exports all public types (`EmailProvider`, `EmailClient`, `Templates`, `PropsOf`, ...).
  - Peer dependency `resend` raised to `^6.17.1`.
