// Only loaded by Playwright's isolated local test server.
if (process.env.MK_TEST_DB !== 'memory') throw new Error('Requires an in-memory test DB')
const start = performance.now()
const noon = Date.parse('2026-12-27T13:00:00+05:00')
Date.now = () => noon + Math.floor(performance.now() - start)
