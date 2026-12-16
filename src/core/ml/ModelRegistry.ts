/**
 * Model Registry
 * Manages lazy loading and caching of ML models
 */

import { ModelAdapter } from './types';
import { createModelAdapter } from './adapters/TFJSAdapter';

interface RegisteredModel {
  id: string;
  type: 'tfjs' | 'placeholder';
  path: string;
  inputSize: [number, number];
  numClasses: number;
  adapter?: ModelAdapter;
  isLoaded: boolean;
}

class ModelRegistryClass {
  private models: Map<string, RegisteredModel> = new Map();

  /**
   * Register a model configuration
   */
  register(config: Omit<RegisteredModel, 'adapter' | 'isLoaded'>): void {
    this.models.set(config.id, {
      ...config,
      isLoaded: false,
    });
  }

  /**
   * Get a model adapter, loading if necessary
   */
  async get(id: string): Promise<ModelAdapter> {
    const model = this.models.get(id);
    if (!model) {
      throw new Error(`Model not registered: ${id}`);
    }

    if (model.isLoaded && model.adapter) {
      return model.adapter;
    }

    // Create and load adapter
    const adapter = createModelAdapter(model.type, {
      inputSize: model.inputSize,
      numClasses: model.numClasses,
    });

    await adapter.load(model.path);

    // Update registry
    model.adapter = adapter;
    model.isLoaded = true;

    return adapter;
  }

  /**
   * Check if a model is registered
   */
  has(id: string): boolean {
    return this.models.has(id);
  }

  /**
   * Check if a model is loaded
   */
  isLoaded(id: string): boolean {
    return this.models.get(id)?.isLoaded ?? false;
  }

  /**
   * Unload a model to free memory
   */
  unload(id: string): void {
    const model = this.models.get(id);
    if (model?.adapter) {
      model.adapter.dispose();
      model.adapter = undefined;
      model.isLoaded = false;
    }
  }

  /**
   * Unload all models
   */
  unloadAll(): void {
    const ids = Array.from(this.models.keys());
    for (const id of ids) {
      this.unload(id);
    }
  }

  /**
   * List all registered model IDs
   */
  list(): string[] {
    return Array.from(this.models.keys());
  }

}

// Singleton instance
export const ModelRegistry = new ModelRegistryClass();

// Pre-register sneaker model with trained MobileNetV3-Small
ModelRegistry.register({
  id: 'sneaker-angles',
  type: 'tfjs', // Real trained model v2 (MobileNetV3-Small); see SMARTCAPTURE_SOUL_DOCUMENT.md for measured results
  path: '/models/sneaker-angles',
  inputSize: [224, 224],
  numClasses: 8,
});
