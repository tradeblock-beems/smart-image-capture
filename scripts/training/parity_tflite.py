#!/usr/bin/env python3
"""
Golden-image parity: Keras vs the TFLite interpreter (ML-1 / SP-5, offline half).

Golden set = Beems's own device-run exports (test-captures/<run>/*.jpg). Never training-data/.
Both engines get the identical array (bilinear resize to 224, RGB, /255), so web resize
fidelity is not what this measures (that is SP-9 / B1).

Pass: identical top-1 on every image, and max |dp| <= 0.02 (fp16 bar; use --tol 1e-3 for fp32).
Also asserts the label order matches labels.json and the sneaker profile's classIndices.

Usage: python scripts/training/parity_tflite.py --tflite PATH --runs DIR [DIR ...] [--out JSON]
"""

import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'

import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path

import numpy as np
import tensorflow as tf
from PIL import Image, ImageOps
from tensorflow import keras

LABELS_PATH = Path("models/labels.json")
PROFILE_PATH = Path("src/profiles/sneakers/sneaker.profile.ts")
# Profile step id -> the model label each of its classIndices must point at.
STEP_LABELS = {
    'top-down': {'top-down'},
    'sole': {'sole'},
    'heel': {'heel'},
    'toe': {'toe'},
    'outer-sides': {'side-left', 'side-right'},
    'inner-sides': {'side-left', 'side-right'},
    'size-tag': {'size-tag'},
    'box-front': {'box'},
    'box-back': {'box'},
}


def check_label_order(labels_json, model_labels):
    labels = labels_json['labels']
    if labels != model_labels:
        return [f"metadata labels {model_labels} != labels.json {labels}"]
    errors = [f"class_indices[{name}]={i} but labels[{i}]={labels[i] if i < len(labels) else None}"
              for name, i in labels_json['class_indices'].items() if labels[i] != name]
    profile = PROFILE_PATH.read_text()
    steps = re.findall(r"id: '([a-z-]+)'(?:(?!id: ')[\s\S])*?classIndices: \[([0-9, ]+)\]", profile)
    if len(steps) != len(STEP_LABELS):
        errors.append(f"expected {len(STEP_LABELS)} profile steps with classIndices, found {len(steps)}")
    for step_id, indices in steps:
        got = {labels[int(i)] for i in indices.split(',')}
        if got != STEP_LABELS.get(step_id):
            errors.append(f"profile step {step_id} classIndices -> {sorted(got)}")
    return errors


def load_image(path):
    img = ImageOps.exif_transpose(Image.open(path)).convert('RGB')
    img = img.resize((224, 224), Image.BILINEAR)
    return (np.asarray(img, dtype=np.float32) / 255.0)[None, ...]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--keras', type=Path, default=Path("models/sneaker_angles_model_v2.keras"))
    parser.add_argument('--tflite', type=Path, required=True)
    parser.add_argument('--runs', type=Path, nargs='+', required=True)
    parser.add_argument('--tol', type=float, default=0.02)
    parser.add_argument('--out', type=Path, default=None)
    args = parser.parse_args()

    labels_json = json.loads(LABELS_PATH.read_text())
    meta = json.loads((args.tflite.parent / 'metadata.json').read_text())
    order_errors = check_label_order(labels_json, meta['labels'])

    images = sorted(p for run in args.runs for p in run.glob('*.jpg'))
    if not images:
        raise SystemExit("No golden images found")

    model = keras.models.load_model(args.keras)
    interpreter = tf.lite.Interpreter(model_path=str(args.tflite))
    interpreter.allocate_tensors()
    inp = interpreter.get_input_details()[0]
    out = interpreter.get_output_details()[0]

    rows = []
    for path in images:
        x = load_image(path)
        pk = model.predict(x, verbose=0)[0]
        interpreter.set_tensor(inp['index'], x.astype(inp['dtype']))
        interpreter.invoke()
        pt = interpreter.get_tensor(out['index'])[0]
        rows.append({
            'image': f"{path.parent.name}/{path.name}",
            'keras_top1': labels_json['labels'][int(pk.argmax())],
            'tflite_top1': labels_json['labels'][int(pt.argmax())],
            'keras_p': round(float(pk.max()), 4),
            'max_abs_dp': float(np.abs(pk - pt).max()),
        })

    mismatches = [r for r in rows if r['keras_top1'] != r['tflite_top1']]
    max_dp = max(r['max_abs_dp'] for r in rows)
    passed = not mismatches and max_dp <= args.tol and not order_errors
    summary = {
        'date': date.today().isoformat(),
        'tflite': args.tflite.name,
        'precision': meta.get('precision'),
        'tensorflow': tf.__version__,
        'n_images': len(rows),
        'top1_mismatches': len(mismatches),
        'max_abs_dp': max_dp,
        'tolerance': args.tol,
        'label_order_errors': order_errors,
        'pass': passed,
        'rows': rows,
    }

    for r in rows:
        flag = '' if r['keras_top1'] == r['tflite_top1'] else '  <-- TOP-1 MISMATCH'
        print(f"{r['image']:40s} {r['keras_top1']:11s} {r['tflite_top1']:11s} dp={r['max_abs_dp']:.5f}{flag}")
    print(f"\nn={len(rows)} top1_mismatches={len(mismatches)} max|dp|={max_dp:.5f} (tol {args.tol})")
    for e in order_errors:
        print(f"LABEL ORDER: {e}")
    print('PASS' if passed else 'FAIL')

    if args.out:
        args.out.write_text(json.dumps(summary, indent=2) + '\n')
        print(f"Wrote {args.out}")
    sys.exit(0 if passed else 1)


if __name__ == '__main__':
    main()
