import type { Browser, BrowserContextOptions, Page } from "@playwright/test"

import { profile, socialLinks } from "../../src/content/profile.ts"
import { coverWithToolbar, fakeFormspree, openSite } from "./browser.ts"
import type { Delivery, Moment, Site } from "./browser.ts"
import { isBlank } from "./pixels.ts"
import { auditAccessibility, check } from "./report.ts"

/** The checks for the addresses and the postcard, for any browser engine. */

export type Screen = readonly [width: number, height: number]

const { email } = profile
const count = socialLinks.length + 1
const afternoon: Moment = { time: "17:40", weather: "clear", visitor: "newYork" }

const nameOf = (browser: Browser) => browser.browserType().name()
const swap = (page: Page) => page.locator(".contacts__swap")
const message = (page: Page) => page.getByRole("textbox", { name: "Your message" })
const signature = (page: Page) => page.getByRole("textbox", { name: "From" })
const replyTo = (page: Page) => page.getByRole("textbox", { name: "Reply to" })
/** Whatever it says at the moment. */
const send = (page: Page) => page.locator(".postcard-message__send")
/** What became of the card. */
const note = (page: Page) => page.locator(".postcard-message__note > *")

/**
 * Waits until nothing in the section moves by itself. What follows the scrolling doesn't count, nor
 * does what has no end.
 */
const settle = (page: Page) =>
  page.waitForFunction(() =>
    document
      .querySelector(".contacts")!
      .getAnimations({ subtree: true })
      .every(
        ({ timeline, effect }) =>
          timeline !== document.timeline || effect!.getTiming().iterations === Infinity,
      ),
  )

/** Waits until the page has stopped scrolling. */
const comeToRest = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = -1
        const look = () => {
          if (scrollY === last) return resolve()
          last = scrollY
          setTimeout(look, 120)
        }
        look()
      }),
  )

/** Goes to the section the way visitors do, and waits until the page has come to rest. */
async function goThere(page: Page) {
  // The sheet breathes until the visitor does something, and only what holds still gets clicked.
  await page.keyboard.press("Shift")
  await page.getByRole("link", { name: "Go to contact links" }).click()
  await page.locator(".sheet-handle[data-raised]").waitFor()
  await comeToRest(page)
  // Off the addresses, because pointing at one makes the others step back.
  await page.mouse.move(1, 1)
  // Longer than the change from handle to name.
  await page.waitForTimeout(600)
}

const openThere = async (
  browser: Browser,
  options: BrowserContextOptions,
  moment = afternoon,
): Promise<Site> => {
  const site = await openSite(browser, moment, options)
  await site.page.locator(":root[data-skies]").waitFor()
  await goThere(site.page)
  return site
}

/** Lets Formspree wait with its answer, for what there is to see until then. */
async function holdFormspree(page: Page, delivery: Delivery) {
  let answer = () => {}
  const postcards = await fakeFormspree(
    page.context(),
    delivery,
    new Promise((resolve) => (answer = resolve)),
  )
  return { postcards, answer }
}

/** The middle of everything that lies on the card, its paper included, and where the button is. */
const onTheCard = (page: Page) =>
  page.evaluate(() => {
    const card = document.querySelector(".postcard")!.getBoundingClientRect()
    const middle = (part: Element) => {
      const { left, top, width, height } = part.getBoundingClientRect()
      return { x: left + width / 2 - card.left, y: top + height / 2 - card.top }
    }
    const parts = [
      ".postcard__paper",
      ".postcard-message__text",
      ".postcard-message__reply",
      ".postcard__to",
      ".sky-stamp",
      ".contact-line__link",
    ]
    return {
      parts: parts.flatMap((part) => [...document.querySelectorAll(part)].map(middle)),
      send: middle(document.querySelector(".postcard-message__send")!),
    }
  })
type OnTheCard = Awaited<ReturnType<typeof onTheCard>>

/** How far the parts of the card have moved against each other. */
function looseness(before: OnTheCard, after: OnTheCard) {
  const gaps = ({ parts }: OnTheCard) =>
    parts.flatMap((first, index) =>
      parts.slice(index + 1).map((second) => Math.hypot(first.x - second.x, first.y - second.y)),
    )
  const now = gaps(after)
  return Math.max(...gaps(before).map((gap, index) => Math.abs(gap - now[index]!)))
}

/** How far the card is from where it was. */
const moved = (before: OnTheCard, after: OnTheCard) =>
  Math.max(
    ...before.parts.map(({ x, y }, index) =>
      Math.hypot(x - after.parts[index]!.x, y - after.parts[index]!.y),
    ),
  )

/** Where everything in the section is, on the screen. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const box = (element: Element) => {
      const { left, top, right, bottom, width, height } = element.getBoundingClientRect()
      return { left, top, right, bottom, width, height }
    }
    const all = (selector: string) => [...document.querySelectorAll(selector)].map(box)
    const one = (selector: string) => all(selector)[0]!
    /** How much room there is beside the words on a button, where there is the least. */
    const margins = [...document.querySelectorAll(".contacts .pill:not([data-compact])")]
      .filter((pill) => pill.checkVisibility({ visibilityProperty: true }))
      .map((pill) => {
        const range = document.createRange()
        range.selectNodeContents(pill)
        const [words, whole] = [range.getBoundingClientRect(), pill.getBoundingClientRect()]
        return Math.min(words.left - whole.left, whole.right - words.right)
      })
    const writing = document.querySelector(".postcard-message__text")
    /** Everything there is to read of an address, with what hangs past the name. */
    const text = [...document.querySelectorAll(".address")].map((address) => {
      const range = document.createRange()
      range.selectNodeContents(address)
      const rects = [...range.getClientRects()]
      return {
        left: Math.min(...rects.map(({ left }) => left)),
        right: Math.max(...rects.map(({ right }) => right)),
        top: Math.min(...rects.map(({ top }) => top)),
        bottom: Math.max(...rects.map(({ bottom }) => bottom)),
      }
    })
    const grip = document.querySelector(".sheet-handle__title")!
    return {
      sheet: one(".sheet"),
      name: { ...box(grip), opacity: getComputedStyle(grip).opacity },
      words: all(".address__word"),
      links: all(".contact-line__link"),
      text,
      faint: [
        ...document.querySelectorAll(".address__rest, .contact-line, .contact-line__link"),
      ].filter((part) => getComputedStyle(part).opacity !== "1").length,
      copy: one(".contact-line .copy-button"),
      swap: one(".contacts__swap"),
      stamp: one(".sky-stamp"),
      card: one(".postcard"),
      written: one(".postcard-message__text"),
      from: one(".postcard-message__from"),
      reply: one(".postcard-message__reply"),
      to: one(".postcard__to"),
      toWords: one(".postcard__to strong"),
      send: one(".postcard-message__send"),
      postmark: all(".postmark circle")[0],
      waves: all(".postmark path[d*=q]"),
      margins,
      hidden: writing ? writing.scrollHeight - writing.clientHeight : 0,
      footer: one(".site-footer"),
      sideways: document.documentElement.scrollWidth - innerWidth,
      length: document.documentElement.scrollHeight,
    }
  })
