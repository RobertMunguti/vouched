## Frontend architecture
- Keep public professional information and FAQs on a dedicated file-based route, separate from the referral-code join flow.
- Use one shared, brief client-side skeleton pattern for screens reading seeded mock data; it must not imply a backend request.
- Keep the member contact-unlock price in one shared constant so every displayed price and illustrative revenue figure stays aligned.