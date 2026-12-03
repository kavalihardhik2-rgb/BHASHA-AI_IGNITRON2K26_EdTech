# Product Requirements Document (PRD)

## 1. Project Overview

**Project name:** BHASHA AI  
**Working tagline:** Bridging Languages. Empowering Learning.  
**Project type:** AI-powered multilingual learning and communication platform  
**Initial delivery context:** 24-hour software hackathon prototype

BHASHA AI is a multilingual education platform intended to help teachers create and deliver learning material in languages understood by their students. It aims to reduce language barriers through text translation, speech interaction, bilingual educational content and learning activities.

The product is designed around a configurable language system. Its initial language priorities are Indian languages beyond the three languages specifically listed in SIH26042. Ho, Mundari and Santhali are not part of the initial language shortlist for this project direction; they may be added later as optional language packs if required.

## 2. Problem Statement

Students may struggle to understand lessons when classroom instruction is delivered in a language different from the one they understand best. Teachers may also spend significant time translating explanations and preparing learning materials for students with different language preferences.

Generic translation alone may not be sufficient for education: lesson explanations need to preserve meaning, use age-appropriate wording and handle educational terminology consistently.

BHASHA AI proposes a shared platform where teachers can translate lesson content, generate bilingual learning resources and conduct basic multilingual learning activities.

## 3. Product Vision

Build a language-independent educational platform that can be extended to additional Indian and international languages without redesigning the entire application.

The platform should make it straightforward to:
- Select a source and target language.
- Translate educational text.
- Use speech input and audio output where supported.
- Generate bilingual lessons, worksheets and flashcards.
- Create quizzes and review student answers.
- Save selected learning materials for later access, including offline access where technically supported.

## 4. Target Users

### Primary users
- Teachers who need to explain lessons in more than one language.
- Primary and secondary students who prefer learning in a familiar language.

### Secondary users
- School administrators managing language and classroom settings.
- Content reviewers or educators who verify translations and learning materials.

## 5. Initial Language Direction

The language catalogue is configurable. The proposed Indian-language rollout is:

### Initial prototype priorities
- English
- Hindi
- Kannada
- Telugu

### Proposed expansion languages
- Tamil
- Malayalam
- Bengali
- Marathi
- Gujarati
- Punjabi
- Odia
- Assamese
- Urdu
- Sanskrit
- Kashmiri
- Nepali
- Konkani
- Manipuri (Meitei)

International languages such as French, Spanish, German, Japanese, Chinese and Arabic may be considered in a later expansion.

**Important language-support rule:** Listing a language in the product catalogue does not mean that every capability is available for that language. Text translation, speech recognition, text-to-speech, pronunciation support and offline operation must each be checked and tested separately. The prototype must clearly show which capabilities are verified for each language.

## 6. Core Product Modules

### 6.1 Multilingual Text Translator
- Accept text in a selected source language.
- Allow the user to select a target language.
- Display the translated text alongside the source text.
- Preserve paragraph structure where possible.
- Provide a way to flag or correct an inaccurate translation.
- Identify unsupported language pairs rather than silently returning unreliable output.

### 6.2 Voice Translation
- Capture speech when browser/device permissions and a supported speech service are available.
- Convert speech to text.
- Translate the recognised text.
- Play translated audio when a compatible text-to-speech voice exists.
- Display the recognised source text and translated text for review.

### 6.3 AI Lesson Generator
- Accept a subject, topic, grade/age range and language selection.
- Generate a simple lesson explanation.
- Generate a second-language version.
- Keep the output suitable for the selected learner level.
- Allow teachers to review and edit generated content before using it.

### 6.4 Worksheet and Flashcard Generator
- Generate short exercises from a teacher-provided topic or lesson.
- Create bilingual questions and answer keys.
- Generate simple flashcard content.
- Allow preview and export/print where feasible.

### 6.5 Student Learning Activities
- Present quizzes based on generated or teacher-provided content.
- Accept student answers.
- Provide feedback and explanations.
- Adjust question difficulty in a basic, transparent way based on recent performance, if implemented.

### 6.6 Teacher Workspace
- Select classroom language preferences.
- Save and revisit lessons and generated resources.
- Review student quiz results if classroom tracking is included.
- Manage saved content and language settings.

## 7. Functional Requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | User can choose source and target languages from the configured language catalogue. | Must |
| FR-02 | User can submit text for translation and view source and translated text. | Must |
| FR-03 | System indicates unsupported language pairs or unavailable capabilities. | Must |
| FR-04 | Teacher can generate a simple lesson from a topic and learner level. | Must |
| FR-05 | Teacher can request bilingual lesson content. | Must |
| FR-06 | User can use speech input for at least one verified language, if a suitable service is available. | Should |
| FR-07 | System can play translated speech for at least one verified target language, if supported. | Should |
| FR-08 | Teacher can generate a basic worksheet or quiz. | Should |
| FR-09 | Student can attempt a quiz and receive feedback. | Should |
| FR-10 | User can save generated learning material. | Could |
| FR-11 | Previously saved content can be opened without a network connection, if offline storage is implemented. | Could |
| FR-12 | Teacher can review and edit AI-generated translations and content. | Must |