type Box = { left: number; top: number; right: number; bottom: number }

const overlap = (first: Box, second: Box) =>
  first.left < second.right - 0.5 &&
  second.left < first.right - 0.5 &&
  first.top < second.bottom - 0.5 &&
  second.top < first.bottom - 0.5
const anyOverlap = (boxes: readonly Box[]) =>
  boxes.some((box, index) => boxes.slice(index + 1).some((other) => overlap(box, other)))
const within = (inner: Box, outer: Box) =>
  inner.left >= outer.left - 0.5 &&
  inner.right <= outer.right + 0.5 &&
  inner.top >= outer.top - 0.5 &&
  inner.bottom <= outer.bottom + 0.5
const spread = (values: readonly number[]) => Math.max(...values) - Math.min(...values)
const round = (box: Box) =>
  [box.left, box.top, box.right, box.bottom].map((side) => Math.round(side)).join()

/** Both layouts on one screen: everything lines up, fits, and can be touched. */
async function auditLayouts(browser: Browser, [width, height]: Screen) {
  const label = `${nameOf(browser)} ${width}x${height}`
  const { page, errors, close } = await openThere(browser, { viewport: { width, height } })
  const screen = { left: 0, top: 0, right: width, bottom: height }
  /** A phone on its side. */
  const short = width >= 560 && height <= 480

  const open = await measure(page)
  check(
    `the sheet comes to rest below the top, ${label}`,
    open.sheet.top === 16,
    `${open.sheet.top}px`,
  )
  check(
    `the name on it shows whole, ${label}`,
    open.name.opacity === "1" && open.name.top >= 16,
    `${open.name.opacity} at ${open.name.top}px`,
  )
  check(`there are ${count} addresses, ${label}`, open.links.length === count)
  const formspree = page.getByRole("link", { name: "Formspree" })
  check(`Formspree is no concern yet, ${label}`, !(await formspree.isVisible()))
  check(`they have arrived, ${label}`, open.faint === 0, `${open.faint} still faint`)
  const steps = open.words.slice(1).map((word, index) => word.top - open.words[index]!.top)
  check(
    `each in its own place, ${label}`,
    spread([...steps, open.links[0]!.height]) < 1,
    steps.map(Math.round).join(),
  )
  // On its side, a phone has too little height for the footer as well.
  {
    const all = [...open.text, open.copy, open.swap, ...(short ? [] : [open.footer])]
    check(
      `everything shows at once, ${label}`,
      all.every((box) => within(box, screen)),
      all.map(round).join(" "),
    )
  }
  for (const [view, now] of [
    ["addresses", open],
    ["postcard", null],
  ] as const) {
    if (!now) {
      await swap(page).click()
      await page.mouse.move(1, 1)
      await settle(page)
      await comeToRest(page)
    }
    const { words, links, text, sideways, margins, ...rest } = now ?? (await measure(page))
    check(
      `the words on buttons have room around them, ${view} ${label}`,
      Math.min(...margins) >= 14,
      margins.map(Math.round).join(),
    )
    check(
      `the names line up, ${view} ${label}`,
      spread(words.map(({ left }) => left)) < 1 && spread(words.map(({ right }) => right)) < 1,
    )
    check(
      `no address wraps, ${view} ${label}`,
      text.every((box, index) => box.bottom - box.top < words[index]!.height * 1.5),
    )
    const heights = [...links, rest.swap].map((box) => box.height)
    check(
      `all are easy to touch, ${view} ${label}`,
      Math.min(...heights, rest.swap.width) >= 44,
      `${Math.min(...heights)}px`,
    )
    check(`no sideways scrolling, ${view} ${label}`, sideways <= 0, `${sideways}px`)
    check(
      `nothing runs off the side, ${view} ${label}`,
      text.every(({ left, right }) => left >= 8 && right <= width - 8),
      text.map(round).join(" "),
    )
    const parts = now
      ? [...text, rest.copy, rest.swap, rest.footer]
      : [
          ...text,
          { ...rest.written, bottom: rest.from.top },
          { ...rest.from, bottom: rest.reply.top },
          rest.reply,
          rest.stamp,
          rest.toWords,
          rest.send,
          rest.swap,
          rest.footer,
        ]
    check(`nothing overlaps, ${view} ${label}`, !anyOverlap(parts), parts.map(round).join(" "))
    if (now) {
      check(
        `copy is easy to touch, ${label}`,
        rest.copy.height >= 44 && rest.copy.width >= 44,
        `${rest.copy.width}x${rest.copy.height}`,
      )
    } else {
      check(
        `the card shows from its top, ${label}`,
        rest.card.top >= 0 && (height < 331 || rest.card.bottom <= height),
        round(rest.card),
      )
      check(
        `everything is on the card, ${label}`,
        [...text, rest.written, rest.from, rest.reply, rest.stamp, rest.to].every((box) =>
          within(box, rest.card),
        ),
      )
      check(
        `the buttons are under it, as wide as it is at most, ${label}`,
        rest.send.top >= rest.card.bottom + 8 && Math.abs(rest.send.right - rest.card.right) < 0.5,
        round(rest.send),
      )
      check(`the stamp is clean until it is sent, ${label}`, !rest.postmark)
      check(`the footer says who sends it, ${label}`, await formspree.isVisible())
      const inside = { ...rest.to, top: rest.to.bottom, bottom: rest.card.bottom }
      check(
        `the addresses keep to their lines, ${label}`,
        text.every((box) => within(box, inside)),
        `${round(inside)} for ${text.map(round).join(" ")}`,
      )
      const beside = rest.to.left > rest.from.right
      if (beside) {
        check(
          `the lines on both halves meet, ${label}`,
          Math.abs(rest.from.bottom - links.at(-2)!.bottom) < 0.5 &&
            Math.abs(rest.reply.bottom - links.at(-1)!.bottom) < 0.5,
          `${rest.reply.bottom} and ${links.at(-1)!.bottom}`,
        )
      }
      check(
        `there is room to write, ${label}`,
        rest.written.width >= 250 && rest.written.height >= 90,
        `${rest.written.width}x${rest.written.height}`,
      )
      // Upright phones have too little room to keep the place of the card free.
      if (beside && height >= 680) {
        check(
          `the button stays where it is, ${label}`,
          Math.abs(rest.swap.top - open.swap.top) < 1,
          `${rest.swap.top - open.swap.top}px`,
        )
      }
      // The longest message, and what is said about it.
      await message(page).fill("Xin chào! ".repeat(40).slice(0, 280))
      for (const delivery of ["refused", "sent"] as const) {
        const before = await onTheCard(page)
        const { answer } = await holdFormspree(page, delivery)
        await send(page).click()
        await page.mouse.move(1, 1)
        await send(page).getByText("Sending…").waitFor()
        await settle(page)
        const [lifted, sending] = [await onTheCard(page), await measure(page)]
        check(
          `the card is in the air until then, ${delivery} ${label}`,
          lifted.parts[0]!.y < before.parts[0]!.y - 3 && sending.sideways <= 0,
          `${lifted.parts[0]!.y - before.parts[0]!.y}px`,
        )
        check(
          `it lifts in one piece, ${delivery} ${label}`,
          looseness(before, lifted) < 0.5,
          `${looseness(before, lifted)}px`,
        )
        // It may get wider: on a narrow screen, a full message has its count beside it until then.
        check(
          `the button stays, and has room for the spinner, ${delivery} ${label}`,
          Math.abs(lifted.send.y - before.send.y) < 0.5 &&
            Math.abs(sending.send.right - rest.send.right) < 0.5 &&
            sending.send.height === rest.send.height &&
            Math.min(...sending.margins) >= 14,
          `${round(sending.send)}, ${sending.margins.map(Math.round).join()}`,
        )
        answer()
        await note(page)
          .filter({ hasText: delivery === "sent" ? "Sent to" : "Not sent." })
          .waitFor()
        await page.mouse.move(1, 1)
        await settle(page)
        await comeToRest(page)
        const [bounds, card] = await Promise.all([note(page).boundingBox(), measure(page)])
        const landed = moved(before, await onTheCard(page))
        check(`the card is down again, ${delivery} ${label}`, landed < 0.5, `${landed}px`)
        const { x, y, width: noteWidth, height: noteHeight } = bounds!
        const box = { left: x, top: y, right: x + noteWidth, bottom: y + noteHeight }
        const now = `${delivery} ${label}`
        check(
          `what became of it fits as well, ${now}`,
          box.left >= card.card.left &&
            box.right <= card.card.right &&
            !anyOverlap([box, card.send, card.swap, card.card, card.footer]),
          `${round(box)} beside ${round(card.swap)}`,
        )
        check(`it appears on the screen, ${now}`, within(box, screen), round(box))
        // The three need more room side by side than narrow phones have.
        const inRow = beside && width >= 724
        const middle = (part: Box) => (part.top + part.bottom) / 2
        check(
          `it stands apart from sending, ${now}`,
          inRow
            ? box.right < card.swap.left && Math.abs(middle(box) - middle(card.send)) < 1
            : box.top >= card.send.bottom && (beside || box.bottom <= card.swap.top),
          round(box),
        )
        if (beside) {
          const wordsStart = await note(page).evaluate((words) => {
            const range = document.createRange()
            range.selectNodeContents(words)
            return range.getBoundingClientRect().left
          })
          check(
            `it lines up with the card, and its words with the writing, ${now}`,
            Math.abs(box.left - card.card.left) < 0.5 &&
              Math.abs(wordsStart - card.from.left) < 0.5,
            `${box.left} and ${wordsStart}, not ${card.card.left} and ${card.from.left}`,
          )
          check(
            `the buttons don't make way for it, ${now}`,
            Math.abs(card.swap.left - rest.swap.left) < 0.5 &&
              Math.abs(card.send.left - rest.send.left) < 0.5,
            `${card.swap.left - rest.swap.left}px, ${card.send.left - rest.send.left}px`,
          )
        }
        check(
          `the words on buttons still have room around them, ${now}`,
          Math.min(...card.margins) >= 14,
          card.margins.map(Math.round).join(),
        )
        if (beside && height >= 680) {
          check(
            `the longest message shows whole, ${now}`,
            card.hidden <= 0,
            `${card.hidden}px don't`,
          )
        }
        if (delivery !== "sent") {
          check(`no postmark on a card that wasn't sent, ${label}`, !card.postmark)
          continue
        }
        const postmark = card.postmark!
        check(`the postmark is on the card, ${label}`, within(postmark, card.card), round(postmark))
        check(
          `it covers no words, ${label}`,
          ![card.reply, card.toWords, ...card.text].some((box) => overlap(postmark, box)),
          round(postmark),
        )
        check(
          `its waves end on the stamp, ${label}`,
          card.waves.length > 0 &&
            card.waves.every(
              ({ left, right }) => left < card.stamp.left + 4 && right < card.stamp.right - 4,
            ),
          card.waves.map(round).join(" "),
        )
      }
    }
  }

  await swap(page).click()
  await settle(page)
  await comeToRest(page)
  const again = await measure(page)
  check(
    `all addresses are back on the screen, ${label}`,
    again.text.every((box) => within(box, screen)),
    again.text.map(round).join(" "),
  )
  check(
    `the page is as long as before, ${label}`,
    again.length === open.length,
    `${again.length}px, not ${open.length}px`,
  )
  // On a short screen the page has scrolled to the button.
  const scrolled = again.sheet.top - open.sheet.top
  check(
    `the addresses return to their places, ${label}`,
    again.text.every(
      (box, index) =>
        Math.abs(box.left - open.text[index]!.left) < 0.5 &&
        Math.abs(box.top - open.text[index]!.top - scrolled) < 0.5,
    ),
    again.text.map(round).join(" "),
  )
  check(`no errors, ${label}`, errors.length === 0, errors.join("; "))
  await close()
}

