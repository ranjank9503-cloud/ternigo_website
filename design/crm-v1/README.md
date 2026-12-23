# Ternigo CRM — v1 — entire project

This project’s pages, files, and uploads as this browser tab had them at export.
Anything left out is listed below.

## Contents

### Core screens

- `Main.dc.html` — 01 · My Day
- `Dashboard.dc.html` — 02 · Dashboard (manager)
- `Leads-board.dc.html` — 03 · Leads board
- `Leads-list.dc.html` — 04 · Leads list
- `New-lead.dc.html` — 05 · New lead drawer
- `Disposition.dc.html` — 06 · Disposition sheet
- `Profile.dc.html` — 07 · Lead / Traveller profile
- `Tasks.dc.html` — 08 · Tasks
- `Quote-builder.dc.html` — 09 · Journey: itinerary & quote
- `Booking-payments.dc.html` — 10 · Bookings: every Journey by status
- `Partners.dc.html` — 11 · Travel Partners

### Role dashboards

- `Dash-Admin.dc.html` — R1 · Admin dashboard
- `Dash-TeamLead.dc.html` — R2 · Team Lead dashboard
- `Dash-LQE.dc.html` — R3 · Lead Qualification Expert dashboard
- `Dash-TravelExpert.dc.html` — R4 · Travel Expert dashboard
- `Handoff-Assign.dc.html` — R5 · Qualified → assign to Travel Expert

### Performance & gamification

- `TE-Performance.dc.html` — G1 · Travel Expert · My performance
- `LQE-Performance.dc.html` — G2 · Lead Qualification Expert · My performance
- `Gamify-Options.dc.html` — G3 · Gamification options (catalogue)
- `Admin-Gamification.dc.html` — G4 · Admin · Goals & recognition
- `PT-Performance.dc.html` — G5 · Part-time Travel Expert · My performance (margin share)
- `Admin-Incentives.dc.html` — G6 · Admin only · Incentive plans
- `Admin-IncentivePlan.dc.html` — G7 · Admin only · Edit plan logic (threshold + rates by lead source)

### Admin settings

- `Admin-Users.dc.html` — A1 · Users, roles & teams
- `Admin-Scoring.dc.html` — A2 · Lead scoring & stage definitions
- `Admin-Assignment.dc.html` — A3 · Assignment rules
- `Admin-SLA.dc.html` — A4 · SLA & escalations
- `Admin-Pipeline.dc.html` — A5 · Pipeline, statuses & dispositions

### Quote flow

- `Quote-Flow.dc.html` — Q0 · Quote flow, end to end
- `Quote-Options.dc.html` — Q1 · Create quote with options
- `Quote-Send.dc.html` — Q2 · Review & send
- `Quote-Traveller.dc.html` — Q3 · Traveller's quote page
- `Quote-Traveller-Mobile.dc.html` — Q3 · phone 390
- `Quote-Revise.dc.html` — Q4 · Change request → edit v2
- `Quote-Compare.dc.html` — Q5 · Versions & compare
- `Quote-Approval.dc.html` — Q6 · Team Lead approval (discount / margin)

### Booking → trip → rebook

- `Lifecycle-Map.dc.html` — L0 · Lifecycle map: enquiry → trip → next trip
- `Journey-Hub.dc.html` — L1 · Journey hub & ready-to-travel gate
- `Journey-Payments.dc.html` — L2 · Payments: deposit, balance, TCS, partners
- `Journey-Documents.dc.html` — L3 · Documents: request, verify, re-request
- `Journey-Vouchers.dc.html` — L4 · Partner confirmations & travel kit
- `Trip-Portal.dc.html` — L5 · Traveller portal: all trips, to-do, documents, payments, itinerary, travel kit
- `Trip-Portal-Mobile.dc.html` — L5 · phone 390
- `Trip-Portal-Upload.dc.html` — L5b · Portal: upload a document (editable until accepted)
- `Trip-Portal-Upload-Mobile.dc.html` — L5b · phone 390
- `Departures.dc.html` — L6 · Departures, travelling now & issues
- `Post-Trip.dc.html` — L7 · Feedback, close & next trip
- `Journey-Change.dc.html` — L8 · Changes & cancellation after booking

### Automation

- `Admin-Automations.dc.html` — AU1 · Automations: all 77 by stage
- `Admin-AutoBuilder.dc.html` — AU2 · Automation builder · balance reminders
- `Admin-Runs.dc.html` — AU3 · Run log · failures become tasks
- `Admin-Templates.dc.html` — AU4 · Message templates · WhatsApp approval
- `Auto-Surfaces.dc.html` — AU5 · Automation in everyday screens
- `Admin-Availability.dc.html` — AU6 · Availability, shifts, leave & on-call
- `My-Availability.dc.html` — AU7 · Travel Expert: status & leave request
- `Admin-Hours.dc.html` — AU8 · Hours, holidays & quiet hours
- `Admin-Policies.dc.html` — AU9 · Payment, cancellation & document rules
- `Admin-Integrations.dc.html` — AU10 · Integrations & channels

### Forms

- `Form-Patterns.dc.html` — FM0 · Form patterns & where each form lives
- `Form-Task.dc.html` — FM1 · New task or follow-up (dialog)
- `Form-User.dc.html` — FM2 · Invite a team member
- `Form-Partner.dc.html` — FM3 · Add Travel Partner
- `Form-Issue.dc.html` — FM4 · Log a trip issue
- `Form-Absent.dc.html` — FM5 · Mark someone absent today
- `Form-DestRule.dc.html` — FM6 · Destination document rules
- `Form-Traveller.dc.html` — FM7 · Traveller details · phone
- `Form-Feedback.dc.html` — FM8 · Trip feedback · phone

### Other files

- `canvas.json` — the canvas: its pages, where each artboard sits, its notes and shapes
- `ds/ternigo/components/bundle.css`
- `ds/ternigo/components/bundle.js`
- `ds/ternigo/tokens.json`
- `assets/` — files uploaded to the design (images, fonts, media)
- `_runtime/` — what runs the pages in a browser; not part of the design

## Uploaded files

Images, fonts and media uploaded to the design are written once each under
`assets/` — 1 in this export — and the exported files refer to them there. A
reference a script puts together while the page runs (for example
`"/_blob/" + id`) is not rewritten and does not load from this folder.

### Missing from this export

These uploaded files could not be included, so wherever the design uses
them they do not load. Exporting again may pick them up.

- `_blob/970d36048293400616e64693187573fc` (used in `ds/ternigo/components/bundle.js`) — the server answered 404
- `_blob/c2bc439caac10a5b4654392b4269ef36` (used in `ds/ternigo/components/bundle.js`) — the server answered 404

A page in a subfolder may not show an upload that reaches it through a script, a data
file or an imported component, because those files link to `assets/` from a different folder.

## Viewing

To view a page, start a local web server in this folder (for example `python3 -I -m http.server`), then open an artboard’s `.dc.html` file through it. Opening the file directly may not work, because some browsers block its scripts.

## Left out of this export

The export never includes hidden files (files whose names start with a dot) or
files the editor keeps for its own use.

Uploads that could not be included are listed above, under “Missing from this export.”
