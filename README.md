# Student Time Table

Student timetable tracker for daily study planning, completion tracking, scanned uploads, search, and say-vs-do analytics.

## Features

- Add daily slots with subject (`chem`, `bio`, `gp`, `maths`, `econ`), start/end time, and work description
- Add a slot to plan work, tick Complete when the work is done, and tick Assessed once you review it
- Validations for required fields, end-after-start, overlaps, and upload type/size
- Upload a scanned timetable (JPG/PNG/WEBP/PDF) for a chosen day
- Search past timetables by keyword, subject, status, and date range
- Analytics: overall say-vs-do ratio, daily/subject charts, top incomplete reasons

## Run locally

```bash
npm install
npm run dev -- -H 0.0.0.0 -p 3001
```

Open [http://localhost:3001](http://localhost:3001). On a phone on the same Wi‑Fi use `http://<your-lan-ip>:3001`.

Data lives in SQLite at `data/planora.db`. Uploads land in `public/uploads/`.

### Import a timetable photo

To enable OpenAI vision for printed or handwritten timetables, add your key
to `.env.local` in the project root and restart the dev server:

```dotenv
OPENAI_API_KEY=your_api_key_here
# Optional override. Choose a model that accepts image inputs.
# OPENAI_VISION_MODEL=gpt-4.1-mini
```

On the upload page, choose a JPG, PNG, or WEBP and select **Read scan to text**.
Review and edit the transcription, using one slot per line (for example,
`Maths 08:00-09:30 Vectors`), then select **Save timetable**.
Reading with OpenAI sends the photo to the OpenAI API and uses billed API
usage. Without a key, the same button uses local Tesseract OCR.
You can also paste text or enter an optional manual slot. For PDF or HEIC,
convert the file to JPG/PNG to transcribe it, or provide the text yourself.

### Integration tests

With the dev server running:

```bash
npm run test:integration
```

Run this against a disposable dev database. The script prints the target URL and requires you to type `RESET` in an interactive terminal before deleting study entries, scan records, and daily events. It then verifies OCR upload and manual fallback.
