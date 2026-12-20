# Ravya SMS Manager – Backend API

A simple, functional MVP backend for managing authorized Android devices and their explicitly shared messages.

---

## Tech Stack

| Layer        | Technology                     |
|--------------|-------------------------------|
| Runtime      | Node.js (ES Modules)          |
| Framework    | Express.js                    |
| Database     | MongoDB + Mongoose             |
| Environment  | dotenv                        |
| Dev server   | nodemon                       |

---

## Project Structure

```
backend/
├── index.js                  ← Entry point
├── package.json
├── .env                      ← Local secrets (git-ignored)
├── .env.example              ← Template for new developers
├── config/
│   └── db.js                 ← MongoDB connection
├── models/
│   ├── Admin.js
│   ├── Device.js
│   ├── Consent.js
│   └── Message.js
├── controllers/
│   ├── admin.controller.js
│   ├── device.controller.js
│   ├── message.controller.js
│   └── dashboard.controller.js
├── routes/
│   ├── health.routes.js
│   ├── admin.routes.js
│   ├── device.routes.js
│   ├── message.routes.js
│   └── dashboard.routes.js
├── middlewares/
│   └── error.middleware.js
└── utils/
    ├── apiResponse.js
    ├── apiError.js
    ├── asyncHandler.js
    └── seed.js               ← Synthetic development data
```

---

## Setup

### 1. Prerequisites

- Node.js 18+
- MongoDB running locally (`mongodb://localhost:27017`) or a MongoDB Atlas URI

### 2. Install dependencies

```bash
cd backend
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/ravya_sms_manager
```

### 4. Seed synthetic development data

```bash
node utils/seed.js
```

This creates:
- 1 Admin record
- 4 Devices (Samsung, Pixel, OnePlus, Xiaomi)
- 4 Consent records
- 40 Messages (10 per device)

### 5. Start development server

```bash
npm run dev
```

Server starts at `http://localhost:5000`.

---

## API Reference

Base URL: `http://localhost:5000/api/v1`

### Health Check

| Method | Endpoint        | Description      |
|--------|-----------------|------------------|
| GET    | `/health`       | Server health    |

**Sample response**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Server is running",
  "data": { "database": "connected" }
}
```

---

### Admin

| Method | Endpoint          | Description            |
|--------|-------------------|------------------------|
| GET    | `/admin/profile`  | Get admin profile      |
| PATCH  | `/admin/profile`  | Update name or email   |

**PATCH body**
```json
{ "name": "New Name", "email": "new@email.com" }
```

---

### Devices

| Method | Endpoint                   | Description                        |
|--------|----------------------------|------------------------------------|
| GET    | `/devices`                 | List all devices (paginated)       |
| GET    | `/devices/:id`             | Get device by ID                   |
| PATCH  | `/devices/:id`             | Update deviceName or appVersion    |
| PATCH  | `/devices/:id/status`      | Update status or syncStatus        |
| DELETE | `/devices/:id`             | Revoke device (soft delete)        |
| GET    | `/devices/:id/messages`    | Messages for a specific device     |

**Query parameters for GET `/devices`**

| Param      | Type   | Description                           |
|------------|--------|---------------------------------------|
| page       | number | Page number (default: 1)              |
| limit      | number | Records per page (default: 20, max: 100) |
| search     | string | Filter by device name (case-insensitive) |
| status     | string | ACTIVE \| INACTIVE \| REVOKED          |
| syncStatus | string | ENABLED \| PAUSED                     |

**Sample request**
```
GET /api/v1/devices?page=1&limit=5&search=samsung&status=ACTIVE
```

**PATCH `/devices/:id/status` body**
```json
{ "status": "INACTIVE", "syncStatus": "PAUSED" }
```

---

### Messages

| Method | Endpoint         | Description                        |
|--------|------------------|------------------------------------|
| GET    | `/messages`      | List all messages (paginated)      |
| GET    | `/messages/:id`  | Get message by ID                  |
| DELETE | `/messages/:id`  | Delete a message                   |

**Query parameters for GET `/messages`**

| Param     | Type   | Description                              |
|-----------|--------|------------------------------------------|
| page      | number | Page number (default: 1)                 |
| limit     | number | Records per page (default: 20, max: 100) |
| search    | string | Filter by sender name                    |
| deviceId  | string | MongoDB ObjectId of device               |
| startDate | string | ISO date string (e.g. 2026-12-01)       |
| endDate   | string | ISO date string (e.g. 2026-12-20)       |
| category  | string | delivery \| bank \| promo \| general     |

**Sample request**
```
GET /api/v1/messages?page=1&limit=10&search=amazon&category=delivery
```

---

### Dashboard

| Method | Endpoint                      | Description                         |
|--------|-------------------------------|-------------------------------------|
| GET    | `/dashboard/stats`            | Aggregate counts                    |
| GET    | `/dashboard/device-summary`   | Per-device message counts           |
| GET    | `/dashboard/recent-messages`  | Latest messages with device info    |

**`/dashboard/stats` sample response**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Dashboard stats fetched successfully",
  "data": {
    "totalDevices": 4,
    "activeDevices": 3,
    "inactiveDevices": 1,
    "totalMessages": 40,
    "todayMessages": 10
  }
}
```

**`/dashboard/recent-messages` query params**

| Param | Type   | Description                        |
|-------|--------|------------------------------------|
| limit | number | Number of messages (default: 10, max: 50) |

---

## Standard Response Shapes

**Success**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Success",
  "data": {}
}
```

**Error**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Something went wrong"
}
```

**Paginated**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Data fetched successfully",
  "data": {
    "records": [],
    "pagination": {
      "currentPage": 1,
      "totalPages": 1,
      "totalRecords": 0,
      "recordsPerPage": 20
    }
  }
}
```

---

## Development Notes

- Run `node utils/seed.js` after any database reset to restore synthetic data.
- All device deletions are **soft revocations** — the record is kept with `status: REVOKED`.
- Duplicate messages are rejected by a compound unique index on `(deviceId, messageId)`.
- Real Android device integration is **not implemented** — secure pairing, consent flow, and production authentication are deferred to the next phase.
- OTPs, auth codes, and sensitive banking messages must be excluded before any real-device integration.

---

## Pending (Next Phase)

- Admin authentication (JWT)
- Secure device pairing flow
- Explicit consent management API
- Android app integration
