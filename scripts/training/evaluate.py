#!/usr/bin/env python3
"""
Evaluate trained model with detailed per-class metrics.
Generates confusion matrix and classification report.
"""

import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'  # Suppress TF warnings

import tensorflow as tf
from tensorflow import keras
from tensorflow.keras.preprocessing.image import ImageDataGenerator
from pathlib import Path
import json
import numpy as np

# Configuration
MODEL_PATH = Path("models/sneaker_angles_model_v2.keras")
FALLBACK_MODEL_PATH = Path("models/sneaker_angles_model.keras")
VAL_DIR = Path("training-data/split/val")
IMG_SIZE = (224, 224)
BATCH_SIZE = 32

# Class labels
CLASS_LABELS = [
    "top-down",
    "sole",
    "heel",
    "toe",
    "side-left",
    "side-right",
    "size-tag",
    "box"
]


def evaluate_model():
    """Evaluate model and generate detailed metrics."""
    print("=" * 60)
    print("MODEL EVALUATION")
    print("=" * 60)

    # Load model (use v2 if available, fallback to v1)
    model_path = MODEL_PATH if MODEL_PATH.exists() else FALLBACK_MODEL_PATH
    print(f"\nLoading model from {model_path}...")
    model = keras.models.load_model(model_path)

    # Create validation generator
    val_datagen = ImageDataGenerator(rescale=1.0/255)
    val_generator = val_datagen.flow_from_directory(
        VAL_DIR,
        target_size=IMG_SIZE,
        batch_size=BATCH_SIZE,
        class_mode='categorical',
        classes=CLASS_LABELS,
        shuffle=False
    )

    # Get predictions
    print("\nGenerating predictions...")
    predictions = model.predict(val_generator, verbose=1)
    predicted_classes = np.argmax(predictions, axis=1)
    true_classes = val_generator.classes

    # Calculate per-class metrics
    print("\n" + "=" * 60)
    print("PER-CLASS METRICS")
    print("=" * 60)
    print(f"\n{'Class':<15} {'Precision':>10} {'Recall':>10} {'F1-Score':>10} {'Support':>10}")
    print("-" * 55)

    # Calculate metrics manually to avoid sklearn dependency
    results = {}
    all_precisions = []
    all_recalls = []
    all_f1s = []

    for i, class_name in enumerate(CLASS_LABELS):
        # True positives, false positives, false negatives
        tp = np.sum((predicted_classes == i) & (true_classes == i))
        fp = np.sum((predicted_classes == i) & (true_classes != i))
        fn = np.sum((predicted_classes != i) & (true_classes == i))
        support = np.sum(true_classes == i)

        # Calculate metrics
        precision = tp / (tp + fp) if (tp + fp) > 0 else 0
        recall = tp / (tp + fn) if (tp + fn) > 0 else 0
        f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0

        results[class_name] = {
            'precision': precision,
            'recall': recall,
            'f1': f1,
            'support': int(support)
        }

        all_precisions.append(precision)
        all_recalls.append(recall)
        all_f1s.append(f1)

        print(f"{class_name:<15} {precision:>10.2%} {recall:>10.2%} {f1:>10.2%} {support:>10}")

    # Overall accuracy
    accuracy = np.sum(predicted_classes == true_classes) / len(true_classes)

    print("-" * 55)
    print(f"{'Macro Avg':<15} {np.mean(all_precisions):>10.2%} {np.mean(all_recalls):>10.2%} {np.mean(all_f1s):>10.2%} {len(true_classes):>10}")
    print(f"\nOverall Accuracy: {accuracy:.2%}")

    # Confusion matrix
    print("\n" + "=" * 60)
    print("CONFUSION MATRIX")
    print("=" * 60)

    # Build confusion matrix
    num_classes = len(CLASS_LABELS)
    confusion = np.zeros((num_classes, num_classes), dtype=int)
    for true, pred in zip(true_classes, predicted_classes):
        confusion[true][pred] += 1

    # Print header
    print("\nPredicted →")
    header = "True ↓".ljust(12) + "".join([c[:6].center(7) for c in CLASS_LABELS])
    print(header)
    print("-" * len(header))

    for i, class_name in enumerate(CLASS_LABELS):
        row = class_name[:10].ljust(12)
        for j in range(num_classes):
            val = confusion[i][j]
            if i == j:
                row += f"[{val:>3}]  "  # Highlight diagonal
            else:
                row += f" {val:>3}   "
        print(row)

    # Check target threshold
    print("\n" + "=" * 60)
    print("TARGET CHECK (>85% per class)")
    print("=" * 60)

    target_threshold = 0.85
    classes_below_target = []

    for class_name, metrics in results.items():
        status = "✓ PASS" if metrics['recall'] >= target_threshold else "✗ FAIL"
        if metrics['recall'] < target_threshold:
            classes_below_target.append(class_name)
        print(f"{class_name}: {metrics['recall']:.2%} {status}")

    print()
    if classes_below_target:
        print(f"⚠ Classes below target: {', '.join(classes_below_target)}")
        print("Consider: more training data, longer training, or augmentation tuning")
    else:
        print("✓ All classes meet the >85% target!")

    # Save evaluation results
    eval_results = {
        'accuracy': float(accuracy),
        'per_class': results,
        'confusion_matrix': confusion.tolist()
    }

    results_path = Path("models/evaluation_results.json")
    with open(results_path, 'w') as f:
        json.dump(eval_results, f, indent=2)
    print(f"\nResults saved to {results_path}")

    return accuracy, results


if __name__ == "__main__":
    evaluate_model()
