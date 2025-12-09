# FormFlow - Airtable Form Builder

A dynamic form builder that connects to Airtable for seamless data collection.

---

## Setup Instructions

### Frontend Setup

```bash
cd frontend
npm install
```

Create `.env` file:
```env
VITE_API_URL=http://localhost:5000/api
```

Start the development server:
```bash
npm run dev
```

### Backend Setup

```bash
cd backend
npm install
```

Create `.env` file:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/formbuilder
JWT_SECRET=your-secret-key
AIRTABLE_CLIENT_ID=your_client_id
AIRTABLE_CLIENT_SECRET=your_client_secret
AIRTABLE_REDIRECT_URI=http://localhost:5000/api/auth/airtable/callback
FRONTEND_URL=http://localhost:5173
ENCRYPTION_KEY=12345678901234567890123456789012
SESSION_SECRET=your-session-secret
```

Start the backend server:
```bash
npm run dev
```

---

## Airtable OAuth Setup Guide

1. Go to [Airtable Developer Hub](https://airtable.com/create/oauth)
2. Click **Register new OAuth integration**
3. Fill in:
   - **Name**: FormFlow
   - **Website**: `http://localhost:5173`
   - **Redirect URL**: `http://localhost:5000/api/auth/airtable/callback`
4. Select scopes:
   - `data.records:read`
   - `data.records:write`
   - `schema.bases:read`
   - `webhook:manage`
5. Copy Client ID and Client Secret to your `.env` file

---

## Data Model Explanation

### User
| Field | Description |
|-------|-------------|
| `airtableUserId` | Airtable user identifier |
| `email` | User email |
| `accessToken` | Encrypted OAuth token |
| `refreshToken` | Encrypted refresh token |
| `tokenExpiresAt` | Token expiration date |

### Form
| Field | Description |
|-------|-------------|
| `owner` | Reference to User |
| `title` | Form title |
| `airtableBaseId` | Connected Airtable base |
| `airtableTableId` | Connected Airtable table |
| `questions` | Array of form questions |
| `isPublished` | Publication status |

### Response
| Field | Description |
|-------|-------------|
| `formId` | Reference to Form |
| `airtableRecordId` | Corresponding Airtable record |
| `answers` | Submitted answers (JSON) |
| `status` | `active` or `deletedInAirtable` |

---

## Conditional Logic Explanation

Show/hide questions based on user answers.

### Operators
- `equals` - Exact match
- `notEquals` - Not equal
- `contains` - Value in answer

### Logic Types
- `AND` - All conditions must match
- `OR` - Any condition matches

### Example
```javascript
{
  logic: 'AND',
  conditions: [{
    questionKey: 'q_0_role',
    operator: 'equals',
    value: 'Engineer'
  }]
}
```

---

## Webhook Configuration

Webhooks sync Airtable changes to your database in real-time.

### Setup
1. Webhooks auto-register when you publish a form
2. Endpoint: `POST /api/webhooks/airtable`

### Events Handled
| Event | Action |
|-------|--------|
| Record updated | Updates local response |
| Record deleted | Marks as `deletedInAirtable` |

### Production Setup
Use ngrok to expose your local server:
```bash
ngrok http 5000
```
Update `AIRTABLE_REDIRECT_URI` with ngrok URL.

---

## How to Run the Project

### Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)
- Airtable account

### Quick Start

1. **Clone the repo**
   ```bash
   git clone <repository-url>
   cd FormBuilder
   ```

2. **Start MongoDB**
   ```bash
   mongod
   ```

3. **Run Backend** (Terminal 1)
   ```bash
   cd backend
   npm install
   npm run dev
   ```

4. **Run Frontend** (Terminal 2)
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

5. **Open** http://localhost:5173

---
