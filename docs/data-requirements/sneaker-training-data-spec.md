# Sneaker Angle Training Data Requirements

**Purpose:** This document specifies exactly what training data is needed and in what format for the Smart Capture SDK's sneaker angle classification model.

**For:** Data Fetching Agent
**Project:** Smart Capture SDK - Sneaker Profile
**Date:** 2024-12-22

---

## Executive Summary

We need **sneaker images organized by viewing angle** to train a machine learning model that recognizes which angle a sneaker photo was taken from. The model will have **8 classes** (8 different angles).

---

## Output Requirements

### Folder Structure

Create the following folder structure with images inside each folder:

```
sneaker-training-data/
├── top-down/           # Images looking down at the shoe from above
├── sole/               # Images of the bottom of the shoe (sole facing camera)
├── heel/               # Images of the back of the shoe
├── toe/                # Images of the front of the shoe
├── side-left/          # Images of the left side profile
├── side-right/         # Images of the right side profile
├── size-tag/           # Images of the inside size tag
└── box/                # Images of the shoe box
```

### File Format

- **Image format:** JPEG or PNG (JPEG preferred for smaller file size)
- **Naming:** Any naming convention is fine (e.g., `img_001.jpg`, `sneaker_abc123.png`, original filenames)
- **Resolution:** Any resolution is acceptable (will be resized during training to 224x224)
- **No duplicates:** Ensure same image doesn't appear in multiple folders

### Quantity Requirements

| Angle | Folder Name | Minimum | Ideal | Priority |
|-------|-------------|---------|-------|----------|
| Top View | `top-down/` | 100 | 300+ | HIGH |
| Sole/Bottom | `sole/` | 100 | 300+ | HIGH |
| Heel (Back) | `heel/` | 100 | 300+ | HIGH |
| Toe (Front) | `toe/` | 100 | 300+ | HIGH |
| Left Side | `side-left/` | 100 | 300+ | HIGH |
| Right Side | `side-right/` | 100 | 300+ | HIGH |
| Size Tag | `size-tag/` | 100 | 300+ | HIGH |
| Shoe Box | `box/` | 50 | 150+ | MEDIUM |

**Total:** Minimum 750 images, ideally 2,250+ images

---

## Angle Definitions

Use these descriptions to classify images into the correct folders:

### 1. `top-down/` - Top View
**What it looks like:** Camera is pointing straight down at the shoe from above. You can see the top of the shoe, the laces, and the tongue. The sole is not visible.

