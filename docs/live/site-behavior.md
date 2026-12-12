# Site Behavior

_Last updated: 2026-12-12_

What the site does today, as built. The patient drawer (view, add, edit, delete) is a stub until Phase 5.

## Page

One page, top to bottom: the title "Fakey", the overview section, then the patient table. Mantine's default theme; the content spans the full window width.

## Overview

- **Patient Count:** the number of non-deleted patients (`GET /patients/stats`), in a large font.
- **Breakdown:** a donut with one slice per status (Inquiry, Onboarding, Active, Churned) and a legend showing each status's count. Hovering a slice shows its count.
- Clicking a slice, or a legend entry, sets the table's status filter to that status and goes back to page 1. Other table state (search, sort, page size) is kept.
- The overview always counts all non-deleted patients; table search and filters don't change it.
- Status colors (placeholders until theming): Inquiry blue, Onboarding yellow, Active green, Churned gray. The table's badges use the same map.

## Patient table

**Columns**, in order: Status (colored badge), Last name, First name, Middle name (blank if none), Date of birth, Street (street 1 and street 2 joined with ", "), City, State, ZIP, Date added. Dates show as `DD-MMM-YYYY`; a date of birth is never shifted by time zone, and Date added is the date the patient was created in the viewer's time zone. Very long unbroken text wraps inside the Street and City columns.

**Toolbar**, left to right: the search box, the Names/Address toggle, the status filter (clearable, "All statuses" when empty) and **Add patient**.

- **Search:** sent about 300 ms after typing stops. Names mode matches first, middle or last name; Address mode matches street 1, street 2, city, state or ZIP. Capped at 100 characters.
- **Sorting:** every column header sorts. Clicking cycles ascending → descending → off; clicking another column starts it ascending. Off is the default order, newest added first.
- **Pagination:** "from–to of total", a page-size menu (25, 50, 100; default 25) and page buttons. Changing the search, search mode, status, sort or page size goes back to page 1.
- **Clicking a row** opens the drawer (a stub showing the patient's ID). **Add patient** opens it with the title "Add patient".

**State in the URL:** search, searchMode, status, sort, order, page and pageSize live in the query string (defaults are left out), e.g. `?search=mit&status=ACTIVE&sort=lastName&order=asc&page=2`. Refreshing keeps the table as it was, links can be shared, and back/forward step through changes (each typed search replaces the current entry instead of adding one). An invalid or unknown parameter is ignored and falls back to its default; a page past the end jumps to the last page.

## Loading, empty and error states

- **First load:** skeletons for the count, the donut and ten table rows.
- **Paging, sorting, filtering or searching:** the current rows stay visible under a loading overlay until the new page arrives.
- **No patients at all:** "No patients yet" with an **Add patient** button.
- **Search or status filter matches nothing:** "No patients match" with **Clear filters**, which clears the search and status (search mode, sort and page size are kept).
- **Request failure:** a toast that stays until dismissed, "Couldn't load patients" or "Couldn't load the overview", with **Retry**. A failed request is retried once automatically first. The toast closes when the data loads.
