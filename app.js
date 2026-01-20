// ============================================================================
// STATE MANAGEMENT
// ============================================================================

/**
 * Application state
 */
const state = {
    // Lottie animation instance
    animation: null,
    
    // Lottie JSON data
    data: null,
    
    // Selected layer information
    selectedLayerIndex: null,
    selectedLayerPath: null,
    
    // Color picker state
    currentColorKey: null,
    currentColorValue: null,
    
    // Colors data - grouped by unique color value
    colorsData: [], // Array of unique colors with occurrences
    colorsMap: new Map() // Map<colorKey, colorData> for quick lookup
};

// ============================================================================
// DOM ELEMENTS
// ============================================================================

// File controls
const fileInput = document.getElementById('fileInput');
const loadBtn = document.getElementById('loadBtn');
const saveBtn = document.getElementById('saveBtn');

// Animation controls
const playPauseBtn = document.getElementById('playPauseBtn');
const speedInput = document.getElementById('speedInput');
const animationContainer = document.getElementById('animationContainer');

// Layer controls
const layersTree = document.getElementById('layersTree');
const addLayerBtn = document.getElementById('addLayerBtn');
const removeLayerBtn = document.getElementById('removeLayerBtn');
const addLayerModal = document.getElementById('addLayerModal');
const addLayerForm = document.getElementById('addLayerForm');
const cancelAddBtn = document.getElementById('cancelAddBtn');
const closeModal = document.querySelector('.close');

// Color controls
const colorsList = document.getElementById('colorsList');
const colorPickerModal = document.getElementById('colorPickerModal');
const colorPickerInput = document.getElementById('colorPickerInput');
const colorPickerHex = document.getElementById('colorPickerHex');
const colorPickerSwatch = document.getElementById('colorPickerSwatch');
const colorPickerCount = document.getElementById('colorPickerCount');
const colorPickerApply = document.getElementById('colorPickerApply');
const colorPickerCancel = document.getElementById('colorPickerCancel');
const colorPickerClose = document.querySelector('.color-picker-close');

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Color utility functions
 */
const ColorUtils = {
    /**
     * Convert RGB values (0-255) to hex string
     * @param {number} r - Red component (0-255)
     * @param {number} g - Green component (0-255)
     * @param {number} b - Blue component (0-255)
     * @returns {string} Hex color string (e.g., "#ff0000")
     */
    rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(x => {
            const hex = x.toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        }).join('');
    },

    /**
     * Convert hex string to RGB object
     * @param {string} hex - Hex color string (e.g., "#ff0000" or "ff0000")
     * @returns {{r: number, g: number, b: number}|null} RGB object or null if invalid
     */
    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    },

    /**
     * Normalize color to hex format
     * @param {string|Array} color - Color as hex string or RGB array [0-1]
     * @returns {string} Hex color string
     */
    normalizeColor(color) {
        if (typeof color === 'string') {
            return color.startsWith('#') ? color : `#${color}`;
        }
        if (Array.isArray(color) && color.length >= 3) {
            return this.rgbToHex(
                Math.round(color[0] * 255),
                Math.round(color[1] * 255),
                Math.round(color[2] * 255)
            );
        }
        return '#000000';
    },

    /**
     * Extract color from Lottie color property
     * @param {Object} colorProp - Lottie color property object
     * @returns {string|null} Hex color string or null if invalid
     */
    extractColorFromProperty(colorProp) {
        if (!colorProp) return null;
        
        // Static color: { a: 0, k: [R, G, B] }
        if (colorProp.a === 0 && Array.isArray(colorProp.k) && colorProp.k.length >= 3) {
            const [r, g, b] = colorProp.k;
            return this.rgbToHex(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255));
        }
        
        // Keyframe animation: { a: 1, k: [{ s: [R, G, B], ... }, ...] }
        if (colorProp.a === 1 && Array.isArray(colorProp.k) && colorProp.k.length > 0) {
            const firstKeyframe = colorProp.k[0];
            if (firstKeyframe.s && Array.isArray(firstKeyframe.s) && firstKeyframe.s.length >= 3) {
                const [r, g, b] = firstKeyframe.s;
                return this.rgbToHex(Math.round(r * 255), Math.round(g * 255), Math.round(b * 255));
            }
        }
        
        return null;
    }
};

/**
 * Layer utility functions
 */
