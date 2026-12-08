# AI analysis and notification fixes

Applied to the teammate's Ayushi_M4 project on 7 December 2026.

## Changes

- Groq chat requests now use `max_completion_tokens` instead of the deprecated `max_tokens` field. Output limits are bounded, including a smaller budget for risk assessment.
- Planning and risk assessment run sequentially. The risk agent receives a compact project summary and is asked for at most four risks, reducing the chance that parallel reservations exhaust the account's per-minute token allowance.
- Provider errors include a short, sanitized provider reason in the failed agent message and backend log. Non-retryable HTTP 400 errors do not repeat the same invalid request. For HTTP 429, retry timing is read from either the response header or the provider's “try again in …s” message, with a small cooldown buffer.
- A new analysis run replaces the saved project blueprint only after it completes successfully. The initial run is still tracked while no successful blueprint exists, and an older concurrent completion cannot overwrite a newer result.
- The faculty notification bell remains yellow, has a white light-theme background and a transparent dark-theme background, and its dropdown closes after five seconds unless hovered.
- The completed-agent marker is centered on the analysis timeline line.

## Verification

- `npm run build` passed.
- `npm test` passed: 64 frontend tests and 29 backend integration tests, including the sequential four-agent end-to-end flow.
- `node --check server/index.mjs` and `node --check server/store.mjs` passed.
- No live Groq request was made; provider behavior cannot be verified without the project's API credentials.

If the provider account is still at its token-per-minute limit after the cooldown, the run may fail with a clear provider message and can be retried after the limit resets.

## Visualization improvements

- Mind maps now use a clear root → branch → child structure with separate links, individual branch collapse controls, wrapped labels, keyboard selection, and a canvas that scrolls for larger project maps.
- Architecture views now display directional, labeled connections from the workspace blueprint, use expandable canvas width instead of squeezing every component into a fixed row, wrap long layer/technology labels, and show component details and connection counts.
- Blueprint-based architecture fallbacks now use the selected project stack and modules rather than assuming every project has the same frontend, API, database, and integration layers.
- The live workspace prompt now requires project-grounded architecture components, matching edge endpoints, and concise descriptions.
- `npm run build` passed after these changes. Automated test suites were not rerun for this visualization update.

## Student workspace navigation and canvas

- Removed the duplicate Visualize/Learn tabs from the workspace content; the existing two sidebar links now select their own view and show a single active state.
- The workspace heading and short description now match the selected sidebar section.
- Mind-map and architecture canvases use a bounded viewport with internal scrolling, keeping large diagrams from stretching the full page.
- `npm run build` passed. Automated test suites were not rerun for this navigation and viewport update.
