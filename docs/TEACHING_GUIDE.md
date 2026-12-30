# Teaching guide

## Before the session

Students need a laptop with a recent browser. Send them the link, or the single file
`lab/post-deployment-ai-lab.html` if the room has no network. Add `?lang=fr` or `?lang=en` to the address to
choose the language.

## A 90-minute session

| Time | Activity |
|------|----------|
| 0–10 min | Station 1 together, on the projector: find a silent failure, then switch on the input monitor. |
| 10–30 min | Pairs: stations 2 and 3 (detecting change without labels). Each pair reports one setting where a method fails. |
| 30–50 min | Pairs: stations 4, 5 and 6 (measuring with confirmed diagnoses). |
| 50–70 min | Pairs: stations 7, 8 and 9 (acting on what you find). |
| 70–80 min | Station 10 individually, then discuss the answers. |
| 80–90 min | Exam mode (10 questions) and wrap-up. |

For a shorter session, use stations 1, 2, 4 and 7: they carry the main ideas (silent failure, label-free
detection, delayed and biased labels, feedback loops).

## Discussion questions

1. Which monitoring signal would you trust first after a scanner replacement, and why?
2. Your input monitor fires every few months with no visible harm. Do you raise the threshold, investigate each
   alarm, or both?
3. Who in your hospital should receive the monthly monitoring report, and who can stop the AI?
4. A colleague proposes to retrain the model every quarter on local outcomes. What could go wrong (stations 7
   and 9)?
5. Write the three subgroups you would monitor for a chest X-ray triage tool in your department.

## Find-the-error mode

Each station opens with a short monitoring report that draws a wrong conclusion. Students choose what is wrong
and can change the settings to check. It works well as homework or as a warm-up at the start of a session.

## Assessment

The exam draws 10 of the 22 questions at random. Progress (criteria met, faults found, best exam score) is
stored only in the student’s browser; nothing is sent anywhere.
