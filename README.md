# MediSync

MediSync connects patients with nearby hospitals and doctors. Search hospital availability, request a bed, book an appointment, and attend accepted consultations online.

## Features

### Find care

- Search for a department or treatment and choose a general bed, ICU, or ventilator.
- Use browser location to find verified hospitals within the search area.
- Compare nearby matches using a transparent 100-point score: data freshness (30), drive estimate (30), estimated wait (25), and available-bed ratio (15). Verified status, a matching department with an on-duty doctor, and requested bed/wait eligibility are required filters, not score bonuses. Scores are comparative estimates, not medical advice.
- Compare estimated time to care, travel distance, bed availability, doctor wait, and data freshness.
- See the search location and matching hospitals on a map; open directions or call a hospital.
- Results can refresh when hospital information changes. Live traffic estimates are available when a TomTom key is configured.
- Send a bed request without creating an account, then check its status. Contact the hospital directly to confirm availability.
- Use the context-aware MediSync guide to launch hospital searches from prompts such as “Find a nearby hospital for cardiology with ICU.” It uses browser location only after permission and displays matches in the normal results list. The guide also helps with appointments, video calls, and patient tools; conversations stay in the browser and are not sent to an external AI service.

### Patient portal

- Register and sign in as a patient.
- Browse doctors at verified hospitals and request an appointment for a future date and time.
- Track appointment status, filter requests, and cancel a request while it is still pending.
- Join a video consultation after the doctor accepts the appointment.
- Review completed consultations and doctor notes.
- Keep a personal medication schedule, edit dose times, log doses taken today, and pause, resume, or complete a schedule.

### Doctor workspace

- Sign in with an account created by an administrator.
- Review incoming appointment requests and accept or decline them.
- Join video calls for accepted appointments.
- Complete consultations with notes, which become part of the patient's medical history.

### Hospital portal

- **Administrators:** add and verify hospitals, manage hospital details, create staff and doctor accounts, and remove hospitals.
- **Hospital staff:** manage their assigned hospital's bed availability and departments.
- Review incoming bed requests and accept or decline them.
- Maintain totals, available beds, expected wait, department treatments, on-duty doctor status, and average wait.

## Roles and access

| Role | Access |
| --- | --- |
| Patient | Hospital search, bed requests, doctor directory, appointment booking and history |
| Doctor | Assigned appointments, decisions, consultations and medical notes |
| Hospital staff | Bed/department availability and incoming bed requests for their hospital |
| Administrator | Hospital verification, staff/doctor accounts and hospital management |

Patients can search and request a bed without signing in. Patient registration is needed for appointments; doctors and hospital users must be provisioned by an administrator.

The medication tracker is patient-managed for personal reminders and record keeping. It does not create or change prescriptions; follow the instructions provided by a clinician. Dose check-offs are recorded for the current local day only.

## Local setup

Requirements: Node.js 20+ and MongoDB (local or hosted).

1. Copy `server/.env.example` to `server/.env`.
2. Configure `MONGO_URI`, a strong random `JWT_SECRET`, and unique `ADMIN_EMAIL` and `ADMIN_PASSWORD` values. `TOMTOM_KEY` is optional.
3. Optionally copy `client/.env.example` to `client/.env` and set `VITE_API_URL` if the API is not at `http://localhost:5000`.
4. In a terminal, install dependencies, seed the administrator, and start the API:

   ```powershell
   cd server
   npm install
   npm run seed
   npm run dev
   ```

5. In another terminal, install dependencies and start the client:

   ```powershell
   cd client
   npm install
   npm run dev
   ```

Open `http://localhost:5173`. Sign in to the Hospital portal with the configured administrator account to add hospitals and provision staff/doctors.

## Importing real hospital listings

From the `server/` directory, run `npm run import:osm` to import named hospital listings from OpenStreetMap state-by-state across India. The import may take several minutes. It queries only public regional directory data; it does not send patient locations to OpenStreetMap. It is safe to rerun without creating duplicate OSM records and leaves listings unverified until an administrator reviews them.

OpenStreetMap listings do not provide dependable live bed availability or on-duty doctor status. Before a listing becomes searchable, an administrator should confirm the facility, edit its contact/location details, add departments and bed availability, then verify it. Records already verified by an administrator are not overwritten on later imports. MediSync displays OSM attribution on imported search results; OSM data is available under the Open Database License (ODbL).

## Video and deployment notes

Video calls require camera/microphone permission and a secure browser context (HTTPS in production; localhost is allowed). MediSync uses a public STUN server; configure a TURN service for reliable calls across restrictive networks.

For deployment, set server `CLIENT_URL` and client build-time `VITE_API_URL` to the appropriate origins. Keep server secrets out of client configuration. Availability and appointment details are not emergency medical advice; confirm with the hospital. In India, call 108 or 112 for emergencies.

## Build and tests

Run `npm run build` from `client/` to build the frontend and `npm test` from `server/` to run the hospital-ranking and OSM-mapping tests.
