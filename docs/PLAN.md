# SchoolHub plan

The only plan. It replaces every earlier roadmap, tracker and handover. Updated 1 January 2027.

**Goal:** a project that holds up when someone clicks anything and asks anything. Every screen is real, safe, and pleasant to use.

**Status:** steps 0, 1, 2 and 2b done. Next is what is left of step 3: holidays and the register cut-off.

## How it is ordered

1. **Safety before looks.** Payments and privacy come first.
2. **The theme before the screens.** Changing colours, type and the menu once gives the whole app the new look.
3. **Then one area at a time, finished completely.** Each area gets its bugs fixed, missing features added, new design and tests together, so no screen is opened twice.
4. **Most used first:** attendance and students before reports and platform screens.

### Each box is done when
- it works with real data, for every role that can see it
- loading, empty and error states exist
- it works in light, dark and on a phone
- it has tests, and both builds pass

---

## Step 0. Clean start
Branches: `docs/one-plan`, `feat/phase-1-real-data`, `chore/local-setup`

- [x] One plan, one set of rules, old documents removed
- [x] Bring in pull request #7. It removes most sample data, limits students and parents to their own records, and makes payments safer. All 71 tests pass, and every page was opened as all five roles on a local database
- [x] Local database for development and tests, so the shared online one is never touched
- [x] Tests never read the real `.env`
- [x] Start database migrations
- [x] Demo data worth showing: two schools, 294 students, 60 school days of attendance, exams, homework and fees
- [x] Update packages with known security problems, and remove unused ones. Four warnings remain inside the Prisma command-line tool, for a MySQL driver and a helper library; the fix needs Prisma 8
- [x] Delete old merged branches

## Step 1. Make it safe
Branch: `fix/security`

**Payments**
- [x] Two payments at once can't lose one: read the balance inside the transaction
- [x] An online payment can be recorded only once, enforced by the database
- [x] Record a payment even if the browser closes (Razorpay webhook)
- [x] Invoice and receipt numbers are per school and never clash
- [x] Exact rupee arithmetic
- [x] Plan sign-up verifies payment, plan and price on the server

**Access**
- [x] Teachers can change only the classes and subjects they teach
- [x] Parents see homework only for their own children
- [x] Every id sent by the browser is checked against the school
- [x] Notifications can be sent only inside the school, by staff
- [x] Files have an owner, need sign-in to open, and only the owner or an admin can delete them
- [x] Uploaded files are checked by content, not just name
- [x] Live connection requires a valid sign-in and validates every message

**Accounts**
- [x] Limit repeated sign-in attempts
- [x] Protect against requests forged by other websites
- [x] Password data never leaves the server
- [x] Suspended students and staff can't sign in
- [x] Two sign-ins in the same second don't fail

**Proof**
- [x] Tests for two schools and every role, covering what must be refused: 71 tests on a real database, run on every push

## Step 2. New look, and the frame around every screen
Branch: `feat/new-look`

- [x] Colours, type and spacing from [DESIGN.md](DESIGN.md), light and dark
- [x] Theme switcher, pink by default
- [x] Shared parts: buttons, fields, dialogs, drawers, tables, empty and error states
- [x] Charts in the new style
- [x] Side menu, top bar, phone menu, with each role's items from [PRODUCT.md](PRODUCT.md)
- [x] Search that finds real students, teachers and pages
- [x] Sign-in page
- [x] Stay signed in: renew the session quietly, and go to sign-in when it ends
- [x] Each role can open only its own pages
- [x] Clear everything on sign-out
- [x] Show the server's real error messages
- [x] Load pages on demand and shrink large images
- [x] Hide Library, Messages and Settings until they are real
- [x] Remove invented customers, numbers, reviews and "AI" claims from the public page

## Step 2b. The redesign
Branch: `feat/redesign`

Step 2 changed the colours but left the old layouts. Every screen is now rebuilt on the approved preview. Features still come in their own steps; here each screen gets its real data in its new form.

- [x] Shared ways to show things, and colours with a meaning ([DESIGN.md](DESIGN.md))
- [x] Navy menu with a card for what is waiting
- [x] Home for every role
- [x] Attendance and timetable
- [x] Students, teachers and classes
- [x] Subject page for students: homework, notes, tests and teacher in one place
- [x] Homework page for teachers and families
- [x] Exams, results and reports
- [x] Fees
- [x] Notices, calendar and notifications
- [x] Platform screens and sign-in

## Step 3. Attendance and home
Branches: `feat/attendance`, `feat/home-staff`

**Attendance**
- [x] Taking a register uses the real class list
- [x] Searching while marking doesn't drop the other students
- [x] Late and half day count correctly, and "no records" is not 100%
- [x] The right date in Indian time
- [ ] Holidays, so no register is expected
- [ ] Changes after the cut-off need an admin
- [x] Every class at a glance
- [x] Below 75% list
- [x] Month view for a class and for a student

**Home**
- [x] School admin home
- [x] Teacher home

## Step 4. People and classes
Branches: `feat/students`, `feat/teachers`, `feat/classes`

