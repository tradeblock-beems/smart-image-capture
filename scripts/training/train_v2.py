#!/usr/bin/env python3
"""
Train a MobileNetV3-Small model for sneaker angle classification.
Version 2: Improved training with longer epochs and better augmentation.
"""

import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'  # Suppress TF warnings

import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers
from tensorflow.keras.applications import MobileNetV3Small
from tensorflow.keras.preprocessing.image import ImageDataGenerator
from pathlib import Path
import json
import numpy as np

# Configuration
TRAIN_DIR = Path("training-data/split/train")
VAL_DIR = Path("training-data/split/val")
MODEL_DIR = Path("models")
IMG_SIZE = (224, 224)
BATCH_SIZE = 32
EPOCHS = 50  # Increased from 30
LEARNING_RATE = 0.001
FINE_TUNE_EPOCHS = 20  # Increased from 10
FINE_TUNE_LR = 0.00005  # Lower for better fine-tuning

# Class labels (must match profile order)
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


def create_data_generators():
    """Create training and validation data generators with enhanced augmentation."""

    # Enhanced training augmentation
    train_datagen = ImageDataGenerator(
        rescale=1.0/255,
        rotation_range=20,           # Increased rotation
        width_shift_range=0.15,      # Increased shift
        height_shift_range=0.15,
        brightness_range=[0.7, 1.3], # Wider brightness range
        horizontal_flip=False,       # Disabled - left/right sides matter!
        zoom_range=0.15,
        shear_range=0.1,             # Added shear
        fill_mode='nearest'
    )

    # Validation data - only rescale
    val_datagen = ImageDataGenerator(rescale=1.0/255)

    train_generator = train_datagen.flow_from_directory(
        TRAIN_DIR,
        target_size=IMG_SIZE,
        batch_size=BATCH_SIZE,
        class_mode='categorical',
        classes=CLASS_LABELS,
        shuffle=True
    )

    val_generator = val_datagen.flow_from_directory(
        VAL_DIR,
        target_size=IMG_SIZE,
        batch_size=BATCH_SIZE,
        class_mode='categorical',
        classes=CLASS_LABELS,
        shuffle=False
    )

    return train_generator, val_generator


def create_model(num_classes: int):
    """Create MobileNetV3-Small model with improved classification head."""

    # Load pretrained MobileNetV3-Small without top
    base_model = MobileNetV3Small(
        input_shape=(*IMG_SIZE, 3),
        include_top=False,
        weights='imagenet',
        include_preprocessing=False
    )

    # Freeze base model initially
    base_model.trainable = False

    # Build model with improved head
    inputs = keras.Input(shape=(*IMG_SIZE, 3))
    x = base_model(inputs, training=False)
    x = layers.GlobalAveragePooling2D()(x)
    x = layers.BatchNormalization()(x)
    x = layers.Dropout(0.4)(x)
    x = layers.Dense(256, activation='relu', kernel_regularizer=keras.regularizers.l2(0.01))(x)
    x = layers.BatchNormalization()(x)
    x = layers.Dropout(0.3)(x)
    x = layers.Dense(128, activation='relu', kernel_regularizer=keras.regularizers.l2(0.01))(x)
    x = layers.Dropout(0.2)(x)
    outputs = layers.Dense(num_classes, activation='softmax')(x)

    model = keras.Model(inputs, outputs)

    return model, base_model


def calculate_class_weights(generator):
    """Calculate class weights to handle imbalance."""
    class_counts = {}
    for class_name, idx in generator.class_indices.items():
        class_counts[idx] = 0

    for i, class_idx in enumerate(generator.classes):
        class_counts[class_idx] += 1

    total = sum(class_counts.values())
    n_classes = len(class_counts)

    # Inverse frequency weighting
    class_weights = {}
    for idx, count in class_counts.items():
        class_weights[idx] = total / (n_classes * count)

    return class_weights


