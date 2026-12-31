#!/bin/bash
# Dijalankan Vercel sebelum build (ignoreCommand di vercel.json) agar kuota paket Hobby tidak habis
# untuk build yang tidak mengubah website. Aturan Vercel: exit 0 = build dilewati, exit 1 = build jalan.

# Hanya branch main yang dibuat versi live; branch lain tidak perlu build pratinjau.
if [ -n "$VERCEL_GIT_COMMIT_REF" ] && [ "$VERCEL_GIT_COMMIT_REF" != "main" ]; then
  echo "Branch $VERCEL_GIT_COMMIT_REF bukan main, build dilewati."
  exit 0
fi

# Dibandingkan dengan commit yang terakhir berhasil di-deploy (atau commit sebelumnya).
DASAR="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"
if ! git cat-file -e "${DASAR}^{commit}" 2>/dev/null; then
  echo "Commit pembanding tidak ditemukan, build tetap dijalankan."
  exit 1
fi

# File yang memengaruhi website live. Perubahan di luar ini (catatan, dokumen, tes, skrip lokal) tidak perlu build.
if git diff --quiet "$DASAR" HEAD -- \
  src public package.json package-lock.json next.config.ts tsconfig.json postcss.config.mjs \
  vercel.json scripts/vercel-perlu-build.sh; then
  echo "Tidak ada perubahan pada website sejak deploy terakhir, build dilewati."
  exit 0
fi

echo "Ada perubahan pada website, build dijalankan."
exit 1
