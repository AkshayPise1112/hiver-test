import { writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, "../data/dataset.json");

/**
 * Hand-authored synthetic dataset of SaaS customer support emails and replies.
 * Categories mirror common support queues: billing, shipping, refunds, technical, account.
 * Training pairs are used for few-shot retrieval; test pairs are held out for evaluation.
 */
const TRAINING = [
  {
    id: "train-01",
    category: "billing",
    subject: "Double charge on subscription",
    email: "Hi, I was charged twice for my Pro plan this month ($49 x 2). My card ending 4421 shows two identical charges on March 3. Please refund the duplicate.",
    reply: "Hi,\n\nI'm sorry about the duplicate charge on your Pro plan. I've located both transactions on March 3 and issued a refund for the second $49 charge. You should see it on your card within 3–5 business days.\n\nI've also added a note to your account to prevent this from recurring. Please let me know if the refund doesn't appear by next week.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-02",
    category: "shipping",
    subject: "Order not received",
    email: "Hello, I ordered the Starter Kit (order #ORD-8821) two weeks ago and tracking still says 'label created.' Can you tell me where my package is?",
    reply: "Hello,\n\nThank you for reaching out. I checked order #ORD-8821 and see the carrier hasn't scanned the package yet. I've opened a trace with them and will update you within 48 hours.\n\nIf we can't confirm movement by Friday, I'll ship a replacement at no cost or issue a full refund — whichever you prefer.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-03",
    category: "refund",
    subject: "Request refund within trial",
    email: "I signed up for the annual plan yesterday but realized it doesn't have the API access I need. I'm still within the 14-day trial. Please cancel and refund.",
    reply: "Hi,\n\nI've cancelled your annual subscription and processed a full refund to your original payment method. It should appear within 5–7 business days.\n\nIf you'd like API access in the future, our Business plan includes it — happy to send details if helpful.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-04",
    category: "technical",
    subject: "Cannot export reports",
    email: "Every time I click Export on the Analytics dashboard I get a blank CSV. I'm on Chrome 122, macOS. This started after your update last Tuesday.",
    reply: "Hi,\n\nSorry you're hitting this. Our team identified a bug in last week's release affecting CSV exports on Chrome. A fix is deploying today.\n\nAs a workaround, try exporting as PDF (top-right menu) — that path works. Please retry CSV export after 6 PM UTC and let us know if it's still blank.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-05",
    category: "account",
    subject: "Add team member seats",
    email: "We need to add 3 more users to our workspace before Monday. How do I purchase additional seats and will they get access immediately?",
    reply: "Hello,\n\nYou can add seats under Settings → Billing → Manage Seats. Each seat is $15/month and is prorated for the current cycle. New users get access immediately once you send invites from Settings → Team.\n\nI can add 3 seats on your behalf if you'd like — just confirm the email addresses.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-06",
    category: "billing",
    subject: "Invoice needed for expense report",
    email: "Can you send me a PDF invoice for January and February? I need them for my company's expense report by end of week.",
    reply: "Hi,\n\nI've attached PDF invoices for January and February to this email. You can also download any past invoice anytime from Settings → Billing → Invoice History.\n\nLet me know if you need a different billing address on future invoices.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-07",
    category: "shipping",
    subject: "Wrong item received",
    email: "I received a Medium blue hoodie but I ordered Large black (order #ORD-9102). I'd like the correct item shipped ASAP.",
    reply: "Hi,\n\nI'm sorry we sent the wrong item. I've created a prepaid return label (attached) and queued a Large black hoodie to ship today with expedited delivery.\n\nYou can keep or donate the incorrect item — no need to return it if that's easier.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-08",
    category: "technical",
    subject: "SSO login failing",
    email: "Our team can't log in via Okta SSO since this morning. Error says 'SAML assertion invalid.' Nothing changed on our side.",
    reply: "Hello,\n\nWe had a certificate rotation on our SSO endpoint this morning that caused this error for some Okta tenants. The fix is live now.\n\nPlease ask your team to clear browser cache and retry. If it persists, send me your Okta metadata URL and I'll verify the configuration on our end.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-09",
    category: "refund",
    subject: "Partial refund for downtime",
    email: "Your service was down for 6 hours last Friday during our product launch. We pay $299/month and expect better. I'd like a credit or partial refund.",
    reply: "Hi,\n\nYou're right — we had a 6-hour outage on Friday and I sincerely apologize for the impact on your launch. I've applied a $75 credit (25% of your monthly plan) to your account, effective immediately.\n\nWe're publishing a post-mortem tomorrow with steps we're taking to prevent recurrence.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-10",
    category: "account",
    subject: "Transfer workspace ownership",
    email: "I'm leaving the company. How do I transfer workspace ownership to my colleague sarah@acme.com?",
    reply: "Hi,\n\nGo to Settings → Team → Transfer Ownership and enter sarah@acme.com. She'll receive an email to accept. You'll remain an admin until she accepts, then you can be removed.\n\nI can initiate the transfer for you if Sarah is ready — just confirm.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-11",
    category: "billing",
    subject: "Update payment method",
    email: "My corporate card expired. How do I update payment details so my subscription doesn't lapse?",
    reply: "Hello,\n\nUpdate your card at Settings → Billing → Payment Method. Your subscription stays active during the update — no interruption.\n\nIf the renewal date is within 3 days, update today to avoid a failed charge retry.\n\nBest regards,\nSupport Team",
  },
  {
    id: "train-12",
    category: "technical",
    subject: "Webhook not firing",
    email: "Our webhook endpoint https://api.acme.com/hooks hasn't received events since March 1. The URL tests fine in your dashboard. What's wrong?",
    reply: "Hi,\n\nI checked your webhook logs — events were sent but your server returned 503, so we paused delivery after 72 failures. I've re-enabled the endpoint.\n\nPlease ensure your server returns 2xx within 10 seconds. You can replay missed events from Settings → Integrations → Webhooks → Replay.\n\nBest regards,\nSupport Team",
  },
];

