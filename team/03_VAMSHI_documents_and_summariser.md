# Gooty Vamshi Reddy: documents and summariser

## Files you own

- backend/app/services/documents/extract.py: PDF text page by page (pypdfium2), Word documents in order (python-docx), text-file decoding, OCR for scanned pages (Tesseract), and safety limits
- backend/app/services/documents/chunking.py: splitting long text on paragraph boundaries
- backend/app/services/documents/export.py: Word download
- backend/app/services/summarizer/service.py: notes for each part, then the final summary in the chosen format
- backend/app/services/text_safety.py: wrap_untrusted() for prompt-injection fencing, and the number checks (also handles Devanagari, Kannada and Telugu digits)

## Before the event

1. Download five or six NCERT chapter PDFs from https://ncert.nic.in/textbook.php. Pick different subjects and classes, and include one Hindi-medium chapter.
2. Run each one through the Summariser in all five formats. Keep a short note for each: pages read, any pages unreadable, whether the notes are accurate, and any number warnings.
3. Read chunking.py and summarizer/service.py until you can draw on paper how a 40-page chapter becomes one summary.
4. Agree the retrieval part of API_CONTRACT_ask_chapter.md with Hardhik.

Don't put the NCERT PDFs in the GitHub repository. They belong to NCERT. Keep them on your laptop.

## At the event

Build the retrieval step for "Ask about this chapter":

- A function that splits the extracted chapter into numbered passages of about 1,000 to 1,500 characters, using chunk_text(). Keep the page number with each passage where the extraction report has it.
- A function that picks the 4 to 6 passages most likely to answer a question. Start simple: count how many words from the question appear in each passage, ignoring common words. This works without any new library and you can explain it in one sentence. Note in the docs that it only matches words in the same language as the chapter.
- Tests in backend/tests/ with a small sample text, checking that the right passage is chosen for a few questions.
- Then test the whole feature on your NCERT chapters with Hardhik, and write down where it fails.

## What judges may ask you

- How do you handle a 100-page textbook? Text is extracted page by page and the report says which pages produced text. Long text is split into parts of about 12,000 characters on paragraph boundaries. Each part becomes notes, and a final step joins the notes.
- What about scanned books? Scanned pages go through Tesseract OCR if it's installed. If it isn't, those pages are listed as unreadable. Nothing is invented for them.
- How do you stop the AI making things up? It's told to use only the source. Afterwards we flag any number in the summary that doesn't appear in the source.
- What if a document contains hidden instructions? Uploaded text is fenced with random BEGIN/END markers and the AI is told to treat it only as data.
- Limits? 15 MB per file, 120 pages, 20 OCR pages, and 60 MB unpacked for Word files. These limits block "zip bomb" documents.

## Commands

```
cd backend
pytest -q tests/test_documents.py
```
