# MediSync

MediSync helps patients find nearby hospitals, request a bed or doctor appointment, and join an accepted video consultation. Hospital staff and administrators maintain availability through the web interface.

## Requirements

- Node.js 20 or newer
- MongoDB (local or hosted)

## Local setup

1. Copy `server/.env.example` to `server/.env`.
2. Set `MONGO_URI`, a strong random `JWT_SECRET`, and unique `ADMIN_EMAIL` / `ADMIN_PASSWORD` values in `server/.env`. Add `TOMTOM_KEY` if live traffic estimates are enabled.
3. Optionally copy `client/.env.example` to `client/.env`. The default API URL is suitable for local development.
4. Install and start the API in one terminal:

   ```powershell
   cd server
   npm install
   npm run seed
   npm run dev
   ```

5. Install and start the client in another terminal:

   ```powershell
   cd client
   npm install
   npm run dev
   ```

Open `http://localhost:5173`. The server runs on `http://localhost:5000` by default.

## Using the application

- **Find care:** share browser location, select a department and bed type, then compare nearby verified hospitals. Patients can send bed requests without signing in.
- **Patient / doctor portal:** patients can register and book appointments with listed doctors. Doctors are created by an administrator; they can review requests, accept or decline, and record notes when completing a consultation.
- **Hospital portal:** administrators can create and verify hospitals, manage doctors and staff, and maintain bed and department information. Staff can manage their assigned hospital.
- **Video consultations:** both participants must be signed in and the appointment must be accepted. Camera and microphone access requires a secure context (HTTPS, except on localhost). The app uses a public STUN server; production deployments should configure a TURN service for networks where direct peer connections are blocked.

Availability and appointment information is not emergency medical advice. Confirm details directly with the hospital. For emergencies in India, call 108 or 112.

## Validation

Build the client with `npm run build` from `client/`. The repository does not currently define an automated test script.

For deployments, set `CLIENT_URL` in the server environment and `VITE_API_URL` in the client build environment to the deployed origins. Never put server secrets in client environment variables.
