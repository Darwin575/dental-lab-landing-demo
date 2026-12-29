# Dental Lab Intake & Case Tracking Demo

A mobile-first B2B web prototype for dental laboratory case submission, guest reference tracking, and internal intake review.

**Live Demo:** https://darwin575.github.io/dental-lab-landing-demo/index.html

## Overview

Built as a portfolio reference prototype to demonstrate frictionless intake before requiring full account overhead:

- **Mobile-first B2B positioning:** Clear call-to-action hierarchy and service visibility for partner clinics.
- **Case submission & guest tracking:** Streamlined intake flow with upfront upload expectations and reference-based lookup.
- **Admin console & Firestore gating:** Role-aware access patterns (`cases`, `approved_emails`, `clinics`, `users`) with a unified approval queue for pending/non-approved entities and scoped record visibility for guests/owners.

## Architecture & Auth Notes

- **Frontend:** Static/SPA landing and intake experience hosted on GitHub Pages, paired with modular client scripts (`login.js`, `admin-dashboard.js`).
- **Backend:** Firebase / Firestore for case records, clinic status, and approval workflows.
- **Magic-link trade-off:** Email link sign-in and post-auth routing (`role`, `clinicStatus`) are implemented, while keeping guest intake/tracking accessible so free/Spark daily email-link quotas (5/day) do not block demos.

## Phased Roadmap

- **Phase 1 (Implemented / Demo Focus):** Mobile service visibility, B2B positioning, simplified case submission, upfront upload requirements, guest case tracking, core admin review.
- **Phase 2 (Next):** Optional clinic accounts, saved clinic profiles, digital Rx refinements, case progress timeline.
- **Phase 3 (Future):** Dark mode, additional visual polish, advanced notifications, courier integrations.