## 8. Non-Functional Requirements

- **Usability:** Clear, simple interfaces for teachers and students.
- **Reliability:** Show understandable errors when an AI or speech service is unavailable.
- **Extensibility:** Language capabilities should be configured rather than hard-coded into individual screens.
- **Performance:** Keep the main prototype workflows responsive; measure latency instead of claiming a target without testing.
- **Privacy:** Collect only the information needed for the prototype. Avoid storing student voice recordings unless explicitly required and consented to.
- **Accessibility:** Use readable text, clear controls and captions/transcripts for audio content.
- **Maintainability:** Keep translation, speech, lesson generation and user-interface logic in separate modules.

## 9. Inputs and Outputs

| Workflow | Input | Output |
|---|---|---|
| Text translation | Source text, source language, target language | Translated text |
| Voice translation | Audio, selected language pair | Transcript, translated text, optional audio |
| Lesson generation | Topic, learner level, source/target language | Lesson explanation |
| Worksheet generation | Topic or lesson | Bilingual exercises and answer key |
| Quiz | Questions and student answers | Score and feedback |
| Saved learning material | Lesson or worksheet | Reusable saved content |

## 10. Hackathon Scope

The 24-hour prototype should prioritise a small number of complete, demonstrable workflows.

### Must-have prototype
1. Language selection with clearly identified supported pairs.
2. Working text translation for verified language pairs.
3. AI lesson generation in a selected language.
4. Bilingual lesson display.
5. Basic worksheet or quiz generation.
6. Teacher-friendly interface.

### Stretch goals
- Speech-to-text and translated audio.
- Flashcard generation.
- Student quiz flow and basic adaptive difficulty.
- Saved lessons and offline access to previously downloaded content.

### Explicitly not guaranteed for the prototype
- High-quality support for every language in the proposed catalogue.
- Universal speech recognition or text-to-speech coverage.
- Fully offline AI translation and generation across all languages.
- Production-grade school administration or student information management.

## 11. Out of Scope

- Replacing qualified teachers or curriculum authorities.
- Automatically certifying the correctness of translations.
- High-stakes student assessment or grading.
- Full learning management system functionality such as fees, attendance and school ERP.
- Guaranteeing support for all Indian or international languages at launch.
- Claiming real-time or offline performance without testing.

## 12. Success Criteria

The prototype is successful when:
- A user can select a supported language pair and complete a text translation.
- A teacher can generate and review a lesson in two selected languages.
- A worksheet or quiz can be generated from a lesson topic.
- Unsupported language capabilities are communicated clearly.
- The team can demonstrate the complete workflow reliably.
- The project documentation records tested language pairs, limitations and actual results.

## 13. Assumptions and Risks

- Availability and quality of translation and speech services vary by language pair.
- Low-resource languages may require curated data, human review or a specialised model.
- AI-generated educational content may contain factual or linguistic errors and must be reviewed by a teacher.
- API access, network connectivity, rate limits and usage costs may affect the hackathon build.
- Offline access to saved content is more achievable within the prototype than fully offline generative AI.

## 14. Open Decisions

- Final translation provider/model.
- Exact language pairs verified for text translation.
- Exact languages verified for speech input and speech output.
- Whether user accounts are needed for the demo.
- Whether saved content will use browser storage or a backend database.

## 15. Resolution of Open Decisions (2026-11-22)

| Open decision | Resolution |
|---|---|
| Final translation provider/model | Configurable LLM adapter: Anthropic Claude, Google Gemini or any OpenAI-compatible endpoint. Default models are set in `backend/.env.example`. Final choice for the demo depends on which key the team has. |
| Verified language pairs | None yet. EN/HI/KN/TE are `experimental` pending live-model tests and fluent-speaker review. |
| Languages verified for speech | None yet. EN/HI/KN/TE speech is `experimental` (Chrome Web Speech API); voice output depends on each device. |
| User accounts for the demo | Not needed; not implemented. |
| Browser storage vs backend database | Browser storage (IndexedDB). See PROJECT_MEMORY.md §12. |

The master project prompt added three requirements implemented on top of this PRD: the **textbook and paragraph summariser** (paste/PDF/DOCX, five formats, multilingual, level-adapted), the **student learning assistant**, and a **subject catalogue with academic levels (Classes 1–12)**.

## 16. Demo mode and user roles (clarified December 2026)

The prototype has no accounts. The teacher and student dashboards are two starting pages, not permissions: anyone using the app can reach every feature, and saved work belongs to the browser, not a person. Authentication, class management and teacher-only answer keys are planned, not built. The app is meant to run on the presenter's own computer.
