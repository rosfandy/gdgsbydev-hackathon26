#!/usr/bin/env bash
set -e

REGION="asia-southeast1"
SERVICE_NAME="beebot-service"
REPO_URL="git@github.com:rosfandy/gdgsbydev-hackathon26.git"

echo "=== BeeBot Cloud Run Deploy ==="
if [ ! -d ".git" ]; then
  git init
fi

if git remote | grep -q "origin"; then
  git remote set-url origin "$REPO_URL"
else
  git remote add origin "$REPO_URL"
fi

git add .
git commit -m "feat: deploy to Cloud Run" || echo "No changes to commit"
git branch -M main
git push -u origin main --force || echo "Git push skipped, proceeding to Cloud Run"

CURRENT_PROJECT=$(gcloud config get-value project 2>/dev/null || echo "")
if [ -z "$CURRENT_PROJECT" ]; then
  echo "Error: Set gcloud project using: gcloud config set project YOUR_PROJECT_ID"
  exit 1
fi

gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com aiplatform.googleapis.com --quiet

gcloud run deploy "$SERVICE_NAME" \
  --source . \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --concurrency 80 \
  --min-instances 0 \
  --max-instances 5 \
  --set-env-vars="NODE_ENV=production,VERTEX_LOCATION=us-central1" \
  --quiet

echo "========================================"
URL=$(gcloud run services describe "$SERVICE_NAME" --region "$REGION" --format 'value(status.url)')
echo "BeeBot is live at: $URL"
echo "========================================"