/** The swap can be turned around at any moment, by keyboard too, and keeps what was written. */
async function auditSwap(browser: Browser) {
  const label = nameOf(browser)
  const { page, close } = await openThere(browser, { viewport: { width: 1280, height: 800 } })
  /** Holds the swap at some moment, and says where the parts are. */
  const holdAt = (time: number) =>
    page.evaluate((time) => {
      const section = document.querySelector(".contacts")!
      for (const animation of section.getAnimations({ subtree: true })) {
        if (animation.id !== "glide") continue
        animation.pause()
        animation.currentTime = time
      }
      return [...section.querySelectorAll(".contacts [data-glide]:not(.postcard)")].map((part) => {
        const { right, top, height } = part.getBoundingClientRect()
        return { name: (part as HTMLElement).dataset.glide!, right, top, height }
      })
    }, time)

  const links = await page.locator(".contact-line__link").elementHandles()
  const before = await measure(page)
  await swap(page).focus()
  await page.keyboard.press("Enter")
  const midway = await holdAt(300)
  check(
    `the addresses are on their way, ${label}`,
    Math.abs(midway.find(({ name }) => name === "GitHub")!.right - before.words[1]!.right) > 4,
  )
  await page.keyboard.press("Enter")
  const turned = await holdAt(0)
  const jumps = turned.map((part) => {
    const old = midway.find(({ name }) => name === part.name)!
    return Math.max(...(["right", "top", "height"] as const).map((k) => Math.abs(part[k] - old[k])))
  })
  check(`turning around doesn't jump, ${label}`, Math.max(...jumps) < 1.5, jumps.join())
  check(
    `the button keeps the focus, ${label}`,
    await swap(page).evaluate((button) => button === document.activeElement),
  )
  await page.evaluate(() => {
    for (const animation of document.querySelector(".contacts")!.getAnimations({ subtree: true }))
      if (animation.timeline === document.timeline) animation.finish()
  })
  const after = await measure(page)
  check(
    `and ends where it began, ${label}`,
    after.words.every((box, index) => Math.abs(box.right - before.words[index]!.right) < 0.5),
  )

  await page.keyboard.press("Space")
  await settle(page)
  await message(page).fill("Still here")
  await signature(page).fill("Mai")
  await replyTo(page).fill("mai@example.com")
  await swap(page).click()
  await settle(page)
  check(`the card is out of reach again, ${label}`, (await message(page).count()) === 0)
  await swap(page).click()
  await settle(page)
  check(
    `the message is kept, ${label}`,
    (await message(page).inputValue()) === "Still here" &&
      (await signature(page).inputValue()) === "Mai" &&
      (await replyTo(page).inputValue()) === "mai@example.com",
  )
  const same = await Promise.all(
    links.map((link, index) =>
      link.evaluate(
        (element, index) => document.querySelectorAll(".contact-line__link")[index] === element,
        index,
      ),
    ),
  )
  check(`they are the same links throughout, ${label}`, same.every(Boolean))
  await auditAccessibility(page, `on the postcard, ${label}`)
  const { answer } = await holdFormspree(page, "sent")
  await send(page).click()
  await send(page).getByText("Sending…").waitFor()
  // Back to the addresses while the card is still on its way up.
  await swap(page).click()
  await settle(page)
  const returned = await measure(page)
  check(
    `the addresses come back from a card in the air, ${label}`,
    returned.words.every(
      ({ right, top }, index) =>
        Math.abs(right - before.words[index]!.right) < 0.5 &&
        Math.abs(top - before.words[index]!.top) < 0.5,
    ),
  )
  answer()
  await swap(page).click()
  await note(page).getByText("Sent to").waitFor()
  await settle(page)
  await swap(page).click()
  await settle(page)
  await swap(page).click()
  await settle(page)
  check(
    `a sent card is still sent after that, ${label}`,
    (await page.locator(".postmark").isVisible()) && (await note(page).isVisible()),
  )
  await close()

  const still = await openThere(browser, { reducedMotion: "reduce" })
  /** Besides the spinner. What only fades as the page is scrolled doesn't count. */
  const moving = () =>
    still.page.evaluate(
      () =>
        document
          .querySelector(".contacts")!
          .getAnimations({ subtree: true })
          .map(({ effect, timeline }) => ({ effect: effect as KeyframeEffect, timeline }))
          .filter(({ effect }) => !effect.target!.closest(".spinner"))
          .filter(
            ({ effect, timeline }) =>
              timeline === document.timeline ||
              effect
                .getKeyframes()
                .some((frame) =>
                  ["rotate", "scale", "transform", "translate"].some((way) => way in frame),
                ),
          ).length,
    )
  check(`nothing arrives with reduced motion, ${label}`, (await moving()) === 0)
  await swap(still.page).click()
  check(`and nothing moves in the swap, ${label}`, (await moving()) === 0)
  check(`yet the postcard is there, ${label}`, await message(still.page).isVisible())
  await swap(still.page).click()
  check(
    `and copy is back at once, ${label}`,
    await still.page.locator(".contact-line .copy-button").isVisible(),
  )
  await swap(still.page).click()
  await message(still.page).fill("Hello")
  const lying = await onTheCard(still.page)
  const slowly = await holdFormspree(still.page, "sent")
  await send(still.page).click()
  await still.page.locator(".spinner").waitFor()
  check(
    `the card stays where it is, and only the spinner goes on, ${label}`,
    (await moving()) === 0 &&
      moved(lying, await onTheCard(still.page)) === 0 &&
      (await still.page
        .locator(".spinner")
        .evaluate((spinner) => spinner.getAnimations({ subtree: true }).length)) === 8,
  )
  slowly.answer()
  await still.page.locator(".postmark").waitFor()
  check(`nor does the postmark, ${label}`, (await moving()) === 0)
  await still.close()
}

