/**
 * The privacy page's words. Keep every sentence true: if we start
 * collecting something new (checkout, a newsletter service, another
 * analytics tool), say so here and change LAST_UPDATED.
 *
 * Plain language, not a lawyer's draft. Have it checked before the store
 * takes payments.
 */

import { POSTHOG_ON, RECORD_SESSIONS } from "./analytics";
import { CONTACT_EMAIL } from "./contact";

export const LAST_UPDATED = "3 December 2026";

export interface PrivacySection {
  heading: string;
  /** Where the "take me off the list" form goes. */
  id?: string;
  paragraphs: readonly string[];
}

/**
 * Only shown while recordings are switched on (src/content/analytics.ts).
 * What is and isn't recorded is set in src/components/posthog.ts; the email
 * forms are left out by their "ph-no-capture" class.
 */
const recordings = {
  what: RECORD_SESSIONS
    ? [
        "PostHog also records visits, so we can play one back and see where the shop is confusing. A recording shows the pages as you saw them, where you scrolled and what you clicked. The email forms are blanked out, and anything you type is replaced with stars before it leaves your browser.",
      ]
    : [],
  untilYes: RECORD_SESSIONS
    ? "PostHog sets no cookies, saves nothing on your device and makes no recording."
    : "PostHog sets no cookies and saves nothing on your device.",
  sayingNo: RECORD_SESSIONS ? " Saying no there stops the recordings too." : "",
} as const;

/** Only shown while PostHog is switched on (src/content/analytics.ts). */
const postHogCounting: readonly string[] = POSTHOG_ON
  ? [
      "We also use PostHog to see how the shop is used: which pages are opened, which buttons are pressed, and when something is added to a cart or removed from it. We never send it your email address or anything you type.",
      ...recordings.what,
      "PostHog sets a cookie so it can tell when the same visitor comes back. The cookie holds a random code, not your name, and lasts a year.",
      `If you're in the UK or Europe, we ask first. Until you say yes, or if you say no, ${recordings.untilYes} It counts your visit with a scrambled code made from your IP address and browser type, which changes every day and can't be turned back into either.`,
      `You can change your answer at any time with "Cookie settings" at the bottom of every page.${recordings.sayingNo}`,
    ]
  : [];

const postHogHosting: readonly string[] = POSTHOG_ON
  ? [
      "PostHog, which shows us how the shop is used, is also based in the United States.",
    ]
  : [];

export const privacyIntro =
  "Peanut Allergy Cards is a small shop run by Peter and Julia. This is everything we collect, why, and how to have it removed.";

export const privacySections: readonly PrivacySection[] = [
  {
    heading: "If you join our email list",
    paragraphs: [
      "We save your email address, the date, the page you signed up on and the country you were in.",
      "We use them for one thing: emailing you about new cards, peanut guides and tips for eating out abroad. We don't sell the list and we don't share it.",
    ],
  },
  {
    id: "unsubscribe",
    heading: "Take yourself off the list",
    paragraphs: [
      "Enter your address and we delete it straight away. No questions.",
    ],
  },
  {
    heading: "Your cart",
    paragraphs: [
      "Your cart is saved in your own browser, on your device, so it's still there when you come back.",
      "When someone adds to their cart or presses Checkout, we note that it happened: which cards, on which page, and the country. We don't note who did it, so we can't connect it to you.",
    ],
  },
  {
    heading: "Counting visitors",
    paragraphs: [
      "We count visits with Cloudflare Web Analytics: which pages are read, roughly where visitors are, and how fast the pages load.",
      "It uses no cookies, doesn't follow you to other sites, and doesn't know who you are.",
      ...postHogCounting,
    ],
  },
  {
    heading: "Cookies and ads",
    paragraphs: [
      POSTHOG_ON
        ? "The only cookie we set is PostHog's, described above. There are no advertising cookies and no ad trackers on this site."
        : "We set no tracking or advertising cookies, and there are no ad trackers on this site.",
    ],
  },
  {
    heading: "Where it's kept",
    paragraphs: [
      "The site and the email list are hosted by Cloudflare, a company based in the United States. Like any web host, Cloudflare handles your IP address to deliver the pages and block abuse, and keeps short-lived technical logs. We don't keep IP addresses ourselves.",
      ...postHogHosting,
    ],
  },
  {
    heading: "Questions",
    paragraphs: [
      `Want a copy of what we hold about you, or have a question? Email ${CONTACT_EMAIL}.`,
    ],
  },
];