const LayerUtils = {
    /**
     * Get human-readable layer type name
     * @param {number} type - Layer type code
     * @returns {string} Layer type name
     */
    getTypeName(type) {
        const types = {
            0: 'Solid',
            1: 'Image',
            2: 'Null',
            3: 'Shape',
            4: 'Shape',
            5: 'Text'
        };
        return types[type] || 'Unknown';
    },

    /**
     * Get icon for layer type
     * @param {number} type - Layer type code
     * @returns {string} Icon character/emoji
     */
    getIcon(type) {
        const icons = {
            0: '▬',
            1: '🖼️',
            2: '○',
            3: '◇',
            4: '◇',
            5: 'T'
        };
        return icons[type] || '?';
    },

    /**
     * Create a new layer template
     * @param {number} type - Layer type code
     * @param {string} name - Layer name
     * @returns {Object} New layer object
     */
    createTemplate(type, name) {
        const baseLayer = {
            ddd: 0,
            ind: state.data.layers.length + 1,
            ty: type,
            nm: name,
            sr: 1,
            ks: {
                o: { a: 0, k: 100 },
                r: { a: 0, k: 0 },
                p: { a: 0, k: [0, 0, 0] },
                a: { a: 0, k: [0, 0, 0] },
                s: { a: 0, k: [100, 100, 100] }
            },
            ip: 0,
            op: state.data.op || 60,
            st: 0,
            bm: 0
        };
        
        switch (type) {
            case 0: // Solid
                baseLayer.sw = state.data.w || 512;
                baseLayer.sh = state.data.h || 512;
                baseLayer.sc = '#ffffff';
                break;
            case 2: // Group
            case 4: // Shape
                baseLayer.shapes = [];
                break;
        }
        
        return baseLayer;
    }
};

/**
 * Path building utilities for navigating Lottie JSON structure
 */
const PathUtils = {
    /**
     * Build path for color property in shapes
     * @param {number} shapeIndex - Index of the shape
     * @param {Array} parentPath - Path to parent groups
     * @param {number} layerIndex - Index of the layer
     * @param {number|null} assetIndex - Index of asset (if in asset)
     * @param {number|null} parentLayerIndex - Index of parent layer (if nested)
     * @returns {Array} Path array to navigate to color property
     */
    buildColorPath(shapeIndex, parentPath, layerIndex, assetIndex = null, parentLayerIndex = null) {
        let path;
        
        if (assetIndex !== null) {
            // Path for asset layers
            path = ['assets', assetIndex, 'layers', layerIndex, 'shapes'];
        } else if (parentLayerIndex !== null) {
            // Path for nested layers in pre-comp (layers within a layer)
            path = ['layers', parentLayerIndex, 'layers', layerIndex, 'shapes'];
        } else {
            // Path for main layers
            path = ['layers', layerIndex, 'shapes'];
        }
        
        if (parentPath.length === 0) {
            // Direct in layer.shapes
            path.push(shapeIndex, 'c');
        } else {
            // Navigate through parent groups
            path.push(parentPath[0]);
            
            // Then for each subsequent parent, add 'it' and the index
            for (let i = 1; i < parentPath.length; i++) {
                path.push('it', parentPath[i]);
            }
            
            // Finally add 'it', current index, and 'c'
            path.push('it', shapeIndex, 'c');
        }
        
        return path;
    }
};

// ============================================================================
// FILE OPERATIONS
// ============================================================================

/**
 * Handle file load event
 * @param {Event} event - File input change event
 */
function handleFileLoad(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const jsonData = JSON.parse(e.target.result);
            loadLottieData(jsonData);
        } catch (error) {
            alert('Error loading file: ' + error.message);
            console.error('File load error:', error);
        }
    };
    reader.readAsText(file);
}

/**
 * Load and render Lottie animation
 * @param {Object} data - Lottie JSON data
 */
function loadLottieData(data) {
    state.data = data;
    
    // Validate Lottie structure
    if (!data.layers || !Array.isArray(data.layers)) {
        alert('Invalid Lottie file format: missing layers array');
        return;
    }

    // Clear previous animation
    if (state.animation) {
        state.animation.destroy();
        state.animation = null;
    }

    animationContainer.innerHTML = '';
    animationContainer.classList.add('has-animation');

    // Initialize Lottie animation
    state.animation = lottie.loadAnimation({
        container: animationContainer,
        renderer: 'svg',
        loop: true,
        autoplay: false,
        animationData: state.data
    });

    // Update UI
    renderLayersTree();
    extractAndRenderColors();
    updateControlsState(true);
    state.selectedLayerIndex = null;
    state.selectedLayerPath = null;
    
    renderColorsList();
}

