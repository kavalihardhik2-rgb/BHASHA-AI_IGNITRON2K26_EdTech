# Design System

This document defines the product's interface, interaction and technical design standards.

## 1. Product Design Direction

BHASHA AI should feel welcoming, clear and easy to use for both teachers and students. The interface should avoid technical language wherever possible.

Core design principles:
- Language-first navigation.
- Simple and readable layouts.
- Clear source-versus-target language presentation.
- Visible audio controls and transcripts.
- Teacher review before educational content is used.
- Consistent feedback for loading, success and errors.

## 2. Main Application Areas

```text
BHASHA AI
├── Home / Workspace
├── Translate
│   ├── Text Translation
│   └── Voice Translation
├── Create Learning Material
│   ├── Lesson Generator
│   ├── Worksheet Generator
│   └── Flashcards
├── Student Learning
│   ├── Lessons
│   └── Quizzes
├── Saved Materials
└── Language Settings
```

Only implement areas that are connected to working functionality in the hackathon prototype.

## 3. Primary User Flows

### Text Translation

```text
Open Translate
      |
Choose source language
      |
Choose target language
      |
Enter text
      |
Translate
      |
Review source and translated text
      |
Copy / save / use in lesson
```

### Lesson Generation

```text
Open Lesson Generator
      |
Enter subject and topic
      |
Choose learner level
      |
Choose language(s)
      |
Generate lesson
      |
Review and edit
      |
Save or create worksheet
```

### Voice Translation

```text
Open Voice Translation
      |
Choose language pair
      |
Start recording
      |
Review recognised transcript
      |
Translate
      |
Play translated audio if available
```

## 4. Language Selection Design

- Display language names in their familiar written form where possible, alongside English names.
- Provide search for a long language list.
- Separate source and target language selectors.
- Include a swap-languages action only when the reverse pair is supported.
- Show capability labels where necessary, such as “Text available” or “Voice experimental”.
- Do not list a feature as available when the selected language lacks a verified integration.

## 5. Translation Screen

Recommended layout:
- Source-language selector.
- Target-language selector.
- Source text area.
- Translate action.
- Translated text area.
- Copy action.
- Optional audio playback.
- Feedback or correction action.

The source and translated text should be visually distinct but equally readable.

## 6. Lesson Generator Screen

Recommended fields:
- Subject.
- Topic.
- Grade or learner level.
- Explanation length.
- Source language.
- Target language.
- Generate button.

Generated content should be divided into readable sections:
- Learning objective.
- Simple explanation.
- Examples.
- Key vocabulary.
- Quick revision questions.

These are proposed content sections and may be simplified for the prototype.

## 7. Worksheet and Quiz Screen

- Show student-facing questions separately from teacher answer keys.
- Use large, readable question text.
- Provide clear answer controls.
- Display feedback after submission.
- Avoid distracting animations that slow down the demo.

## 8. Visual Style

Suggested direction:
- Friendly, modern educational interface.
- Strong contrast and readable typography.
- Spacious cards and clear section headings.
- Simple icons with text labels.
- Avoid clutter and excessive gradients.
- Use a consistent spacing and component system.

Exact colours and fonts can be selected during implementation, but contrast and readability must be checked.

## 9. Responsive Design

The application should remain usable on:
- Laptop screens used by teachers.
- Tablets.
- Mobile phones used for quick learning activities.

Prioritise the translation and lesson-generation workflows on smaller screens.

## 10. Accessibility

- Use semantic headings and buttons.
- Ensure keyboard navigation for primary workflows.
- Provide visible focus states.
- Do not communicate status using colour alone.
- Provide text transcripts for audio.
- Use sufficiently large touch targets.
- Keep language labels readable and avoid truncating scripts.

## 11. Interaction States

Every asynchronous feature should include:
- Idle state.
- Loading state.
- Success state.
- Error state.
- Unsupported state where applicable.

Examples:
- “Translating…”
- “Translation complete.”
- “This language pair is not available yet.”
- “Speech recognition is unavailable for this language.”
- “Check your connection and try again.”

## 12. Design Consistency

Reusable components should include:
- Language selector.
- Language capability badge.
- Text input panel.
- Translation result panel.
- Audio player.
- Lesson card.
- Worksheet preview.
- Quiz question card.
- Loading indicator.
- Error message.

The interface must accurately reflect backend capabilities and must not use static demo output as though it were a live AI result.

## 13. As-Built Visual System (2026-11-22)

- **Colours** (defined as Tailwind theme tokens in `frontend/src/index.css`): ink (deep indigo `#1f1d4d`) for text and primary actions; marigold (`#f5a524`) for accents and highlights; leaf green for success; brick red for errors; warm paper background (`#fbf8f3`).
- **Type:** Baloo 2 for headings (an Indian typeface family with Devanagari support); Noto Sans plus Noto Sans Devanagari/Kannada/Telugu for body text, so scripts are not truncated or mixed with fallback fonts.
- **Status badges** always pair an icon and a text label (✓ Verified, ~ Experimental, ? Not tested, ✕ Unavailable), so status is never shown by colour alone.
- **Implemented reusable components:** language selector (grouped, native names, disabled when unsupported), capability badge, searchable subject/topic combobox that accepts custom text, lesson view + editor, worksheet preview (student sheet and answer key on separate tabs), quiz question card with instant feedback, flashcard with flip, Markdown output panel, Listen (TTS) button, Save button, loading/error/warning notices.
- Every AI result shows the provider/model and a “review before use” note. Print styles hide navigation for worksheets and lessons.
- Checked at 1366 px desktop and 390 px mobile (no horizontal overflow).

## 14. Accessibility changes (December 2026)

- `marigold-600` changed from `#c77700` to `#965500` so small orange labels reach 5.0 to 5.8:1 contrast on white, cream and pale-orange backgrounds. The hue is the same, slightly deeper.
- Muted text uses `text-ink-800/75` instead of `/60` or `/50` (5.6 to 5.9:1).
- Horizontally scrolling regions (the language matrix) are focusable with a label, so keyboard users can scroll them.
- The subject/topic picker announces the highlighted suggestion to screen readers.
- axe-core (WCAG 2 A/AA rules) reported 0 violations on all 14 routes after these changes.