/**
 * Presses the swap at these times as if on an iPhone: when the page gets shorter, those leave it
 * where it is, past its own end, until it is told to go somewhere. Watches every frame after that.
 */
const swapOnPhone = (page: Page, ...times: number[]) =>
  page.evaluate(async (times) => {
    const root = document.documentElement
    const section = document.querySelector<HTMLElement>(".contacts")!
    const stack = section.querySelector<HTMLElement>(".contacts__stack")!
    const button = section.querySelector<HTMLElement>(".contacts__swap")!
    const pageEnd = () => document.querySelector("#root")!.getBoundingClientRect().bottom + scrollY
    const places = () =>
      [...document.querySelectorAll<HTMLElement>("[data-glide]")].map((part) => {
        const { right, top } = part.getBoundingClientRect()
        return { name: part.dataset.glide!, right, top }
      })

    /** Keeps the page as long as it is, without anyone knowing. */
    function press() {
      const before = places()
      const rest = document.body.appendChild(document.createElement("i"))
      rest.style.cssText = `position: absolute; top: ${root.scrollHeight - 1}px; width: 1px; height: 1px`
      Object.defineProperty(root, "scrollHeight", {
        configurable: true,
        get: () => Math.round(pageEnd()),
      })
      stack.scrollIntoView = (options) => {
        rest.remove()
        Reflect.deleteProperty(root, "scrollHeight")
        Reflect.deleteProperty(stack, "scrollIntoView")
        stack.scrollIntoView(options)
      }
      button.click()
      return places().flatMap(({ name, right, top }) => {
        const old = before.find((part) => part.name === name)
        return old ? [Math.max(Math.abs(right - old.right), Math.abs(top - old.top))] : []
      })
    }

    const seen = { frames: 0, tooLong: 0, jump: 0, scrolled: [] as number[] }
    const start = performance.now()
    const left = [...times]
    while (left.length > 0 || "gliding" in section.dataset) {
      if (performance.now() - start >= left[0]!) {
        left.shift()
        seen.jump = Math.max(seen.jump, ...press())
        seen.scrolled = []
      }
      seen.frames++
      seen.tooLong = Math.max(seen.tooLong, root.scrollHeight - pageEnd())
      seen.scrolled.push(scrollY)
      await new Promise(requestAnimationFrame)
    }
    seen.scrolled.push(scrollY)
    return { ...seen, scrolled: Math.max(...seen.scrolled) - Math.min(...seen.scrolled) }
  }, times)

