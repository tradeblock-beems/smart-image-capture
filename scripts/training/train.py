#!/usr/bin/env python3
"""
Train a MobileNetV3-Small model for sneaker angle classification.
Uses transfer learning from ImageNet pretrained weights.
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

# Configuration
TRAIN_DIR = Path("training-data/split/train")
VAL_DIR = Path("training-data/split/val")
MODEL_DIR = Path("models")
IMG_SIZE = (224, 224)
BATCH_SIZE = 32
EPOCHS = 30
LEARNING_RATE = 0.001
FINE_TUNE_EPOCHS = 10
FINE_TUNE_LR = 0.0001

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
    """Create training and validation data generators with augmentation."""

    # Training data with augmentation
    train_datagen = ImageDataGenerator(
        rescale=1.0/255,
        rotation_range=15,
        width_shift_range=0.1,
        height_shift_range=0.1,
        brightness_range=[0.8, 1.2],
        horizontal_flip=True,
        zoom_range=0.1,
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
    """Create MobileNetV3-Small model with custom classification head."""

    # Load pretrained MobileNetV3-Small without top
    base_model = MobileNetV3Small(
        input_shape=(*IMG_SIZE, 3),
        include_top=False,
        weights='imagenet',
        include_preprocessing=False  # We handle preprocessing
    )

    # Freeze base model initially
    base_model.trainable = False

    # Build model
    inputs = keras.Input(shape=(*IMG_SIZE, 3))
    x = base_model(inputs, training=False)
    x = layers.GlobalAveragePooling2D()(x)
    x = layers.Dropout(0.3)(x)
    x = layers.Dense(128, activation='relu')(x)
    x = layers.Dropout(0.2)(x)
    outputs = layers.Dense(num_classes, activation='softmax')(x)

    model = keras.Model(inputs, outputs)

    return model, base_model


def train_model():
    """Main training function."""
    print("=" * 60)
    print("SNEAKER ANGLE CLASSIFIER TRAINING")
    print("=" * 60)
    print(f"Image size: {IMG_SIZE}")
    print(f"Batch size: {BATCH_SIZE}")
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
            patience=5,
            restore_best_weights=True
        ),
        keras.callbacks.ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=3,
            min_lr=1e-6
        ),
        keras.callbacks.ModelCheckpoint(
            MODEL_DIR / 'best_model.keras',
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
        callbacks=callbacks
    )

    # Phase 2: Fine-tune top layers of base model
    print()
    print("Phase 2: Fine-tuning top layers...")
    print("-" * 40)

    # Unfreeze last 30 layers
    base_model.trainable = True
    for layer in base_model.layers[:-30]:
        layer.trainable = False

    # Recompile with lower learning rate
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=FINE_TUNE_LR),
        loss='categorical_crossentropy',
        metrics=['accuracy']
    )

    history2 = model.fit(
        train_gen,
        validation_data=val_gen,
        epochs=FINE_TUNE_EPOCHS,
        callbacks=callbacks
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
    model.save(MODEL_DIR / 'sneaker_angles_model.keras')
    print(f"\nModel saved to {MODEL_DIR / 'sneaker_angles_model.keras'}")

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
