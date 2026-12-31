const TIMEOUT = 4000

interface JsonRequest<Result> {
  url: string
  /** How long an answer stays good, in milliseconds. */
  lifetime: number
  /** Checks and converts the response. Throws if it isn't what was asked for. */
  parse: (response: unknown) => Result
}

function readCache({ url, lifetime }: JsonRequest<unknown>, now: number): unknown {
  try {
    const { savedAt, response } = JSON.parse(sessionStorage.getItem(url) ?? "null")
    return now - savedAt < lifetime ? response : null
  } catch {
    return null
  }
}

function writeCache(url: string, response: unknown, now: number) {
  try {
    sessionStorage.setItem(url, JSON.stringify({ savedAt: now, response }))
  } catch {
    // Without storage the next visit simply asks again.
  }
}

/**
 * Asks another service for data the page can do without: resolves to null whenever it can't be had.
 * Answers are kept in session storage, so they are gone once the tab is closed.
 */
export async function loadJson<Result>(
  request: JsonRequest<Result>,
  now: number = Date.now(),
): Promise<Result | null> {
  try {
    const cached = readCache(request, now)
    if (cached !== null) return request.parse(cached)

    const result = await fetch(request.url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(TIMEOUT),
    })
    if (!result.ok) return null
    const response: unknown = await result.json()
    const parsed = request.parse(response)
    writeCache(request.url, response, now)
    return parsed
  } catch {
    return null
  }
}
