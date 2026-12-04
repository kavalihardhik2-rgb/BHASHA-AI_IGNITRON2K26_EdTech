# Contract: "Ask about this chapter"

Hardhik, Hrishikesh and Vamshi agree this before the event, so the frontend and backend can be built at the same time. Change it only after all three agree, and note the change in the commit message.

## Flow

1. The student uploads a chapter. The frontend uses the existing POST /api/documents/extract and keeps the returned text and extraction report.
2. The student types a question. The frontend sends the question and the chapter text to POST /api/chapter/ask.
3. The backend splits the text into numbered passages (Vamshi), picks the best 4 to 6 (Vamshi), asks the AI using only those passages (Hardhik), validates the answer and returns it.

The server keeps nothing between requests, the same as every other endpoint. The chapter text is sent again with each question.

## Request

```
POST /api/chapter/ask
{
  "chapter_text": "...",          // required, at most 150,000 characters
  "question": "Why do leaves look green?",   // required, 3 to 500 characters
  "answer_language": "kn",        // registry code
  "grade": 7,                     // 1 to 12
  "allow_untested": false
}
```

## Response

```
{
  "found": true,
  "answer": "Short answer in the answer language, pitched at the class.",
  "passages": [
    { "number": 12, "page": 4, "text": "Original passage text as in the chapter..." }
  ],
  "warnings": [],
  "provider": "gemini",
  "model": "..."
}
```

When the chapter doesn't answer the question:

```
{ "found": false, "answer": "This chapter does not cover that question.", "passages": [], "warnings": [], ... }
```

## Rules

- The answer may cite only passages that were sent to the AI. Any other passage number means the reply is rejected and retried once.
- `passages[].text` comes from our own split of the chapter, never from the AI, so the student always sees the real source.
- Use the number check: a number in the answer that's in none of the cited passages adds a warning.
- Errors use the existing error format from app/errors.py (for example, a language not allowed, or text too long).
