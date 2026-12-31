# PrepWise

A mobile app that helps job seekers prepare for interviews: it matches them with mentors, keeps their job applications in one place, and offers AI help along the way.

Final project, built by Batel Tesema, Shahar Hekter and Or Elbaz.

| Career chat | CV in the chat | Mentor home | Add a job application | Chat | Meetup date and time |
|---|---|---|---|---|---|
| <img src="docs/screenshots/career-chat.png" width="200" alt="Career chat with suggested job titles"> | <img src="docs/screenshots/career-chat-cv.png" width="200" alt="What was understood from a CV, waiting for approval"> | <img src="docs/screenshots/mentor-home.png" width="200" alt="Mentor home page"> | <img src="docs/screenshots/add-application.png" width="200" alt="Adding a job application"> | <img src="docs/screenshots/chat.png" width="200" alt="Chat with a mentor"> | <img src="docs/screenshots/meetup-time.png" width="200" alt="Choosing a meetup date and time"> |

## What it does

**Job seekers**
- Talk to a career advisor that suggests job titles (see below)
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
| AI | Google Gemini, or Claude through a server setting |
| Matching analysis | Python, pandas, scikit-learn |

## Career chat

An addition to the final project: instead of a long sign-up form, a new job seeker has a short chat in Hebrew or English. The advisor asks about their background, suggests up to three job titles, and only what the user approves is saved.

```mermaid
flowchart LR
  A[Short sign-up] --> B[Chat asks one question at a time]
  B --> C[Suggested titles]
  B -.->|attach a CV| F[Details from the CV]
  F -.->|correct or approve| B
  C -->|none fit| B
  C -->|approve, edit or reject| D[Profile: titles, field, roles, experience]
  D --> E[Mentor matching]
```

- **The model answers in a fixed JSON schema**, and the server checks every answer before it is shown. An answer that is not valid is asked for once more.
- **Titles are free text, matching is not.** Each title is mapped to a role in the app's own list, so the existing mentor matching works without changes.
- **The provider can be replaced.** Gemini and Claude are behind one interface, `ICareerAi`, and `Ai:Provider` in `appsettings.json` chooses between them.
- **A CV is information, not a file to keep.** A PDF or Word file is read in memory, by its content and not its name. The user sees what was understood, corrects it in their own words, and only then it is saved. The file is not kept, and nothing from it is written to the log. Phones, emails and links are removed from extracted text before it goes to the model. A scanned or Hebrew PDF is sent to the model as it is, because its text cannot be extracted reliably.
- **The chat can be stopped and continued.** It is saved on the server, and only its owner can open it.

The code is in `prepWiseServer/BL/Onboarding.cs`, `prepWiseServer/BL/CareerAi.cs`, `prepWiseServer/BL/CvFile.cs` and `prepWiseClient/CareerChat.jsx`. It was developed with the help of Claude Code. Planned next: personal improvement steps.

`docs/sample-cv` has CVs of people who do not exist, to try it with. The free tier of Gemini may use what is sent to it, so do not send a real CV through a free key.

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

To use Claude in the career chat, set `Ai:Provider` to `Claude` and add `"Claude": { "ApiKey": "your key" }` to the same `appsettings.Local.json`.

A database that was created before the career chat needs `05_upgrade_onboarding.sql` and `06_upgrade_cv.sql` once, in that order, and then `02_procedures.sql` again.

A database that was created before sign-in used tokens needs `04_upgrade_security.sql` once. The server hashes any text passwords when it starts, and creates its signing key in `prepWiseServer/auth.key`, which is not in git.

Demo users for the local database are in `03_seed.sql`. More details, in Hebrew: [docs/run-locally.he.md](docs/run-locally.he.md).
