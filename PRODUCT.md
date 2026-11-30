# Product focus

unrom answers two questions, in this order.

## 1. What supports this device?

The visitor knows the device — their own, a family member's, or one they plan
to buy — and wants to see what it can run. They start from the phone, not from
a ROM.

- **Entry:** search by device name or codename.
- **Answer:** the device page, with its support options and sources.
- The option list is the evidence behind the answer, not the entry point.

## 2. What devices have the best support?

The visitor does not know the devices and is choosing one to buy or recommend.
They want a shortlist ordered by support.

- **Entry:** the support ranking (`/choose-device`).
- **Answer:** devices ordered by support facts — current builds, number of
  active projects, documented relocking and hardening.
- "Best" means more current and more choice; never safer, better quality or
  recommended. The ranking states its limits: no price, hardware or
  availability.

## What is secondary

Everything else is opportunistic: the full device directory, brands, custom
ROMs, the compatibility explorer, and the data/API. Keep them accessible and
indexable; do not let them displace the two jobs. A secondary surface may be
promoted or removed, but only with evidence of real use (Umami, Search
Console, query data), not intuition.

## Decision rules

- **Primary navigation** is the device search and the device ranking.
  Everything else lives under Browse or in the footer.
- **The device page is the canonical answer for job 1.** The compatibility
  explorer (`/rom-compatibility`) is a cross-device view, not the primary
  answer to either job.
- **Rankings describe coverage and freshness.** They never rank quality or
  safety; see the neutrality rule in [`AGENTS.md`](./AGENTS.md).
- **Deployed URLs stay.** Navigation and labels may change, but an existing
  URL is kept, or redirected deliberately for SEO. It is not removed as
  cleanup.
- **Evidence before promotion.** A new primary surface needs real usage data
  (Umami, Search Console, query data), not a hunch.

## Not now

Install instructions, Play Integrity and banking status, hardware or price
advice. The dataset does not support them, and they are separate products.
