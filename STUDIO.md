# CreatorOS Studio

## Run on this Mac

Start PostgreSQL, then run the following from the project root.

```bash
./studio-local.sh
```

Open [CreatorOS](http://localhost:3000) and create a local account. Stop both services with Ctrl+C in the launcher terminal. Use localhost in the browser because that is the configured frontend origin.

The launcher uses Java 17, Maven, Node and npm, PostgreSQL client tools, curl, OpenSSL and FFmpeg with libx264, ffprobe and libass. The launcher requires Groq settings in the repository root .env. It does not install or run a local AI model. The database user is the current macOS user with permission to create a database. Set PGPASSWORD if your local server requires it. The launcher uses creatoros_studio and backend/uploads/studio. Accounts in other databases are separate.

The local launcher uses a saved random signing key under backend/.local-asr. Keep that directory private. The frontend listens on loopback port 3000 and Spring on loopback port 8080. The local setup is separate from Docker Compose, which uses cloud providers by default. Do not set the Docker image to local transcription without installing the Python runtime and model there.

## Using the studio without spending money

Cloud AI starts paused for each account. Keep it paused for a workflow that sends no requests to Groq. You can still use the editor, subtitle tools, teleprompter, thumbnail designer and publishing planner. No local AI model is required. The launcher expects the existing Groq configuration even when requests are paused.

1. Open a project. Type or paste your script in **Open teleprompter**. Adjust words per minute, text size and mirroring. Download a copy before leaving. Teleprompter edits stay in this tab.
2. Under **Video**, upload a file and choose **Edit source**. Import a UTF-8 SRT file or enter captions for a selected range. Choose a target length and **Find moments offline**. This browser tool uses cue boundaries, pauses, keywords and speech density. The results are suggestions.
3. Use **Split long captions** for shorter lines. The timing is estimated from word counts. Preview it before export. Undo and redo apply to this editing session. Save a revision to restore your edits after refresh.
4. For vertical output, select **9:16** and adjust horizontal focus. Pick Classic, Lime or Box captions. Audio leveling targets −16 LUFS during export. Preview and export can differ slightly.
5. Pause on a frame and choose **Design thumbnail**. Adjust the headline and accent, then download a 1280 × 720 PNG.
6. Choose **Create post**, write your copy, select a date and save. Use **Reset to selection** when changing excerpts. The dashboard planner lets you edit, copy, mark published or download dated reminders as an ICS file. Nothing is published automatically. Deleting the source project also removes its drafts.

## Optional cloud workflow

Check the [Groq billing page](https://console.groq.com/settings/billing) for the account that owns the key before choosing **Confirm free plan**. This switch records your confirmation. It cannot inspect or change Groq billing. If unsure, stay paused.

The studio reserves up to 30 text calls and 120 audio minutes across the installation per UTC day. Reservations count attempts, including failures. They exclude usage from other apps, external token limits and earlier versions of CreatorOS. These limits are local controls and cannot guarantee a zero bill on a paid plan. Pause AI to block subsequent requests. In-flight calls may finish.

For a social publishing kit, select a captioned range, choose **Create post**, pick a writing style or language and click **Generate with Groq**. This sends up to 6,000 characters of selected captions. Review the suggestions, then save each channel separately. Identical requests for that video reuse the cached result. Switching to another suggestion replaces the unsaved text.

## Make a clip with cloud transcription

1. Create a project and open Video. Add a short MP4 with clear speech. H.264 and AAC are recommended for browser playback.
2. Choose **Process with cloud transcription**. You can reload the page while processing. Single-instance startup recovery requeues unfinished jobs. If the detector finds no highlight, use **Edit source**.
3. Choose **Preview & edit** on a highlight. Use the two sliders or numeric fields to set in and out points. Click a transcript timestamp to seek. Each line has its own In and Out shortcuts. To add a new caption, select its range first and then click **Caption selected range**. Restore the desired export range afterwards.
4. Choose original framing or a centered 9:16 crop. The preview approximates the burned subtitles. Save a revision before leaving. The last 20 revisions are listed. You can open a previous version, change it and save another copy.
5. Download an SRT, or export an MP4 with the Burn in captions checkbox on or off. Export selections are limited to 0.25–180 seconds. The Clips tab also provides unedited downloads.

## AI settings

Set AI_PROVIDER and WHISPER_PROVIDER to groq in the root .env. Use GROQ_API_KEY for your private key, GROQ_MODEL for the script model and WHISPER_GROQ_MODEL for speech recognition. Restart the launcher after changes. The backend sends script prompts and extracted audio to Groq. Check your Groq plan and quotas before use. The app splits audio into ten-minute WAV files and stores successful part transcripts for retries. Words at chunk boundaries can need corrections.

## Verification and limits

Run `cd backend && JAVA_HOME=$(/usr/libexec/java_home -v 17) mvn test` on macOS for the detector tests. Run `cd frontend && npm ci && npm run build` with the local server stopped for a clean production build.

For a browser regression check, upload an 11-second spoken MP4, start processing, reload during transcription, open a highlight, change its first caption, select 9:16 and trim from 1 to 5 seconds. Save, refresh, then export both formats. Expect a four-second 720 × 1280 MP4 with audio and an SRT whose timestamps start relative to the selection.

This is a single-server build. Keep one backend instance. The browser loads the source into memory, so large files may strain mobile devices. Source files must fit the multipart limit of 500 MB including request overhead and the two-hour duration cap. Transcription quality varies with language and noise. Highlight ranking uses heuristics. Cleanup runs after database commit and logs filesystem failures. Back up both PostgreSQL and the uploads directory together.