def train_model():
    """Main training function."""
    print("=" * 60)
    print("SNEAKER ANGLE CLASSIFIER TRAINING v2")
    print("=" * 60)
    print(f"Image size: {IMG_SIZE}")
    print(f"Batch size: {BATCH_SIZE}")
    print(f"Phase 1 epochs: {EPOCHS}")
    print(f"Phase 2 epochs: {FINE_TUNE_EPOCHS}")
    print(f"Classes: {CLASS_LABELS}")
    print()

    # Create output directory
    MODEL_DIR.mkdir(exist_ok=True)

    # Create data generators
    print("Loading data...")
    train_gen, val_gen = create_data_generators()
    print(f"Training samples: {train_gen.samples}")
    print(f"Validation samples: {val_gen.samples}")
    print(f"Class indices: {train_gen.class_indices}")
    print()

    # Calculate class weights
    class_weights = calculate_class_weights(train_gen)
    print("Class weights:", {CLASS_LABELS[k]: f"{v:.2f}" for k, v in class_weights.items()})
    print()

    # Create model
    print("Creating model...")
    model, base_model = create_model(num_classes=len(CLASS_LABELS))
    model.summary()

    # Compile for initial training
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=LEARNING_RATE),
        loss='categorical_crossentropy',
        metrics=['accuracy']
    )

    # Callbacks
    callbacks = [
        keras.callbacks.EarlyStopping(
            monitor='val_accuracy',
            patience=8,
            restore_best_weights=True,
            min_delta=0.001
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=4,
            min_lr=1e-7
        ),
        keras.callbacks.ModelCheckpoint(
            MODEL_DIR / 'best_model_v2.keras',
            monitor='val_accuracy',
            save_best_only=True
        )
    ]

    # Phase 1: Train classification head
    print()
    print("Phase 1: Training classification head...")
    print("-" * 40)

    history1 = model.fit(
        train_gen,
        validation_data=val_gen,
        epochs=EPOCHS,
        callbacks=callbacks,
        class_weight=class_weights
    )

    # Phase 2: Fine-tune more of base model
    print()
    print("Phase 2: Fine-tuning top layers...")
    print("-" * 40)

    # Unfreeze last 50 layers (more than before)
    base_model.trainable = True
    for layer in base_model.layers[:-50]:
        layer.trainable = False

    # Count trainable layers
    trainable_count = sum(1 for layer in base_model.layers if layer.trainable)
    print(f"Trainable base layers: {trainable_count}")

    # Recompile with lower learning rate
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=FINE_TUNE_LR),
        loss='categorical_crossentropy',
        metrics=['accuracy']
    )

    # Update callbacks for fine-tuning
    fine_tune_callbacks = [
        keras.callbacks.EarlyStopping(
            monitor='val_accuracy',
            patience=6,
            restore_best_weights=True,
            min_delta=0.001
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=3,
            min_lr=1e-8
        ),
        keras.callbacks.ModelCheckpoint(
            MODEL_DIR / 'best_model_v2.keras',
            monitor='val_accuracy',
            save_best_only=True
        )
    ]

    history2 = model.fit(
        train_gen,
        validation_data=val_gen,
        epochs=FINE_TUNE_EPOCHS,
        callbacks=fine_tune_callbacks,
        class_weight=class_weights
    )

    # Evaluate final model
    print()
    print("=" * 60)
    print("FINAL EVALUATION")
    print("=" * 60)

    val_loss, val_acc = model.evaluate(val_gen)
    print(f"Validation Loss: {val_loss:.4f}")
    print(f"Validation Accuracy: {val_acc:.4f}")

    # Save final model
    model.save(MODEL_DIR / 'sneaker_angles_model_v2.keras')
    print(f"\nModel saved to {MODEL_DIR / 'sneaker_angles_model_v2.keras'}")

    # Save class labels mapping
    labels_path = MODEL_DIR / 'labels.json'
    with open(labels_path, 'w') as f:
        json.dump({
            'labels': CLASS_LABELS,
            'class_indices': train_gen.class_indices
        }, f, indent=2)
    print(f"Labels saved to {labels_path}")

    return model, history1, history2


if __name__ == "__main__":
    train_model()
