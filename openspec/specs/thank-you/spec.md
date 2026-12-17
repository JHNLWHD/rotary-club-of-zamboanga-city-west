## Purpose

Define the behavior of `/thank-you`: the server-rendered post-submission confirmation page in `app/routes/thank-you.tsx`, reached by a redirect from the contact Worker endpoint. It has `noindex` metadata to avoid indexing a thin confirmation page.

## Requirements

### Requirement: The contact Worker owns form submission processing

The contact form SHALL post to `/api/contact`, handled by the Worker before React Router. For a native form post (no JSON `Accept`), a stored-and-sent submission and a honeypot hit SHALL both answer `303` to `/thank-you`; a failed submission SHALL answer `303` to `/contact?error=1`, which SHALL show a friendly message. The app SHALL NOT ship a static `public/thank-you` page (it would redirect `/thank-you` to `/thank-you/`) and the route SHALL NOT export a POST action that reports success without sending the submission.

#### Scenario: Form submission reaches the Worker

- **WHEN** a visitor submits the form and Turnstile verification and email delivery succeed
- **THEN** the Worker SHALL respond `303` to `/thank-you` and the visitor SHALL see the confirmation page

#### Scenario: Submission fails

- **WHEN** validation, Turnstile verification or email delivery fails
- **THEN** the Worker SHALL respond `303` to `/contact?error=1` and the contact page SHALL explain that the message could not be sent

### Requirement: Confirmation UI reassures the visitor

The page SHALL render concise confirmation messaging and a link back to the homepage using accessible structure and readable contrast. It SHALL NOT promise an unverified response time.

#### Scenario: Visitor lands after submitting

- **WHEN** a user reaches `/thank-you` after a successful flow
- **THEN** they SHALL see explicit confirmation that their message was received or processed

### Requirement: Thank-you metadata is non-indexed

The route SHALL include a title, description, production canonical URL, and `robots` with `noindex, nofollow` so confirmation pages are not intended for search indexing.

#### Scenario: Search engine policy

- **WHEN** crawlers read metadata for `/thank-you`
- **THEN** robots directives SHALL discourage indexing of the confirmation page