**Include:**
- Bird's eye view of the shoe
- Slight angles are OK if predominantly top-down
- Both left and right shoes (doesn't matter which)

**Exclude:**
- Angled shots where you can see the side
- Shots where the sole is visible

---

### 2. `sole/` - Sole/Bottom View
**What it looks like:** Camera is pointing at the bottom of the shoe. The sole pattern, tread, and outsole are the main focus. The upper part of the shoe is not visible or minimally visible.

**Include:**
- Direct bottom view
- Slight angles showing mostly sole
- Both left and right shoes

**Exclude:**
- Side views where sole is partially visible
- Images where upper is the main focus

---

### 3. `heel/` - Heel/Back View
**What it looks like:** Camera is behind the shoe, showing the back/heel area. You might see the heel counter, back tab, and rear part of the midsole.

**Include:**
- Direct back view
- Slight angles from behind
- Both left and right shoes

**Exclude:**
- Side views where heel is partially visible
- 3/4 views

---

### 4. `toe/` - Toe Box/Front View
**What it looks like:** Camera is in front of the shoe, showing the toe box and front of the shoe. The toe cap, front mesh/leather, and front of the midsole are visible.

**Include:**
- Direct front view
- Slight angles from the front
- Both left and right shoes

**Exclude:**
- Side views where toe is partially visible
- Top-down views

---

### 5. `side-left/` - Left Side Profile
**What it looks like:** Camera is to the LEFT side of the shoe, capturing the full side profile. For most sneakers, this is the "medial" side (inside of the shoe when worn on right foot, or outside when worn on left foot).

**How to identify LEFT side:**
- If the toe is pointing RIGHT in the image → it's LEFT side
- You're seeing what the RIGHT side of your body would see if you looked down

**Include:**
- Full side profile
- Slight angles that are predominantly side view

**Exclude:**
- Right side profiles
- 3/4 angles

---

### 6. `side-right/` - Right Side Profile
**What it looks like:** Camera is to the RIGHT side of the shoe, capturing the full side profile. For most sneakers with visible branding (Nike Swoosh, Adidas stripes), this is often the "lateral" side where the logo is most prominent.

**How to identify RIGHT side:**
- If the toe is pointing LEFT in the image → it's RIGHT side
- You're seeing what the LEFT side of your body would see if you looked down

**Include:**
- Full side profile
- Slight angles that are predominantly side view

**Exclude:**
- Left side profiles
- 3/4 angles

---

### 7. `size-tag/` - Inside Size Tag
**What it looks like:** Close-up of the size tag/label typically found on the inside of the shoe tongue or inside the shoe. Shows size, manufacturing info, style codes.

**Include:**
- Clear shots of size tags
- Tags on tongue
- Tags inside shoe
- Any legible or partially legible size labels

**Exclude:**
- Box labels (those go in `box/`)
- General interior shots without visible tag

---

### 8. `box/` - Shoe Box
**What it looks like:** Images of the shoe box. This could be the full box, box lid, box label, or any identifiable shoe box imagery.

**Include:**
- Full box shots
- Box lids
- Box labels/stickers
- Open boxes showing brand
- Multiple angles of boxes

**Exclude:**
- Shoes without boxes
- Generic cardboard boxes

---

## Data Quality Guidelines

### Good Images (Include)
- Clear, in-focus shots
- Reasonably well-lit
- Shoe is the primary subject
- Single shoe (pairs are OK if both show same angle)
- Various sneaker brands/models (diversity is good!)
- Various backgrounds (plain, lifestyle, etc.)
- Various lighting conditions

### Problematic Images (Exclude if possible)
- Extremely blurry/out of focus
- Shoe is tiny in frame (less than 20% of image)
- Multiple shoes showing different angles
- Heavy filters that obscure the shoe
- Images where angle is genuinely ambiguous

### Edge Cases

**Q: What if an image could be two angles?**
A: Put it in the folder for the angle it MOST resembles. Slight overlap is fine—the model will learn to handle edge cases.

**Q: What about 3/4 angles (between side and front/back)?**
A: For now, exclude pure 3/4 angles. Put them in the closest "primary" angle folder only if they lean heavily toward one angle.

**Q: Left shoe vs right shoe—does it matter?**
A: No. The model should work for either shoe. Include a mix of both.

**Q: What about worn/used vs new shoes?**
A: Include both! Variety is good for model robustness.

---

## SQL Query Guidance

If your data source has images with angle tags, here's pseudocode for the query:

```sql
-- Example: Fetch images with their angle tags
SELECT
    image_url,           -- URL or path to download the image
    angle_tag            -- The tag indicating which angle
FROM
    sneaker_photos       -- Your table with sneaker images
WHERE
    angle_tag IN (
        'top-down', 'top', 'above', 'birds-eye',           -- Map to: top-down/
        'sole', 'bottom', 'outsole',                        -- Map to: sole/
        'heel', 'back', 'rear',                             -- Map to: heel/
        'toe', 'front', 'toebox',                           -- Map to: toe/
        'side-left', 'left', 'medial',                      -- Map to: side-left/
        'side-right', 'right', 'lateral',                   -- Map to: side-right/
        'size-tag', 'tag', 'label', 'size',                 -- Map to: size-tag/
        'box', 'shoebox', 'packaging'                       -- Map to: box/
    )
    AND image_url IS NOT NULL
    -- Add any quality filters you have (e.g., resolution, approval status)
```

**Tag Mapping:** If your existing tags don't match our folder names exactly, map them:

| Your Tag(s) | Our Folder |
|-------------|------------|
| `top`, `above`, `birds-eye`, `overhead` | `top-down/` |
| `bottom`, `outsole`, `underneath` | `sole/` |
| `back`, `rear`, `behind` | `heel/` |
| `front`, `toebox`, `forward` | `toe/` |
| `left`, `medial`, `inside` | `side-left/` |
| `right`, `lateral`, `outside` | `side-right/` |
| `tag`, `label`, `size`, `tongue-tag` | `size-tag/` |
| `box`, `shoebox`, `packaging`, `carton` | `box/` |

---

## Delivery Format

### Option A: ZIP File (Preferred)
Create a ZIP file with the folder structure:
```
sneaker-training-data.zip
└── sneaker-training-data/
    ├── top-down/
    │   ├── img_001.jpg
    │   └── ...
    ├── sole/
    │   └── ...
    └── ... (all 8 folders)
```

### Option B: Cloud Storage
Upload to a cloud bucket (S3, GCS, etc.) maintaining the folder structure. Provide access URL/credentials.

### Option C: Direct File System
If running locally, output directly to:
```
/path/to/smart-image-capture/training-data/sneaker-training-data/
```

---

## Validation Checklist

Before delivery, verify:

- [ ] All 8 folders exist
- [ ] Each required folder (top-down through size-tag) has at least 100 images
- [ ] box/ folder has at least 50 images
- [ ] Images are JPEG or PNG format
- [ ] No obvious misclassifications in spot-check (sample 5-10 per folder)
- [ ] No duplicate images across folders
- [ ] Total dataset size is reasonable (<5GB ideally)

---

## Questions?

If any of the following are unclear, flag for human review:
- Existing tag doesn't map clearly to any of the 8 angles
- Image quality is questionable
- Dataset has significant gaps (e.g., very few heel shots)

---

## Summary

| Requirement | Value |
|-------------|-------|
| **Total folders** | 8 |
| **Required angles** | 7 (top-down, sole, heel, toe, side-left, side-right, size-tag) |
| **Optional angles** | 1 (box) |
| **Minimum per required folder** | 100 images |
| **Minimum per optional folder** | 50 images |
| **Total minimum** | 750 images |
| **Ideal total** | 2,250+ images |
| **Format** | JPEG or PNG |
| **Output** | ZIP file or folder structure |
