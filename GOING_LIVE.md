# Going live

What stands between this repository and Heritage running on it (Pass 60, C5.11). Part 1 is on the machine you develop on; part 2 is the
real server. Nothing here has been bought, signed up for or chosen.

## 1. Your test on screen

Passes 44 to 66 were tested by scripts and a simulated browser. Nobody has looked at them. One visit, start to finish, covers most of it;
anything that looks wrong goes into `OWNER_FEEDBACK.md` and is fixed first. "The details" are the sections of `DEV_NOTES.md` named after
each pass.

Before: `git pull`, **`npm install`** (Pass 65 uses one more package), `npm run dev:full`.

**As yourself** (`admin@heritage.local`)
- [ ] Settings -> Organization Branding: enter the TPCL number, address and phone. Settings -> Users: every technician has a license number.
- [ ] Settings -> Service Types: open a termite type. **Area Treated** says which measurement its tickets ask for. Automatic is linear feet, and
      square feet on a pretreatment.
- [ ] Settings -> State Documents: download the Consumer Information Sheet from the Department of Agriculture and add it. Settings -> Material
      Products: **Add label** on your termiticide. Each opens when you click it.
- [ ] Settings -> Users: add a person, copy their invite link, open it in a private window and set the password. They are signed in.
- [ ] Settings -> Roles: what Support and Technician may do is what you want. Technicians who sell need Manage agreements. (Until Pass 61 this
      list had no box for it, nor for Edit customers, Schedule work and the invoices.)
- [ ] Settings -> Time Zone says Central. Settings -> Material Products: a trap is not Consumable.

**As the office** (`support@heritage.local`)
- [ ] Add a customer with a location. Set Construction beside Sq Ft; it shows on the location.
- [ ] The location's **Documents** tab: **Add graph** with a phone photo of a hand-drawn graph. It comes up the right way round and opens large.
- [ ] Same tab: **New disclosure** -> Termites, existing structure. Fill it in as you would on paper; the amber line shrinks as you go. Preview, then
      **Print to sign**. Read the PDF against 4 TAC 7.174: the form, your graph, the label and the Consumer Information Sheet are in it. Sign one on paper.
- [ ] Create a service, place it on the Schedule for the technician, today. Its card covers the time it takes, in the 30-minute, 1-hour and
      2-hour views.
- [ ] Place a second visit on top of it. You are told what is in the way; go back once, then go ahead. Both cards read Double-booked.

**As the technician** (`tech@heritage.local`)
- [ ] You land on the Tech View, with no Invoices, Payments or Reports in the menu. The visit is there; a visit that is not yours is not.
- [ ] The visit's Appointment Details and the customer's page say what they owe. Untick "View customer balances" for Technician in Settings ->
      Roles, reload as the technician, and it is gone from both.
- [ ] On a termite visit, a material asks for linear feet, with square feet beside it as optional (bait asks for neither). "Also on this job"
      lists the support technician with their license. The amber line says what the record does not have yet; it never stops you.
- [ ] Time in, add a material, post the ticket, collect a check, time out. The date and time on the ticket are right.

**As the office again**
- [ ] Ticket Review: open the ticket. **Nothing scrolls sideways** at the window size you work at. Hover the five icons. Finalize, and let it
      generate the invoice.
- [ ] The service report shows the TPCL number, everyone on the job with their license, the bill-to address and the feet treated. You know
      rule 7.144; say what it still lacks.
- [ ] The invoice, its PDF and Payments all carry today's date. Do this once after 6 PM: that is when it used to be wrong.
- [ ] Confirm the payment and apply it. The invoice reads Paid; the location's balance agrees.
- [ ] With Resend and Stripe (test mode) connected: email the invoice to yourself with a pay link, open the link on this computer, and pay with
      a Stripe test card. A `localhost` link does not open on a phone.

## 2. The real server

### What it needs
- **A host** that keeps ONE copy of a Node 22 (or 24) program running all day, and PostgreSQL 16. One copy, not two: sign-in limits and
  a few settings live in the program's memory. The nightly billing runs inside it, so a host that puts an idle program to sleep will not do.
- **HTTPS** in front of it, passing the usual `X-Forwarded-Proto` and `X-Forwarded-For` headers. Without HTTPS nobody can sign in.
- **A web address** of your own, for example `app.` in front of your domain. Customers see it in every pay link.
- **Backups of the database**, daily, kept for at least 30 days, and one of them restored once before you rely on them. Everything is in the database,
  PDFs, graphs, photos and labels included; the server's own disk holds nothing, so a new release loses nothing. Expect about half a megabyte
  a picture. Your logo is a link to a picture, so host that picture somewhere that stays up.

### Its settings
| Variable | What |
|---|---|
| `DATABASE_URL` | The host gives it to you. Many hosts need `?sslmode=require` at the end |
| `SESSION_SECRET` | 32 characters or more, made for this server. Without one the server does not start |
| `PAYMENT_CREDENTIALS_KEY` | Encrypts the Stripe and Resend keys. **Keep a copy outside the server**: a restored database is no use to Stripe or Resend without it |
| `APP_BASE_URL` | The `https://` address, nothing after it |
| `PORT` | Usually set by the host |

Make the two secrets with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`, once each. Never put them in the repository.

### The first start
1. `npm ci`, `npm run build`, then `npm run db:push` **once**, against the empty database.
2. `npm run start`. If something is missing it says what and stops.
3. The log prints one link. It sets the password of the first login, works once, and is good for 7 days; a restart prints a new one.
4. Settings -> Users: put your own name and email on that login, then invite everyone else.

A real server starts with the settings lists and nothing else: no demo customers, technicians or logins. Start it on an **empty** database, not
on a copy of the development one, whose customers are made up.

### Before the first real customer
- [ ] Settings: the company's name, logo, address and phone; the time zone; the tax rate (it starts at 8.25%, Texas).
- [ ] Service types, agreement templates, billing plans and **cancellation policies**: the starting prices and the $99 cancellation fee are
      examples. Set yours or turn them off. "ACH Autopay" is on the list but bank drafts are not built yet.
- [ ] Materials with their EPA numbers, and target pests.
- [ ] Settings -> Payments: Stripe's **live** keys, and its webhook pointing at the address the page shows.
- [ ] Settings -> Email: Resend's key, your sender on a domain Resend has verified, and its webhook. Send one invoice to yourself.
- [ ] Charge a real card of your own a small amount, and refund it.
- [ ] Automatic card charges and nightly invoice emails stay off until a week of invoices has looked right.

### Afterwards
A new version is `git pull`, `npm ci`, `npm run build`, restart. The restart updates the database by itself; do not run `db:push` again. Take a backup first.
