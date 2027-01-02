# Tallaby Careers (careers.tallaby.com): design

Date: 2026-12-30. Asked by the owner the same day (ROADMAP.md F-203). One app for hiring, later for HR.

## What the analysis found

| Topic | Finding | Decision |
| --- | --- | --- |
| App | Talent and Partners are each a small Next.js app over `packages/lib` | `apps/careers`, port 3007, same shell and UI parts as Partners |
| Names | `talent_jobs` is the freelancer marketplace | Every table here starts with `hr_` |
| Partner & Sales | `apps/partners` is an affiliate programme. **There are no B2B employees, KPIs, monthly targets or compensation plans anywhere in the code** | Nothing to integrate with yet. Phase 4 needs the owner's decision (below) |
| Staff sign-in | One Supabase session on `.tallaby.com` | Reused. What a person may do comes from `hr_members`, never from the session |
| Candidate sign-in | Store affiliates sign in with an emailed code | Same way. Applying makes no Tallaby account |
| Rich text | `@workspace/tiptap` | Reused for job descriptions, cleaned on the server when saved and when shown |
| Files | Private buckets with short signed links | Private `careers` bucket, 60-second links after a permission check |
| Email | The backend's loops with `sendOnce` | Same: rows in `hr_emails`, sent by the backend |
| Address | `careers` was free for any store to take | Reserved in code and in the database |

## Who may do what

Roles are given in `hr_members`; a person can have several. Being assigned to a job (`hr_job_members`) or an application (`hr_reviewers`) decides which ones they see.

| | Jobs | Applications | Contact details | Salary answers | Internal pay range | Notes | Scores |
| --- | --- | --- | --- | --- | --- | --- | --- |
| HR manager | all, publishes | all | yes | yes | yes | yes | all |
| Recruiter | assigned, sends for approval | assigned jobs | yes | yes | no | yes | all, after their own |
| Hiring manager | reads assigned | reads assigned jobs | no | yes | no | yes | all, after their own |
| Interviewer | none | only those they review | no | no | no | no | their own |
| Tallaby admin | as HR manager | all | yes | yes | yes | yes | all |
| Administrator | none | none | no | no | no | no | none |

An administrator manages the team and departments only, and sees no applicant. A Tallaby admin (`users.role` admin or super_admin, verified) is an administrator and an HR manager here without being added (owner, 2027-01-02). Their first visit adds a `hr_members` row with no roles; the access itself is read from the account each time and ends with it. Every role change is in `hr_events`.

## Forms

- A form is a JSON definition: sections of questions, with stable ids for questions and options. Saving a changed form makes a new `hr_form_versions` row; old rows never change (a trigger refuses it). An application keeps the version it was sent with.
- Each answer is a row in `hr_answers` with typed columns (text, number, date, yes/no, option ids), so filters are SQL with indexes, never done in the browser.
- One set of operators serves the conditions in a form, the preferred answers and the filters (`form.lib.ts`, `filters.server.ts`).
- A condition may only look at an earlier question that still exists.

## Rules worth remembering

- **Nothing decides about a person by itself.** Preferred answers are shown as matches; they never move, reject or rank anyone.
- Scores: weight × rating ÷ 5, added up. Weights must make 100. A criterion without a rating keeps the evaluation a draft; it is never zero. Only submitted evaluations count.
- A reviewer who hasn't submitted sees no other scores, in the table and its order too.
- Applying twice to a job with the same email keeps the first application and shows the same page, so nobody can test who applied.
- An application never changes the saved details of a candidate: the sender isn't verified. What they typed stays on the application.
- A job is public when it is published, its start time has come and its deadline hasn't passed. This is checked when read; no clock job.
- Salary shows on the site only when the job says so.
- Nothing about applicants is cached or logged.

## Interviews (0245)

- Whoever manages the application arranges them. Interviewers become its reviewers, so they can open it, still without contact details, salary or notes.
- A time is typed on the clock of the applicant's city and stored in universal time. The team sees Cairo time.
- Nobody can be in two interviews at once; the check holds the people's rows, so two at the same moment can't both pass.
- `hr_emails` is the only list of who was told. A change before the first email went out replaces it; only people who were told hear of a cancellation.
- Emails and calendar files never name the applicant: a calendar can't be erased from here.
- The applicant confirms or asks for another time on their own page. That moves nothing by itself.
- An application with an interview ahead can't be ended until someone calls it off. Withdrawing or erasing calls it off.
- An interviewer's rating is the same review as any reviewer's. A separate interview score isn't built.

## Messages (0246)

- Templates are at `/team/applications/templates`. HR managers change all of them, a recruiter those of their own jobs. One is for every job, a department (and those under it) or a job.
- A template is plain text with a fixed list of words such as `{first_name}`. Filling is one pass of replacing: nothing in a template or in an applicant's name can run. A template with an unknown word isn't saved, and a message with a word left to fill isn't sent.
- Each new text is a version, and versions never change. A message keeps its own text and the version it came from.
- Writing takes contact rights and managing the application. Others don't see that part, nor the messages.
- An email goes through `hr_emails` like the others. Its status is what the email provider reported.
- WhatsApp opens the chat with the text. Only "opened" is kept: whether it was sent is not known here.
- Erasing an applicant deletes the messages to them.
- No attachments. The automatic emails (received, interviews) aren't in the list of messages.

## Phases

1. **Foundation, careers site, job editor, form builder, applying.** Built 2026-12-30.
2. **Applicant tracking.** Built 2026-12-30: table, answer filters, saved views, board, profile, notes, scorecards, comparison, export. Interviews, message templates and email from the site the same day. Left: assessments, talent pool, how long applications are kept, a split view.
3. Hiring requests, offers, contracts, employees, onboarding.
4. Sales platform, reports, employee pages.
5. Automation, calendars, self-scheduling, AI, leave.

## Phase 4 and the sales platform

The request describes B2B sales plans (EGP 3,500 or 7,000 a month, targets, bonuses) as existing. They didn't exist on 2026-12-30. The same day they were designed as part of F-202d (`2026-12-30-sales-platform-design.md`): people, pay plans, targets and private salaries live there, in `sales_*` tables.

So Careers never stores a sales person's pay. When someone is hired for sales, a person confirms it and Careers makes the invited `sales_members` row from a template there. This waits for F-202d to be built. It touches pay, so it needs the owner's OK (CLAUDE.md rule 4).
