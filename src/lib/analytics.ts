/**
 * A place for your analytics. Nothing is sent anywhere until you call your provider here.
 * The app already calls these at the right moments. Ask for consent first where needed.
 */
export function initAnalytics() {}

/** Called when a user signs in or the app starts. Leave out names and email addresses. */
export function identifyUser(_userId: string) {}

/** Called when the session ends, whatever the reason. */
export function resetAnalytics() {}

export function track(_event: string, _properties?: Record<string, unknown>) {}