const TEST = [
  {
    id: "test-01",
    category: "billing",
    subject: "Unexpected price increase",
    email: "Hi, my renewal email says $59/month but I was paying $49. I wasn't notified of a price change. Can you explain and honor the old rate?",
    reply: "Hi,\n\nI reviewed your account — you were on a legacy $49 plan that expired at renewal. Our current Pro plan is $59/month. I've applied a one-time $10/month loyalty discount for the next 12 months so your rate stays at $49.\n\nYou'll see the adjusted amount on your next invoice. Let me know if you'd like to discuss plan options.\n\nBest regards,\nSupport Team",
  },
  {
    id: "test-02",
    category: "shipping",
    subject: "Delayed international order",
    email: "Order #ORD-7744 to Germany has been 'in transit' for 3 weeks. I need it for an event on the 15th. Is it lost?",
    reply: "Hello,\n\nI'm sorry for the delay on order #ORD-7744. International transit is running 5–7 days slower than usual. The latest scan shows it's in Frankfurt customs — typically clears in 2–3 days.\n\nGiven your event on the 15th, I've also queued a replacement via express shipping (no charge). You'll have tracking for both shipments shortly.\n\nBest regards,\nSupport Team",
  },
  {
    id: "test-03",
    category: "refund",
    subject: "Cancel after trial ended",
    email: "I forgot to cancel before my trial ended and was charged $99 yesterday. I haven't used the product since the trial. Please refund.",
    reply: "Hi,\n\nI see you haven't logged in since the trial ended. I've processed a full $99 refund and cancelled the subscription so you won't be charged again.\n\nRefunds typically appear within 5–7 business days. Feel free to restart anytime if your needs change.\n\nBest regards,\nSupport Team",
  },
  {
    id: "test-04",
    category: "technical",
    subject: "Mobile app crashes on login",
    email: "The iOS app crashes immediately after I enter my password. Version 4.2.1 on iPhone 15. Desktop works fine.",
    reply: "Hi,\n\nThanks for the details. We're aware of a crash on iOS 4.2.1 affecting some accounts with 2FA enabled. Fix version 4.2.2 is in App Store review and should be live within 24 hours.\n\nWorkaround: disable 2FA temporarily under Account Settings on desktop, log in on mobile, then re-enable 2FA. Sorry for the inconvenience.\n\nBest regards,\nSupport Team",
  },
  {
    id: "test-05",
    category: "account",
    subject: "Delete account and data",
    email: "Please permanently delete my account and all associated data under GDPR. Email: user@example.com.",
    reply: "Hello,\n\nI've initiated permanent deletion for user@example.com. All personal data will be removed within 30 days per GDPR requirements. You'll receive a confirmation email when complete.\n\nThis action is irreversible. If you meant to export data first, let me know within 24 hours and I can pause deletion.\n\nBest regards,\nSupport Team",
  },
  {
    id: "test-06",
    category: "billing",
    subject: "VAT on invoice",
    email: "Our invoices are missing our VAT number (DE123456789). Can you add it and reissue last month's invoice?",
    reply: "Hi,\n\nI've added VAT number DE123456789 to your billing profile. I've reissued last month's invoice with VAT details — it's attached and available in Invoice History.\n\nAll future invoices will include it automatically.\n\nBest regards,\nSupport Team",
  },
];

const dataset = {
  metadata: {
    source: "synthetic",
    description:
      "Hand-authored email-reply pairs representing common SaaS customer support scenarios. " +
      "Synthetic data was chosen for reproducibility, privacy, and controlled evaluation — " +
      "each pair has a clear expected resolution so we can meaningfully score semantic alignment.",
    createdAt: new Date().toISOString(),
    trainingCount: TRAINING.length,
    testCount: TEST.length,
    categories: ["billing", "shipping", "refund", "technical", "account"],
  },
  training: TRAINING,
  test: TEST,
};

mkdirSync(join(__dirname, "../data"), { recursive: true });
writeFileSync(OUT_PATH, JSON.stringify(dataset, null, 2));

console.log(`Dataset written to ${OUT_PATH}`);
console.log(`  Training examples: ${TRAINING.length} (used for few-shot retrieval)`);
console.log(`  Test examples:     ${TEST.length} (held out for generation + evaluation)`);
