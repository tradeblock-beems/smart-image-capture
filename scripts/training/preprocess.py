#!/usr/bin/env python3
"""
Preprocess training images: Convert HEIC/WebP/DNG to JPEG
Resize to 224x224 for MobileNetV3 input size
"""

import os
import sys
from pathlib import Path
from PIL import Image
import pillow_heif

# Register HEIF opener with Pillow
pillow_heif.register_heif_opener()

# Configuration
INPUT_DIR = Path("training-data/sneaker-training-data")
OUTPUT_DIR = Path("training-data/processed")
TARGET_SIZE = (224, 224)
SUPPORTED_EXTENSIONS = {'.heic', '.jpg', '.jpeg', '.png', '.webp', '.dng', '.avif'}


def preprocess_image(input_path: Path, output_path: Path) -> bool:
    """
    Load an image, resize to target size, and save as JPEG.
    Returns True if successful, False otherwise.
    """
    try:
        with Image.open(input_path) as img:
            # Convert to RGB if necessary (handles RGBA, P mode, etc.)
            if img.mode != 'RGB':
                img = img.convert('RGB')

            # Resize with high-quality resampling
            img_resized = img.resize(TARGET_SIZE, Image.Resampling.LANCZOS)

            # Save as JPEG with good quality
            img_resized.save(output_path, 'JPEG', quality=95)
            return True
    except Exception as e:
        print(f"Error processing {input_path}: {e}", file=sys.stderr)
        return False


def process_directory(input_dir: Path, output_dir: Path) -> tuple[int, int]:
    """
    Process all images in a directory.
    Returns (success_count, error_count).
    """
    success_count = 0
    error_count = 0

    # Ensure output directory exists
    output_dir.mkdir(parents=True, exist_ok=True)

    for input_path in input_dir.iterdir():
        if input_path.is_file() and input_path.suffix.lower() in SUPPORTED_EXTENSIONS:
            # Output filename: preserve original name but use .jpg extension
            output_path = output_dir / f"{input_path.stem}.jpg"

            if preprocess_image(input_path, output_path):
                success_count += 1
            else:
                error_count += 1

    return success_count, error_count


def main():
    """Main preprocessing pipeline."""
    print(f"Preprocessing training images...")
    print(f"Input: {INPUT_DIR}")
    print(f"Output: {OUTPUT_DIR}")
    print(f"Target size: {TARGET_SIZE}")
    print()

    if not INPUT_DIR.exists():
        print(f"Error: Input directory '{INPUT_DIR}' not found!", file=sys.stderr)
        sys.exit(1)

    # Process each angle directory
    total_success = 0
    total_error = 0

    for angle_dir in sorted(INPUT_DIR.iterdir()):
        if angle_dir.is_dir():
            angle_name = angle_dir.name
            output_angle_dir = OUTPUT_DIR / angle_name

            print(f"Processing {angle_name}...", end=" ", flush=True)
            success, error = process_directory(angle_dir, output_angle_dir)
            print(f"{success} images processed" + (f", {error} errors" if error else ""))

            total_success += success
            total_error += error

    print()
    print(f"Complete! Processed {total_success} images total.")
    if total_error > 0:
        print(f"Errors: {total_error}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