/**
 * Save Lottie file
 */
function handleSave() {
    if (!state.data) {
        alert('No data to save');
        return;
    }
    
    const jsonString = JSON.stringify(state.data, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lottie-edited.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ============================================================================
// ANIMATION CONTROL
// ============================================================================

/**
 * Toggle play/pause animation
 */
function togglePlayPause() {
    if (!state.animation) return;
    
    if (state.animation.isPaused) {
        state.animation.play();
        playPauseBtn.textContent = '⏸ Pause';
    } else {
        state.animation.pause();
        playPauseBtn.textContent = '▶ Play';
    }
}

/**
 * Handle animation speed change
 */
function handleSpeedChange() {
    if (!state.animation) return;
    state.animation.setSpeed(parseFloat(speedInput.value));
}

/**
 * Reload animation with updated data
 */
function reloadAnimation() {
    if (state.animation) {
        const wasPlaying = !state.animation.isPaused;
        const currentFrame = state.animation.currentFrame || 0;
        const currentSpeed = state.animation.playSpeed || 1;
        
        // Completely destroy and clear
        try {
            state.animation.destroy();
        } catch (e) {
            console.warn('Error destroying animation:', e);
        }
        state.animation = null;
        
        // Clear container completely
        while (animationContainer.firstChild) {
            animationContainer.removeChild(animationContainer.firstChild);
        }
        
        // Create a deep copy of the data to ensure lottie-web picks up changes
        const animationDataCopy = JSON.parse(JSON.stringify(state.data));
        
        // Force assets reload by modifying asset IDs and updating layer references
        const assetIdMap = new Map();
        if (animationDataCopy.assets && Array.isArray(animationDataCopy.assets)) {
            const timestamp = Date.now();
            animationDataCopy.assets.forEach((asset, index) => {
                const oldId = asset.id;
                const newId = `${oldId}_${timestamp}_${index}`;
                assetIdMap.set(oldId, newId);
                asset.id = newId;
            });
            
            // Update all layer references to use new asset IDs
            if (animationDataCopy.layers && Array.isArray(animationDataCopy.layers)) {
                animationDataCopy.layers.forEach((layer) => {
                    if (layer.refId && assetIdMap.has(layer.refId)) {
                        layer.refId = assetIdMap.get(layer.refId);
                    }
                });
            }
        }
        
        // Recreate animation with new data
        state.animation = lottie.loadAnimation({
            container: animationContainer,
            renderer: 'svg',
            loop: true,
            autoplay: false,
            animationData: animationDataCopy,
            rendererSettings: {
                preserveAspectRatio: 'xMidYMid meet',
                clearCanvas: true
            }
        });
        
        // Restore original asset IDs in state.data to keep data consistent for future edits
        if (state.data.assets && Array.isArray(state.data.assets)) {
            state.data.assets.forEach((asset, index) => {
                if (animationDataCopy.assets[index] && assetIdMap.has(asset.id)) {
                    asset._lastNewId = animationDataCopy.assets[index].id;
                }
            });
        }
        
        // Wait for animation to be ready, then restore state
        const restoreState = () => {
            if (currentFrame > 0) {
                state.animation.goToAndStop(currentFrame, true);
            }
            state.animation.setSpeed(currentSpeed);
            
            if (wasPlaying) {
                state.animation.play();
                playPauseBtn.textContent = '⏸ Pause';
            }
        };
        
        // Wait for animation to be fully loaded before restoring state
        const waitForLoad = () => {
            if (state.animation && state.animation.isLoaded) {
                setTimeout(() => {
                    restoreState();
                }, 100);
            } else {
                setTimeout(waitForLoad, 50);
            }
        };
        
        // Try to use DOMLoaded event first
        if (state.animation.addEventListener) {
            state.animation.addEventListener('DOMLoaded', () => {
                setTimeout(restoreState, 150);
            });
        }
        
        // Fallback - wait for load with polling
        waitForLoad();
    }
}

/**
 * Update controls enabled/disabled state
 * @param {boolean} enabled - Whether controls should be enabled
 */
function updateControlsState(enabled) {
    saveBtn.disabled = !enabled;
    playPauseBtn.disabled = !enabled;
    speedInput.disabled = !enabled;
    addLayerBtn.disabled = !enabled;
    removeLayerBtn.disabled = !enabled || state.selectedLayerIndex === null;
}

// ============================================================================
// LAYER MANAGEMENT
// ============================================================================

/**
 * Render layers tree
 */
function renderLayersTree() {
    layersTree.innerHTML = '';
    
    if (!state.data || !state.data.layers) {
        layersTree.innerHTML = '<p class="empty-message">No layers to display</p>';
        return;
    }

    // Render layers in reverse order (as Lottie displays them)
    const reversedLayers = [...state.data.layers].reverse();
    
    reversedLayers.forEach((layer, index) => {
        const actualIndex = state.data.layers.length - 1 - index;
        renderLayerItem(layer, actualIndex, layersTree, [actualIndex]);
    });
}

/**
 * Render a single layer item
 * @param {Object} layer - Layer object
 * @param {number} index - Layer index
 * @param {HTMLElement} parent - Parent DOM element
 * @param {Array} path - Path to layer in data structure
 */
function renderLayerItem(layer, index, parent, path) {
    const layerItem = document.createElement('div');
    layerItem.className = 'layer-item';
    layerItem.dataset.index = index;
    layerItem.dataset.path = JSON.stringify(path);
    
    const layerName = layer.nm || `Layer ${index + 1}`;
    const layerType = LayerUtils.getTypeName(layer.ty);
    
    layerItem.innerHTML = `
        <span class="layer-icon">${LayerUtils.getIcon(layer.ty)}</span>
        <span>${layerName} <span style="color: #999; font-size: 12px;">(${layerType})</span></span>
    `;
    
    layerItem.addEventListener('click', (e) => {
        e.stopPropagation();
        selectLayer(index, path);
    });
    
    parent.appendChild(layerItem);
    
    // Render children if it's a group with shapes
    if (layer.ty === 4 && layer.shapes && Array.isArray(layer.shapes)) {
        const childrenContainer = document.createElement('div');
        childrenContainer.className = 'layer-children';
        layerItem.appendChild(childrenContainer);
        
        layer.shapes.forEach((shape, shapeIndex) => {
            if (shape.ty === 'gr') { // Group shape
                const shapeItem = document.createElement('div');
                shapeItem.className = 'layer-item';
                shapeItem.style.opacity = '0.7';
                const shapeName = shape.nm || `Group ${shapeIndex + 1}`;
                shapeItem.innerHTML = `
                    <span class="layer-icon">📁</span>
                    <span>${shapeName}</span>
                `;
                childrenContainer.appendChild(shapeItem);
            }
        });
    }
}

/**
 * Select a layer
 * @param {number} index - Layer index
 * @param {Array} path - Path to layer
 */
function selectLayer(index, path) {
    // Toggle selection if clicking the same layer
    if (state.selectedLayerIndex === index) {
        clearLayerSelection();
        return;
    }
    
    // Remove previous selection
    document.querySelectorAll('.layer-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    // Add selection to current
    const layerItem = document.querySelector(`[data-index="${index}"]`);
    if (layerItem) {
        layerItem.classList.add('selected');
    }
    
    state.selectedLayerIndex = index;
    state.selectedLayerPath = path;
    removeLayerBtn.disabled = false;
}

/**
 * Clear layer selection
 */
function clearLayerSelection() {
    document.querySelectorAll('.layer-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    state.selectedLayerIndex = null;
    state.selectedLayerPath = null;
    removeLayerBtn.disabled = true;
}

/**
 * Show add layer modal
 */
function showAddLayerModal() {
    addLayerModal.classList.add('show');
}

/**
 * Hide add layer modal
 */
function hideAddLayerModal() {
    addLayerModal.classList.remove('show');
    addLayerForm.reset();
}

/**
 * Handle add layer form submission
 * @param {Event} event - Form submit event
 */
function handleAddLayer(event) {
    event.preventDefault();
    
    const layerType = parseInt(document.getElementById('layerType').value);
    const layerName = document.getElementById('layerName').value || 'New Layer';
    
    const newLayer = LayerUtils.createTemplate(layerType, layerName);
    
    // Add layer to the beginning of layers array (will appear on top)
    state.data.layers.unshift(newLayer);
    
    // Reload animation
    reloadAnimation();
    renderLayersTree();
    extractAndRenderColors();
    renderColorsList();
    hideAddLayerModal();
}

/**
 * Handle remove layer
 */
function handleRemoveLayer() {
    if (state.selectedLayerIndex === null || !state.data || !state.data.layers) {
        return;
    }
    
    if (state.data.layers.length <= 1) {
        alert('Cannot remove the last layer');
        return;
    }
    
    if (confirm('Are you sure you want to remove this layer?')) {
        state.data.layers.splice(state.selectedLayerIndex, 1);
        
        // Reload animation
        reloadAnimation();
        renderLayersTree();
        extractAndRenderColors();
        state.selectedLayerIndex = null;
        state.selectedLayerPath = null;
        removeLayerBtn.disabled = true;
    }
}

// ============================================================================
// COLOR MANAGEMENT
// ============================================================================

/**
 * Extract and render all colors from Lottie data
 */
function extractAndRenderColors() {
    state.colorsMap = new Map();
    
    if (!state.data) {
        colorsList.innerHTML = '<p class="empty-message">No colors to display</p>';
        return;
    }
    
    // Helper function to add color occurrence
    const addColorOccurrence = (colorHex, colorData) => {
        const colorKey = colorHex.toLowerCase();
        
        if (!state.colorsMap.has(colorKey)) {
            state.colorsMap.set(colorKey, {
                colorKey: colorKey,
                color: colorHex,
                occurrences: []
            });
        }
        
        state.colorsMap.get(colorKey).occurrences.push(colorData);
    };
    
    // Extract colors from assets (compositions/pre-comps)
    if (state.data.assets && Array.isArray(state.data.assets)) {
        state.data.assets.forEach((asset, assetIndex) => {
            if (asset.layers && Array.isArray(asset.layers)) {
                asset.layers.forEach((layer, layerIndex) => {
                    // Solid layer colors in assets
                    if (layer.ty === 0 && layer.sc) {
                        const color = ColorUtils.normalizeColor(layer.sc);
                        addColorOccurrence(color, {
                            id: `asset-${assetIndex}-solid-${layerIndex}`,
                            type: 'solid',
                            color: color,
                            location: `Asset: ${asset.nm || asset.id} > ${layer.nm || `Layer ${layerIndex + 1}`}`,
                            path: ['assets', assetIndex, 'layers', layerIndex, 'sc'],
                            originalFormat: typeof layer.sc === 'string' ? 'hex' : 'rgb',
                            layerIndex: `asset-${assetIndex}-${layerIndex}`,
                            isAsset: true,
                            assetIndex: assetIndex
                        });
                    }
                    
                    // Colors in shapes within assets
                    if (layer.shapes && Array.isArray(layer.shapes)) {
                        extractColorsFromShapes(
                            layer.shapes,
                            layerIndex,
                            `${asset.nm || asset.id} > ${layer.nm || `Layer ${layerIndex + 1}`}`,
                            [],
                            assetIndex,
                            true,
                            addColorOccurrence
                        );
                    }
                });
            }
        });
    }
    
    // Extract colors from main layers
    if (state.data.layers && Array.isArray(state.data.layers)) {
        state.data.layers.forEach((layer, layerIndex) => {
            // Solid layer colors
            if (layer.ty === 0 && layer.sc) {
                const color = ColorUtils.normalizeColor(layer.sc);
                addColorOccurrence(color, {
                    id: `solid-${layerIndex}`,
                    type: 'solid',
                    color: color,
                    location: `Layer: ${layer.nm || `Layer ${layerIndex + 1}`}`,
                    path: ['layers', layerIndex, 'sc'],
                    originalFormat: typeof layer.sc === 'string' ? 'hex' : 'rgb',
                    layerIndex: layerIndex,
                    isAsset: false
                });
            }
            
            // Colors in shapes
            if (layer.shapes && Array.isArray(layer.shapes)) {
                extractColorsFromShapes(
                    layer.shapes,
                    layerIndex,
                    layer.nm || `Layer ${layerIndex + 1}`,
                    [],
                    null,
                    false,
                    addColorOccurrence
                );
            }
            
            // Handle nested layers in pre-comp layers
            if (layer.layers && Array.isArray(layer.layers)) {
                layer.layers.forEach((nestedLayer, nestedLayerIndex) => {
                    // Solid layer colors in nested layers
                    if (nestedLayer.ty === 0 && nestedLayer.sc) {
                        const color = ColorUtils.normalizeColor(nestedLayer.sc);
                        addColorOccurrence(color, {
                            id: `precomp-${layerIndex}-solid-${nestedLayerIndex}`,
                            type: 'solid',
                            color: color,
                            location: `Pre-comp: ${layer.nm || `Layer ${layerIndex + 1}`} > ${nestedLayer.nm || `Layer ${nestedLayerIndex + 1}`}`,
                            path: ['layers', layerIndex, 'layers', nestedLayerIndex, 'sc'],
                            originalFormat: typeof nestedLayer.sc === 'string' ? 'hex' : 'rgb',
                            layerIndex: `precomp-${layerIndex}-${nestedLayerIndex}`,
                            isAsset: false
                        });
                    }
                    
                    // Colors in shapes within nested layers
                    if (nestedLayer.shapes && Array.isArray(nestedLayer.shapes)) {
                        extractColorsFromShapes(
                            nestedLayer.shapes,
                            nestedLayerIndex,
                            `${layer.nm || `Layer ${layerIndex + 1}`} > ${nestedLayer.nm || `Layer ${nestedLayerIndex + 1}`}`,
                            [],
                            null,
                            false,
                            addColorOccurrence,
                            layerIndex
                        );
                    }
                });
            }
        });
    }
    
    // Convert Map to array and sort by usage count (most used first)
    state.colorsData = Array.from(state.colorsMap.values()).map((group, index) => ({
        id: `color-group-${index}`,
        colorKey: group.colorKey,
        color: group.color,
        count: group.occurrences.length,
        occurrences: group.occurrences
    })).sort((a, b) => b.count - a.count);
    
    // Update colors list
    renderColorsList();
}

/**
 * Extract colors from shapes recursively
 * @param {Array} shapes - Array of shape objects
 * @param {number} layerIndex - Index of the layer
 * @param {string} layerName - Name of the layer
 * @param {Array} parentPath - Path to parent groups
 * @param {number|null} assetIndex - Index of asset (if in asset)
 * @param {boolean} isAsset - Whether this is in an asset
 * @param {Function} addColorOccurrence - Callback to add color occurrence
 * @param {number|null} parentLayerIndex - Index of parent layer (if nested)
 */
function extractColorsFromShapes(shapes, layerIndex, layerName, parentPath = [], assetIndex = null, isAsset = false, addColorOccurrence, parentLayerIndex = null) {
    shapes.forEach((shape, shapeIndex) => {
        const currentPath = [...parentPath, shapeIndex];
        
        // Fill color
        if (shape.ty === 'fl' && shape.c) {
            const color = ColorUtils.extractColorFromProperty(shape.c);
            if (color && addColorOccurrence) {
                const fullPath = PathUtils.buildColorPath(shapeIndex, parentPath, layerIndex, assetIndex, parentLayerIndex);
                
                addColorOccurrence(color, {
                    id: `fill-${layerIndex}-${currentPath.join('-')}`,
                    type: 'fill',
                    color: color,
                    location: `${layerName} > ${shape.nm || 'Fill'}`,
                    path: fullPath,
                    originalFormat: 'rgb',
                    layerIndex: isAsset ? `asset-${assetIndex}-${layerIndex}` : layerIndex,
                    isAsset: isAsset,
                    assetIndex: isAsset ? assetIndex : null
                });
            }
        }
        
        // Stroke color
        if (shape.ty === 'st' && shape.c) {
            const color = ColorUtils.extractColorFromProperty(shape.c);
            if (color && addColorOccurrence) {
                const fullPath = PathUtils.buildColorPath(shapeIndex, parentPath, layerIndex, assetIndex, parentLayerIndex);
                
                addColorOccurrence(color, {
                    id: `stroke-${layerIndex}-${currentPath.join('-')}`,
                    type: 'stroke',
                    color: color,
                    location: `${layerName} > ${shape.nm || 'Stroke'}`,
                    path: fullPath,
                    originalFormat: 'rgb',
                    layerIndex: isAsset ? `asset-${assetIndex}-${layerIndex}` : layerIndex,
                    isAsset: isAsset,
                    assetIndex: isAsset ? assetIndex : null
                });
            }
        }
        
        // Recurse into groups
        if (shape.ty === 'gr' && shape.it && Array.isArray(shape.it)) {
            extractColorsFromShapes(shape.it, layerIndex, layerName, currentPath, assetIndex, isAsset, addColorOccurrence, parentLayerIndex);
        }
    });
}

/**
 * Handle color change - update all occurrences of a color
 * @param {string} colorKey - Current color key
 * @param {string} newHexColor - New hex color value
 */
function handleColorChange(colorKey, newHexColor) {
    const colorGroup = state.colorsData.find(cg => cg.colorKey === colorKey);
    if (!colorGroup) {
        console.error('Color group not found for key:', colorKey);
        return;
    }
    
    const newColorKey = newHexColor.toLowerCase();
    const rgb = ColorUtils.hexToRgb(newHexColor);
    
    if (!rgb) {
        console.error('Invalid hex color:', newHexColor);
        return;
    }
    
    const normalizedRgb = [rgb.r / 255, rgb.g / 255, rgb.b / 255];
    let updatedCount = 0;
    
    // Update all occurrences of this color
    colorGroup.occurrences.forEach((occurrence) => {
        const path = occurrence.path;
        let target = state.data;
        
        // Navigate to the target property
        for (let i = 0; i < path.length - 1; i++) {
            target = target[path[i]];
            if (!target) {
                console.warn('Path not found:', path.slice(0, i + 1));
                return;
            }
        }
        
        const propertyName = path[path.length - 1];
        
        // Update based on original format
        if (occurrence.originalFormat === 'hex' || (occurrence.type === 'solid' && typeof target[propertyName] === 'string')) {
            // Solid layer color - hex string
            target[propertyName] = newHexColor;
            updatedCount++;
        } else {
            // Fill/Stroke color - RGB object
            if (!target[propertyName]) {
                console.warn('Color property not found:', propertyName, 'in', target);
                return;
            }
            
            if (target[propertyName].a === 0) {
                // Static color
                target[propertyName].k = normalizedRgb;
                updatedCount++;
            } else if (target[propertyName].a === 1 && Array.isArray(target[propertyName].k)) {
                // Animated color - update all keyframes
                target[propertyName].k.forEach(keyframe => {
                    if (keyframe.s) {
                        keyframe.s = normalizedRgb;
                    }
                    if (keyframe.e) {
                        keyframe.e = normalizedRgb;
                    }
                });
                updatedCount++;
            }
        }
    });
    
    // Check if new color already exists (merge groups if needed)
    const existingGroup = state.colorsData.find(cg => cg.colorKey === newColorKey && cg.colorKey !== colorKey);
    
    if (existingGroup) {
        // Merge occurrences into existing group
        existingGroup.occurrences.push(...colorGroup.occurrences);
        existingGroup.count = existingGroup.occurrences.length;
        
        // Remove old group
        const oldGroupIndex = state.colorsData.findIndex(cg => cg.colorKey === colorKey);
        if (oldGroupIndex !== -1) {
            state.colorsData.splice(oldGroupIndex, 1);
        }
        
        // Update colorsMap
        state.colorsMap.delete(colorKey);
        state.colorsMap.set(newColorKey, {
            colorKey: newColorKey,
            color: newHexColor,
            occurrences: existingGroup.occurrences
        });
    } else {
        // Update color group data
        colorGroup.color = newHexColor;
        colorGroup.colorKey = newColorKey;
        
        // Update all occurrences' color values
        colorGroup.occurrences.forEach(occ => {
            occ.color = newHexColor;
        });
        
        // Update colorsMap
        state.colorsMap.delete(colorKey);
        state.colorsMap.set(newColorKey, {
            colorKey: newColorKey,
            color: newHexColor,
            occurrences: colorGroup.occurrences
        });
    }
    
    console.log(`Updated ${updatedCount} occurrences of color ${colorKey} to ${newHexColor}`);
    
    // Reload animation to show changes
    reloadAnimation();
    
    // Update the display in colors list
    renderColorsList();
}

// ============================================================================
// COLOR PICKER UI
// ============================================================================

/**
 * Open color picker modal
 * @param {string} colorKey - Color key
 * @param {string} currentColor - Current color value
 * @param {number} count - Number of occurrences
 */
function openColorPicker(colorKey, currentColor, count) {
    state.currentColorKey = colorKey;
    state.currentColorValue = currentColor;
    
    // Set initial values
    colorPickerInput.value = currentColor;
    colorPickerHex.value = currentColor.toUpperCase();
    updateColorPickerPreview(currentColor);
    
    // Update count text
    const countText = count === 1 
        ? 'used 1 time' 
        : `used ${count} times`;
    colorPickerCount.textContent = countText;
    
    // Show modal
    colorPickerModal.classList.add('show');
}

/**
 * Close color picker modal
 */
function closeColorPicker() {
    colorPickerModal.classList.remove('show');
    state.currentColorKey = null;
    state.currentColorValue = null;
}

/**
 * Update color picker preview
 * @param {string} hexColor - Hex color value
 */
function updateColorPickerPreview(hexColor) {
    colorPickerSwatch.style.backgroundColor = hexColor;
    colorPickerHex.value = hexColor.toUpperCase();
}

/**
 * Apply color change from picker
 */
function applyColorChange() {
    if (!state.currentColorKey) return;
    
    const newColor = colorPickerInput.value;
    
    // Validate hex input if it was manually entered
    if (!/^#[0-9A-Fa-f]{6}$/.test(newColor)) {
        alert('Invalid HEX color format. Use format #RRGGBB');
        return;
    }
    
    handleColorChange(state.currentColorKey, newColor);
    closeColorPicker();
}

// ============================================================================
// UI RENDERING
// ============================================================================

/**
 * Render colors list
 */
function renderColorsList() {
    colorsList.innerHTML = '';
    
    // Reset header to default
    const panelHeader = document.querySelector('.colors-panel .panel-header h2');
    if (panelHeader) {
        panelHeader.textContent = 'Colors';
    }
    
    if (state.colorsData.length === 0) {
        colorsList.innerHTML = '<p class="empty-message">No colors found</p>';
        return;
    }
    
    // Render all unique colors with their usage count
    state.colorsData.forEach((colorGroup) => {
        const colorItem = document.createElement('div');
        colorItem.className = 'color-item';
        
        // Get count text with proper pluralization
        const countText = colorGroup.count === 1 
            ? 'used 1 time' 
            : `used ${colorGroup.count} times`;
        
        // Show first few locations (up to 3)
        const locationsPreview = colorGroup.occurrences
            .slice(0, 3)
            .map(occ => occ.location)
            .join(', ');
        const moreText = colorGroup.occurrences.length > 3 
            ? ` and ${colorGroup.occurrences.length - 3} more...` 
            : '';
        
        colorItem.innerHTML = `
            <input type="color" 
                   class="color-input" 
                   value="${colorGroup.color}" 
                   data-color-key="${colorGroup.colorKey}"
                   title="Change color everywhere">
            <div class="color-info">
                <div class="color-name">${colorGroup.color.toUpperCase()}</div>
                <div class="color-location">${countText}</div>
                <div class="color-value" style="font-size: 11px; color: #666; margin-top: 2px;">${locationsPreview}${moreText}</div>
            </div>
        `;
        
        const colorInput = colorItem.querySelector('.color-input');
        colorInput.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const colorKey = e.target.getAttribute('data-color-key');
            openColorPicker(colorKey, colorGroup.color, colorGroup.count);
        });
        // Prevent native color picker from opening
        colorInput.addEventListener('mousedown', (e) => {
            e.preventDefault();
        });
        
        colorsList.appendChild(colorItem);
    });
}

// ============================================================================
// INITIALIZATION
// ============================================================================

// File operations event listeners
loadBtn.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', handleFileLoad);
saveBtn.addEventListener('click', handleSave);

// Animation controls event listeners
playPauseBtn.addEventListener('click', togglePlayPause);
speedInput.addEventListener('input', handleSpeedChange);

// Layer controls event listeners
addLayerBtn.addEventListener('click', showAddLayerModal);
removeLayerBtn.addEventListener('click', handleRemoveLayer);
addLayerForm.addEventListener('submit', handleAddLayer);
cancelAddBtn.addEventListener('click', hideAddLayerModal);
closeModal.addEventListener('click', hideAddLayerModal);

// Color picker event listeners
if (colorPickerApply) {
    colorPickerApply.addEventListener('click', applyColorChange);
}
if (colorPickerCancel) {
    colorPickerCancel.addEventListener('click', closeColorPicker);
}
if (colorPickerClose) {
    colorPickerClose.addEventListener('click', closeColorPicker);
}
if (colorPickerInput) {
    colorPickerInput.addEventListener('input', (e) => {
        updateColorPickerPreview(e.target.value);
    });
}
if (colorPickerHex) {
    colorPickerHex.addEventListener('input', (e) => {
        const hex = e.target.value;
        if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
            colorPickerInput.value = hex;
            updateColorPickerPreview(hex);
        }
    });
    colorPickerHex.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            applyColorChange();
        }
    });
}

// Close modal when clicking outside
window.addEventListener('click', (e) => {
    if (e.target === addLayerModal) {
        hideAddLayerModal();
    }
    if (e.target === colorPickerModal) {
        closeColorPicker();
    }
});
