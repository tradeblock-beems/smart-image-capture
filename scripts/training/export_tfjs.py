#!/usr/bin/env python3
"""
Export trained Keras model to TensorFlow.js format for browser inference.
"""

import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'

import tensorflow as tf
from tensorflow import keras
import tensorflowjs as tfjs
from pathlib import Path
import json
import shutil

# Configuration
MODEL_PATH = Path("models/sneaker_angles_model_v2.keras")
FALLBACK_MODEL_PATH = Path("models/sneaker_angles_model.keras")
OUTPUT_DIR = Path("public/models/sneaker-angles")
LABELS_PATH = Path("models/labels.json")


def export_to_tfjs():
    """Export Keras model to TensorFlow.js format."""
    print("=" * 60)
    print("EXPORT TO TENSORFLOW.JS")
    print("=" * 60)

    # Find model to export
    model_path = MODEL_PATH if MODEL_PATH.exists() else FALLBACK_MODEL_PATH

    if not model_path.exists():
        print(f"Error: No model found at {MODEL_PATH} or {FALLBACK_MODEL_PATH}")
        return False

    print(f"\nLoading model from {model_path}...")
    model = keras.models.load_model(model_path)

    # Print model info
    print(f"Model input shape: {model.input_shape}")
    print(f"Model output shape: {model.output_shape}")
    print(f"Total parameters: {model.count_params():,}")

    # Clean and create output directory
    if OUTPUT_DIR.exists():
        shutil.rmtree(OUTPUT_DIR)
    OUTPUT_DIR.mkdir(parents=True)

    # Export to TFJS format
    print(f"\nExporting to {OUTPUT_DIR}...")
    tfjs.converters.save_keras_model(model, str(OUTPUT_DIR))

    # Copy labels file
    if LABELS_PATH.exists():
        shutil.copy(LABELS_PATH, OUTPUT_DIR / 'labels.json')
        print(f"Copied labels to {OUTPUT_DIR / 'labels.json'}")

    # Create metadata file for the web app
    metadata = {
        "modelName": "sneaker-angles-classifier",
        "version": "2.0.0",
        "inputShape": [224, 224, 3],
        "labels": json.load(open(LABELS_PATH))['labels'] if LABELS_PATH.exists() else [],
        "preprocessing": {
            "rescale": 1.0 / 255.0,
            "targetSize": [224, 224]
        }
    }

    metadata_path = OUTPUT_DIR / 'metadata.json'
    with open(metadata_path, 'w') as f:
        json.dump(metadata, f, indent=2)
    print(f"Created metadata at {metadata_path}")

    # List exported files
    print("\nExported files:")
    total_size = 0
    for file in sorted(OUTPUT_DIR.iterdir()):
        size = file.stat().st_size
        total_size += size
        print(f"  {file.name}: {size / 1024:.1f} KB")

    print(f"\nTotal export size: {total_size / 1024:.1f} KB ({total_size / 1024 / 1024:.2f} MB)")
    print("\n✓ Export complete!")

    return True


if __name__ == "__main__":
    export_to_tfjs()
