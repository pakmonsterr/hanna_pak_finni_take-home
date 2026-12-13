# Site Behavior

_Last updated: 2026-12-13_

What the site does today, as built.

## Page

One page, top to bottom: the title "Fakey", the overview section, then the patient table. Fakey's own theme (`docs/live/design-standards.md`); the content spans the full window width.

## Overview

- **Patient Count:** the number of non-deleted patients (`GET /patients/stats`), in the heading font at 30px.
- **Breakdown:** a donut with one slice per status (Inquiry, Onboarding, Active, Churned) and a legend showing each status's count. Hovering a slice shows its count.
- Clicking a slice, or a legend entry, sets the table's status filter to that status and goes back to page 1. Other table state (search, sort, page size) is kept.
- The overview always counts all non-deleted patients; table search and filters don't change it.
- Status colors follow the lifecycle: Inquiry yellow, Onboarding lavender, Active teal, Churned grey. The table's and drawer's badges use a soft fill with dark text in the same hue; the donut uses a deeper shade of each (values in `docs/live/design-standards.md`).

## Patient table

**Columns**, in order: Status (colored badge), Last name, First name, Middle name (blank if none), Date of birth, Street (street 1 and street 2 joined with ", "), City, State, ZIP, Date added. Dates show as `DD-MMM-YYYY`; a date of birth is never shifted by time zone, and Date added is the date the patient was created in the viewer's time zone. Very long unbroken text wraps inside the Street and City columns.

**Toolbar**, left to right: the status filter (clearable, "All statuses" when empty), the search box, the Names/Address toggle and **Add patient**.

- **Search:** sent about 300 ms after typing stops. Names mode matches first, middle or last name; Address mode matches street 1, street 2, city, state or ZIP. Capped at 100 characters.
- **Sorting:** every column header sorts. Clicking cycles ascending → descending → off; clicking another column starts it ascending. Off is the default order, newest added first.
- **Pagination:** "from–to of total", a page-size menu (25, 50, 100; default 25) and page buttons. Changing the search, search mode, status, sort or page size goes back to page 1.
- **Clicking a row** opens the patient drawer in view mode. **Add patient** opens it with an empty form.

**State in the URL:** search, searchMode, status, sort, order, page and pageSize live in the query string (defaults are left out), e.g. `?search=mit&status=ACTIVE&sort=lastName&order=asc&page=2`. Refreshing keeps the table as it was, links can be shared, and back/forward step through changes (each typed search replaces the current entry instead of adding one). An invalid or unknown parameter is ignored and falls back to its default; a page past the end jumps to the last page.

## Patient drawer

A drawer on the right, over the page. Its X button and the dialogs' X buttons are labelled "Close" for screen readers.

- **View:** the patient's name as the title, a status badge, every field (blank optional fields show "—"; dates as `DD-MMM-YYYY`; Date added in the viewer's time zone) and the **history**, newest first: one dated entry per save (D-051). The first reads "Added as Inquiry". Each later save lists, one line each, its status change ("Inquiry → Active") and every other field it changed with the old and new values ("Middle name: — → Ann", "Date of birth: 15-Mar-1988 → 14-Mar-1988"; "—" for an empty value). A save that changed nothing adds no entry. **Edit** and **Delete** buttons.
- **Add / Edit:** a form with first, middle and last name, date of birth, status, street 1 and 2, city, state and ZIP. Required fields are starred.
  - Validated with the shared Zod schemas (with "today" in the browser's time zone). Errors show under each input when it loses focus and on Save. Errors the API returns for fields (`fields`) show on the matching inputs.
  - **Date of birth:** type `DD-MMM-YYYY` (e.g. `14-Mar-1988`, any letter case; `YYYY-MM-DD` also works) or pick from a calendar that opens at the decade view. Only 01-Jan-1900 through today can be picked or typed; anything else typed is not accepted and reverts when the input loses focus.
  - **State:** a searchable dropdown of the 56 codes; typing filters the list and highlights the first match, and Enter or leaving the field picks it.
  - **Status:** a dropdown of the four statuses (no default on Add).
  - **Save** is disabled with a spinner while saving. Add sends every field (`POST`); Edit sends only the fields that changed plus the `version` the edit started from (`PATCH`). An edit with no changes just goes back to view mode.
  - On success: a "Patient saved" toast (teal), the drawer shows the saved patient (with its refreshed history), and the table and overview refetch.
- **Duplicates:** `POSSIBLE_DUPLICATE` shows "A patient with this name and date of birth already exists at a different address", the matches (name, date of birth, address), and **Save anyway** (resends with `?confirmDuplicate=true`) and **Cancel**. `DUPLICATE_PATIENT` shows "This patient already exists" with the match, and nothing is saved.
- **Edit conflict:** `EDIT_CONFLICT` shows "This patient was changed by someone else" with **Reload**, which loads the latest version into the form (discarding the unsaved edits). Save is disabled until then.
- **Unsaved changes:** closing the drawer (X, Escape or clicking outside) or pressing Cancel with unsaved changes asks "Discard unsaved changes?" with **Keep editing** and **Discard**. Cancel on Edit returns to view mode; on Add it closes the drawer.
- **Delete:** a dialog "Delete Jane Smith?" (first and last name) with **Cancel** and **Delete**. Deleting soft-deletes the patient, shows "Patient deleted", closes the drawer, and the table and overview refetch.
- **Other failures:** a save or delete that fails for another reason shows a red toast with the error message. A patient that can't be loaded shows "Patient not found" (404) or "Couldn't load the patient" with **Retry**.

## Loading, empty and error states

Text meets WCAG AA contrast (checked by the end-to-end test's axe scan). The page content is inside a `main` landmark.

- **First load:** skeletons for the count, the donut and ten table rows.
- **Paging, sorting, filtering or searching:** the current rows stay visible under a loading overlay until the new page arrives.
- **No patients at all:** "No patients yet" with an **Add patient** button.
- **Search or status filter matches nothing:** "No patients match" with **Clear filters**, which clears the search and status (search mode, sort and page size are kept).
- **Request failure:** a toast that stays until dismissed, "Couldn't load patients" or "Couldn't load the overview", with **Retry**. A failed request is retried once automatically first. The toast closes when the data loads.
