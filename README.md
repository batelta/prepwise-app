# PrepWise

A mobile app that helps job seekers prepare for interviews: it matches them with mentors, keeps their job applications in one place, and offers AI help along the way.

Final project, built by Batel Tesema, Shahar Hekter and Or Elbaz.

| Mentor home | Add a job application | Chat | Meetup date and time |
|---|---|---|---|
| <img src="docs/screenshots/mentor-home.png" width="200" alt="Mentor home page"> | <img src="docs/screenshots/add-application.png" width="200" alt="Adding a job application"> | <img src="docs/screenshots/chat.png" width="200" alt="Chat with a mentor"> | <img src="docs/screenshots/meetup-time.png" width="200" alt="Choosing a meetup date and time"> |

## What it does

**Job seekers**
- Request a mentor match by career field, language, preferred companies and working style
- Track job applications, and fill one in automatically from the link to a job post
- Plan sessions with a mentor, with tasks, files and a shared calendar
- Register to group meetups that mentors offer
- Chat with mentors, and ask an AI assistant questions

**Mentors**
- Follow their mentorship journeys and session requests
- Publish meetups with a date, length and number of participants

**Admins**
- Manage users and review how the matching weights perform

## Built with

| Part | Technology |
|---|---|
| App | React Native 0.76, Expo 52, React Navigation, React Native Paper |
| Server | ASP.NET Core 6 Web API |
| Database | SQL Server, stored procedures |
| Sign-in | Signed tokens (JWT), hashed passwords |
| Chat and notifications | Firebase Firestore |
| AI | Google Gemini |
| Matching analysis | Python, pandas, scikit-learn |

## Project structure

```
prepWiseClient/                   the app
prepWiseServer/                   the API
prepWiseServer/Database/          schema, stored procedures and demo data
prepWiseServer/MatchingAnalysis/  analysis of the matching weights
scripts/                          pack and start the app locally
tests/api_test.py                 checks of the API against a running server
```

## Run it locally

You need Windows, SQL Server, the .NET 6 SDK, Node.js and Android Studio with a virtual device named `PrepWise`.

1. **Database:** run `01_schema.sql`, `02_procedures.sql` and `03_seed.sql` from `prepWiseServer/Database`, in that order.
2. **Gemini key:** create `prepWiseServer/appsettings.Local.json`:
   ```json
   { "Gemini": { "ApiKey": "your key" } }
   ```
3. **Firebase:** copy `prepWiseClient/.env.example` to `prepWiseClient/.env.local` and fill it in. In the Firebase console:
   - open Authentication once (no sign-in method is needed);
   - create a private key in Project settings → Service accounts, and save it as `prepWiseServer/firebase-key.json`;
   - publish `firestore.rules` in Firestore Database → Rules.
4. **App packages:** run `npm install` in `prepWiseClient`.
5. **Start:** open `Start PrepWise.bat`. It starts the server, the virtual phone and the app. The first time, get Expo Go by running `npx expo start --android` in `prepWiseClient` once.

A database that was created before sign-in used tokens needs `04_upgrade_security.sql` once. The server hashes any text passwords when it starts, and creates its signing key in `prepWiseServer/auth.key`, which is not in git.

Demo users for the local database are in `03_seed.sql`. More details, in Hebrew: [docs/run-locally.he.md](docs/run-locally.he.md).
