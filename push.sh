#!/usr/bin/env bash
set -e

if [ ! -d ".git" ]; then
  git init
fi

if git remote | grep -q "origin"; then
  git remote set-url origin git@github.com:rosfandy/gdgsbydev-hackathon26.git
else
  git remote add origin git@github.com:rosfandy/gdgsbydev-hackathon26.git
fi

git add .
git commit -m "feat: complete BeeBot grounded RAG with Cloud Run CI/CD and pgvector" || echo "No changes"
git branch -M main
git push -u origin main --force
echo "Pushed to https://github.com/rosfandy/gdgsbydev-hackathon26"