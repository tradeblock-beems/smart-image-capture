# Smart Capture SDK

[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-4.22-orange)](https://www.tensorflow.org/js)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

An AI-powered Next.js web application that guides users through capturing professional-quality product photos from multiple angles. The SDK uses real-time machine learning to detect correct angles and automatically captures images when optimal positioning is achieved.

![Smart Capture Demo](docs/demo.gif)

## Features

### Core Capabilities
- **Real-Time ML Angle Detection**: MobileNetV3-Small model running in-browser via TensorFlow.js
- **8 Angle Classification**: Automatically detects top-down, sole, heel, toe, side-left, side-right, size-tag, and box angles
- **Smart Auto-Capture**: Triggers capture when confidence exceeds 55% for 3+ consecutive frames
- **Visual Confidence Feedback**: Animated ring indicator shows real-time detection confidence
- **Manual Override**: Fallback manual capture button appears after 5 seconds
- **Review & Retake Flow**: Users can review captured images and retake if needed
- **Mobile Haptic Feedback**: Vibration feedback on successful capture (mobile devices)
- **Responsive Design**: Optimized for mobile-first camera experience

### Technical Highlights
- **72% Model Accuracy** on validation set
- **4.44MB Model Size** for fast browser loading
- **Browser-Based Inference** - no server-side processing required
- **Progressive Web App Ready** - works offline after initial load

## Quick Start

### Prerequisites
- Node.js 18+ and npm
- Modern browser with camera access (Chrome/Safari recommended)
- HTTPS or localhost (required for camera permissions)

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd smart-image-capture

# Install dependencies
npm install

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Grant camera permissions when prompted.

## Development

### Available Commands

```bash
# Development server with hot reload
npm run dev

# Production build
npm run build

# Start production server
npm start

# Run linter
npm run lint
```

### Project Structure

```
smart-image-capture/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── page.tsx           # Landing page
│   │   ├── capture/           # Camera capture flow
│   │   ├── review/            # Image review screen
│   │   └── success/           # Completion screen
│   ├── core/                   # Reusable SDK components
│   │   ├── camera/            # Camera access & controls
│   │   ├── ml/                # TensorFlow.js inference
│   │   ├── capture/           # Auto-capture logic
│   │   ├── ui/                # UI components (rings, overlays)
│   │   └── hooks/             # Shared React hooks
│   ├── profiles/               # Object-specific configurations
│   │   └── sneakers/          # Sneaker profile (8 angles)
│   └── lib/                    # Utilities & storage
├── public/
│   ├── models/                 # TensorFlow.js model files
│   │   └── sneaker-angles/    # MobileNetV3-Small converted model
│   └── profiles/              # Profile assets
├── scripts/
│   └── training/              # Python ML training scripts
│       ├── train.py           # Main training script
│       ├── preprocess.py      # Data preprocessing
│       ├── export_tfjs.py     # TFJS model conversion
│       └── evaluate.py        # Model evaluation
├── training-data/             # Training datasets (gitignored)
└── models/                    # PyTorch models (gitignored)
```

## Deployment

### Railway Deployment

The project includes a `railway.toml` configuration for easy deployment:

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login to Railway
railway login

# Initialize project (first time only)
railway init

# Deploy
railway up
```

**Configuration:**
- Build command: `npm run build` (automatic via Nixpacks)
- Start command: `npm start`
- Health check: `/` endpoint with 300s timeout
- Environment: Node.js (auto-detected)

### Environment Variables

No environment variables required for basic deployment. All ML inference runs client-side.

### Production Considerations

- Ensure HTTPS is enabled (required for camera access)
- Configure CDN for `/public/models/` static assets if needed
- Monitor client-side memory usage on low-end devices

## Model Training

The project uses a custom-trained MobileNetV3-Small model for sneaker angle classification.

### Training Pipeline

Located in `scripts/training/`:

1. **Data Collection**: Place labeled images in `training-data/` directory
   ```
   training-data/
   ├── top-down/
   ├── sole/
   ├── heel/
   ├── toe/
   ├── side-left/
   ├── side-right/
   ├── size-tag/
   └── box/
   ```

2. **Preprocess Data**:
   ```bash
   python scripts/training/preprocess.py
   ```

3. **Train Model**:
   ```bash
   python scripts/training/train.py
   ```

4. **Evaluate**:
   ```bash
   python scripts/training/evaluate.py
   ```

5. **Export to TensorFlow.js**:
   ```bash
   python scripts/training/export_tfjs.py
   ```

### Training Requirements
- Python 3.8+
- PyTorch 2.0+
- TensorFlow 2.x (for conversion)
- tensorflowjs converter

### Model Specifications
- **Architecture**: MobileNetV3-Small (transfer learning)
- **Input Size**: 224x224 RGB
- **Classes**: 8 sneaker angles
- **Accuracy**: 72% on validation set
- **Size**: 4.44MB (optimized for web)

## Architecture

### Core Flow

```
User lands → Grant camera → Capture flow (8 angles) → Review → Success
                                    ↓
                          [ML Detection Loop]
                          Camera frame → Preprocess →
                          TF.js Inference → Confidence check →
                          Auto-capture or continue
```

### Key Components

**Camera Module** (`src/core/camera/`)
- Webcam integration via react-webcam
- Frame extraction at 10fps
- Resolution handling (mobile/desktop)

**ML Module** (`src/core/ml/`)
- TensorFlow.js model loading
- Image preprocessing pipeline
- Inference with confidence scoring

**Capture Module** (`src/core/capture/`)
- Auto-capture state machine
- Confidence threshold logic (55% for 3 frames)
- Manual fallback timer (5 seconds)

**UI Module** (`src/core/ui/`)
- Animated confidence ring (Framer Motion)
- Angle overlay guides
- Haptic feedback integration

### State Management
- React hooks for component state
- LocalStorage for captured images
- Session-based progress tracking

## Configuration

### Capture Settings

Edit `src/profiles/sneakers/config.ts`:

```typescript
export const CAPTURE_CONFIG = {
  confidenceThreshold: 0.55,      // Auto-capture threshold (55%)
  consecutiveFrames: 3,            // Required consecutive high-confidence frames
  manualFallbackDelay: 5000,       // Manual button appears after 5s
  inferenceInterval: 100,          // ML inference every 100ms (10fps)
  angles: [                        // Angle sequence
    'top-down', 'sole', 'heel', 'toe',
    'side-left', 'side-right', 'size-tag', 'box'
  ]
};
```

### Model Settings

Edit `src/core/ml/config.ts`:

```typescript
export const ML_CONFIG = {
  modelPath: '/models/sneaker-angles/',
  inputSize: 224,
  backend: 'webgl',                // Use WebGL acceleration
  preloadTimeout: 30000            // Model load timeout
};
```

## Browser Compatibility

| Browser | Version | Status |
|---------|---------|--------|
| Chrome | 90+ | Fully supported |
| Safari | 14+ | Fully supported |
| Firefox | 88+ | Supported |
| Edge | 90+ | Supported |
| Mobile Safari | iOS 14+ | Fully supported |
| Chrome Mobile | Android 90+ | Fully supported |

**Requirements:**
- WebGL support (for TensorFlow.js)
- Camera API access
- ES2020+ JavaScript support

## Performance

### Benchmarks
- **Model Load Time**: ~2-3 seconds (first load)
- **Inference Time**: ~80-120ms per frame (60fps camera)
- **Memory Usage**: ~150-200MB (including model)
- **Bundle Size**: ~450KB (gzipped, excluding TensorFlow.js)

### Optimization Tips
- Model is cached after first load
- WebGL backend provides GPU acceleration
- Camera resolution auto-adjusts based on device

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## Roadmap

- [ ] Additional object profiles (shoes, electronics, collectibles)
- [ ] Multi-language support
- [ ] Advanced editing (crop, rotate, filters)
- [ ] Cloud storage integration
- [ ] Model accuracy improvements (target 85%)
- [ ] Offline PWA support

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Acknowledgments

- TensorFlow.js team for browser ML framework
- MobileNetV3 architecture by Google Research
- Next.js team for the excellent React framework

---

Built with ❤️ using Next.js, TensorFlow.js, and modern web standards.
