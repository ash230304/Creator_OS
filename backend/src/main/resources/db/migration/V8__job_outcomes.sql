ALTER TABLE processing_jobs DROP CONSTRAINT IF EXISTS processing_jobs_status_check;
ALTER TABLE processing_jobs ADD CONSTRAINT processing_jobs_status_check CHECK (status IN
('QUEUED','EXTRACTING_AUDIO','TRANSCRIBING','DETECTING_CLIPS','GENERATING_CLIPS','ADDING_CAPTIONS',
'NO_HIGHLIGHTS','PARTIAL','COMPLETED','FAILED'));
CREATE INDEX jobs_latest ON processing_jobs(video_id, created_at DESC);
