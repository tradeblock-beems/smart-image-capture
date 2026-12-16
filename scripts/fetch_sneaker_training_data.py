"""
Sneaker Training Data Fetcher

This script fetches sneaker images from the TradeBlock database, organized by viewing angle,
for training the Smart Capture SDK's angle classification model.

Usage:
    python scripts/fetch_sneaker_training_data.py [--limit N] [--dry-run]

Options:
    --limit N    Number of images per angle type (default: 300)
    --dry-run    Only fetch URLs and create folders, don't download images
"""
import os
import sys
import json
import argparse
import requests
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlparse

# Load environment variables
from dotenv import load_dotenv
load_dotenv('/Users/AstroLab/Desktop/code-projects/tradeblock-cursor/.env')

GRAPHQL_ENDPOINT = os.getenv("GRAPHQL_ENDPOINT")
GRAPHQL_API_KEY = os.getenv("GRAPHQL_API_KEY")
BASE_MEDIA_URL = "https://media.tradeblock.us/"

# Output directory
OUTPUT_DIR = Path("/Users/AstroLab/Developer/code-projects/smart-image-capture/training-data/sneaker-training-data")

# Mapping from database type values to training folder names
TYPE_TO_FOLDER = {
    'top': 'top-down',
    'bottom': 'sole',
    'back': 'heel',
    'front': 'toe',
    'inner': 'side-left',
    'outer': 'side-right',
    'sizeLabel': 'size-tag',
    'boxFront': 'box',
    'boxBack': 'box',
}

def execute_graphql(query, variables=None):
    """Execute GraphQL query against Hasura."""
    headers = {
        "Content-Type": "application/json",
        "x-hasura-admin-secret": GRAPHQL_API_KEY
    }
    json_data = {"query": query}
    if variables:
        json_data["variables"] = variables

    try:
        response = requests.post(GRAPHQL_ENDPOINT, headers=headers, json=json_data, timeout=30)
        response.raise_for_status()
        return response.json()
    except Exception as e:
        print(f"GraphQL Error: {e}")
        return None


def fetch_images_by_type(db_type: str, limit: int) -> list:
    """Fetch image paths for a specific angle type."""
    query = """
    query GetFilesByType($type: String!, $limit: Int!) {
      files(
        where: {
          type: {_eq: $type},
          inventory_item_id: {_is_null: false},
          deleted_at: {_eq: 0}
        },
        limit: $limit
      ) {
        id
        path
        type
      }
    }
    """
    result = execute_graphql(query, {"type": db_type, "limit": limit})
    if result and "data" in result:
        return result["data"]["files"]
    return []


def download_image(url: str, output_path: Path) -> bool:
    """Download a single image from URL to output path."""
    try:
        response = requests.get(url, timeout=30, stream=True)
        response.raise_for_status()

        with open(output_path, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        return True
    except Exception as e:
        print(f"  Failed to download {url}: {e}")
        return False


def get_file_extension(path: str) -> str:
    """Extract file extension from path, handling various formats."""
    # Get the last part of the path and find the extension
    filename = path.split('/')[-1]
    if '.' in filename:
        ext = filename.rsplit('.', 1)[-1].lower()
        # Normalize common extensions
        if ext in ['jpg', 'jpeg']:
            return 'jpg'
        elif ext == 'heic':
            return 'heic'
        elif ext == 'png':
            return 'png'
        elif ext == 'dng':
            return 'dng'
        else:
            return ext
    return 'jpg'  # Default


def main():
    parser = argparse.ArgumentParser(description='Fetch sneaker training data')
    parser.add_argument('--limit', type=int, default=300, help='Images per angle type')
    parser.add_argument('--dry-run', action='store_true', help='Only show what would be done')
    parser.add_argument('--workers', type=int, default=10, help='Number of download workers')
    args = parser.parse_args()

    print("="*70)
    print("  SNEAKER TRAINING DATA FETCHER")
    print("="*70)
    print(f"\nConfiguration:")
    print(f"  Images per type: {args.limit}")
    print(f"  Output directory: {OUTPUT_DIR}")
    print(f"  Dry run: {args.dry_run}")
    print(f"  Download workers: {args.workers}")
    print()

    # Create output directories
    print("Creating folder structure...")
    folders_created = set()
    for folder in TYPE_TO_FOLDER.values():
        folder_path = OUTPUT_DIR / folder
        folder_path.mkdir(parents=True, exist_ok=True)
        folders_created.add(folder)

    for folder in sorted(folders_created):
        print(f"  ✓ {folder}/")
    print()

    # Collect all download tasks
    all_downloads = []

    print("Fetching image URLs from database...")
    for db_type, folder_name in TYPE_TO_FOLDER.items():
        print(f"  Querying type '{db_type}' → {folder_name}/")
        files = fetch_images_by_type(db_type, args.limit)
        print(f"    Found {len(files)} images")

        for file in files:
            file_id = file['id']
            path = file['path']
            ext = get_file_extension(path)

            url = f"{BASE_MEDIA_URL}{path}"
            output_path = OUTPUT_DIR / folder_name / f"{file_id}.{ext}"

            all_downloads.append({
                'url': url,
                'output_path': output_path,
                'folder': folder_name,
                'db_type': db_type,
            })

    print(f"\nTotal images to download: {len(all_downloads)}")

    if args.dry_run:
        print("\n[DRY RUN] Would download:")
        folder_counts = {}
        for dl in all_downloads:
            folder_counts[dl['folder']] = folder_counts.get(dl['folder'], 0) + 1
        for folder, count in sorted(folder_counts.items()):
            print(f"  {folder}: {count} images")
        print("\nDry run complete. Use without --dry-run to actually download.")
        return

    # Download images with thread pool
    print("\nDownloading images...")
    successful = 0
    failed = 0

    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        # Submit all download tasks
        future_to_dl = {
            executor.submit(download_image, dl['url'], dl['output_path']): dl
            for dl in all_downloads
        }

        # Process completions
        for i, future in enumerate(as_completed(future_to_dl), 1):
            dl = future_to_dl[future]
            try:
                if future.result():
                    successful += 1
                else:
                    failed += 1
            except Exception as e:
                failed += 1
                print(f"  Error: {e}")

            # Progress update every 100 images
            if i % 100 == 0:
                print(f"  Progress: {i}/{len(all_downloads)} ({successful} successful, {failed} failed)")

    print(f"\nDownload complete!")
    print(f"  Successful: {successful}")
    print(f"  Failed: {failed}")

    # Final verification
    print("\nVerifying folder contents...")
    for folder in sorted(folders_created):
        folder_path = OUTPUT_DIR / folder
        count = len(list(folder_path.glob('*')))
        status = "✓" if count >= 100 else "⚠" if count >= 50 else "✗"
        print(f"  {status} {folder}/: {count} images")

    print("\n" + "="*70)
    print("  COMPLETE")
    print("="*70)


if __name__ == '__main__':
    main()