/**
 * With the addresses, the page is shorter on a phone. What moves must not make it longer on the way,
 * which would show what is behind the page at its end.
 */
async function auditPageEnd(browser: Browser, [width, height]: Screen) {
  const label = `${nameOf(browser)} ${width}x${height}`
  const { page, errors, close } = await openThere(browser, { viewport: { width, height } })
  const length = () => page.evaluate(() => document.documentElement.scrollHeight)
  const toTheEnd = async () => {
    await settle(page)
    await page.evaluate(() => scrollTo({ behavior: "instant", top: document.body.scrollHeight }))
    await comeToRest(page)
  }
  await swap(page).click()
  await toTheEnd()
  const long = await length()
  const back = await swapOnPhone(page, 0)
  check(`the page gets shorter, ${label}`, (await length()) < long - 20)
  check(
    `nothing makes it longer on the way, ${label}`,
    back.frames > 5 && back.tooLong <= 1,
    `${back.tooLong}px`,
  )
  check(`it is where it will be at once, ${label}`, back.scrolled <= 1, `${back.scrolled}px`)
  check(`and everything sets off from where it was, ${label}`, back.jump < 1.5, `${back.jump}px`)
  await settle(page)
  const turned = await swapOnPhone(page, 0, 200)
  check(
    `nor if it is turned around halfway, ${label}`,
    turned.frames > 5 && turned.tooLong <= 1,
    `${turned.tooLong}px`,
  )
  await settle(page)
  const end = await page.evaluate(() => ({
    below: document.querySelector("#root")!.getBoundingClientRect().bottom - innerHeight,
    edge:
      document.querySelector(".sheet__edge")!.getBoundingClientRect().top -
      document.querySelector(".sheet")!.getBoundingClientRect().top,
  }))
  check(`the page ends where the screen does, ${label}`, end.below > -1, `${end.below}px`)
  check(`and the sheet has its edge back, ${label}`, Math.abs(end.edge) < 0.5, `${end.edge}px`)
  check(`no errors at the end of the page, ${label}`, errors.length === 0, errors.join("; "))
  await close()
}

/** The copy button is only there while the addresses are, and not while they move. */
async function auditCopyDuringSwap(browser: Browser) {
  const label = nameOf(browser)
  const { page, close } = await openThere(browser, { viewport: { width: 1280, height: 800 } })
  const copy = page.locator(".contact-line .copy-button")
  /** Presses the swap at these times, and watches every frame until everything has arrived. */
  const watch = (...times: number[]) =>
    page.evaluate(async (times) => {
      const section = document.querySelector<HTMLElement>(".contacts")!
      const button = section.querySelector<HTMLElement>(".contacts__swap")!
      const control = section.querySelector(".contact-line__control")!
      const seen = { frames: 0, tooEarly: 0 }
      const start = performance.now()
      const left = [...times]
      while (left.length > 0 || "gliding" in section.dataset) {
        if (performance.now() - start >= left[0]!) {
          left.shift()
          button.click()
        }
        const moving = section.getAnimations({ subtree: true }).some(({ id }) => id === "glide")
        const shown = getComputedStyle(control).visibility === "visible"
        seen.frames++
        if (moving && shown) seen.tooEarly++
        await new Promise(requestAnimationFrame)
      }
      return seen
    }, times)
  const ways = [
    ["to the postcard", [0], false],
    ["back to the addresses", [0], true],
    ["to the postcard and back halfway", [0, 250], true],
    ["to the postcard", [0], false],
    ["back and around again halfway", [0, 250], false],
    ["back from there", [0], true],
  ] as const
  check(`copy is there at first, ${label}`, await copy.isVisible())
  for (const [way, times, shown] of ways) {
    const { frames, tooEarly } = await watch(...times)
    check(
      `copy is out of sight while they move, ${way}, ${label}`,
      frames > 5 && tooEarly === 0,
      `${tooEarly} of ${frames} frames`,
    )
    check(
      `and ${shown ? "back" : "still gone"} after that, ${way}, ${label}`,
      (await copy.isVisible()) === shown,
    )
  }
  await copy.click()
  check(
    `and works again, ${label}`,
    await copy
      .getByText(/Copied|Try again/)
      .waitFor()
      .then(
        () => true,
        () => false,
      ),
  )
  await close()
}

