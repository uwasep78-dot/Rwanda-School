# Google sign-in setup

The login page uses Google Identity Services and the backend verifies each Google ID token before issuing the application's normal JWT.

## 1. Create a Google OAuth web client

1. Open the Google Cloud Console and select or create a project.
2. Configure the OAuth consent screen / Google Auth Platform branding and audience for the application.
3. Create an OAuth client with application type **Web application**.
4. Add the exact production Vercel frontend origin to **Authorized JavaScript origins** (for example, `https://your-project.vercel.app`).
5. Add `http://localhost:5173` as an authorized JavaScript origin for local development.
6. Copy the OAuth **Client ID**. Do not create or expose a client secret for this ID-token-based flow.

## 2. Configure the frontend on Vercel

In the Vercel project, open Settings → Environment Variables and add:

- Name: `VITE_GOOGLE_CLIENT_ID`
- Value: the Google OAuth web client ID
- Environments: Production (and Preview/Development if needed)

Redeploy the frontend after saving the variable. Vite embeds this public client ID into the frontend build; it is not a password or secret.

## 3. Configure the backend on Render

In the Render service environment settings, add:

- Name: `GOOGLE_CLIENT_ID`
- Value: the same Google OAuth web client ID

Save the setting and allow Render to restart/redeploy the backend.

## 4. Account behavior

Google sign-in securely verifies the Google ID token on the backend and signs in an existing Rwanda School user whose email matches. Only verified Gmail and Google Workspace identities are accepted for email-based account matching.

First-time users must complete the existing student or company registration first. Registration collects required profile, phone, school/company, and verification-document information, so Google sign-in does not create an incomplete account or assign a role automatically.

## 5. Test

1. Open the deployed Vercel site and visit `/login`.
2. Select **Continue with Google**.
3. Use a verified Google account whose email already belongs to an enabled Rwanda School account.
4. Confirm the user reaches the dashboard matching their saved role.

If Google reports an origin error, check that the exact Vercel domain (including `https://`) is listed under Authorized JavaScript origins.
