#!/usr/bin/env bash
set -o errexit

pip install -r requirements-render.txt
python manage.py collectstatic --no-input
python manage.py migrate

if [ "$SEED_DATA" = "true" ]; then python manage.py seed_data; fi

# Free instances lose local files, so restore the product images on each build
mkdir -p media/products
cp seed_images/*.webp media/products/
if [ -n "$DJANGO_SUPERUSER_USERNAME" ]; then
  python manage.py createsuperuser --no-input || echo "Admin user already exists"
fi
