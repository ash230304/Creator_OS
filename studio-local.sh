#!/usr/bin/env bash
# Run the local studio against its own database and uploads.
set -euo pipefail
cd "$(dirname "$0")"
if [[ -x /usr/libexec/java_home ]]; then export JAVA_HOME="$(/usr/libexec/java_home -v 17)"; fi
for tool in ffmpeg ffprobe mvn npm psql openssl; do command -v "$tool" >/dev/null || { echo "Missing $tool"; exit 1; }; done
if ! psql -d postgres -Atc "select datname from pg_database where datname='creatoros_studio'" | grep -qx creatoros_studio; then
  createdb creatoros_studio
fi
export SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/creatoros_studio
export SPRING_DATASOURCE_USERNAME="$(whoami)" SPRING_DATASOURCE_PASSWORD="${PGPASSWORD:-local}"
export SERVER_ADDRESS=127.0.0.1 SERVER_PORT=8080 STORAGE_LOCAL_PATH=./uploads/studio
export NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_API_URL=http://localhost:8080
# Read only the five Groq settings as data, without executing shell expressions.
# Keep credentials out of Next.js, npm, and the frontend build.
unset GROQ_API_KEY JWT_SECRET
while IFS= read -r line || [[ -n "$line" ]]; do
  [[ "$line" == *=* ]] || continue
  key=${line%%=*}
  key=${key//[[:space:]]/}
  case "$key" in
    AI_PROVIDER|WHISPER_PROVIDER|GROQ_API_KEY|GROQ_MODEL|WHISPER_GROQ_MODEL)
      value=${line#*=}
      value=${value//[[:space:]]/}
      value=${value%\"}; value=${value#\"}
      value=${value%\'}; value=${value#\'}
      printf -v "$key" '%s' "$value"
      ;;
  esac
done < .env
unset line value
if [[ ${AI_PROVIDER:-} != groq || ${WHISPER_PROVIDER:-} != groq || -z ${GROQ_API_KEY:-} || -z ${GROQ_MODEL:-} || -z ${WHISPER_GROQ_MODEL:-} ]]; then
  echo "Set both providers to groq and provide GROQ_API_KEY, GROQ_MODEL and WHISPER_GROQ_MODEL in .env" >&2
  exit 1
fi
mkdir -p backend/.local-asr
if [[ ! -s backend/.local-asr/session.secret ]]; then
  (umask 077; openssl rand -base64 48 > backend/.local-asr/session.secret)
fi
(cd frontend; [[ -x node_modules/.bin/next ]] || npm ci; npm run build)
(
  cd backend
  export AI_PROVIDER WHISPER_PROVIDER GROQ_API_KEY GROQ_MODEL WHISPER_GROQ_MODEL
  export JWT_SECRET="$(cat .local-asr/session.secret)"
  exec mvn -B spring-boot:run
) &
backend_pid=$!
trap 'kill "$backend_pid" 2>/dev/null || true' EXIT
for i in {1..60}; do
  kill -0 "$backend_pid" || exit 1
  if curl -fs http://localhost:8080/api/v1/health >/dev/null; then break; fi
  sleep 1
done
curl -fs http://localhost:8080/api/v1/health >/dev/null
cd frontend
node_modules/.bin/next start -H 127.0.0.1 -p 3000