**Students**
- [x] List with real search, filters and pages
- [x] Details drawer: attendance, marks, fees, parent
- [ ] Admission saves parent name and phone, and the photo goes to the student
- [ ] Edit, change section, suspend
- [ ] Import from Excel with a check before saving

**Parents and accounts**
- [ ] Create a parent login and link brothers and sisters
- [ ] Forgot password, and reset by an admin
- [ ] People can edit their own phone and address on the Profile page (it now shows real details only)

**Teachers**
- [ ] List and details, with department and subjects saved
- [ ] Edit, deactivate
- [ ] Teacher attendance and leave

**Classes**
- [ ] Create and edit classes, sections and subjects
- [ ] Choose class teachers and subject teachers
- [ ] Academic years

## Step 5. Timetable and homework
Branches: `feat/timetable`, `feat/homework`

- [ ] Timetable by class and by teacher, easy to edit
- [ ] No teacher, room or class booked twice
- [ ] Cover a lesson when a teacher is away, with free teachers suggested
- [x] Set homework for the right class, and say so if it fails
- [ ] Hand in files and mark them, and handle handing in again
- [x] "Due today" is not late until the day ends
- [x] Student subjects and homework pages

## Step 6. Exams and results
Branch: `feat/exams`

- [ ] Exam schedule without clashes
- [ ] Quick marks entry: keyboard friendly, absent option, saved drafts
- [ ] Correct grades and pass rules. Missing marks never count as a pass
- [ ] Draft, approved, published: families see only published results
- [ ] CBSE report card that prints on one page
- [x] Parents see their own child's results

## Step 7. Fees
Branch: `feat/fees`

- [ ] Fee plans by class: monthly, quarterly or by term
- [ ] Bill repeatedly without duplicates, and only to the right class
- [x] Overdue set automatically, with a list of families to remind
- [ ] Concessions and late fee
- [ ] Counter payment: cash, UPI, cheque, bank
- [ ] Cancel, refund and bounced cheque, always with a record
- [ ] Printed receipt
- [ ] Day's collection summary
- [ ] Parent payment on a phone
- [ ] No invented bank details anywhere

## Step 8. Families
Branch: `feat/families`

- [x] Student home
- [x] Parent home, phone first, with a child switcher
- [ ] Send a leave request, teacher or admin answers it
- [ ] Parent screens in Hindi

## Step 9. Communication
Branches: `feat/notices`, `feat/messages`

- [ ] Notices reach exactly the people chosen, with attachments
- [x] Edit and remove a notice
- [ ] Notifications only for real events
- [ ] Calendar with holidays, exams and events that admins can add
- [ ] Parent and teacher messages that are saved
- [ ] Email for important alerts

## Step 10. Year end, reports and settings
Branches: `feat/year-end`, `feat/reports`, `feat/settings`

- [ ] Promote students to the next year
- [ ] Transfer certificate
- [ ] Deleting never wipes out payments or marks. Archive instead
- [x] Reports that answer a question: attendance, results, fees, with download
- [ ] School settings that save: name, logo, periods, grade rules
- [ ] Activity log
- [ ] Library: books, issue, return

## Step 11. Platform and public page
Branches: `feat/platform`, `feat/landing`

- [x] Super admin with real figures only
- [ ] One price list, used everywhere
- [ ] A school that pays and closes the browser before signing up still gets its account (fees already handle this)
- [ ] Trials end, and student limits are enforced
- [ ] New public page in the new design, using real screens

## Step 12. Final pass
Branch: `chore/final`

- [ ] Use the whole app as every role, on a computer and a phone
- [ ] Automated browser test of the main journeys
- [ ] Keyboard and screen-reader check
- [ ] Speed check on the slowest screens
- [ ] README with screenshots and a short demo script

---

## Decisions

| Decision | Reason |
|---|---|
| Fixes and redesign happen together, area by area | Each screen is rebuilt once |
| Money is not on the staff home pages | It answers nobody's first question of the day |
| No expenses or payroll | That is accounting software, a different product |
| Payments and privacy before looks | The first thing a good interviewer will test |
| One shared database, separated by school | Simple to run, and proven by tests |

## Log

Newest first. One line per merged branch.

- **1 Jan 2027:** step 2b. Every screen rebuilt around real data: a live map of the school day, homes for each role, a page per subject with homework, notes, tests and lessons, and charts, paths and timelines where they explain more than a list. Study notes are new. It also finished parts of steps 3 to 11, ticked there. The online database needs the `study_notes` migration before the new API runs there.
- **1 Jan 2027:** step 2. New look in six colours, light and dark, with a new menu, search, sign-in, public page and profile. Sessions renew quietly and each role opens only its own pages. Older screens have the new colours; their layouts are redone in their own steps.
- **1 Jan 2027:** step 1. Payments, access, accounts, files and the live connection made safe, with tests for two schools and every role. Also fixed: the attendance screen now shows the real class instead of made-up names. Messages shows "not ready yet" until step 9.
- **1 Jan 2027:** one plan, product and design documents. Thirteen outdated documents removed.
- **1 Jan 2027:** pull request #7 merged. Local database, first migration, demo data and package updates done.
