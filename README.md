# ContriLab

ContriLab is an experimental, offline-first practical learning prototype built for the **Ryze Hackathon 2026** under the theme **Accessible Education**.

The project explores how students and educators could create, document, access and share practical learning resources when laboratory access is limited, classes are overcrowded, or internet connectivity is unreliable. ContriLab can help people prepare and record practical work, but it does not replace laboratory equipment, supervision or hands-on experience.

ContriLab was developed within a hackathon timeframe. It is a prototype, not a mature or production-ready education platform.

## The problem

Practical learning can be difficult to access and organise when students have limited opportunities in a laboratory, or when resources and connectivity are unreliable. Practical instructions may also be difficult to distribute and students may need a convenient way to keep their work and notes together.

## How ContriLab approaches accessible education

ContriLab provides a place to prepare practical instructions and document work, with local storage and downloadable packages intended to support intermittent connectivity. Practical packages can be transferred as `.clab` files or shared through a short code when the API server is available.

The prototype is intended to complement practical education and make its resources easier to organise and reach. It does not provide laboratory equipment, verify experimental results, or substitute for in-person instruction and safe, supervised practice.

## Features

### Implemented in this prototype

- Create, edit, duplicate and locally publish practicals, including objectives, resources, safety notes, procedures, measurement fields and experimental data tables.
- Record practical work with participants, completed steps, measurements, table values, observations, conclusions, remarks and image attachments.
- Save practical records locally in the browser.
- Export and import practical packages in the existing `.clab` JSON format.
- Upload a `.clab` package through the API and share it using a short code. Importing the code downloads and validates the package before saving it locally.
- Browse metadata for published practicals in the online catalogue and download their packages for offline access.
- Use a service worker to cache the application shell for offline reopening.
- Store local practical data in IndexedDB.
- Create local submission records and place them in a local queue.

Local “publish” marks a practical as published on the device. To make a package available from the server-backed catalogue, the package must also be uploaded through the cloud-sharing flow and have published status.

### Not implemented or not connected yet

- Submission synchronisation to a remote service. Submission records and the sync queue currently remain local; the application does not send them to a server.
- Accounts, institution management, instructor verification, likes or ratings.
- Reliable community-wide activity analytics or download counts.
- Validation of experimental results, laboratory inventory management or replacement for supervised lab work.

## Screenshots

Screenshots are not included in the repository yet. Add current application screenshots in `docs/screenshots/` and replace these placeholders before submitting or publishing the project:

<!-- ![ContriLab dashboard](docs/screenshots/dashboard.png) -->

**Dashboard:** screenshot to be added.

<!-- ![Practical library](docs/screenshots/practical-library.png) -->

**Practical library:** screenshot to be added.

<!-- ![Practical workspace](docs/screenshots/practical-workspace.png) -->

**Practical workspace:** screenshot to be added.

## Technology

- **Frontend:** React 19 and Vite
- **Backend:** Node.js and Express 5
- **Server database:** SQLite through `better-sqlite3`
- **Browser storage:** IndexedDB
- **Offline application shell:** Service worker and web app manifest
- **Icons:** `lucide-react`
- **Package format:** ContriLab `.clab` JSON packages

The frontend communicates with the API through same-origin `/api` routes. During development, Vite proxies these requests to the local Express server.

## Run locally

### Requirements

- Node.js and npm versions compatible with the project dependencies
- A modern browser with IndexedDB and service worker support

### Install and start

```bash
git clone https://github.com/itsre3/contrilab.git
cd contrilab
npm install
npm run dev
```

The development command starts the Vite frontend and Express API together. Open the Vite development address shown in the terminal (configured as `http://localhost:8000`).

The API uses a local SQLite database and local package storage. These are development data stores; sharing and catalogue features require the API to be running. Browser-stored practicals and downloaded packages are kept separately in IndexedDB.

### Production build

```bash
npm run build
npm start
```

The build command creates the frontend in `dist/`. When that directory exists, the Express server serves the application as well as the API. Review the server and hosting configuration before deploying; this hackathon prototype has not been hardened or verified for production use.

## Project structure

```text
src/
  components/       Shared interface components
  data/             IndexedDB storage helpers
  pages/            Dashboard, library, workspace and management views
  utils/            .clab package, sharing and data-table helpers
server/
  routes/           Express API routes
  storage/          Uploaded practical package storage
  database.js       SQLite schema initialization
public/
  manifest.webmanifest
  sw.js             Offline application-shell caching
```

## Current limitations

- This is a hackathon prototype with limited real-world testing.
- The online library and code-based sharing need a reachable, running API and server-side storage.
- Offline mode supports locally saved or previously downloaded practicals; it cannot fetch new packages without a connection.
- Submission synchronization is not implemented. “Submit locally” saves the record and queues it on the device only.
- Local publishing and server availability are separate steps. A practical marked published on one device is not automatically uploaded.
- The prototype has no account system or institution-level permissions.
- Browser storage can be cleared or evicted by the browser or device. Export important work as a `.clab` file for transfer or backup.
- ContriLab does not replace physical laboratory resources, safe procedures, instructor guidance or hands-on learning.

## Possible future improvements

These are ideas, not current features:

- Implement a reliable, conflict-aware synchronization service for locally queued submissions.
- Add clearly governed contributor identities and institution support if the project needs them.
- Improve validation, error recovery and package/library administration for a hosted deployment.
- Conduct usability and accessibility testing with students and educators, including those with differing access needs and connectivity conditions.
- Add verified, privacy-conscious activity reporting only when reliable data sources and appropriate safeguards exist.

## Hackathon context and acknowledgement

ContriLab was created for the **Ryze Hackathon 2026**, responding to the theme **Accessible Education**. The project is an exploration of offline-first practical learning support within the constraints of a hackathon.

**AI-assisted development acknowledgement:** GitHub Copilot was used as an AI-assisted development tool during development. The developer directed the project, made the product and implementation decisions, tested the work and integrated the changes. Copilot assisted with development; it did not independently build or deliver the project.

## License

No license is currently specified in this repository. Unless a license is added, the project should not be assumed to grant permission to reuse, modify or redistribute its code.
