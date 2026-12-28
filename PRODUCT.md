# Receipts From the Future

## Target user

College students deciding whether a purchase is worth the work time or savings it represents. They may be on a tight budget, using a phone between classes, and should be able to get a useful answer without creating an account or sharing financial details.

## Flow

1. Enter an item and price. These are the only required fields. The app immediately shows the work hours at the clearly labeled, editable default take-home pay of $17/hour.
2. Optionally add current balance and bills due before payday to see the post-purchase balance and a SAFE, TIGHT, or OVERDRAWN stamp.
3. Optionally add a savings goal and weekly savings to see how many weeks the purchase delays the goal.
4. Read a short, playful “Future You” note and choose “Buy it” or “Walk away.”

Calculations happen in the backend. Financial inputs stay in memory for the current visit and are not written to browser storage or logs.

## Product phases

1. **Working receipt:** Item and price produce work hours. Optional financial details progressively unlock balance and savings lines. Include the rule-based Future You note, conditional status stamp, and buy/walk-away actions. Keep the receipt static so students can try the flow and give feedback.
2. **Receipt motion:** Add the line-by-line retro printer effect, tear-off and crumple endings, and sound that is off by default. Reduced-motion preference displays the receipt instantly.
3. **Usability refinement:** Improve the experience from student feedback, including small-screen layout, wording, accessibility, and useful edge cases.
4. **Release readiness:** Prepare deployment, operational checks, and privacy review for a public student audience.

## Not building yet

- Bank linking or importing transactions
- Loans, credit offers, or lending features
- AI advice or AI-generated notes
- Accounts, authentication, or saved financial profiles
- A database or persistent financial history
