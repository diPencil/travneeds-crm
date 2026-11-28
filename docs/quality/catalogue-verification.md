# Catalogue verification

- Chrome signed in against the real API and an isolated MariaDB schema. Each of the ten Catalogue directories opened a record through the shared Actions menu using the keyboard. Each Add New page returned directly to its own list through PageHeader. The original multi-day category URL also loaded.
- Chrome displayed a saved tour price with currency, a real uploaded image, and the linked destination. It saved a Nile cruise from the form and found it in the directory. A missing record showed a retry action and issued a fresh API request.
- At 390 px, Chrome switched to Arabic and dark appearance, selected Hotels from the mobile Accommodation menu, and verified the Arabic Add New and All Hotels navigation.
- Integration tests validated trip persistence, exact decimal strings, invalid destination references, wrong-kind reads, staff authentication, and employee restrictions on inactive records. Migration 037 was applied to the local development database and exercised in isolated test schemas. Test records stayed in those schemas.
- The regular test run passed 26 foundation tests and 29 integration tests. Lint, type checking, both production builds, and formatting for the changed code passed.
- The repository-wide `npm run check` stopped at formatting in three pre-existing modified files: `CorporatePortalCard.tsx`, `CustomerFileHistory.tsx`, and `PortalBookingsPage.tsx`. The browser-enabled run completed the Catalogue steps and later timed out selecting the Instagram conversation in Inbox.
  Rerunning the original browser test without the Catalogue scenario reproduced the Inbox timeout at the same step.

## Follow-up verification

The Inbox thread button inherited its accessible name from the row contents, including the message preview. The browser test expected an exact contact-and-channel name. The button now exposes that stable name and keeps the preview as its accessible description. The browser test also checks that the filtered API returns the expected thread and that clicking the row opens that same thread.

Prettier corrected the three files listed above. The browser test follows the current Customer File action, save notifications, license confirmation, and rich-text selection workflow. It still verifies persistence and now checks that the formatted link survives switching editor tabs.
The follow-up run of `npm run check` with `CORE_TEST_BROWSER=1` exited successfully. All 56 tests passed with zero skips, including the full Chrome scenario, and both production builds completed. Vite reported a bundle-size warning.
