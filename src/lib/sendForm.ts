import { wholeCharacters } from "./wholeCharacters"

/** Long enough for a slow phone, and short enough to still be waited for. */
const TIMEOUT = 15_000

/** Formspree gives some of them a meaning: it answers to `email`, and `subject` is that of the mail. */
export interface FormFields {
  message: string
  subject: string
  name: string
  email: string
}

export type Outcome = "sent" | "failed" | "wrong-address"

interface Refusal {
  errors?: { field?: string }[]
}

/** Hands a form to Formspree, without the fields left empty. Anything but a clear yes is a no. */
export async function sendForm(
  url: string,
  fields: FormFields,
  post: typeof fetch = fetch,
): Promise<Outcome> {
  const filled = Object.entries(fields)
    .map(([name, value]) => [name, wholeCharacters(value)])
    .filter(([, value]) => value)
  try {
    const response = await post(url, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new URLSearchParams(filled),
      credentials: "omit",
      signal: AbortSignal.timeout(TIMEOUT),
    })
    if (response.ok) return "sent"
    const { errors }: Refusal = await response.json()
    return errors?.some(({ field }) => field === "email") ? "wrong-address" : "failed"
  } catch {
    return "failed"
  }
}
