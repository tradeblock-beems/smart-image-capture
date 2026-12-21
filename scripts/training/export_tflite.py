#!/usr/bin/env python3
"""
Export the trained Keras model to TensorFlow Lite for on-device (native app) inference.

Primary path: keras.Model.export (SavedModel) -> TFLiteConverter.from_saved_model, the same
route the TFJS export took (public/models/sneaker-angles/metadata.json "source").
Fallback: TFLiteConverter.from_keras_model.

Output goes to its own folder: export_tfjs.py rmtree's public/models/sneaker-angles/.

Usage: python scripts/training/export_tflite.py [--model PATH] [--fp32]
"""

import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'

import argparse
import hashlib
import json
import tempfile
from datetime import date
from pathlib import Path

import tensorflow as tf
from tensorflow import keras

MODEL_PATH = Path("models/sneaker_angles_model_v2.keras")
FALLBACK_MODEL_PATH = Path("models/sneaker_angles_model.keras")
LABELS_PATH = Path("models/labels.json")
OUTPUT_DIR = Path("public/models/sneaker-angles-tflite")


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def configure(converter, fp32):
    if not fp32:
        converter.optimizations = [tf.lite.Optimize.DEFAULT]
        converter.target_spec.supported_types = [tf.float16]
    return converter


def convert(model, fp32):
    try:
        with tempfile.TemporaryDirectory() as tmp:
            model.export(tmp)
            converter = configure(tf.lite.TFLiteConverter.from_saved_model(tmp), fp32)
            return converter.convert(), 'keras.Model.export (SavedModel) + TFLiteConverter.from_saved_model'
    except Exception as e:
        print(f"SavedModel path failed ({e}); falling back to from_keras_model")
        converter = configure(tf.lite.TFLiteConverter.from_keras_model(model), fp32)
        return converter.convert(), 'TFLiteConverter.from_keras_model'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', type=Path, default=None)
    parser.add_argument('--labels', type=Path, default=LABELS_PATH)
    parser.add_argument('--fp32', action='store_true', help='Export fp32 instead of fp16')
    args = parser.parse_args()

    model_path = args.model or (MODEL_PATH if MODEL_PATH.exists() else FALLBACK_MODEL_PATH)
    if not model_path.exists():
        raise SystemExit(f"Error: no model at {model_path}")

    print(f"Loading model from {model_path}...")
    model = keras.models.load_model(model_path)
    print(f"Input {model.input_shape} -> output {model.output_shape}")

    precision = 'fp32' if args.fp32 else 'fp16'
    tflite_model, route = convert(model, args.fp32)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUTPUT_DIR / f"sneaker_angles_v2_{precision}.tflite"
    out_path.write_bytes(tflite_model)

    labels = json.loads(args.labels.read_text())['labels']
    metadata = {
        'modelName': 'sneaker-angles-classifier',
        'version': '2.0.0',
        'file': out_path.name,
        'precision': precision,
        'input': {'shape': [1, 224, 224, 3], 'dtype': 'float32', 'range': [0, 1]},
        'labels': labels,
        'source': {
            'file': str(model_path.name),
            'sha256': sha256(model_path),
            'route': route,
            'tensorflow': tf.__version__,
            'keras': keras.__version__,
        },
        'date': date.today().isoformat(),
    }
    (OUTPUT_DIR / 'metadata.json').write_text(json.dumps(metadata, indent=2) + '\n')
    print(f"Wrote {out_path} ({out_path.stat().st_size / 1e6:.2f} MB) via {route}")


if __name__ == '__main__':
    main()