/** What is written goes to Formspree once someone sends it, or into the mail, and nowhere else. */
async function auditMessage(browser: Browser) {
  const label = nameOf(browser)
  const { page, errors, requests, close } = await openThere(browser, {
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  const context = page.context()
  const focused = () => page.evaluate(() => document.activeElement!.className)
  const postmark = page.locator(".postmark")
  await swap(page).tap()
  await settle(page)
  check(
    `the hint knows the city, ${label}`,
    (await message(page).getAttribute("placeholder")) === "Write something from New York…",
  )
  check(
    `no keyboard pops up, ${label}`,
    await page.evaluate(() => document.activeElement?.tagName !== "TEXTAREA"),
  )
  const asked = requests.length
  let left = 0
  page.on("request", () => left++)

  const first = await holdFormspree(page, "sent")
  let { postcards } = first
  await send(page).tap()
  check(
    `an empty card can't be sent, ${label}`,
    (await focused()) === "postcard-message__text" && postcards.length === 0,
    await focused(),
  )
  const written = "Chào Phượng!\n100% sunny & 1+1=2 🌤️"
  await message(page).fill(written)
  await signature(page).fill(" Mai & Tí ")
  await replyTo(page).fill("mai")
  await send(page).tap()
  check(
    `nor one with half an address, ${label}`,
    (await focused()) === "postcard-message__input" && postcards.length === 0,
    await focused(),
  )
  await replyTo(page).fill("mai@example.com")
  check(
    `nothing leaves the page before that, ${label}`,
    left === 0 && requests.length === asked,
    `${left} requests`,
  )

  await send(page).tap()
  await send(page).getByText("Sending…").waitFor()
  check(
    `the keyboard makes way, ${label}`,
    (await focused()).includes("postcard-message__send"),
    await focused(),
  )
  const fields = page.locator(".contacts :is(textarea, input)")
  /** Tries to get into every field, by touch and from a script, and says whether that ever worked. */
  async function getsIn() {
    let inside = false
    for (const field of await fields.all()) {
      await field.tap({ force: true })
      inside ||= await field.evaluate((element) => element === document.activeElement)
      await field.evaluate((element: HTMLElement) => element.focus())
      inside ||= await field.evaluate((element) => element === document.activeElement)
    }
    return inside
  }
  check(
    `the button says that it has to wait, ${label}`,
    (await send(page).getAttribute("aria-disabled")) === "true" &&
      (await send(page).locator(".spinner").isVisible()),
  )
  check(`there is no way into the card, ${label}`, !(await getsIn()))
  check(`and it has no postmark yet, ${label}`, (await postmark.count()) === 0)
  await send(page).tap({ force: true })
  await send(page).press("Enter")
  first.answer()
  await page.getByRole("status").getByText("Sent to Phuong Dang.").waitFor()
  check(`the postmark says it was sent, ${label}`, await postmark.isVisible())
  check(
    `the button can be pressed again, ${label}`,
    (await send(page).getAttribute("aria-disabled")) === null &&
      (await page.locator(".spinner").count()) === 0 &&
      (await focused()).includes("postcard-message__send"),
  )
  check(`there is no way into a sent card either, ${label}`, !(await getsIn()))
  const expected = {
    message: written,
    subject: "A postcard from Mai & Tí",
    name: "Mai & Tí",
    email: "mai@example.com",
  }
  check(
    `it is sent once, with everything on it, ${label}`,
    postcards.length === 1 &&
      Object.entries(expected).every(([name, value]) => postcards[0]![name] === value) &&
      Object.keys(postcards[0]!).length === 4,
    JSON.stringify(postcards),
  )
  check(`and with nothing else, ${label}`, left === 1, `${left} requests`)
  await settle(page)
  await auditAccessibility(page, `on a sent postcard, ${label}`)

  await send(page).tap()
  check(
    `another card is empty, but signed, ${label}`,
    (await message(page).inputValue()) === "" &&
      (await signature(page).inputValue()) === " Mai & Tí " &&
      (await replyTo(page).inputValue()) === "mai@example.com" &&
      (await postmark.count()) === 0,
  )
  check(
    `and ready to write on, ${label}`,
    (await focused()) === "postcard-message__text" && postcards.length === 1,
    await focused(),
  )

  await message(page).fill(written)
  for (const delivery of ["refused", "offline"] as const) {
    postcards = await fakeFormspree(context, delivery)
    await send(page).tap()
    const byEmail = page.getByRole("status").getByRole("link", { name: "Send by email" })
    await byEmail.waitFor()
    await send(page).getByText("Try again").waitFor()
    check(
      `the message is safe if it can't be sent, ${delivery} ${label}`,
      (await message(page).inputValue()) === written &&
        (await fields.and(page.locator(":enabled")).count()) === 3 &&
        (await postmark.count()) === 0 &&
        postcards.length === 1,
    )
    const url = new URL((await byEmail.getAttribute("href"))!)
    const mail = {
      to: `${url.protocol}${url.pathname}`,
      subject: url.searchParams.get("subject"),
      body: url.searchParams.get("body"),
    }
    check(
      `and can go by email, ${delivery} ${label}`,
      mail.to === `mailto:${email}` &&
        mail.subject === "A postcard from Mai & Tí" &&
        mail.body === `${written}\n\nMai & Tí`.replaceAll("\n", "\r\n"),
      JSON.stringify(mail),
    )
  }
  await settle(page)
  await auditAccessibility(page, `on a postcard that can't be sent, ${label}`)

  await fakeFormspree(context, "wrong address")
  await send(page).tap()
  await page.getByRole("status").getByText("Check your email address.").waitFor()
  check(
    `a refused address can be corrected at once, ${label}`,
    await page
      .locator(".postcard-message__reply:focus-within")
      .waitFor()
      .then(
        () => true,
        () => false,
      ),
  )

  postcards = await fakeFormspree(context, "sent")
  await signature(page).fill("")
  await replyTo(page).fill("")
  await send(page).tap()
  await postmark.waitFor()
  check(
    `their lines are empty then, ${label}`,
    await page
      .locator(".postcard-message__input")
      .evaluateAll((inputs) =>
        inputs.every((input) => getComputedStyle(input, "::placeholder").opacity === "0"),
      ),
  )
  check(
    `the name and address can stay empty, ${label}`,
    JSON.stringify(postcards) ===
      JSON.stringify([{ message: written, subject: "A postcard from your website" }]),
    JSON.stringify(postcards),
  )
  check(`no errors while sending, ${label}`, errors.length === 0, errors.join("; "))

  await page.reload()
  await page.locator(".sheet-handle").waitFor()
  await swap(page).tap()
  await settle(page)
  check(
    `and nothing was kept, ${label}`,
    (await message(page).inputValue()) +
      (await signature(page).inputValue()) +
      (await replyTo(page).inputValue()) ===
      "",
  )
  const room = page.locator(".postcard-message__room")
  await message(page).fill("a".repeat(239))
  check(`the limit is no concern at first, ${label}`, (await room.innerText()) === "")
  await message(page).focus()
  await page.keyboard.press("End")
  await page.keyboard.type("a".repeat(60))
  check(
    `it says so when the card is full, ${label}`,
    (await room.innerText()) === "0 left" && (await message(page).inputValue()).length === 280,
    await room.innerText(),
  )
  await close()

  const nearby = await openThere(browser, {}, { time: "12:00", weather: "clear" })
  await swap(nearby.page).click()
  const hint = await message(nearby.page).getAttribute("placeholder")
  check(`the hint names no city nearby, ${label}`, hint === "Write something…", hint ?? "")
  await nearby.close()
}

/** What screen readers hear, what keyboards show, and what a selection holds. */
async function auditReach(browser: Browser) {
  const label = nameOf(browser)
  const { page, close } = await openThere(browser, { viewport: { width: 390, height: 844 } })
  const ring = () =>
    page.evaluate(() => {
      const focused = document.activeElement!
      const shown = focused.querySelector(".contact-line__address") ?? focused
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(shown)
      return (
        outlineStyle !== "none" &&
        Number.parseFloat(outlineWidth) >= 2 &&
        outlineColor !== "rgba(0, 0, 0, 0)"
      )
    })
  /** What is written on has ruled lines instead of a ring, which light up. */
  const lines = () =>
    page.evaluate(() =>
      [".postcard-message__text", ".postcard-message__from", ".postcard-message__reply"]
        .map((field) => getComputedStyle(document.querySelector(field)!))
        .map(({ backgroundImage, borderBottomColor }) => `${backgroundImage}${borderBottomColor}`),
    )
  check(
    `the hidden title has the focus, ${label}`,
    await page.evaluate(() => document.activeElement?.id === "connect"),
  )
  check(`and no ring, ${label}`, !(await ring()))

  const names = await page
    .locator(".contact-line__link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("aria-label")))
  const expected = [
    `Email, ${email}`,
    ...socialLinks.map(
      ({ name, url }) => `${name}, ${url.replace("https://", "")} (opens in a new tab)`,
    ),
  ]
  check(`each address says whose it is, ${label}`, names.join() === expected.join(), names.join())
  for (const name of expected) {
    check(
      `${name} can be found, ${label}`,
      (await page.getByRole("link", { exact: true, name }).count()) === 1,
    )
  }
  const selected = await page
    .locator(".address")
    .first()
    .evaluate((address) => {
      getSelection()!.selectAllChildren(address)
      const text = getSelection()!.toString()
      getSelection()!.removeAllRanges()
      return text
    })
  check(
    `a selected address is in one piece, ${label}`,
    selected === email,
    JSON.stringify(selected),
  )

  // Safari only reaches links with Tab if its settings say so, so each is focused from here. The keys
  // before that count, because rings are for people who use them.
  await page.keyboard.press("Tab")
  for (const view of ["addresses", "postcard"]) {
    if (view === "postcard") {
      await swap(page).press("Enter")
      await settle(page)
    }
    const stops = page
      .locator(".contacts")
      .locator("a, button, textarea, input")
      .filter({ visible: true })
    const total = await stops.count()
    // Five addresses with a copy button and the swap, or with the three fields and the buttons.
    check(
      `the right things can be reached, ${view} ${label}`,
      total === count + (view === "addresses" ? 2 : 5),
      String(total),
    )
    for (let index = 0; index < total; index++) {
      const field = await stops.nth(index).evaluate((stop) => stop.matches("textarea, input"))
      if (!field) {
        await stops.nth(index).focus()
        check(`stop ${index + 1} shows its ring, ${view} ${label}`, await ring())
        continue
      }
      await page.evaluate(() => (document.activeElement as HTMLElement).blur())
      const before = await lines()
      await stops.nth(index).focus()
      const lit = (await lines()).filter((line, field) => line !== before[field]).length
      check(`stop ${index + 1} lights up its own lines, ${view} ${label}`, lit === 1, String(lit))
    }
  }
  await close()

  const wide = await openThere(browser, { viewport: { width: 1280, height: 800 } })
  await wide.page.locator(".contact-line__link").nth(2).hover()
  await wide.page.waitForTimeout(400)
  const plain = await wide.page.locator(".address__word").evaluateAll((words) => {
    const probe = document.body.appendChild(document.createElement("i"))
    probe.style.color = "var(--label-secondary)"
    const grey = getComputedStyle(probe).color
    probe.remove()
    return words.map((word) => getComputedStyle(word).color === grey)
  })
  check(
    `the others step back from the one pointed at, ${label}`,
    plain.join() === "true,true,false,true,true",
    plain.join(),
  )
  await auditAccessibility(wide.page, `while pointing at an address, ${label}`)
  await wide.close()
}

/** How much of the card there is to see, and how far it is from lying straight. */
const arrival = (page: Page) =>
  page.evaluate(() => {
    const parts = [
      ".postcard__paper",
      ".postcard-message__writing",
      ".postcard__recipient",
      ".contacts__lines",
    ].map((part) => getComputedStyle(document.querySelector(part)!))
    const tilts = parts.map(({ rotate }) => Math.round(Number.parseFloat(rotate) * 100) / 100 || 0)
    return {
      opacity: Number(getComputedStyle(document.querySelector(".contacts__stack")!).opacity),
      tilt: tilts[0]!,
      inOnePiece: tilts.every((tilt) => tilt === tilts[0]),
    }
  })

/** At the top of the page, only the edge of the sheet shows, also behind the toolbar of an iPhone. */
async function auditTop(browser: Browser, [width, height]: Screen, toolbar: number, still = false) {
  const label = `${width}x${height}${still ? " with less motion" : ""}, ${nameOf(browser)}`
  const { page, errors, close } = await openSite(browser, afternoon, {
    hasTouch: true,
    reducedMotion: still ? "reduce" : "no-preference",
    viewport: { width, height },
  })
  await coverWithToolbar(page, toolbar)
  // Leaving the first page interrupts what it was still loading.
  errors.length = 0
  await page.locator(":root[data-skies]").waitFor()

  async function auditEdge(view: string) {
    // Longer than the sheet needs to come to rest.
    await page.waitForTimeout(600)
    const edge = (await page.locator(".sheet").boundingBox())!.y
    check(
      `the edge shows above the toolbar, ${view} ${label}`,
      Math.abs(edge - (height - toolbar - 40)) < 1,
      String(edge),
    )
    // From below the bar and the round corners.
    const y = Math.ceil(edge) + 34
    check(
      `nothing shows below the edge, ${view} ${label}`,
      await isBlank(page, { x: 0, y, width, height: height - y }),
    )
    const touched = await page.evaluate(
      ([width, top, bottom]) => {
        const inside: string[] = []
        for (let y = top; y < bottom; y += 8) {
          for (let x = 4; x < width; x += 20) {
            const found = document.elementFromPoint(x, y)
            if (found?.closest(".contacts__stack")) inside.push(`${found.className} at ${x}, ${y}`)
          }
        }
        return inside
      },
      [width, y, height] as const,
    )
    check(`nor can it be touched, ${view} ${label}`, touched.length === 0, touched[0])
  }
  const scrollToShare = (share: number) =>
    page.evaluate((share) => {
      scrollTo({ behavior: "instant", top: share * innerHeight })
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }, share)
  const isInPlace = async () => {
    const { opacity, tilt, inOnePiece } = await arrival(page)
    return opacity === 1 && tilt === 0 && inOnePiece
  }
  /** A busy browser can take a moment to catch up with the scrolling. */
  const getsInPlace = async () => {
    for (let tries = 0; tries < 20 && !(await isInPlace()); tries++) await page.waitForTimeout(50)
    return isInPlace()
  }

  await page.keyboard.press("Shift")
  await auditEdge("addresses")
  await goThere(page)
  await swap(page).tap()
  await settle(page)
  check(`the card lies straight once it is up, ${label}`, await isInPlace())
  await message(page).fill("Still here")
  await message(page).blur()
  await scrollToShare(0)
  await auditEdge("postcard")

  const steps: Awaited<ReturnType<typeof arrival>>[] = []
  for (const share of [0.07, 0.14, 0.21, 0.6]) {
    await scrollToShare(share)
    steps.push(await arrival(page))
  }
  const seen = JSON.stringify(steps)
  const rising = steps.every(
    ({ opacity, tilt }, index) =>
      !index || (opacity >= steps[index - 1]!.opacity && tilt >= steps[index - 1]!.tilt),
  )
  check(`the card comes up with the sheet, ${label}`, rising && steps[0]!.opacity < 1, seen)
  check(
    `${still ? "without moving" : "straightening in one piece"}, ${label}`,
    steps.every(({ inOnePiece }) => inOnePiece) && steps[0]!.tilt < 0 === !still,
    seen,
  )
  check(`and is there before the sheet is, ${label}`, await getsInPlace(), seen)
  check(
    `what was written is still on it, ${label}`,
    (await message(page).inputValue()) === "Still here",
  )

  // With the keyboard, straight from the top. Browsers don't scroll if some of a field is on the screen.
  await scrollToShare(0)
  await page.keyboard.press("Tab")
  await message(page).focus()
  await comeToRest(page)
  const field = (await message(page).boundingBox())!
  check(
    `a field with the focus is never hidden, ${label}`,
    (await isInPlace()) && field.y < height,
    JSON.stringify({ field, ...(await arrival(page)) }),
  )

  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await scrollToShare(1)
  await send(page).tap()
  await page.locator(".postcard-message[data-status=sent]").waitFor({ state: "attached" })
  await settle(page)
  await scrollToShare(0)
  await auditEdge("sent card")
  check(`no errors at the top, ${label}`, errors.length === 0, errors.join("; "))
  await close()
}

/** Screens of iPhones, and about how much of them Safari's toolbar covers. */
const iPhones = [
  [[320, 568], 60],
  [[375, 667], 82],
  [[390, 844], 99],
  [[414, 896], 98],
  [[844, 390], 50],
] as const

export const contactAudits = (browser: Browser, screens: readonly Screen[]) => [
  () => auditSwap(browser),
  () => auditCopyDuringSwap(browser),
  () => auditMessage(browser),
  () => auditReach(browser),
  ...iPhones.map(
    ([screen, toolbar]) =>
      () =>
        auditTop(browser, screen, toolbar),
  ),
  () => auditTop(browser, [414, 896], 98, true),
  // What Safari leaves of a screen.
  ...(
    [
      [414, 750],
      [390, 664],
      [375, 553],
      [320, 460],
      [667, 331],
    ] as const
  ).map((screen) => () => auditPageEnd(browser, screen)),
  // And the widths on either side of where the card lies down.
  ...[
    ...screens,
    [844, 390] as const,
    [667, 375] as const,
    [723, 800] as const,
    [724, 800] as const,
  ].map((screen) => () => auditLayouts(browser, screen)),
]
