# Find Kopi

Find Kopi is a consumer coffee-shop directory and a geospatial site-analysis prototype for Pangkalpinang. The React app and Express API are separate projects and must be started in separate terminals.

## Requirements

- Node.js 20 or newer
- MySQL 8.0.16 or newer (the supplied dump targets MySQL 8.4)

## Database setup

1. Create a new, empty MySQL database named `site_kedaikopi_pangkalpinang` using phpMyAdmin or your MySQL client. The supplied dump does not create or select its database for you.
2. Select that database in phpMyAdmin, then import `backend/database/seed_geospatial.sql`. It creates the districts, competitors, POIs, users, and candidate sites from the supplied data. For MySQL CLI imports, select the database explicitly, for example: `mysql -u root -p site_kedaikopi_pangkalpinang < backend\database\seed_geospatial.sql`.
3. Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials and a long random `JWT_SECRET`. The dump includes the admin account `admin.gis@pangkalpinang.go.id` without a password. To enable it, set `ADMIN_EMAIL=admin.gis@pangkalpinang.go.id` and choose a unique `ADMIN_PASSWORD` of at least 12 characters in `backend/.env`. The API assigns the initial password the first time it starts with those settings. The API adds application tables and columns on startup without deleting the imported spatial data.

Import the seed only into a new, empty database. It contains sample spatial records and is not an idempotent data migration; do not import it over a database containing records you need to preserve.

## Run the API

In terminal 1:

```powershell
cd backend
npm install
npm run dev
```

The API listens on `http://localhost:4000`. To provision an administrator, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` before starting the API. If the email already belongs to an admin without a password, the API sets its initial password; otherwise it creates a new admin account. Registration from the public website always creates a regular user and cannot grant admin access. Never use a real or reused password in local development.

Open `http://localhost:5173/admin` or select **Login Admin** in the website footer to reach the admin sign-in page. The admin password is never embedded in the frontend or source code.

## Run the frontend

In terminal 2:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). The frontend calls the API at `http://localhost:4000/api`; set `VITE_API_URL` in `frontend/.env` if needed. Map tiles come from OpenStreetMap through Leaflet; no maps API key is required.

## Tests and production builds

```powershell
cd backend
npm test
```

```powershell
cd frontend
npm run build
```

