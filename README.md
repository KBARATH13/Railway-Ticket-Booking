# Barath Railway frontend

The React + TypeScript frontend lives in this package. The root
`start-dev.bat` launcher serves it through Vite and ngrok. The legacy static
frontend was removed after feature verification and user approval.

## Run locally

Install frontend dependencies once:

```powershell
cd frontend
npm ci
```

### Local Vite development

Start the backend and frontend in separate terminals:

```powershell
cd Backend
node server.js
```

```powershell
cd frontend
npm run dev
```

Open the URL Vite prints (normally `http://localhost:5173`).

### React + Express + ngrok launcher

From the project root, run:

```powershell
.\start-dev.bat
```

The launcher checks the backend health endpoint, starts Express if needed,
starts the Vite-backed `dev-server.js` on port 5173, opens the local app, and
starts `ngrok http 5173`. Vite proxies `/api/*` and `/health` to
`http://127.0.0.1:3000`; Express is not exposed as a second public tunnel.
Install `ngrok` and configure its authentication before using the launcher.

The Vite server allows ngrok's standard hostnames. For a custom tunnel domain,
set `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` to its exact hostname before
launching.

## Checks

Run these from `frontend/`:

```powershell
npm run build
npm run lint
```

The build produces static assets in `dist/`. `npm run preview` serves that
build locally.

## Source layout

- `src/components/` — shared navigation and application shell
- `src/pages/` — home, authentication, trains, booking, and booking history
- `src/api.ts` — typed API requests and bearer-token handling
- `src/auth.ts` — local session storage helpers
- `src/types.ts` — API and domain types

## Journey, coach, and booking features

- The trains page initially shows five curated tourist journeys, not a
  historical popularity ranking. Use Hotpicks or the four directional filters
  to browse trains, then select a train to see its classes and booking options.
  Enter a departure station, destination station, and travel date to search
  for date-specific availability. Choosing a filter returns to browsing.
  Departure and destination must be different stations.
  Station suggestions include route stops and appear as you type. Train
  details are fetched for the selected filter, journey, or train rather than
  loading every train's details at once.
  Search criteria stay in the address so browser Back restores them. The home
  destination field pre-fills the destination; add an origin and date to search.
- Travel dates cannot be before today in India. On either booking step, use
  Refresh to reload the selected coach's availability and fare without
  clearing passenger details.
- Freshly seeded sample trains use endpoint-only journeys. The first 13 retain
  their sample names and times, which are not verified railway timetables.
  All seeded trains run daily in this simulation, not necessarily in reality.
- Berth preferences are requests; the server may allocate another available
  berth when the preferred berth is unavailable.
- Fares are calculated by the Express server from the coach and journey
  distance. Currency is INR and the displayed values are illustrative.
- Modern bookings retain journey, service date, coach, berth, and fare
  snapshots. Legacy bookings remain readable and are explicitly labeled where
  the newer fields are unavailable.

Run the seed with `npm run seed` in `Backend/`. It adds missing trains
and simulation coaches, sets seeded trains to run every day in the simulation,
and labels older sample schedules. Existing trains'
routes, legacy seats, coaches, reservations, and bookings are not replaced:
they may still contain older illustrative intermediate stops and coach types.

The old class/layout table and old undated seat booking options are no longer
shown. To remove existing legacy seat inventory, stop booking activity and run
`npm run remove-legacy-seats` in `Backend/` for a dry run, then
`npm run remove-legacy-seats -- --apply`. The command saves the removed seat
records in `Backend/backups/`; coach reservations and booking history are not
removed. A concurrent change to a seat record stops the migration.

The seed also includes 40 directional timetable services: five in each of
north–south, south–north, east–west, west–east, east–south, south–east,
west–south and south–west, plus 100 services selected from the supplied railway
dataset across those eight directions. The selected records are stored in
`Backend/dataset-schedules.js` and do not require the original datasets.
The 40 timetable services use origin–destination labels to distinguish similar
express services; these labels are not necessarily official train names.
They show origin and destination only. Dataset station names and times may be
outdated; all times are snapshots, not live status, and daily operation is
simulated. Arrival can be on a later day. Check
[NTES](https://enquiry.indianrail.gov.in/mntes/) for current details.

The seed also includes two illustrative trains in each direction between the
27 distinct primary state-capital cities (Chandigarh serves two states). Their
names and times are generated examples, not verified services or rail routes;
they have endpoint-only journeys.

Run `npm run seed` in `Backend/` after updating to add four separately
identified simulation coaches to each seeded train. Re-running it does not
replace existing coaches, reservations, or bookings. Sleeper (SL) has 64
sample berths (INR 500 per passenger), AC Chair Car (CC) has 50 sample seats
(INR 400), AC 1 (1A) has 16 sample berths (INR 1,200), and AC Economy (3E)
has 72 sample berths (INR 700). These layouts, classes, capacities, fares,
availability, and bookings are illustrative, not actual Indian Railways
inventory or tickets. Simulation bookings cover the full origin-to-destination
journey only. Existing separately identified coaches are preserved.

Simulation bookings and their seat reservations are stored together on the
train document in one atomic update and appear alongside existing bookings in
history. This is a local simulation, not an integration with railway systems.

Most snapshots are based on secondary transcriptions of the Indian Railways 2026 lists for
[Rajdhani](https://ir.indianrailways.gov.in/railwayboard/uploads/directorate/coaching/TAG_2026/Rajdhani_Exp.pdf),
[Duronto](https://ir.indianrailways.gov.in/railwayboard/uploads/directorate/coaching/TAG_2026/Duronto_Exp.pdf),
[Humsafar](https://ir.indianrailways.gov.in/railwayboard/uploads/directorate/coaching/TAG_2026/Humsafar_Exp.pdf),
and [Antyodaya](https://ir.indianrailways.gov.in/railwayboard/uploads/directorate/coaching/TAG_2026/AntyodayTrains.pdf).
The transcriptions are available at [Hello Accounting](https://helloaccounting.in/trains).
The 12201/12202 Garib Rath endpoints appear in the official train index;
their snapshot times use [ixigo](https://www.ixigo.com/trains/12201)
and [Etrain](https://etrain.in/train/12202) snapshots.
