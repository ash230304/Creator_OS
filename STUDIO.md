# CreatorOS Studio

## Run on this Mac

Start PostgreSQL, then run the following from the project root.

```bash
./studio-local.sh
```

Open [CreatorOS](http://localhost:3000) and create a local account. Stop both services with Ctrl+C in the launcher terminal. Use localhost in the browser because that is the configured frontend origin.

The launcher uses Java 17, Maven, Node and npm, PostgreSQL client tools, curl, OpenSSL and FFmpeg with libx264, ffprobe and libass. The launcher requires Groq settings in the repository root .env. It does not install or run a local AI model. The database user is the current macOS user with permission to create a database. Set PGPASSWORD if your local server requires it. The launcher uses creatoros_studio and backend/uploads/studio. Accounts in other databases are separate.

The local launcher uses a saved random signing key under backend/.local-asr. Keep that directory private. The frontend listens on loopback port 3000 and Spring on loopback port 8080. The local setup is separate from Docker Compose, which uses cloud providers by default. Do not set the Docker image to local transcription without installing the Python runtime and model there.

## Creator memory

Open **Dashboard → Set up memory**. The app saves one profile for your account in PostgreSQL. It remembers only the settings you explicitly save.

- **Writing** holds topics, audience, language, writing style, a call to action and phrases to avoid. On the project page or in Create post, expand **Review preferences** before selecting **Include writing preferences with this Groq request**. The checkbox starts off and resets after each request. The profile itself does not enable cloud access. Selected script tone and post style are still part of their normal requests.
- **Defaults** sets the platform for new projects, starting script tone and length, and the caption preset for videos without a saved revision. In Studio, select **Styles → Remember this style** to keep your exact font, motion, position, sizing and colors. **Use my style** applies it to an existing edit.
- **Corrections** stores up to 40 literal phrase replacements. In the Transcript panel, **Review fixes** shows changed lines. Apply them together, undo if needed and save a revision to keep the result. Correction rules stay local. If you later send corrected captions to Groq, the corrected text is part of that request.
- **Manage memory → Forget memory** clears the profile without deleting projects, scripts, saved revisions or post drafts. Reopen any existing tabs to refresh their defaults. When two tabs try to save conflicting profile changes, reload before trying again.

## Using the studio without spending money

Cloud AI starts paused for each account. Keep it paused for a workflow that sends no requests to Groq. You can still use the editor, subtitle tools, teleprompter, thumbnail designer and publishing planner. No local AI model is required. The launcher expects the existing Groq configuration even when requests are paused.

1. Open a project. Type or paste your script in **Open teleprompter**. Adjust words per minute, text size and mirroring. Download a copy before leaving. Teleprompter edits stay in this tab.
2. Under **Video**, upload a file and choose **Edit source**. Import a UTF-8 SRT file or enter captions for a selected range. Choose a target length and **Find highlights**. This browser tool uses cue boundaries, pauses, keywords and speech density. The results are suggestions.
3. Use **Split long captions** for shorter lines. The timing is estimated from word counts. Preview it before export. Undo and redo apply to this editing session. Save a revision to restore your edits after refresh.
4. For vertical output, select **9:16** and adjust horizontal focus. Pick Classic, Lime or Box captions. Audio leveling targets −16 LUFS during export. Preview and export can differ slightly.
5. Pause on a frame and choose **Design thumbnail**. Adjust the headline and accent, then download a 1280 × 720 PNG.
6. Choose **Create post**, write your copy, select a date and save. Use **Reset to selection** when changing excerpts. The dashboard planner lets you edit, copy, mark published or download dated reminders as an ICS file. Nothing is published automatically. Deleting the source project also removes its drafts.

## Mix video, music, images and text

1. Set the main video range, cuts and clip order first. Under **Layers**, select **Import media** to choose multiple local videos, songs or images. Use **Add text** for titles. Studio supports up to eight extra layers. The main edit sets the total duration.
2. Click a numbered layer to edit it. Drag its bar or enter a start time in seconds on the finished timeline. **Media in** skips ahead in the imported file. New layers begin at zero. Stagger their starts to show multiple shots in succession. Layers outside the finished range are clipped or skipped.
3. Video and image width at 100% fills the frame with a center crop. Set a smaller width and adjust X and Y for picture-in-picture. **Move forward** places an overlay above earlier layers. Full-screen layers can cover burned captions. Use **Preview mix** to check text placement and timing.
4. Imported videos start muted and music starts at 20%. Set source and layer volumes independently. Layer fades blend visuals and audio at both ends. **Dip to black** fades the picture at the opening, closing and timeline joins.
5. **Save revision** keeps this arrangement. Preview and MP4 export use the local renderer. The source player shows the original. Smart highlights exports use the original ranges without the mix.

Layer files stay on the local server under the source video's storage ID. Removing a layer only removes it from the current arrangement, so earlier revisions can still use the file. Files are retained on disk. Local renders with layers take an extra encoding pass.

## Arrange clips on the timeline

Choose the source In and Out points and finish pause and speech cleanup first. Changing that range or applying new cuts resets timeline order and trims. Undo restores the previous edit.

1. Below the range controls choose **Load frames & audio**. Studio reads frame timestamps and draws a waveform locally. Silent videos still support frame stepping.
2. Click the timeline ruler to seek. Zoom up to 8× and scroll for detail. Use comma and period to step through source frames or use the arrow buttons. Press **S** or choose **Split**. Keep at least 0.25 seconds per clip, with up to 12 clips in a selection of up to 180 seconds.
3. Drag the center of a blue clip onto another clip to change its position. Drag a blue edge to trim it. Drag a caption to move its timing in the original transcript. Retiming also shifts its word timestamps.
4. The player shows the source. **Preview timeline** renders the assembled result. Use Command or Ctrl + Z to undo and add Shift to redo. **Reset order & trims** keeps caption edits. Save a revision to reopen the arrangement later.
5. MP4, SRT, Create post and Repurpose follow the arrangement. Subtitle cues that cross a split can appear in both pieces. Split long captions first for finer control. The separate Smart highlights batch still uses source ranges.

The main timeline arranges one source. Use Layers for additional media. Reordered and trimmed MP4s use a second local encoding pass, which takes additional time.

## Repurpose a clip

1. In **Edit source**, load a transcript or import SRT. Set your range, apply any speech cleanup and choose **Repurpose** above the player.
2. Review the Instagram caption, LinkedIn post, X thread, YouTube description, carousel script and hashtag list. The browser selects excerpts using recurring words, numbers and questions. Timing near a trim point is estimated if captions lack word timestamps. Longer clips can include timestamps relative to the edited selection.
3. Open **Customize or rebuild drafts** to add a shared headline and call to action. Rebuilding starts a fresh set of drafts. Earlier saved copies stay in the planner. Review the text and hashtags before posting, especially for short clips or mixed languages.
4. Edit each format separately. **Copy draft** copies the current body. **Download all** includes all six headlines and bodies in one text file. **Save all to planner** stores unscheduled drafts in your dashboard. Save before navigating away. Nothing is published automatically.

This tool works without a model or cloud credits. **Create post** remains available for manual writing and optional Groq requests.

## Edit with a command

In **Edit source**, use the command field above the player. Choose **Example commands** or type a request. Join multiple instructions with “and”. Choose **Review edit**, inspect the proposed settings and use **Preview command** for a local MP4 render. **Apply edit** adds the whole command as one undo step. Use **Save revision** to keep the result.

- “Make this a 30-second Reel” sets a vertical crop and selects 30 seconds from the current In point, limited by the source. Changing the range clears earlier cuts and tracking. Cleanup can shorten the final output further.
- “Apply bold yellow animated captions” uses Archivo Black and a yellow accent. Try “Use Bubble captions” or “Hide captions”.
- “Remove all filler words and repeated takes” uses the transcript. Check estimated timings in the preview.
- “Remove silence and switch to vertical” scans for gaps of at least 0.7 seconds below −40 dB. “Normalize audio” enables leveling.

The command bar uses English patterns, with no language model or cloud credits. Unknown or conflicting instructions block the request. Use the manual controls for finer adjustments.

## Smart highlights

1. In **Edit source**, use a transcript or import SRT. Under **Smart highlights**, choose a maximum of 15, 30, 60 or 90 seconds. **Find highlights** checks the full transcript in your browser. The finder uses whole cues, skips clips under four seconds and stops at gaps longer than 1.5 seconds. Split long captions if a cue exceeds the target.
2. Review up to five non-overlapping suggestions. The 100-point score gives up to 25 points for opening phrases or questions, 20 for speaking pace, 20 for duration, 15 for sentence endings, 10 for a natural break and 10 for continuity. English and Hindi cues help identify openings. The score cannot predict views.
3. **Listen** plays the source. **Edit 9:16** sets a new vertical range and resets range-specific cuts and tracking. Undo restores the previous edit.
4. Check the clips you want and choose **Export in ZIP**. The local renderer processes them in rank order. The ZIP contains vertical MP4s and highlights.txt with source times and reasons. It uses a centered crop, current caption settings and audio leveling preference. Export individual edits separately for tracking and custom cuts. Cancelling stops after the current render and discards the batch.

## Compare a take with your script

1. Open **Video → Edit source**. Use existing captions or import an SRT under **Transcript**.
2. Open **Director**. Load a project script or paste one spoken point per line. A project script includes the hook, dialogue and call to action. Visual directions stay out of the comparison.
3. Review partial or missing lines and check the order. **Review** plays the corresponding source captions without changing your trim, framing or cuts. **Download review** saves a text checklist. **Save revision** keeps the script with this edit.
4. Correct inaccurate captions in **Transcript** and return to **Director** to see updated results.

The comparison runs in the browser without a model or cloud credits. It checks up to 100 points of 100 words each against the full edited transcript, including text outside the selected clip. It looks for shared words in order. Paraphrases, transcription errors and repeated takes can produce misleading matches. Check the recording before deciding to reshoot.

Words per minute uses the span from the first caption to the last. Repeats count adjacent identical words. Filler counts cover common English hesitation spellings. Gaps measure at least two seconds between caption cues and may contain sound.

## Animated caption presets

Open a video in Studio. Under **Transcript**, load an SRT, use the transcript from processing, or add a caption to the selected range. Open **Styles** beside Transcript to try the eight built-in presets. Neon highlights the current word, Punch zooms in, Bubble uses a dark background, Rush slides up, Editorial reveals the sentence, Headline sweeps color across words, Marker highlights handwritten text and Replay builds in a monospaced style.

Choose any bundled font, motion, accent color, font size, vertical position and word count. Single-word animations hide the grouping control. Long groups may shrink to fit. Use **Play selection** for a quick preview and **Preview rendered captions** to see the actual MP4 before downloading. Browser playback approximates the final rendering, particularly text size and wrapping. The classic static options remain under Finishing.

**Save revision** keeps the design with the timing and crop. New edits start with Neon. Reopening older saved edits keeps their original style until you choose a preset. The studio MP4 contains the animation. SRT, clean cuts and the initial automatic clip downloads are separate from the styled export.

Studio rendering is local. New cloud transcriptions request word and segment times together. Old transcriptions, edited lines with a changed word count and ordinary SRT files use estimated starts where matching word times are unavailable. Styles never trigger a transcription request. Pause removal adjusts word timings before export.

Font files from [Google Fonts](https://github.com/google/fonts) are bundled under frontend/public/fonts with their SIL Open Font Licenses. When launching the backend manually, start from the backend directory so it can locate these files.

## Automatically frame a moving speaker

Choose **Edit source → 9:16 → Auto reframe**. Use a landscape shot with a steady camera. The source inset shows the crop in lime. Play the selection to check the movement, then use **Preview crop** to render the final vertical video with your current captions and pause cuts.

- Click in the inset or move **Adjust here** to correct the framing around the playhead. A correction holds for roughly half a second on each side and blends back to the automatic path.
- **Lock here** replaces the entire path with a single position. Undo restores the previous track. A rescan replaces manual corrections.
- Save a revision to keep the track. Changing the start or end resets tracking. Removing pauses keeps the framing aligned to source time.
- The scanner measures visible movement at eight frames per second and prioritizes audible portions when audio is available. It uses FFmpeg and simple motion analysis on this Mac, without a model or an API. It does not recognize faces or identify voices. Background movement, multiple people, camera pans or still subjects can mislead it. On still shots, use manual horizontal focus.

## Remove fillers and repeated takes

1. Open **Video → Edit source**. Add a transcript or import SRT. Set the range before choosing cuts.
2. Below the pause editor, **Speech cleanup** suggests English hesitations such as “um”, “uh” and “erm” and the earlier copy of adjacent identical phrases of 2–40 words. It ignores case and punctuation and allows a gap of up to five seconds between takes. It does not judge delivery quality.
3. Play a timestamp to hear the source. Check the suggestions you want. With multiword SRT cues, word boundaries are estimates. Listen for clipped syllables or intentional repetitions. The renderer keeps a short handle at each selection edge.
4. **Preview cleanup** renders the proposed edit locally with existing pause cuts. Return to the editor and choose **Apply cleanup** to commit your selections to the edit. Use **Undo** or **Restore speech** to bring audio and captions back. **Save revision** keeps applied cuts.
5. MP4 and SRT exports omit removed words. The source player and full transcript retain the original recording. Changing the range clears cuts. If you replace or substantially edit the transcript, restore speech and review the suggestions again.

Speech and pause cuts are tracked separately. Overlapping ranges count once. Keep at most 64 combined cuts and at least 0.25 seconds of footage. No model or cloud request is needed for cleanup.

## Trim quiet pauses without cloud calls

1. Choose **Edit source**, then select between 0.25 and 180 seconds. Scroll below the in and out points and choose **Scan pauses**. FFmpeg measures peak audio levels on this Mac.
2. Start with −40 dB and a minimum gap of 0.7 seconds. Use a lower threshold to protect quiet voices. The scanner keeps 0.15 seconds at both ends of a gap and suggests up to 64 of the longest gaps. Fully silent selections return no suggestions.
3. Check individual cuts or apply the full set. The main player and timeline keep the original timing. Click **Go to** to hear each pause in context. Use **Preview cut** for an actual render before downloading. Quiet speech can be mistaken for silence, especially over music.
4. **Save revision** preserves selected cuts. Changing the range clears them. Use Undo or load a saved revision to restore them. MP4 and SRT exports follow the shortened timeline. Transcript text stays editable at the original timestamps. A cue partially shortened by a pause cut retains its full text.
5. **Clear cuts** restores the full selection. The original upload is unchanged.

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
