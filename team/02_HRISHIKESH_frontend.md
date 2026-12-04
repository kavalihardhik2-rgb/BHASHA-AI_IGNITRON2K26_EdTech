# Hrishikesh S P: frontend

## Files you own

- frontend/src/App.jsx: routes and the side navigation
- frontend/src/pages/: every page except Explore3D.jsx (Mohan Krishna owns that one)
- frontend/src/components/: LearningContextForm (class, subject, topic picker), language.jsx (language selector with status labels), ui.jsx, common.jsx, viewers.jsx
- frontend/src/context/AppContext.jsx: default languages, class, online/offline state
- frontend/src/services/api.js: every call to the backend
- frontend/src/services/db.js: saved materials in IndexedDB
- frontend/src/services/speech.js: speech recognition and read-aloud
- frontend/public/sw.js: the service worker for offline use
- frontend/src/index.css: colours and Tailwind theme (see docs/DESIGN_SYSTEM.md)

## Before the event

1. Run `npm install` and `npm run dev`, with Hardhik's backend running, and try every page once.
2. Save a lesson, turn off Wi-Fi and reopen it from Saved materials. Then explain to someone else why that works: db.js stores the lesson, and sw.js serves the app files from its cache.
3. Read Summarizer.jsx closely. The new chapter screen will look like it: an upload, a language and class picker, and a result panel.
4. Agree API_CONTRACT_ask_chapter.md with Hardhik.

## At the event

Build the "Ask about this chapter" screen:

- Add askChapter() to services/api.js, matching the contract.
- New page, pages/AskChapter.jsx, with a route /ask-chapter in App.jsx and a link in the navigation under Student.
- Flow: upload a chapter (reuse the extraction call the summariser uses), show the extraction report, then a question box. Each answer shows the passages it came from, and a passage can be expanded to show the original text.
- When the answer is "not found in this chapter", show it plainly. Don't style it as an error.
- Save a question and its answer to Saved materials, using a new type in db.js.
- Disable the Ask button when offline, the same way other pages do.
- Add a button on the Summariser result: "Ask questions about this chapter".

Until Hardhik's endpoint is ready, build against the example response in the contract.

## What judges may ask you

- Why React and Tailwind? We could build fast with them, and the layout works on phones and on low-end laptops.
- How does offline mode work? The service worker caches the app itself, and saved work sits in the browser's IndexedDB. AI requests are never cached. Creating something new needs internet, and the app says so.
- Why store data in the browser and not on a server? There are no accounts yet, and a student's work never leaves their device.
- How is it accessible? Every page has keyboard focus and labels, and passes axe-core with zero violations on all 14 routes.

## Commands

```
cd frontend
npm install
npm run dev
npm run build
```
