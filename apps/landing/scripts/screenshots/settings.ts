export interface Settings {
  appUrl: string
  email: string
  password: string
}

const variables = {
  appUrl: 'SCREENSHOTS_APP_URL',
  email: 'SCREENSHOTS_EMAIL',
  password: 'SCREENSHOTS_PASSWORD',
} as const

/** Reads the demo to use and its admin account. Throws if one is missing: there is no default. */
export function readSettings(env: Record<string, string | undefined>): Settings {
  const missing = Object.values(variables).filter(name => !env[name]?.trim())
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}. Nothing was restored.`)
  }

  const appUrl = env[variables.appUrl]!.trim()
  if (!URL.canParse(appUrl) || !/^https?:$/.test(new URL(appUrl).protocol)) {
    // The value is not in the message: it must never be printed
    throw new Error(`${variables.appUrl} is not an http(s) address. Nothing was restored.`)
  }

  return { appUrl: new URL(appUrl).origin, email: env[variables.email]!.trim(), password: env[variables.password]! }
}

/** Hides the secrets of a message: Playwright quotes the addresses and the typed values in its errors. */
export function redact(message: string, secrets: string[]): string {
  return secrets
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .reduce((text, secret) => text.replaceAll(secret, '***'), message)
}
