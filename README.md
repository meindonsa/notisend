# Notisend
Server to send notification : email, notification push, etc.

## Configuration
### Generate API_KEY token
```shell
node -e "
      console.log('MAIL_API_KEY=' + require('crypto').randomBytes(64).toString('base64'));
"
```

### Set mail configuration
Duplicate `.env.example` to `.env` and set the available values (`BREVO_API_KEY` is a Brevo API key, emails are sent through the Brevo HTTP API).

`MAIL_FROM` is a JSON list of senders, one per application:

```
MAIL_FROM='[{"app":"techwatch","email":"TECHWATCH <noreply@techwatch.meindonsa.com>"},{"app":"facturly","email":"FACTURLY <noreply@facturly.meindonsa.com>"}]'
```

Each app using notisend must identify itself with the `app` field in the request body.

### Build

```
npm install
npm run dev
```

```
open http://localhost:3000
```

## Usage

`POST /api/mail` with the `x-api-key` header. Limits: 10 requests/minute, 1 MB request body.

| Field | Required | Description |
|-------|----------|-------------|
| `app` | yes | Application name, must match an entry of `MAIL_FROM` (selects the sender) |
| `to` | yes | Email or list of emails |
| `subject` | yes | Email subject |
| `html` | one of `html`/`text` | HTML body, sent as-is (build it on the calling app's side) |
| `text` | one of `html`/`text` | Plain-text body |
| `cc`, `bcc` | no | Email or list of emails |
| `attachment` | no | `{ filename, content (base64), contentType? }` or a list of them |

Ex:
```shell
curl -X POST http://localhost:3000/api/mail \
  -H "Content-Type: application/json" \
  -H "x-api-key: API_KEY" \
  -d '{
    "app": "facturly",
    "to": "<YOUR_EMAIL>",
    "subject": "Test",
    "html": "<p>it works !</p>",
    "text": "it works !"
  }'
```
