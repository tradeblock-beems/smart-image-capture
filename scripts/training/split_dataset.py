#!/usr/bin/env python3
"""
Create train/validation split with stratified sampling.
Ensures each angle class has proportional representation in both sets.
"""

import os
import shutil
import random
from pathlib import Path

# Configuration
INPUT_DIR = Path("training-data/processed")
OUTPUT_DIR = Path("training-data/split")
TRAIN_RATIO = 0.85  # 85% train, 15% validation
RANDOM_SEED = 42


def split_dataset():
    """Split the dataset into train and validation sets."""
    print(f"Splitting dataset...")
    print(f"Input: {INPUT_DIR}")
    print(f"Output: {OUTPUT_DIR}")
    print(f"Train ratio: {TRAIN_RATIO}")
    print()

    if not INPUT_DIR.exists():
        print(f"Error: Input directory '{INPUT_DIR}' not found!")
        print("Run preprocess.py first.")
        return

    # Create output directories
    train_dir = OUTPUT_DIR / "train"
    val_dir = OUTPUT_DIR / "val"

    # Clean existing split if present
    if OUTPUT_DIR.exists():
        shutil.rmtree(OUTPUT_DIR)

    train_dir.mkdir(parents=True)
    val_dir.mkdir(parents=True)

    total_train = 0
    total_val = 0

    # Process each angle class
    for angle_dir in sorted(INPUT_DIR.iterdir()):
        if not angle_dir.is_dir():
            continue

        angle_name = angle_dir.name
        images = list(angle_dir.glob("*.jpg"))

        if not images:
            print(f"Warning: No images found in {angle_name}")
            continue

        # Create angle subdirectories
        (train_dir / angle_name).mkdir()
        (val_dir / angle_name).mkdir()

        # Shuffle and split
        random.seed(RANDOM_SEED)
        random.shuffle(images)
        split_idx = int(len(images) * TRAIN_RATIO)
        train_images = images[:split_idx]
        val_images = images[split_idx:]

        # Copy images to respective directories
        for img in train_images:
            shutil.copy2(img, train_dir / angle_name / img.name)
        for img in val_images:
            shutil.copy2(img, val_dir / angle_name / img.name)

        print(f"{angle_name}: {len(train_images)} train, {len(val_images)} val")
        total_train += len(train_images)
        total_val += len(val_images)

    print()
    print(f"Total: {total_train} train, {total_val} val")
    print(f"Split complete!")


if __name__ == "__main__":
    split_dataset()
