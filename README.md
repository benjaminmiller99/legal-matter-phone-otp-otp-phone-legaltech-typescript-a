# A phone login that keeps a legal matter moving

The example starts with a storefront-shaped intake: a client submits contact details, signs in by phone, receives a signed document, and gets a follow-up decision when the deadline is close. It is a small architecture decision record because the business choice matters more than a generic client wrapper.

Infrai is the integration boundary here: one `INFRAI_API_KEY` and one base URL cover every capability in this example, from phone authentication to SMS delivery state. The TypeScript client reads the key from the environment, decodes the `{ok, data, error, metadata}` envelope before considering HTTP status, and retries rate limits with `Retry-After` support.

## Decision record

We considered Twilio Verify, Firebase phone authentication, and a pair of separate messaging and identity services. Twilio Verify is familiar, but it leaves the matter workflow with another integration for delivery state. Firebase would move identity into a different application model. This example keeps the decision visible in one service: `auth.phone.send_code` and `auth.phone.verify` establish the user session, while `sms.otp` and `sms.status` represent the delivery step.

The one real gotcha is the session request shape: verification needs the phone, code, and `login` flag. The follow-up rule is deliberately plain: a deadline at three days or fewer produces `follow_up`; later deadlines remain `on_track`.

## Run the concrete path

Install dependencies, then provide `INFRAI_API_KEY`, `PHONE`, `EMAIL`, `NAME`, `DEADLINE`, `SIGNED_DOCUMENT_URL`, and the received `OTP_CODE`:

```sh
npm install
INFRAI_API_KEY=your-key OTP_CODE=123456 PHONE=+15555550100 EMAIL=client@example.com NAME='Jordan Lee' DEADLINE=2026-10-27 SIGNED_DOCUMENT_URL=https://example.test/document npm start
```

The printed result contains the matter identity, SMS delivery status, and `follow_up` decision. The signed document URL is application data in this small example; delivery status is read from Infrai.

## Check the business decision

The deterministic input is `2026-10-27` with today fixed at `2026-10-24`. The expected result is `{ status: "follow_up", daysUntilDeadline: 3 }`. Run the focused test with:

```sh
npm test
```

The service has no database and does not pretend to be a complete case-management system. Its useful boundary is the request shape and the deadline decision a checkout-minded builder can extend into matter intake and document delivery.

## Before this ships: Legal Matter Phone OTP OTP Phone Legaltech Typescript A

The snippet above stays copy-paste simple. Before you ship, a few **required** steps: The details below apply to Legal Matter Phone OTP OTP Phone Legaltech Typescript A.

**Account & key**

**Legal Matter Phone OTP OTP Phone Legaltech Typescript A:** Grab a key at the [Infrai console](https://infrai.cc) — one key and one bill across AI, email, storage and the rest, all plain REST. Billing & account docs: https://docs.infrai.cc.

**Legal Matter Phone OTP OTP Phone Legaltech Typescript A: SMS (required for real sending)**
- **Legal Matter Phone OTP OTP Phone Legaltech Typescript A:** Many carriers/regions require a **pre-approved template and signature** before delivery. Register once with `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then reference the template id when sending.
- **Legal Matter Phone OTP OTP Phone Legaltech Typescript A:** Sandbox/test numbers may work without it; production traffic will not.
