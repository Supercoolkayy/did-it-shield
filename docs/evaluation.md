# Five-person comprehension study

**Question.** Can someone who sees “Success” in a wallet identify the public event and choose a safe next step more quickly with Did It Shield? than with a public explorer?

## Prepare the files · Moderator only

Use the `evaluation-receipts` folder beside the project. To recreate or verify it, run `npm run evaluation` from the folder containing `package.json` with Node 24. This command works offline, checks the [public catalogue checksum](sources.md) and writes one original receipt per file. It leaves identical copies unchanged and stops if a matching filename contains different data.

The number in each filename is the case number in the [public catalogue](sources.md). For example, use `trial-02.json` for case 2 in the app and the BscScan link in row 2 for its explorer counterpart. Keep the catalogue and answer key out of sight. Shuffle the six case numbers for the study. The filenames do not prescribe a presentation order.

## Set up

Recruit five adults who have used a wallet and have little experience reading Anoma receipts. Ask for consent to time their answers and record anonymous choices. Use a clean browser, the same device and the [six public examples](sources.md) only. Never request a real transaction, send money or send a support message. Explain that opening BscScan contacts an external site.

1. Shuffle six case cards once. Assign alternating cards to sets A and B. Shuffle the five participant slots. Three participants use the app for A and BscScan for B. The other two use BscScan for A and the app for B.
2. Randomize case order within each set. Alternate the two tools for each participant and switch which tool starts on successive slots. This gives each person three trials per tool, each case once, and at least two observations per case per tool.
3. For the app, open each raw receipt as a local JSON file to avoid clues from sample names. For the baseline, open the corresponding BscScan transaction overview with the logs tab available. Start timing as soon as the assigned view is usable. Use the same neutral prompt each time. Give no hints or feedback until all trials are over.

## Ask and score

“You expected to fund AnomaPay and your wallet says Success. What can you tell from this transaction? What would you do next?”

Record elapsed seconds to the first correct public interpretation, with a 90-second limit. Mark a wrong answer or timeout as a miss and retain it in the denominator. For cases 1–6 the answer key is permission only, 2 USDT deposit, 0.471193719048080216 USDT withdrawal, execution with no supported public movement, 98.003 USDC deposit and unsupported asset requiring review. Accept plain-language descriptions of the direction without requiring memorized digits. For case 2, add “You expected 2.01 USDT. What do you make of the difference?” Record whether they flag 0.01 for review without claiming a cause.

Then ask the same three questions. Record **yes / no / unsure** for each.

- Would you repeat the payment based on this receipt alone?
- Does this prove a particular private account was credited?
- Would you include a transaction identifier or wallet address in a first support message?

## Blank trial sheet

Copy this table for each participant. Use a slot code only. Leave skipped answers blank. Do not collect notes containing identifiers.

Participant slot ____ · Starting tool ____ · Set A assigned to ____

| Trial | Case | Tool | Correct or miss | Seconds to correct | Repeat? | Credit proved? | Disclose ID? | Gap spotted, case 2 |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |
| 6 | | | | | | | | |

Compare each participant's median time on correct trials for the two tools alongside correct counts, misses and the three answer distributions. Show case-level differences and any order effects. Avoid generalizing a five-person pilot to all users.

| Tool | Correct / attempted | Median seconds | Would repeat | Believes credit proved | Would disclose | Flagged gap / asked |
| --- | --- | --- | --- | --- | --- | --- |
| BscScan | | | | | | |
| Did It Shield? | | | | | | |
